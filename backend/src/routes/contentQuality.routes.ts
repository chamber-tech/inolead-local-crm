import { Router } from "express";
import { parseBody } from "../schemas";
import { contentQualityAiReviewSchema, contentQualityCheckSchema, entityTypes } from "../schemas/contentQuality.schemas";
import { checkContentQuality, getContentQuality, listContentQuality, reviewContentQualityWithAi } from "../services/contentQuality.service";
import { asyncRoute } from "../utils/asyncRoute";
import { contentQualityChecksRepo } from "../db/repositories/contentQualityChecks.repo";
import { db } from "../db";

export const contentQualityRouter = Router();

contentQualityRouter.get("/content-quality/issues", (_req, res) => {
  res.json(contentQualityChecksRepo.listIssues().map((item: any) => {
    if (item.entityType !== "communication_event") return item;
    const event = db.prepare("SELECT lead_id AS leadId FROM communication_events WHERE id=?").get(item.entityId) as { leadId?: number } | undefined;
    return { ...item, metadata: { ...(item.metadata || {}), leadId: event?.leadId || null } };
  }));
});

contentQualityRouter.post("/content-quality/check", (req, res) => {
  res.status(201).json(checkContentQuality(parseBody(contentQualityCheckSchema, req.body)));
});

contentQualityRouter.post("/content-quality/ai-review", asyncRoute(async (req, res) => {
  res.status(201).json(await reviewContentQualityWithAi(parseBody(contentQualityAiReviewSchema, req.body)));
}));

contentQualityRouter.get("/content-quality/entity/:entityType/:entityId", (req, res) => {
  const entityType = String(req.params.entityType);
  if (!(entityTypes as readonly string[]).includes(entityType)) throw new Error("Unsupported quality entity type.");
  res.json(listContentQuality(entityType, Number(req.params.entityId)));
});

contentQualityRouter.get("/content-quality/:id", (req, res) => res.json(getContentQuality(Number(req.params.id))));
