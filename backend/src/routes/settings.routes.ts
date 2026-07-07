import { Router } from "express";
import { config } from "../config";
import { getSetting, setSetting } from "../db/repositories/settings.repo";
import { parseBody, sheetSettingsSchema } from "../schemas";

export const settingsRouter = Router();
settingsRouter.get("/settings", (_req, res) => res.json({
  spreadsheetId: getSetting("spreadsheetId"),
  sheetName: getSetting("sheetName", "Sheet1"),
  syncMode: getSetting("syncMode", "manual"),
  googleOAuthConfigured: Boolean(config.google.clientId && config.google.clientSecret),
  googleRedirectUri: config.google.redirectUri
}));
settingsRouter.put("/settings", (req, res) => {
  const input = parseBody(sheetSettingsSchema, req.body);
  for (const key of ["spreadsheetId", "sheetName", "syncMode"] as const) {
    if (input[key] !== undefined) setSetting(key, String(input[key]));
  }
  res.json({ ok: true });
});
