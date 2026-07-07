import { db } from "../../db";

export const sourceEvidenceRepo = {
  create(input: {
    scopeType: "lead" | "company" | "opportunity";
    leadId?: number | null;
    companyId?: number | null;
    opportunityId?: number | null;
    sourceType: string;
    title?: string;
    url?: string;
    excerpt?: string;
    confidence?: string;
    metadata?: unknown;
  }) {
    const result = db.prepare(`INSERT INTO source_evidence
      (scope_type, lead_id, company_id, opportunity_id, source_type, title, url, excerpt, confidence, metadata_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
        input.scopeType, input.leadId || null, input.companyId || null, input.opportunityId || null,
        input.sourceType, input.title || "", input.url || "", input.excerpt || "", input.confidence || "",
        JSON.stringify(input.metadata || {})
      );
    return Number(result.lastInsertRowid);
  }
};
