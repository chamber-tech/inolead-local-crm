import type { AuditItem, DecisionBrief, Lead, SourceEvidence } from "./lead";

export type Company = {
  id: number; name: string; normalizedName?: string; website?: string; domain?: string; linkedinUrl?: string;
  country?: string; city?: string; industry?: string; status?: string; knownLeads?: number;
  priorityScore?: number; hasB3?: number | boolean; hasInofit?: number | boolean;
  mainOpportunity?: string; nextAction?: string;
  bestEntryPerson?: string;
};
export type CompanyIntelligence = Company & {
  leads: Lead[];
  b3: null | { id: number; snapshot?: string; card?: string; confidence?: string; updated_at?: string };
  inofit: null | { id: number; offer?: string; confidence?: string; updated_at?: string };
  opportunities: Array<Record<string, any>>;
};
export type CompanyTimelineEvent = { type: string; title: string; occurredAt: string; entityId?: number };
export type CompanyProfileBundle = { company: CompanyIntelligence; brief: DecisionBrief | null; audit: AuditItem[]; evidence: SourceEvidence[]; timeline: CompanyTimelineEvent[] };
export type B3Draft = { snapshot: string; card: string; confidence?: string; evidenceLimitations?: string };
