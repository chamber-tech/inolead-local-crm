import { api } from "./client";
import type { AuditItem, AuditRun, DecisionBrief, SourceEvidence } from "../types/lead";
import type { B3Draft, Company, CompanyIntelligence, CompanyTimelineEvent } from "../types/company";

export const companiesApi = {
  list: () => api<Company[]>("/companies"),
  get: (id: number) => api<CompanyIntelligence>(`/companies/${id}`),
  entryBrief: (id: number) => api<DecisionBrief>(`/companies/${id}/entry-brief`),
  auditItems: async (id: number) => {
    const runs = await api<AuditRun[]>("/audit/intelligence/runs");
    if (!runs.length) return [];
    const items = await api<AuditItem[]>(`/audit/intelligence/items?run_id=${runs[0].id}&entity_type=company&status=open`);
    return items.filter((item) => item.entity_id === id);
  },
  auditRuns: () => api<AuditRun[]>("/audit/intelligence/runs"),
  evidence: (id: number) => api<SourceEvidence[]>(`/companies/${id}/source-evidence`),
  timeline: (id: number) => api<CompanyTimelineEvent[]>(`/companies/${id}/timeline`),
  generateB3: (id: number) => api(`/companies/${id}/generate-b3`, { method: "POST", body: {} }),
  generateB3Draft: (id: number, force = false) => api<{ ok: true; status: "draft"; existing: boolean; draft: B3Draft }>(`/companies/${id}/generate-b3`, { method: "POST", body: { preview: true, force } }),
  applyB3: (id: number, draft: B3Draft, replaceExisting = false) => api(`/companies/${id}/apply-b3`, { method: "POST", body: { ...draft, replaceExisting } }),
  generateInofit: (id: number) => api(`/companies/${id}/generate-inofit`, { method: "POST", body: {} })
};
