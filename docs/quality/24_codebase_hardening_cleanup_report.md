# Phase 21 - Codebase Hardening, Dead-Code Audit & Architecture Cleanup

Date: 2026-07-01

## Scope

Phase 21 was limited to behavior-preserving hardening and cleanup after the Phase 20 release-candidate work.

This phase did not add features, redesign UI, modify Google integrations, change Google Sheets compatibility, rename `WebAdress`, inspect `.env.local`, reset/delete SQLite data, run AI generation, send email, create calendar events/files, or add behavior to `frontend/src/pages/legacy-pages.tsx`.

## Preflight Gate

Phase 21 was allowed to proceed because the release-candidate viewport gap report exists:

- `docs/quality/23b_release_candidate_viewport_gap_report.md`

That report marks the release-candidate viewport gap pass as approved, with required commands passing and no release-blocking issues.

## Source Areas Inspected

Primary source areas inspected:

- `AGENTS.md`
- `docs/PROJECT_INSTRUCTIONS.md`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/quality/23_release_candidate_report.md`
- `docs/quality/23b_release_candidate_viewport_gap_report.md`
- `package.json`
- `frontend/package.json`
- `backend/package.json`
- `frontend/vite.config.ts`
- `backend/src/app.ts`
- `backend/src/server.ts`
- `backend/src/db.ts`
- `frontend/src/app/App.tsx`
- `frontend/src/app/routes.ts`
- `frontend/src/components/layout/CommandBar.tsx`
- `frontend/src/components/command/GlobalCommandPalette.tsx`
- `frontend/src/components/ui/Overlays.tsx`
- Active frontend page/component files under `frontend/src/pages`, `frontend/src/components`, `frontend/src/api`, `frontend/src/types`, and `frontend/src/styles`
- Backend route/service/db/repository files under `backend/src/routes`, `backend/src/services`, `backend/src/db`, `backend/src/schemas`, and `backend/src/types`

The local folder is not currently a Git repository, so `git status` / `git diff` could not be used. File-level review and project validation commands were used instead.

## Files Changed

Lifecycle hardening:

- `frontend/src/components/layout/CommandBar.tsx`
- `frontend/src/components/command/GlobalCommandPalette.tsx`

Unused import / unused local cleanup:

- `frontend/src/components/audit/AuditQueueRail.tsx`
- `frontend/src/components/companies/CompanyPanels.tsx`
- `frontend/src/components/leads/LeadProfileHeader.tsx`
- `frontend/src/components/leads/LeadProfileSections.tsx`
- `frontend/src/components/meetings/MeetingContextRail.tsx`
- `frontend/src/components/meetings/MeetingDrawers.tsx`
- `frontend/src/pages/AllLeadsPage.tsx`
- `frontend/src/pages/CompaniesPage.tsx`
- `frontend/src/pages/CompanyProfilePage.tsx`
- `frontend/src/pages/DashboardPage.tsx`
- `frontend/src/pages/LeadAutomationPage.tsx`
- `frontend/src/pages/LeadProfilePage.tsx`
- `frontend/src/pages/ProposalStudioPage.tsx`
- `frontend/src/pages/SettingsHealthPage.tsx`

Report:

- `docs/quality/24_codebase_hardening_cleanup_report.md`

## Cleanup Details

### Command Bar lifecycle

`CommandBar` had a delayed close-state reset using `setTimeout`. A timer ref was added so repeated close actions clear the previous timer and unmount cleanup cancels pending work.

Result:

- Prevents a stale timeout from firing after unmount.
- Keeps the existing close animation behavior.
- Does not change command behavior, AI behavior, navigation, or Google integration behavior.

### Global Command Palette lifecycle

`GlobalCommandPalette` had a focus `requestAnimationFrame` and debounced async local search effect. Cleanup now cancels the frame and guards the async search result before setting state.

Result:

- Prevents state updates after the palette closes or unmounts.
- Keeps debounced local search behavior.
- Does not add AI on keystroke.
- Does not change the command/action model.

### Unused imports and locals

Unused icons, unused type imports, and unused locals were removed from active, non-legacy files only.

Examples:

- Removed unused Lucide icons from active pages/components.
- Removed unused type imports from All Leads and Meetings drawers.
- Removed unused `nextIndex` from Lead Automation.
- Removed unused internal `busy` plumbing in Settings Health rendering.

No package dependencies were removed because dependency usage checks showed the declared runtime dependencies are still used by the current source.

## Audit Results

### Dead-code audit

Command run for audit only:

```bash
./node_modules/.bin/tsc -p frontend/tsconfig.json --noEmit --noUnusedLocals --noUnusedParameters
```

Result after cleanup:

- Failed only on `frontend/src/pages/legacy-pages.tsx`.
- `legacy-pages.tsx` was deliberately not changed because project rules prohibit adding behavior to that file during this phase.
- No active non-legacy unused import/local findings remained from this audit.

Legacy findings left untouched:

- Unused imports: `Archive`, `FileUp`, `Inbox`, `Languages`, `List`, `Plus`, `Search`, `Settings`
- Unused local declarations: `LeadIntelligenceCard`, `LeadTable`, `TextPanel`, `CompactLead`, `friendlyApiError`, `googleSheetRowText`, `exportLeadMarkdown`, `leadHeaderSummary`, `leadHeaderTags`
- Unused parameter/local: `fit`

### Loop and repeated-work audit

Inspected patterns:

- `setInterval`
- `setTimeout`
- `requestAnimationFrame`
- `addEventListener`
- `removeEventListener`
- `fetch`
- `JSON.stringify`
- `[object Object]`

Findings:

- No active `setInterval` loops were found.
- Active event listeners in overlays/command surfaces have cleanup.
- CommandBar pending timeout cleanup was hardened.
- GlobalCommandPalette pending frame and debounce cleanup were hardened.
- Backend AI retry delay remains bounded and intentional.

### Safety audit

Inspected patterns:

- `DROP TABLE`
- `TRUNCATE`
- `DELETE FROM`
- `ALTER TABLE`
- `WebAdress`

Findings:

- No destructive migration was added.
- Existing additive migration patterns were left unchanged.
- Existing `DELETE FROM google_tokens WHERE id = 1` remains scoped to OAuth disconnect/sign-out behavior and was not changed.
- `WebAdress` compatibility remains preserved and unchanged.

### Dependency audit

Checked active dependency usage in frontend and backend package files against source imports.

Result:

- No safe dependency removal was identified.
- `package.json`, `package-lock.json`, `frontend/package.json`, and `backend/package.json` were not changed.

## Compatibility Decisions

- `frontend/src/pages/legacy-pages.tsx` was intentionally not modified, even though it contains unused declarations.
- Google OAuth, Sheets, Gmail, Calendar, Drive, Docs, Slides, and Vertex/Gemini code were not modified.
- Google Sheets compatibility and `WebAdress` spelling were not changed.
- SQLite schema and data were not changed.
- No runtime archive/package cleanup was performed in this phase.
- Build output under `dist` is generated by validation commands and should remain excluded from clean source archives.

## Commands Run

### Audit-only commands

```bash
find frontend/src/app frontend/src/pages frontend/src/components frontend/src/api frontend/src/types frontend/src/styles backend/src/routes backend/src/services backend/src/db backend/src/schemas backend/src/types -maxdepth 2 -type f | sort
```

Result: Pass, used to inspect current architecture surface.

```bash
rg useEffect frontend/src backend/src
```

Result: Pass, used to audit frontend lifecycle hotspots.

```bash
rg -n "setInterval|setTimeout|requestAnimationFrame|addEventListener|removeEventListener|fetch|JSON.stringify|\[object Object\]|console" frontend/src backend/src
```

Result: Pass, used to identify cleanup candidates and verify no obvious unbounded repeated work.

```bash
rg -n "DROP TABLE|TRUNCATE|DELETE FROM|ALTER TABLE|WebAdress" frontend/src backend/src scripts docs/quality
```

Result: Pass, used to confirm this phase did not introduce destructive or compatibility-risk changes.

```bash
./node_modules/.bin/tsc -p frontend/tsconfig.json --noEmit --noUnusedLocals --noUnusedParameters
```

Result: Expected fail on `frontend/src/pages/legacy-pages.tsx` only after cleanup. Deferred due explicit legacy no-behavior rule.

### Required phase commands

```bash
npm run lint:structure
```

Result: Pass.

```bash
npm run typecheck
```

Result: Pass.

```bash
npm run check
```

Result: Pass.

```bash
npm run build
```

Result: Pass.

Build notes:

- Vite transformed 1694 modules.
- No chunk-size warning appeared in the recorded build output.
- Main frontend app chunk remained approximately `254.62 kB` before gzip.

## Risks

- `frontend/src/pages/legacy-pages.tsx` still contains dead declarations. It was left untouched to honor the explicit project rule.
- The project folder is not currently a Git repository, so change review could not use git diff/status.
- Full runtime browser QA was not repeated in this phase because Phase 21 was hardening-focused and validation commands passed. Phase 20 / 23b remain the latest viewport QA references.
- Some backend JSON serialization is intentional for persistence, prompt payloads, and metadata fields. This phase did not attempt broad schema serialization refactors.

## Deferred Work

Deferred to future phases:

- Legacy page retirement or isolated cleanup plan.
- Optional TypeScript `noUnusedLocals` / `noUnusedParameters` enablement after legacy cleanup.
- Broader dependency pruning only after package-level coverage is stronger.
- Full visual regression QA in a dedicated release QA pass.
- Any feature work, UI redesign, Google integration changes, or SQLite schema migrations.

## Acceptance Criteria

- Behavior-preserving cleanup only: Pass.
- No new features: Pass.
- No UI redesign: Pass.
- Google integrations unchanged: Pass.
- `WebAdress` unchanged: Pass.
- SQLite data untouched: Pass.
- `legacy-pages.tsx` behavior untouched: Pass.
- Dead-code audit performed: Pass.
- Active non-legacy unused import/local cleanup performed: Pass.
- Required commands passed: Pass.
