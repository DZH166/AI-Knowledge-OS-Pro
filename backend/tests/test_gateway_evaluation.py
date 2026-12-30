from __future__ import annotations

from types import SimpleNamespace

from scripts.evaluate_gateway import evaluate_gateway


def test_gateway_models_probe_is_safe_and_reports_visible_models(monkeypatch) -> None:
    class Response:
        status_code = 200
        is_success = True

        @staticmethod
        def json():
            return {"data": [{"id": "deepseek-chat"}, {"id": "deepseek-reasoner"}]}

    monkeypatch.setattr("scripts.evaluate_gateway.httpx.get", lambda *args, **kwargs: Response())
    monkeypatch.setattr(
        "scripts.evaluate_gateway.httpx.post",
        lambda *args, **kwargs: (_ for _ in ()).throw(AssertionError("completion must not run")),
    )
    result = evaluate_gateway(base_url="http://gateway/v1", model="deepseek-chat")
    assert result["models"]["status"] == "ready"
    assert result["models"]["visible_models"] == ["deepseek-chat", "deepseek-reasoner"]
    assert result["completion"]["status"] == "not_requested"


def test_gateway_probe_distinguishes_auth_required(monkeypatch) -> None:
    response = SimpleNamespace(status_code=401, is_success=False, json=lambda: {"error": "unauthorized"})
    monkeypatch.setattr("scripts.evaluate_gateway.httpx.get", lambda *args, **kwargs: response)
    result = evaluate_gateway(base_url="http://gateway/v1", model="deepseek-chat")
    assert result["models"]["status"] == "auth_required"
    assert result["models"]["http_status"] == 401
