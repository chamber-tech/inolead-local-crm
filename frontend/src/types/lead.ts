export type Lang = "fa" | "en";

export type Lead = {
  id?: number;
  name: string;
  priorityRank?: string;
  priorityScore?: number;
  priorityLevel?: string;
  contactCategory?: string;
  webAddress?: string;
  phone?: string;
  email?: string;
  messageType?: string;
  msg?: string;
  platform?: string;
  dateMsgSent?: string;
  dateToFollowup?: string;
  answer?: string;
  priorityAction?: string;
  company?: string;
  jobTitle?: string;
  roleTitle?: string;
  location?: string;
  linkedinUrl?: string;
  status?: string;
  p3Snapshot?: string;
  p3Card?: string;
  b3Snapshot?: string;
  b3Card?: string;
  inofitOffer?: string;
  confidence?: string;
  evidenceLimitations?: string;
  salutationChoice?: string;
  salutationReason?: string;
  outreachInternalNote?: string;
  followupId?: number;
  followupStatus?: string;
  followupLinkedinMessage?: string;
  followupEmailMessage?: string;
  followupWhatsappMessage?: string;
  followupSentAt?: string;
  lifecycleAction?: string;
  googleSheetRowIndex?: number;
  syncStatus?: string;
  primaryCompanyId?: number;
  accountName?: string;
  accountNormalizedName?: string;
  accountWebsite?: string;
  accountDomain?: string;
  accountLinkedinUrl?: string;
  companyMatchStatus?: string;
  automationRunId?: number;
  automationSourceText?: string;
  companyInofitOffer?: string;
  opportunityDraft?: Record<string, unknown>;
  confirmedCompanyId?: number;
  outreach?: Array<Record<string, unknown>>;
  followups?: Array<Record<string, unknown>>;
  meetings?: Array<Record<string, unknown>>;
};

export type DecisionBrief = {
  id: string;
  brief_type?: string;
  title: string;
  summary: string;
  priority: string;
  severity: string;
  generated_at: string;
  payload: Record<string, any>;
};

export type AuditItem = {
  id: number;
  entity_type: string;
  entity_id: number;
  issue_type: string;
  severity: string;
  reason: string;
  recommended_action: string;
  status: string;
  created_at?: string;
  updated_at?: string;
};

export type AuditRun = { id: number; status: string; created_at?: string; completed_at?: string };

export type LeadOperationalContext = {
  leadId: number;
  sourceEvidenceCount: number;
  companyHasB3: number | boolean;
  companyHasInofit: number | boolean;
  decisionBriefReady: number | boolean;
  companyTruthStatus: "missing" | "pending_match" | "linked_unverified" | "confirmed";
  companyTruthReason: string;
};

export type SourceEvidence = {
  id: number;
  source_type: string;
  title: string;
  url?: string;
  excerpt?: string;
  confidence?: string;
  created_at?: string;
};
