import fs from "node:fs";
import { Router } from "express";
import { config } from "../config";
import { pdfBatchSchema, parseBody } from "../schemas";
import { importPdfFolders, previewPdfFolders } from "../pdfBatch";
import { extractPdfText, pdfUpload } from "../services/pdf.service";
import { asyncRoute } from "../utils/asyncRoute";

export const pdfRouter = Router();

function batchDirs(body: unknown) {
  const parsed = parseBody(pdfBatchSchema, body);
  const dirs = parsed.dirs?.length ? parsed.dirs : config.pdfImportDirs;
  if (!dirs.length) throw new Error("No PDF import folders configured. Set PDF_IMPORT_DIRS in .env or pass dirs in the request.");
  return dirs;
}

pdfRouter.post("/pdf/extract-text", pdfUpload.single("pdf"), asyncRoute(async (req, res) => {
  if (!req.file) throw new Error("No PDF file was uploaded.");
  try {
    const text = await extractPdfText(req.file.path);
    res.json({ text, characters: text.length });
  } finally {
    fs.rm(req.file.path, { force: true }, () => undefined);
  }
}));
pdfRouter.post("/pdf-batch/preview", asyncRoute(async (req, res) => res.json(await previewPdfFolders(batchDirs(req.body)))));
pdfRouter.post("/pdf-batch/import", asyncRoute(async (req, res) => res.json(await importPdfFolders(batchDirs(req.body)))));
