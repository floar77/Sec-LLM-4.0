"""Regression tests for the security hardening changes."""
import asyncio
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from config import resolve_jwt_secret, settings
from core.auth.dependencies import _request_token
from core.auth.jwt import create_access_token, get_current_user
from core.net.address_guard import (
    _is_blocked_address,
    guarded_http_transport,
    parse_address,
    resolve_host,
)
from core.net.session_store import SessionStore
from core.rate_limit import clear_limit, consume_limit, current_hits, record_hit
from core.request_limits import RequestBodyLimitMiddleware, SecurityHeadersMiddleware
from core.safety.scope import (
    ScopeError,
    agent_execution_context,
    build_scope,
    current_session_namespace,
    enforce_agent_tool_allowed,
    enforce_agent_url_scope,
)
from tools.shell import _enforce_shell_scope


def test_jwt_secret_validation_and_ephemeral_dev_secret():
    with pytest.raises(RuntimeError):
        resolve_jwt_secret("default-unsafe-secret-key", "dev")
    with pytest.raises(RuntimeError):
        resolve_jwt_secret("change-me-to-a-random-64-char-string", "prod")
    with pytest.raises(RuntimeError):
        resolve_jwt_secret("too-short", "dev")
    with pytest.raises(RuntimeError):
        resolve_jwt_secret("", "prod")
    assert len(resolve_jwt_secret("", "dev")) >= 32
    strong = "s" * 40
    assert resolve_jwt_secret(strong, "prod") == strong


def test_jwt_token_version_is_enforced():
    class Cursor:
        def __enter__(self):
            return self

        def __exit__(self, *_):
            pass

        def execute(self, *_):
            pass

        def fetchone(self):
            return {
                "username": "alice",
                "is_active": True,
                "token_version": 2,
            }

    class DB:
        def cursor(self):
            return Cursor()

    current = create_access_token({"sub": "alice", "ver": 2})
    assert asyncio.run(get_current_user(current, DB())) is not None
    stale = create_access_token({"sub": "alice", "ver": 1})
    assert asyncio.run(get_current_user(stale, DB())) is None


def test_bearer_or_cookie_token_extraction():
    request = SimpleNamespace(cookies={"access_token": "cookie-token"})
    assert _request_token(request, None) == "cookie-token"
    assert _request_token(request, "bearer-token") == "bearer-token"
    assert _request_token(SimpleNamespace(cookies={}), None) is None


def test_agent_context_enforces_scope_tool_and_session_namespace():
    scope = build_scope(
        "https://example.com",
        env_mode="dev",
        allowed_targets="example.com",
    )
    with agent_execution_context(
        user_id=7,
        session_id="session-a",
        scope=scope,
        allowed_tools=frozenset({"browser_navigate"}),
    ):
        enforce_agent_url_scope("https://example.com/path")
        with pytest.raises(ScopeError):
            enforce_agent_url_scope("https://other.example/path")
        enforce_agent_tool_allowed("browser_navigate")
        with pytest.raises(ScopeError):
            enforce_agent_tool_allowed("shell_exec")
        assert current_session_namespace() == "user:7:session:session-a"

    expired = SimpleNamespace(
        target="https://example.com",
        host="example.com",
        allowed_hosts=["example.com"],
        expired=lambda: True,
    )
    from core.safety.scope import assert_in_scope

    with pytest.raises(ScopeError):
        assert_in_scope(expired, "https://example.com/path")


def test_session_store_isolated_between_agent_sessions(tmp_path):
    store = SessionStore(root=str(tmp_path), ttl=60)
    state_a = {"cookies": [{"name": "sid", "value": "a"}], "origins": []}
    state_b = {"cookies": [{"name": "sid", "value": "b"}], "origins": []}

    with agent_execution_context(user_id=1, session_id="session-a"):
        assert store.save("https://example.com", state_a)["reusable"] is True
    with agent_execution_context(user_id=1, session_id="session-b"):
        assert store.load("https://example.com") is None
        store.save("https://example.com", state_b)
        store.clear_namespace()
        assert store.load("https://example.com") is None
    with agent_execution_context(user_id=1, session_id="session-a"):
        assert store.load("https://example.com") == state_a


def test_address_guard_blocks_non_global_addresses(monkeypatch):
    for address in (
        "127.0.0.1",
        "10.0.0.5",
        "169.254.169.254",
        "100.64.0.1",
        "::1",
    ):
        assert _is_blocked_address(parse_address(address))
    assert not _is_blocked_address(parse_address("8.8.8.8"))
    monkeypatch.setattr(settings, "AGENT_ALLOW_PRIVATE_TARGETS", False)
    with pytest.raises(ValueError):
        resolve_host("127.0.0.1")
    monkeypatch.setattr(settings, "AGENT_ALLOW_PRIVATE_TARGETS", True)
    assert resolve_host("127.0.0.1")[0][0] == parse_address("127.0.0.1")


def test_http_transport_uses_guarded_network_backend():
    transport = guarded_http_transport()
    assert type(transport._pool._network_backend).__name__ == "GuardedAsyncNetworkBackend"


def test_shell_network_commands_stay_inside_task_scope():
    scope = build_scope(
        "https://example.com",
        env_mode="dev",
        allowed_targets="example.com",
    )
    with agent_execution_context(user_id=1, session_id="s", scope=scope):
        _enforce_shell_scope("nmap", ["nmap", "-sV", "example.com"])
        with pytest.raises(ScopeError):
            _enforce_shell_scope("nmap", ["nmap", "8.8.8.8"])
        with pytest.raises((ScopeError, ValueError)):
            _enforce_shell_scope("nmap", ["nmap", "10.0.0.0/24"])

    with agent_execution_context(user_id=1, session_id="s", scope=None):
        with pytest.raises(ScopeError):
            _enforce_shell_scope("nmap", ["nmap", "example.com"])


class _FakeRateCursor:
    def __init__(self):
        self.rows = {}
        self.last = None
        self.rowcount = 0

    def execute(self, sql, params=()):
        statement = " ".join(sql.split())
        if statement.startswith("INSERT INTO api_rate_limits"):
            bucket, key_hash, start, hits, _expires = params
            row_key = (bucket, key_hash, start)
            self.rows[row_key] = self.rows.get(row_key, 0) + hits
            self.rowcount = 1
        elif statement.startswith("SELECT hits FROM api_rate_limits"):
            bucket, key_hash, start = params
            hits = self.rows.get((bucket, key_hash, start))
            self.last = {"hits": hits} if hits is not None else None
        elif statement.startswith("DELETE FROM api_rate_limits WHERE bucket"):
            bucket, key_hash = params
            removed = sum(1 for key in list(self.rows) if key[:2] == (bucket, key_hash))
            self.rows = {k: v for k, v in self.rows.items() if k[:2] != (bucket, key_hash)}
            self.rowcount = removed
        else:
            self.rowcount = 0

    def fetchone(self):
        return self.last


def test_database_rate_limiter_counts_and_clears():
    cursor = _FakeRateCursor()
    assert current_hits(cursor, "login", "alice", 60) == 0
    assert consume_limit(cursor, "login", "alice", 2, 60) == 0
    assert record_hit(cursor, "login", "alice", 60) == 2
    assert consume_limit(cursor, "login", "alice", 2, 60) > 0
    clear_limit(cursor, "login", "alice")
    assert current_hits(cursor, "login", "alice", 60) == 0


class _RecordingApp:
    def __init__(self):
        self.body = None

    async def __call__(self, scope, receive, send):
        message = await receive()
        self.body = message.get("body", b"")
        await send({"type": "http.response.start", "status": 200, "headers": []})
        await send({"type": "http.response.body", "body": b"ok"})


def _run_asgi(app, path, chunks, headers=None):
    scope = {
        "type": "http",
        "method": "POST",
        "path": path,
        "headers": headers or [],
    }
    queue = list(chunks)
    sent = []

    async def receive():
        if queue:
            chunk = queue.pop(0)
            return {"type": "http.request", "body": chunk, "more_body": bool(queue)}
        return {"type": "http.disconnect"}

    async def send(message):
        sent.append(message)

    asyncio.run(app(scope, receive, send))
    return sent


def test_request_body_limit_rejects_large_and_replays_small_body():
    inner = _RecordingApp()
    app = RequestBodyLimitMiddleware(inner, json_limit=10, upload_limit=20)
    rejected = _run_asgi(app, "/api/chat", [b"x" * 11])
    assert rejected[0]["status"] == 413
    assert inner.body is None

    accepted = _run_asgi(app, "/api/chat", [b"12345", b"67890"])
    assert accepted[0]["status"] == 200
    assert inner.body == b"1234567890"


def test_security_headers_are_added():
    inner = _RecordingApp()
    app = SecurityHeadersMiddleware(inner)
    sent = _run_asgi(app, "/", [b""])
    headers = dict(sent[0]["headers"])
    assert headers[b"x-content-type-options"] == b"nosniff"
    assert headers[b"x-frame-options"] == b"DENY"


@pytest.mark.asyncio
async def test_agent_endpoints_require_allowed_role(monkeypatch):
    from api.agent import get_agent_user

    monkeypatch.setattr(settings, "AGENT_ALLOWED_ROLES", "admin")
    admin = await get_agent_user({"id": 1, "role": "admin"})
    assert admin["role"] == "admin"
    with pytest.raises(HTTPException) as error:
        await get_agent_user({"id": 2, "role": "user"})
    assert error.value.status_code == 403
