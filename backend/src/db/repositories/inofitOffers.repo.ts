import { db } from "../../db";

export type InofitScope = "company" | "lead_entry" | "opportunity";

export const inofitOffersRepo = {
  getCompany(companyId: number) {
    return db.prepare("SELECT * FROM inofit_offers WHERE scope_type='company' AND company_id=? AND status='active' ORDER BY id DESC LIMIT 1").get(companyId) as any;
  },
  getLeadEntry(leadId: number, companyId?: number | null) {
    return db.prepare(`SELECT * FROM inofit_offers WHERE scope_type='lead_entry' AND lead_id=?
      AND company_id IS ? AND status='active' ORDER BY id DESC LIMIT 1`).get(leadId, companyId || null) as any;
  },
  upsertLeadEntry(leadId: number, companyId: number | null, offer: string, confidence = "") {
    const existing = db.prepare(`SELECT id FROM inofit_offers
      WHERE scope_type='lead_entry' AND lead_id=? AND company_id IS ? ORDER BY id DESC LIMIT 1`).get(leadId, companyId) as { id: number } | undefined;
    if (existing) {
      db.prepare("UPDATE inofit_offers SET offer=?, confidence=?, updated_at=CURRENT_TIMESTAMP WHERE id=?")
        .run(offer, confidence, existing.id);
    } else {
      db.prepare(`INSERT INTO inofit_offers (scope_type, lead_id, company_id, offer, confidence)
        VALUES ('lead_entry', ?, ?, ?, ?)`).run(leadId, companyId, offer, confidence);
    }
  },
  upsertCompany(companyId: number, offer: string, confidence = "") {
    db.prepare(`INSERT INTO inofit_offers (scope_type, company_id, offer, confidence)
      VALUES ('company', ?, ?, ?)
      ON CONFLICT(company_id) WHERE scope_type='company' DO UPDATE SET
      offer=excluded.offer, confidence=excluded.confidence, updated_at=CURRENT_TIMESTAMP`)
      .run(companyId, offer, confidence);
  },
  upsertOpportunity(opportunityId: number, offer: string, confidence = "") {
    db.prepare(`INSERT INTO inofit_offers (scope_type, opportunity_id, offer, confidence)
      VALUES ('opportunity', ?, ?, ?)
      ON CONFLICT(opportunity_id) WHERE scope_type='opportunity' DO UPDATE SET
      offer=excluded.offer, confidence=excluded.confidence, updated_at=CURRENT_TIMESTAMP`)
      .run(opportunityId, offer, confidence);
  }
};
