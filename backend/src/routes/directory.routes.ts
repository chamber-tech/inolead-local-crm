import { Router } from "express";
import { db } from "../db";
import { createDirectoryService, type DirectoryBattlefieldFilter, type DirectoryMode, type DirectoryQuality, type DirectoryRecordState } from "../services/directory.service";

export const directoryRouter = Router();
const service = createDirectoryService(db);

directoryRouter.get("/directory", (req, res) => res.json(service.list({
  mode: optional(req.query.mode) as DirectoryMode,
  q: optional(req.query.q),
  page: number(req.query.page), pageSize: number(req.query.pageSize),
  quality: optional(req.query.quality) as DirectoryQuality,
  battlefields: optional(req.query.battlefields) as DirectoryBattlefieldFilter,
  recordState: optional(req.query.recordState) as DirectoryRecordState
})));

function optional(value: unknown) { return typeof value === "string" ? value : undefined; }
function number(value: unknown) { const parsed = Number(value); return Number.isFinite(parsed) ? parsed : undefined; }
