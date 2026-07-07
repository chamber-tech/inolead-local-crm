import { db } from "../../db";

export type NotificationStateStatus = "active" | "read" | "dismissed" | "snoozed" | "resolved" | "expired";

export type NotificationState = {
  notificationKey: string;
  entityType: string;
  entityId: number | null;
  status: NotificationStateStatus;
  snoozedUntil: string;
  dismissedAt: string;
  metadata: Record<string, unknown>;
};

const select = `SELECT notification_key AS notificationKey, entity_type AS entityType,
  entity_id AS entityId, status, snoozed_until AS snoozedUntil, dismissed_at AS dismissedAt,
  metadata_json AS metadataJson FROM notification_states`;

export const notificationStatesRepo = {
  list(): NotificationState[] {
    return db.prepare(select).all().map(mapState);
  },
  get(key: string): NotificationState | null {
    const row = db.prepare(`${select} WHERE notification_key=?`).get(key);
    return row ? mapState(row) : null;
  },
  setStatus(key: string, input: { status: NotificationStateStatus; entityType?: string; entityId?: number | null; snoozedUntil?: string; metadata?: Record<string, unknown> }) {
    const dismissedAt = input.status === "dismissed" ? new Date().toISOString() : "";
    db.prepare(`INSERT INTO notification_states
      (notification_key, entity_type, entity_id, status, snoozed_until, dismissed_at, metadata_json)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(notification_key) DO UPDATE SET
        entity_type=excluded.entity_type,
        entity_id=excluded.entity_id,
        status=excluded.status,
        snoozed_until=excluded.snoozed_until,
        dismissed_at=excluded.dismissed_at,
        metadata_json=excluded.metadata_json,
        updated_at=CURRENT_TIMESTAMP`)
      .run(key, input.entityType || "", input.entityId || null, input.status, input.snoozedUntil || "", dismissedAt, JSON.stringify(input.metadata || {}));
    return this.get(key);
  }
};

function mapState(row: any): NotificationState {
  return {
    notificationKey: row.notificationKey || "",
    entityType: row.entityType || "",
    entityId: row.entityId ?? null,
    status: row.status || "active",
    snoozedUntil: row.snoozedUntil || "",
    dismissedAt: row.dismissedAt || "",
    metadata: safeJson(row.metadataJson)
  };
}

function safeJson(value: string) {
  try {
    const parsed = JSON.parse(value || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}
