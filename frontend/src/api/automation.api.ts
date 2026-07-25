import { api } from "./client";
import type { AutomationDraftSnapshot, AutomationRunRecord, B3Result, DuplicateCheck, FitResult, OutreachResult, PdfBatch, ResearchResult } from "../types/automation";
import type { Lead } from "../types/lead";

export const automationApi = {
  listLeads: () => api<Lead[]>("/leads"),
  getLead: (id: number) => api<Lead>(`/leads/${id}`),
  checkDuplicate: (file: File) => upload<DuplicateCheck>("/automation/check-pdf-duplicate", file),
  researchPdf: (file: File) => upload<{ pdfText: string; research: ResearchResult; companyMatch: ResearchResult["companyMatch"]; stages: unknown[] }>("/automation/research-from-pdf", file),
  researchLead: (leadId: number) => api<ResearchResult>("/automation/research-from-lead", { method: "POST", body: { leadId } }),
  getRun: (id: number) => api<AutomationRunRecord>(`/automation/runs/${id}`),
  listDrafts: () => api<{ drafts: AutomationRunRecord[] }>("/automation/drafts"),
  createDraft: (snapshot: AutomationDraftSnapshot) => api<AutomationRunRecord>("/automation/drafts", { method: "POST", body: { snapshot, leadId: Number(snapshot.selectedLeadId || 0) || undefined } }),
  updateDraft: (id: number, snapshot: AutomationDraftSnapshot) => api<AutomationRunRecord>(`/automation/drafts/${id}`, { method: "PUT", body: { snapshot, leadId: Number(snapshot.selectedLeadId || 0) || undefined } }),
  discardDraft: (id: number) => api<{ ok: true }>(`/automation/drafts/${id}/discard`, { method: "POST", body: {} }),
  buildB3: (input: unknown) => api<B3Result>("/automation/b3", { method: "POST", body: input }),
  buildOpportunities: (input: unknown) => api<FitResult>("/automation/opportunities", { method: "POST", body: input }),
  buildOutreach: (input: unknown) => api<OutreachResult>("/automation/outreach", { method: "POST", body: input }),
  duplicates: (lead: Lead) => api<{ duplicates: unknown[] }>("/leads/duplicates", { method: "POST", body: lead }),
  createLead: (lead: Lead) => api<{ lead: Lead }>("/leads", { method: "POST", body: lead }),
  updateLead: (id: number, lead: Lead) => api<{ lead: Lead }>(`/leads/${id}`, { method: "PUT", body: lead }),
  createPdfBatch: (files: File[]) => uploadMany<PdfBatch>("/automation/pdf-batch", files),
  getPdfBatch: (id: number) => api<PdfBatch>(`/automation/pdf-batch/${id}`),
  removePdfBatchItem: (id: number, itemId: string) => api<PdfBatch>(`/automation/pdf-batch/${id}/items/${encodeURIComponent(itemId)}`, { method: "DELETE" }),
  startPdfBatch: (id: number) => api<PdfBatch>(`/automation/pdf-batch/${id}/start`, { method: "POST", body: {} }),
  retryPdfBatchItem: (id: number, itemId: string) => api<PdfBatch>(`/automation/pdf-batch/${id}/items/${encodeURIComponent(itemId)}/retry`, { method: "POST", body: {} }),
  skipPdfBatchItem: (id: number, itemId: string) => api<PdfBatch>(`/automation/pdf-batch/${id}/items/${encodeURIComponent(itemId)}/skip`, { method: "POST", body: {} }),
  applyPdfBatchItem: (id: number, itemId: string, input: { confirm: true; resolution: "create_new" | "update_existing"; leadId?: number; lead: Partial<Lead> }) =>
    api<{ batch: PdfBatch; lead: Lead }>(`/automation/pdf-batch/${id}/items/${encodeURIComponent(itemId)}/apply`, { method: "POST", body: input })
};

function upload<T>(path: string, file: File) {
  const form = new FormData();
  form.append("pdf", file);
  return api<T>(path, { method: "POST", body: form, raw: true });
}

function uploadMany<T>(path: string, files: File[]) {
  const form = new FormData();
  files.forEach((file) => form.append("pdfs", file));
  return api<T>(path, { method: "POST", body: form, raw: true });
}
