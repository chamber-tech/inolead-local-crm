import { db } from "../../db";

export type CommunicationEventInput = {
  leadId: number;
  companyId?: number | null;
  battlefieldId?: number | null;
  actionRequestId?: number | null;
  artifactId?: number | null;
  type: string;
  channel?: string;
  direction?: "inbound" | "outbound" | "internal";
  status?: string;
  subject?: string;
  body?: string;
  summary?: string;
  source?: string;
  metadata?: Record<string, unknown>;
  sentAt?: string;
  replyToEventId?: number | null;
  replacedEventId?: number | null;
  isCurrentDraft?: boolean;
  requiresResponse?: boolean;
  nextAction?: string;
  qualityOverride?: boolean;
  qualityOverrideAcknowledgement?: string;
  clientOccurredAt?: string;
  clientTimeZone?: string;
  clientUtcOffsetMinutes?: number;
};

export type CommunicationCorrectionMetadata = {
  isRemovedFromActiveThread?: boolean;
  removedAt?: string;
  removedReason?: string;
  removedByUser?: boolean;
  restoredAt?: string;
  restoredByUser?: boolean;
  editedAt?: string;
  editReason?: string;
  correctionType?: string;
  originalContentSnapshot?: Record<string, unknown>;
  correctionHistory?: Array<Record<string, unknown>>;
  statusBeforeRemoval?: string;
  wasCurrentDraftBeforeRemoval?: boolean;
  requiresResponseBeforeRemoval?: boolean;
};

const select = `SELECT id, lead_id AS leadId, company_id AS companyId,
  battlefield_id AS battlefieldId, action_request_id AS actionRequestId, artifact_id AS artifactId,
  type, channel, direction,
  status, subject, body, summary, source, metadata_json AS metadataJson, sent_at AS sentAt,
  reply_to_event_id AS replyToEventId, replaced_event_id AS replacedEventId,
  is_current_draft AS isCurrentDraft, requires_response AS requiresResponse,
  next_action AS nextAction, created_at AS createdAt, updated_at AS updatedAt
  FROM communication_events`;

export const communicationEventsRepo = {
  listForLead(leadId: number) {
    return db.prepare(`${select} WHERE lead_id=? ORDER BY created_at DESC, id DESC`).all(leadId).map(hydrate);
  },
  listActiveForLead(leadId: number) {
    return this.listForLead(leadId).filter((event: any) => !event.isRemovedFromActiveThread);
  },
  listRemovedForLead(leadId: number) {
    return this.listForLead(leadId).filter((event: any) => event.isRemovedFromActiveThread);
  },
  get(id: number) {
    const row = db.prepare(`${select} WHERE id=?`).get(id);
    return row ? hydrate(row) : null;
  },
  create(input: CommunicationEventInput) {
    if (input.isCurrentDraft) {
      db.prepare("UPDATE communication_events SET is_current_draft=0, updated_at=CURRENT_TIMESTAMP WHERE lead_id=? AND type=? AND channel=?")
        .run(input.leadId, input.type, input.channel || "");
    }
    const result = db.prepare(`INSERT INTO communication_events (
      lead_id, company_id, battlefield_id, action_request_id, artifact_id,
      type, channel, direction, status, subject, body, summary, source,
      metadata_json, sent_at, reply_to_event_id, replaced_event_id, is_current_draft,
      requires_response, next_action
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(input.leadId, input.companyId || null, input.battlefieldId || null,
        input.actionRequestId || null, input.artifactId || null,
        input.type, input.channel || "", input.direction || "internal",
        input.status || "recorded", input.subject || "", input.body || "", input.summary || "",
        input.source || "manual", JSON.stringify(input.metadata || {}), input.sentAt || "",
        input.replyToEventId || null, input.replacedEventId || null, input.isCurrentDraft ? 1 : 0,
        input.requiresResponse ? 1 : 0, input.nextAction || "");
    return this.get(Number(result.lastInsertRowid));
  },
  update(id: number, input: Partial<CommunicationEventInput>) {
    const current = this.get(id) as any;
    if (!current) return null;
    const merged = { ...current, ...input };
    if (input.isCurrentDraft) {
      db.prepare("UPDATE communication_events SET is_current_draft=0, updated_at=CURRENT_TIMESTAMP WHERE lead_id=? AND type=? AND channel=? AND id!=?")
        .run(current.leadId, merged.type, merged.channel || "", id);
    }
    db.prepare(`UPDATE communication_events SET battlefield_id=?, action_request_id=?, artifact_id=?,
      type=?, channel=?, direction=?, status=?, subject=?, body=?,
      summary=?, source=?, metadata_json=?, sent_at=?, reply_to_event_id=?, replaced_event_id=?,
      is_current_draft=?, requires_response=?, next_action=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`)
      .run(merged.battlefieldId || null, merged.actionRequestId || null, merged.artifactId || null,
        merged.type, merged.channel || "", merged.direction || "internal", merged.status || "recorded",
        merged.subject || "", merged.body || "", merged.summary || "", merged.source || "manual",
        JSON.stringify(input.metadata ?? current.metadata ?? {}), merged.sentAt || "", merged.replyToEventId || null,
        merged.replacedEventId || null, merged.isCurrentDraft ? 1 : 0, merged.requiresResponse ? 1 : 0,
        merged.nextAction || "", id);
    return this.get(id);
  }
};

function hydrate(row: any) {
  let metadata: Record<string, unknown> = {};
  try { metadata = JSON.parse(row.metadataJson || "{}"); } catch { metadata = {}; }
  return { ...row, isCurrentDraft: Boolean(row.isCurrentDraft), requiresResponse: Boolean(row.requiresResponse), metadata,
    isRemovedFromActiveThread: metadata.isRemovedFromActiveThread === true,
    editedAt: typeof metadata.editedAt === "string" ? metadata.editedAt : undefined,
    correctionType: typeof metadata.correctionType === "string" ? metadata.correctionType : undefined };
}
