from __future__ import annotations

from fastapi.testclient import TestClient

from app.db.session import get_db
from app.main import app
from app.models.document import Document
from app.models.ingestion_job import IngestionJob
from app.models.knowledge_space import KnowledgeSpace
from app.models.source import Source


def test_document_job_and_source_lists_honor_limit_and_offset(db_session, tmp_path) -> None:
    space = KnowledgeSpace(name="分页测试", description="")
    db_session.add(space)
    db_session.flush()
    for index in range(3):
        document = Document(
            space_id=space.id,
            filename=f"doc-{index}.md",
            original_filename=f"doc-{index}.md",
            file_type="md",
            content_type="text/markdown",
            storage_path=str(tmp_path / f"doc-{index}.md"),
        )
        db_session.add(document)
        db_session.add(
            IngestionJob(space_id=space.id, document_id=None, target_type="document", job_type="ingest")
        )
        db_session.add(Source(space_id=space.id, source_type="document", title=f"source-{index}"))
    db_session.commit()

    def override_db():
        yield db_session

    app.dependency_overrides[get_db] = override_db
    try:
        client = TestClient(app)
        assert len(client.get("/api/documents", params={"limit": 1, "offset": 1}).json()["data"]) == 1
        assert len(client.get("/api/ingestion-jobs", params={"limit": 2, "offset": 1}).json()["data"]) == 2
        assert len(client.get("/api/media/sources", params={"limit": 1, "offset": 2}).json()["data"]) == 1
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_pagination_bounds_are_rejected(db_session) -> None:
    def override_db():
        yield db_session

    app.dependency_overrides[get_db] = override_db
    try:
        client = TestClient(app)
        assert client.get("/api/documents", params={"limit": 201}).status_code == 422
        assert client.get("/api/documents", params={"offset": -1}).status_code == 422
    finally:
        app.dependency_overrides.pop(get_db, None)
