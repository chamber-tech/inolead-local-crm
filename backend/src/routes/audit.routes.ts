import { Router } from "express";
import { intelligenceAuditRepo } from "../db/repositories/intelligenceAudit.repo";
import { reprocessingJobsRepo } from "../db/repositories/reprocessingJobs.repo";
import { parseBody } from "../schemas";
import { auditDispositionSchema, auditItemsQuerySchema, auditRunSchema, reprocessingJobSchema, reprocessingPreviewSchema, reprocessingRunSchema } from "../schemas/audit.schema";
import { runIntelligenceAudit } from "../services/audit/intelligenceAudit.service";
import { createReprocessingJob, previewReprocessing, runReprocessingJob } from "../services/audit/reprocessing.service";

export const auditRouter = Router();
auditRouter.post("/audit/intelligence/run", (req, res) => {
  const input = parseBody(auditRunSchema, req.body);
  res.status(201).json(runIntelligenceAudit({ scope: input.scope, entityType: input.entity_type, entityIds: input.entity_ids }));
});
auditRouter.get("/audit/intelligence/runs", (_req, res) => res.json(intelligenceAuditRepo.listRuns()));
auditRouter.get("/audit/intelligence/runs/:id", (req, res) => {
  const run = intelligenceAuditRepo.getRun(Number(req.params.id));
  if (!run) return res.status(404).json({ error: "Audit run not found" });
  res.json(run);
});
auditRouter.get("/audit/intelligence/items", (req, res) => {
  const q = auditItemsQuerySchema.parse(req.query);
  res.json(intelligenceAuditRepo.listItems({ runId: q.run_id, entityType: q.entity_type, issueType: q.issue_type, severity: q.severity, status: q.status }));
});
auditRouter.post("/audit/intelligence/items/:id/resolve", (req, res) => { const input = parseBody(auditDispositionSchema, req.body); res.json(intelligenceAuditRepo.setItemStatus(Number(req.params.id), "resolved", input.reason)); });
auditRouter.post("/audit/intelligence/items/:id/ignore", (req, res) => { const input = parseBody(auditDispositionSchema, req.body); res.json(intelligenceAuditRepo.setItemStatus(Number(req.params.id), "ignored", input.reason)); });
auditRouter.post("/audit/intelligence/items/:id/skip", (req, res) => { const input = parseBody(auditDispositionSchema, req.body); res.json(intelligenceAuditRepo.skipItem(Number(req.params.id), input.reason)); });
auditRouter.post("/audit/intelligence/items/:id/reopen", (req, res) => res.json(intelligenceAuditRepo.setItemStatus(Number(req.params.id), "open")));
auditRouter.post("/reprocessing/preview", (req, res) => {
  const input = parseBody(reprocessingPreviewSchema, req.body);
  res.json(previewReprocessing({ mode: input.mode, auditItemIds: input.audit_item_ids }));
});
auditRouter.post("/reprocessing/jobs", (req, res) => {
  const input = parseBody(reprocessingJobSchema, req.body);
  res.status(201).json(createReprocessingJob({ auditRunId: input.audit_run_id, scope: input.scope, mode: input.mode, auditItemIds: input.audit_item_ids }));
});
auditRouter.get("/reprocessing/jobs", (_req, res) => res.json(reprocessingJobsRepo.list()));
auditRouter.get("/reprocessing/jobs/:id", (req, res) => {
  const job = reprocessingJobsRepo.get(Number(req.params.id)); if (!job) return res.status(404).json({ error: "Reprocessing job not found" }); res.json(job);
});
auditRouter.post("/reprocessing/jobs/:id/run", (req, res) => {
  const input = parseBody(reprocessingRunSchema, req.body); res.json(runReprocessingJob(Number(req.params.id), input.confirm));
});
auditRouter.post("/reprocessing/jobs/:id/cancel", (req, res) => res.json(reprocessingJobsRepo.cancel(Number(req.params.id))));
