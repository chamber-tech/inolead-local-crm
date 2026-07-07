import { db } from "../../db";

export const automationRunsRepo = {
  get(id: number) {
    const row = db.prepare(`SELECT id, lead_id, company_id, opportunity_id, run_type, status,
      stage_summary_json, warnings_json, error_message, started_at, completed_at
      FROM automation_runs WHERE id=?`).get(id) as any;
    if (!row) return null;
    return {
      id: row.id,
      leadId: row.lead_id,
      companyId: row.company_id,
      opportunityId: row.opportunity_id,
      runType: row.run_type,
      status: row.status,
      stageSummary: safeArray(row.stage_summary_json),
      warnings: safeArray(row.warnings_json),
      errorMessage: row.error_message || "",
      startedAt: row.started_at,
      completedAt: row.completed_at || ""
    };
  },
  start(input: { leadId?: number | null; companyId?: number | null; opportunityId?: number | null; runType?: string }) {
    const result = db.prepare(`INSERT INTO automation_runs
      (lead_id, company_id, opportunity_id, run_type, status) VALUES (?, ?, ?, ?, 'running')`)
      .run(input.leadId || null, input.companyId || null, input.opportunityId || null, input.runType || "account_lead_pdf");
    return Number(result.lastInsertRowid);
  },
  progress(id: number, nextStage: unknown, warnings: string[] = []) {
    const row = db.prepare("SELECT stage_summary_json, warnings_json FROM automation_runs WHERE id=?").get(id) as any;
    if (!row) return;
    const stages = safeArray(row.stage_summary_json);
    stages.push(nextStage);
    const allWarnings = [...safeArray(row.warnings_json), ...warnings];
    db.prepare("UPDATE automation_runs SET stage_summary_json=?, warnings_json=? WHERE id=?")
      .run(JSON.stringify(stages), JSON.stringify([...new Set(allWarnings)]), id);
  },
  completeStaged(id: number, leadId: number, companyId?: number | null) {
    db.prepare(`UPDATE automation_runs SET lead_id=?, company_id=?, status='completed', completed_at=CURRENT_TIMESTAMP
      WHERE id=? AND status='running'`).run(leadId, companyId || null, id);
  },
  complete(id: number, input: { leadId?: number | null; companyId?: number | null; opportunityId?: number | null; stages: unknown; warnings: string[] }) {
    db.prepare(`UPDATE automation_runs SET lead_id=?, company_id=?, opportunity_id=?, status='completed',
      stage_summary_json=?, warnings_json=?, completed_at=CURRENT_TIMESTAMP WHERE id=?`)
      .run(input.leadId || null, input.companyId || null, input.opportunityId || null, JSON.stringify(input.stages), JSON.stringify(input.warnings), id);
  },
  fail(id: number, input: { leadId?: number | null; companyId?: number | null; stages: unknown; warnings: string[]; error: unknown }) {
    const message = input.error instanceof Error ? input.error.message : String(input.error);
    db.prepare(`UPDATE automation_runs SET lead_id=?, company_id=?, status='failed', stage_summary_json=?,
      warnings_json=?, error_message=?, completed_at=CURRENT_TIMESTAMP WHERE id=?`)
      .run(input.leadId || null, input.companyId || null, JSON.stringify(input.stages), JSON.stringify(input.warnings), message, id);
  }
};

function safeArray(value: string) {
  try {
    const parsed = JSON.parse(value || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
