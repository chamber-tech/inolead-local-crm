import { db } from "../../db";

export const companyMatchCandidatesRepo = {
  create(input: {
    leadId: number;
    candidateCompanyId: number;
    proposedCompanyName: string;
    normalizedName: string;
    confidence: number;
    signals: unknown;
  }) {
    db.prepare(`INSERT INTO company_match_candidates
      (lead_id, candidate_company_id, proposed_company_name, normalized_name, confidence, status, signals_json)
      VALUES (?, ?, ?, ?, ?, 'pending', ?)
      ON CONFLICT(lead_id, candidate_company_id, normalized_name) DO UPDATE SET
      confidence=excluded.confidence, signals_json=excluded.signals_json,
      status=CASE WHEN company_match_candidates.status='pending' THEN 'pending' ELSE company_match_candidates.status END`)
      .run(input.leadId, input.candidateCompanyId, input.proposedCompanyName, input.normalizedName, input.confidence, JSON.stringify(input.signals));
    return db.prepare(`SELECT * FROM company_match_candidates
      WHERE lead_id=? AND candidate_company_id=? AND normalized_name=?`).get(input.leadId, input.candidateCompanyId, input.normalizedName);
  },
  listPending() {
    return db.prepare(`SELECT mc.*, l.name AS lead_name, l.company AS incoming_company_name,
      c.name AS candidate_company_name
      FROM company_match_candidates mc
      JOIN leads l ON l.id=mc.lead_id
      LEFT JOIN companies c ON c.id=mc.candidate_company_id
      WHERE mc.status='pending' ORDER BY mc.confidence DESC, mc.created_at ASC`).all();
  },
  get(id: number) {
    return db.prepare("SELECT * FROM company_match_candidates WHERE id=?").get(id) as any;
  },
  setStatus(id: number, status: "accepted" | "rejected" | "ignored") {
    db.prepare("UPDATE company_match_candidates SET status=?, resolved_at=CURRENT_TIMESTAMP WHERE id=?").run(status, id);
    return this.get(id);
  }
};
