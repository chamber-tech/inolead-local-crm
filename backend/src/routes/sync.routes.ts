import { Router } from "express";
import { listSyncLogs } from "../db/repositories/syncLogs.repo";

export const syncRouter = Router();
syncRouter.get("/sync/logs", (_req, res) => res.json(listSyncLogs()));
