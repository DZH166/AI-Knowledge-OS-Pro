"""Create, verify, and restore a Qdrant collection snapshot.

The snapshot file is downloaded from the Qdrant service and accompanied by a
small JSON sidecar. Restoring is deliberately explicit because Qdrant must be
able to reach the snapshot location. A local path on the workstation is not a
valid remote location for a containerized Qdrant service.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import quote

import httpx

ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "backend"
if str(BACKEND) not in sys.path:
    sys.path.insert(0, str(BACKEND))

from app.core.config import settings  # noqa: E402
from qdrant_client import QdrantClient  # noqa: E402

SNAPSHOT_FORMAT = "evidence-os-qdrant-snapshot"
SNAPSHOT_VERSION = 1


class QdrantSnapshotError(RuntimeError):
    """Raised when a Qdrant snapshot operation cannot be completed safely."""


def _sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def _headers(api_key: str | None) -> dict[str, str]:
    return {"api-key": api_key} if api_key else {}


def _snapshot_url(base_url: str, collection: str, snapshot_name: str) -> str:
    base = base_url.rstrip("/")
    return f"{base}/collections/{quote(collection, safe='')}/snapshots/{quote(snapshot_name, safe='')}"


def _sidecar_path(snapshot_path: Path) -> Path:
    return snapshot_path.with_name(snapshot_path.name + ".json")


def verify_snapshot(snapshot_path: Path) -> dict[str, Any]:
    snapshot_path = snapshot_path.resolve()
    sidecar = _sidecar_path(snapshot_path)
    if not snapshot_path.is_file():
        raise QdrantSnapshotError(f"快照文件不存在：{snapshot_path}")
    if not sidecar.is_file():
        raise QdrantSnapshotError(f"快照缺少 sidecar 清单：{sidecar}")
    try:
        manifest = json.loads(sidecar.read_text(encoding="utf-8"))
    except (OSError, UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise QdrantSnapshotError(f"快照 sidecar 无法解析：{exc}") from exc
    if manifest.get("format") != SNAPSHOT_FORMAT or manifest.get("version") != SNAPSHOT_VERSION:
        raise QdrantSnapshotError("快照格式或版本不受支持。")
    expected_size = int(manifest.get("size", -1))
    expected_hash = str(manifest.get("sha256", ""))
    actual_size = snapshot_path.stat().st_size
    actual_hash = _sha256(snapshot_path)
    if actual_size != expected_size:
        raise QdrantSnapshotError("快照文件大小与 sidecar 不一致。")
    if actual_hash != expected_hash:
        raise QdrantSnapshotError("快照文件 SHA-256 指纹与 sidecar 不一致。")
    return manifest


def create_snapshot(
    *,
    qdrant_url: str,
    collection: str,
    output: Path,
    api_key: str | None = None,
    timeout: float = 30,
) -> dict[str, Any]:
    output = output.resolve()
    if output.exists() or _sidecar_path(output).exists():
        raise QdrantSnapshotError(f"拒绝覆盖已有快照或 sidecar：{output}")
    output.parent.mkdir(parents=True, exist_ok=True)
    client = QdrantClient(
        url=qdrant_url,
        api_key=api_key,
        timeout=timeout,
        check_compatibility=False,
    )
    try:
        description = client.create_snapshot(collection_name=collection, wait=True)
    except Exception as exc:
        raise QdrantSnapshotError(f"Qdrant 创建快照失败：{exc}") from exc
    finally:
        client.close()
    if description is None or not getattr(description, "name", None):
        raise QdrantSnapshotError("Qdrant 没有返回有效的快照名称。")
    snapshot_name = str(description.name)
    try:
        with httpx.stream(
            "GET",
            _snapshot_url(qdrant_url, collection, snapshot_name),
            headers=_headers(api_key),
            timeout=timeout,
        ) as response:
            response.raise_for_status()
            with output.open("wb") as target:
                for block in response.iter_bytes():
                    target.write(block)
    except Exception as exc:
        output.unlink(missing_ok=True)
        raise QdrantSnapshotError(f"Qdrant 快照下载失败：{exc}") from exc
    manifest = {
        "format": SNAPSHOT_FORMAT,
        "version": SNAPSHOT_VERSION,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "collection": collection,
        "snapshot_name": snapshot_name,
        "qdrant_url": qdrant_url,
        "qdrant_checksum": getattr(description, "checksum", None),
        "size": output.stat().st_size,
        "sha256": _sha256(output),
    }
    _sidecar_path(output).write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2, sort_keys=True) + "\n",
        encoding="utf-8",
    )
    verify_snapshot(output)
    return manifest


def restore_snapshot(
    *,
    snapshot: Path,
    collection: str,
    location: str,
    qdrant_url: str,
    api_key: str | None = None,
    timeout: float = 30,
) -> dict[str, Any]:
    manifest = verify_snapshot(snapshot)
    if str(manifest.get("collection")) != collection:
        raise QdrantSnapshotError(
            f"快照属于 collection={manifest.get('collection')}，不能恢复到 {collection}。"
        )
    if not location.startswith(("http://", "https://", "s3://")):
        raise QdrantSnapshotError(
            "恢复位置必须是 Qdrant 服务可访问的 http(s):// 或 s3:// 地址，不能直接传本机路径。"
        )
    client = QdrantClient(
        url=qdrant_url,
        api_key=api_key,
        timeout=timeout,
        check_compatibility=False,
    )
    try:
        result = client.recover_snapshot(
            collection_name=collection,
            location=location,
            checksum=manifest.get("qdrant_checksum"),
            wait=True,
        )
    except Exception as exc:
        raise QdrantSnapshotError(f"Qdrant 恢复快照失败：{exc}") from exc
    finally:
        client.close()
    return {
        "ok": bool(result is not False),
        "collection": collection,
        "location": location,
        "snapshot_sha256": manifest["sha256"],
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Qdrant collection snapshot backup and restore.")
    subparsers = parser.add_subparsers(dest="command", required=True)

    create = subparsers.add_parser("create", help="创建并下载 Qdrant collection 快照")
    create.add_argument("--output", type=Path, required=True)
    create.add_argument("--qdrant-url", default=settings.qdrant_url)
    create.add_argument("--collection", default=settings.qdrant_collection)
    create.add_argument("--api-key", default=settings.qdrant_api_key)
    create.add_argument("--timeout", type=float, default=settings.qdrant_timeout_seconds)

    verify = subparsers.add_parser("verify", help="校验快照文件和 sidecar 指纹")
    verify.add_argument("--snapshot", type=Path, required=True)

    restore = subparsers.add_parser("restore", help="让 Qdrant 从可访问位置恢复快照")
    restore.add_argument("--snapshot", type=Path, required=True)
    restore.add_argument("--location", required=True, help="Qdrant 服务可访问的 http(s) 或 s3 URL")
    restore.add_argument("--qdrant-url", default=settings.qdrant_url)
    restore.add_argument("--collection", default=settings.qdrant_collection)
    restore.add_argument("--api-key", default=settings.qdrant_api_key)
    restore.add_argument("--timeout", type=float, default=settings.qdrant_timeout_seconds)

    args = parser.parse_args()
    try:
        if args.command == "create":
            result = create_snapshot(
                qdrant_url=args.qdrant_url,
                collection=args.collection,
                output=args.output,
                api_key=args.api_key,
                timeout=args.timeout,
            )
        elif args.command == "verify":
            result = verify_snapshot(args.snapshot)
        else:
            result = restore_snapshot(
                snapshot=args.snapshot,
                collection=args.collection,
                location=args.location,
                qdrant_url=args.qdrant_url,
                api_key=args.api_key,
                timeout=args.timeout,
            )
        print(json.dumps(result, ensure_ascii=False, indent=2))
        return 0
    except QdrantSnapshotError as exc:
        print(json.dumps({"ok": False, "error": str(exc)}, ensure_ascii=False), file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
