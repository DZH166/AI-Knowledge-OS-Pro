# Provider Diagnostics

Provider diagnostics help users understand why a capability is unavailable and what to configure next.

## Implemented In V3.9

- System page capability setup guide.
- Copyable example environment-variable lines with placeholder values only.
- Clear impact statements for Redis/Worker, Qdrant, LLM, Embedding, OCR/Vision and Speech-to-Text.
- Real-mode boundary reminders: missing providers must return NOT_CONFIGURED-style errors and must not create fake OCR, fake transcripts or fake answers.
- Frontend smoke check requires the System page to keep the provider guide and NOT_CONFIGURED boundary text.

## Provider Groups

| Group | Enables | Example variable |
| --- | --- | --- |
| Redis / Worker | Task Center processing, retry and cancel | `REDIS_URL=redis://localhost:6379/0` |
| Qdrant | Vector indexing and retrieval | `QDRANT_URL=http://localhost:6333` |
| LLM Provider | Real answers and interview expressions | `AI_GATEWAY_BASE_URL=http://127.0.0.1:8788/v1` |
| Embedding Provider | Real semantic indexing | `AI_GATEWAY_BASE_URL=http://127.0.0.1:8788/v1` |
| OCR / Vision Provider | Image OCR and visual understanding | `AI_GATEWAY_BASE_URL=http://127.0.0.1:8788/v1` |
| Speech-to-Text Provider | Audio/video transcripts and timestamp citations | `AI_GATEWAY_BASE_URL=http://127.0.0.1:8788/v1` |

## Safety Rules

- Examples must use placeholder values only.
- Real keys must stay in ignored `.env` files or secret managers.
- Application keys are optional when the gateway handles authentication outside the app. Keep `AI_GATEWAY_API_KEY` empty in that mode.
- A configured gateway is not the same as a verified provider. Use the System page's test action before claiming the model is available.
- Demo mode can show workflow state, but cannot pretend to run providers.
- Provider errors should be actionable for users and specific enough for debugging.

## Current Limitations

- The UI shows setup guidance but does not validate every provider-specific URL/model combination.
- Real provider quality and latency metrics are planned for later V4.0 observability work.
