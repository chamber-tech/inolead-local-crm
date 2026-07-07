# Migration / Import Guide

Your existing Google Sheet remains the main source of truth.

## Before Import

Confirm your lead tab contains these columns in row 1:

1. Name
2. Priority Rank
3. Priority Score
4. Priority Level
5. Contact Category
6. WebAdress
7. Phone
8. Email
9. Message Type
10. Msg
11. Platform
12. Date Msg Sent
13. Date To FollowUp
14. Answer
15. Priority Action

Do not rename `WebAdress`; the app preserves it.

Your current export has `Answer ` with a trailing space. The importer trims header names, so that column still maps to `Answer`.

Rows with `1/2/1900` in date fields are treated as empty dates because that value appears to be a placeholder, not a real outreach date.

## Import Steps

1. Start InoLead.
2. Open Settings.
3. Enter Google Spreadsheet ID or full URL.
4. Enter the sheet tab name. In the provided screenshot, the tab name is `Sheet1`.
5. Connect OAuth.
6. Click Test Sheet.
7. Click Pull from Google Sheets.

The app stores the Google Sheet row number as `googleSheetRowIndex`, so future updates go back to the same row.

## Push Changes

Use Push local changes to Google Sheets when sync mode is manual.

If sync mode is auto, saves and status changes trigger a push.

## Safe Compatibility

The first version writes back only the original lead columns. Analysis fields are stored locally. Extra tabs such as P3 Analysis, B3 Analysis, Outreach Events, Follow Ups, Meetings, and Sync Logs can be added in a future expansion without breaking the original sheet.
