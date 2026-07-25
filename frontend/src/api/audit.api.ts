import { api } from "./client";
import type { AuditRun, AuditItem, ReprocessingJob, ReprocessingMode, ReprocessingPreview } from "../types/audit";

export const auditApi = {
  runAudit: (params: {
    scope?: "all" | "selected";
    entity_type?: string;
    entity_ids?: number[];
  }) =>
    api<AuditRun>("/audit/intelligence/run", {
      method: "POST",
      body: { mode: "audit_only", scope: params.scope ?? "all", ...params },
    }),

  listRuns: () => api<AuditRun[]>("/audit/intelligence/runs"),

  getRun: (id: number) => api<AuditRun>(`/audit/intelligence/runs/${id}`),

  listItems: (params: {
    run_id?: number;
    entity_type?: string;
    issue_type?: string;
    severity?: string;
    status?: string;
  }) => {
    const q = new URLSearchParams();
    if (params.run_id != null) q.set("run_id", String(params.run_id));
    if (params.entity_type) q.set("entity_type", params.entity_type);
    if (params.issue_type) q.set("issue_type", params.issue_type);
    if (params.severity) q.set("severity", params.severity);
    if (params.status) q.set("status", params.status);
    const qs = q.toString();
    return api<AuditItem[]>(`/audit/intelligence/items${qs ? `?${qs}` : ""}`);
  },

  resolveItem: (id: number, reason = "") =>
    api<AuditItem>(`/audit/intelligence/items/${id}/resolve`, { method: "POST", body: { reason } }),

  ignoreItem: (id: number, reason = "") =>
    api<AuditItem>(`/audit/intelligence/items/${id}/ignore`, { method: "POST", body: { reason } }),

  skipItem: (id: number, reason = "") =>
    api<AuditItem>(`/audit/intelligence/items/${id}/skip`, { method: "POST", body: { reason } }),

  reopenItem: (id: number) =>
    api<AuditItem>(`/audit/intelligence/items/${id}/reopen`, { method: "POST" }),

  previewJob: (params: { mode: ReprocessingMode; audit_item_ids: number[] }) =>
    api<ReprocessingPreview>("/reprocessing/preview", { method: "POST", body: params }),

  createJob: (params: {
    audit_run_id?: number;
    scope?: "selected" | "all";
    mode: ReprocessingMode;
    audit_item_ids: number[];
  }) => api<ReprocessingJob>("/reprocessing/jobs", { method: "POST", body: params }),

  listJobs: () => api<ReprocessingJob[]>("/reprocessing/jobs"),

  getJob: (id: number) => api<ReprocessingJob>(`/reprocessing/jobs/${id}`),

  runJob: (id: number, confirm: boolean) =>
    api<ReprocessingJob>(`/reprocessing/jobs/${id}/run`, {
      method: "POST",
      body: { confirm },
    }),

  cancelJob: (id: number) =>
    api<ReprocessingJob>(`/reprocessing/jobs/${id}/cancel`, { method: "POST" }),
};
