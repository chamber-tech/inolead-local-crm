import type Database from "better-sqlite3";
import { db } from "../../db";

export type InofitScope = "company" | "lead_entry" | "opportunity";
export type OpportunityInoFitUpsertResult = { id: number; governedCurrentPreserved: boolean };
export type LeadEntryInoFitUpsertResult = { id: number; governedCurrentPreserved: boolean };

export function createInofitOffersRepo(database: Database.Database) {
  return {
    getCompany(companyId: number) {
      return database.prepare("SELECT * FROM inofit_offers WHERE scope_type='company' AND company_id=? AND status='active' ORDER BY id DESC LIMIT 1").get(companyId) as any;
    },
    getLeadEntry(leadId: number, companyId?: number | null) {
      return database.prepare(`SELECT * FROM inofit_offers WHERE scope_type='lead_entry' AND lead_id=?
        AND company_id IS ? AND status='active' ORDER BY id DESC LIMIT 1`).get(leadId, companyId || null) as any;
    },
    upsertLeadEntry(leadId: number, companyId: number | null, offer: string, confidence = ""): LeadEntryInoFitUpsertResult {
      const existing = database.prepare(`SELECT p.id,p.current_version_id currentVersionId,
        EXISTS(SELECT 1 FROM inofit_offer_versions v WHERE v.inofit_offer_id=p.id) governedHistory
        FROM inofit_offers p WHERE p.scope_type='lead_entry' AND p.lead_id=? AND p.company_id IS ?
        ORDER BY p.id DESC LIMIT 1`).get(leadId, companyId) as {
          id: number; currentVersionId: number | null; governedHistory: number;
        } | undefined;
      if (existing && (existing.currentVersionId !== null || Boolean(existing.governedHistory))) {
        return { id: existing.id, governedCurrentPreserved: true };
      }
      if (existing) {
        const changed = database.prepare(`UPDATE inofit_offers SET offer=?,confidence=?,updated_at=CURRENT_TIMESTAMP
          WHERE id=? AND current_version_id IS NULL AND NOT EXISTS(
            SELECT 1 FROM inofit_offer_versions v WHERE v.inofit_offer_id=inofit_offers.id)`)
          .run(offer, confidence, existing.id).changes;
        return { id: existing.id, governedCurrentPreserved: changed !== 1 };
      }
      const result = database.prepare(`INSERT INTO inofit_offers (scope_type,lead_id,company_id,offer,confidence)
        VALUES ('lead_entry',?,?,?,?)`).run(leadId, companyId, offer, confidence);
      return { id: Number(result.lastInsertRowid), governedCurrentPreserved: false };
    },
    upsertCompany(companyId: number, offer: string, confidence = "") {
      database.prepare(`INSERT INTO inofit_offers (scope_type, company_id, offer, confidence)
        VALUES ('company', ?, ?, ?) ON CONFLICT(company_id) WHERE scope_type='company' DO UPDATE SET
        offer=excluded.offer, confidence=excluded.confidence, updated_at=CURRENT_TIMESTAMP`).run(companyId, offer, confidence);
    },
    upsertOpportunity(opportunityId: number, offer: string, confidence = ""): OpportunityInoFitUpsertResult {
      const existing = database.prepare(`SELECT id,current_version_id currentVersionId FROM inofit_offers
        WHERE scope_type='opportunity' AND opportunity_id=?`).get(opportunityId) as { id:number; currentVersionId:number|null }|undefined;
      if (existing?.currentVersionId !== null && existing?.currentVersionId !== undefined) return { id: existing.id, governedCurrentPreserved: true };
      if (existing) {
        database.prepare("UPDATE inofit_offers SET offer=?,confidence=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND current_version_id IS NULL")
          .run(offer,confidence,existing.id);
        return { id:existing.id,governedCurrentPreserved:false };
      }
      const result=database.prepare(`INSERT INTO inofit_offers(scope_type,opportunity_id,offer,confidence,status) VALUES('opportunity',?,?,?,'active')`).run(opportunityId,offer,confidence);
      return { id:Number(result.lastInsertRowid),governedCurrentPreserved:false };
    }
  };
}

export const inofitOffersRepo=createInofitOffersRepo(db);
