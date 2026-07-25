import { db } from "../../db";

export type QualityStatus = "passed" | "warning" | "blocked" | "not_checked";
export type QualityCheckedBy = "deterministic" | "ai" | "mixed";

export type ContentQualityRecordInput = {
  contentType: string;
  entityType: string;
  entityId: number;
  relatedContentId?: number | null;
  contentHash: string;
  status: QualityStatus;
  score?: number | null;
  issues?: string[];
  warnings?: string[];
  suggestions?: string[];
  blockedReasons?: string[];
  confidence?: string;
  checkedBy: QualityCheckedBy;
  metadata?: Record<string, unknown>;
};

const select = `SELECT id, content_type AS contentType, entity_type AS entityType,
  entity_id AS entityId, related_content_id AS relatedContentId, content_hash AS contentHash,
  status, score, issues_json AS issuesJson, warnings_json AS warningsJson,
  suggestions_json AS suggestionsJson, blocked_reasons_json AS blockedReasonsJson,
  confidence, checked_by AS checkedBy, checked_at AS checkedAt,
  metadata_json AS metadataJson, created_at AS createdAt FROM content_quality_checks`;

export const contentQualityChecksRepo = {
  create(input: ContentQualityRecordInput) {
    const result = db.prepare(`INSERT INTO content_quality_checks (
      content_type, entity_type, entity_id, related_content_id, content_hash, status, score,
      issues_json, warnings_json, suggestions_json, blocked_reasons_json, confidence,
      checked_by, metadata_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(input.contentType, input.entityType, input.entityId, input.relatedContentId || null,
        input.contentHash, input.status, input.score ?? null, JSON.stringify(input.issues || []),
        JSON.stringify(input.warnings || []), JSON.stringify(input.suggestions || []),
        JSON.stringify(input.blockedReasons || []), input.confidence || "", input.checkedBy,
        JSON.stringify(input.metadata || {}));
    return this.get(Number(result.lastInsertRowid));
  },
  get(id: number) {
    const row = db.prepare(`${select} WHERE id=?`).get(id);
    return row ? hydrate(row) : null;
  },
  listForEntity(entityType: string, entityId: number) {
    return db.prepare(`${select} WHERE entity_type=? AND entity_id=? ORDER BY checked_at DESC, id DESC`)
      .all(entityType, entityId).map(hydrate);
  },
  listIssues() {
    return db.prepare(`${select} WHERE id IN (
      SELECT MAX(id) FROM content_quality_checks GROUP BY entity_type, entity_id, content_type
    ) AND status IN ('blocked','warning','not_checked')
      ORDER BY CASE status WHEN 'blocked' THEN 1 WHEN 'warning' THEN 2 ELSE 3 END, checked_at DESC, id DESC`)
      .all().map(hydrate).filter((item: any) => {
        if (item.entityType === "communication_event") {
          const event = db.prepare("SELECT metadata_json AS metadataJson FROM communication_events WHERE id=?").get(item.entityId) as any;
          try { if (JSON.parse(event?.metadataJson || "{}").isRemovedFromActiveThread === true) return false; } catch { /* keep auditable check */ }
        }
        return item.contentType !== "outreach_message" || String(item.metadata?.ruleVersion || "").startsWith("quality-gate-v3");
      });
  },
  latestForEntity(entityType: string, entityId: number, contentHash?: string) {
    const row = contentHash
      ? db.prepare(`${select} WHERE entity_type=? AND entity_id=? AND content_hash=? ORDER BY checked_at DESC, id DESC LIMIT 1`).get(entityType, entityId, contentHash)
      : db.prepare(`${select} WHERE entity_type=? AND entity_id=? ORDER BY checked_at DESC, id DESC LIMIT 1`).get(entityType, entityId);
    return row ? hydrate(row) : null;
  }
};

function hydrate(row: any) {
  return { ...row, issues: parseArray(row.issuesJson), warnings: parseArray(row.warningsJson),
    suggestions: parseArray(row.suggestionsJson), blockedReasons: parseArray(row.blockedReasonsJson),
    metadata: parseObject(row.metadataJson) };
}

function parseArray(value: string) {
  try { const parsed = JSON.parse(value || "[]"); return Array.isArray(parsed) ? parsed.map(String) : []; } catch { return []; }
}

function parseObject(value: string) {
  try { const parsed = JSON.parse(value || "{}"); return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {}; } catch { return {}; }
}
