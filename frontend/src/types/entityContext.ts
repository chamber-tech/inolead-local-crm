export type EntityContextTarget = { kind: "person"; id: number } | { kind: "company"; id: number };
export type EntityContextMode = "drawer" | "expanded" | "full_page" | "mobile_fullscreen";
export type EntityContextReviewItem = { id: number; kind: "mapping" | "audit"; label: string; status: string; updatedAt: string | null };
export type EntityContextQuality = { state: "clear" | "attention" | "blocked" | "unknown"; total: number; items: EntityContextReviewItem[]; warnings: string[] };
export type EntityContextBattleField = {
  id: number; lead: { id: number; label: string }; company: { id: number; label: string };
  opportunity: { id: number; label: string }; lifecycleStage: string; closedAt: string | null;
  latestActivityAt: string | null; updatedAt: string | null;
};
export type EntityContextOpportunity = { id: number; company: { id: number; label: string } | null; title: string; stage: string; status: string; updatedAt: string | null; battlefieldCount: number };
export type EntityContextEvidence = { id: number; sourceType: string; title: string; url: string | null; excerpt: string | null; confidence: string | null; observedAt: string | null; createdAt: string | null };
export type EntityContextCommunication = { id: number; battlefieldId: number; type: string; channel: string | null; direction: string | null; status: string | null; label: string; requiresResponse: boolean; occurredAt: string | null };
export type StoredIntelligence = { state: "available" | "missing" | "unknown"; presentation: string | null; confidence: string | null; source: string; semantics: "stored_analysis" };
export type Bounded<T> = { total: number; items: T[] };

type BaseContext = {
  id: number;
  evidence: Bounded<EntityContextEvidence>;
  communicationSummary: { total: number; recent: EntityContextCommunication[] };
  opportunities: Bounded<EntityContextOpportunity>;
  battlefields: Bounded<EntityContextBattleField>;
  dataQuality: EntityContextQuality;
  availability: Record<string, "available" | "unavailable">;
  limits: Record<string, number>;
};

export type PersonContextPresentation = BaseContext & {
  kind: "person";
  identity: { name: string; role: string | null; primaryCompany: { id: number; label: string } | null; location: string | null };
  contacts: { email: string | null; phone: string | null; linkedIn: string | null };
  relationship: { label: string | null; semantics: "legacy_compatibility" | "structured_current" | "unknown" };
  p3: StoredIntelligence;
  semantics: { readOnly: true; personAuthority: "leads"; companyRelationshipAuthority: "leads.primary_company_id"; timelineAuthority: "communication_events" };
};

export type CompanyContextPresentation = BaseContext & {
  kind: "company";
  identity: { name: string; location: string | null; website: string | null; domain: string | null; linkedIn: string | null; industryText: string | null; industrySemantics: "legacy_crm_free_text" | "reviewed_classification" | "unknown" };
  b3: StoredIntelligence;
  companyInofit: StoredIntelligence;
  people: Bounded<{ id: number; name: string; role: string | null; location: string | null; status: string | null; updatedAt: string | null }>;
  artifacts: Bounded<{ id: number; battlefieldId: number | null; artifactType: string; title: string; status: string; contentFormat: string; qualityStatus: string; currentVersionId: number | null; versionCount: number; updatedAt: string | null }>;
  semantics: { readOnly: true; companyAuthority: "companies"; knownPeopleAuthority: "leads.primary_company_id"; industry: "legacy_crm_free_text"; timelineAuthority: "communication_events"; artifactsAuthority: "sales_artifacts" };
};

export type EntityContextPresentation = PersonContextPresentation | CompanyContextPresentation;
