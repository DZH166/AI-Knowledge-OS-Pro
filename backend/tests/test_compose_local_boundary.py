from pathlib import Path


def test_compose_published_ports_are_loopback_bound_by_default() -> None:
    compose = (Path(__file__).resolve().parents[2] / "docker-compose.yml").read_text(encoding="utf-8")

    assert '"127.0.0.1:6379:6379"' in compose
    assert '"127.0.0.1:6333:6333"' in compose
    assert '"127.0.0.1:6334:6334"' in compose
    assert '"127.0.0.1:8000:8000"' in compose
    assert '"127.0.0.1:3000:3000"' in compose
    assert "BACKEND_ALLOWED_HOSTS: localhost,127.0.0.1,[::1]" in compose
