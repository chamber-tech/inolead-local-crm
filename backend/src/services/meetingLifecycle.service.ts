import { db } from "../db";
import { communicationEventsRepo } from "../db/repositories/communicationEvents.repo";
import { contentQualityChecksRepo } from "../db/repositories/contentQualityChecks.repo";
import { decisionBriefsRepo } from "../db/repositories/decisionBriefs.repo";
import { generateMeetingSummaryDraft, generatePostMeetingFollowUpDraft } from "./ai/aiClient";
import { generateMeetingPrepBrief } from "./briefs/meetingPrepBrief.service";
import { checkContentQuality } from "./contentQuality.service";
import { deriveEngagementLifecycle } from "./engagementLifecycle.service";
import { createCalendarEvent } from "./google/googleCalendar.service";
import { markCommunicationSent } from "./communicationTimeline.service";

type ScheduleInput = {
  leadId: number; companyId?: number | null; sourceCommunicationEventId?: number | null;
  title: string; objective: string; startsAt: string; durationMinutes: number; timezone: string;
  meetingType: string; location?: string; attendees: Array<{ name?: string; email?: string }>;
  description?: string; internalNotes?: string;
};

export function getMeetingWorkspace() {
  const meetingRows = db.prepare(`${meetingSelect} ORDER BY m.starts_at ASC, m.id ASC`).all() as any[];
  const meetings = meetingRows.map(hydrateMeetingListItem);
  const opportunities = (db.prepare(`${opportunitySelect}
    WHERE ce.type IN ('meeting_opportunity','meeting_proposed')
      AND NOT EXISTS (SELECT 1 FROM meeting_source_events mse WHERE mse.communication_event_id=ce.id)
      AND NOT EXISTS (SELECT 1 FROM meetings m WHERE m.source_communication_event_id=ce.id)
    ORDER BY ce.created_at DESC, ce.id DESC`).all() as any[]).map(hydrateOpportunity);
  const replied = (db.prepare(`${opportunitySelect}
    WHERE ce.type='lead_reply'
      AND ce.id=(SELECT id FROM communication_events latest WHERE latest.lead_id=ce.lead_id AND latest.type='lead_reply' ORDER BY latest.created_at DESC, latest.id DESC LIMIT 1)
      AND NOT EXISTS (SELECT 1 FROM communication_events handoff WHERE handoff.lead_id=ce.lead_id AND handoff.type IN ('meeting_opportunity','meeting_proposed') AND handoff.created_at>=ce.created_at)
      AND NOT EXISTS (SELECT 1 FROM meetings m WHERE m.lead_id=ce.lead_id AND m.created_at>=ce.created_at)
    ORDER BY ce.created_at DESC`).all() as any[]).map((row) => ({ ...hydrateOpportunity(row),
      operationalState: "replied_needs_meeting", title: "Reply captured — meeting decision needed",
      objective: "Clarify the lead's interest and agree on one focused next step.",
      reason: row.summary || "Review the reply and decide whether to schedule", nextAction: "Review reply and create a meeting opportunity" }));
  const items = [...replied, ...opportunities, ...meetings];
  const queueOrder = ["replied_needs_meeting", "meeting_opportunity", "meeting_proposed", "meeting_scheduled",
    "prep_needed", "brief_ready", "meeting_today", "summary_needed", "transcript_available",
    "post_meeting_follow_up", "handoff", "completed"];
  const queues = queueOrder.map((key) => ({ key, count: items.filter((item) => item.operationalState === key).length,
    reason: queueReason(key) }));
  const token = db.prepare("SELECT refresh_token, scope FROM google_tokens WHERE id=1").get() as any;
  return { items, queues, google: { connected: Boolean(token?.refresh_token),
    calendarAvailable: Boolean(token?.refresh_token && /calendar/i.test(token?.scope || "")), meetAvailable: Boolean(token?.refresh_token) } };
}

export function getMeetingWorkspaceDetail(kind: string, id: number) {
  if (kind === "opportunity") {
    const row = db.prepare(`${opportunitySelect} WHERE ce.id=?`).get(id) as any;
    if (!row) throw new Error("Meeting opportunity not found.");
    const item = hydrateOpportunity(row);
    return { item, context: getContext(row.lead_id, row.company_id), sourceEvent: communicationEventsRepo.get(id),
      timeline: communicationEventsRepo.listForLead(row.lead_id) };
  }
  const row = db.prepare(`${meetingSelect} WHERE m.id=?`).get(id) as any;
  if (!row) throw new Error("Meeting not found.");
  const item = hydrateMeetingListItem(row);
  const brief = decisionBriefsRepo.latest("meeting_prep", "meeting", id, false);
  const summaries = (db.prepare("SELECT * FROM meeting_summaries WHERE meeting_id=? ORDER BY created_at DESC, id DESC").all(id) as any[]).map(hydrateSummary);
  const transcripts = (db.prepare("SELECT * FROM meeting_transcripts WHERE meeting_id=? ORDER BY imported_at DESC, id DESC").all(id) as any[]).map(hydrateTranscript);
  const reviews = db.prepare("SELECT * FROM meeting_brief_reviews WHERE meeting_id=? ORDER BY reviewed_at DESC, id DESC").all(id);
  const quality = contentQualityChecksRepo.listForEntity("meeting", id);
  const previousMeetings = db.prepare(`${meetingSelect} WHERE m.lead_id=? AND m.id!=? ORDER BY m.starts_at DESC LIMIT 5`).all(row.lead_id, id).map(hydrateMeetingListItem);
  const rawBriefState = briefState(row, brief);
  return { item, meeting: hydrateMeeting(row), brief, briefState: item.briefReviewed && rawBriefState === "ready" ? "reviewed" : rawBriefState, summaries, transcripts, reviews,
    quality, context: getContext(row.lead_id, row.company_id), sourceEvent: row.source_communication_event_id ? communicationEventsRepo.get(row.source_communication_event_id) : null,
    timeline: communicationEventsRepo.listForLead(row.lead_id), previousMeetings };
}

export function proposeMeeting(eventId: number, input: { objective: string; proposedTimes: string[]; note?: string }) {
  const source = communicationEventsRepo.get(eventId) as any;
  if (!source) throw new Error("Source communication event not found.");
  return communicationEventsRepo.create({ leadId: source.leadId, companyId: source.companyId, type: "meeting_proposed",
    channel: "internal", direction: "internal", status: "proposed", summary: input.objective, body: input.note || "",
    source: "meeting_workspace", metadata: { sourceCommunicationEventId: eventId, proposedTimes: input.proposedTimes },
    replyToEventId: eventId, nextAction: "Confirm a meeting time" });
}

export function createManualMeeting(input: ScheduleInput) {
  const lead = requireLead(input.leadId);
  const companyId = input.companyId || lead.primary_company_id || null;
  const result = db.prepare(`INSERT INTO meetings
    (lead_id, company_id, source_communication_event_id, title, email, starts_at, duration_minutes,
     notes, add_meet, objective, timezone, meeting_type, location, attendees_json, description,
     internal_notes, status, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, 'scheduled', CURRENT_TIMESTAMP)`)
    .run(input.leadId, companyId, input.sourceCommunicationEventId || null, input.title,
      input.attendees.find((item) => item.email)?.email || "", input.startsAt, input.durationMinutes,
      input.internalNotes || "", input.objective, input.timezone, input.meetingType, input.location || "",
      JSON.stringify(input.attendees), input.description || "", input.internalNotes || "");
  const meetingId = Number(result.lastInsertRowid);
  linkSourceEvent(meetingId, input.sourceCommunicationEventId);
  recordMeetingEvent(meetingId, "meeting_scheduled", "Meeting scheduled as a local InoLead record", "Generate and review the meeting brief", { manual: true });
  return getMeetingWorkspaceDetail("meeting", meetingId);
}

export async function createGoogleMeeting(input: ScheduleInput & { addMeet: boolean; invitationsConfirmed?: true }) {
  const lead = requireLead(input.leadId);
  const companyId = input.companyId || lead.primary_company_id || null;
  const attendeeEmail = input.attendees.find((item) => item.email)?.email || "";
  const created = await createCalendarEvent({ leadId: input.leadId, title: input.title, email: attendeeEmail,
    startsAt: input.startsAt, durationMinutes: input.durationMinutes, notes: input.description || input.objective, addMeet: input.addMeet });
  const meetingId = Number(created.id);
  db.prepare(`UPDATE meetings SET company_id=?, source_communication_event_id=?, objective=?, timezone=?,
    meeting_type=?, location=?, attendees_json=?, description=?, internal_notes=?, status='scheduled',
    invite_warning_ack=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`)
    .run(companyId, input.sourceCommunicationEventId || null, input.objective, input.timezone,
      input.meetingType, input.location || "", JSON.stringify(input.attendees), input.description || "",
      input.internalNotes || "", input.invitationsConfirmed ? 1 : 0, meetingId);
  linkSourceEvent(meetingId, input.sourceCommunicationEventId);
  recordMeetingEvent(meetingId, "meeting_scheduled", "Meeting scheduled in Google Calendar", "Generate and review the meeting brief",
    { calendarEventId: created.calendarEventId || "", meetLink: created.meetLink || "", invitationsConfirmed: Boolean(input.invitationsConfirmed) });
  return getMeetingWorkspaceDetail("meeting", meetingId);
}

export function generateMeetingBrief(meetingId: number, force = false, limitedContextConfirmed = false) {
  const meeting = requireMeeting(meetingId);
  const missing = missingBriefContext(meeting);
  if (missing.length && !limitedContextConfirmed) throw new Error(`Meeting prep needs review: ${missing.join(", ")}. Confirm limited-context generation to continue.`);
  const prior = decisionBriefsRepo.latest("meeting_prep", "meeting", meetingId, false);
  const brief = generateMeetingPrepBrief(meetingId, { force });
  const eventType = prior ? "meeting_brief_refreshed" : "meeting_brief_created";
  recordMeetingEvent(meetingId, eventType, prior ? "Meeting brief refreshed" : "Meeting brief created", "Review the meeting brief", { briefId: Number(brief.id), limitedContextConfirmed });
  checkContentQuality({ contentType: "meeting_brief", entityType: "meeting", entityId: meetingId,
    relatedContentId: Number(brief.id), content: readableBrief(brief.payload) });
  return getMeetingWorkspaceDetail("meeting", meetingId);
}

export function reviewMeetingBrief(meetingId: number, briefId?: number | null, userNotes = "") {
  requireMeeting(meetingId);
  const brief = briefId ? decisionBriefsRepo.get(String(briefId)) : decisionBriefsRepo.latest("meeting_prep", "meeting", meetingId, false);
  if (!brief) throw new Error("Generate a meeting brief before marking it reviewed.");
  const quality = (contentQualityChecksRepo.listForEntity("meeting", meetingId) as any[])
    .find((item) => item.contentType === "meeting_brief" && Number(item.relatedContentId) === Number(brief.id));
  if (quality?.status === "blocked") throw new Error("Quality check blocked this meeting brief. Revise or refresh it before marking it reviewed.");
  const result = db.prepare("INSERT INTO meeting_brief_reviews (meeting_id, brief_id, user_notes, status) VALUES (?, ?, ?, 'reviewed')")
    .run(meetingId, Number(brief.id), userNotes);
  recordMeetingEvent(meetingId, "meeting_brief_reviewed", "Meeting brief reviewed", "Open the meeting when ready", { briefId: Number(brief.id), reviewId: Number(result.lastInsertRowid) });
  return getMeetingWorkspaceDetail("meeting", meetingId);
}

export function saveMeetingBriefEdit(meetingId: number, briefId: number, payload: Record<string, unknown>, changeNote = "") {
  const meeting = requireMeeting(meetingId);
  const current = decisionBriefsRepo.get(String(briefId));
  if (!current || current.entity_type !== "meeting" || Number(current.entity_id) !== meetingId) throw new Error("Meeting brief not found.");
  const cleanPayload = Object.fromEntries(Object.entries(payload).filter(([key]) => key.trim()).map(([key, value]) => [key, cleanBriefValue(value)]));
  const brief = decisionBriefsRepo.upsert({ brief_type: "meeting_prep", entity_type: "meeting", entity_id: meetingId, meeting_id: meetingId,
    title: current.title, summary: cleanText(cleanPayload.meeting_objective || cleanPayload.why_this_meeting_matters || current.summary),
    payload: cleanPayload, priority: current.priority, severity: current.severity, expires_at: meeting.starts_at,
    source_hash: `meeting-human-edit-${meetingId}-${Date.now()}`, model: "deterministic", prompt_version: "meeting-prep-human-v1" }, { force: true });
  recordMeetingEvent(meetingId, "meeting_brief_updated", "Meeting brief edited as a new reviewable version", "Run quality check and mark the brief reviewed", { briefId: Number(brief.id), previousBriefId: briefId, changeNote });
  checkContentQuality({ contentType: "meeting_brief", entityType: "meeting", entityId: meetingId, relatedContentId: Number(brief.id), content: readableBrief(brief.payload) });
  return getMeetingWorkspaceDetail("meeting", meetingId);
}

export function improveMeetingBriefSection(meetingId: number, briefId: number, sectionKey: string, instruction: string) {
  const current = decisionBriefsRepo.get(String(briefId));
  if (!current || current.entity_type !== "meeting" || Number(current.entity_id) !== meetingId) throw new Error("Meeting brief not found.");
  if (!(sectionKey in current.payload)) throw new Error("Meeting brief section not found.");
  const existing = cleanText(current.payload[sectionKey]);
  const payload = { ...current.payload, [sectionKey]: `${existing}${existing ? "\n\n" : ""}Review refinement: ${instruction}` };
  return saveMeetingBriefEdit(meetingId, briefId, payload, `Section improved: ${sectionKey}`);
}

export function runMeetingBriefQuality(meetingId: number, briefId?: number | null) {
  const brief = briefId ? decisionBriefsRepo.get(String(briefId)) : decisionBriefsRepo.latest("meeting_prep", "meeting", meetingId, false);
  if (!brief) throw new Error("Generate a meeting brief before running quality checks.");
  checkContentQuality({ contentType: "meeting_brief", entityType: "meeting", entityId: meetingId, relatedContentId: Number(brief.id), content: readableBrief(brief.payload) });
  return getMeetingWorkspaceDetail("meeting", meetingId);
}

export function markMeetingHeld(meetingId: number, heldAt?: string, note = "") {
  requireMeeting(meetingId);
  db.prepare("UPDATE meetings SET status='held', held_at=?, updated_at=CURRENT_TIMESTAMP WHERE id=?")
    .run(heldAt || new Date().toISOString(), meetingId);
  recordMeetingEvent(meetingId, "meeting_held", "Meeting marked held", "Add meeting notes or save a reviewed summary", { note });
  return getMeetingWorkspaceDetail("meeting", meetingId);
}

export function importMeetingTranscript(meetingId: number, input: { source: string; transcriptText: string; storeRawConfirmed: boolean; selectedExcerpts: string[]; metadata?: Record<string, unknown> }) {
  requireMeeting(meetingId);
  const storedText = input.storeRawConfirmed ? input.transcriptText : "";
  const excerpts = input.selectedExcerpts.length ? input.selectedExcerpts : input.storeRawConfirmed ? [] : [input.transcriptText.slice(0, 3000)];
  const result = db.prepare(`INSERT INTO meeting_transcripts
    (meeting_id, source, status, transcript_text, selected_excerpts_json, metadata_json, raw_storage_confirmed)
    VALUES (?, ?, 'imported', ?, ?, ?, ?)`)
    .run(meetingId, input.source, storedText, JSON.stringify(excerpts), JSON.stringify(input.metadata || {}), input.storeRawConfirmed ? 1 : 0);
  recordMeetingEvent(meetingId, "meeting_transcript_imported", "Meeting transcript or notes imported", "Generate a draft summary or write one manually",
    { transcriptId: Number(result.lastInsertRowid), source: input.source, rawStored: input.storeRawConfirmed });
  return getMeetingWorkspaceDetail("meeting", meetingId);
}

export async function generateSummaryDraft(meetingId: number, transcriptId?: number | null, notes = "") {
  const detail = getMeetingWorkspaceDetail("meeting", meetingId) as any;
  const transcript = transcriptId ? db.prepare("SELECT * FROM meeting_transcripts WHERE id=? AND meeting_id=?").get(transcriptId, meetingId) as any : null;
  const sourceText = notes || transcript?.transcript_text || parseJson(transcript?.selected_excerpts_json, []).join("\n\n");
  if (!sourceText.trim()) throw new Error("Provide meeting notes or an imported transcript before generating a summary.");
  const generated = await generateMeetingSummaryDraft({ meeting: detail.meeting, lead: detail.context.lead,
    company: detail.context.company, objective: detail.meeting.objective }, sourceText) as any;
  const summary = saveSummary(meetingId, { ...generated, status: "draft", sourceTranscriptId: transcriptId || null });
  recordMeetingEvent(meetingId, "meeting_summary_draft_created", "Meeting summary draft created for review", "Review and save the meeting summary", { summaryId: summary.id, transcriptId: transcriptId || null });
  return getMeetingWorkspaceDetail("meeting", meetingId);
}

export function saveMeetingSummary(meetingId: number, input: any) {
  const qualityContent = `Meeting summary\n${input.summary}\nNext action\n${input.nextRecommendedAction || ""}`;
  if (input.status === "saved") {
    const preflight = checkContentQuality({ contentType: "meeting_summary", entityType: "meeting", entityId: meetingId,
      content: qualityContent });
    if (preflight?.status === "blocked") throw new Error("Quality check blocked this meeting summary. Revise it before saving as reviewed.");
  }
  const summary = saveSummary(meetingId, input);
  const eventType = input.status === "draft" ? "meeting_summary_draft_created" : "meeting_summary_saved";
  recordMeetingEvent(meetingId, eventType, input.status === "draft" ? "Meeting summary draft saved" : "Meeting summary saved",
    input.status === "draft" ? "Review and save the summary" : "Prepare the post-meeting follow-up", { summaryId: summary.id });
  checkContentQuality({ contentType: "meeting_summary", entityType: "meeting", entityId: meetingId,
    relatedContentId: summary.id, content: qualityContent });
  if (input.status === "saved") db.prepare("UPDATE meetings SET status='summary_saved', updated_at=CURRENT_TIMESTAMP WHERE id=?").run(meetingId);
  return getMeetingWorkspaceDetail("meeting", meetingId);
}

export async function generatePostMeetingFollowUp(meetingId: number, channel: string, kind: string) {
  const detail = getMeetingWorkspaceDetail("meeting", meetingId) as any;
  const summary = detail.summaries.find((item: any) => item.status === "saved") || detail.summaries[0];
  if (!summary) throw new Error("Save a meeting summary before generating a post-meeting follow-up.");
  const generated = await generatePostMeetingFollowUpDraft({ meeting: detail.meeting, lead: detail.context.lead,
    company: detail.context.company, summary }, channel, kind) as any;
  const event = communicationEventsRepo.create({ leadId: detail.meeting.leadId, companyId: detail.meeting.companyId,
    type: "post_meeting_follow_up_drafted", channel, direction: "outbound", status: "draft",
    subject: generated.subject || "", body: generated.message || "", summary: "Post-meeting follow-up draft",
    source: "explicit_ai_generation", metadata: { meetingId, summaryId: summary.id, kind, rationale: generated.reason || "" },
    isCurrentDraft: true, nextAction: "Review and send the post-meeting follow-up" }) as any;
  const quality = checkContentQuality({ contentType: "follow_up_message", entityType: "communication_event",
    entityId: event.id, relatedContentId: event.id, content: event.body, channel,
    sourceFacts: { priorRelationship: true, meetingConfirmed: true, leadName: detail.context.lead?.name || "", companyName: detail.context.company?.name || "", hasSourceEvidence: true },
    controls: { deliveryMode: channel === "email" ? "confirmation_only" : "copy_only" } });
  return { event: { ...event, quality }, detail: getMeetingWorkspaceDetail("meeting", meetingId) };
}

export function markPostMeetingFollowUpSent(meetingId: number, eventId: number, sentAt?: string) {
  const event = communicationEventsRepo.get(eventId) as any;
  if (!event || event.type !== "post_meeting_follow_up_drafted" || Number(event.metadata?.meetingId) !== meetingId) {
    throw new Error("Post-meeting follow-up draft not found for this meeting.");
  }
  markCommunicationSent(eventId, sentAt);
  communicationEventsRepo.update(eventId, { type: "post_meeting_follow_up_sent", status: "sent",
    isCurrentDraft: false, nextAction: "Wait for the lead response or review the commercial handoff" });
  return getMeetingWorkspaceDetail("meeting", meetingId);
}

export function createMeetingHandoff(meetingId: number, kind: string, note = "") {
  const meeting = requireMeeting(meetingId);
  const labels: Record<string, [string, string]> = {
    proposal_opportunity: ["Proposal opportunity identified after meeting", "Prepare proposal requirements in Phase 16"],
    presentation_needed: ["Presentation needed after meeting", "Prepare presentation requirements in Phase 16"],
    scope_required: ["Scope definition required", "Collect and confirm scope inputs"],
    executive_deck_needed: ["Executive deck needed", "Prepare executive deck requirements in Phase 16"],
    follow_up_proposal_requested: ["Follow-up proposal requested", "Prepare proposal requirements in Phase 16"]
  };
  const [summary, nextAction] = labels[kind] || ["Commercial handoff recorded", "Review the next action"];
  const event = communicationEventsRepo.create({ leadId: meeting.lead_id, companyId: meeting.company_id,
    type: kind, channel: "internal", direction: "internal", status: "handoff", summary, body: note,
    source: "meeting_workspace", metadata: { meetingId, generationDeferred: true }, nextAction });
  db.prepare("UPDATE leads SET priority_action=?, sync_status='dirty', updated_at=CURRENT_TIMESTAMP WHERE id=?").run(nextAction, meeting.lead_id);
  return { event, detail: getMeetingWorkspaceDetail("meeting", meetingId) };
}

function saveSummary(meetingId: number, input: any) {
  const meeting = requireMeeting(meetingId);
  const result = db.prepare(`INSERT INTO meeting_summaries
    (meeting_id, lead_id, company_id, result, summary, needs_json, pain_points_json, objections_json,
     questions_json, answers_json, promised_actions_json, documents_requested_json, buying_signals_json,
     proposal_requested, presentation_requested, next_follow_up_date, opportunity_stage, notes,
     next_recommended_action, source_transcript_id, supersedes_summary_id, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(meetingId, meeting.lead_id, meeting.company_id, input.result || "", input.summary || "",
      JSON.stringify(input.needs || []), JSON.stringify(input.painPoints || []), JSON.stringify(input.objections || []),
      JSON.stringify(input.questionsAsked || []), JSON.stringify(input.answersGiven || []), JSON.stringify(input.promisedActions || []),
      JSON.stringify(input.documentsRequested || []), JSON.stringify(input.buyingSignals || []), input.proposalRequested ? 1 : 0,
      input.presentationRequested ? 1 : 0, input.nextFollowUpDate || "", input.opportunityStage || "", input.notes || "",
      input.nextRecommendedAction || "", input.sourceTranscriptId || null, input.supersedesSummaryId || null, input.status || "saved");
  return hydrateSummary(db.prepare("SELECT * FROM meeting_summaries WHERE id=?").get(Number(result.lastInsertRowid)) as any);
}

function recordMeetingEvent(meetingId: number, type: string, summary: string, nextAction: string, metadata: Record<string, unknown>) {
  const meeting = requireMeeting(meetingId);
  return communicationEventsRepo.create({ leadId: meeting.lead_id, companyId: meeting.company_id, type,
    channel: "calendar", direction: "internal", status: "recorded", summary, source: "meeting_workspace",
    metadata: { meetingId, ...metadata }, nextAction });
}

function linkSourceEvent(meetingId: number, eventId?: number | null) {
  if (!eventId) return;
  db.prepare("INSERT OR IGNORE INTO meeting_source_events (meeting_id, communication_event_id, relationship_type) VALUES (?, ?, 'source')").run(meetingId, eventId);
}

function requireMeeting(id: number) {
  const meeting = db.prepare("SELECT * FROM meetings WHERE id=?").get(id) as any;
  if (!meeting) throw new Error("Meeting not found.");
  return meeting;
}
function requireLead(id: number) {
  const lead = db.prepare("SELECT * FROM leads WHERE id=?").get(id) as any;
  if (!lead) throw new Error("Lead not found.");
  return lead;
}

function getContext(leadId: number, companyId?: number | null) {
  const lead = db.prepare(`SELECT l.*, p.snapshot AS p3_snapshot, p.card AS p3_card FROM leads l
    LEFT JOIN p3_analysis p ON p.lead_id=l.id WHERE l.id=?`).get(leadId) as any;
  const company = companyId ? db.prepare(`SELECT c.*, b.snapshot AS b3_snapshot, b.card AS b3_card FROM companies c
    LEFT JOIN b3_profiles b ON b.company_id=c.id WHERE c.id=?`).get(companyId) as any : null;
  const companyInofit = companyId ? db.prepare("SELECT * FROM inofit_offers WHERE scope_type='company' AND company_id=? ORDER BY id DESC LIMIT 1").get(companyId) : null;
  const leadInofit = companyId ? db.prepare(`SELECT * FROM inofit_offers
    WHERE scope_type='lead_entry' AND lead_id=? AND company_id=? AND status='active'`).get(leadId, companyId) : null;
  const leadBrief = decisionBriefsRepo.latest("lead_decision", "lead", leadId, false);
  const companyBrief = companyId ? decisionBriefsRepo.latest("company_entry", "company", companyId, false) : null;
  const events = communicationEventsRepo.listForLead(leadId) as any[];
  return { lead, company, companyInofit, leadInofit, leadBrief, companyBrief,
    latestOutreach: events.find((event) => ["outreach_sent", "follow_up_sent"].includes(event.type)) || null,
    latestReply: events.find((event) => event.type === "lead_reply") || null };
}

const meetingSelect = `SELECT m.*, l.name AS lead_name, l.job_title, l.contact_category, l.priority_level,
  l.priority_score, l.email AS lead_email, l.phone, l.linkedin_url, l.company AS legacy_company,
  c.name AS company_name,
  (SELECT id FROM decision_briefs b WHERE b.entity_type='meeting' AND b.entity_id=m.id AND b.brief_type='meeting_prep' AND b.status='active' ORDER BY id DESC LIMIT 1) AS brief_id,
  (SELECT generated_at FROM decision_briefs b WHERE b.entity_type='meeting' AND b.entity_id=m.id AND b.brief_type='meeting_prep' AND b.status='active' ORDER BY id DESC LIMIT 1) AS brief_generated_at,
  (SELECT COUNT(*) FROM meeting_brief_reviews r WHERE r.meeting_id=m.id) AS brief_review_count,
  (SELECT COUNT(*) FROM meeting_transcripts t WHERE t.meeting_id=m.id) AS transcript_count,
  (SELECT COUNT(*) FROM meeting_summaries s WHERE s.meeting_id=m.id) AS summary_count,
  (SELECT COUNT(*) FROM meeting_summaries s WHERE s.meeting_id=m.id AND s.status='saved') AS saved_summary_count,
  (SELECT COUNT(*) FROM communication_events ce WHERE ce.lead_id=m.lead_id AND json_extract(ce.metadata_json,'$.meetingId')=m.id AND ce.type='post_meeting_follow_up_drafted') AS followup_draft_count,
  (SELECT COUNT(*) FROM communication_events ce WHERE ce.lead_id=m.lead_id AND json_extract(ce.metadata_json,'$.meetingId')=m.id AND ce.type='post_meeting_follow_up_sent') AS followup_sent_count,
  (SELECT COUNT(*) FROM communication_events ce WHERE ce.lead_id=m.lead_id AND json_extract(ce.metadata_json,'$.meetingId')=m.id AND ce.type IN ('proposal_opportunity','presentation_needed','scope_required','executive_deck_needed','follow_up_proposal_requested')) AS handoff_count,
  (SELECT MAX(ce.updated_at) FROM communication_events ce WHERE ce.lead_id=m.lead_id
    AND ce.type IN ('lead_reply','outreach_sent','follow_up_sent','response_draft','outreach_draft','message_copied')) AS latest_communication_at
  FROM meetings m LEFT JOIN leads l ON l.id=m.lead_id LEFT JOIN companies c ON c.id=m.company_id`;

const opportunitySelect = `SELECT ce.*, l.name AS lead_name, l.job_title, l.contact_category, l.priority_level,
  l.priority_score, l.email AS lead_email, l.phone, l.linkedin_url, l.company AS legacy_company,
  c.name AS company_name FROM communication_events ce JOIN leads l ON l.id=ce.lead_id
  LEFT JOIN companies c ON c.id=ce.company_id`;

function hydrateOpportunity(row: any) {
  const engagementLifecycle = lifecycleForLead(row.lead_id);
  return { key: `opportunity-${row.id}`, kind: "opportunity", id: row.id, leadId: row.lead_id, companyId: row.company_id,
    title: row.summary || "Meeting opportunity", objective: row.body || row.summary || "", leadName: row.lead_name,
    role: row.job_title || "", companyName: row.company_name || row.legacy_company || "", contactCategory: row.contact_category || "",
    priorityLevel: row.priority_level || "", priorityScore: row.priority_score || 0,
    operationalState: row.type === "meeting_proposed" ? "meeting_proposed" : "meeting_opportunity",
    status: row.status, startsAt: "", timezone: "", meetingType: "", meetLink: "", sourceEventId: row.id,
    nextAction: row.next_action || (row.type === "meeting_proposed" ? "Confirm a meeting time" : "Schedule a focused meeting"),
    reason: row.summary || "Conversation handoff", lifecycleState: engagementLifecycle.state, engagementLifecycle };
}

function hydrateMeetingListItem(row: any) {
  const item = hydrateMeeting(row);
  const engagementLifecycle = lifecycleForLead(row.lead_id);
  return { ...item, operationalState: operationalState(row), reason: stateReason(operationalState(row)),
    nextAction: nextActionForState(operationalState(row)), lifecycleState: engagementLifecycle.state, engagementLifecycle };
}

function hydrateMeeting(row: any) {
  return { key: `meeting-${row.id}`, kind: "meeting", id: row.id, leadId: row.lead_id, companyId: row.company_id,
    sourceEventId: row.source_communication_event_id, title: row.title, objective: row.objective || "",
    leadName: row.lead_name || "Unlinked meeting", role: row.job_title || "", companyName: row.company_name || row.legacy_company || "",
    contactCategory: row.contact_category || "", priorityLevel: row.priority_level || "", priorityScore: row.priority_score || 0,
    email: row.lead_email || row.email || "", phone: row.phone || "", linkedinUrl: row.linkedin_url || "",
    startsAt: row.starts_at, durationMinutes: row.duration_minutes, timezone: row.timezone || "",
    meetingType: row.meeting_type || "online", location: row.location || "", attendees: parseJson(row.attendees_json, []),
    description: row.description || "", internalNotes: row.internal_notes || row.notes || "", status: row.status || "scheduled",
    heldAt: row.held_at || "", calendarEventId: row.calendar_event_id || "", meetLink: row.meet_link || "",
    addMeet: Boolean(row.add_meet), briefId: row.brief_id || null, briefGeneratedAt: row.brief_generated_at || "",
    briefReviewed: Number(row.brief_review_count || 0) > 0, transcriptCount: Number(row.transcript_count || 0),
    summaryCount: Number(row.summary_count || 0), savedSummaryCount: Number(row.saved_summary_count || 0),
    followUpDraftCount: Number(row.followup_draft_count || 0), followUpSentCount: Number(row.followup_sent_count || 0),
    handoffCount: Number(row.handoff_count || 0), updatedAt: row.updated_at || row.created_at };
}

function operationalState(row: any) {
  if (["archived", "completed", "cancelled"].includes(row.status) || Number(row.followup_sent_count || 0) > 0) return "completed";
  if (Number(row.handoff_count || 0) > 0) return "handoff";
  if (Number(row.saved_summary_count || 0) > 0 && Number(row.followup_draft_count || 0) > 0 && Number(row.followup_sent_count || 0) === 0) return "post_meeting_follow_up";
  if (Number(row.saved_summary_count || 0) > 0 && Number(row.followup_draft_count || 0) === 0) return "post_meeting_follow_up";
  if (Number(row.transcript_count || 0) > 0 && Number(row.summary_count || 0) === 0) return "transcript_available";
  const starts = new Date(row.starts_at).getTime();
  if (row.status === "held" || (Number.isFinite(starts) && starts < Date.now() && Number(row.saved_summary_count || 0) === 0)) return "summary_needed";
  if (isToday(row.starts_at)) return "meeting_today";
  if (!row.brief_id || briefState(row, { generated_at: row.brief_generated_at }) === "stale") return "prep_needed";
  if (row.brief_id) return "brief_ready";
  return "meeting_scheduled";
}

function briefState(meeting: any, brief: any) {
  if (!brief) return missingBriefContext(meeting).length ? "blocked" : "missing";
  const generated = new Date(brief.generated_at || brief.generatedAt || 0).getTime();
  const scheduleChanged = ["scheduled", "proposed"].includes(String(meeting.status || ""))
    ? new Date(meeting.updated_at || meeting.updatedAt || meeting.created_at || 0).getTime() : 0;
  const changed = Math.max(scheduleChanged, new Date(meeting.latest_communication_at || 0).getTime());
  return changed > generated + 1000 ? "stale" : "ready";
}

function missingBriefContext(meeting: any) {
  const missing: string[] = [];
  if (!meeting.lead_id) missing.push("lead context");
  if (!meeting.company_id) missing.push("company context");
  if (!String(meeting.objective || "").trim()) missing.push("meeting objective");
  if (!String(meeting.starts_at || "").trim()) missing.push("meeting date");
  return missing;
}

function hydrateSummary(row: any) {
  return { id: row.id, meetingId: row.meeting_id, result: row.result || "", summary: row.summary || "",
    needs: parseJson(row.needs_json, []), painPoints: parseJson(row.pain_points_json, []), objections: parseJson(row.objections_json, []),
    questionsAsked: parseJson(row.questions_json, []), answersGiven: parseJson(row.answers_json, []), promisedActions: parseJson(row.promised_actions_json, []),
    documentsRequested: parseJson(row.documents_requested_json, []), buyingSignals: parseJson(row.buying_signals_json, []),
    proposalRequested: Boolean(row.proposal_requested), presentationRequested: Boolean(row.presentation_requested),
    nextFollowUpDate: row.next_follow_up_date || "", opportunityStage: row.opportunity_stage || "", notes: row.notes || "",
    nextRecommendedAction: row.next_recommended_action || "", sourceTranscriptId: row.source_transcript_id || null,
    supersedesSummaryId: row.supersedes_summary_id || null, status: row.status, createdAt: row.created_at, updatedAt: row.updated_at };
}
function hydrateTranscript(row: any) {
  return { id: row.id, meetingId: row.meeting_id, source: row.source, status: row.status, importedAt: row.imported_at,
    transcriptText: row.transcript_text || "", selectedExcerpts: parseJson(row.selected_excerpts_json, []), metadata: parseJson(row.metadata_json, {}),
    rawStorageConfirmed: Boolean(row.raw_storage_confirmed) };
}
function parseJson<T>(value: string, fallback: T): T { try { return JSON.parse(value || "") as T; } catch { return fallback; } }
function readableBrief(payload: any) { return Object.entries(payload || {}).map(([key, value]) => `${key.replace(/_/g, " ")}: ${Array.isArray(value) ? value.join("; ") : String(value || "")}`).join("\n"); }
function cleanBriefValue(value: unknown): unknown { if (Array.isArray(value)) return value.map(cleanText).filter(Boolean); return cleanText(value); }
function cleanText(value: unknown): string { if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value).replace(/\[object Object\]/gi, "").trim(); if (Array.isArray(value)) return value.map(cleanText).filter(Boolean).join("; "); return ""; }
function isToday(value: string) { const date = new Date(value); const now = new Date(); return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate(); }
function queueReason(key: string) { return ({ replied_needs_meeting: "Replies ready for a meeting decision", meeting_opportunity: "Qualified conversation handoffs", meeting_proposed: "Times proposed, confirmation pending", meeting_scheduled: "Scheduled records", prep_needed: "Brief missing or stale", brief_ready: "Current prep available", meeting_today: "Meetings happening today", summary_needed: "Held or elapsed meetings", transcript_available: "Notes ready for review", post_meeting_follow_up: "Saved summary, follow-up needed", handoff: "Proposal or presentation next step", completed: "Closed meeting actions" } as Record<string, string>)[key] || "Review required"; }
function stateReason(key: string) { return queueReason(key); }
function nextActionForState(key: string) { return ({ prep_needed: "Generate meeting brief", brief_ready: "Review meeting brief", meeting_today: "Open meeting brief", summary_needed: "Add meeting summary", transcript_available: "Generate summary draft", post_meeting_follow_up: "Draft post-meeting follow-up", handoff: "Review commercial handoff", completed: "Review history" } as Record<string, string>)[key] || "Review meeting"; }

function lifecycleForLead(leadId: number) {
  const lead = db.prepare(`SELECT id, phone, email, linkedin_url AS linkedinUrl, platform, msg,
    date_msg_sent AS dateMsgSent, date_to_followup AS dateToFollowup, answer, status
    FROM leads WHERE id=?`).get(leadId) as any;
  const events = communicationEventsRepo.listForLead(leadId) as any[];
  return deriveEngagementLifecycle(lead || { id: leadId }, events);
}
