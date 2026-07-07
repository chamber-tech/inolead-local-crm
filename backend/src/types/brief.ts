export type BriefType =
  | "daily_action"
  | "lead_decision"
  | "company_entry"
  | "meeting_prep"
  | "message_improvement"
  | "relationship_risk"
  | "next_best_action";

export type BriefEntityType = "lead" | "company" | "opportunity" | "meeting" | "daily";
export type BriefPriority = "critical" | "high" | "medium" | "low";
export type BriefSeverity = "none" | "info" | "warning" | "critical";
export type BriefStatus = "active" | "dismissed" | "snoozed" | "expired";

export type DecisionBriefPayload = {
  why_this_matters?: string;
  best_angle?: string;
  say_this?: string;
  avoid_this?: string;
  next_action?: string;
  asset_needed?: string;
  risk?: string;
  confidence?: string;
  [key: string]: unknown;
};

export type DecisionBrief = {
  id: string;
  brief_type: BriefType;
  entity_type: BriefEntityType;
  entity_id: number | null;
  title: string;
  summary: string;
  payload: DecisionBriefPayload;
  priority: BriefPriority;
  severity: BriefSeverity;
  status: BriefStatus;
  expires_at: string | null;
  generated_at: string;
  source_hash: string;
  model: "deterministic" | "gemini" | "vertex";
  prompt_version: string;
};

export type BriefInput = Omit<DecisionBrief, "id" | "status" | "generated_at"> & {
  status?: BriefStatus;
  meeting_id?: number | null;
};
