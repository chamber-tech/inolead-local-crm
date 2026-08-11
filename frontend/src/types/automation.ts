import type { Lead } from "./lead";
import type { ContentQualityResult } from "./contentQuality";

export type AutomationStageStatus =
  | "generated"
  | "reused"
  | "skipped"
  | "failed"
  | "pending_confirmation"
  | "needs_review";

export type AutomationStageKey =
  | "import_pdf"
  | "extract_lead"
  | "match_company"
  | "generate_p3"
  | "generate_b3"
  | "generate_inofit"
  | "draft_outreach"
  | "save_crm";

export type AutomationStage = {
  key: AutomationStageKey;
  label: string;
  description: string;
  status: AutomationStageStatus;
  reason?: string;
};

export type CompanyMatch = {
  decision: "auto_link" | "pending_confirmation" | "create_new" | "unassigned";
  status: string;
  confidence: "high" | "medium" | "low" | "none";
  score: number;
  normalizedName: string;
  explanation: string;
  company: null | {
    id: number;
    name: string;
    website?: string;
    domain?: string;
    country?: string;
    industry?: string;
  };
  signals: Array<{ signal: string; score: number; detail: string }>;
};

export type ResearchResult = {
  lead: Partial<Lead>;
  companyMatch?: CompanyMatch;
  automationRunId?: number;
  sourcePdfText?: string;
  p3Snapshot?: unknown;
  p3Card?: unknown;
  confidence?: string;
  evidenceLimitations?: string;
  externalEvidenceSummary?: Array<{ claim?: string; sourceType?: string; confidence?: string; url?: string }>;
  externalSearchQueries?: string[];
};

export type B3Result = {
  b3Snapshot?: unknown;
  b3Card?: unknown;
  businessContext?: unknown;
  possibleBottlenecks?: string[];
  needHypotheses?: string[];
  confidence?: string;
  evidenceLimitations?: string;
  reused?: boolean;
  automationStage?: { status?: AutomationStageStatus; reason?: string };
};

export type FitOpportunity = {
  id: string;
  title?: string;
  type?: string;
  score?: number;
  whyFit?: string;
  firstScope?: string;
  cta?: string;
};

export type FitResult = {
  opportunities?: FitOpportunity[];
  recommendedId?: string;
  inofitOffer?: unknown;
  companyInofitOffer?: unknown;
  companyInofitStatus?: "generated" | "reused" | "skipped";
  confidence?: string;
};

export type OutreachResult = {
  primaryChannel?: string;
  salutationChoice?: string;
  salutationReason?: string;
  linkedin?: unknown;
  email?: unknown;
  whatsapp?: unknown;
  outreachInternalNote?: string;
  relationshipType?: "CUSTOMER" | "SALES_PARTNER" | "INVESTOR" | "STRATEGIC_ADVISOR" | "";
  relationshipConfidence?: string;
  relationshipReviewRequired?: boolean;
  relationshipReviewMessage?: string;
};

export type DuplicateCheck = {
  duplicate: boolean;
  parsed?: Partial<Lead>;
  duplicates?: Array<{ lead: Lead; reasons?: string[] }>;
};

export type AutomationInputMode = "pdf" | "existing" | "manual";

export type AutomationDraftSnapshot = {
  inputMode?: AutomationInputMode;
  currentStep?: number;
  selectedLeadId?: string;
  selectedOpportunityId?: string;
  fileName?: string;
  fileSize?: number;
  duplicate?: DuplicateCheck | null;
  sourceLead?: Lead | null;
  research?: ResearchResult | null;
  b3?: B3Result | null;
  fit?: FitResult | null;
  outreach?: OutreachResult | null;
  outreachQuality?: ContentQualityResult | null;
  outreachQualityOverride?: { overrideByUser: true; overrideAt: string; overrideReason: string; overriddenQualityStatus: "warning"; qualityIssuesAtOverride: string[] } | null;
  manualLead?: Partial<Lead>;
  savedLead?: Lead | null;
  overwriteConfirmed?: boolean;
  reviewStatus?: "draft" | "reviewing" | "ready_to_save" | "saved";
  newBattlefield?: {
    source: string;
    step: string;
    lead?: unknown;
    company?: unknown;
    opportunity?: unknown;
    language?: string;
  };
};

export type AutomationRunRecord = {
  id: number;
  leadId?: number | null;
  companyId?: number | null;
  opportunityId?: number | null;
  runType?: string;
  status: string;
  stageSummary: unknown[];
  draftSnapshot?: AutomationDraftSnapshot;
  warnings: string[];
  errorMessage?: string;
  startedAt?: string;
  completedAt?: string;
};

export type PdfBatchItemStatus = "pending" | "processing" | "needs_review" | "failed" | "skipped" | "applied";
export type PdfBatchItem = {
  id: string;
  fileName: string;
  size: number;
  status: PdfBatchItemStatus;
  warning?: string;
  error?: string;
  parsed?: Partial<Lead>;
  research?: ResearchResult;
  duplicates?: Array<{ leadId: number; name: string; company: string; reasons: string[] }>;
  duplicateRemoved?: boolean;
  batchDuplicateOf?: string;
  appliedLeadId?: number;
};
export type PdfBatch = {
  id: number;
  status: "draft" | "running" | "needs_review" | "completed";
  canResume?: boolean;
  createdAt: string;
  startedAt?: string;
  total: number;
  counts: Partial<Record<PdfBatchItemStatus, number>>;
  removedDuplicateFiles?: string[];
  items: PdfBatchItem[];
};
