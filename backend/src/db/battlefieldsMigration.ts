import type Database from "better-sqlite3";
import { deriveInitialStageSeed } from "../services/battlefieldLifecycle.service";

export const BATTLEFIELDS_MIGRATION_ID = "2026-08-04-battlefields-backend-foundation-v1";

export type BattlefieldsMigrationStats = {
  battlefields: number;
  openMappingIssues: number;
  mappedEvents: number;
  unmappedEvents: number;
  mappedMeetings: number;
  unmappedMeetings: number;
  mappedArtifacts: number;
  unmappedArtifacts: number;
  reviewRequiredSeeds: number;
};

type CandidateIdentity = { leadId: number; companyId: number; opportunityId: number };

export function migrateBattlefieldsFoundation(database: Database.Database): BattlefieldsMigrationStats {
  const applied = database.prepare("SELECT id FROM schema_migrations WHERE id=?").get(BATTLEFIELDS_MIGRATION_ID);
  if (!applied) {
    database.transaction(() => {
      createFoundationTables(database);
      addApprovedReferences(database);
      createFoundationIndexes(database);
      backfillBattlefields(database);
      backfillTimeline(database);
      backfillMeetings(database);
      backfillArtifacts(database);
      seedInitialStages(database);
      database.prepare("INSERT INTO schema_migrations (id) VALUES (?)").run(BATTLEFIELDS_MIGRATION_ID);
    })();
  }
  return getBattlefieldsMigrationStats(database);
}

export function getBattlefieldsMigrationStats(database: Database.Database): BattlefieldsMigrationStats {
  return {
    battlefields: count(database, "SELECT COUNT(*) AS count FROM battlefields"),
    openMappingIssues: count(database, "SELECT COUNT(*) AS count FROM battlefield_mapping_issues WHERE status='open'"),
    mappedEvents: count(database, "SELECT COUNT(*) AS count FROM communication_events WHERE battlefield_id IS NOT NULL"),
    unmappedEvents: count(database, "SELECT COUNT(*) AS count FROM communication_events WHERE battlefield_id IS NULL"),
    mappedMeetings: count(database, "SELECT COUNT(*) AS count FROM meetings WHERE battlefield_id IS NOT NULL"),
    unmappedMeetings: count(database, "SELECT COUNT(*) AS count FROM meetings WHERE battlefield_id IS NULL AND lead_id IS NOT NULL"),
    mappedArtifacts: count(database, "SELECT COUNT(*) AS count FROM sales_artifacts WHERE battlefield_id IS NOT NULL"),
    unmappedArtifacts: count(database, "SELECT COUNT(*) AS count FROM sales_artifacts WHERE battlefield_id IS NULL"),
    reviewRequiredSeeds: count(database, "SELECT COUNT(*) AS count FROM battlefields WHERE seed_review_required=1")
  };
}

function createFoundationTables(database: Database.Database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS battlefields (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE RESTRICT,
      company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
      opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE RESTRICT,
      lifecycle_stage TEXT NOT NULL DEFAULT 'Preparing'
        CHECK (lifecycle_stage IN ('Preparing','Ready for Outreach','Outreach Drafted','Sent','Awaiting Reply','Reply Received','Meeting Proposed','Meeting Scheduled','Meeting Held','Follow-up','Proposal Drafted','Proposal Sent','Negotiation','Won','Lost','Nurture')),
      language TEXT NOT NULL DEFAULT 'English',
      pinned INTEGER NOT NULL DEFAULT 0 CHECK (pinned IN (0,1)),
      meeting_readiness TEXT NOT NULL DEFAULT 'brief_not_started'
        CHECK (meeting_readiness IN ('brief_not_started','brief_drafted','brief_reviewed','ready')),
      post_meeting_readiness TEXT NOT NULL DEFAULT ''
        CHECK (post_meeting_readiness IN ('','summary_needed','summary_drafted','summary_reviewed','follow_up_needed','follow_up_drafted','follow_up_sent','proposal_recommended','proposal_drafted','proposal_sent')),
      closed_at TEXT DEFAULT '',
      close_reason TEXT NOT NULL DEFAULT '',
      initial_stage_seed_source TEXT NOT NULL DEFAULT '',
      initial_stage_seed_reason TEXT NOT NULL DEFAULT '',
      initial_stage_evidence_json TEXT NOT NULL DEFAULT '[]',
      seed_review_required INTEGER NOT NULL DEFAULT 0 CHECK (seed_review_required IN (0,1)),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(lead_id, company_id, opportunity_id)
    );

    CREATE TABLE IF NOT EXISTS battlefield_mapping_issues (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mapping_key TEXT NOT NULL UNIQUE,
      entity_type TEXT NOT NULL,
      entity_id INTEGER NOT NULL,
      ambiguity_reason TEXT NOT NULL,
      candidate_identities_json TEXT NOT NULL DEFAULT '[]',
      source_references_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved','ignored','deferred')),
      selected_resolution_json TEXT NOT NULL DEFAULT '{}',
      resolved_by TEXT NOT NULL DEFAULT '',
      resolved_at TEXT DEFAULT '',
      audit_metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS action_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      battlefield_id INTEGER NOT NULL REFERENCES battlefields(id) ON DELETE RESTRICT,
      action_category TEXT NOT NULL,
      request_type TEXT NOT NULL,
      target_entity_type TEXT NOT NULL,
      target_entity_id INTEGER NOT NULL,
      confirmation_level TEXT NOT NULL
        CHECK (confirmation_level IN ('none','one_click','strong','external_mutation')),
      proposed_payload_json TEXT NOT NULL DEFAULT '{}',
      approved_payload_json TEXT NOT NULL DEFAULT '{}',
      suggestion_reason TEXT NOT NULL DEFAULT '',
      source_event_id INTEGER REFERENCES communication_events(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'proposed'
        CHECK (status IN ('proposed','edited','confirmed','executing','completed','ignored','failed','cancelled')),
      created_by TEXT NOT NULL DEFAULT 'local_user',
      confirmed_by TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      confirmed_at TEXT DEFAULT '',
      executed_at TEXT DEFAULT '',
      resolved_at TEXT DEFAULT '',
      failure_code TEXT NOT NULL DEFAULT '',
      failure_message TEXT NOT NULL DEFAULT '',
      idempotency_key TEXT NOT NULL UNIQUE,
      expires_at TEXT DEFAULT '',
      metadata_json TEXT NOT NULL DEFAULT '{}'
    );
  `);
}

function addApprovedReferences(database: Database.Database) {
  addColumn(database, "communication_events", "battlefield_id", "INTEGER REFERENCES battlefields(id) ON DELETE SET NULL");
  addColumn(database, "communication_events", "action_request_id", "INTEGER REFERENCES action_requests(id) ON DELETE SET NULL");
  addColumn(database, "communication_events", "artifact_id", "INTEGER REFERENCES sales_artifacts(id) ON DELETE SET NULL");
  addColumn(database, "meetings", "battlefield_id", "INTEGER REFERENCES battlefields(id) ON DELETE SET NULL");

  addColumn(database, "sales_artifacts", "battlefield_id", "INTEGER REFERENCES battlefields(id) ON DELETE SET NULL");
  addColumn(database, "sales_artifacts", "current_version_id", "INTEGER REFERENCES artifact_versions(id) ON DELETE SET NULL");
  addColumn(database, "sales_artifacts", "content_format", "TEXT NOT NULL DEFAULT 'markdown_legacy' CHECK (content_format IN ('plain_text','structured_blocks','rich_text','markdown_legacy'))");
  addColumn(database, "sales_artifacts", "latest_quality_check_id", "INTEGER REFERENCES content_quality_checks(id) ON DELETE SET NULL");
  addColumn(database, "sales_artifacts", "quality_status_cache", "TEXT NOT NULL DEFAULT 'not_checked' CHECK (quality_status_cache IN ('passed','warning','blocked','not_checked'))");

  addColumn(database, "artifact_versions", "parent_version_id", "INTEGER REFERENCES artifact_versions(id) ON DELETE SET NULL");
  addColumn(database, "artifact_versions", "trigger_reason", "TEXT NOT NULL DEFAULT 'legacy'");
  addColumn(database, "artifact_versions", "user_instruction", "TEXT NOT NULL DEFAULT ''");
  addColumn(database, "artifact_versions", "model_used", "TEXT NOT NULL DEFAULT ''");
  addColumn(database, "artifact_versions", "created_by", "TEXT NOT NULL DEFAULT 'legacy'");
  addColumn(database, "artifact_versions", "content_format", "TEXT NOT NULL DEFAULT 'markdown_legacy' CHECK (content_format IN ('plain_text','structured_blocks','rich_text','markdown_legacy'))");
  addColumn(database, "artifact_versions", "confidence_json", "TEXT NOT NULL DEFAULT '{}'");
  addColumn(database, "artifact_versions", "latest_quality_check_id", "INTEGER REFERENCES content_quality_checks(id) ON DELETE SET NULL");

  database.exec(`
    UPDATE sales_artifacts
      SET current_version_id=(
        SELECT v.id FROM artifact_versions v
        WHERE v.artifact_id=sales_artifacts.id
        ORDER BY v.version_number DESC, v.id DESC LIMIT 1
      )
      WHERE current_version_id IS NULL
        AND EXISTS (SELECT 1 FROM artifact_versions v WHERE v.artifact_id=sales_artifacts.id);
  `);
}

function createFoundationIndexes(database: Database.Database) {
  database.exec(`
    CREATE INDEX IF NOT EXISTS idx_battlefields_lead ON battlefields(lead_id, updated_at DESC, id DESC);
    CREATE INDEX IF NOT EXISTS idx_battlefields_company ON battlefields(company_id, updated_at DESC, id DESC);
    CREATE INDEX IF NOT EXISTS idx_battlefields_opportunity ON battlefields(opportunity_id, updated_at DESC, id DESC);
    CREATE INDEX IF NOT EXISTS idx_battlefields_pinned ON battlefields(pinned, updated_at DESC, id DESC);
    CREATE INDEX IF NOT EXISTS idx_battlefields_stage ON battlefields(lifecycle_stage, updated_at DESC, id DESC);
    CREATE INDEX IF NOT EXISTS idx_battlefield_mapping_status ON battlefield_mapping_issues(status, entity_type, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_battlefield_mapping_entity ON battlefield_mapping_issues(entity_type, entity_id);
    CREATE INDEX IF NOT EXISTS idx_action_requests_battlefield ON action_requests(battlefield_id, status, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_action_requests_target ON action_requests(target_entity_type, target_entity_id, status);
    CREATE INDEX IF NOT EXISTS idx_action_requests_source_event ON action_requests(source_event_id);
    CREATE INDEX IF NOT EXISTS idx_communication_events_battlefield_time ON communication_events(battlefield_id, created_at DESC, id DESC);
    CREATE INDEX IF NOT EXISTS idx_communication_events_action_request ON communication_events(action_request_id);
    CREATE INDEX IF NOT EXISTS idx_communication_events_artifact ON communication_events(artifact_id);
    CREATE INDEX IF NOT EXISTS idx_meetings_battlefield ON meetings(battlefield_id, starts_at DESC, id DESC);
    CREATE INDEX IF NOT EXISTS idx_sales_artifacts_battlefield ON sales_artifacts(battlefield_id, updated_at DESC, id DESC);
    CREATE INDEX IF NOT EXISTS idx_sales_artifacts_current_version ON sales_artifacts(current_version_id);
    CREATE INDEX IF NOT EXISTS idx_sales_artifacts_quality ON sales_artifacts(latest_quality_check_id, quality_status_cache);
    CREATE INDEX IF NOT EXISTS idx_artifact_versions_parent ON artifact_versions(parent_version_id);
    CREATE INDEX IF NOT EXISTS idx_artifact_versions_quality ON artifact_versions(latest_quality_check_id);
  `);
}

function backfillBattlefields(database: Database.Database) {
  const leads = database.prepare("SELECT id FROM leads ORDER BY id").all() as Array<{ id: number }>;
  const insert = database.prepare(`INSERT INTO battlefields (lead_id, company_id, opportunity_id)
    VALUES (?, ?, ?) ON CONFLICT(lead_id, company_id, opportunity_id) DO NOTHING`);
  for (const lead of leads) {
    const candidates = candidateIdentitiesForLead(database, lead.id);
    if (candidates.length === 1) {
      const candidate = candidates[0];
      insert.run(candidate.leadId, candidate.companyId, candidate.opportunityId);
    } else {
      createMappingIssue(database, "lead", lead.id,
        candidates.length === 0 ? "no_unambiguous_opportunity" : "multiple_valid_opportunities",
        candidates, [{ table: "opportunity_leads", leadId: lead.id }]);
    }
  }
}

function backfillTimeline(database: Database.Database) {
  const events = database.prepare(`SELECT id, lead_id AS leadId, company_id AS companyId, metadata_json AS metadataJson
    FROM communication_events WHERE battlefield_id IS NULL ORDER BY id`).all() as any[];
  for (const event of events) {
    const metadata = parseObject(event.metadataJson);
    const explicitOpportunityId = positiveInteger(metadata.opportunityId ?? metadata.opportunity_id);
    const candidates = battlefieldCandidates(database, event.leadId, event.companyId, explicitOpportunityId);
    if (candidates.length === 1) {
      database.prepare("UPDATE communication_events SET battlefield_id=? WHERE id=? AND battlefield_id IS NULL")
        .run(candidates[0].id, event.id);
    } else {
      createMappingIssue(database, "communication_event", event.id,
        candidates.length === 0 ? "no_valid_battlefield_candidate" : "multiple_battlefield_candidates",
        candidates.map(toIdentity), [{ table: "communication_events", id: event.id }]);
    }
  }
}

function backfillMeetings(database: Database.Database) {
  const meetings = database.prepare(`SELECT id, lead_id AS leadId, company_id AS companyId
    FROM meetings WHERE battlefield_id IS NULL AND lead_id IS NOT NULL ORDER BY id`).all() as any[];
  for (const meeting of meetings) {
    const eventMatches = database.prepare(`SELECT DISTINCT ce.battlefield_id AS id
      FROM meeting_source_events mse JOIN communication_events ce ON ce.id=mse.communication_event_id
      WHERE mse.meeting_id=? AND ce.battlefield_id IS NOT NULL`).all(meeting.id) as Array<{ id: number }>;
    const candidates = eventMatches.length
      ? eventMatches.map((row) => battlefieldById(database, row.id)).filter(Boolean) as any[]
      : battlefieldCandidates(database, meeting.leadId, meeting.companyId);
    if (candidates.length === 1) {
      database.prepare("UPDATE meetings SET battlefield_id=? WHERE id=? AND battlefield_id IS NULL").run(candidates[0].id, meeting.id);
    } else {
      createMappingIssue(database, "meeting", meeting.id,
        candidates.length === 0 ? "no_valid_battlefield_candidate" : "multiple_battlefield_candidates",
        candidates.map(toIdentity), [{ table: "meetings", id: meeting.id }]);
    }
  }
}

function backfillArtifacts(database: Database.Database) {
  const artifacts = database.prepare(`SELECT id, lead_id AS leadId, company_id AS companyId,
    meeting_id AS meetingId, source_event_id AS sourceEventId
    FROM sales_artifacts WHERE battlefield_id IS NULL ORDER BY id`).all() as any[];
  for (const artifact of artifacts) {
    const directIds = new Set<number>();
    if (artifact.sourceEventId) {
      const event = database.prepare("SELECT battlefield_id AS id FROM communication_events WHERE id=? AND battlefield_id IS NOT NULL")
        .get(artifact.sourceEventId) as { id: number } | undefined;
      if (event) directIds.add(event.id);
    }
    if (artifact.meetingId) {
      const meeting = database.prepare("SELECT battlefield_id AS id FROM meetings WHERE id=? AND battlefield_id IS NOT NULL")
        .get(artifact.meetingId) as { id: number } | undefined;
      if (meeting) directIds.add(meeting.id);
    }
    const candidates = directIds.size
      ? [...directIds].map((id) => battlefieldById(database, id)).filter(Boolean) as any[]
      : artifact.leadId ? battlefieldCandidates(database, artifact.leadId, artifact.companyId) : [];
    if (candidates.length === 1) {
      database.prepare("UPDATE sales_artifacts SET battlefield_id=? WHERE id=? AND battlefield_id IS NULL")
        .run(candidates[0].id, artifact.id);
      database.prepare("UPDATE communication_events SET artifact_id=? WHERE id=? AND artifact_id IS NULL")
        .run(artifact.id, artifact.sourceEventId || -1);
    } else {
      createMappingIssue(database, "sales_artifact", artifact.id,
        candidates.length === 0 ? "no_valid_battlefield_candidate" : "multiple_battlefield_candidates",
        candidates.map(toIdentity), [{ table: "sales_artifacts", id: artifact.id }]);
    }
  }
}

function seedInitialStages(database: Database.Database) {
  const battlefields = database.prepare(`SELECT id, lead_id AS leadId, company_id AS companyId
    FROM battlefields WHERE initial_stage_seed_source='' ORDER BY id`).all() as any[];
  for (const battlefield of battlefields) {
    const lead = database.prepare(`SELECT id, phone, email, linkedin_url AS linkedinUrl, platform, msg
      FROM leads WHERE id=?`).get(battlefield.leadId) as any;
    const rows = database.prepare(`SELECT id, type, channel, status, direction, created_at AS createdAt,
      sent_at AS sentAt, metadata_json AS metadataJson, is_current_draft AS isCurrentDraft,
      requires_response AS requiresResponse FROM communication_events
      WHERE battlefield_id=? ORDER BY created_at DESC, id DESC`).all(battlefield.id) as any[];
    const events = rows.map((row) => ({ ...row, metadata: parseObject(row.metadataJson),
      isCurrentDraft: Boolean(row.isCurrentDraft), requiresResponse: Boolean(row.requiresResponse),
      isRemovedFromActiveThread: parseObject(row.metadataJson).isRemovedFromActiveThread === true }));
    const seed = deriveInitialStageSeed(lead || {}, events);
    database.prepare(`UPDATE battlefields SET lifecycle_stage=?, initial_stage_seed_source=?,
      initial_stage_seed_reason=?, initial_stage_evidence_json=?, seed_review_required=?, updated_at=CURRENT_TIMESTAMP
      WHERE id=?`).run(seed.stage, seed.source, seed.reason, JSON.stringify(seed.evidenceEventIds), seed.requiresReview ? 1 : 0, battlefield.id);
    if (seed.requiresReview) {
      createMappingIssue(database, "battlefield_stage", battlefield.id, "initial_stage_requires_review", [
        { leadId: battlefield.leadId, companyId: battlefield.companyId,
          opportunityId: Number((battlefieldById(database, battlefield.id) as any)?.opportunityId || 0) }
      ], [{ eventIds: seed.evidenceEventIds, derivedStage: seed.stage, reason: seed.reason }]);
    }
    database.prepare(`INSERT INTO communication_events (
      lead_id, company_id, battlefield_id, type, channel, direction, status, summary, source,
      metadata_json, next_action, created_at, updated_at
    ) SELECT ?, ?, ?, 'battlefield_stage_initialized', 'internal', 'internal', 'recorded', ?,
      'battlefields_migration', ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      WHERE NOT EXISTS (SELECT 1 FROM communication_events
        WHERE battlefield_id=? AND type='battlefield_stage_initialized' AND source='battlefields_migration')`)
      .run(battlefield.leadId, battlefield.companyId, battlefield.id,
        `BattleField lifecycle initialized as ${seed.stage}`,
        JSON.stringify({ stage: seed.stage, source: seed.source, reason: seed.reason,
          evidenceEventIds: seed.evidenceEventIds, requiresReview: seed.requiresReview }),
        seed.requiresReview ? "Review the initial BattleField stage" : "Review BattleField context",
        battlefield.id);
  }
}

function candidateIdentitiesForLead(database: Database.Database, leadId: number): CandidateIdentity[] {
  return database.prepare(`SELECT ol.lead_id AS leadId, o.company_id AS companyId, o.id AS opportunityId
    FROM opportunity_leads ol
    JOIN opportunities o ON o.id=ol.opportunity_id
    JOIN companies c ON c.id=o.company_id
    JOIN leads l ON l.id=ol.lead_id
    WHERE ol.lead_id=? AND o.company_id IS NOT NULL
    ORDER BY o.id`).all(leadId) as CandidateIdentity[];
}

function battlefieldCandidates(database: Database.Database, leadId: number, companyId?: number | null, opportunityId?: number | null) {
  const conditions = ["lead_id=@leadId"];
  const params: Record<string, number> = { leadId };
  if (companyId) { conditions.push("company_id=@companyId"); params.companyId = Number(companyId); }
  if (opportunityId) { conditions.push("opportunity_id=@opportunityId"); params.opportunityId = Number(opportunityId); }
  return database.prepare(`SELECT id, lead_id AS leadId, company_id AS companyId, opportunity_id AS opportunityId
    FROM battlefields WHERE ${conditions.join(" AND ")} ORDER BY id`).all(params) as Array<CandidateIdentity & { id: number }>;
}

function battlefieldById(database: Database.Database, id: number) {
  return database.prepare(`SELECT id, lead_id AS leadId, company_id AS companyId, opportunity_id AS opportunityId
    FROM battlefields WHERE id=?`).get(id) as (CandidateIdentity & { id: number }) | undefined;
}

function createMappingIssue(database: Database.Database, entityType: string, entityId: number, reason: string,
  candidates: CandidateIdentity[], sourceReferences: unknown[]) {
  const key = `${entityType}:${entityId}:${reason}`;
  database.prepare(`INSERT INTO battlefield_mapping_issues (
    mapping_key, entity_type, entity_id, ambiguity_reason, candidate_identities_json,
    source_references_json, audit_metadata_json
  ) VALUES (?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(mapping_key) DO UPDATE SET updated_at=CURRENT_TIMESTAMP`)
    .run(key, entityType, entityId, reason, JSON.stringify(candidates), JSON.stringify(sourceReferences),
      JSON.stringify({ source: "phase51c_migration", migrationId: BATTLEFIELDS_MIGRATION_ID }));
}

function addColumn(database: Database.Database, table: string, column: string, definition: string) {
  const columns = database.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!columns.some((item) => item.name === column)) database.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}

function count(database: Database.Database, sql: string) {
  return Number((database.prepare(sql).get() as { count: number }).count || 0);
}

function positiveInteger(value: unknown) {
  const number = Number(value || 0);
  return Number.isInteger(number) && number > 0 ? number : null;
}

function parseObject(value: unknown): Record<string, any> {
  try {
    const parsed = JSON.parse(String(value || "{}"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function toIdentity(value: CandidateIdentity) {
  return { leadId: value.leadId, companyId: value.companyId, opportunityId: value.opportunityId };
}
