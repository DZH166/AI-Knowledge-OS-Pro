from __future__ import annotations

import json
from pathlib import Path

import pytest

from scripts.qdrant_snapshot import (
    QdrantSnapshotError,
    _sidecar_path,
    restore_snapshot,
    verify_snapshot,
)


def _snapshot(tmp_path: Path, collection: str = "demo") -> Path:
    path = tmp_path / "chunks.snapshot"
    path.write_bytes(b"qdrant snapshot bytes")
    import hashlib

    _sidecar_path(path).write_text(
        json.dumps(
            {
                "format": "evidence-os-qdrant-snapshot",
                "version": 1,
                "collection": collection,
                "size": path.stat().st_size,
                "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
            }
        ),
        encoding="utf-8",
    )
    return path


def test_verify_snapshot_checks_sidecar_and_hash(tmp_path: Path) -> None:
    snapshot = _snapshot(tmp_path)
    assert verify_snapshot(snapshot)["collection"] == "demo"
    snapshot.write_bytes(b"tampered")
    with pytest.raises(QdrantSnapshotError, match="大小|SHA-256"):
        verify_snapshot(snapshot)


def test_restore_requires_qdrant_reachable_location(tmp_path: Path) -> None:
    snapshot = _snapshot(tmp_path)
    with pytest.raises(QdrantSnapshotError, match="不能直接传本机路径"):
        restore_snapshot(
            snapshot=snapshot,
            collection="demo",
            location=str(snapshot),
            qdrant_url="http://localhost:6333",
        )


def test_restore_rejects_collection_mismatch(tmp_path: Path) -> None:
    snapshot = _snapshot(tmp_path, collection="source")
    with pytest.raises(QdrantSnapshotError, match="不能恢复到 target"):
        restore_snapshot(
            snapshot=snapshot,
            collection="target",
            location="https://storage.example/snapshot",
            qdrant_url="http://localhost:6333",
        )
