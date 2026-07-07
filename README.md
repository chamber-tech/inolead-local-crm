# InoLead Local CRM

InoLead Local CRM is a local-first CRM for managing leads from your existing Google Sheet. The Google Sheet stays the source of truth, while this app gives you a local dashboard, PDF import, Gemini analysis, follow-ups, and Google Calendar meeting scheduling.

## What This First Version Does

- Connects to Google Sheets with OAuth.
- Pulls existing leads from your current sheet columns without renaming them.
- Loads the provided InoLead source standards from `backend/standards` for Gemini analysis.
- Stores a local SQLite cache on your Mac.
- Shows a Persian RTL dashboard.
- Lists all leads, not-sent leads, follow-ups, archived leads, meetings, profiles, and sync logs.
- Uploads LinkedIn PDF profiles and extracts text.
- Sends extracted text to Gemini from the backend only.
- Saves P3, B3, InoFit, and outreach output with the lead.
- Marks messages as sent and sets follow-up date to today + 3 days.
- Shows follow-ups when `Date Msg Sent` exists, `Answer` is empty, and `Date To FollowUp` is due.
- Creates Google Calendar meetings and optional Google Meet links.

## Quick Start

1. Install Node.js 20 or newer.
2. Open Terminal in this folder:

   ```bash
   cd /Users/hamidrezaamirivahid/Documents/leadG
   ```

3. Install dependencies:

   ```bash
   npm install
   ```

4. Create your local environment file:

   ```bash
   cp .env.example .env
   ```

5. Fill in Google OAuth values in `.env`.
6. Start the app:

   ```bash
   npm run dev
   ```

7. Open the frontend:

   [http://127.0.0.1:5173](http://127.0.0.1:5173)

The backend runs at [http://127.0.0.1:4100](http://127.0.0.1:4100).

If you use a downloaded Google OAuth JSON file, copy its `client_id` and `client_secret` into `.env`. The redirect URI must be authorized in Google Cloud:

`http://localhost:4100/api/google/oauth-callback`

## Sheet Columns Preserved

The app preserves these current Google Sheet columns:

- Name
- Priority Rank
- Priority Score
- Priority Level
- Contact Category
- WebAdress
- Phone
- Email
- Message Type
- Msg
- Platform
- Date Msg Sent
- Date To FollowUp
- Answer
- Priority Action

The spelling `WebAdress` is intentionally preserved for compatibility.

The importer reads columns by trimmed header name, so your current `Answer ` header with a trailing space is handled safely. The old placeholder date `1/2/1900` is treated as empty during import.

## Included Source Materials

- Full InoLead standard pack: `backend/standards`
- Provided current sheet sample: `docs/current-sheet/current-sheet-sample.tsv`

## Main Workflow

1. Go to Settings.
2. Enter your Google Spreadsheet ID or URL and sheet name.
3. Connect Google OAuth.
4. Test the sheet connection.
5. Pull from Google Sheets.
6. Review Dashboard and Leads.
7. Add new leads from LinkedIn PDF on Add Lead.
8. Review Gemini output.
9. Save the lead.
10. Push local changes to Google Sheets, or set sync mode to auto.

## Important Security Notes

- Google tokens are stored only in the local backend SQLite database.
- Gemini and Google API calls happen only in the backend.
- The frontend never receives API keys or Google tokens.
- `.env`, local database files, uploads, and tokens are ignored by Git.

## Project Structure

- `backend`: Express, SQLite, Google integrations, PDF extraction, Gemini calls.
- `frontend`: React + Vite Persian RTL interface.
- `docs`: setup, migration, test checklist, and troubleshooting guides.

## Current MVP Boundaries

This is a working local-first MVP. It intentionally keeps the first version practical:

- Sheet sync focuses on the original lead columns.
- P3/B3/InoFit are stored locally.
- Additional Google Sheet tabs can be added later for full analysis history.
- Duplicate detection is returned by the API and shown as a warning on create.

## Useful Commands

```bash
npm run dev
npm run build
npm run check
```

## Guides

- [Google Cloud setup](./docs/google-cloud-setup.md)
- [Gemini and Vertex setup](./docs/gemini-vertex-setup.md)
- [Migration/import guide](./docs/migration-import-guide.md)
- [Test checklist](./docs/test-checklist.md)
- [Troubleshooting](./docs/troubleshooting.md)
