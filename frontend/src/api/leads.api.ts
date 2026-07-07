import { api } from "./client";
import type { AuditItem, AuditRun, DecisionBrief, Lead, LeadOperationalContext, SourceEvidence } from "../types/lead";

export const leadsApi = {
  list: (view = "") => api<Lead[]>(`/leads${view ? `?view=${encodeURIComponent(view)}` : ""}`),
  operationalContext: () => api<LeadOperationalContext[]>("/leads-operational-context"),
  latestAuditItems: async () => {
    const runs = await api<AuditRun[]>("/audit/intelligence/runs");
    if (!runs.length) return { available: false, run: null, items: [] as AuditItem[] };
    const items = await api<AuditItem[]>(`/audit/intelligence/items?run_id=${runs[0].id}&status=open`);
    return { available: true, run: runs[0], items };
  },
  get: (id: number) => api<Lead>(`/leads/${id}`),
  create: (lead: Lead) => api<{ lead: Lead; duplicates: Lead[] }>("/leads", { method: "POST", body: JSON.stringify(lead) }),
  update: (id: number, lead: Lead) => api<{ lead: Lead; duplicates: Lead[] }>(`/leads/${id}`, { method: "PUT", body: JSON.stringify(lead) }),
  decisionBrief: (id: number) => api<DecisionBrief>(`/leads/${id}/decision-brief`),
  related: (companyId: number) => api<Lead[]>(`/companies/${companyId}/leads`),
  auditItems: async (id: number) => {
    const runs = await api<AuditRun[]>("/audit/intelligence/runs");
    if (!runs.length) return [];
    const runId = runs[0].id;
    const [leadItems, messageItems] = await Promise.all([
      api<AuditItem[]>(`/audit/intelligence/items?run_id=${runId}&entity_type=lead&status=open`),
      api<AuditItem[]>(`/audit/intelligence/items?run_id=${runId}&entity_type=message&status=open`)
    ]);
    return [...leadItems, ...messageItems].filter((item) => item.entity_id === id);
  },
  auditRuns: () => api<AuditRun[]>("/audit/intelligence/runs"),
  evidence: (id: number) => api<SourceEvidence[]>(`/leads/${id}/source-evidence`),
  briefs: (id: number) => api<DecisionBrief[]>(`/briefs?entity_type=lead&entity_id=${id}`),
  markSent: (id: number) => api<Lead>(`/leads/${id}/mark-sent`, { method: "POST", body: {} }),
  markReplied: (id: number, answer = "replied") => api<Lead>(`/leads/${id}/mark-replied`, { method: "POST", body: { answer } }),
  archive: (id: number) => api<Lead>(`/leads/${id}/archive`, { method: "POST", body: {} }),
  restore: (id: number) => api<Lead>(`/leads/${id}/restore`, { method: "POST", body: {} }),
  auditSelected: (ids: number[]) => api("/audit/intelligence/run", { method: "POST", body: { scope: "selected", entity_type: "lead", entity_ids: ids, mode: "audit_only" } })
};
