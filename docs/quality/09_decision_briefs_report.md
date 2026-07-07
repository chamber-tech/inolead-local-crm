# Phase 6 Decision Brief System Report

Date: 2026-06-27

## Scope

Phase 6 adds a backend-first Decision Brief System. It converts existing lead, company, opportunity, P3, B3, InoFit, outreach, follow-up, meeting, and company-match data into short operational guidance. No UI redesign, Google integration change, Google Sheets mapping change, `WebAdress` rename, database reset, or destructive migration was performed.

## Services Added

- `dailyActionBrief.service.ts`: today's exceptions, due work, meetings, match decisions, risks, and quiet state.
- `leadDecisionBrief.service.ts`: lead/P3 plus company/B3/InoFit and outreach state.
- `companyEntryBrief.service.ts`: account opportunity, known contacts, best entry person, and entry strategy.
- `meetingPrepBrief.service.ts`: meeting goal, account context, questions, desired outcome, and next step.
- `messageImprovementBrief.service.ts`: deterministic checks for generic, context-poor, role-irrelevant, long, or weak-CTA messages.
- `relationshipRiskBrief.service.ts`: multi-contact, replied-contact, unresolved-match, and unclear account-path risks.
- `nextBestActionBrief.service.ts`: executable next action for lead, company, opportunity, or meeting.
- `briefRefresh.service.ts`: entity refresh sets and safe command-center refresh orchestration.
- `briefUtils.ts`: stable hashing, compact text selection, priority mapping, and CTA checks.

## Brief Types

Implemented types:

1. `daily_action`
2. `lead_decision`
3. `company_entry`
4. `meeting_prep`
5. `message_improvement`
6. `relationship_risk`
7. `next_best_action`

Lifecycle statuses are `active`, `dismissed`, `snoozed`, and `expired`. Priorities are `critical`, `high`, `medium`, and `low`; severities are `none`, `info`, `warning`, and `critical`.

## Migration

The idempotent migration `2026-06-27-decision-brief-system-v1` extends the existing `decision_briefs` table with:

- `entity_type`
- `entity_id`
- `meeting_id`
- `severity`
- `expires_at`
- `snoozed_until`
- `generated_at`
- `source_hash`
- `model`
- `prompt_version`

Existing rows are backfilled from their prior scope and timestamps. New entity, hash, visibility, and meeting indexes were added. Existing rows and legacy Phase 5 company briefs remain usable. Because the original `scope_type` constraint does not include `meeting`, meeting briefs retain a compatibility scope of `daily` while their normalized identity is `entity_type='meeting'`, `entity_id=<meeting id>`, and `meeting_id=<meeting id>`.

## Repository And Caching

`decisionBriefs.repo.ts` now provides normalized reads, filtered lists, source-hash upsert, lifecycle transitions, expiry, and backward-compatible Phase 5 company upsert.

- Stable SHA-256 `source_hash` is calculated from relevant structured inputs.
- An unchanged source reuses the existing brief and ID.
- Changed source expires the prior active/snoozed brief and creates a current brief.
- Dismissed content stays hidden until its source changes or a manual forced refresh is requested.
- Snoozed content is hidden until `snoozed_until`, then reactivates automatically.
- `expires_at` transitions elapsed briefs to `expired`.
- Dashboard refresh is deterministic and cached; it does not load or call the AI layer.

## Deterministic Rules

- Replied P0/P1 without an upcoming meeting becomes critical.
- Due or overdue follow-up becomes high or critical according to lead priority.
- Meetings within 48 hours receive meeting-prep briefs.
- Pending company matches become review actions.
- Accounts with multiple leads and an active contact path receive relationship-risk briefs.
- Best company entry person is ranked by priority score, reply state, sent state, and archive state.
- Generic messages, missing company/role context, excessive length, and weak CTA create improvement briefs.
- No important exception produces `No critical action today.`

Uncertain content uses bounded confidence and recommendation language. No private or sensitive personality inference was introduced.

## AI Usage Rules

Phase 6 brief generation is deterministic by default. The command center never performs heavy AI work. The normalized model field supports `deterministic`, `gemini`, and `vertex`, but language refinement or complex manual refresh through AI is deliberately not enabled in this phase. Existing AI-powered P3, B3, InoFit, and outreach pipelines remain unchanged and supply source context to the deterministic briefs.

## APIs Added

- `GET /api/briefs`
- `GET /api/briefs/:id`
- `POST /api/briefs/refresh`
- `POST /api/briefs/:id/dismiss`
- `POST /api/briefs/:id/snooze`
- `POST /api/briefs/:id/expire`
- `GET /api/leads/:id/decision-brief`
- `POST /api/leads/:id/decision-brief/refresh`
- `GET /api/companies/:id/entry-brief`
- `POST /api/companies/:id/entry-brief/refresh`
- `GET /api/meetings/:id/prep-brief`
- `POST /api/meetings/:id/prep-brief/refresh`
- `GET /api/dashboard/command-center`

Existing routes remain available.

## Command Center Response

The command center returns cached/deterministic `critical_actions`, `decision_briefs`, `upcoming_important_events`, `strategic_company_watch`, `message_improvement_queue`, `meeting_prep_queue`, `relationship_risks`, `quiet_state`, and the complete `daily_brief`. `generation_mode` is explicitly `deterministic_cached`.

## Automation Integration

Brief refresh is connected to:

- lead create and update
- sent, replied, archive, and restore state changes
- company create and update
- company B3 and Company InoFit generation
- company-match accept, reject, and ignore
- meeting creation
- completion of the account-aware PDF pipeline

The PDF pipeline appends a `decision_briefs` stage to `automation_runs`. Brief failure is captured as a warning and never blocks lead creation or the main automation result.

## Validation

`scripts/validate-phase6.mjs` uses an empty temporary SQLite database for quiet-state validation and a SQLite backup of the live database for compatibility and behavioral tests. It never writes to the live database.

Validated scenarios:

- quiet state with no urgent action
- replied P1 without meeting creates a critical action
- overdue follow-up creates an action
- pending company match creates an action
- multiple contacted company leads create relationship risk
- lead brief uses lead and company context
- company brief selects the strongest entry person
- meeting within 48 hours creates meeting prep
- generic message creates message improvement
- dismissed brief stays out of visible command-center data
- snoozed brief stays hidden and returns after snooze expiry
- deterministic command-center refresh does not load AI services
- unchanged `source_hash` reuses the existing brief
- existing copied lead data remains readable after migration

The source database contained 59 leads and 38 companies at validation time.

## Command Results

| Command | Result |
|---|---|
| `npm run lint:structure` | PASS |
| `npm run typecheck` | PASS |
| `npm run check` | PASS |
| `npm run build` | PASS |
| `node scripts/validate-phase6.mjs` | PASS |

## Compatibility Decisions

- Google integrations were not modified.
- Google Sheets compatibility and mapping were not modified.
- `WebAdress` compatibility was not renamed or removed.
- Existing lead, P3, B3, InoFit, and Phase 5 brief data were preserved.
- No SQLite table or row was deleted or reset.
- Existing dashboard API remains unchanged; the command center is a separate endpoint.

## Known Risks

- Command-center deterministic backfill currently limits lead refresh to the top 30 active leads per request to keep request cost bounded.
- Legacy brief rows may have an empty `source_hash`; they remain readable and are replaced only when the corresponding modern brief is generated.
- Meeting briefs use the compatibility scope described above until a future additive schema revision can safely broaden the original constraint.
- Direct database writes outside service/route paths do not trigger refresh immediately; the next command-center or explicit brief refresh repairs missing deterministic briefs.

## Deliberately Deferred

- Dashboard and other visual redesign work.
- AI-based brief prose refinement.
- Full-message rewriting from the message-improvement brief.
- Background job scheduling or push notifications for briefs.
- Google sync-triggered brief callbacks.
- Rebuilding the legacy `decision_briefs.scope_type` constraint.
- UI controls for dismiss, snooze, refresh, and command-center presentation.
