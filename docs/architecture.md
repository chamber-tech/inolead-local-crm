# InoLead CRM Architecture

## Phase 0-3 Baseline (2026-06-27)

```text
Browser
  -> frontend/src/main.tsx
  -> frontend/src/app/App.tsx
  -> frontend/src/pages/legacy-pages.tsx
  -> frontend/src/api/client.ts
  -> /api/*

Express
  -> backend/src/server.ts
  -> backend/src/app.ts
  -> backend/src/routes/*
  -> backend/src/services/*
  -> backend/src/db.ts + repositories
  -> SQLite / Google APIs / Vertex AI
```

`legacy-pages.tsx` is an explicit temporary compatibility boundary, not the target for new features. Backend route and provider boundaries are now stable enough for later account-based data work without changing public endpoint URLs.

## Account-Based Intelligence Model

```mermaid
erDiagram
  COMPANIES ||--o{ LEADS : primary_account
  COMPANIES ||--o{ LEAD_COMPANY_ROLES : has
  LEADS ||--o{ LEAD_COMPANY_ROLES : works_at
  LEADS ||--|| P3_ANALYSIS : has
  COMPANIES ||--o| B3_PROFILES : has
  COMPANIES ||--o{ OPPORTUNITIES : owns
  OPPORTUNITIES ||--o{ OPPORTUNITY_LEADS : involves
  LEADS ||--o{ OPPORTUNITY_LEADS : participates
  COMPANIES ||--o{ INOFIT_OFFERS : company_scope
  LEADS ||--o{ INOFIT_OFFERS : lead_entry_scope
  OPPORTUNITIES ||--o{ INOFIT_OFFERS : opportunity_scope
```

P3 is person intelligence. B3 is account intelligence. Lead Entry InoFit uses both the lead and account, while opportunity-scoped InoFit is isolated to a specific opportunity. Legacy lead-level B3 and InoFit data remain available during the compatibility period.

## Company-Aware Automation

```mermaid
flowchart LR
  PDF["Lead PDF"] --> Identity["Lead and company identity"]
  Identity --> Match{"Company match"}
  Match -->|High| Reuse["Reuse company"]
  Match -->|Medium| Confirm["Pending confirmation"]
  Match -->|Reliable new| Create["Create company"]
  Match -->|Insufficient| Unassigned["Unassigned lead"]
  Reuse --> P3["Lead P3"]
  Create --> P3
  Confirm --> P3
  Unassigned --> P3
  P3 --> B3["Reuse or generate company B3"]
  B3 --> Fit["Company and lead-entry InoFit"]
  Fit --> Outreach["Company-aware outreach"]
  Outreach --> Evidence["Source evidence and automation run"]
```

Only high-confidence matches auto-link. Medium-confidence matches are persisted as review candidates and do not trigger company B3 or Company InoFit generation before confirmation.

## 1. Product Boundary

InoLead is a local-first lead intelligence and outreach CRM. It combines:

- Local React/Vite user interface
- Local Express API
- SQLite persistence
- Google Sheets synchronization
- Google OAuth, Calendar, Meet, and Gmail
- PDF profile import
- Gemini / Vertex AI workflows for P3, B3, InoFit, outreach, and follow-up

The application is designed to keep the primary CRM database and lead intelligence on the user's machine.

## 2. Runtime Topology

```mermaid
flowchart LR
  UI["React + Vite UI<br/>127.0.0.1:5173"]
  API["Express API<br/>127.0.0.1:4100"]
  DB[("SQLite")]
  PDF["Local PDF files"]
  AI["Gemini / Vertex AI"]
  GOOGLE["Google OAuth APIs"]
  SHEET["Google Sheets"]
  CAL["Calendar / Meet"]
  GMAIL["Gmail"]

  UI -->|JSON / multipart| API
  API --> DB
  PDF --> API
  API --> AI
  API --> GOOGLE
  GOOGLE --> SHEET
  GOOGLE --> CAL
  GOOGLE --> GMAIL
```

## 3. Current Source Layout

```text
frontend/
  src/main.tsx       Current app shell, pages, components, helpers, i18n, API client
  src/styles.css     Current tokens, layout, components, pages, responsive and print CSS

backend/
  src/server.ts      Express app, middleware and route orchestration
  src/db.ts          SQLite connection, schema and migrations
  src/leads.ts       Lead persistence, lifecycle, duplicate and dashboard logic
  src/google.ts      OAuth, Sheets, Calendar and Gmail integration
  src/ai.ts          AI client and lead intelligence workflows
  src/pdf.ts         PDF text extraction
  src/pdfBatch.ts    PDF folder preview/import
  src/schemas.ts     Request boundary validation
  src/config.ts      Environment configuration
  standards/         P3/B3/InoFit/outreach rules and source standards
```

## 4. Main Data Flow

### Lead creation from PDF

1. Frontend uploads a PDF.
2. Backend validates the file type and size.
3. Duplicate check extracts core identity fields before AI generation.
4. If no duplicate exists, PDF text is extracted.
5. AI produces public-profile research and P3.
6. User reviews/builds B3.
7. InoFit collaboration options are generated.
8. Outreach is generated.
9. Lead and analysis records are persisted to SQLite.
10. If automatic sync is enabled, the lead is pushed to Google Sheets.

### Existing lead automation

1. User selects an existing lead.
2. Stored PDF text is used when available.
3. Otherwise CRM identity and public profile fields are used.
4. Missing P3/B3/InoFit sections can be built independently.
5. Each generated section is stored without replacing unrelated lead fields.

### Outreach lifecycle

```mermaid
stateDiagram-v2
  [*] --> NeedsMessage
  NeedsMessage --> MessageReady: Generate outreach
  MessageReady --> WaitingReply: Mark sent
  WaitingReply --> FollowupDue: 3 days / no reply
  FollowupDue --> FollowupSent: Send follow-up
  FollowupSent --> ArchiveReview: 5 days / no reply
  WaitingReply --> Replied: Reply received
  FollowupSent --> Replied: Reply received
  Replied --> Meeting: Schedule meeting
  ArchiveReview --> Archived: User confirms
  Archived --> NeedsMessage: Restore
```

## 5. SQLite Model

Primary tables:

- `leads`: core CRM identity, priority, outreach state, sync state
- `p3_analysis`: person/public-profile intelligence
- `b3_analysis`: company/business intelligence
- `inofit_offers`: InoFamily collaboration fit
- `outreach_events`: initial and follow-up event history
- `followups`: due dates, generated channel messages, sent state
- `meetings`: CRM meeting records and Google event links
- `lead_pdf_sources`: extracted PDF source text and parse metadata
- `settings`: local application settings
- `google_tokens`: local OAuth credentials
- `sync_logs`: integration and API diagnostics
- `schema_migrations`: idempotent migration history

Operational indexes cover status, priority, outreach dates, contact identifiers, follow-ups, events, and meetings.

## 6. Google Sheets Compatibility

The Google Sheet remains a compatibility/integration surface, not the authoritative data model for rich analysis.

The existing 15-column order is preserved. The spelling `WebAdress` must remain unchanged in sheet import/export:

```text
Name
Priority Rank
Priority Score
Priority Level
Contact Category
WebAdress
Phone
Email
Message Type
Msg
Platform
Date Msg Sent
Date To FollowUp
Answer
Priority Action
```

Internally it is normalized as `webAddress`.

## 7. Security Boundary

- OAuth tokens and SQLite databases remain backend/local only.
- No Google token or Gemini key is sent to the frontend.
- `.env` is not an archive/source file.
- Local secrets may live in ignored `.env.local`.
- PDF uploads are size-limited, type-validated, and deleted after extraction.
- User-facing API errors do not expose stack traces.
- Public-profile analysis must use hypothesis language and avoid private/sensitive inference.

## 8. Incremental Refactor Direction

The target modular structure in the project brief is valid, but should be reached incrementally:

1. Keep routes and response shapes stable.
2. Extract request schemas and common error handling.
3. Extract backend routes into routers.
4. Extract service/repository layers.
5. Move frontend API/types/utilities out of `main.tsx`.
6. Extract stable UI primitives and page components.
7. Split CSS into tokens, base, layout, components, pages, and print.

Large one-step file moves are intentionally avoided because Google integrations, lead lifecycle behavior, and automation state are already in active use.

## 9. Quality Gates

- `npm run lint:structure`
- `npm run typecheck`
- `npm run check`
- `npm run build`
- `npm run clean`

`npm run clean` preserves local SQLite data. Destructive local-data cleanup requires the explicit `npm run clean:local-data` command.
