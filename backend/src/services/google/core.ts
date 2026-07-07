import { google } from "googleapis";
import { config } from "../../config";
import { db, getSetting, logSync, setSetting } from "../../db";
import { createLead, getLead, listLeads, syncLifecycleFromLeadFields } from "../../leads";
import { SHEET_COLUMNS } from "../../types";
import { parseSpreadsheetId } from "../../utils";

const scopes = [
  "https://www.googleapis.com/auth/spreadsheets",
  "https://www.googleapis.com/auth/calendar.readonly",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/userinfo.email"
];

export function oauthClient() {
  const client = new google.auth.OAuth2(
    config.google.clientId,
    config.google.clientSecret,
    config.google.redirectUri
  );
  const row = db.prepare("SELECT * FROM google_tokens WHERE id = 1").get() as any;
  if (row?.access_token || row?.refresh_token) {
    client.setCredentials({
      access_token: row.access_token,
      refresh_token: row.refresh_token,
      scope: row.scope,
      token_type: row.token_type,
      expiry_date: row.expiry_date
    });
  }
  return client;
}

export function authUrl() {
  if (!config.google.clientId || !config.google.clientSecret) {
    throw new Error("Google OAuth is not configured. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to .env.");
  }
  return oauthClient().generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: scopes
  });
}

export async function exchangeCode(code: string) {
  const client = oauthClient();
  const { tokens } = await client.getToken(code);
  db.prepare(
    `INSERT INTO google_tokens (id, access_token, refresh_token, scope, token_type, expiry_date)
     VALUES (1, @access_token, @refresh_token, @scope, @token_type, @expiry_date)
     ON CONFLICT(id) DO UPDATE SET access_token=excluded.access_token,
     refresh_token=COALESCE(excluded.refresh_token, google_tokens.refresh_token),
     scope=excluded.scope, token_type=excluded.token_type, expiry_date=excluded.expiry_date,
     updated_at=CURRENT_TIMESTAMP`
  ).run(tokens as any);
  return true;
}

export function disconnectGoogle() {
  db.prepare("DELETE FROM google_tokens WHERE id = 1").run();
  logSync("google.disconnect", "success", "Local Google OAuth token removed");
  return true;
}

export async function testSheets(spreadsheetInput: string, sheetName: string) {
  saveSheetSettings(spreadsheetInput, sheetName);
  const sheets = google.sheets({ version: "v4", auth: oauthClient() });
  const spreadsheetId = parseSpreadsheetId(spreadsheetInput);
  const tab = sheetName || "Sheet1";
  try {
    const meta = await sheets.spreadsheets.get({
      spreadsheetId,
      fields: "sheets.properties.title"
    });
    const availableTabs = (meta.data.sheets || [])
      .map((sheet) => sheet.properties?.title)
      .filter(Boolean) as string[];
    if (!availableTabs.includes(tab)) {
      throw new Error(
        `Sheet tab "${tab}" was not found. Available tabs: ${availableTabs.join(", ") || "none"}`
      );
    }
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: `${quoteSheetName(tab)}!A1:O1`
    });
    return { ok: true, sheetName: tab, availableTabs, headers: res.data.values?.[0] || [] };
  } catch (error) {
    throw friendlyGoogleError(error, spreadsheetId, tab);
  }
}

export async function pullSheets(spreadsheetInput?: string, sheetName?: string) {
  const spreadsheetId = parseSpreadsheetId(spreadsheetInput || getSetting("spreadsheetId"));
  const tab = sheetName || getSetting("sheetName", "Sheet1");
  saveSheetSettings(spreadsheetId, tab);
  const sheets = google.sheets({ version: "v4", auth: oauthClient() });
  const res = await sheets.spreadsheets.values.get({ spreadsheetId, range: `${quoteSheetName(tab)}!A1:O` });
  const values = res.data.values || [];
  const headers = values[0] || SHEET_COLUMNS;
  const rows = values.slice(1);
  const webAddressLinks = await getColumnHyperlinks(sheets, spreadsheetId, tab, headers, rows.length, "WebAdress", 5);
  let imported = 0;
  const tx = db.transaction(() => {
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rowIndex = i + 2;
      const existing = db.prepare("SELECT id FROM leads WHERE google_sheet_row_index = ?").get(rowIndex) as any;
      const input = rowToLead(row, headers);
      if (webAddressLinks[i]) input.webAddress = webAddressLinks[i];
      if (existing) {
        db.prepare(
          `UPDATE leads SET name=@name, priority_rank=@priorityRank, priority_score=@priorityScore,
          priority_level=@priorityLevel, contact_category=@contactCategory, web_address=@webAddress,
          phone=@phone, email=@email, message_type=@messageType, msg=@msg, platform=@platform,
          date_msg_sent=@dateMsgSent, date_to_followup=@dateToFollowup, answer=@answer,
          priority_action=@priorityAction, linkedin_url=@webAddress, sync_status='synced',
          updated_at=CURRENT_TIMESTAMP WHERE id=@id`
        ).run({ ...input, id: existing.id });
      } else if (Object.values(input).some(Boolean)) {
        createLead(input, rowIndex);
      }
      imported++;
    }
  });
  tx();
  syncLifecycleFromLeadFields();
  logSync("sheets.pull", "success", `Imported ${imported} rows`);
  return { imported };
}

export async function pushSheets() {
  const spreadsheetId = parseSpreadsheetId(getSetting("spreadsheetId"));
  const tab = getSetting("sheetName", "Sheet1");
  if (!spreadsheetId) throw new Error("Spreadsheet ID is missing.");
  const sheets = google.sheets({ version: "v4", auth: oauthClient() });
  const dirty = listLeads("WHERE l.sync_status != 'synced' OR l.google_sheet_row_index IS NULL") as any[];
  let pushed = 0;
  for (const lead of dirty) {
    if (lead.googleSheetRowIndex) {
      await sheets.spreadsheets.values.update({
        spreadsheetId,
        range: `${quoteSheetName(tab)}!A${lead.googleSheetRowIndex}:O${lead.googleSheetRowIndex}`,
        valueInputOption: "USER_ENTERED",
        requestBody: { values: [leadToRow(lead)] }
      });
    } else {
      const res = await sheets.spreadsheets.values.append({
        spreadsheetId,
        range: `${quoteSheetName(tab)}!A:O`,
        valueInputOption: "USER_ENTERED",
        insertDataOption: "INSERT_ROWS",
        requestBody: { values: [leadToRow(lead)] }
      });
      const updatedRange = res.data.updates?.updatedRange || "";
      const match = updatedRange.match(/![A-Z]+(\d+):/);
      if (match) {
        db.prepare("UPDATE leads SET google_sheet_row_index = ? WHERE id = ?").run(Number(match[1]), lead.id);
      }
    }
    db.prepare("UPDATE leads SET sync_status = 'synced' WHERE id = ?").run(lead.id);
    pushed++;
  }
  logSync("sheets.push", "success", `Pushed ${pushed} rows`);
  return { pushed };
}

export async function syncLeadToSheet(leadId: number) {
  const lead = getLead(leadId) as any;
  if (!lead) return;
  await pushSheets();
}

export async function testCalendar() {
  const calendar = google.calendar({ version: "v3", auth: oauthClient() });
  try {
    const res = await calendar.calendarList.list({ maxResults: 1 });
    return { ok: true, calendars: res.data.items?.length || 0 };
  } catch (error) {
    throw friendlyCalendarError(error);
  }
}

export async function listCalendarEvents(days = 30) {
  const calendar = google.calendar({ version: "v3", auth: oauthClient() });
  const timeMin = new Date();
  const timeMax = new Date();
  timeMax.setDate(timeMax.getDate() + Math.max(1, Math.min(days, 120)));
  try {
    const res = await calendar.events.list({
      calendarId: "primary",
      timeMin: timeMin.toISOString(),
      timeMax: timeMax.toISOString(),
      maxResults: 50,
      singleEvents: true,
      orderBy: "startTime"
    });
    return (res.data.items || []).map((event) => ({
      id: event.id,
      title: event.summary || "(No title)",
      description: event.description || "",
      startsAt: event.start?.dateTime || event.start?.date || "",
      endsAt: event.end?.dateTime || event.end?.date || "",
      meetLink: event.hangoutLink || event.conferenceData?.entryPoints?.find((entry) => entry.entryPointType === "video")?.uri || "",
      htmlLink: event.htmlLink || "",
      attendees: (event.attendees || []).map((attendee) => ({
        email: attendee.email || "",
        responseStatus: attendee.responseStatus || ""
      }))
    }));
  } catch (error) {
    throw friendlyCalendarError(error);
  }
}

export async function getConnectedGoogleAccount() {
  const oauth2 = google.oauth2({ version: "v2", auth: oauthClient() });
  try {
    const res = await oauth2.userinfo.get();
    return {
      email: res.data.email || "",
      verifiedEmail: Boolean(res.data.verified_email)
    };
  } catch (error) {
    if (isGoogleReauthError(error)) {
      clearExpiredGoogleToken();
    }
    return { email: "", verifiedEmail: false };
  }
}

export async function createCalendarEvent(input: {
  leadId?: number;
  title: string;
  email?: string;
  startsAt: string;
  durationMinutes: number;
  notes?: string;
  addMeet?: boolean;
}) {
  const calendar = google.calendar({ version: "v3", auth: oauthClient() });
  const end = new Date(input.startsAt);
  end.setMinutes(end.getMinutes() + Number(input.durationMinutes || 30));
  const event = await calendar.events.insert({
    calendarId: "primary",
    conferenceDataVersion: input.addMeet ? 1 : 0,
    sendUpdates: input.email ? "all" : "none",
    requestBody: {
      summary: input.title,
      description: input.notes || "",
      start: { dateTime: new Date(input.startsAt).toISOString() },
      end: { dateTime: end.toISOString() },
      attendees: input.email ? [{ email: input.email }] : [],
      conferenceData: input.addMeet
        ? {
            createRequest: {
              requestId: `inolead-${Date.now()}`,
              conferenceSolutionKey: { type: "hangoutsMeet" }
            }
          }
        : undefined
    }
  });
  const meetLink = event.data.hangoutLink || "";
  const saved = db
    .prepare(
      `INSERT INTO meetings (lead_id, title, email, starts_at, duration_minutes, notes, add_meet, calendar_event_id, meet_link)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.leadId || null,
      input.title,
      input.email || "",
      input.startsAt,
      input.durationMinutes || 30,
      input.notes || "",
      input.addMeet ? 1 : 0,
      event.data.id || "",
      meetLink
    );
  logSync("calendar.create-event", "success", input.title);
  return { id: saved.lastInsertRowid, calendarEventId: event.data.id, meetLink };
}

export async function listGmailMessages(maxResults = 20) {
  const gmail = google.gmail({ version: "v1", auth: oauthClient() });
  try {
    const list = await gmail.users.messages.list({
      userId: "me",
      maxResults: Math.max(1, Math.min(maxResults, 50)),
      labelIds: ["INBOX"]
    });
    const messages = list.data.messages || [];
    const full = await Promise.all(
      messages.map(async (message) => {
        const res = await gmail.users.messages.get({
          userId: "me",
          id: message.id || "",
          format: "metadata",
          metadataHeaders: ["From", "To", "Subject", "Date"]
        });
        const headers = res.data.payload?.headers || [];
        const header = (name: string) => headers.find((item) => item.name?.toLowerCase() === name.toLowerCase())?.value || "";
        return {
          id: res.data.id,
          threadId: res.data.threadId,
          from: header("From"),
          to: header("To"),
          subject: header("Subject") || "(No subject)",
          date: header("Date"),
          snippet: res.data.snippet || ""
        };
      })
    );
    return full;
  } catch (error) {
    throw friendlyGmailError(error);
  }
}

export async function sendGmailMessage(input: { to: string; subject: string; body: string; cc?: string; bcc?: string }) {
  if (!input.to || !input.subject || !input.body) {
    throw new Error("To, subject, and body are required.");
  }
  const gmail = google.gmail({ version: "v1", auth: oauthClient() });
  const raw = [
    `To: ${input.to}`,
    input.cc ? `Cc: ${input.cc}` : "",
    input.bcc ? `Bcc: ${input.bcc}` : "",
    `Subject: ${input.subject}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "",
    input.body
  ].filter((line) => line !== "").join("\r\n");
  try {
    const res = await gmail.users.messages.send({
      userId: "me",
      requestBody: {
        raw: Buffer.from(raw, "utf8").toString("base64url")
      }
    });
    logSync("gmail.send", "success", `Sent email to ${input.to}`);
    return { ok: true, id: res.data.id, threadId: res.data.threadId };
  } catch (error) {
    throw friendlyGmailError(error);
  }
}

function saveSheetSettings(spreadsheetInput: string, sheetName: string) {
  setSetting("spreadsheetId", parseSpreadsheetId(spreadsheetInput));
  setSetting("sheetName", sheetName || "Sheet1");
}

function rowToLead(row: string[], headers: string[]) {
  const byHeader = new Map(headers.map((header, index) => [normalizeHeader(header), row[index] || ""]));
  const value = (header: string, fallbackIndex: number) => byHeader.get(normalizeHeader(header)) ?? row[fallbackIndex] ?? "";
  return {
    name: value("Name", 0),
    priorityRank: value("Priority Rank", 1),
    priorityScore: Number(value("Priority Score", 2) || 0),
    priorityLevel: value("Priority Level", 3),
    contactCategory: value("Contact Category", 4),
    webAddress: value("WebAdress", 5),
    phone: value("Phone", 6),
    email: value("Email", 7),
    messageType: value("Message Type", 8),
    msg: value("Msg", 9),
    platform: value("Platform", 10),
    dateMsgSent: normalizeSheetDate(value("Date Msg Sent", 11)),
    dateToFollowup: normalizeSheetDate(value("Date To FollowUp", 12)),
    answer: value("Answer", 13),
    priorityAction: value("Priority Action", 14)
  };
}

function normalizeHeader(value: string) {
  return String(value || "").trim().toLowerCase().replace(/\s+/g, " ");
}

function normalizeSheetDate(value: string) {
  const raw = String(value || "").trim();
  if (!raw || raw === "1/2/1900") return "";
  return raw;
}

function quoteSheetName(sheetName: string) {
  return `'${String(sheetName || "Sheet1").replace(/'/g, "''")}'`;
}

async function getColumnHyperlinks(
  sheets: ReturnType<typeof google.sheets>,
  spreadsheetId: string,
  sheetName: string,
  headers: string[],
  rowCount: number,
  headerName: string,
  fallbackIndex: number
) {
  if (!rowCount) return [];
  const columnIndex = findHeaderIndex(headers, headerName, fallbackIndex);
  const column = columnLetter(columnIndex);
  try {
    const res = await sheets.spreadsheets.get({
      spreadsheetId,
      ranges: [`${quoteSheetName(sheetName)}!${column}2:${column}${rowCount + 1}`],
      includeGridData: true,
      fields: "sheets(data(rowData(values(hyperlink,userEnteredValue/formulaValue,userEnteredFormat/textFormat/link,textFormatRuns(format/link)))))"
    });
    const rowData = res.data.sheets?.[0]?.data?.[0]?.rowData || [];
    return rowData.map((row) => extractCellLink(row.values?.[0] as any));
  } catch (error) {
    logSync("sheets.hyperlinks", "warning", error instanceof Error ? error.message : String(error));
    return [];
  }
}

function findHeaderIndex(headers: string[], headerName: string, fallbackIndex: number) {
  const index = headers.findIndex((header) => normalizeHeader(header) === normalizeHeader(headerName));
  return index >= 0 ? index : fallbackIndex;
}

function extractCellLink(cell: any) {
  return (
    cell?.hyperlink ||
    cell?.userEnteredFormat?.textFormat?.link?.uri ||
    (cell?.textFormatRuns || []).find((run: any) => run?.format?.link?.uri)?.format?.link?.uri ||
    extractHyperlinkFormulaUrl(cell?.userEnteredValue?.formulaValue) ||
    ""
  );
}

function extractHyperlinkFormulaUrl(formula?: string) {
  const match = String(formula || "").match(/HYPERLINK\(\s*"([^"]+)"/i);
  return match?.[1] || "";
}

function columnLetter(index: number) {
  let value = index + 1;
  let letters = "";
  while (value > 0) {
    const mod = (value - 1) % 26;
    letters = String.fromCharCode(65 + mod) + letters;
    value = Math.floor((value - mod) / 26);
  }
  return letters;
}

function leadToRow(lead: any) {
  return SHEET_COLUMNS.map((column) => {
    const map: Record<string, string> = {
      Name: lead.name,
      "Priority Rank": lead.priorityRank,
      "Priority Score": String(lead.priorityScore || ""),
      "Priority Level": lead.priorityLevel,
      "Contact Category": lead.contactCategory,
      WebAdress: lead.webAddress || lead.linkedinUrl,
      Phone: lead.phone,
      Email: lead.email,
      "Message Type": lead.messageType,
      Msg: lead.msg,
      Platform: lead.platform,
      "Date Msg Sent": lead.dateMsgSent,
      "Date To FollowUp": lead.dateToFollowup,
      Answer: lead.answer,
      "Priority Action": lead.priorityAction
    };
    return map[column] || "";
  });
}

function friendlyGoogleError(error: unknown, spreadsheetId: string, sheetName: string) {
  const err = error as any;
  const message = err?.message || String(error);
  const code = err?.code || err?.response?.status;
  if (isGoogleReauthError(error)) {
    clearExpiredGoogleToken();
    return googleReconnectError();
  }
  if (code === 403 || /permission/i.test(message)) {
    return new Error(
      `Google Sheet permission denied. The connected Google account does not have access to spreadsheet "${spreadsheetId}", or the file is restricted. Share the Sheet with the connected Google account, then reconnect OAuth and test again. Sheet tab checked: "${sheetName}".`
    );
  }
  if (code === 404 || /not found/i.test(message)) {
    return new Error(
      `Google Sheet not found. Check the Spreadsheet ID/URL and sheet tab name. Spreadsheet: "${spreadsheetId}", tab: "${sheetName}".`
    );
  }
  return new Error(message);
}

function friendlyCalendarError(error: unknown) {
  const err = error as any;
  const message = err?.message || String(error);
  if (isGoogleReauthError(error)) {
    clearExpiredGoogleToken();
    return googleReconnectError();
  }
  if (/insufficient authentication scopes/i.test(message)) {
    return new Error(
      "Google Calendar needs additional OAuth permission. Click Reconnect Google, approve Calendar access, then test Calendar again."
    );
  }
  return new Error(message);
}

function friendlyGmailError(error: unknown) {
  const err = error as any;
  const message = err?.message || String(error);
  if (isGoogleReauthError(error)) {
    clearExpiredGoogleToken();
    return googleReconnectError();
  }
  if (/insufficient authentication scopes/i.test(message)) {
    return new Error(
      "Gmail needs additional OAuth permission. Click Reconnect Google, approve Gmail access, then try again."
    );
  }
  return new Error(message);
}

function isGoogleReauthError(error: unknown) {
  const err = error as any;
  const parts = [
    err?.message,
    err?.response?.data?.error,
    err?.response?.data?.error_description,
    err?.response?.data?.error_subtype,
    typeof error === "string" ? error : ""
  ];
  return parts.filter(Boolean).join(" ").includes("invalid_grant") ||
    parts.filter(Boolean).join(" ").includes("invalid_rapt");
}

function clearExpiredGoogleToken() {
  db.prepare("DELETE FROM google_tokens WHERE id = 1").run();
  logSync("google.reauth", "warning", "Expired Google OAuth token removed");
}

function googleReconnectError() {
  return new Error(
    "Google session expired and the old local token was removed. Please reconnect Google from Settings, approve the requested access, then try again."
  );
}
