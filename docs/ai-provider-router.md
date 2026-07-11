# AI Provider Router

Phase 23A adds a backend-only AI provider router. It does not expose provider credentials or provider-specific model names to the frontend, and it does not run paid provider calls on startup.

## Providers

- Google Gemini / Vertex AI: discovery, PDF research, grounding, and search-capable fallback provider.
- Azure OpenAI: backend adapter using Azure deployment names from environment variables.
- AWS Bedrock: backend adapter retained as reserved infrastructure. It is excluded from automatic task policy while account/model access is pending.

## Provider Mode

`AI_PROVIDER_MODE` controls routing:

- `google_only`: explicitly forces Gemini/Vertex for every task.
- `azure_first`: default; uses Azure for eligible text/reasoning/review tasks and falls back to Google.
- `aws_first`: retained for compatibility, but AWS is not present in automatic task policy while reserved.
- `multi_provider`: uses task policy order, but still only calls one provider per request.

No task calls multiple paid providers automatically in this phase.

## Task Routing

| Task | Preferred policy |
| --- | --- |
| `lead_discovery` | Google |
| `pdf_research` | Google |
| `company_grounding` | Google |
| `content_quality_review` | Azure, Google fallback |
| `message_draft` | Azure, Google fallback |
| `improve_message` | Azure, Google fallback |
| `follow_up_message` | Azure, Google fallback |
| `suggested_reply` | Azure, Google fallback |
| `reply_analyzer` | Azure, Google fallback |
| `classification_tagging` | Azure, Google fallback |
| `next_best_action` | Azure, Google fallback |
| `b3_synthesis` | Azure, Google fallback |
| `company_inofit` | Azure, Google fallback |
| `lead_entry_inofit` | Azure, Google fallback |
| `b3_critique` | Azure, Google fallback |
| `proposal_draft` | Azure, Google fallback |
| `proposal_outline` | Azure, Google fallback |
| `proposal_review` | Azure, Google fallback |
| `meeting_prep` | Azure, Google fallback |
| `long_form_review` | Azure, Google fallback |
| `generic_completion` | Azure, Google fallback |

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
npm run ai:smoke -- --provider azure --task content_quality_review
```

The smoke prompt uses no CRM data. If a provider is unavailable, the script prints a safe unavailable reason and exits without failing the app build.
Do not run AWS smoke tests while AWS remains reserved/pending.

## Limitations

- Structured output is requested through provider JSON response options where available, but schema enforcement is not guaranteed in Phase 23A.
- AWS Bedrock is not selected by normal runtime routing and must not be live-tested until account/model access is confirmed.
- Existing product workflows remain review-first and explicit; no AI runs on page load or keystroke.
