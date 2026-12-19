'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw, Trash2, Users } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import {
  addMember,
  createProject,
  createTeam,
  deleteTeam,
  getTeam,
  listProjects,
  listTeams,
  removeMember,
  type Project,
  type Team,
  type TeamMember,
  updateMemberRole,
} from '@/lib/team-api';
import { cn } from '@/lib/cn';

const ROLE_LABEL: Record<string, string> = {
  owner: '所有者',
  admin: '管理员',
  member: '成员',
  viewer: '只读',
};

const ROLE_TONE: Record<string, 'accent' | 'ok' | 'warn' | 'neutral'> = {
  owner: 'accent',
  admin: 'warn',
  member: 'ok',
  viewer: 'neutral',
};

function currentUserId(): number | null {
  try {
    const raw = window.localStorage.getItem('user');
    return raw ? (JSON.parse(raw).id as number) : null;
  } catch {
    return null;
  }
}

function errMsg(err: unknown, fallback: string): string {
  const e = err as { response?: { data?: { detail?: string } } };
  return e.response?.data?.detail || fallback;
}

export default function TeamPage() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [selected, setSelected] = useState<Team | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [teamName, setTeamName] = useState('');
  const [teamDesc, setTeamDesc] = useState('');

  const [memberName, setMemberName] = useState('');
  const [memberRole, setMemberRole] = useState('member');
  const [projectName, setProjectName] = useState('');
  const [projectDesc, setProjectDesc] = useState('');

  const myId = typeof window !== 'undefined' ? currentUserId() : null;
  const myRole = selected
    ? selected.owner.id === myId
      ? 'owner'
      : selected.members?.find((m) => m.user_id === myId)?.role || null
    : null;
  const canManage = myRole === 'owner' || myRole === 'admin';

  const refreshTeams = useCallback(async () => {
    setError('');
    try {
      const data = await listTeams();
      setTeams(data);
    } catch (e) {
      setError(errMsg(e, '加载团队失败'));
    } finally {
      setLoading(false);
    }
  }, []);

  const openTeam = useCallback(async (team: Team) => {
    setError('');
    try {
      const [detail, proj] = await Promise.all([getTeam(team.id), listProjects(team.id)]);
      setSelected(detail);
      setProjects(proj);
    } catch (e) {
      setError(errMsg(e, '加载团队详情失败'));
    }
  }, []);

  useEffect(() => {
    void refreshTeams();
  }, [refreshTeams]);

  const handleCreateTeam = async () => {
    if (!teamName.trim()) return;
    setBusy(true);
    setError('');
    try {
      const team = await createTeam({
        name: teamName.trim(),
        description: teamDesc.trim() || undefined,
      });
      setTeams((prev) => [team, ...prev]);
      setTeamName('');
      setTeamDesc('');
      setShowCreate(false);
      await openTeam(team);
    } catch (e) {
      setError(errMsg(e, '创建团队失败'));
    } finally {
      setBusy(false);
    }
  };

  const handleAddMember = async () => {
    if (!selected || !memberName.trim()) return;
    setBusy(true);
    setError('');
    try {
      await addMember(selected.id, memberName.trim(), memberRole);
      setMemberName('');
      await openTeam(selected);
    } catch (e) {
      setError(errMsg(e, '添加成员失败'));
    } finally {
      setBusy(false);
    }
  };

  const handleRoleChange = async (member: TeamMember, role: string) => {
    if (!selected) return;
    setError('');
    try {
      await updateMemberRole(selected.id, member.id, role);
      await openTeam(selected);
    } catch (e) {
      setError(errMsg(e, '更新角色失败'));
    }
  };

  const handleRemoveMember = async (member: TeamMember) => {
    if (!selected) return;
    setError('');
    try {
      await removeMember(selected.id, member.id);
      await openTeam(selected);
    } catch (e) {
      setError(errMsg(e, '移除成员失败'));
    }
  };

  const handleCreateProject = async () => {
    if (!selected || !projectName.trim()) return;
    setError('');
    try {
      await createProject(selected.id, {
        name: projectName.trim(),
        description: projectDesc.trim() || undefined,
      });
      setProjectName('');
      setProjectDesc('');
      setProjects(await listProjects(selected.id));
    } catch (e) {
      setError(errMsg(e, '创建项目失败'));
    }
  };

  const handleDeleteTeam = async () => {
    if (!selected) return;
    if (!window.confirm(`确定解散团队「${selected.name}」吗？该操作不可恢复。`)) return;
    setError('');
    try {
      await deleteTeam(selected.id);
      setSelected(null);
      setProjects([]);
      await refreshTeams();
    } catch (e) {
      setError(errMsg(e, '解散团队失败'));
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-100">团队协作</h1>
            <p className="mt-1 text-sm text-slate-400">
              创建团队、邀请成员、共享项目，让安全测试在同一个空间里协同推进。
            </p>
          </div>
          <Button size="sm" variant="outline" onClick={() => void refreshTeams()}>
            <RefreshCw className="h-3.5 w-3.5" />
            刷新
          </Button>
        </header>

        {error ? (
          <div className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger-dim">
            {error}
          </div>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
          <Card className="self-start">
            <CardHeader
              title="我的团队"
              description={loading ? '加载中...' : `共 ${teams.length} 个团队`}
              action={
                <Button size="sm" variant="ghost" onClick={() => setShowCreate((v) => !v)}>
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              }
            />
            <CardBody className="space-y-2">
              {showCreate ? (
                <div className="space-y-2 rounded-lg border border-line bg-ink-950/60 p-3">
                  <Input
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    placeholder="团队名称"
                  />
                  <Input
                    value={teamDesc}
                    onChange={(e) => setTeamDesc(e.target.value)}
                    placeholder="简介（选填）"
                  />
                  <div className="flex gap-2">
                    <Button size="sm" loading={busy} onClick={() => void handleCreateTeam()}>
                      创建
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setShowCreate(false)}>
                      取消
                    </Button>
                  </div>
                </div>
              ) : null}

              {teams.length === 0 && !loading ? (
                <div className="py-6 text-center text-sm text-slate-500">
                  <Users className="mx-auto mb-2 h-8 w-8 text-slate-600" />
                  还没有团队，点右上角 + 创建
                </div>
              ) : null}

              {teams.map((team) => (
                <button
                  key={team.id}
                  type="button"
                  onClick={() => void openTeam(team)}
                  className={cn(
                    'w-full rounded-lg border px-3 py-2.5 text-left transition-colors',
                    selected?.id === team.id
                      ? 'border-accent/40 bg-accent/10'
                      : 'border-line bg-ink-950/40 hover:border-line-strong hover:bg-ink-900'
                  )}
                >
                  <div className="truncate text-sm font-medium text-slate-100">{team.name}</div>
                  <div className="mt-0.5 truncate text-xs text-slate-500">
                    {team.description || '暂无简介'}
                  </div>
                </button>
              ))}
            </CardBody>
          </Card>

          <div className="space-y-6">
            {selected ? (
              <>
                <Card>
                  <CardHeader
                    title={selected.name}
                    description={
                      <span className="flex items-center gap-1.5">
                        <Badge tone={ROLE_TONE[myRole || 'viewer']}>
                          {ROLE_LABEL[myRole || 'viewer']}
                        </Badge>
                        <span>{selected.description || '暂无简介'}</span>
                      </span>
                    }
                    action={
                      myRole === 'owner' ? (
                        <Button size="sm" variant="danger" onClick={() => void handleDeleteTeam()}>
                          <Trash2 className="h-3.5 w-3.5" />
                          解散
                        </Button>
                      ) : null
                    }
                  />
                  <CardBody className="space-y-5">
                    <div>
                      <div className="mb-2 flex items-center justify-between">
                        <h4 className="text-sm font-semibold text-slate-200">成员</h4>
                        <Badge tone="accent">{ROLE_LABEL.owner} · {selected.owner.username}</Badge>
                      </div>

                      {canManage ? (
                        <div className="mb-3 flex flex-wrap gap-2">
                          <Input
                            className="h-9 flex-1"
                            value={memberName}
                            onChange={(e) => setMemberName(e.target.value)}
                            placeholder="输入用户名邀请成员"
                          />
                          <select
                            value={memberRole}
                            onChange={(e) => setMemberRole(e.target.value)}
                            className="h-9 rounded-lg border border-line bg-ink-900 px-2 text-xs text-slate-200"
                          >
                            <option value="member">成员</option>
                            <option value="viewer">只读</option>
                            <option value="admin">管理员</option>
                          </select>
                          <Button size="sm" loading={busy} onClick={() => void handleAddMember()}>
                            邀请
                          </Button>
                        </div>
                      ) : null}

                      <div className="space-y-1.5">
                        {selected.members?.map((m) => (
                          <div
                            key={m.id}
                            className="flex items-center justify-between gap-3 rounded-lg border border-line bg-ink-950/40 px-3 py-2"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-sm text-slate-100">
                                {m.full_name || m.username}
                              </div>
                              <div className="text-xs text-slate-500">@{m.username}</div>
                            </div>
                            <div className="flex items-center gap-2">
                              {canManage ? (
                                <select
                                  value={m.role}
                                  onChange={(e) => void handleRoleChange(m, e.target.value)}
                                  className="h-8 rounded-md border border-line bg-ink-900 px-1.5 text-xs text-slate-200"
                                >
                                  <option value="member">成员</option>
                                  <option value="viewer">只读</option>
                                  <option value="admin">管理员</option>
                                </select>
                              ) : (
                                <Badge tone={ROLE_TONE[m.role]}>{ROLE_LABEL[m.role]}</Badge>
                              )}
                              {canManage ? (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => void handleRemoveMember(m)}
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-danger-dim" />
                                </Button>
                              ) : null}
                            </div>
                          </div>
                        ))}
                        {!selected.members?.length ? (
                          <p className="py-3 text-center text-xs text-slate-500">暂无其他成员</p>
                        ) : null}
                      </div>
                    </div>
                  </CardBody>
                </Card>

                <Card>
                  <CardHeader title="项目" description="团队共享的工作空间" />
                  <CardBody className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      <Input
                        className="h-9 flex-1"
                        value={projectName}
                        onChange={(e) => setProjectName(e.target.value)}
                        placeholder="新项目名称"
                      />
                      <Input
                        className="h-9 flex-1"
                        value={projectDesc}
                        onChange={(e) => setProjectDesc(e.target.value)}
                        placeholder="项目简介（选填）"
                      />
                      <Button size="sm" onClick={() => void handleCreateProject()}>
                        <Plus className="h-3.5 w-3.5" />
                        新建项目
                      </Button>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {projects.map((p) => (
                        <div
                          key={p.id}
                          className="rounded-lg border border-line bg-ink-950/40 px-3 py-2.5"
                        >
                          <div className="text-sm font-medium text-slate-100">{p.name}</div>
                          <div className="mt-0.5 line-clamp-2 text-xs text-slate-500">
                            {p.description || '暂无简介'}
                          </div>
                        </div>
                      ))}
                      {!projects.length ? (
                        <p className="py-3 text-center text-xs text-slate-500 sm:col-span-2">
                          暂无项目
                        </p>
                      ) : null}
                    </div>
                  </CardBody>
                </Card>
              </>
            ) : (
              <Card>
                <CardBody className="py-16 text-center text-slate-500">
                  <Users className="mx-auto mb-3 h-10 w-10 text-slate-600" />
                  从左侧选择一个团队，或创建一个新团队开始协作
                </CardBody>
              </Card>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
