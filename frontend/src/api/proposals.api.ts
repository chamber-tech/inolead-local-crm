import { api } from "./client";
import type { BrandAsset, ProposalWorkspace, SalesArtifactDetail } from "../types/proposal";

export const proposalsApi = {
  workspace: () => api<ProposalWorkspace>("/sales-artifacts"),
  detail: (kind: string, id: number) => api<SalesArtifactDetail>(`/sales-artifacts/${kind}/${id}`),
  create: (body: Record<string, unknown>) => api<SalesArtifactDetail>("/sales-artifacts", { method: "POST", body }),
  update: (id: number, body: Record<string, unknown>) => api<SalesArtifactDetail>(`/sales-artifacts/${id}`, { method: "PUT", body }),
  generateOutline: (id: number, body: Record<string, unknown> = {}) => api<SalesArtifactDetail>(`/sales-artifacts/${id}/generate-outline`, { method: "POST", body: { confirm: true, ...body } }),
  generateDraft: (id: number, body: Record<string, unknown> = {}) => api<SalesArtifactDetail>(`/sales-artifacts/${id}/generate-draft`, { method: "POST", body: { confirm: true, ...body } }),
  regenerateSection: (id: number, body: Record<string, unknown>) => api<SalesArtifactDetail>(`/sales-artifacts/${id}/regenerate-section`, { method: "POST", body: { confirm: true, ...body } }),
  review: (id: number, body: Record<string, unknown> = {}) => api<SalesArtifactDetail>(`/sales-artifacts/${id}/review`, { method: "POST", body: { confirm: true, ...body } }),
  qualityCheck: (id: number) => api<SalesArtifactDetail>(`/sales-artifacts/${id}/quality-check`, { method: "POST", body: { confirm: true } }),
  exportMarkdown: (id: number, body: Record<string, unknown> = {}) => api<{ detail: SalesArtifactDetail; markdown: string; filename: string }>(`/sales-artifacts/${id}/export-markdown`, { method: "POST", body: { confirm: true, ...body } }),
  createGoogleDoc: (id: number) => api(`/sales-artifacts/${id}/create-google-doc`, { method: "POST", body: { confirm: true } }),
  createGoogleSlides: (id: number) => api(`/sales-artifacts/${id}/create-google-slides`, { method: "POST", body: { confirm: true } }),
  exportPdf: (id: number) => api(`/sales-artifacts/${id}/export-pdf`, { method: "POST", body: { confirm: true } }),
  attachExternalLink: (id: number, body: Record<string, unknown>) => api<SalesArtifactDetail>(`/sales-artifacts/${id}/attach-external-link`, { method: "POST", body: { confirm: true, ...body } }),
  markSent: (id: number, body: Record<string, unknown>) => api<SalesArtifactDetail>(`/sales-artifacts/${id}/mark-sent`, { method: "POST", body: { confirm: true, ...body } }),
  archive: (id: number, body: Record<string, unknown> = {}) => api<SalesArtifactDetail>(`/sales-artifacts/${id}/archive`, { method: "POST", body: { confirm: true, ...body } }),
  createBrand: (body: Record<string, unknown>) => api<BrandAsset>("/brand-assets", { method: "POST", body }),
  updateBrand: (id: number, body: Record<string, unknown>) => api<BrandAsset>(`/brand-assets/${id}`, { method: "PUT", body })
};
