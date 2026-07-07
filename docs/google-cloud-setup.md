# Google Cloud Setup Guide

## 1. Open Google Cloud Console

Go to [https://console.cloud.google.com](https://console.cloud.google.com).

Use the same Google account that can access your Google Sheet and Calendar.

## 2. Select or Create a Project

You can use your existing project:

`inductive-choir-500422-r7`

## 3. Enable APIs

Enable these APIs:

- Google Sheets API
- Google Calendar API

In Google Cloud Console, search each API name, open it, and click Enable.

## 4. Configure OAuth Consent Screen

1. Go to APIs & Services.
2. Open OAuth consent screen.
3. Choose External unless this is inside a Google Workspace organization.
4. Add app name: `InoLead Local CRM`.
5. Add your email as support email.
6. Add yourself as a test user.
7. Save.

## 5. Create OAuth Client ID

1. Go to APIs & Services.
2. Open Credentials.
3. Click Create Credentials.
4. Choose OAuth Client ID.
5. Application type: Desktop app or Web application.
6. If Web application, add this redirect URI:

   `http://localhost:4100/api/google/oauth-callback`

7. Copy the Client ID and Client Secret.

## 6. Add Values to `.env`

```bash
GOOGLE_CLIENT_ID=your-client-id
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_REDIRECT_URI=http://localhost:4100/api/google/oauth-callback
```

## 7. Connect Inside InoLead

1. Start the app with `npm run dev`.
2. Open Settings.
3. Click OAuth connect.
4. Approve access.
5. Return to InoLead and test Sheets and Calendar.
