from pathlib import Path

from fastapi.testclient import TestClient

from app.core.config import settings
from app.main import app


def test_backend_trusted_host_allows_loopback_and_test_client_hosts() -> None:
    client = TestClient(app)

    assert client.get("/health", headers={"host": "localhost"}).status_code == 200
    assert client.get("/health", headers={"host": "127.0.0.1"}).status_code == 200
    assert client.get("/health", headers={"host": "testserver"}).status_code == 200


def test_backend_trusted_host_rejects_unlisted_host() -> None:
    response = TestClient(app).get("/health", headers={"host": "outside.example"})

    assert response.status_code == 400


def test_frontend_declares_baseline_security_headers() -> None:
    config = (Path(__file__).resolve().parents[2] / "frontend" / "next.config.ts").read_text(encoding="utf-8")

    for header in ("X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy", "Permissions-Policy"):
        assert header in config
    assert settings.backend_allowed_hosts == ["localhost", "127.0.0.1", "[::1]", "testserver"]
