export const auditIssueTypes = ["OK", "Needs Refresh", "Missing Data", "Needs Company Match", "Needs B3",
  "Needs Company InoFit", "Needs Lead Entry InoFit", "Needs Opportunity InoFit", "Weak Message",
  "Missing Message", "Stale Brief", "Conflicting Legacy B3", "Needs Human Review", "Skipped", "Failed"] as const;
export type AuditIssueType = typeof auditIssueTypes[number];
export type AuditSeverity = "critical" | "high" | "medium" | "low" | "info";
export type AuditFinding = {
  entityType: string; entityId: number | null; entityName: string; issueType: AuditIssueType;
  severity: AuditSeverity; reason: string; recommendedAction: string; safeAutoFixAvailable?: boolean;
  requiresAi?: boolean; requiresUserConfirmation?: boolean; source?: string; metadata?: Record<string, unknown>;
};
export const reprocessingModes = ["audit_only", "safe_auto_fix", "review_required", "ai_refresh_selected", "full_refresh_selected"] as const;
export type ReprocessingMode = typeof reprocessingModes[number];
