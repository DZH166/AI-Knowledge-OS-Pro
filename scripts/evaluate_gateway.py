"""Evaluate an OpenAI-compatible gateway without leaking credentials.

The default command only calls GET /models. Completion calls are opt-in so a
normal health check cannot unexpectedly consume quota or create a model run.
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path
from typing import Any

import httpx

ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "backend"
if str(BACKEND) not in sys.path:
    sys.path.insert(0, str(BACKEND))

from app.core.config import settings  # noqa: E402


def _headers(api_key: str | None) -> dict[str, str]:
    return {"Authorization": f"Bearer {api_key}"} if api_key else {}


def _base_url(value: str) -> str:
    return value.rstrip("/")


def evaluate_gateway(
    *,
    base_url: str,
    model: str,
    api_key: str | None = None,
    timeout: float = 10,
    run_completion: bool = False,
) -> dict[str, Any]:
    base = _base_url(base_url)
    result: dict[str, Any] = {
        "base_url": base,
        "model": model,
        "key_supplied": bool(api_key),
        "models": {"status": "not_checked"},
        "completion": {"status": "not_requested"},
    }
    headers = _headers(api_key)
    started = time.perf_counter()
    try:
        response = httpx.get(f"{base}/models", headers=headers, timeout=timeout)
    except Exception as exc:
        result["models"] = {
            "status": "unreachable",
            "error": type(exc).__name__,
            "message": str(exc)[:240],
            "duration_ms": int((time.perf_counter() - started) * 1000),
        }
        return result

    models_payload: Any = None
    try:
        models_payload = response.json()
    except ValueError:
        models_payload = None
    visible_models: list[str] = []
    if isinstance(models_payload, dict) and isinstance(models_payload.get("data"), list):
        visible_models = [
            str(item.get("id"))
            for item in models_payload["data"]
            if isinstance(item, dict) and item.get("id")
        ]
    result["models"] = {
        "status": "ready" if response.is_success else "auth_required" if response.status_code in {401, 403} else "failed",
        "http_status": response.status_code,
        "visible_models": visible_models[:100],
        "duration_ms": int((time.perf_counter() - started) * 1000),
    }
    if not response.is_success:
        result["models"]["message"] = "网关拒绝了模型列表请求。请检查网关认证方式或本地服务状态。"
        return result

    if not run_completion:
        return result

    started = time.perf_counter()
    try:
        completion = httpx.post(
            f"{base}/chat/completions",
            headers={**headers, "Content-Type": "application/json"},
            json={
                "model": model,
                "messages": [{"role": "user", "content": "Reply with exactly OK."}],
                "temperature": 0,
                "max_tokens": 8,
            },
            timeout=timeout,
        )
        completion_payload: Any = None
        try:
            completion_payload = completion.json()
        except ValueError:
            completion_payload = None
        result["completion"] = {
            "status": "passed" if completion.is_success else "failed",
            "http_status": completion.status_code,
            "duration_ms": int((time.perf_counter() - started) * 1000),
            "has_choices": bool(isinstance(completion_payload, dict) and completion_payload.get("choices")),
        }
        if not completion.is_success:
            result["completion"]["message"] = "网关拒绝了生成请求。"
    except Exception as exc:
        result["completion"] = {
            "status": "failed",
            "error": type(exc).__name__,
            "message": str(exc)[:240],
            "duration_ms": int((time.perf_counter() - started) * 1000),
        }
    return result


def main() -> int:
    parser = argparse.ArgumentParser(description="诊断 OpenAI-compatible 网关，不默认调用模型生成。")
    parser.add_argument("--base-url", default=settings.resolved_llm_base_url)
    parser.add_argument("--model", default=settings.llm_model)
    parser.add_argument("--api-key", default=settings.resolved_llm_api_key)
    parser.add_argument("--timeout", type=float, default=settings.llm_timeout_seconds)
    parser.add_argument("--run-completion", action="store_true", help="额外执行一次最小真实生成请求")
    parser.add_argument("--strict", action="store_true", help="网关不可用或生成失败时返回非零退出码")
    parser.add_argument("--json-output", type=Path)
    args = parser.parse_args()
    result = evaluate_gateway(
        base_url=args.base_url,
        model=args.model,
        api_key=args.api_key,
        timeout=args.timeout,
        run_completion=args.run_completion,
    )
    if args.json_output:
        args.json_output.parent.mkdir(parents=True, exist_ok=True)
        args.json_output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result, ensure_ascii=False, indent=2))
    failed = result["models"]["status"] not in {"ready"} or (
        args.run_completion and result["completion"]["status"] != "passed"
    )
    return 2 if args.strict and failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
