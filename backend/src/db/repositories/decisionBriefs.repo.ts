import { db } from "../../db";
import type { BriefInput, BriefStatus, DecisionBrief } from "../../types/brief";

export const decisionBriefsRepo = {
  upsert(input: BriefInput, options: { force?: boolean } = {}): DecisionBrief {
    refreshVisibility();
    const cached = db.prepare(`SELECT * FROM decision_briefs WHERE brief_type=? AND entity_type=?
      AND entity_id IS ? AND source_hash=? ORDER BY id DESC LIMIT 1`)
      .get(input.brief_type, input.entity_type, input.entity_id, input.source_hash) as any;
    if (cached && !options.force && cached.status !== "expired") return mapBrief(cached);

    db.prepare(`UPDATE decision_briefs SET status='expired', updated_at=CURRENT_TIMESTAMP
      WHERE brief_type=? AND entity_type=? AND entity_id IS ? AND status IN ('active','snoozed')`)
      .run(input.brief_type, input.entity_type, input.entity_id);
    const ids = entityColumns(input.entity_type, input.entity_id, input.meeting_id);
    const compatibilityScope = input.entity_type === "meeting" ? "daily" : input.entity_type;
    const result = db.prepare(`INSERT INTO decision_briefs
      (scope_type, lead_id, company_id, opportunity_id, meeting_id, entity_type, entity_id,
       brief_type, title, summary, payload_json, importance, severity, status, expires_at,
       generated_at, source_hash, model, prompt_version)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, ?, ?, ?)`)
      .run(
        compatibilityScope, ids.leadId, ids.companyId, ids.opportunityId, ids.meetingId,
        input.entity_type, input.entity_id, input.brief_type, input.title, input.summary,
        JSON.stringify(input.payload || {}), input.priority, input.severity, input.status || "active",
        input.expires_at, input.source_hash, input.model, input.prompt_version
      );
    return this.get(String(result.lastInsertRowid))!;
  },

  list(filters: { briefType?: string; entityType?: string; entityId?: number; status?: BriefStatus; visibleOnly?: boolean } = {}) {
    refreshVisibility();
    const where: string[] = [];
    const params: unknown[] = [];
    if (filters.visibleOnly) where.push("status='active'");
    else if (filters.status) { where.push("status=?"); params.push(filters.status); }
    if (filters.briefType) { where.push("brief_type=?"); params.push(filters.briefType); }
    if (filters.entityType) { where.push("entity_type=?"); params.push(filters.entityType); }
    if (filters.entityId) { where.push("entity_id=?"); params.push(filters.entityId); }
    return (db.prepare(`SELECT * FROM decision_briefs ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
      ORDER BY CASE importance WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END,
      generated_at DESC, id DESC`).all(...params) as any[]).map(mapBrief);
  },

  get(id: string): DecisionBrief | null {
    refreshVisibility();
    const numericId = Number(String(id).replace(/^brief-/, ""));
    const row = db.prepare("SELECT * FROM decision_briefs WHERE id=?").get(numericId) as any;
    return row ? mapBrief(row) : null;
  },

  latest(briefType: string, entityType: string, entityId: number | null, visibleOnly = true) {
    refreshVisibility();
    const row = db.prepare(`SELECT * FROM decision_briefs WHERE brief_type=? AND entity_type=?
      AND entity_id IS ? ${visibleOnly ? "AND status='active'" : ""} ORDER BY generated_at DESC, id DESC LIMIT 1`)
      .get(briefType, entityType, entityId) as any;
    return row ? mapBrief(row) : null;
  },

  setStatus(id: string, status: BriefStatus, snoozedUntil: string | null = null) {
    const numericId = Number(String(id).replace(/^brief-/, ""));
    db.prepare("UPDATE decision_briefs SET status=?, snoozed_until=?, updated_at=CURRENT_TIMESTAMP WHERE id=?")
      .run(status, snoozedUntil, numericId);
    return this.get(String(numericId));
  },

  expireFor(briefType: string, entityType: string, entityId: number | null) {
    db.prepare(`UPDATE decision_briefs SET status='expired', updated_at=CURRENT_TIMESTAMP
      WHERE brief_type=? AND entity_type=? AND entity_id IS ? AND status IN ('active','snoozed')`)
      .run(briefType, entityType, entityId);
  },

  upsertCompany(companyId: number, briefType: string, input: { title?: string; summary?: string; payload?: unknown; importance?: string }) {
    const current = db.prepare(`SELECT id FROM decision_briefs WHERE scope_type='company' AND company_id=?
      AND brief_type=? AND status='active' ORDER BY id DESC LIMIT 1`).get(companyId, briefType) as { id: number } | undefined;
    if (current) {
      db.prepare(`UPDATE decision_briefs SET title=?, summary=?, payload_json=?, importance=?,
        entity_type='company', entity_id=?, generated_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=?`)
        .run(input.title || "", input.summary || "", JSON.stringify(input.payload || {}), input.importance || "medium", companyId, current.id);
      return current.id;
    }
    const result = db.prepare(`INSERT INTO decision_briefs
      (scope_type, company_id, entity_type, entity_id, brief_type, title, summary, payload_json,
       importance, severity, status, generated_at, source_hash, model, prompt_version)
      VALUES ('company', ?, 'company', ?, ?, ?, ?, ?, ?, 'info', 'active', CURRENT_TIMESTAMP, '', 'deterministic', 'phase5-v1')`)
      .run(companyId, companyId, briefType, input.title || "", input.summary || "", JSON.stringify(input.payload || {}), input.importance || "medium");
    return Number(result.lastInsertRowid);
  }
};

function refreshVisibility() {
  const now = new Date().toISOString();
  db.prepare("UPDATE decision_briefs SET status='active', snoozed_until=NULL WHERE status='snoozed' AND snoozed_until!='' AND snoozed_until<=?").run(now);
  db.prepare("UPDATE decision_briefs SET status='expired' WHERE status IN ('active','snoozed') AND expires_at IS NOT NULL AND expires_at!='' AND expires_at<=?").run(now);
}

function entityColumns(entityType: string, entityId: number | null, meetingId?: number | null) {
  return {
    leadId: entityType === "lead" ? entityId : null,
    companyId: entityType === "company" ? entityId : null,
    opportunityId: entityType === "opportunity" ? entityId : null,
    meetingId: entityType === "meeting" ? meetingId || entityId : null
  };
}

function mapBrief(row: any): DecisionBrief {
  return {
    id: String(row.id),
    brief_type: row.brief_type,
    entity_type: row.entity_type || row.scope_type,
    entity_id: row.entity_id ?? row.lead_id ?? row.company_id ?? row.opportunity_id ?? row.meeting_id ?? null,
    title: row.title || "",
    summary: row.summary || "",
    payload: parsePayload(row.payload_json),
    priority: row.importance || "medium",
    severity: row.severity || "none",
    status: row.status || "active",
    expires_at: row.expires_at || null,
    generated_at: row.generated_at || row.created_at,
    source_hash: row.source_hash || "",
    model: row.model || "deterministic",
    prompt_version: row.prompt_version || "deterministic-v1"
  } as DecisionBrief;
}

function parsePayload(value: string) {
  try { return JSON.parse(value || "{}"); } catch { return {}; }
}
