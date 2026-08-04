import { Router } from "express";
import { parseBody } from "../schemas";
import {
  archiveArtifactSchema,
  artifactCreateSchema,
  artifactUpdateSchema,
  brandAssetSchema,
  exportArtifactSchema,
  externalLinkSchema,
  generateDraftSchema,
  generateOutlineSchema,
  markArtifactSentSchema,
  regenerateSectionSchema,
  reviewArtifactSchema,
  rollbackArtifactVersionSchema
} from "../schemas/salesArtifact.schemas";
import {
  archiveArtifact,
  attachExternalLink,
  createArtifact,
  createBrandAsset,
  createGoogleDoc,
  createGoogleSlides,
  exportMarkdown,
  exportPdf,
  generateDraft,
  generateOutline,
  getProposalStudioDetail,
  listProposalStudio,
  markArtifactSent,
  regenerateSection,
  reviewArtifact,
  runArtifactQuality,
  updateArtifact,
  updateBrandAsset,
  rollbackArtifactVersion
} from "../services/salesArtifacts.service";
import { asyncRoute } from "../utils/asyncRoute";

export const salesArtifactsRouter = Router();

salesArtifactsRouter.get("/sales-artifacts", (_req, res) => {
  res.json(listProposalStudio());
});

salesArtifactsRouter.get("/proposal-studio", (_req, res) => {
  res.json(listProposalStudio());
});

salesArtifactsRouter.get("/sales-artifacts/:id", (req, res) => {
  res.json(getProposalStudioDetail("artifact", Number(req.params.id)));
});

salesArtifactsRouter.get("/sales-artifacts/:kind/:id", (req, res) => {
  res.json(getProposalStudioDetail(req.params.kind, Number(req.params.id)));
});

salesArtifactsRouter.post("/sales-artifacts", (req, res) => {
  res.status(201).json(createArtifact(parseBody(artifactCreateSchema, req.body)));
});

salesArtifactsRouter.put("/sales-artifacts/:id", (req, res) => {
  res.json(updateArtifact(Number(req.params.id), parseBody(artifactUpdateSchema, req.body)));
});

salesArtifactsRouter.post("/sales-artifacts/:id/generate-outline", (req, res) => {
  res.json(generateOutline(Number(req.params.id), parseBody(generateOutlineSchema, req.body)));
});

salesArtifactsRouter.post("/sales-artifacts/:id/generate-draft", asyncRoute(async (req, res) => {
  res.json(await generateDraft(Number(req.params.id), parseBody(generateDraftSchema, req.body)));
}));

salesArtifactsRouter.post("/sales-artifacts/:id/regenerate-section", (req, res) => {
  res.json(regenerateSection(Number(req.params.id), parseBody(regenerateSectionSchema, req.body)));
});

salesArtifactsRouter.post("/sales-artifacts/:id/review", (req, res) => {
  res.json(reviewArtifact(Number(req.params.id), parseBody(reviewArtifactSchema, req.body)));
});

salesArtifactsRouter.post("/sales-artifacts/:id/quality-check", (req, res) => {
  parseBody(exportArtifactSchema, req.body);
  res.json(runArtifactQuality(Number(req.params.id)));
});

salesArtifactsRouter.post("/sales-artifacts/:id/export-markdown", (req, res) => {
  res.json(exportMarkdown(Number(req.params.id), parseBody(exportArtifactSchema, req.body)));
});

salesArtifactsRouter.post("/sales-artifacts/:id/export-pdf", (req, res) => {
  parseBody(exportArtifactSchema, req.body);
  res.json(exportPdf());
});

salesArtifactsRouter.post("/sales-artifacts/:id/create-google-doc", (req, res) => {
  parseBody(exportArtifactSchema, req.body);
  res.json(createGoogleDoc());
});

salesArtifactsRouter.post("/sales-artifacts/:id/create-google-slides", (req, res) => {
  parseBody(exportArtifactSchema, req.body);
  res.json(createGoogleSlides());
});

salesArtifactsRouter.post("/sales-artifacts/:id/attach-external-link", (req, res) => {
  res.json(attachExternalLink(Number(req.params.id), parseBody(externalLinkSchema, req.body)));
});

salesArtifactsRouter.post("/sales-artifacts/:id/mark-sent", (req, res) => {
  res.json(markArtifactSent(Number(req.params.id), parseBody(markArtifactSentSchema, req.body)));
});

salesArtifactsRouter.post("/sales-artifacts/:id/archive", (req, res) => {
  const input = parseBody(archiveArtifactSchema, req.body);
  res.json(archiveArtifact(Number(req.params.id), input.note));
});

salesArtifactsRouter.post("/sales-artifacts/:id/rollback", (req, res) => {
  const input = parseBody(rollbackArtifactVersionSchema, req.body);
  res.json(rollbackArtifactVersion(Number(req.params.id), input.versionId, input));
});

salesArtifactsRouter.post("/brand-assets", (req, res) => {
  res.status(201).json(createBrandAsset(parseBody(brandAssetSchema, req.body)));
});

salesArtifactsRouter.put("/brand-assets/:id", (req, res) => {
  res.json(updateBrandAsset(Number(req.params.id), parseBody(brandAssetSchema.partial(), req.body)));
});
