export type LeadInput = {
  name?: string;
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
  companyMatchStatus?: string;
  automationRunId?: number;
  automationSourceText?: string;
  companyInofitOffer?: string;
  opportunityDraft?: Record<string, unknown>;
  confirmedCompanyId?: number;
};

export const SHEET_COLUMNS = [
  "Name",
  "Priority Rank",
  "Priority Score",
  "Priority Level",
  "Contact Category",
  "WebAdress",
  "Phone",
  "Email",
  "Message Type",
  "Msg",
  "Platform",
  "Date Msg Sent",
  "Date To FollowUp",
  "Answer",
  "Priority Action"
];
