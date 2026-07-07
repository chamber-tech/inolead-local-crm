# Test Checklist

## Startup

- `npm install` completes.
- `npm run dev` starts backend and frontend.
- Frontend opens at `http://127.0.0.1:5173`.
- Backend health works at `http://127.0.0.1:4100/api/health`.

## Google Sheets

- Settings save Spreadsheet ID and sheet name.
- OAuth connect opens Google login.
- Test Sheet returns headers.
- Pull from Google Sheets imports rows.
- Dashboard counts imported leads.
- Editing a lead marks it dirty.
- Push local changes updates the matching Google Sheet row.

## Lead Workflow

- Add Lead accepts a LinkedIn PDF.
- PDF extraction shows extracted text.
- Empty or image-only PDF shows a clear error.
- Gemini returns structured JSON.
- User can edit generated fields before saving.
- Saving creates a local lead.
- Duplicate warning appears when email, LinkedIn URL, phone, or similar name exists.

## Not Sent

- Leads with empty `Date Msg Sent` appear.
- Leads with a sent date do not appear.
- Mark as Sent sets today as `Date Msg Sent`.
- Mark as Sent sets today + 3 days as `Date To FollowUp`.
- Mark as Sent creates an outreach event.

## Follow-Ups

- A sent lead with empty Answer and due follow-up date appears.
- Generate Follow-up returns LinkedIn, email, and WhatsApp variants.
- Follow-up copy respects available channels.

## Meetings

- Calendar test succeeds.
- Meeting can be created from selected lead.
- Email attendee is added if the lead has an email.
- Google Meet link is created when enabled.
- Meeting appears in Meetings.

## Archive / Restore

- Archived leads disappear from active/not-sent/follow-up lists.
- Archived leads appear in Archive / Nurture.
- Restore returns the lead to active status.
