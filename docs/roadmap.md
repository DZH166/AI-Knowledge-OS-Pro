# AI Knowledge OS Pro Roadmap

## Current optimization direction

This section reflects the latest repository review on 2026-12-30. It takes precedence over older planning notes when the same topic appears again.

### Completed in the current review

- RAG demo evaluation now uses a temporary isolated seed database by default. Reports include `database_sha256` and `seed_version`. `check_all --demo` keeps readiness checks and RAG evaluation on separate databases.
- The API has a loopback-oriented Host allowlist. The frontend adds `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` and `Permissions-Policy` headers.
- Docker Compose published ports are bound to `127.0.0.1` by default. This keeps Redis, Qdrant, the API and the frontend off the local network unless a deployment deliberately changes the bindings.
- Python 3.12 and Node.js 20 are recorded in `.python-version` and `.nvmrc`. The runtime check reports local differences and CI verifies the documented baseline strictly.
- The main branch currently has 1037 backend tests passing and 4 skipped. The latest local full run completed without failures.
- Backend dependency resolution is now pinned in `backend/requirements.lock` with hashes. CI and the backend image install the lock file with `--require-hashes`.
- Qdrant collection snapshots now have an explicit create/verify/restore command at `scripts/qdrant_snapshot.py`, including a SHA-256 sidecar and a guard against restoring to an unreachable local path.
- Large list APIs now accept bounded `limit`/`offset` pagination for documents, chunks, ingestion jobs, job events, media sources, chat history and chat sessions. Existing response shapes remain compatible.
- Gateway diagnostics now default to a safe `/models` probe. `scripts/evaluate_gateway.py --run-completion` is opt-in for the smallest real generation check.
- The System page now exposes the same read-only gateway readiness check, so a configured URL and an actually reachable/authenticated gateway are shown as separate states.

### Next order

1. **Real service smoke**
   Run the existing strict runtime with Docker and verify upload, worker completion, Qdrant indexing and citation navigation as one chain. GitHub Actions already contains this path. The current Windows desktop cannot claim a local pass while the Docker daemon is unavailable.

2. **Qdrant backup and restore drill**
   Run `python scripts/qdrant_snapshot.py create --output .pytest_tmp/chunks.snapshot` against a running Qdrant instance, copy the snapshot to a Qdrant-readable object location, then use the `restore` command and run the strict retrieval smoke. The local desktop cannot claim this drill while Docker is unavailable.

3. **Dependency reproducibility**
   Completed with `backend/requirements.lock`; regenerate with the existing `uv` executable when `requirements.txt` changes.

4. **Scale the retrieval path**
   Bounded offset pagination is completed for the main list APIs. The next optimization is a benchmarked scope-safe FTS5 or equivalent lexical index, while keeping evidence identity and revision filters as hard boundaries.

5. **Real gateway evaluation**
   The safe gateway probe is completed. The current local gateway returned HTTP 401 for `/v1/models` without a key, so no generation quality claim is made. After the gateway exposes a reachable model endpoint, run the opt-in completion check and then a separate evaluation that records model name, latency, token usage, cost when available, citation completeness and refusal correctness.

6. **Authentication for shared deployment**
   The application is still a local single-user workbench. Authentication, workspace authorization, CSRF protection and audit events are required before exposing it to other users or a public network.

## V1: Foundation RAG

- Knowledge spaces.
- txt/md/pdf upload, parsing, chunking.
- Embedding to Qdrant.
- RAG question answering with citations and history.
- Version learning archive.

## V2: Real Mode, Governance, Learning Coach

- Explicit real/demo runtime modes.
- Provider adapter layer for LLM and embedding.
- System diagnostics and service tests.
- Alembic V1 baseline and V2 migration.
- Ingestion jobs, deduplication, delete/retry/reparse/reindex.
- Embedding fingerprint and index compatibility checks.
- RAG refusal, score threshold, citation ids, confidence fields.
- Learning packages, knowledge points, cards, quizzes, notes and progress.
- Release zip and stage delivery log.

## V2.5: Product Learning Workspace

- Productized navigation and AppShell.
- First-use onboarding workflow.
- Dashboard as a learning workspace.
- Multi-file upload queue and task progress polling.
- Document management search, filters, tags and bulk actions.
- Document detail with overview, structure, chunks, jobs and index metadata.
- PDF page metadata and Markdown heading path through chunks and citations.
- Multi-turn chat sessions and citation drawer.
- Citation authenticity validation: no forced first citation.
- Learning dashboard, cards, quizzes, notes and review-needed state.
- Git-change-based learning package draft generation.
- V2.5 learning archive, stage delivery record and release zip.

## V3: Stable Task Engine And Multimodal Foundation

- Redis/RQ task broker and independent Worker.
- Persistent task events, progress, worker id, heartbeat, duration, retry and cancellation state.
- Task Center page with job list and event timeline.
- System Status page with Redis and Worker diagnostics.
- Alembic V3 migration with upgrade/downgrade checks.
- Unified multimodal schema foundation: Source, SourceRevision, MediaAsset, TranscriptSegment, VisualFrame, MultimodalChunk, CitationLocator and IndexRevision.
- V3 release learning package based on real Git changes.

## V3.1: Image Metadata Ingestion

- Image upload for png, jpg, jpeg, webp and bmp.
- Pillow-based real image width, height and format inspection.
- SHA256 duplicate detection inside a knowledge space.
- Source, SourceRevision and MediaAsset records for uploaded images.
- Metadata-only boundary: OCR and visual description are explicitly marked as not configured.
- Media Library page and media source detail page.
- V3.1 learning archive, acceptance report and release package.

## V3.2: Configurable Image OCR

- OpenAI-compatible vision OCR provider configuration.
- `POST /api/media/sources/{id}/ocr` for explicit image OCR execution.
- No fake OCR: unconfigured OCR returns `OCR_NOT_CONFIGURED`.
- OCR text saved as `MultimodalChunk`.
- Image source locator saved as `CitationLocator`.
- OCR chunks embedded and upserted into Qdrant for Chat retrieval.
- System Status page includes OCR diagnostics.
- Image detail page displays OCR action, status and recognized chunks.

## V3.3: Screenshot Error Archive

- Deterministic extraction of explicit exception names, HTTP statuses and error markers from OCR text.
- `ErrorArchive` model and Alembic `0005_v3_3_error_archive` migration.
- Source/chunk traceability, confidence, severity, language and stack excerpt.
- Duplicate fingerprint protection and lifecycle states: open, investigating, resolved and ignored.
- Error Archive page and source-image archive action.
- Clear boundary: diagnostic suggestions are not fabricated root-cause claims.

## V3.4: Audio Transcription And Timestamp Citations

- MP3, WAV and M4A upload with real duration metadata.
- Configurable OpenAI-compatible transcription provider.
- No fake transcript: unconfigured provider returns `TRANSCRIPTION_NOT_CONFIGURED`.
- Timestamped `TranscriptSegment`, `MultimodalChunk` and `CitationLocator` records.
- Qdrant indexing and RAG citations with start/end milliseconds.
- Audio player and transcript timeline on source detail pages.
- System diagnostics for transcription provider configuration.

## V3.5: Video Pipeline And Timestamp Citations

- MP4 and MOV upload with real duration, width, height and audio-track metadata from FFmpeg/ffprobe.
- Original video stored as `MediaAsset`.
- At least one real keyframe extracted and stored as `VisualFrame` plus keyframe `MediaAsset`.
- Video detail page includes player, metadata, keyframe preview, real transcription action and transcript timeline.
- Video transcription extracts WAV audio, calls the configured real provider, and refuses with `TRANSCRIPTION_NOT_CONFIGURED` when absent.
- Timestamped video `TranscriptSegment`, `MultimodalChunk`, `CitationLocator` and `IndexRevision` records.
- Qdrant indexing and RAG citations with `source_type=video`, `start_ms` and `end_ms`.

## V3.6: Unified Multimodal Knowledge Workflow

- Image, audio and video operations run through the Redis/RQ task center.
- Media jobs expose progress, events, retry, cancel, reprocess and result navigation.
- Audio/video citations deep-link to timestamps and highlight transcript evidence.
- Video detail combines keyframes, transcript chunks, notes, questions and learning actions.
- Multiple keyframes persist `timestamp_ms` and support timeline seeking.
- Source-derived knowledge points, cards, quizzes, notes and interview expressions retain evidence ownership.
- GitHub portfolio README, reproducible synthetic screenshots, CI, governance files, encoding checks and release safety checks.
- V3.6 learning package generation uses real Git changes, routes, dependencies and verification reports.

## Future Media Understanding

- Docling or equivalent parser for richer document formats.
- Subtitle export and richer video timeline controls.
- Shot-level scene segmentation and semantic keyframe retrieval.
- More complete PDF page/section navigation and frame-level citation highlighting.

## V4.0 Target: Code Repository And Project Memory

- Git repository sync.
- Code file parsing and module explanation.
- Error archive and repair notes.

## V4.1: Codebase Cleanup And Architecture Consolidation

- Repository-wide asset inventory and dead-code review reports.
- Historical V2/V3/V4.0 reports archived under `docs/archive`.
- Backend, frontend, script, dependency, configuration, CI and release audits.
- Frontend hooks dependency suppression cleanup.
- Architecture and module-boundary docs aligned with the current codebase.

## V4.2: Full Regression And Release Readiness

- Visible version unified to `V4.2 / 4.2.0`.
- Synthetic demo seed now covers document, image, audio, video and code-repository evidence.
- Demo readiness checks source types, task statuses, QA statuses, multimodal chunks, locators, keyframes, transcripts and learning assets.
- RAG evaluation checks grounded answers, insufficient-context refusal, valid citations, timestamp locators, code locators and source-specific locator JSON.
- `scripts/check_full_regression.py` validates backend route files, frontend smoke routes, demo data, task center evidence, learning assets and release-support docs/scripts.
- CI runs full regression after demo seed/readiness and RAG evaluation.
- README and release docs now include V4.2 verification commands and boundaries.

## V4.3: Real Demo UX Hardening And Release Usability

- README/docs local link checker and README asset checker.
- Unified `scripts/check_all.py` quick/demo/release/full quality gate orchestration.
- Provider-boundary regression tests for missing LLM, embedding, OCR, vision, transcription and disabled rerank.
- Demo walkthrough validation tied to isolated synthetic data.
- Core API regression coverage for status, task list, media list, chat refusal, learning source action and portfolio summary.
- V4.3 release-readiness reports and GitHub release notes.

## V4.4: Demo E2E Contracts And Runtime Observability

- Add optional Playwright scaffolding for demo smoke, citation jumps and observability pages.
- Validate citation jump contracts for document, image, audio, video and code locators.
- Add runtime observability endpoints for recent requests, tasks, retrievals, provider status and error categories.
- Add provider evaluation in dry-run, demo and real-if-configured modes without making default CI depend on paid keys.
- Extend `scripts/check_all.py` with observability, provider-eval and E2E modes.
- Produce V4.4 evidence reports, release notes and a learning package draft from real Git changes.
- Planning details: [V4.4 Planning](v4_4_planning.md).

## V4.5: Strict Live Demo E2E Hardening

- Promoted the prepared browser demo path to a strict gate with `scripts/run_demo_e2e.py --strict`.
- Added `npm run test:e2e:strict` and kept optional E2E skip behavior honest for local environments without Playwright.
- Added a GitHub Actions `live-e2e` job that installs Chromium, starts seeded backend/frontend services and uploads Playwright artifacts.
- Strengthened demo smoke, citation-jump and observability specs with stable `data-testid` locators.
- Split the media transcript timeline into a focused component to make timestamp highlighting easier to test.
- Updated V4.5 quality gates, release scripts, version checks, docs and release evidence reports.

## V4.6 Candidate Direction

- Add provider-backed RAG quality evaluation with a small controlled corpus.
- Started: demo-safe RAG evaluation now writes an optional JSON evidence report with QA traces, source coverage and locator-shape coverage while preserving the boundary that it does not measure real LLM quality.
- Added an in-app project structure learning page so learners can understand the product model, backend, frontend, RAG evidence flow, multimodal processing flow and release quality flow from one guided route.
- Added optional JSON output for `scripts/check_all.py` so local and CI quality gates can be preserved as machine-readable self-check evidence.
- Added Git provenance to self-check reports, summaries and history indexes so quality evidence can be traced back to a concrete branch, commit and dirty working-tree state.
- Added automatic latest-baseline comparison for `run_self_check.py`, turning repeated local self-check runs into regression-aware evidence without manually locating the previous report.
- Added executable command suggestions to self-check improvement plans so healthy, uncompared or empty histories can point to the next repeatable quality-gate command.
- Added allowlist validation for improvement-plan command suggestions so generated next-step commands stay inside the self-check/release quality boundary.
- Added next-command JSON/Markdown artifacts so CI and learners can read the next validated self-check command without parsing terminal output.
- Added self-check manifest JSON/Markdown artifacts to summarize generated evidence paths, existence checks, comparison state and next-command status.
- Added manifest validation so self-check evidence bundles fail fast when artifact paths, existence flags or next-command safety drift.
- Added a safe next-command runner so CI and local users can validate the next self-check action before optional explicit execution.
- Added next-command runner JSON reports so readiness can be uploaded and consumed by CI or future learning views.
- Added a bounded self-check loop planner so generated next-command artifacts can be chained with explicit step limits.
- Continue splitting large frontend pages into domain component folders after E2E coverage stabilizes.
- Split backend runtime and development requirements after CI dependency surfaces are understood.
- Continue consolidating overlapping RAG/media/citation documentation.
- Add project version diffs and technical storytelling views inside the product.

## V4.7: Interaction Performance, Visual Learning And Cleanup Governance

- Unified the current product version surfaces to `V4.7 / 4.7.0` while keeping historical V4.5/V4.6 reports as immutable evidence.
- Reduced the main AppShell navigation from 25 entries to 17 daily workflow entries; lower-frequency pages remain available through related pages and smoke-checked routes.
- Added reusable interaction primitives: `PendingButton`, `ActionToast`, `SkeletonCard`, `LoadingOverlay`, `AsyncActionBoundary`, `SectionTabs`, `ProgressivePanel` and collapsible technical details.
- Added API request timeout handling so long requests fail with a clear retryable message instead of feeling frozen.
- Added `scripts/check_frontend_interactions.py`, `scripts/check_ui_performance_budget.py` and `scripts/check_interaction_feedback.py`.
- Upgraded Dashboard into a guided command center with capability bars, task distribution, next actions and recent evidence.
- Redesigned `/learning/project-structure` into a visual learning page with module maps, RAG evidence flow, multimodal flow, route-to-service mapping, learning stepper and interview mode.
- Reduced high-risk async-looking buttons from the initial audit to zero in the static interaction gate.
- Documented script/test sprawl and kept self-check tooling classified instead of deleting useful evidence validators blindly.

## V4.8: Runtime Performance Evidence And Release Polish

- Unified the current product version surfaces to `V4.8 / 4.8.0` while keeping V4.7 reports as historical evidence.
- Added backend runtime performance endpoints for recent requests, slow requests, path summaries and in-process rolling snapshots.
- Added frontend GET request TTL caching, in-flight dedupe, force-refresh support and mutation cache clearing.
- Added `/system/performance` as a product-facing panel for backend timing, browser cache metrics and recent button action durations.
- Added `scripts/check_request_cache.py` and V4.8 tests for performance routes, request-cache wiring and extracted-source release safety.
- Improved `scripts/check_secrets.py` and `scripts/check_repo_clean.py` so release zips can be checked after unpacking without `.git` metadata.
- Moved low-frequency self-check and CI report implementations into `scripts/maintenance/` while keeping root-level compatibility wrappers.

## V4.0 Target: Interview And Portfolio System

- Project interview expression generation.
- Knowledge-point follow-up cards.
- Portfolio page and project story line.

## Future: Business Brain Integration

- Connect Business Growth Engine materials.
- Business document analysis, plan generation and review memory.

## V3.7: GitHub Showcase Demo And Engineering Trust

- Professional GitHub README with honest capability matrix and demo path.
- `scripts/setup_demo.py`, `scripts/seed_demo_data.py` and `scripts/check_demo_ready.py` for isolated synthetic demo setup.
- Release dry-run, secret scan and repository cleanliness checks.
- CI quality job runs encoding, version, secret, repo-clean and release dry-run checks.
- Mermaid architecture diagrams and resume/interview pitch documentation.
- System Status capability matrix groups direct, local-service, provider-backed, demo-only and planned features.
- V3.7 learning package documents open-source project hygiene, CI/CD and portfolio presentation.

## V3.8: GitHub Portfolio Demo Docs And Reset Workflow

- Version unified to `V3.8 / 3.8.0`.
- Added quickstart, demo mode, local development, environment variables, release, versioning and commit convention docs.
- Added storyboard and interview QA docs for GitHub and interview explanation.
- Added V4.0 design notes for RAG evaluation, hybrid retrieval, code repository ingestion, portfolio system, interview system, observability and performance.
- Added `scripts/reset_demo_data.py` to safely rebuild the isolated synthetic demo database.
- Preserved demo/real boundaries: synthetic demo data is labelled and missing providers must not be faked.

## V3.9 In Progress: Product Experience And Quality Gates

- Extend `scripts/evaluate_rag.py --demo` beyond seeded evidence-chain checks into richer retrieval quality reporting.
- `scripts/check_frontend_smoke.py` now fails on duplicate AppShell navigation targets.
- Split duplicated navigation targets into dedicated pages for chat history, knowledge points, quizzes, notes and settings.
- Add lightweight UI smoke checks for Dashboard, Upload, Tasks, Chat, Media, Learning and System Status.
- Improve provider diagnostics with safer setup hints and copyable env template guidance.
- Improve task center failure recovery, retry/cancel clarity and media result navigation.

## V4.0 Next: Knowledge-Enhanced Portfolio Edition

- Record and commit a short demo GIF after final UI confirmation.
- Lightweight hybrid retrieval and rerank fallback have started; next is FTS/BM25 indexing and richer retrieval quality reports.
- Code repository ingestion has started with safe local scanning and file/line citation locators; next is remote sync and symbol graph extraction.
- Learning roadmap and lightweight knowledge relation pages have started; next is persistent KnowledgeRelation storage and provider-backed roadmap generation.
- Portfolio summary API and pages have started; next is provider-backed generation with NOT_CONFIGURED refusal when unavailable.
- Add mock interview sessions and saved feedback.
- Observability page has started; next is structured trace reports and retrieval/provider metrics.
