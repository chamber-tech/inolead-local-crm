export type AuditSeverity = "critical" | "high" | "medium" | "low" | "info";
export type AuditItemStatus = "open" | "resolved" | "ignored";
export type AuditRunStatus = "running" | "completed" | "completed_with_errors" | "failed";
export type ReprocessingMode =
  | "audit_only"
  | "safe_auto_fix"
  | "review_required"
  | "ai_refresh_selected"
  | "full_refresh_selected";
export type ReprocessingJobStatus =
  | "pending"
  | "running"
  | "completed"
  | "completed_with_errors"
  | "cancelled"
  | "failed";

export const AUDIT_ISSUE_TYPE_LABELS: Record<string, string> = {
  OK: "OK",
  "Needs Refresh": "Needs Refresh",
  "Missing Data": "Missing Data",
  "Needs Company Match": "Company Match Needed",
  "Needs B3": "Missing B3 Profile",
  "Needs Company InoFit": "Company InoFit Missing",
  "Needs Lead Entry InoFit": "Lead InoFit Missing",
  "Needs Opportunity InoFit": "Opportunity InoFit Missing",
  "Weak Message": "Weak Message",
  "Missing Message": "Missing Message",
  "Stale Brief": "Stale Brief",
  "Conflicting Legacy B3": "Conflicting Legacy B3",
  "Needs Human Review": "Needs Human Review",
  Skipped: "Skipped",
  Failed: "Processing Failed",
};

export const REPROCESSING_MODE_LABELS: Record<ReprocessingMode, string> = {
  audit_only: "Audit Only",
  safe_auto_fix: "Safe Auto-Fix",
  review_required: "Mark for Review",
  ai_refresh_selected: "AI Refresh Selected",
  full_refresh_selected: "Full Refresh Selected",
};

export const REPROCESSING_MODE_DESCRIPTIONS: Record<ReprocessingMode, string> = {
  audit_only: "Read-only audit. Does not change any intelligence content.",
  safe_auto_fix:
    "Applies deterministic fixes only. No AI. No text overwrite. Requires confirmation.",
  review_required:
    "Marks selected findings for human review queue. Does not change content.",
  ai_refresh_selected:
    "Creates a guarded review job only for selected AI-eligible findings. AI generation stays in the existing interactive workflow.",
  full_refresh_selected:
    "Records selected eligible findings for a guarded full-review workflow. Audit does not regenerate or overwrite content.",
};

export const MAX_AUDIT_SELECTION = 500;

export type AuditActionability = {
  issueTitle: string;
  explanation: string;
  impact: string;
  recommendedAction: string;
  fixability: "deterministic_safe_fix" | "interactive_ai_workflow" | "human_review";
  suggestedMode: ReprocessingMode;
  route: { page: string; label: string; available: boolean };
  riskLevel: "safe" | "moderate" | "high";
};

export type AuditItem = {
  id: number;
  run_id: number;
  entity_type: string;
  entity_id: number | null;
  entity_name: string;
  issue_type: string;
  severity: AuditSeverity;
  reason: string;
  recommended_action: string;
  safe_auto_fix_available: boolean;
  requires_ai: boolean;
  requires_user_confirmation: boolean;
  source: string;
  metadata: Record<string, unknown>;
  triage_disposition: "open" | "resolved" | "ignored" | "skipped";
  triage_reason: string;
  last_detected_at: string;
  actionability: AuditActionability;
  status: AuditItemStatus;
  created_at: string;
  updated_at: string;
};

export type AuditRunSummary = {
  total?: number;
  critical?: number;
  high?: number;
  medium?: number;
  low?: number;
  info?: number;
  ok?: number;
  needsReview?: number;
  [key: string]: unknown;
};

export type AuditRun = {
  id: number;
  run_type: string;
  scope: string;
  status: AuditRunStatus;
  started_at: string;
  completed_at: string | null;
  summary: AuditRunSummary;
  warnings: string[];
  errors: string[];
  items?: AuditItem[];
};

export type ReprocessingJobItem = {
  id: number;
  job_id: number;
  audit_item_id: number | null;
  entity_type: string;
  entity_id: number | null;
  action_type: string;
  status: string;
  result_summary: string | null;
  warnings: string[];
  errors: string[];
  created_at: string;
  updated_at: string;
};

export type ReprocessingJob = {
  id: number;
  audit_run_id: number | null;
  scope: string;
  mode: ReprocessingMode;
  status: ReprocessingJobStatus;
  selection: number[];
  started_at: string | null;
  completed_at: string | null;
  summary: Record<string, unknown>;
  warnings: string[];
  errors: string[];
  created_at: string;
  updated_at: string;
  items?: ReprocessingJobItem[];
};

export type ReprocessingPreviewItem = {
  auditItemId: number;
  entityType: string;
  entityId: number | null;
  entityName: string;
  issueType: string;
  availability: string;
  preview: string;
  safeToApply: boolean;
  eligible: boolean;
  ineligibleReason: string;
  workflow: { page: string; entityId: number | null; label: string; available: boolean };
};

export type ReprocessingPreview = {
  mode: ReprocessingMode;
  summary: string;
  selectedCount: number;
  eligibleCount: number;
  ineligibleCount: number;
  eligibleItemIds: number[];
  requiresAi: boolean;
  requiresConfirmation: boolean;
  riskLevel: "safe" | "moderate" | "high";
  expectedChanges: string[];
  notHappen: string[];
  items: ReprocessingPreviewItem[];
};

export type AuditQueueKey =
  | "start_here"
  | "latest"
  | "critical"
  | "high"
  | "review_required"
  | "safe_auto_fix"
  | "ai_refresh"
  | "full_refresh"
  | "stale_briefs"
  | "weak_messages"
  | "missing_profiles"
  | "company_match"
  | "content_quality"
  | "jobs"
  | "resolved";
