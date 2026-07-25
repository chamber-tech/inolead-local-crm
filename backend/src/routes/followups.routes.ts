import { Router } from "express";
import { leadIdSchema, parseBody } from "../schemas";
import { generateFollowup, improveMessage } from "../services/ai/aiClient";
import { getFollowups, getLead, saveGeneratedFollowup } from "../services/leads.service";
import { markFollowupSent } from "../services/lifecycle.service";
import { getSetting } from "../db/repositories/settings.repo";
import { pushSheets } from "../services/google/googleSheets.service";
import { asyncRoute } from "../utils/asyncRoute";

export const followupsRouter = Router();

followupsRouter.get("/followups", (_req, res) => res.json(getFollowups()));
followupsRouter.post("/followups/:id/mark-sent", asyncRoute(async (req, res) => {
  const lead = markFollowupSent(Number(req.params.id));
  if (getSetting("syncMode") === "auto") await pushSheets();
  res.json(lead);
}));
followupsRouter.post("/ai/generate-followup", asyncRoute(async (req, res) => {
  const input = parseBody(leadIdSchema, req.body);
  const lead = input.leadId ? getLead(Number(input.leadId)) : input.lead;
  if (!lead) throw new Error("Lead not found.");
  const messages = await generateFollowup(lead);
  if (input.leadId) saveGeneratedFollowup(Number(input.leadId), messages);
  res.json(messages);
}));
followupsRouter.post("/ai/improve-message", asyncRoute(async (req, res) => {
  const lead = req.body.leadId ? getLead(Number(req.body.leadId)) : req.body.lead;
  res.json(await improveMessage({ ...((lead as any) || {}), requestedChannel: String(req.body.channel || (lead as any)?.platform || "linkedin") },
    String(req.body.message || ""), String(req.body.instruction || "").slice(0, 1000)));
}));
