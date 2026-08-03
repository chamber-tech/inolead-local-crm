export type DashboardBriefPayload = {
  why_this_matters?: string;
  why_this_lead_matters?: string;
  best_angle?: string;
  say_this?: string;
  avoid_this?: string;
  next_action?: string;
  recommended_action?: string;
  recommended_entry_strategy?: string;
  next_company_action?: string;
  asset_needed?: string;
  risk?: string;
  confidence?: string;
  lead_name?: string;
  company_name?: string;
  meeting_goal?: string;
  context?: string;
  current_message_weakness?: string;
  missing_context?: string;
  suggested_improvement?: string;
  recommended_angle?: string;
  desired_outcome?: string;
  key_questions?: string[];
  deadline?: string | null;
  [key: string]: unknown;
};

export type ImportanceLevel = "critical" | "high" | "medium" | "low" | "hidden";

export const importanceClass: Record<ImportanceLevel, string> = {
  critical: "is-critical-hero",
  high: "is-high-widget",
  medium: "is-medium-card",
  low: "is-low-chip",
  hidden: "is-hidden-detail"
};

export type DashboardBrief = {
  id: string;
  brief_type: string;
  entity_type: "lead" | "company" | "opportunity" | "meeting" | "daily";
  entity_id: number | null;
  title: string;
  summary: string;
  payload: DashboardBriefPayload;
  priority: "critical" | "high" | "medium" | "low";
  severity: "none" | "info" | "warning" | "critical";
  status: "active" | "dismissed" | "snoozed" | "expired";
  expires_at: string | null;
  generated_at: string;
  source_hash: string;
  model: "deterministic" | "gemini" | "vertex";
  prompt_version: string;
};

export type CriticalAction = {
  type?: string;
  lead_id?: number;
  leadId?: number;
  company_id?: number;
  companyId?: number;
  meeting_id?: number;
  title?: string;
  name?: string;
  company?: string;
  priorityLevel?: string;
  priorityScore?: number;
  priority?: string;
  next_action?: string;
  dueDate?: string;
  lastMessageSent?: string;
  lastAnswer?: string;
  followupId?: number;
  reason?: string;
};

export type ImportantEvent = {
  id: number;
  leadId?: number;
  title?: string;
  startsAt?: string;
  name?: string;
  prep_brief_id?: string | null;
};

export type QuietState = { show: boolean; title: string; next_focus: string };

export type DashboardQueueItem = {
  key: string;
  title: string;
  entity: string;
  reason: string;
  severity: "critical" | "high" | "medium" | "low" | "info";
  status: string;
  queueKey?: string;
  queueLabel?: string;
  action: { label: string; page: string; entityType?: string; entityId?: number };
};

export type DashboardActionQueue = {
  key: string;
  label: string;
  meaning: string;
  whyItMatters: string;
  count: number;
  action: { label: string; page: string };
  items: DashboardQueueItem[];
};

export type DashboardOperations = {
  generatedAt: string;
  mode: "deterministic_live";
  widgets: Array<{ key: string; label: string; count: number; meaning: string; whyItMatters: string; action: { label: string; page: string } }>;
  queues: DashboardActionQueue[];
  nextBestActions: DashboardQueueItem[];
  recentActivity: DashboardRecentActivity[];
  businessPulse: {
    revenueOpportunity: number;
    currency: string;
    activeOpportunities: number;
    automationImpact: number;
    criticalRisks: number;
    healthScore: number;
    basis: string;
  };
  decisionContext: {
    situation: string;
    entity: string;
    company: string;
    decision: string;
    reasons: string[];
    risk: string;
    confidence: number;
    evidence: Array<{ type: string; label: string }>;
    nextAction: string;
    action: DashboardQueueItem["action"];
  } | null;
  opportunityMap: Array<{
    id: number;
    companyId: number | null;
    leadId: number | null;
    company: string;
    lead: string;
    title: string;
    stage: string;
    estimatedValue: number | null;
    currency: string;
    potential: number;
    riskScore: number;
    riskLabel: string;
    confidence: number;
    evidenceCount: number;
    recommendation: string;
    positionOffset: number;
  }>;
  momentum: Array<{
    key: string;
    label: string;
    count: number;
    page: string;
    state: "moving" | "bottleneck" | "waiting";
    intervention: string;
  }>;
  workforce: Array<{
    key: string;
    label: string;
    working: number;
    completed: number;
    waiting: number;
    page: string;
    status: "review" | "working" | "ready";
  }>;
  trust: {
    confidence: number;
    evidence: string[];
    reasoningQuality: string;
    riskCount: number;
    reviewedContent: number;
    blockedContent: number;
  };
  auditSummary: { open: number; highRisk: number; action: { label: string; page: string } };
};

export type DashboardRecentActivity = {
  key: string;
  type: string;
  title: string;
  entity: string;
  detail: string;
  occurredAt: string;
  action: { label: string; page: string; entityType?: string; entityId?: number };
};

export type DashboardCommandCenter = {
  critical_actions: CriticalAction[];
  decision_briefs: DashboardBrief[];
  upcoming_important_events: ImportantEvent[];
  strategic_company_watch: DashboardBrief[];
  message_improvement_queue: DashboardBrief[];
  meeting_prep_queue: DashboardBrief[];
  relationship_risks: DashboardBrief[];
  quiet_state: QuietState;
  daily_brief: DashboardBrief | null;
  generation_mode?: string;
  operations?: DashboardOperations;
};
