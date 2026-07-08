# Phase 22G - Content Quality Actions and Message Improvement Report

## Scope

- Fixed Content Quality drawer action feedback and state separation.
- Kept deterministic Quality Check and AI Review as separate explicit actions.
- Added in-app AI Review confirmation before any AI request.
- Made check/review results appear immediately in the drawer.
- Fixed a conversation draft hydration race that could disable quality actions even when a current draft existed in the selected queue item.
- Reworked Improve Message into an inline lead-scoped review workflow instead of routing improvement work to generic automation.

Out of scope: Companies/Profile, shell/header, Content Quality backend rules, migrations, Google integrations, crawler/web discovery, and `legacy-pages.tsx`.

## Source-Truth Preflight

Read before and during implementation:

- `AGENTS.md`
- `docs/PROJECT_INSTRUCTIONS.md`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/quality/25f_companies_company_profile_b3_contact_discovery_report.md`
- `docs/quality/25e_global_shell_header_search_consolidation_report.md`
- `docs/quality/25d_all_leads_one_page_and_lead_scoped_actions_report.md`
- `docs/quality/17b_content_quality_gate_foundation_report.md`
- `docs/quality/17_conversation_outreach_workspace_report.md`
- Attached Phase 22G request text.

## Files Changed

- `frontend/src/components/quality/ContentQualityDrawer.tsx`
- `frontend/src/components/quality/ContentQualityPanel.tsx`
- `frontend/src/pages/ConversationWorkspacePage.tsx`
- `frontend/src/pages/AllLeadsPage.tsx`
- `frontend/src/styles/content-quality.css`
- `frontend/src/styles/all-leads.css`
- `docs/quality/25g_screenshots/*`
- `docs/quality/25g_content_quality_actions_and_message_improvement_report.md`

## Root Causes

Content Quality drawer:

- One shared `busy` state made deterministic checks and AI reviews look like the same operation.
- The drawer depended on a refreshed conversation payload before showing new quality results, so an explicit click could feel like a no-op.
- AI Review used `window.confirm`, which did not match the app workflow and provided no visible cancel/running state inside the product UI.
- A queue-item/detail hydration race could leave `currentDraft` empty briefly even when the selected conversation already had `currentDraft`, disabling actions with a missing-content state.

Improve Message:

- Improvement work had too little workflow context and did not expose deterministic quality feedback inside the same drawer.
- The safe destination actions were incomplete; users could copy a generated draft, but there was no explicit reviewed save/replace path for the current lead message.

## Final Behavior

Content Quality drawer:

- `Run Quality Check` calls only `POST /api/content-quality/check`.
- `Run AI Review` opens an app modal first, then calls `POST /api/content-quality/ai-review` only after `Confirm AI Review`.
- AI Review requests still include `confirm: true` through the existing API client.
- Loading, success, error, missing-content, not-checked, deterministic-result, and AI-result states are visible in the drawer.
- The drawer displays readable missing-content text instead of silently disabling work.
- `Copy Quality Summary` remains available only after a quality result exists.
- `Approve with Warning` remains review-only and available only where the current warning flow supports it.

Improve Message workflow:

- `Improve message` opens an inline drawer scoped to the selected lead.
- The drawer shows lead name, company/role, current message, quality reasons, channel, and relevant context warnings.
- `Run Quality Check` is available inside the improvement drawer and uses the deterministic endpoint only.
- `Generate improved draft` is explicit and does not run on drawer open.
- The improved draft is editable before use.
- `Save reviewed draft` explicitly updates the current lead message via the existing lead update path.
- `Open full conversation` and `Open lead profile` remain secondary context-preserving actions.
- No auto-send, auto-replace, AI-on-open, AI-on-load, or AI-on-keystroke behavior was added.

## Visual Verification

Vite ran at `http://127.0.0.1:5174/`. Backend port `4100` was already occupied by an existing local backend during dev startup, so Playwright used route mocks for deterministic quality, AI review, improve-message, and save calls. The first Playwright run failed inside the sandbox with the known macOS MachPort permission issue; rerunning outside the sandbox passed.

Screenshots captured:

- `docs/quality/25g_screenshots/content-quality-initial.png`
- `docs/quality/25g_screenshots/content-quality-loading.png`
- `docs/quality/25g_screenshots/content-quality-result.png`
- `docs/quality/25g_screenshots/content-quality-error.png`
- `docs/quality/25g_screenshots/ai-review-confirmation.png`
- `docs/quality/25g_screenshots/ai-review-running.png`
- `docs/quality/25g_screenshots/ai-review-result.png`
- `docs/quality/25g_screenshots/ai-review-error.png`
- `docs/quality/25g_screenshots/improve-message-drawer.png`
- `docs/quality/25g_screenshots/improve-message-quality-result.png`
- `docs/quality/25g_screenshots/improve-message-generating.png`
- `docs/quality/25g_screenshots/improve-message-review.png`
- `docs/quality/25g_screenshots/improve-message-saved.png`

Automated Playwright checks confirmed:

- Content Quality drawer opens.
- Deterministic check shows loading and result states.
- Deterministic check error is readable.
- AI confirmation modal opens.
- Canceling AI confirmation makes zero AI calls.
- AI call happens only after confirmation and includes `confirm: true`.
- AI running, result, and error states render.
- Improve Message preserves selected lead/message context.
- Improve Message does not navigate to Lead Automation or generic Lead Profile on open.
- Improved draft generation is explicit.
- Save reviewed draft is explicit.
- No sampled `[object Object]`.
- No sampled raw JSON.
- No horizontal page overflow at `1440x900`, `1366x768`, `1280x800`, `1024x768`, and `390x844`.

Full verification output:

- `docs/quality/25g_screenshots/verification-results.json`

## Command Results

- `npm run lint:structure` - passed.
- `npm run typecheck` - passed.
- `npm run check` - passed.
- `npm run build` - passed.
- `npm run dev` - frontend served at `http://127.0.0.1:5174/`; backend dev process reported `EADDRINUSE` on `127.0.0.1:4100`.
- `node docs/quality/25g_screenshots/verify-phase22g.cjs` - initial sandbox run failed on macOS MachPort permission; approved outside-sandbox run passed.

## Compatibility And Safety

- No backend behavior, migrations, SQLite data, Google integrations, or environment files were changed.
- `WebAdress` was not renamed or touched.
- `.env.local` secrets were not inspected, printed, copied, or summarized.
- No frontend token/secret exposure was added.
- `frontend/src/pages/legacy-pages.tsx` was not changed.
- No Gmail, Calendar, Meet, Docs, Slides, or Drive mutation was added.
- No AI runs on page load, drawer open, or keystroke.
- No auto-send behavior was added.
- LinkedIn/WhatsApp remain copy-only.
- Generated/improved content remains reviewable and editable.

## Known Risks

- The All Leads Improve Message save path updates the lead `msg` through the existing lead update API because the All Leads card does not have a specific communication event id. Event-specific replacement remains better handled from the Conversation workspace.
- Playwright used route mocks to verify AI Review and Improve Message states without invoking live AI or mutating real runtime data.

## Deferred Items

- Event-scoped message replacement from All Leads when a current communication event id is available.
- Persisting richer Content Quality context for lead-level improvement checks.
- Content Quality rule tuning beyond the UX/action-state fix.
