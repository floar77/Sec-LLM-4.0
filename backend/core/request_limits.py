"""ASGI request-size limits and low-risk security response headers."""
from __future__ import annotations

import json
from typing import Callable, Dict


def _response(status: int, detail: str) -> tuple[dict, dict]:
    body = json.dumps({"detail": detail}, ensure_ascii=False).encode("utf-8")
    return (
        {
            "type": "http.response.start",
            "status": status,
            "headers": [
                (b"content-type", b"application/json; charset=utf-8"),
                (b"content-length", str(len(body)).encode("ascii")),
                (b"x-content-type-options", b"nosniff"),
            ],
        },
        {"type": "http.response.body", "body": body},
    )


class RequestBodyLimitMiddleware:
    """Reject oversized JSON and multipart requests before parsing them."""

    def __init__(self, app, *, json_limit: int, upload_limit: int):
        self.app = app
        self.json_limit = int(json_limit)
        self.upload_limit = int(upload_limit)

    def _limit_for(self, scope: dict) -> int:
        path = str(scope.get("path") or "")
        return self.upload_limit if path == "/api/upload" else self.json_limit

    async def __call__(self, scope: dict, receive: Callable, send: Callable) -> None:
        if scope.get("type") != "http":
            await self.app(scope, receive, send)
            return

        limit = self._limit_for(scope)
        headers = {key.lower(): value for key, value in scope.get("headers") or []}
        raw_length = headers.get(b"content-length")
        if raw_length:
            try:
                if int(raw_length) > limit:
                    start, body = _response(413, "请求体超过大小限制")
                    await send(start)
                    await send(body)
                    return
            except ValueError:
                start, body = _response(400, "无效的 Content-Length")
                await send(start)
                await send(body)
                return

        chunks: list[bytes] = []
        received = 0
        while True:
            message = await receive()
            if message.get("type") == "http.disconnect":
                return
            if message.get("type") != "http.request":
                continue
            chunk = message.get("body") or b""
            received += len(chunk)
            if received > limit:
                start, body = _response(413, "请求体超过大小限制")
                await send(start)
                await send(body)
                return
            chunks.append(chunk)
            if not message.get("more_body", False):
                break

        body_bytes = b"".join(chunks)
        delivered = False

        async def replay_receive() -> dict:
            nonlocal delivered
            if not delivered:
                delivered = True
                return {"type": "http.request", "body": body_bytes, "more_body": False}
            return await receive()

        await self.app(scope, replay_receive, send)


class SecurityHeadersMiddleware:
    """Add conservative browser hardening headers to every HTTP response."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope: dict, receive: Callable, send: Callable) -> None:
        if scope.get("type") != "http":
            await self.app(scope, receive, send)
            return

        async def guarded_send(message: dict) -> None:
            if message.get("type") == "http.response.start":
                headers: Dict[bytes, bytes] = dict(message.get("headers") or [])
                headers.setdefault(b"x-content-type-options", b"nosniff")
                headers.setdefault(b"x-frame-options", b"DENY")
                headers.setdefault(b"referrer-policy", b"no-referrer")
                headers.setdefault(
                    b"permissions-policy",
                    b"camera=(), microphone=(), geolocation=()",
                )
                message = {**message, "headers": list(headers.items())}
            await send(message)

        await self.app(scope, receive, guarded_send)
