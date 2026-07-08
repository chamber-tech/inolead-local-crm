# AI Provider Router

Phase 23A adds a backend-only AI provider router. It does not expose provider credentials or provider-specific model names to the frontend, and it does not run paid provider calls on startup.

## Providers

- Google Gemini / Vertex AI: existing provider and safe default.
- Azure OpenAI: backend adapter using Azure deployment names from environment variables.
- AWS Bedrock: backend Bedrock Runtime adapter for explicit reviewer/critique tasks.

## Provider Mode

`AI_PROVIDER_MODE` controls routing:

- `google_only`: default; preserves existing Gemini/Vertex behavior.
- `azure_first`: tries Azure for explicitly eligible review/message and selected artifact synthesis tasks, then falls back to Google.
- `aws_first`: tries AWS first for explicit reviewer/critique tasks, then falls back according to task policy.
- `multi_provider`: uses task policy order, but still only calls one provider per request.

No task calls multiple paid providers automatically in this phase.

## Task Routing

| Task | Preferred policy |
| --- | --- |
| `lead_discovery` | Google |
| `content_quality_review` | Azure, Google fallback |
| `message_draft` | Azure, Google fallback |
| `improve_message` | Azure, Google fallback |
| `reply_analyzer` | Azure, Google fallback |
| `next_best_action` | Google |
| `b3_synthesis` | Azure, Google fallback |
| `b3_critique` | AWS, Azure, Google fallback |
| `proposal_draft` | Azure, Google fallback |
| `proposal_review` | AWS, Azure, Google fallback |
| `meeting_prep` | Google |
| `long_form_review` | AWS, Google fallback |
| `generic_completion` | Google |

## Environment Variables

Google:

- `GOOGLE_GENAI_USE_VERTEXAI`
- `GOOGLE_CLOUD_PROJECT`
- `GOOGLE_CLOUD_LOCATION`
- `GEMINI_API_KEY`

Azure:

- `AZURE_OPENAI_ENDPOINT`
- `AZURE_OPENAI_API_KEY`
- `AZURE_OPENAI_API_VERSION`
- `AZURE_OPENAI_DEPLOYMENT_FAST`
- `AZURE_OPENAI_DEPLOYMENT_STRUCTURED`
- `AZURE_OPENAI_DEPLOYMENT_STRONG`
- `AZURE_OPENAI_DEPLOYMENT_CHEAP`

AWS:

- `AWS_REGION`
- `AWS_PROFILE`
- `AWS_BEDROCK_MODEL_FAST`
- `AWS_BEDROCK_MODEL_STRONG`
- `AWS_BEDROCK_MODEL_REVIEWER`

Do not commit real values. Do not expose these values to frontend code.

## Diagnostics

Backend-only endpoint:

```bash
GET /api/ai/providers/health
```

The endpoint returns provider availability booleans, safe missing-config reasons, provider mode, and task policy. It does not perform model calls and does not return secrets.

## Smoke Tests

Smoke tests are optional and explicit:

```bash
npm run ai:smoke -- --provider google --task message_draft
npm run ai:smoke -- --provider azure --task message_draft
npm run ai:smoke -- --provider aws --task proposal_review
npm run ai:smoke -- --provider aws --task long_form_review
```

The smoke prompt uses no CRM data. If a provider is unavailable, the script prints a safe unavailable reason and exits without failing the app build.

## Limitations

- Structured output is requested through provider JSON response options where available, but schema enforcement is not guaranteed in Phase 23A.
- AWS Bedrock live calls are limited to explicit reviewer/critique smoke or future explicit review actions.
- Existing product workflows remain review-first and explicit; no AI runs on page load or keystroke.
