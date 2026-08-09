export type DirectoryMode = "all" | "people" | "companies";
export type DirectoryReviewItem = { id: number; kind: "mapping" | "audit"; label: string };
export type DirectoryBattleField = { id: number; lead: string; company: string; opportunity: string; lifecycleStage: string; closedAt: string | null };
export type DirectoryItem = {
  kind: "person" | "company"; id: number; label: string; role: string | null; email: string | null; phone: string | null;
  location: string | null; priority: string | null; relationshipState: string | null; recordStatus: string;
  primaryCompany: { id: number; label: string } | null; industryText: string | null; industrySemantics: "legacy_crm_free_text" | null;
  country: string | null; city: string | null; intelligence: { p3: string; b3: string; companyInofit: string };
  knownPeopleCount: number; openOpportunityCount: number; relatedBattlefieldCount: number; activeBattlefieldCount: number;
  relatedBattlefields: DirectoryBattleField[]; latestActivityAt: string | null; updatedAt: string | null;
  dataQuality: { state: "clear" | "attention" | "blocked" | "unknown"; reviewItems: DirectoryReviewItem[] };
};
export type DirectoryPresentation = {
  mode: DirectoryMode; query: string; page: number; pageSize: number; total: number; totalPages: number; items: DirectoryItem[];
  availability: Record<string, "available" | "unavailable">; warnings: string[];
  semantics: { readOnly: true; personCompanyAuthority: "leads.primary_company_id"; industry: "legacy_crm_free_text"; activeBattlefield: "closed_at_is_empty" };
};
