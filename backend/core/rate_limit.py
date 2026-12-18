"""Database-backed fixed-window rate limits shared across workers."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
import hashlib
import time


def _key_hash(bucket: str, key: str) -> str:
    return hashlib.sha256(f"{bucket}\0{key}".encode("utf-8")).hexdigest()


def _window_start(window_seconds: int) -> int:
    width = max(1, int(window_seconds))
    return int(time.time() // width) * width


def retry_after(window_seconds: int) -> int:
    width = max(1, int(window_seconds))
    now = int(time.time())
    return max(1, width - (now % width))


def current_hits(cursor, bucket: str, key: str, window_seconds: int) -> int:
    cursor.execute(
        """
        SELECT hits FROM api_rate_limits
        WHERE bucket=%s AND key_hash=%s AND window_start=%s
        """,
        (bucket, _key_hash(bucket, key), _window_start(window_seconds)),
    )
    row = cursor.fetchone()
    if not row:
        return 0
    return int(row.get("hits", 0) or 0)


def record_hit(
    cursor,
    bucket: str,
    key: str,
    window_seconds: int,
    amount: int = 1,
) -> int:
    width = max(1, int(window_seconds))
    start = _window_start(width)
    expires = datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(seconds=width * 2)
    cursor.execute(
        """
        INSERT INTO api_rate_limits (bucket, key_hash, window_start, hits, expires_at)
        VALUES (%s, %s, %s, %s, %s)
        ON DUPLICATE KEY UPDATE hits = hits + VALUES(hits)
        """,
        (bucket, _key_hash(bucket, key), start, max(1, int(amount)), expires),
    )
    return current_hits(cursor, bucket, key, width)


def consume_limit(
    cursor,
    bucket: str,
    key: str,
    limit: int,
    window_seconds: int,
    amount: int = 1,
) -> int:
    """Record a request and return 0 when allowed, otherwise seconds to wait."""
    hits = record_hit(cursor, bucket, key, window_seconds, amount=amount)
    return 0 if hits <= int(limit) else retry_after(window_seconds)


def clear_limit(cursor, bucket: str, key: str) -> None:
    cursor.execute(
        "DELETE FROM api_rate_limits WHERE bucket=%s AND key_hash=%s",
        (bucket, _key_hash(bucket, key)),
    )


def cleanup_expired(cursor) -> int:
    cursor.execute("DELETE FROM api_rate_limits WHERE expires_at < UTC_TIMESTAMP()")
    return int(cursor.rowcount or 0)
