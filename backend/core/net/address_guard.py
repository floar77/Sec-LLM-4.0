"""Validated DNS/connection helpers shared by HTTP probes and browser checks."""
from __future__ import annotations

import asyncio
import ipaddress
import socket
from typing import Any, Iterable, List, Optional, Tuple


def _is_blocked_address(address: ipaddress._BaseAddress) -> bool:
    """Block everything that is not globally routable (including CGNAT and metadata)."""
    return not address.is_global


def validate_resolved_addresses(addresses: Iterable[ipaddress._BaseAddress]) -> None:
    from config import settings

    if getattr(settings, "AGENT_ALLOW_PRIVATE_TARGETS", False):
        return
    blocked = [str(address) for address in addresses if _is_blocked_address(address)]
    if blocked:
        raise ValueError(f"目标解析到内网/保留地址: {', '.join(sorted(set(blocked))[:3])}")


def parse_address(raw: str) -> ipaddress._BaseAddress:
    return ipaddress.ip_address(str(raw).split("%", 1)[0])


def resolve_host(hostname: str, port: Optional[int] = None) -> List[Tuple[ipaddress._BaseAddress, int, Any]]:
    """Resolve a hostname once, validate every result, and return the pinned addresses."""
    try:
        infos = socket.getaddrinfo(hostname, port, type=socket.SOCK_STREAM)
    except OSError as error:
        raise ValueError(f"目标无法解析: {hostname}") from error
    resolved: List[Tuple[ipaddress._BaseAddress, int, Any]] = []
    for family, _type, _proto, _canonname, sockaddr in infos:
        raw = str(sockaddr[0]).split("%", 1)[0]
        try:
            address = ipaddress.ip_address(raw)
        except ValueError as error:
            raise ValueError(f"目标解析结果不是 IP 地址: {raw}") from error
        resolved.append((address, family, sockaddr))
    if not resolved:
        raise ValueError(f"目标没有可用的 IP 地址: {hostname}")
    validate_resolved_addresses(address for address, _family, _sockaddr in resolved)
    return resolved


async def resolve_host_async(hostname: str, port: Optional[int]) -> List[Tuple[ipaddress._BaseAddress, Any]]:
    loop = asyncio.get_running_loop()
    try:
        infos = await loop.getaddrinfo(hostname, port, type=socket.SOCK_STREAM)
    except OSError as error:
        raise ValueError(f"目标无法解析: {hostname}") from error
    resolved: List[Tuple[ipaddress._BaseAddress, Any]] = []
    for _family, _type, _proto, _canonname, sockaddr in infos:
        raw = str(sockaddr[0]).split("%", 1)[0]
        try:
            address = ipaddress.ip_address(raw)
        except ValueError as error:
            raise ValueError(f"目标解析结果不是 IP 地址: {raw}") from error
        resolved.append((address, sockaddr))
    if not resolved:
        raise ValueError(f"目标没有可用的 IP 地址: {hostname}")
    validate_resolved_addresses(address for address, _sockaddr in resolved)
    return resolved


class GuardedAsyncNetworkBackend:
    """httpcore backend that connects to the exact IP validated at connection time.

    This closes the DNS-rebinding gap between the pre-flight URL check and httpx's
    actual TCP connection. TLS SNI remains the original hostname because httpcore
    uses the request origin when starting TLS.
    """

    def __init__(self, inner: Any):
        self._inner = inner

    async def connect_tcp(
        self,
        host: str,
        port: int,
        timeout: Optional[float] = None,
        local_address: Optional[str] = None,
        socket_options: Optional[Any] = None,
    ) -> Any:
        resolved = await resolve_host_async(host, port)
        last_error: Optional[Exception] = None
        for address, _sockaddr in resolved:
            try:
                return await self._inner.connect_tcp(
                    str(address),
                    port,
                    timeout=timeout,
                    local_address=local_address,
                    socket_options=socket_options,
                )
            except Exception as error:  # try the next already-validated address
                last_error = error
        if last_error is not None:
            raise last_error
        raise ValueError(f"目标没有可连接的已验证地址: {host}")

    async def connect_unix_socket(
        self,
        path: str,
        timeout: Optional[float] = None,
        socket_options: Optional[Any] = None,
    ) -> Any:
        raise ValueError("Unix domain sockets are not allowed for agent HTTP probes")

    async def sleep(self, seconds: float) -> None:
        await self._inner.sleep(seconds)


def guarded_http_transport():
    """Create a no-proxy httpx transport with DNS-pinning enforcement."""
    import httpx

    transport = httpx.AsyncHTTPTransport(trust_env=False, retries=0)
    pool = getattr(transport, "_pool", None)
    inner = getattr(pool, "_network_backend", None)
    if inner is None:
        raise RuntimeError("HTTP transport does not expose a pinning-capable network backend")
    pool._network_backend = GuardedAsyncNetworkBackend(inner)
    return transport
