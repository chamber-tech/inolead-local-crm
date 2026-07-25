import { db } from "../../db";

export const automationRunsRepo = {
  get(id: number) {
    const row = db.prepare(`SELECT id, lead_id, company_id, opportunity_id, run_type, status,
      stage_summary_json, warnings_json, error_message, started_at, completed_at
      FROM automation_runs WHERE id=?`).get(id) as any;
    if (!row) return null;
    return runRecord(row);
  },
  start(input: { leadId?: number | null; companyId?: number | null; opportunityId?: number | null; runType?: string }) {
    const result = db.prepare(`INSERT INTO automation_runs
      (lead_id, company_id, opportunity_id, run_type, status) VALUES (?, ?, ?, ?, 'running')`)
      .run(input.leadId || null, input.companyId || null, input.opportunityId || null, input.runType || "account_lead_pdf");
    return Number(result.lastInsertRowid);
  },
  listDrafts(limit = 20) {
    const rows = db.prepare(`SELECT id, lead_id, company_id, opportunity_id, run_type, status,
      stage_summary_json, warnings_json, error_message, started_at, completed_at
      FROM automation_runs
      WHERE run_type='lead_automation_draft' AND status='draft'
      ORDER BY started_at DESC, id DESC
      LIMIT ?`).all(Math.max(1, Math.min(100, limit))) as any[];
    return rows.map((row) => runRecord(row));
  },
  createPdfBatch(snapshot: unknown) {
    const result = db.prepare(`INSERT INTO automation_runs
      (run_type, status, stage_summary_json) VALUES ('pdf_batch', 'draft', ?)`)
      .run(JSON.stringify([batchSnapshot(snapshot)]));
    return Number(result.lastInsertRowid);
  },
  getPdfBatch(id: number) {
    const run = this.get(id);
    if (!run || run.runType !== "pdf_batch") return null;
    return { ...run, batchSnapshot: latestBatchSnapshot(run.stageSummary) };
  },
  updatePdfBatch(id: number, status: string, snapshot: unknown, errorMessage = "") {
    const result = db.prepare(`UPDATE automation_runs SET status=?, stage_summary_json=?, error_message=?,
      completed_at=CASE WHEN ? IN ('completed','cancelled') THEN CURRENT_TIMESTAMP ELSE NULL END
      WHERE id=? AND run_type='pdf_batch'`)
      .run(status, JSON.stringify([batchSnapshot(snapshot)]), errorMessage, status, id);
    return result.changes > 0;
  },
  createDraft(input: { leadId?: number | null; companyId?: number | null; opportunityId?: number | null; snapshot: unknown }) {
    const stages = [draftSnapshot(input.snapshot)];
    const result = db.prepare(`INSERT INTO automation_runs
      (lead_id, company_id, opportunity_id, run_type, status, stage_summary_json)
      VALUES (?, ?, ?, 'lead_automation_draft', 'draft', ?)`)
      .run(input.leadId || null, input.companyId || null, input.opportunityId || null, JSON.stringify(stages));
    return Number(result.lastInsertRowid);
  },
  updateDraft(id: number, input: { leadId?: number | null; companyId?: number | null; opportunityId?: number | null; snapshot: unknown }) {
    const row = db.prepare("SELECT stage_summary_json FROM automation_runs WHERE id=? AND run_type='lead_automation_draft' AND status='draft'").get(id) as any;
    if (!row) return false;
    const stages = safeArray(row.stage_summary_json).filter((item: any) => item?.stage !== "draft_snapshot");
    stages.push(draftSnapshot(input.snapshot));
    db.prepare(`UPDATE automation_runs SET lead_id=?, company_id=?, opportunity_id=?, stage_summary_json=?
      WHERE id=? AND run_type='lead_automation_draft' AND status='draft'`)
      .run(input.leadId || null, input.companyId || null, input.opportunityId || null, JSON.stringify(stages), id);
    return true;
  },
  discardDraft(id: number) {
    const result = db.prepare(`UPDATE automation_runs SET status='cancelled', completed_at=CURRENT_TIMESTAMP
      WHERE id=? AND run_type='lead_automation_draft' AND status='draft'`).run(id);
    return result.changes > 0;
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
      WHERE id=? AND status IN ('running', 'draft')`).run(leadId, companyId || null, id);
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

function runRecord(row: any) {
  const stageSummary = safeArray(row.stage_summary_json);
  return {
    id: row.id,
    leadId: row.lead_id,
    companyId: row.company_id,
    opportunityId: row.opportunity_id,
    runType: row.run_type,
    status: row.status,
    stageSummary,
    draftSnapshot: latestDraftSnapshot(stageSummary),
    warnings: safeArray(row.warnings_json),
    errorMessage: row.error_message || "",
    startedAt: row.started_at,
    completedAt: row.completed_at || ""
  };
}

function draftSnapshot(snapshot: unknown) {
  return { stage: "draft_snapshot", status: "draft", saved_at: new Date().toISOString(), snapshot: safeObject(snapshot) };
}

function batchSnapshot(snapshot: unknown) {
  return { stage: "pdf_batch_snapshot", status: "saved", saved_at: new Date().toISOString(), snapshot: safeObject(snapshot) };
}

function latestDraftSnapshot(stages: unknown[]) {
  const snapshots = stages.filter((item: any) => item?.stage === "draft_snapshot");
  const latest = snapshots[snapshots.length - 1] as any;
  return safeObject(latest?.snapshot);
}

function latestBatchSnapshot(stages: unknown[]) {
  const snapshots = stages.filter((item: any) => item?.stage === "pdf_batch_snapshot");
  const latest = snapshots[snapshots.length - 1] as any;
  return safeObject(latest?.snapshot);
}

function safeObject(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function safeArray(value: string) {
  try {
    const parsed = JSON.parse(value || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
