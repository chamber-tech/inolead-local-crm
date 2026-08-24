import { db, logSync } from "./db";
import { LeadInput } from "./types";
import { addDaysIso, fuzzyScore, normalizeText, todayIso } from "./utils";
import { syncLeadPrimaryCompany } from "./services/companyLinking.service";
import { b3ProfilesRepo } from "./db/repositories/b3Profiles.repo";
import { inofitOffersRepo } from "./db/repositories/inofitOffers.repo";

const leadSelect = `
  SELECT
    l.id, l.name, l.priority_rank AS priorityRank, l.priority_score AS priorityScore,
    l.priority_level AS priorityLevel, l.contact_category AS contactCategory,
    l.web_address AS webAddress, l.phone, l.email, l.message_type AS messageType,
    l.msg, l.platform, l.date_msg_sent AS dateMsgSent, l.date_to_followup AS dateToFollowup,
    l.answer, l.priority_action AS priorityAction, l.company, l.job_title AS jobTitle,
    l.location, l.linkedin_url AS linkedinUrl, l.status, l.google_sheet_row_index AS googleSheetRowIndex,
    l.salutation_choice AS salutationChoice, l.salutation_reason AS salutationReason,
    l.outreach_internal_note AS outreachInternalNote, l.primary_company_id AS primaryCompanyId,
    l.company_match_status AS companyMatchStatus,
    l.sync_status AS syncStatus, l.created_at AS createdAt, l.updated_at AS updatedAt,
    p.snapshot AS p3Snapshot, p.card AS p3Card, p.confidence, p.evidence_limitations AS evidenceLimitations,
    COALESCE(NULLIF(cb.snapshot, ''), b.snapshot, '') AS b3Snapshot,
    COALESCE(NULLIF(cb.card, ''), b.card, '') AS b3Card,
    o.offer AS inofitOffer,
    c.name AS accountName, c.normalized_name AS accountNormalizedName,
    c.website AS accountWebsite, c.domain AS accountDomain, c.linkedin_url AS accountLinkedinUrl
  FROM leads l
  LEFT JOIN p3_analysis p ON p.lead_id = l.id
  LEFT JOIN companies c ON c.id = l.primary_company_id
  LEFT JOIN b3_profiles cb ON cb.company_id = l.primary_company_id
  LEFT JOIN b3_analysis b ON b.lead_id = l.id
  LEFT JOIN inofit_offers o ON o.scope_type = 'lead_entry' AND o.lead_id = l.id
    AND o.company_id = l.primary_company_id AND o.status = 'active'
`;

export function listLeads(where = "", params: unknown[] = []) {
  return db.prepare(`${leadSelect} ${where} ORDER BY l.updated_at DESC, l.id DESC`).all(...params);
}

export function getLead(id: number) {
  const lead = db.prepare(`${leadSelect} WHERE l.id = ?`).get(id);
  if (!lead) return null;
  const outreach = db
    .prepare("SELECT * FROM outreach_events WHERE lead_id = ? ORDER BY created_at DESC")
    .all(id);
  const followups = db
    .prepare("SELECT * FROM followups WHERE lead_id = ? ORDER BY due_date DESC")
    .all(id);
  const meetings = db
    .prepare("SELECT * FROM meetings WHERE lead_id = ? ORDER BY starts_at DESC")
    .all(id);
  return { ...(lead as object), outreach, followups, meetings };
}

export function findDuplicates(input: LeadInput, excludeId?: number) {
  const rows = listLeads(excludeId ? "WHERE l.id != ?" : "", excludeId ? [excludeId] : []) as any[];
  return rows
    .map((row) => {
      const reasons: string[] = [];
      if (input.email && row.email && input.email.toLowerCase() === row.email.toLowerCase()) {
        reasons.push("ایمیل یکسان");
      }
      if (input.linkedinUrl && row.linkedinUrl && input.linkedinUrl === row.linkedinUrl) {
        reasons.push("لینکدین یکسان");
      }
      if (input.phone && row.phone && input.phone.replace(/\D/g, "") === row.phone.replace(/\D/g, "")) {
        reasons.push("تلفن یکسان");
      }
      const nameScore = fuzzyScore(input.name || "", row.name || "");
      if (nameScore >= 0.8) reasons.push("نام مشابه");
      if (nameScore >= 0.7 && input.company && row.company && fuzzyScore(input.company, row.company) >= 0.6) {
        reasons.push("نام و شرکت مشابه");
      }
      return reasons.length ? { lead: row, reasons } : null;
    })
    .filter(Boolean);
}

export function createLead(input: LeadInput, googleSheetRowIndex?: number) {
  const info = mapLeadInput(input);
  const result = db
    .prepare(
      `INSERT INTO leads (
        name, priority_rank, priority_score, priority_level, contact_category, web_address,
        phone, email, message_type, msg, platform, date_msg_sent, date_to_followup,
        answer, priority_action, company, job_title, location, linkedin_url,
        salutation_choice, salutation_reason, outreach_internal_note, status,
        google_sheet_row_index, sync_status
      ) VALUES (
        @name, @priorityRank, @priorityScore, @priorityLevel, @contactCategory, @webAddress,
        @phone, @email, @messageType, @msg, @platform, @dateMsgSent, @dateToFollowup,
        @answer, @priorityAction, @company, @jobTitle, @location, @linkedinUrl,
        @salutationChoice, @salutationReason, @outreachInternalNote, @status,
        @googleSheetRowIndex, @syncStatus
      )`
    )
    .run({ ...info, googleSheetRowIndex: googleSheetRowIndex ?? null, syncStatus: googleSheetRowIndex ? "synced" : "local" });
  const id = Number(result.lastInsertRowid);
  syncLeadPrimaryCompany(id, info.company, info.jobTitle, googleSheetRowIndex ? "google_sheet" : "lead_create", {
    email: info.email,
    country: info.location,
    manualCompanyId: input.confirmedCompanyId
  });
  upsertAnalysis(id, input);
  return getLead(id);
}

export function updateLead(id: number, input: LeadInput) {
  const info = mapLeadInput(input);
  db.prepare(
    `UPDATE leads SET
      name=@name, priority_rank=@priorityRank, priority_score=@priorityScore,
      priority_level=@priorityLevel, contact_category=@contactCategory, web_address=@webAddress,
      phone=@phone, email=@email, message_type=@messageType, msg=@msg, platform=@platform,
      date_msg_sent=@dateMsgSent, date_to_followup=@dateToFollowup, answer=@answer,
      priority_action=@priorityAction, company=@company, job_title=@jobTitle, location=@location,
      linkedin_url=@linkedinUrl, salutation_choice=@salutationChoice,
      salutation_reason=@salutationReason, outreach_internal_note=@outreachInternalNote,
      status=@status, sync_status='dirty', updated_at=CURRENT_TIMESTAMP
    WHERE id=@id`
  ).run({ ...info, id });
  syncLeadPrimaryCompany(id, info.company, info.jobTitle, "lead_update", {
    email: info.email,
    country: info.location,
    manualCompanyId: input.confirmedCompanyId
  });
  upsertAnalysis(id, input);
  return getLead(id);
}

export function markSent(id: number) {
  const sent = todayIso();
  const follow = addDaysIso(sent, 3);
  db.prepare(
    "UPDATE leads SET date_msg_sent = ?, date_to_followup = ?, status = 'waiting_response', sync_status = 'dirty', updated_at = CURRENT_TIMESTAMP WHERE id = ?"
  ).run(sent, follow, id);
  const lead = getLead(id) as any;
  db.prepare(
    "INSERT INTO outreach_events (lead_id, channel, message, event_type, sent_at) VALUES (?, ?, ?, 'initial', ?)"
  ).run(id, lead?.platform || "LinkedIn", lead?.msg || "", sent);
  db.prepare("INSERT INTO followups (lead_id, due_date, status) VALUES (?, ?, 'due')").run(id, follow);
  return getLead(id);
}

export function markReplied(id: number, answer: string) {
  db.prepare(
    "UPDATE leads SET answer = ?, status = 'replied', sync_status = 'dirty', updated_at = CURRENT_TIMESTAMP WHERE id = ?"
  ).run(answer || "replied", id);
  return getLead(id);
}

export function archiveLead(id: number) {
  db.prepare("UPDATE leads SET status = 'archived', sync_status = 'dirty', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(id);
  return getLead(id);
}

export function restoreLead(id: number) {
  db.prepare("UPDATE leads SET status = 'active', sync_status = 'dirty', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(id);
  return getLead(id);
}

export function getFollowups() {
  const rows = db
    .prepare(
      `${leadSelect}
       WHERE l.date_msg_sent != '' AND l.answer = '' AND l.date_to_followup <= ?
       AND l.status IN ('waiting_response', 'followup_waiting_response', 'sent')
       ORDER BY l.date_to_followup ASC`
    )
    .all(todayIso());
  return (rows as any[]).map((lead) => {
    const followup = db
      .prepare("SELECT * FROM followups WHERE lead_id = ? ORDER BY id DESC LIMIT 1")
      .get(lead.id) as any;
    return {
      ...lead,
      followupId: followup?.id || null,
      followupStatus: followup?.status || "",
      followupLinkedinMessage: followup?.linkedin_message || "",
      followupEmailMessage: followup?.email_message || "",
      followupWhatsappMessage: followup?.whatsapp_message || "",
      followupSentAt: followup?.sent_at || "",
      lifecycleAction: lead.status === "followup_waiting_response" ? "archive_review" : "followup_due"
    };
  });
}

export function dashboard() {
  const leads = listLeads() as any[];
  const active = leads.filter((l) => l.status !== "archived");
  const sent = active.filter((l) => l.dateMsgSent);
  const replied = active.filter((l) => l.answer);
  const followups = active.filter((l) => l.dateMsgSent && !l.answer && l.dateToFollowup && l.dateToFollowup <= todayIso());
  const priorityDistribution = ["P0", "P1", "P2", "P3", "P4"].map((p) => ({
    level: p,
    count: leads.filter((l) => String(l.priorityLevel).toUpperCase() === p).length
  }));
  const meetings = db.prepare("SELECT * FROM meetings WHERE starts_at >= ? ORDER BY starts_at ASC LIMIT 10").all(new Date().toISOString());
  return {
    totalLeads: leads.length,
    sentMessages: sent.length,
    notSentMessages: active.filter((l) => !l.dateMsgSent).length,
    repliedLeads: replied.length,
    followupOverdue: followups.length,
    archivedLeads: leads.filter((l) => l.status === "archived").length,
    priorityDistribution,
    todayFollowups: followups.filter((l) => l.dateToFollowup === todayIso()).slice(0, 8),
    upcomingMeetings: meetings,
    topPriorityActions: active.filter((l) => l.priorityAction).slice(0, 8),
    responseRate: sent.length ? Math.round((replied.length / sent.length) * 100) : 0,
    meetingConversionRate: leads.length
      ? Math.round((db.prepare("SELECT COUNT(*) AS c FROM meetings").get() as any).c / leads.length * 100)
      : 0
  };
}

export function markFollowupSent(id: number) {
  const sentAt = todayIso();
  const row = (
    db.prepare("SELECT * FROM followups WHERE id = ?").get(id) ||
    db.prepare("SELECT * FROM followups WHERE lead_id = ? AND status != 'sent' ORDER BY due_date ASC, id DESC LIMIT 1").get(id) ||
    db.prepare("SELECT * FROM followups WHERE lead_id = ? ORDER BY id DESC LIMIT 1").get(id)
  ) as any;
  if (!row) throw new Error("Follow-up not found");
  db.prepare("UPDATE followups SET status = 'sent', sent_at = ? WHERE id = ?").run(sentAt, row.id);
  const channel = chooseFollowupChannel(row);
  const message = row[`${channel}_message`] || [row.linkedin_message, row.email_message, row.whatsapp_message].filter(Boolean)[0] || "";
  db.prepare(
    "INSERT INTO outreach_events (lead_id, channel, message, event_type, sent_at) VALUES (?, ?, ?, 'followup', ?)"
  ).run(row.lead_id, channel, message, sentAt);
  db.prepare("UPDATE leads SET date_to_followup = ?, status = 'followup_waiting_response', sync_status = 'dirty', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(
    addDaysIso(sentAt, 5),
    row.lead_id
  );
  return getLead(row.lead_id);
}

export function saveGeneratedFollowup(leadId: number, messages: any) {
  const due = todayIso();
  db.prepare("UPDATE followups SET status = 'replaced' WHERE lead_id = ? AND status != 'sent'").run(leadId);
  db.prepare(
    `INSERT INTO followups (lead_id, due_date, linkedin_message, email_message, whatsapp_message)
     VALUES (?, ?, ?, ?, ?)`
  ).run(leadId, due, messages.linkedin || "", messages.email || "", messages.whatsapp || "");
  return getLead(leadId);
}

export function syncLifecycleFromLeadFields() {
  const leads = db.prepare("SELECT * FROM leads").all() as any[];
  let events = 0;
  let followups = 0;
  let statuses = 0;
  const tx = db.transaction(() => {
    for (const lead of leads) {
      const sentDate = normalizeSheetIsoDate(lead.date_msg_sent);
      const followDate = normalizeSheetIsoDate(lead.date_to_followup);
      const answer = normalizeText(lead.answer);
      const message = normalizeText(lead.msg);
      if (message && sentDate) {
        const existingEvent = db
          .prepare("SELECT id FROM outreach_events WHERE lead_id = ? AND event_type = 'initial' LIMIT 1")
          .get(lead.id);
        if (!existingEvent) {
          db.prepare(
            "INSERT INTO outreach_events (lead_id, channel, message, event_type, sent_at) VALUES (?, ?, ?, 'initial', ?)"
          ).run(lead.id, lead.platform || "LinkedIn", message, sentDate);
          events++;
        }
      }
      if (followDate) {
        const existingFollowup = db
          .prepare("SELECT id FROM followups WHERE lead_id = ? AND due_date = ? LIMIT 1")
          .get(lead.id, followDate);
        if (!existingFollowup) {
          db.prepare("INSERT INTO followups (lead_id, due_date, status) VALUES (?, ?, ?)").run(
            lead.id,
            followDate,
            answer ? "closed" : "due"
          );
          followups++;
        }
      }
      const nextStatus = answer ? "replied" : sentDate ? "waiting_response" : lead.status || "active";
      if (nextStatus !== lead.status) {
        db.prepare("UPDATE leads SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(nextStatus, lead.id);
        statuses++;
      }
    }
  });
  tx();
  logSync("leads.lifecycle-sync", "success", `events=${events}, followups=${followups}, statuses=${statuses}`);
  return { events, followups, statuses };
}

function chooseFollowupChannel(row: any) {
  if (row.email_message) return "email";
  if (row.whatsapp_message) return "whatsapp";
  return "linkedin";
}

function normalizeSheetIsoDate(value?: string) {
  const raw = normalizeText(value);
  if (!raw) return "";
  const direct = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (direct) return `${direct[1]}-${direct[2].padStart(2, "0")}-${direct[3].padStart(2, "0")}`;
  const slash = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slash) return `${slash[3]}-${slash[1].padStart(2, "0")}-${slash[2].padStart(2, "0")}`;
  return raw;
}

function mapLeadInput(input: LeadInput) {
  return {
    name: normalizeText(input.name),
    priorityRank: normalizeText(input.priorityRank),
    priorityScore: Number(input.priorityScore || 0),
    priorityLevel: normalizeText(input.priorityLevel),
    contactCategory: normalizeText(input.contactCategory),
    webAddress: normalizeText(input.webAddress),
    phone: normalizeText(input.phone),
    email: normalizeText(input.email),
    messageType: normalizeText(input.messageType),
    msg: normalizeText(input.msg),
    platform: normalizeText(input.platform || "LinkedIn"),
    dateMsgSent: normalizeText(input.dateMsgSent),
    dateToFollowup: normalizeText(input.dateToFollowup),
    answer: normalizeText(input.answer),
    priorityAction: normalizeText(input.priorityAction),
    company: normalizePublicField(input.company),
    jobTitle: normalizePublicField(input.jobTitle),
    location: normalizePublicField(input.location),
    linkedinUrl: normalizeText(input.linkedinUrl || input.webAddress),
    salutationChoice: normalizeText(input.salutationChoice),
    salutationReason: normalizeText(input.salutationReason),
    outreachInternalNote: normalizeText(input.outreachInternalNote),
    status: normalizeText(input.status || "active")
  };
}

function normalizePublicField(value?: string) {
  const text = normalizeText(value);
  if (/not publicly identified|not identified|not available|not found|unknown|نامشخص|مشخص نیست|inferred|احتمالی/i.test(text)) {
    return "";
  }
  return text;
}

function upsertAnalysis(id: number, input: LeadInput) {
  db.prepare(
    `INSERT INTO p3_analysis (lead_id, snapshot, card, confidence, evidence_limitations)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(lead_id) DO UPDATE SET snapshot=excluded.snapshot, card=excluded.card,
     confidence=excluded.confidence, evidence_limitations=excluded.evidence_limitations, updated_at=CURRENT_TIMESTAMP`
  ).run(id, input.p3Snapshot || "", input.p3Card || "", input.confidence || "", input.evidenceLimitations || "");
  db.prepare(
    `INSERT INTO b3_analysis (lead_id, snapshot, card, confidence)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(lead_id) DO UPDATE SET snapshot=excluded.snapshot, card=excluded.card,
     confidence=excluded.confidence, updated_at=CURRENT_TIMESTAMP`
  ).run(id, input.b3Snapshot || "", input.b3Card || "", input.confidence || "");
  const account = db.prepare("SELECT primary_company_id AS companyId FROM leads WHERE id = ?").get(id) as { companyId: number | null } | undefined;
  if (account?.companyId && (input.b3Snapshot || input.b3Card)) {
    b3ProfilesRepo.upsert(account.companyId, {
      snapshot: input.b3Snapshot,
      card: input.b3Card,
      confidence: input.confidence,
      evidenceLimitations: input.evidenceLimitations,
      sourceLeadId: id
    });
  }
  const leadEntryWrite = inofitOffersRepo.upsertLeadEntry(id, account?.companyId || null,
    input.inofitOffer || "", input.confidence || "");
  if (account?.companyId && input.companyInofitOffer && !inofitOffersRepo.getCompany(account.companyId)) {
    inofitOffersRepo.upsertCompany(account.companyId, input.companyInofitOffer, input.confidence || "");
  }
  if (!leadEntryWrite.governedCurrentPreserved) {
    db.prepare(`INSERT INTO inofit_offers_legacy (lead_id, offer) VALUES (?, ?)
      ON CONFLICT(lead_id) DO UPDATE SET offer=excluded.offer, updated_at=CURRENT_TIMESTAMP`)
      .run(id, input.inofitOffer || "");
  }
}

export function recordError(action: string, error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  logSync(action, "error", message);
}
