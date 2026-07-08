# InoLead Quality Documentation

Start here for quality reports and implementation history.

## Current Entry Points

- `CURRENT_PROJECT_STATUS.md`
- `QUALITY_REPORTS_INDEX.md`
- `master_project_context_report.md`

## Historical Numbered Reports

Historical numbered phase reports are archived under:

docs/quality/archive/phase-reports/

## Screenshot Evidence

Screenshot evidence is archived under:

docs/quality/archive/screenshots/

## Rule For Future Phases

New implementation phases must create a fresh report directly under:

docs/quality/

After later consolidation, older numbered reports may be moved into the archive, but they should not be deleted unless explicitly approved.

## Required Commands

npm run lint:structure
npm run typecheck
npm run check
npm run build

## AWS Note

AWS Bedrock is currently reserved/pending and must not be treated as a ready provider until account verification and live smoke tests pass.
