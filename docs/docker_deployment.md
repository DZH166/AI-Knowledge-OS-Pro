# Docker Deployment

Docker Compose is currently used for local supporting services, not a full production application deployment.

All published ports are bound to `127.0.0.1` by default. This keeps the local Redis, Qdrant, API and frontend services off the LAN. If you intentionally deploy behind a reverse proxy or on another machine, change the bindings together with authentication, TLS and the backend Host allowlist. Changing the port binding alone is not a production security setup.

## Implemented Services

The current Compose file supports:

- Redis for RQ background tasks.
- Qdrant for vector search.

Validate configuration:

```powershell
docker compose config --quiet
```

Start services:

```powershell
docker compose up -d redis qdrant
```

Stop services:

```powershell
docker compose down
```

## Application Runtime

Current recommended demo runtime:

- Run Redis and Qdrant in Docker.
- Run FastAPI locally.
- Run Next.js locally.

## Planned V4.0 Improvements

- Optional full-stack Compose profile.
- Worker service documentation.
- Volume and backup notes.
- Healthcheck notes.

## Limitations

- Do not present the current Compose setup as full production deployment.
- Provider secrets must still be injected through environment variables, not committed files.
