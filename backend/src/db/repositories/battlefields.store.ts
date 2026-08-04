import type Database from "better-sqlite3";
import { createHash } from "node:crypto";
import type { BattleFieldLifecycleStage } from "../../services/battlefieldLifecycle.service";

export class BattleFieldStoreError extends Error {
  constructor(public readonly code: "NOT_FOUND" | "RELATIONSHIP_INVALID" | "CONFLICT", message: string) {
    super(message);
    this.name = "BattleFieldStoreError";
  }
}

export type CreateBattleFieldIdentity = {
  leadId: number;
  companyId: number;
  opportunityId: number;
  language?: string;
};

const battlefieldSelect = `SELECT b.id, b.lead_id AS leadId, b.company_id AS companyId,
  b.opportunity_id AS opportunityId, b.lifecycle_stage AS lifecycleStage, b.language,
  b.pinned, b.meeting_readiness AS meetingReadiness,
  b.post_meeting_readiness AS postMeetingReadiness, b.closed_at AS closedAt,
  b.close_reason AS closeReason, b.initial_stage_seed_source AS initialStageSeedSource,
  b.initial_stage_seed_reason AS initialStageSeedReason,
  b.seed_review_required AS seedReviewRequired, b.created_at AS createdAt,
  b.updated_at AS updatedAt, l.name AS leadName, c.name AS companyName,
  o.title AS opportunityTitle, o.stage AS opportunityCommercialStage,
  (SELECT MAX(ce.created_at) FROM communication_events ce WHERE ce.battlefield_id=b.id) AS lastActivityAt
  FROM battlefields b
  JOIN leads l ON l.id=b.lead_id
  JOIN companies c ON c.id=b.company_id
  JOIN opportunities o ON o.id=b.opportunity_id`;

export function createBattlefieldsStore(database: Database.Database) {
  const getById = (id: number) => {
    const row = database.prepare(`${battlefieldSelect} WHERE b.id=?`).get(id);
    return row ? hydrateBattlefield(row) : null;
  };

  return {
    getById,

    getByIdentity(leadId: number, companyId: number, opportunityId: number) {
      const row = database.prepare(`${battlefieldSelect}
        WHERE b.lead_id=? AND b.company_id=? AND b.opportunity_id=?`).get(leadId, companyId, opportunityId);
      return row ? hydrateBattlefield(row) : null;
    },

    createFromIdentity(input: CreateBattleFieldIdentity) {
      validateIdentity(database, input);
      const existing = this.getByIdentity(input.leadId, input.companyId, input.opportunityId);
      if (existing) return { battlefield: existing, created: false };
      try {
        const result = database.prepare(`INSERT INTO battlefields
          (lead_id, company_id, opportunity_id, lifecycle_stage, language,
           initial_stage_seed_source, initial_stage_seed_reason, initial_stage_evidence_json)
          VALUES (?, ?, ?, 'Preparing', ?, 'explicit_creation',
            'Created from a user-selected and validated full identity.', '[]')`)
          .run(input.leadId, input.companyId, input.opportunityId, input.language || "English");
        return { battlefield: getById(Number(result.lastInsertRowid)), created: true };
      } catch (error) {
        const concurrent = this.getByIdentity(input.leadId, input.companyId, input.opportunityId);
        if (concurrent) return { battlefield: concurrent, created: false };
        throw error;
      }
    },

    list(filters: { leadId?: number; companyId?: number; opportunityId?: number; pinned?: boolean; limit?: number } = {}) {
      const clauses: string[] = [];
      const params: Record<string, number> = {};
      if (filters.leadId) { clauses.push("b.lead_id=@leadId"); params.leadId = filters.leadId; }
      if (filters.companyId) { clauses.push("b.company_id=@companyId"); params.companyId = filters.companyId; }
      if (filters.opportunityId) { clauses.push("b.opportunity_id=@opportunityId"); params.opportunityId = filters.opportunityId; }
      if (filters.pinned !== undefined) { clauses.push("b.pinned=@pinned"); params.pinned = filters.pinned ? 1 : 0; }
      const limit = Math.min(Math.max(Number(filters.limit || 100), 1), 250);
      const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
      return database.prepare(`${battlefieldSelect} ${where}
        ORDER BY COALESCE(lastActivityAt, b.updated_at) DESC, b.id DESC LIMIT ${limit}`)
        .all(params).map(hydrateBattlefield);
    },

    listByLead(leadId: number) { return this.list({ leadId }); },
    listByCompany(companyId: number) { return this.list({ companyId }); },
    listByOpportunity(opportunityId: number) { return this.list({ opportunityId }); },
    listPinned() { return this.list({ pinned: true }); },
    listRecent(limit = 30) { return this.list({ limit }); },

    getContext(id: number) {
      const battlefield = getById(id);
      if (!battlefield) return null;
      const lead = database.prepare(`SELECT id, name, job_title AS jobTitle, email, phone,
        linkedin_url AS linkedinUrl, status FROM leads WHERE id=?`).get(battlefield.leadId);
      const company = database.prepare(`SELECT id, name, website, domain, linkedin_url AS linkedinUrl,
        country, city, industry, status FROM companies WHERE id=?`).get(battlefield.companyId);
      const opportunity = database.prepare(`SELECT id, company_id AS companyId, title, description,
        stage AS commercialStage, status, estimated_value AS estimatedValue, currency, confidence
        FROM opportunities WHERE id=?`).get(battlefield.opportunityId);
      const relatedBattlefields = this.listByCompany(battlefield.companyId)
        .filter((item: any) => item.id !== id).slice(0, 20);
      return { battlefield, lead, company, opportunity, relatedBattlefields };
    },

    getTimeline(id: number) {
      return database.prepare(`SELECT id, battlefield_id AS battlefieldId,
        action_request_id AS actionRequestId, artifact_id AS artifactId,
        type, channel, direction, status, subject, body, summary, source,
        sent_at AS sentAt, requires_response AS requiresResponse,
        next_action AS nextAction, created_at AS createdAt, updated_at AS updatedAt
        FROM communication_events WHERE battlefield_id=?
        ORDER BY created_at DESC, id DESC`).all(id).map((row: any) => ({
          ...row,
          requiresResponse: Boolean(row.requiresResponse)
        }));
    },

    listLifecycleEvents(id: number) {
      return database.prepare(`SELECT id, type, channel, direction, status,
        created_at AS createdAt, sent_at AS sentAt, metadata_json AS metadataJson,
        is_current_draft AS isCurrentDraft, requires_response AS requiresResponse
        FROM communication_events WHERE battlefield_id=? ORDER BY created_at DESC, id DESC`).all(id)
        .map((row: any) => {
          const metadata = parseObject(row.metadataJson);
          return { ...row, metadata, isCurrentDraft: Boolean(row.isCurrentDraft),
            requiresResponse: Boolean(row.requiresResponse),
            isRemovedFromActiveThread: metadata.isRemovedFromActiveThread === true };
        });
    },

    getLifecycleLead(id: number) {
      return database.prepare(`SELECT l.id, l.phone, l.email, l.linkedin_url AS linkedinUrl,
        l.platform, l.msg, p.snapshot AS p3Snapshot, p.card AS p3Card,
        COALESCE(cb.snapshot, legacy.snapshot, '') AS b3Snapshot,
        COALESCE(cb.card, legacy.card, '') AS b3Card,
        lead_fit.offer AS inofitOffer, company_fit.offer AS companyInofitOffer
        FROM battlefields b JOIN leads l ON l.id=b.lead_id
        LEFT JOIN p3_analysis p ON p.lead_id=l.id
        LEFT JOIN b3_profiles cb ON cb.company_id=b.company_id
        LEFT JOIN b3_analysis legacy ON legacy.lead_id=l.id
        LEFT JOIN inofit_offers lead_fit ON lead_fit.id=(SELECT id FROM inofit_offers
          WHERE scope_type='lead_entry' AND lead_id=l.id ORDER BY updated_at DESC, id DESC LIMIT 1)
        LEFT JOIN inofit_offers company_fit ON company_fit.id=(SELECT id FROM inofit_offers
          WHERE scope_type='company' AND company_id=b.company_id ORDER BY updated_at DESC, id DESC LIMIT 1)
        WHERE b.id=?`).get(id);
    },

    listActionRequests(id: number) {
      return database.prepare(`SELECT * FROM action_requests WHERE battlefield_id=?
        ORDER BY created_at DESC, id DESC`).all(id).map(hydrateActionRequest);
    },

    getActionRequest(id: number) {
      const row = database.prepare("SELECT * FROM action_requests WHERE id=?").get(id);
      return row ? hydrateActionRequest(row) : null;
    },

    listMappingIssues(status?: string) {
      const rows = status
        ? database.prepare(`SELECT * FROM battlefield_mapping_issues WHERE status=? ORDER BY created_at DESC, id DESC`).all(status)
        : database.prepare(`SELECT * FROM battlefield_mapping_issues ORDER BY created_at DESC, id DESC`).all();
      return rows.map(hydrateMappingIssue);
    },

    getMappingIssue(id: number) {
      const row = database.prepare("SELECT * FROM battlefield_mapping_issues WHERE id=?").get(id);
      return row ? hydrateMappingIssue(row) : null;
    },

    database
  };
}

function validateIdentity(database: Database.Database, input: CreateBattleFieldIdentity) {
  if (!database.prepare("SELECT id FROM leads WHERE id=?").get(input.leadId)) {
    throw new BattleFieldStoreError("NOT_FOUND", "Lead not found.");
  }
  if (!database.prepare("SELECT id FROM companies WHERE id=?").get(input.companyId)) {
    throw new BattleFieldStoreError("NOT_FOUND", "Company not found.");
  }
  const opportunity = database.prepare("SELECT id, company_id AS companyId FROM opportunities WHERE id=?")
    .get(input.opportunityId) as { id: number; companyId: number | null } | undefined;
  if (!opportunity) throw new BattleFieldStoreError("NOT_FOUND", "Opportunity not found.");
  if (Number(opportunity.companyId || 0) !== input.companyId) {
    throw new BattleFieldStoreError("RELATIONSHIP_INVALID", "Opportunity does not belong to the selected Company.");
  }
  const linked = database.prepare(`SELECT 1 FROM opportunity_leads WHERE opportunity_id=? AND lead_id=?`)
    .get(input.opportunityId, input.leadId);
  if (!linked) {
    throw new BattleFieldStoreError("RELATIONSHIP_INVALID", "Lead is not explicitly linked to the selected Opportunity.");
  }
}

function hydrateBattlefield(value: any) {
  return { ...value, pinned: Boolean(value.pinned), seedReviewRequired: Boolean(value.seedReviewRequired) };
}

function hydrateActionRequest(value: any) {
  return {
    id: value.id,
    battlefieldId: value.battlefield_id,
    actionCategory: value.action_category,
    requestType: value.request_type,
    targetEntityType: value.target_entity_type,
    targetEntityId: value.target_entity_id,
    confirmationLevel: value.confirmation_level,
    proposedPayload: parseObject(value.proposed_payload_json),
    approvedPayload: parseObject(value.approved_payload_json),
    suggestionReason: value.suggestion_reason,
    sourceEventId: value.source_event_id,
    status: value.status,
    createdBy: value.created_by,
    confirmedBy: value.confirmed_by,
    createdAt: value.created_at,
    confirmedAt: value.confirmed_at,
    executedAt: value.executed_at,
    resolvedAt: value.resolved_at,
    failureCode: value.failure_code,
    failureMessage: value.failure_message,
    idempotencyKey: value.idempotency_key,
    expiresAt: value.expires_at,
    metadata: parseObject(value.metadata_json)
  };
}

function hydrateMappingIssue(value: any) {
  const candidateIdentities = parseArray(value.candidate_identities_json);
  return {
    id: value.id,
    mappingKey: value.mapping_key,
    entityType: value.entity_type,
    entityId: value.entity_id,
    ambiguityReason: value.ambiguity_reason,
    candidateIdentities,
    candidateSetHash: createHash("sha256").update(JSON.stringify(candidateIdentities)).digest("hex"),
    sourceReferences: parseArray(value.source_references_json),
    status: value.status,
    selectedResolution: parseObject(value.selected_resolution_json),
    resolvedBy: value.resolved_by,
    resolvedAt: value.resolved_at,
    auditMetadata: parseObject(value.audit_metadata_json),
    createdAt: value.created_at,
    updatedAt: value.updated_at
  };
}

function parseObject(value: unknown): Record<string, any> {
  try {
    const parsed = JSON.parse(String(value || "{}"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch { return {}; }
}

function parseArray(value: unknown): unknown[] {
  try {
    const parsed = JSON.parse(String(value || "[]"));
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

export type BattlefieldsStore = ReturnType<typeof createBattlefieldsStore>;
export type BattleFieldRecord = NonNullable<ReturnType<BattlefieldsStore["getById"]>> & {
  lifecycleStage: BattleFieldLifecycleStage;
};
