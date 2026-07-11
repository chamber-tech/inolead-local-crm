import { api } from "./client";
import type { AutomationDraftSnapshot, AutomationRunRecord, B3Result, DuplicateCheck, FitResult, OutreachResult, ResearchResult } from "../types/automation";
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
  updateLead: (id: number, lead: Lead) => api<{ lead: Lead }>(`/leads/${id}`, { method: "PUT", body: lead })
};

function upload<T>(path: string, file: File) {
  const form = new FormData();
  form.append("pdf", file);
  return api<T>(path, { method: "POST", body: form, raw: true });
}
