import { db } from "../../db";

export const opportunitiesRepo = {
  create(input: {
    companyId?: number | null;
    title: string;
    description?: string;
    stage?: string;
    status?: string;
    estimatedValue?: number | null;
    currency?: string;
    confidence?: string;
  }) {
    const result = db.prepare(`INSERT INTO opportunities
      (company_id, title, description, stage, status, estimated_value, currency, confidence)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(
        input.companyId || null, input.title, input.description || "", input.stage || "discovery",
        input.status || "open", input.estimatedValue ?? null, input.currency || "", input.confidence || ""
      );
    return this.get(Number(result.lastInsertRowid));
  },
  get(id: number) {
    return db.prepare("SELECT * FROM opportunities WHERE id = ?").get(id);
  },
  findOpenByCompanyAndTitle(companyId: number, title: string) {
    return db.prepare(`SELECT * FROM opportunities WHERE company_id=? AND lower(title)=lower(?)
      AND status='open' ORDER BY id DESC LIMIT 1`).get(companyId, title) as any;
  },
  linkLead(opportunityId: number, leadId: number, relationshipRole = "", isPrimary = false) {
    db.prepare(`INSERT INTO opportunity_leads (opportunity_id, lead_id, relationship_role, is_primary)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(opportunity_id, lead_id) DO UPDATE SET relationship_role=excluded.relationship_role, is_primary=excluded.is_primary`)
      .run(opportunityId, leadId, relationshipRole, isPrimary ? 1 : 0);
  }
};
