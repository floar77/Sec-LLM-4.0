"""OS command injection / RCE probing.

A finding requires either a delayed response from an injected `sleep`, or a unique
echo marker appearing in the response — i.e. the target actually executed our command.
"""
import uuid
from typing import Any, Dict, List
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from tools.http_probe import fetch
from tools.registry import register_tool

_SLEEP_SECONDS = 3
_TIME_THRESHOLD_MS = int((_SLEEP_SECONDS - 0.5) * 1000)


def _with_param(url: str, param: str, value: str) -> str:
    parts = urlsplit(url)
    query = [(k, v) for k, v in parse_qsl(parts.query, keep_blank_values=True) if k != param]
    query.append((param, value))
    return urlunsplit(parts._replace(query=urlencode(query), fragment=""))


def _echo_payloads(marker: str) -> List[str]:
    return [
        f"; echo {marker}",
        f"| echo {marker}",
        f"& echo {marker}",
        f"$(echo {marker})",
    ]


@register_tool(
    name="cmdi_probe",
    description="Probe one parameter for OS command injection / RCE by injecting "
    "time-based (`sleep`) and echo-marker payloads; a delayed response or a reflected "
    "unique marker means the command was executed.",
    category="exploit",
    accepts="url",
    expects="findings_list",
    requires_provider=False,
)
async def cmdi_probe(url: str, param: str) -> dict:
    try:
        baseline = await fetch(url)
    except ValueError as error:
        return {"url": url, "status": "error", "error": str(error)[:300]}
    except Exception as error:
        return {"url": url, "status": "error", "error": f"baseline request failed: {error}"[:300]}

    marker = f"secmark{uuid.uuid4().hex[:10]}"
    results: List[Dict[str, Any]] = []
    findings: List[Dict[str, Any]] = []

    payloads: List[Dict[str, Any]] = [
        {"kind": "time_based", "payload": f"; sleep {_SLEEP_SECONDS}"},
    ]
    for payload in _echo_payloads(marker):
        payloads.append({"kind": "echo_marker", "payload": payload})

    for entry in payloads:
        payload = entry["payload"]
        try:
            probe = await fetch(_with_param(url, param, payload))
        except Exception as error:
            results.append({
                "payload": payload,
                "conclusive": False,
                "signal": "request_failed",
                "detail": str(error)[:200],
            })
            continue

        if entry["kind"] == "time_based":
            elapsed_ms = probe.get("elapsed_ms", 0)
            baseline_ms = baseline.get("elapsed_ms", 0)
            conclusive = elapsed_ms >= _TIME_THRESHOLD_MS and baseline_ms < _TIME_THRESHOLD_MS
            results.append({
                "payload": payload,
                "conclusive": conclusive,
                "signal": "time_delay" if conclusive else "no_delay",
                "detail": (
                    f"响应耗时 {elapsed_ms}ms（基线 {baseline_ms}ms）"
                    if conclusive
                    else f"未观测到明显延迟（{elapsed_ms}ms）"
                ),
                "url": probe["request"]["url"],
                "status": probe["status"],
                "response_excerpt": probe["response_meta"]["body_excerpt"],
                "request": probe["request"],
                "response": probe["response_meta"],
            })
            if conclusive:
                findings.append({
                    "title": f"OS command injection in {param}",
                    "severity": "Critical",
                    "evidence": payload,
                    "parameter": param,
                    "description": f"注入 sleep 后响应延迟 {elapsed_ms}ms，远超基线，目标执行了命令",
                    "evidence_kind": "http_response",
                })
        else:
            hit = marker in (probe.get("body") or "")
            results.append({
                "payload": payload,
                "conclusive": hit,
                "signal": "command_echo" if hit else "no_echo",
                "detail": (
                    f"响应中回显了注入的标记 {marker}"
                    if hit
                    else "响应中未出现命令输出标记"
                ),
                "url": probe["request"]["url"],
                "status": probe["status"],
                "response_excerpt": probe["response_meta"]["body_excerpt"],
                "request": probe["request"],
                "response": probe["response_meta"],
            })
            if hit:
                findings.append({
                    "title": f"OS command injection in {param}",
                    "severity": "Critical",
                    "evidence": payload,
                    "parameter": param,
                    "description": f"注入 `echo {marker}` 后，响应中回显了该唯一标记，目标执行了命令",
                    "evidence_kind": "http_response",
                })

    return {
        "url": url,
        "status": "success",
        "parameter": param,
        "payloads_tested": len(results),
        "vulnerable": bool(findings),
        "findings": findings,
        "leads": [],
        "results": results,
        "conclusion": "confirmed" if findings else "no_signal",
    }
