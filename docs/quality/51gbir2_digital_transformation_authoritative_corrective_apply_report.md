# Phase 51G-BI-R2 Step 1 — Authoritative Corrective Apply Tooling, Final Rehearsal & Explicit Apply Gate

## Status and Identity

- Date: 2026-08-13
- Status: **AWAITING_EXPLICIT_AUTHORITATIVE_APPLY**
- Branch: `feat/phase51gbir2-digital-transformation-authoritative-apply`
- Starting SHA: `84c1ade4ab1f8398768c3454fd29920a9c5c6b1e`
- Corrective migration: `2026-08-13-digital-transformation-data-foundation-corrective-v1`
- Authoritative mutations in Step 1: **zero**
- Commit/push/startup: deliberately not performed

## Objective and Boundary

Step 1 builds and validates the human-operated authoritative apply gate, performs disposable tests and one fresh real online-backup rehearsal, and stops before authoritative mutation. The R1 corrective migration and original issued migration remain unchanged. The corrective function is not registered in `backend/src/db.ts`.

## Apply Tooling and Confirmation

The backend-only tooling requires both `--source-db` and exact token `--confirm APPLY_51G_BI_R2_TO_AUTHORITATIVE_DB`. Missing, incorrect, or weaker confirmation fails before read-write access. The CLI accepts only the exact repository-approved authoritative path; a narrowly scoped internal option allows disposable fixtures in automated tests and is never enabled by the CLI.

The implementation imports neither the global runtime database nor `migrate()`. It calls only `migrateDigitalTransformationDataFoundationCorrective()` after every gate passes.

## Safety Sequence

1. Open source read-only with file-must-exist, query-only, and foreign keys.
2. Require original marker 1, corrective marker 0, all 20 tables, both InoFit columns, exact one-draft/zero-active/12-key Capability state, zero runtime BI data, null/zero InoFit state, `integrity_check=ok`, zero BI debt, and exact 15-row historical FK baseline.
3. Capture source main/WAL/SHM fingerprints, schema/state hash, authority digests, Capability non-semantic digest, and semantic snapshot.
4. Create a consistent SQLite online recovery backup under OS temporary storage outside the repository.
5. Apply and audit the exact corrective migration only on the backup; require preserved authorities, 36 allowed semantic deltas, exact semantic count 12, no new debt, expected 15 debt, zero backfill, compatible InoFit, and `ok` integrity.
6. Re-read authoritative fingerprints and state. Reject main/WAL/data/schema changes with `DT_R2_SOURCE_CHANGED_DURING_PREFLIGHT`; only the narrow existing-SHM coordination exception is permitted when all substantive state remains identical.
7. For the future manual execution only, open read-write, enable foreign keys, and invoke the validated corrective function.
8. Close write access and run the strictly read-only post-application audit and exact delta proof.
9. Remove the backup only on complete success. If commit succeeds but verification fails, retain the backup, never auto-restore, keep startup blocked, and stop for manual review.
10. A rerun with marker 1 audits the corrected state and returns `ALREADY_APPLIED` with zero mutation; an invalid already-applied state fails.

## Disposable Test Coverage

`npm run test:digital-transformation:corrective-authoritative-apply`: PASS — 6/6 composite test cases covering all 25 requested boundaries: source and confirmation gates, marker/schema/runtime/InoFit/semantic/FK refusals, online backup, rehearsal gate, concurrent-change rejection, successful exact apply, marker and semantic verification, authority preservation, audit success, idempotent rerun, retained recovery backup after post-commit audit failure, success cleanup, sanitization, and absence of global database/migrate dependencies.

No automated test opened the authoritative database.

## Fresh Real-Copy Rehearsal

The existing proven R1 online-backup validator was run fresh against only the explicitly approved source. It opened the source read-only and mutated only a temporary copy outside the repository.

- Status: `PASS_WITH_PREEXISTING_FK_DEBT`
- First/second corrective marker: 1 / 1
- First/second audit: `PASS_WITH_PREEXISTING_FK_DEBT`
- Idempotent second run: yes
- Authority digest mismatches: zero
- Capability non-semantic digest: unchanged
- Allowed semantic deltas: 36
- Semantic exact matches: 12
- Zero prohibited runtime rows: yes
- InoFit null/zero compatibility: yes
- FK before/first/second: 15 / 15 / 15
- FK distribution each time: `b3_analysis` 5, `inofit_offers_legacy` 5, `p3_analysis` 5
- New/BI-related FK debt: zero
- Integrity after both runs: `ok`
- Source main hash/size/mtime and WAL: unchanged
- Existing SHM: coordination-only change under approved narrow policy
- Temporary copy and sidecars: removed
- Authoritative schema/data/marker mutation: zero

## Files Created

- `backend/src/scripts/digitalTransformationCorrectiveAuthoritativeApply.ts`
- `backend/src/scripts/applyDigitalTransformationCorrectiveAuthoritative.ts`
- `backend/src/tests/digitalTransformationCorrectiveAuthoritativeApply.test.ts`
- `docs/quality/51gbir2_digital_transformation_authoritative_corrective_apply_report.md`

## Files Changed

- `backend/src/tests/digitalTransformationCorrectiveTestFixture.ts` — exact 15-row historical-debt fixture support only
- `backend/package.json`
- `package.json`
- `docs/INOLEAD_MASTER_PROJECT_CONTEXT.md`
- `docs/quality/CURRENT_PROJECT_STATUS.md`
- `docs/quality/QUALITY_REPORTS_INDEX.md`

## Deliberately Unchanged

- Original and corrective migration semantics;
- normal startup migration registration;
- authoritative SQLite schema, data, and markers;
- frontend, runtime routes/repositories, AI, providers, integrations, Stage, Opportunity, BattleField, Timeline, Content Quality, `WebAdress`, and legacy compatibility;
- `.env`, `.env.local`, credentials, tokens, Git history, and remote state.

## Required Test Results

| Command | Result |
| --- | --- |
| corrective authoritative apply | PASS — 6/6 |
| corrective remediation | PASS — 4/4 |
| corrective legacy validation | PASS — 3/3 |
| post-application audit | PASS — 10/10 |
| Digital Transformation foundation | PASS — 6/6 |
| New BattleField Intake | PASS — backend 6/6, frontend 5/5 |
| Entity Context | PASS — backend 4/4, frontend 5/5 |
| Directory | PASS — backend 4/4, frontend 4/4 |
| Today | PASS — backend 3/3, frontend 3/3 |
| IA convergence | PASS — 4/4 |
| BattleFields foundation | PASS — 6/6 |
| BattleFields legacy validation | PASS — 12/12 |
| BattleFields commands | PASS — 6/6 |
| BattleFields review | PASS — backend 3/3, frontend 2/2 |
| BattleFields workspace | PASS — backend 6/6, frontend 4/4 |
| BattleFields chat UI | PASS — backend 6/6, frontend combined 8/8 |

## Mandatory Checks

`lint:structure`, `typecheck`, `check`, root build, backend build, `git diff --check`, and report trailing-whitespace scan all pass with no required exception.

## Risks and Current Operational State

- The authoritative database remains uncorrected because Step 1 deliberately did not execute the apply command.
- Normal application startup remains blocked and corrective startup registration remains absent.
- Phase 51G-C remains blocked.
- The 15 historical FK violations remain separate known debt.
- If authoritative state changes before the operator command, the apply tool will refuse rather than adapt or repair generalized state.
- A failure after commit retains a recovery backup but intentionally does not auto-restore.

## Next Operator Action

After reviewing this Step-1 result, the human operator may execute exactly:

```bash
npm run apply:digital-transformation:corrective-authoritative -- \
  --source-db "$PWD/backend/data/inolead.sqlite" \
  --confirm APPLY_51G_BI_R2_TO_AUTHORITATIVE_DB
```

Codex did not execute this command. R2 must not be marked PASS until its authoritative output and repeat audit succeed.
