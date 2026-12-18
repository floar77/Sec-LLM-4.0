"""Focused tests for the hardened main API without requiring MySQL or model services."""
import importlib.util
import os
import sys
import types

import pytest
from fastapi import BackgroundTasks, HTTPException, Response
from jose import jwt
from starlette.requests import Request

from core.auth.password import get_password_hash
from tests.test_security_hardening import _FakeRateCursor


def _install_missing_stubs():
    if importlib.util.find_spec("fastapi_mail") is None:
        module = types.ModuleType("fastapi_mail")

        class _Dummy:
            def __init__(self, *args, **kwargs):
                pass

        module.FastMail = _Dummy
        module.MessageSchema = _Dummy
        module.ConnectionConfig = _Dummy
        module.MessageType = types.SimpleNamespace(html="html")
        sys.modules["fastapi_mail"] = module
    if importlib.util.find_spec("langchain_community") is None:
        package = types.ModuleType("langchain_community")
        loaders = types.ModuleType("langchain_community.document_loaders")

        class _Loader:
            def __init__(self, *args, **kwargs):
                pass

        loaders.PyPDFLoader = _Loader
        loaders.TextLoader = _Loader
        sys.modules["langchain_community"] = package
        sys.modules["langchain_community.document_loaders"] = loaders
    if importlib.util.find_spec("langchain_chroma") is None:
        module = types.ModuleType("langchain_chroma")
        module.Chroma = type("Chroma", (), {"__init__": lambda self, *a, **k: None})
        sys.modules["langchain_chroma"] = module
    if importlib.util.find_spec("langchain_ollama") is None:
        module = types.ModuleType("langchain_ollama")
        module.OllamaEmbeddings = type(
            "OllamaEmbeddings", (), {"__init__": lambda self, *a, **k: None}
        )
        sys.modules["langchain_ollama"] = module
    if importlib.util.find_spec("openai") is None:
        module = types.ModuleType("openai")
        module.OpenAI = type("OpenAI", (), {"__init__": lambda self, *a, **k: None})
        sys.modules["openai"] = module


@pytest.fixture(scope="module")
def main_module(tmp_path_factory):
    _install_missing_stubs()
    previous = os.getcwd()
    os.chdir(tmp_path_factory.mktemp("main_security"))
    try:
        import main

        yield main
    finally:
        os.chdir(previous)


class _MainCursor(_FakeRateCursor):
    def __init__(self, users, rate_rows=None):
        super().__init__()
        self.rows = rate_rows if rate_rows is not None else {}
        self.users = users
        self.result = None
        self.result_kind = None
        self.updated = []

    def __enter__(self):
        return self

    def __exit__(self, *_):
        pass

    def execute(self, sql, params=()):
        statement = " ".join(sql.split())
        if statement.startswith("SELECT * FROM users WHERE username=%s"):
            self.result_kind = "user"
            self.result = self.users.get(params[0])
            return
        if statement.startswith("SELECT id, username, is_active FROM users WHERE email=%s"):
            self.result_kind = "user"
            self.result = next(
                (user for user in self.users.values() if user.get("email") == params[0]),
                None,
            )
            return
        if statement.startswith("SELECT id FROM users WHERE username=%s OR email=%s"):
            self.result_kind = "user"
            self.result = next(
                (
                    user
                    for user in self.users.values()
                    if user.get("username") == params[0] or user.get("email") == params[1]
                ),
                None,
            )
            return
        if statement.startswith("UPDATE users"):
            self.result_kind = None
            self.updated.append((statement, params))
            self.rowcount = 1
            return
        super().execute(sql, params)
        self.result_kind = None

    def fetchone(self):
        if self.result_kind == "user":
            return self.result
        return super().fetchone()


class _MainDB:
    def __init__(self, users):
        self.users = users
        self.rate_rows = {}
        self.connections = []

    def cursor(self):
        cursor = _MainCursor(self.users, self.rate_rows)
        self.connections.append(cursor)
        return cursor

    def __enter__(self):
        return self

    def __exit__(self, *_):
        pass


def _request(path="/api/login", ip="203.0.113.10"):
    return Request(
        {
            "type": "http",
            "method": "POST",
            "path": path,
            "headers": [],
            "client": (ip, 12345),
            "scheme": "http",
            "server": ("testserver", 80),
        }
    )


def test_login_sets_httponly_cookie_with_token_version(main_module):
    user = {
        "id": 1,
        "username": "admin",
        "hashed_password": get_password_hash("StrongPass123!"),
        "email": "admin@example.com",
        "full_name": "Admin",
        "role": "admin",
        "is_active": True,
        "token_version": 3,
    }
    db = _MainDB({"admin": user})
    response = Response()
    result = main_module.login(
        main_module.LoginRequest(username="admin", password="StrongPass123!"),
        _request(),
        response,
        db,
    )
    cookie = response.headers.get("set-cookie", "")
    assert result.token_type == "bearer"
    assert "access_token=" in cookie
    assert "HttpOnly" in cookie
    assert "SameSite=lax" in cookie
    payload = jwt.decode(
        result.access_token,
        main_module.SECRET_KEY,
        algorithms=[main_module.ALGORITHM],
    )
    assert payload["sub"] == "admin"
    assert payload["ver"] == 3


def test_login_failures_are_rate_limited_across_requests(main_module, monkeypatch):
    user = {
        "id": 1,
        "username": "admin",
        "hashed_password": get_password_hash("StrongPass123!"),
        "is_active": True,
        "token_version": 0,
    }
    db = _MainDB({"admin": user})
    monkeypatch.setattr(main_module.settings, "LOGIN_MAX_FAILURES", 2)
    for _ in range(2):
        with pytest.raises(HTTPException) as error:
            main_module.login(
                main_module.LoginRequest(username="admin", password="wrong-password"),
                _request(),
                Response(),
                db,
            )
        assert error.value.status_code == 401
    with pytest.raises(HTTPException) as error:
        main_module.login(
            main_module.LoginRequest(username="admin", password="wrong-password"),
            _request(),
            Response(),
            db,
        )
    assert error.value.status_code == 429


def test_logout_revokes_tokens_and_clears_cookie(main_module, monkeypatch):
    db = _MainDB({})
    monkeypatch.setattr(main_module, "get_db_connection", lambda: db)
    response = Response()
    result = main_module.logout(response, {"id": 1, "role": "admin"})
    assert result["status"] == "success"
    updates = [entry for cursor in db.connections for entry in cursor.updated]
    assert any("token_version=token_version+1" in statement for statement, _ in updates)
    assert "access_token=\"\"" in response.headers.get("set-cookie", "")


@pytest.mark.asyncio
async def test_resend_verification_does_not_enumerate_email(main_module, monkeypatch):
    monkeypatch.setattr(main_module, "_mail_config_ready", lambda: True)
    db = _MainDB({})
    result = await main_module.resend_verification(
        main_module.ResendVerificationRequest(email="missing@example.com"),
        BackgroundTasks(),
        _request("/api/resend-verification"),
        db,
    )
    assert result["status"] == "success"
    assert "如果该邮箱存在" in result["message"]
