"""Team collaboration API endpoints.

Sec-LLM is single-tenant by default: every chat / log record / agent session
belongs to one user. These endpoints add the first multi-user collaboration
layer — teams, memberships and projects — without flattening the existing
per-user ownership model.
"""
from typing import Any, Dict, List, Optional, Set

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from core.auth.dependencies import get_current_active_user, get_db


router = APIRouter(prefix="/api/teams", tags=["teams"])

ROLE_ADMIN = "admin"
ROLE_MEMBER = "member"
ROLE_VIEWER = "viewer"
VALID_ROLES: Set[str] = {ROLE_ADMIN, ROLE_MEMBER, ROLE_VIEWER}
MANAGE_ROLES: Set[str] = {ROLE_ADMIN}


class TeamCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    description: Optional[str] = Field(default=None, max_length=2000)


class TeamUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=80)
    description: Optional[str] = Field(default=None, max_length=2000)


class MemberAdd(BaseModel):
    username: str = Field(..., min_length=1, max_length=50)
    role: str = Field(default=ROLE_MEMBER, min_length=1, max_length=20)


class MemberUpdate(BaseModel):
    role: str = Field(..., min_length=1, max_length=20)


class ProjectCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    description: Optional[str] = Field(default=None, max_length=2000)


def _get_team(cursor, team_id: int) -> Optional[Dict[str, Any]]:
    cursor.execute("SELECT * FROM teams WHERE id=%s", (team_id,))
    return cursor.fetchone()


def _get_membership(cursor, team_id: int, user_id: int) -> Optional[Dict[str, Any]]:
    cursor.execute(
        "SELECT * FROM team_members WHERE team_id=%s AND user_id=%s",
        (team_id, user_id),
    )
    return cursor.fetchone()


def _effective_role(cursor, team: Dict[str, Any], user_id: int) -> Optional[str]:
    if team["owner_id"] == user_id:
        return "owner"
    row = _get_membership(cursor, team["id"], user_id)
    return row["role"] if row else None


def _require_team(cursor, team_id: int) -> Dict[str, Any]:
    team = _get_team(cursor, team_id)
    if team is None:
        raise HTTPException(status_code=404, detail="团队不存在")
    return team


def _require_role(cursor, team: Dict[str, Any], user_id: int, allowed: Set[str]) -> str:
    role = _effective_role(cursor, team, user_id)
    if role is None:
        raise HTTPException(status_code=403, detail="你不是该团队成员")
    if role not in allowed:
        raise HTTPException(status_code=403, detail="当前角色无权执行此操作")
    return role


def _members_payload(cursor, team_id: int) -> List[Dict[str, Any]]:
    cursor.execute(
        """
        SELECT tm.id, tm.user_id, tm.role, tm.joined_at, u.username, u.full_name
        FROM team_members tm
        JOIN users u ON u.id = tm.user_id
        WHERE tm.team_id = %s
        ORDER BY tm.joined_at ASC
        """,
        (team_id,),
    )
    return list(cursor.fetchall())


def _owner_payload(cursor, owner_id: int) -> Dict[str, Any]:
    cursor.execute("SELECT id, username, full_name FROM users WHERE id=%s", (owner_id,))
    row = cursor.fetchone()
    return row or {"id": owner_id, "username": "?", "full_name": None}


def _team_payload(cursor, team: Dict[str, Any], with_members: bool = False) -> Dict[str, Any]:
    payload = {
        "id": team["id"],
        "name": team["name"],
        "description": team.get("description"),
        "owner": _owner_payload(cursor, team["owner_id"]),
        "created_at": team["created_at"].isoformat() if team.get("created_at") else None,
    }
    if with_members:
        payload["members"] = _members_payload(cursor, team["id"])
    return payload


@router.post("")
async def create_team(
    payload: TeamCreate,
    current_user: Dict[str, Any] = Depends(get_current_active_user),
    db=Depends(get_db),
):
    name = payload.name.strip()
    with db.cursor() as cursor:
        cursor.execute("SELECT id FROM teams WHERE name=%s", (name,))
        if cursor.fetchone():
            raise HTTPException(status_code=409, detail="团队名称已被使用")
        cursor.execute(
            "INSERT INTO teams (name, description, owner_id) VALUES (%s, %s, %s)",
            (name, payload.description, current_user["id"]),
        )
        team = _get_team(cursor, cursor.lastrowid)
        result = _team_payload(cursor, team)
    return result


@router.get("")
async def list_teams(
    current_user: Dict[str, Any] = Depends(get_current_active_user),
    db=Depends(get_db),
):
    with db.cursor() as cursor:
        cursor.execute(
            """
            SELECT DISTINCT t.*
            FROM teams t
            LEFT JOIN team_members m ON m.team_id = t.id
            WHERE t.owner_id = %s OR m.user_id = %s
            ORDER BY t.created_at DESC
            """,
            (current_user["id"], current_user["id"]),
        )
        teams = list(cursor.fetchall())
        return {"teams": [_team_payload(cursor, t) for t in teams]}


@router.get("/{team_id}")
async def get_team(
    team_id: int,
    current_user: Dict[str, Any] = Depends(get_current_active_user),
    db=Depends(get_db),
):
    with db.cursor() as cursor:
        team = _require_team(cursor, team_id)
        _require_role(cursor, team, current_user["id"], {"owner", ROLE_ADMIN, ROLE_MEMBER, ROLE_VIEWER})
        return _team_payload(cursor, team, with_members=True)


@router.patch("/{team_id}")
async def update_team(
    team_id: int,
    payload: TeamUpdate,
    current_user: Dict[str, Any] = Depends(get_current_active_user),
    db=Depends(get_db),
):
    with db.cursor() as cursor:
        team = _require_team(cursor, team_id)
        _require_role(cursor, team, current_user["id"], {"owner", ROLE_ADMIN})
        if payload.name is not None:
            new_name = payload.name.strip()
            cursor.execute("SELECT id FROM teams WHERE name=%s AND id<>%s", (new_name, team_id))
            if cursor.fetchone():
                raise HTTPException(status_code=409, detail="团队名称已被使用")
            cursor.execute("UPDATE teams SET name=%s WHERE id=%s", (new_name, team_id))
        if payload.description is not None:
            cursor.execute("UPDATE teams SET description=%s WHERE id=%s", (payload.description, team_id))
        return _team_payload(cursor, _get_team(cursor, team_id))


@router.delete("/{team_id}")
async def delete_team(
    team_id: int,
    current_user: Dict[str, Any] = Depends(get_current_active_user),
    db=Depends(get_db),
):
    with db.cursor() as cursor:
        team = _require_team(cursor, team_id)
        if team["owner_id"] != current_user["id"]:
            raise HTTPException(status_code=403, detail="只有团队所有者可以解散团队")
        cursor.execute("DELETE FROM teams WHERE id=%s", (team_id,))
    return {"status": "deleted", "id": team_id}


@router.post("/{team_id}/members")
async def add_member(
    team_id: int,
    payload: MemberAdd,
    current_user: Dict[str, Any] = Depends(get_current_active_user),
    db=Depends(get_db),
):
    role = payload.role.strip().lower()
    if role not in VALID_ROLES:
        raise HTTPException(status_code=400, detail="角色必须是 admin、member 或 viewer")
    with db.cursor() as cursor:
        team = _require_team(cursor, team_id)
        _require_role(cursor, team, current_user["id"], {"owner", ROLE_ADMIN})
        cursor.execute("SELECT id FROM users WHERE username=%s", (payload.username.strip(),))
        target = cursor.fetchone()
        if target is None:
            raise HTTPException(status_code=404, detail="用户不存在")
        if target["id"] == team["owner_id"]:
            raise HTTPException(status_code=400, detail="团队所有者无需重复添加")
        if _get_membership(cursor, team_id, target["id"]):
            raise HTTPException(status_code=409, detail="该用户已是团队成员")
        cursor.execute(
            "INSERT INTO team_members (team_id, user_id, role) VALUES (%s, %s, %s)",
            (team_id, target["id"], role),
        )
        return {"status": "added", "team_id": team_id, "user_id": target["id"], "role": role}


@router.get("/{team_id}/members")
async def list_members(
    team_id: int,
    current_user: Dict[str, Any] = Depends(get_current_active_user),
    db=Depends(get_db),
):
    with db.cursor() as cursor:
        team = _require_team(cursor, team_id)
        _require_role(cursor, team, current_user["id"], {"owner", ROLE_ADMIN, ROLE_MEMBER, ROLE_VIEWER})
        return {"owner": _owner_payload(cursor, team["owner_id"]), "members": _members_payload(cursor, team_id)}


@router.patch("/{team_id}/members/{member_id}")
async def update_member_role(
    team_id: int,
    member_id: int,
    payload: MemberUpdate,
    current_user: Dict[str, Any] = Depends(get_current_active_user),
    db=Depends(get_db),
):
    role = payload.role.strip().lower()
    if role not in VALID_ROLES:
        raise HTTPException(status_code=400, detail="角色必须是 admin、member 或 viewer")
    with db.cursor() as cursor:
        team = _require_team(cursor, team_id)
        actor_role = _effective_role(cursor, team, current_user["id"])
        if actor_role not in {"owner", ROLE_ADMIN}:
            raise HTTPException(status_code=403, detail="当前角色无权修改成员")
        cursor.execute(
            "SELECT * FROM team_members WHERE id=%s AND team_id=%s",
            (member_id, team_id),
        )
        member = cursor.fetchone()
        if member is None:
            raise HTTPException(status_code=404, detail="成员不存在")
        if role == ROLE_ADMIN and actor_role != "owner":
            raise HTTPException(status_code=403, detail="只有团队所有者可以授予管理员角色")
        cursor.execute("UPDATE team_members SET role=%s WHERE id=%s", (role, member_id))
        return {"status": "updated", "member_id": member_id, "role": role}


@router.delete("/{team_id}/members/{member_id}")
async def remove_member(
    team_id: int,
    member_id: int,
    current_user: Dict[str, Any] = Depends(get_current_active_user),
    db=Depends(get_db),
):
    with db.cursor() as cursor:
        team = _require_team(cursor, team_id)
        actor_role = _effective_role(cursor, team, current_user["id"])
        cursor.execute(
            "SELECT * FROM team_members WHERE id=%s AND team_id=%s",
            (member_id, team_id),
        )
        member = cursor.fetchone()
        if member is None:
            raise HTTPException(status_code=404, detail="成员不存在")
        is_self = member["user_id"] == current_user["id"]
        if actor_role not in {"owner", ROLE_ADMIN} and not is_self:
            raise HTTPException(status_code=403, detail="当前角色无权移除成员")
        cursor.execute("DELETE FROM team_members WHERE id=%s", (member_id,))
    return {"status": "removed", "member_id": member_id}


@router.post("/{team_id}/projects")
async def create_project(
    team_id: int,
    payload: ProjectCreate,
    current_user: Dict[str, Any] = Depends(get_current_active_user),
    db=Depends(get_db),
):
    with db.cursor() as cursor:
        team = _require_team(cursor, team_id)
        _require_role(cursor, team, current_user["id"], {"owner", ROLE_ADMIN, ROLE_MEMBER})
        cursor.execute(
            "INSERT INTO projects (team_id, name, description, created_by) VALUES (%s, %s, %s, %s)",
            (team_id, payload.name.strip(), payload.description, current_user["id"]),
        )
        project_id = cursor.lastrowid
        cursor.execute("SELECT * FROM projects WHERE id=%s", (project_id,))
        return cursor.fetchone()


@router.get("/{team_id}/projects")
async def list_projects(
    team_id: int,
    current_user: Dict[str, Any] = Depends(get_current_active_user),
    db=Depends(get_db),
):
    with db.cursor() as cursor:
        team = _require_team(cursor, team_id)
        _require_role(cursor, team, current_user["id"], {"owner", ROLE_ADMIN, ROLE_MEMBER, ROLE_VIEWER})
        cursor.execute(
            "SELECT * FROM projects WHERE team_id=%s ORDER BY created_at DESC",
            (team_id,),
        )
        return {"projects": list(cursor.fetchall())}
