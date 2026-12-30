from __future__ import annotations

from types import SimpleNamespace

from app.core.config import settings
from app.services.system_service import system_service


def test_gateway_probe_reports_auth_required_without_generation(monkeypatch) -> None:
    monkeypatch.setattr(settings, "demo_mode", False)
    monkeypatch.setattr(settings, "llm_base_url", "http://gateway/v1")
    monkeypatch.setattr(settings, "llm_api_key", None)
    monkeypatch.setattr(settings, "ai_gateway_api_key", None)
    response = SimpleNamespace(status_code=401, is_success=False, json=lambda: {"error": "unauthorized"})
    monkeypatch.setattr("app.services.system_service.httpx.get", lambda *args, **kwargs: response)
    result = system_service.test_gateway()
    assert result.ok is False
    assert result.status == "auth_required"
    assert result.details["http_status"] == 401
