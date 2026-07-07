import { spawn } from "node:child_process";
import { Router } from "express";
import { config } from "../config";
import { db } from "../db";
import { logSync } from "../db/repositories/syncLogs.repo";
import { gmailSendSchema, parseBody, sheetSettingsSchema } from "../schemas";
import { authUrl, disconnectGoogle, exchangeCode, getConnectedGoogleAccount } from "../services/google/googleAuth.service";
import { listCalendarEvents, testCalendar } from "../services/google/googleCalendar.service";
import { listGmailMessages, sendGmailMessage } from "../services/google/googleGmail.service";
import { pullSheets, pushSheets, testSheets } from "../services/google/googleSheets.service";
import { asyncRoute } from "../utils/asyncRoute";

export const googleRouter = Router();

googleRouter.get("/google/status", asyncRoute(async (_req, res) => {
  const hasStoredToken = Boolean(db.prepare("SELECT refresh_token FROM google_tokens WHERE id = 1").get());
  const account = hasStoredToken ? await getConnectedGoogleAccount() : { email: "", verifiedEmail: false };
  res.json({
    oauthConfigured: Boolean(config.google.clientId && config.google.clientSecret),
    redirectUri: config.google.redirectUri,
    hasStoredToken,
    connectedEmail: account.email,
    verifiedEmail: account.verifiedEmail
  });
}));
googleRouter.post("/google-cloud/reauth", (_req, res) => {
  const args = ["auth", "application-default", "login"];
  if (config.genai.project) args.push(`--project=${config.genai.project}`);
  const child = spawn("gcloud", args, { detached: true, stdio: "ignore" });
  child.unref();
  logSync("google-cloud.reauth", "started", `ADC login opened${config.genai.project ? ` for ${config.genai.project}` : ""}`);
  res.json({ ok: true, message: "Google Cloud re-authentication opened in the browser." });
});
googleRouter.get("/google/auth-url", (_req, res) => res.json({ url: authUrl() }));
googleRouter.post("/google/disconnect", (_req, res) => { disconnectGoogle(); res.json({ ok: true }); });
googleRouter.get("/google/oauth-callback", asyncRoute(async (req, res) => {
  await exchangeCode(String(req.query.code || ""));
  res.send("<html><body><h2>Google connected. You can return to InoLead.</h2></body></html>");
}));
googleRouter.post("/google/sheets/test", asyncRoute(async (req, res) => {
  const input = parseBody(sheetSettingsSchema, req.body);
  res.json(await testSheets(input.spreadsheetId || "", input.sheetName || "Leads"));
}));
googleRouter.post("/google/sheets/pull", asyncRoute(async (req, res) => {
  const input = parseBody(sheetSettingsSchema, req.body);
  res.json(await pullSheets(input.spreadsheetId, input.sheetName));
}));
googleRouter.post("/google/sheets/push", asyncRoute(async (_req, res) => res.json(await pushSheets())));
googleRouter.post("/google/calendar/test", asyncRoute(async (_req, res) => res.json(await testCalendar())));
googleRouter.get("/google/calendar/events", asyncRoute(async (req, res) => res.json(await listCalendarEvents(Number(req.query.days || 30)))));
googleRouter.get("/google/gmail/messages", asyncRoute(async (req, res) => res.json(await listGmailMessages(Number(req.query.maxResults || 20)))));
googleRouter.post("/google/gmail/send", asyncRoute(async (req, res) => res.json(await sendGmailMessage(parseBody(gmailSendSchema, req.body)))));
