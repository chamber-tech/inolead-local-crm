import { Router } from "express";
import {
  getSystemAiHealth,
  getSystemDatabaseHealth,
  getSystemExportLogs,
  getSystemHealthSummary,
  getSystemSyncLogs
} from "../services/systemHealth.service";

export const systemHealthRouter = Router();

systemHealthRouter.get("/system/health-summary", (_req, res) => res.json(getSystemHealthSummary()));
systemHealthRouter.get("/system/integration-health", (_req, res) => res.json(getSystemHealthSummary()));
systemHealthRouter.get("/system/security-checklist", (_req, res) => res.json(getSystemHealthSummary().security));
systemHealthRouter.get("/system/database-health", (_req, res) => res.json(getSystemDatabaseHealth()));
systemHealthRouter.get("/system/migration-status", (_req, res) => res.json(getSystemDatabaseHealth().migrations));
systemHealthRouter.get("/system/export-logs", (_req, res) => res.json(getSystemExportLogs()));
systemHealthRouter.get("/system/ai-health", (_req, res) => res.json(getSystemAiHealth()));
systemHealthRouter.get("/system/sync-logs", (_req, res) => res.json(getSystemSyncLogs()));
