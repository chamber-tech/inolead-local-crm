# InoLead Quality Checklist

## Install and build

- [ ] `npm install` completes
- [ ] `npm run lint:structure` passes
- [ ] `npm run typecheck` passes
- [ ] `npm run check` passes
- [ ] `npm run build` passes

## Local runtime

- [ ] Backend starts on `127.0.0.1:4100`
- [ ] Frontend starts on `127.0.0.1:5173`
- [ ] `/api/health` returns `ok: true`
- [ ] Dashboard loads
- [ ] All Leads loads
- [ ] Lead profile opens
- [ ] Missing optional fields do not crash the UI

## Lead workflow

- [ ] Valid PDF text extraction works
- [ ] Non-PDF upload is rejected
- [ ] Oversized upload is rejected
- [ ] Uploaded temp file is removed after extraction
- [ ] Duplicate PDF lead stops before AI generation
- [ ] P3 generation works
- [ ] B3 generation works
- [ ] InoFit generation works
- [ ] Outreach generation works
- [ ] Save returns the user to lead management
- [ ] Mark sent sets a three-day follow-up date
- [ ] Mark replied updates lifecycle status
- [ ] Follow-up generation works
- [ ] Follow-up sent sets a five-day wait
- [ ] Archive confirmation flow works

## Google integrations

- [ ] Google status endpoint works
- [ ] OAuth connection works
- [ ] Reconnect/disconnect works
- [ ] Google Sheets test works
- [ ] Google Sheets pull works
- [ ] Google Sheets push works
- [ ] `WebAdress` compatibility is preserved
- [ ] Calendar test works
- [ ] Calendar event creation works
- [ ] Google Meet link is returned when requested
- [ ] Gmail inbox loads
- [ ] Gmail send works

## Exports

- [ ] Markdown export works
- [ ] PDF export works
- [ ] PDF has no clipped lead content
- [ ] Lead Card copy works
- [ ] Outreach copy works
- [ ] Google Sheet row copy works

## Security and cleanup

- [ ] `.env` is absent from source/archive
- [ ] `.env.local` is ignored
- [ ] No API key exists in frontend source
- [ ] No OAuth token is returned to frontend
- [ ] No hardcoded personal PDF path exists
- [ ] SQLite files are excluded from source/archive
- [ ] `node_modules` and build outputs are excluded from source/archive
- [ ] Credentials are rotated if an earlier archive was shared
