import { Router } from "express";
import { decisionBriefsRepo } from "../db/repositories/decisionBriefs.repo";
import { briefListSchema, briefRefreshSchema, briefSnoozeSchema } from "../schemas/brief.schema";
import { parseBody } from "../schemas";
import { generateCompanyEntryBrief } from "../services/briefs/companyEntryBrief.service";
import { generateLeadDecisionBrief } from "../services/briefs/leadDecisionBrief.service";
import { generateMeetingPrepBrief } from "../services/briefs/meetingPrepBrief.service";
import { refreshRequestedBrief } from "../services/briefs/briefRefresh.service";

export const briefsRouter = Router();

briefsRouter.get("/briefs", (req, res) => {
  const query = briefListSchema.parse(req.query);
  res.json(decisionBriefsRepo.list({
    briefType: query.brief_type,
    entityType: query.entity_type,
    entityId: query.entity_id,
    status: query.status,
    visibleOnly: !query.status
  }));
});
briefsRouter.get("/briefs/:id", (req, res) => {
  const brief = decisionBriefsRepo.get(req.params.id);
  if (!brief) return res.status(404).json({ error: "Brief not found" });
  res.json(brief);
});
briefsRouter.post("/briefs/refresh", (req, res) => {
  const input = parseBody(briefRefreshSchema, req.body);
  res.json(refreshRequestedBrief({ briefType: input.brief_type, entityType: input.entity_type, entityId: input.entity_id, force: input.force }));
});
briefsRouter.post("/briefs/:id/dismiss", (req, res) => res.json(decisionBriefsRepo.setStatus(req.params.id, "dismissed")));
briefsRouter.post("/briefs/:id/expire", (req, res) => res.json(decisionBriefsRepo.setStatus(req.params.id, "expired")));
briefsRouter.post("/briefs/:id/snooze", (req, res) => {
  const input = parseBody(briefSnoozeSchema, req.body);
  const until = input.until || new Date(Date.now() + input.hours * 60 * 60 * 1000).toISOString();
  res.json(decisionBriefsRepo.setStatus(req.params.id, "snoozed", until));
});

briefsRouter.get("/leads/:id/decision-brief", (req, res) => res.json(generateLeadDecisionBrief(Number(req.params.id))));
briefsRouter.post("/leads/:id/decision-brief/refresh", (req, res) => res.json(generateLeadDecisionBrief(Number(req.params.id), { force: true })));
briefsRouter.get("/companies/:id/entry-brief", (req, res) => res.json(generateCompanyEntryBrief(Number(req.params.id))));
briefsRouter.post("/companies/:id/entry-brief/refresh", (req, res) => res.json(generateCompanyEntryBrief(Number(req.params.id), { force: true })));
briefsRouter.get("/meetings/:id/prep-brief", (req, res) => res.json(generateMeetingPrepBrief(Number(req.params.id))));
briefsRouter.post("/meetings/:id/prep-brief/refresh", (req, res) => res.json(generateMeetingPrepBrief(Number(req.params.id), { force: true })));
