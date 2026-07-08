import { db } from "../../db";

export const b3ProfilesRepo = {
  getByCompany(companyId: number) {
    return db.prepare("SELECT * FROM b3_profiles WHERE company_id = ?").get(companyId);
  },
  upsert(companyId: number, input: { snapshot?: string; card?: string; confidence?: string; evidenceLimitations?: string; sourceLeadId?: number }) {
    db.prepare(`INSERT INTO b3_profiles (company_id, snapshot, card, confidence, evidence_limitations, source_lead_id)
      VALUES (@companyId, @snapshot, @card, @confidence, @evidenceLimitations, @sourceLeadId)
      ON CONFLICT(company_id) DO UPDATE SET snapshot=excluded.snapshot, card=excluded.card,
      confidence=excluded.confidence, evidence_limitations=excluded.evidence_limitations,
      source_lead_id=excluded.source_lead_id, status='active', updated_at=CURRENT_TIMESTAMP`)
      .run({
        companyId,
        snapshot: input.snapshot || "",
        card: input.card || "",
        confidence: input.confidence || "",
        evidenceLimitations: input.evidenceLimitations || "",
        sourceLeadId: input.sourceLeadId || null
      });
    return this.getByCompany(companyId);
  }
};
