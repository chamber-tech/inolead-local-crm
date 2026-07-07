# Troubleshooting

## The App Does Not Start

Run:

```bash
npm install
npm run dev
```

If port 4100 or 5173 is already in use, stop the other local app or change the backend `PORT` in `.env`.

## Google OAuth Fails

Check:

- `GOOGLE_CLIENT_ID` is filled in `.env`.
- `GOOGLE_CLIENT_SECRET` is filled in `.env`.
- Redirect URI exactly matches:

  `http://localhost:4100/api/google/oauth-callback`

- Your Google account is listed as a test user on the OAuth consent screen.

## Sheets Test Fails

Check:

- Google Sheets API is enabled.
- The OAuth account has access to the spreadsheet.
- Spreadsheet ID or URL is correct.
- Sheet tab name is correct.
- The first row contains the expected columns.

## Calendar Test Fails

Check:

- Google Calendar API is enabled.
- OAuth was completed after Calendar scope was added.
- If scopes changed, reconnect OAuth from Settings.

## Gemini Fails

For Vertex AI:

```bash
gcloud auth application-default login
```

Confirm:

```bash
GOOGLE_GENAI_USE_VERTEXAI=true
GOOGLE_CLOUD_PROJECT=inductive-choir-500422-r7
GOOGLE_CLOUD_LOCATION=global
```

For API key mode:

```bash
GOOGLE_GENAI_USE_VERTEXAI=false
GEMINI_API_KEY=your-key
```

## PDF Upload Extracts No Text

Some LinkedIn PDFs may be image-based. The first version supports text-based PDFs. If extraction fails, export/save the profile again or use a PDF with selectable text.

The app intentionally does not show fake success when extracted text is empty.

## Local Data Location

By default, SQLite is stored at:

`backend/data/inolead.sqlite`

Uploads are temporary and stored under:

`backend/uploads`

Both are ignored by Git.
