import type Database from "better-sqlite3";

export function migrateCommunicationEvents(db: Database.Database) {
  const applied = db.prepare("SELECT id FROM schema_migrations WHERE id=?").get("2026-06-29-communication-events-v1");
  if (applied) return;

  db.transaction(() => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS communication_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
        company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL,
        type TEXT NOT NULL,
        channel TEXT NOT NULL DEFAULT '',
        direction TEXT NOT NULL DEFAULT 'internal',
        status TEXT NOT NULL DEFAULT 'recorded',
        subject TEXT NOT NULL DEFAULT '',
        body TEXT NOT NULL DEFAULT '',
        summary TEXT NOT NULL DEFAULT '',
        source TEXT NOT NULL DEFAULT 'manual',
        metadata_json TEXT NOT NULL DEFAULT '{}',
        sent_at TEXT DEFAULT '',
        reply_to_event_id INTEGER REFERENCES communication_events(id) ON DELETE SET NULL,
        replaced_event_id INTEGER REFERENCES communication_events(id) ON DELETE SET NULL,
        is_current_draft INTEGER NOT NULL DEFAULT 0 CHECK (is_current_draft IN (0, 1)),
        requires_response INTEGER NOT NULL DEFAULT 0 CHECK (requires_response IN (0, 1)),
        next_action TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_communication_events_lead_time
        ON communication_events(lead_id, created_at DESC, id DESC);
      CREATE INDEX IF NOT EXISTS idx_communication_events_company_time
        ON communication_events(company_id, created_at DESC, id DESC);
      CREATE INDEX IF NOT EXISTS idx_communication_events_state
        ON communication_events(type, status, requires_response, is_current_draft);
      CREATE UNIQUE INDEX IF NOT EXISTS uq_communication_current_draft
        ON communication_events(lead_id, type, channel)
        WHERE is_current_draft = 1;
    `);

    backfillLegacyCommunication(db);
    db.prepare("INSERT INTO schema_migrations (id) VALUES (?)").run("2026-06-29-communication-events-v1");
  })();
}

function backfillLegacyCommunication(db: Database.Database) {
  db.exec(`
    INSERT INTO communication_events (
      lead_id, company_id, type, channel, direction, status, body, summary,
      source, metadata_json, sent_at, is_current_draft, requires_response, next_action, created_at
    )
    SELECT l.id, l.primary_company_id,
      CASE WHEN trim(l.date_msg_sent) != '' THEN 'outreach_sent' ELSE 'outreach_draft' END,
      COALESCE(NULLIF(lower(trim(l.platform)), ''), 'linkedin'), 'outbound',
      CASE WHEN trim(l.date_msg_sent) != '' THEN 'sent' ELSE 'draft' END,
      l.msg,
      CASE WHEN trim(l.date_msg_sent) != '' THEN 'Initial outreach sent' ELSE 'Imported outreach draft' END,
      'legacy_lead_backfill', json_object('legacy_field', 'leads.msg'), l.date_msg_sent,
      CASE WHEN trim(l.date_msg_sent) = '' THEN 1 ELSE 0 END,
      CASE WHEN trim(l.date_msg_sent) != '' AND trim(l.answer) = '' THEN 1 ELSE 0 END,
      CASE WHEN trim(l.date_msg_sent) != '' AND trim(l.answer) = '' THEN 'Wait for reply or prepare follow-up' ELSE '' END,
      COALESCE(NULLIF(l.updated_at, ''), CURRENT_TIMESTAMP)
    FROM leads l
    WHERE trim(l.msg) != ''
      AND NOT EXISTS (
        SELECT 1 FROM communication_events ce
        WHERE ce.lead_id=l.id AND ce.source='legacy_lead_backfill'
          AND json_extract(ce.metadata_json, '$.legacy_field')='leads.msg'
      );

    INSERT INTO communication_events (
      lead_id, company_id, type, channel, direction, status, body, summary,
      source, metadata_json, requires_response, next_action, created_at
    )
    SELECT l.id, l.primary_company_id, 'lead_reply',
      COALESCE(NULLIF(lower(trim(l.platform)), ''), 'manual'), 'inbound', 'received',
      l.answer, 'Lead reply captured from existing CRM data',
      'legacy_lead_backfill', json_object('legacy_field', 'leads.answer'), 1,
      'Review the reply and prepare a response', COALESCE(NULLIF(l.updated_at, ''), CURRENT_TIMESTAMP)
    FROM leads l
    WHERE trim(l.answer) != ''
      AND NOT EXISTS (
        SELECT 1 FROM communication_events ce
        WHERE ce.lead_id=l.id AND ce.source='legacy_lead_backfill'
          AND json_extract(ce.metadata_json, '$.legacy_field')='leads.answer'
      );

    INSERT INTO communication_events (
      lead_id, company_id, type, channel, direction, status, body, summary,
      source, metadata_json, sent_at, is_current_draft, requires_response, next_action, created_at
    )
    SELECT f.lead_id, l.primary_company_id,
      CASE WHEN f.status='sent' THEN 'follow_up_sent' ELSE 'follow_up_draft' END,
      CASE WHEN trim(f.email_message)!='' THEN 'email'
           WHEN trim(f.whatsapp_message)!='' THEN 'whatsapp' ELSE 'linkedin' END,
      'outbound', CASE WHEN f.status='sent' THEN 'sent' ELSE 'draft' END,
      COALESCE(NULLIF(f.email_message, ''), NULLIF(f.whatsapp_message, ''), f.linkedin_message, ''),
      CASE WHEN f.status='sent' THEN 'Follow-up sent' ELSE 'Imported follow-up draft' END,
      'legacy_followup_backfill', json_object('legacy_followup_id', f.id), f.sent_at,
      CASE WHEN f.status!='sent' AND f.status!='replaced' AND f.id=(
        SELECT MAX(active_followup.id) FROM followups active_followup
        WHERE active_followup.lead_id=f.lead_id AND active_followup.status NOT IN ('sent', 'replaced')
      ) THEN 1 ELSE 0 END,
      CASE WHEN f.status='sent' THEN 1 ELSE 0 END,
      CASE WHEN f.status='sent' THEN 'Wait for reply' ELSE 'Review and send follow-up' END,
      f.created_at
    FROM followups f
    JOIN leads l ON l.id=f.lead_id
    WHERE (trim(f.linkedin_message)!='' OR trim(f.email_message)!='' OR trim(f.whatsapp_message)!='')
      AND NOT EXISTS (
        SELECT 1 FROM communication_events ce
        WHERE ce.source='legacy_followup_backfill'
          AND json_extract(ce.metadata_json, '$.legacy_followup_id')=f.id
      );

    INSERT INTO communication_events (
      lead_id, company_id, type, channel, direction, status, summary,
      source, metadata_json, next_action, created_at
    )
    SELECT m.lead_id, l.primary_company_id, 'meeting_scheduled', 'calendar', 'internal', 'scheduled',
      m.title, 'legacy_meeting_backfill',
      json_object('legacy_meeting_id', m.id, 'starts_at', m.starts_at, 'meet_link', m.meet_link),
      'Prepare for the meeting', m.created_at
    FROM meetings m
    JOIN leads l ON l.id=m.lead_id
    WHERE m.lead_id IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM communication_events ce
        WHERE ce.source='legacy_meeting_backfill'
          AND json_extract(ce.metadata_json, '$.legacy_meeting_id')=m.id
      );
  `);
}
