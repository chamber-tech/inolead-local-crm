import { db } from "../db";
import { communicationEventsRepo, type CommunicationEventInput } from "../db/repositories/communicationEvents.repo";
import { auditLeadMessage } from "./audit/messageAudit.service";
import { getLead, listLeads, saveGeneratedFollowup } from "./leads.service";
import { markReplied } from "./lifecycle.service";
import { addDaysIso } from "../utils";
import { buildSuggestedResponse } from "./suggestedResponse.service";
import { buildFollowUpDraft } from "./followUpDraft.service";
import { generateSelectedOutreachAutomation } from "./ai/aiClient";
import { checkCommunicationEventQuality, latestCommunicationQuality } from "./contentQuality.service";
import { conversationStateFromLifecycle, deriveEngagementLifecycle } from "./engagementLifecycle.service";

type ClientTimeInput = Pick<CommunicationEventInput, "clientOccurredAt" | "clientTimeZone" | "clientUtcOffsetMinutes">;

export function listConversationWorkspace() {
  return (listLeads("WHERE l.status != 'archived'") as any[]).map((lead) => summarizeConversation(lead));
}

export function getCommunicationTimeline(leadId: number) {
  const lead = getLead(leadId) as any;
  if (!lead) throw new Error("Lead not found.");
  return { lead, events: withQuality(communicationEventsRepo.listActiveForLead(leadId) as any[]),
    removedEvents: communicationEventsRepo.listRemovedForLead(leadId), summary: summarizeConversation(lead) };
}

export function createCommunicationEvent(leadId: number, input: Omit<CommunicationEventInput, "leadId" | "companyId">) {
  const lead = getLead(leadId) as any;
  if (!lead) throw new Error("Lead not found.");
  const wantsReview = input.status === "reviewed";
  const event = communicationEventsRepo.create({ ...input, metadata: occurrenceMetadata(input.metadata, input), status: wantsReview ? "draft" : input.status,
    leadId, companyId: lead.primaryCompanyId || null }) as any;
  if (input.type === "outreach_draft" && input.body) syncCurrentOutreach(leadId, input.body, input.channel || lead.platform || "LinkedIn");
  const quality = qualityEligible(event) ? checkCommunicationEventQuality(event.id) as any : null;
  if (wantsReview) applyReviewGate(event, quality, Boolean(input.qualityOverride), input.qualityOverrideAcknowledgement);
  return attachQuality(communicationEventsRepo.get(event.id) as any);
}

export function updateCommunicationEvent(id: number, input: Partial<CommunicationEventInput>) {
  const event = communicationEventsRepo.get(id) as any;
  if (!event) throw new Error("Communication event not found.");
  const wantsReview = input.status === "reviewed";
  const updated = communicationEventsRepo.update(id, { ...input, metadata: occurrenceMetadata(input.metadata || event.metadata, input), status: wantsReview ? "draft" : input.status }) as any;
  if (event.type === "outreach_draft" && input.body) syncCurrentOutreach(event.leadId, input.body, input.channel || event.channel);
  const quality = qualityEligible(updated) && (input.body !== undefined || wantsReview)
    ? checkCommunicationEventQuality(id) as any : latestCommunicationQuality(id, updated.body) as any;
  if (wantsReview) applyReviewGate(updated, quality, Boolean(input.qualityOverride), input.qualityOverrideAcknowledgement);
  return attachQuality(communicationEventsRepo.get(id) as any);
}

export function editCommunicationEvent(id: number, input: Partial<CommunicationEventInput> & { editReason?: string }) {
  const event = communicationEventsRepo.get(id) as any;
  if (!event) throw new Error("Communication event not found.");
  if (event.isRemovedFromActiveThread) throw new Error("Restore this event before editing it.");
  const editedAt = new Date().toISOString();
  const originalContentSnapshot = { body: event.body || "", subject: event.subject || "", summary: event.summary || "",
    channel: event.channel || "", status: event.status || "", capturedAt: editedAt };
  const history = correctionHistory(event.metadata, { correctionType: "content_edited", correctedAt: editedAt,
    reason: input.editReason || "User corrected the local CRM record.", originalContentSnapshot });
  const deliveryMethod = String(event.metadata?.deliveryMethod || "").toLowerCase();
  const wasSent = event.status === "sent" || Boolean(event.sentAt);
  const isDraft = ["outreach_draft", "response_draft", "follow_up_draft", "post_meeting_follow_up_drafted"].includes(event.type);
  const metadata = { ...(event.metadata || {}), editedAt, editReason: input.editReason || "User corrected the local CRM record.",
    correctionType: wasSent ? "local_sent_record_edit" : event.type === "lead_reply" ? "captured_reply_edit" : "content_edit",
    originalContentSnapshot, correctionHistory: history, qualityStaleBecauseEdited: true } as Record<string, unknown>;
  delete metadata.qualityOverride;
  const updated = communicationEventsRepo.update(id, { body: input.body, subject: input.subject, summary: input.summary,
    channel: input.channel, metadata, status: isDraft && !wasSent ? "draft" : event.status,
    isCurrentDraft: isDraft && !wasSent ? event.isCurrentDraft : false,
    nextAction: isDraft && !wasSent ? "Run quality check and review the edited draft" : event.nextAction }) as any;
  if (isDraft && !wasSent && input.body !== undefined) syncCurrentOutreach(event.leadId, input.body, input.channel || event.channel);
  recomputeLeadLifecycle(event.leadId);
  return { event: attachQuality(updated), lead: getLead(event.leadId), externalDeliveryUnchanged: wasSent || deliveryMethod === "gmail" };
}

export function removeCommunicationEvent(id: number, input: { reason?: string } & ClientTimeInput) {
  const event = communicationEventsRepo.get(id) as any;
  if (!event) throw new Error("Communication event not found.");
  if (event.isRemovedFromActiveThread) return { event, lead: getLead(event.leadId) };
  const removedAt = new Date().toISOString();
  const gmailRecord = String(event.metadata?.deliveryMethod || "").toLowerCase() === "gmail" && (event.status === "sent" || Boolean(event.sentAt));
  const entry = { correctionType: gmailRecord ? "gmail_local_record_hidden" : "removed_from_active_thread", correctedAt: removedAt,
    reason: input.reason || "Removed from the active conversation by the user." };
  const metadata = correctionOccurrenceMetadata({ ...(event.metadata || {}), isRemovedFromActiveThread: true, removedAt,
    removedReason: input.reason || "Removed from the active conversation by the user.", removedByUser: true,
    correctionType: entry.correctionType, statusBeforeRemoval: event.status,
    wasCurrentDraftBeforeRemoval: event.isCurrentDraft, requiresResponseBeforeRemoval: event.requiresResponse,
    correctionHistory: correctionHistory(event.metadata, entry) }, input);
  communicationEventsRepo.update(id, { metadata, status: "removed_from_active", isCurrentDraft: false,
    requiresResponse: false, nextAction: "" });
  recomputeLeadLifecycle(event.leadId);
  return { event: communicationEventsRepo.get(id), lead: getLead(event.leadId),
    externalDeliveryUnchanged: gmailRecord || event.status === "sent" || Boolean(event.sentAt) };
}

export function restoreCommunicationEvent(id: number, input: ClientTimeInput) {
  const event = communicationEventsRepo.get(id) as any;
  if (!event) throw new Error("Communication event not found.");
  if (!event.isRemovedFromActiveThread) return { event: attachQuality(event), lead: getLead(event.leadId) };
  const restoredAt = new Date().toISOString();
  const restoredBase = { ...(event.metadata || {}) } as Record<string, unknown>;
  if (event.sentAt) restoredBase.clientOccurredAt = canonicalOccurredAt(event.sentAt);
  else if (event.type === "message_copied" && event.createdAt) restoredBase.clientOccurredAt = canonicalOccurredAt(event.createdAt);
  const metadata = correctionOccurrenceMetadata({ ...restoredBase, isRemovedFromActiveThread: false, restoredAt,
    restoredByUser: true, correctionType: "restored_to_active_thread",
    correctionHistory: correctionHistory(event.metadata, { correctionType: "restored_to_active_thread", correctedAt: restoredAt }) }, input);
  const wantsCurrent = Boolean(event.metadata?.wasCurrentDraftBeforeRemoval);
  const hasCurrent = (communicationEventsRepo.listActiveForLead(event.leadId) as any[])
    .some(active => active.type === event.type && active.channel === event.channel && active.isCurrentDraft);
  communicationEventsRepo.update(id, { metadata, status: String(event.metadata?.statusBeforeRemoval || "recorded"),
    isCurrentDraft: wantsCurrent && !hasCurrent, requiresResponse: Boolean(event.metadata?.requiresResponseBeforeRemoval),
    nextAction: event.nextAction || (wantsCurrent && !hasCurrent ? "Review restored draft" : "Review restored event") });
  recomputeLeadLifecycle(event.leadId);
  return { event: attachQuality(communicationEventsRepo.get(id) as any), lead: getLead(event.leadId) };
}

export function undoCommunicationSent(id: number, input: { reason?: string } & ClientTimeInput) {
  const event = communicationEventsRepo.get(id) as any;
  if (!event) throw new Error("Communication event not found.");
  if (event.isRemovedFromActiveThread) throw new Error("Restore this event before correcting its sent state.");
  if (String(event.metadata?.deliveryMethod || "").toLowerCase() === "gmail") {
    throw new Error("A Gmail message cannot be unsent here. Hide the local event or add a local correction instead.");
  }
  if (event.status !== "sent" && !event.sentAt) throw new Error("This event is not marked as sent.");
  const correctedAt = new Date().toISOString();
  const metadata = correctionOccurrenceMetadata({ ...(event.metadata || {}), correctionType: "manual_sent_mark_undone",
    sentMarkUndoneAt: correctedAt, sentMarkUndoReason: input.reason || "User corrected a mistaken local sent mark.",
    previousSentAt: event.sentAt || "", correctionHistory: correctionHistory(event.metadata, {
      correctionType: "manual_sent_mark_undone", correctedAt, reason: input.reason || "User corrected a mistaken local sent mark.", previousSentAt: event.sentAt || ""
    }) }, input);
  const isDraft = ["outreach_draft", "response_draft", "follow_up_draft", "post_meeting_follow_up_drafted"].includes(event.type);
  communicationEventsRepo.update(id, { metadata, status: isDraft ? "reviewed" : "recorded", sentAt: "",
    isCurrentDraft: isDraft, requiresResponse: false, nextAction: isDraft ? "Review the local correction before use" : "Review local delivery record" });
  recomputeLeadLifecycle(event.leadId);
  return { event: attachQuality(communicationEventsRepo.get(id) as any), lead: getLead(event.leadId), externalDeliveryUnchanged: true };
}

export function replaceCommunicationEvent(id: number, body: string, subject = "", summary = "", clientTime: ClientTimeInput = {}) {
  const current = communicationEventsRepo.get(id) as any;
  if (!current) throw new Error("Communication event not found.");
  communicationEventsRepo.update(id, { isCurrentDraft: false, status: "replaced" });
  return createCommunicationEvent(current.leadId, {
    type: current.type,
    channel: current.channel,
    direction: current.direction,
    status: "draft",
    subject,
    body,
    summary: summary || "Reviewed replacement draft",
    source: "manual_replacement",
    metadata: occurrenceMetadata({ replacementConfirmed: true }, clientTime),
    replacedEventId: id,
    isCurrentDraft: true,
    requiresResponse: false,
    nextAction: "Review and send"
  });
}

export function captureLeadReply(leadId: number, body: string, channel: string, receivedAt?: string, clientTime: ClientTimeInput = {}) {
  const lead = getLead(leadId) as any;
  if (!lead) throw new Error("Lead not found.");
  const event = communicationEventsRepo.create({
    leadId, companyId: lead.primaryCompanyId || null, type: "lead_reply", channel,
    direction: "inbound", status: "received", body, summary: "Lead reply captured",
    source: "manual_reply_capture", metadata: occurrenceMetadata({ receivedAt: receivedAt || clientTime.clientOccurredAt || new Date().toISOString() }, clientTime),
    requiresResponse: true, nextAction: "Review the reply and prepare a response"
  });
  markReplied(leadId, body);
  return { event, lead: getLead(leadId) };
}

export function markCommunicationSent(id: number, sentAt?: string, deliveryMethod?: "manual" | "gmail", clientTime: ClientTimeInput = {}) {
  const event = communicationEventsRepo.get(id) as any;
  if (!event) throw new Error("Communication event not found.");
  if (!event.body) throw new Error("Cannot mark an empty message as sent.");
  const quality = latestCommunicationQuality(id, event.body) as any || checkCommunicationEventQuality(id) as any;
  if (quality.status === "blocked") throw new Error("Quality check blocked this message. Revise it before sending.");
  if (quality.status === "warning" && !event.metadata?.qualityOverride) throw new Error("Approve the quality warning before sending this message.");
  if (event.status !== "reviewed") throw new Error("Save this message as a reviewed draft before sending.");
  const occurredAt = canonicalOccurredAt(sentAt || clientTime.clientOccurredAt);
  const date = localDateFromOccurrence(occurredAt, clientTime.clientUtcOffsetMinutes);
  const metadata = occurrenceMetadata({ ...(event.metadata || {}), deliveryMethod: deliveryMethod || "manual",
    ...(deliveryMethod === "gmail" ? { gmailConfirmedAt: occurredAt } : { manualSendConfirmedAt: occurredAt }) }, clientTime);
  communicationEventsRepo.update(id, { status: "sent", sentAt: occurredAt, metadata, isCurrentDraft: false, requiresResponse: true, nextAction: "Wait for reply" });
  const isFollowUp = event.type === "follow_up_draft";
  db.prepare(`UPDATE leads SET date_msg_sent=?, date_to_followup=?, status=?, sync_status='dirty', updated_at=CURRENT_TIMESTAMP WHERE id=?`)
    .run(date, addDaysIso(date, isFollowUp ? 5 : 3), isFollowUp ? "followup_waiting_response" : "waiting_response", event.leadId);
  db.prepare("INSERT INTO outreach_events (lead_id, channel, message, event_type, sent_at) VALUES (?, ?, ?, ?, ?)")
    .run(event.leadId, event.channel || "manual", event.body, isFollowUp ? "followup" : "initial", date);
  if (!isFollowUp) db.prepare("INSERT INTO followups (lead_id, due_date, status) VALUES (?, ?, 'due')").run(event.leadId, addDaysIso(date, 3));
  return { event: communicationEventsRepo.get(id), lead: getLead(event.leadId) };
}

export function recordCopy(id: number, clientTime: ClientTimeInput = {}) {
  const event = communicationEventsRepo.get(id) as any;
  if (!event) throw new Error("Communication event not found.");
  if (!event.body) throw new Error("Cannot copy empty message content.");
  const quality = latestCommunicationQuality(id, event.body) as any || checkCommunicationEventQuality(id) as any;
  if (quality.status === "blocked") throw new Error("Quality check found a hard safety block. Revise the message before copying it.");
  if (quality.status === "warning" && !event.metadata?.qualityOverride) throw new Error("Quality check found review warnings. Approve them explicitly before copying this message.");
  if (event.status !== "reviewed") throw new Error("Quality check and human review are required before copying this message.");
  return communicationEventsRepo.create({ leadId: event.leadId, companyId: event.companyId, type: "message_copied",
    channel: event.channel, direction: "internal", status: "recorded", summary: `Copied ${event.channel || "manual"} message`,
    source: "workspace_copy", metadata: occurrenceMetadata({ copiedEventId: id }, clientTime), nextAction: "Send manually, then mark sent" });
}

export async function generateResponseDraft(eventId: number, channel?: string, instruction?: string, clientTime: ClientTimeInput = {}) {
  const reply = communicationEventsRepo.get(eventId) as any;
  if (!reply || reply.type !== "lead_reply") throw new Error("Select a captured lead reply first.");
  const lead = getLead(reply.leadId) as any;
  const result = await buildSuggestedResponse(lead, reply.body, channel || reply.channel, instruction) as any;
  return createCommunicationEvent(reply.leadId, {
    type: "response_draft", channel: result.channel || channel || reply.channel || "linkedin", direction: "outbound",
    status: "draft", subject: result.subject || "", body: result.message || result.body || "",
    summary: "Suggested response generated for review", source: "explicit_ai_generation",
    metadata: occurrenceMetadata({ basedOnReplyEventId: eventId, rationale: result.reason || "" }, clientTime), replyToEventId: eventId,
    isCurrentDraft: true, nextAction: "Review and send" });
}

export async function generateFollowUpDraft(leadId: number, channel?: string, clientTime: ClientTimeInput = {}) {
  const lead = getLead(leadId) as any;
  if (!lead) throw new Error("Lead not found.");
  const result = await buildFollowUpDraft(lead, channel);
  saveGeneratedFollowup(leadId, result);
  return createCommunicationEvent(leadId, {
    type: "follow_up_draft", channel: result.channel, direction: "outbound", status: "draft", body: result.body,
    summary: `Follow-up draft for ${result.channel}`, source: "explicit_ai_generation",
    metadata: occurrenceMetadata({ primaryChannel: result.primaryChannel || "", backupChannel: result.backupChannel || "" }, clientTime),
    isCurrentDraft: true, nextAction: "Review and send follow-up" });
}

export async function generateOutreachDraft(leadId: number, channel?: string, clientTime: ClientTimeInput = {}) {
  const lead = getLead(leadId) as any;
  if (!lead) throw new Error("Lead not found.");
  const sourceEvidence = db.prepare(`SELECT source_type AS sourceType, title, excerpt, confidence FROM source_evidence
    WHERE lead_id=? OR (? IS NOT NULL AND company_id=?) ORDER BY created_at DESC LIMIT 20`)
    .all(leadId, lead.primaryCompanyId || null, lead.primaryCompanyId || null);
  const result = await generateSelectedOutreachAutomation({
    research: { lead, p3Snapshot: lead.p3Snapshot || "", p3Card: lead.p3Card || "" },
    b3: { b3Snapshot: lead.b3Snapshot || "", b3Card: lead.b3Card || "" },
    fit: { inofitOffer: lead.inofitOffer || "", companyInofitOffer: lead.companyInofitOffer || "" },
    selectedOpportunity: { type: lead.messageType || lead.contactCategory || "", title: lead.priorityAction || "", firstScope: lead.inofitOffer || "" },
    sourceEvidence,
    requestedChannel: channel || lead.platform || "linkedin"
  }) as any;
  if (result.relationshipReviewRequired) throw new Error(result.relationshipReviewMessage || "Relationship type needs review before outreach generation.");
  const selected = channel && result[channel] ? channel : result.primaryChannel || ["linkedin", "email", "whatsapp"].find((key) => result[key]) || "linkedin";
  return createCommunicationEvent(leadId, { type: "outreach_draft", channel: selected, direction: "outbound",
    status: "draft", body: result[selected] || "", summary: "AI outreach draft generated for review",
    source: "explicit_ai_generation", metadata: occurrenceMetadata({ salutationChoice: result.salutationChoice || "", salutationReason: result.salutationReason || "",
      relationshipType: result.relationshipType || "", relationshipConfidence: result.relationshipConfidence || "", policyVersion: "linkedin-relationship-aware-v2" }, clientTime),
    isCurrentDraft: true, nextAction: "Review and send" });
}

export function createHandoff(leadId: number, kind: "meeting_opportunity" | "proposal_opportunity" | "presentation_needed", note = "", clientTime: ClientTimeInput = {}) {
  const lead = getLead(leadId) as any;
  if (!lead) throw new Error("Lead not found.");
  const map = {
    meeting_opportunity: { type: "meeting_opportunity", summary: "Commercially qualified for a meeting", next: "Schedule a focused meeting" },
    proposal_opportunity: { type: "proposal_requested", summary: "Proposal opportunity identified", next: "Prepare proposal requirements in Phase 16" },
    presentation_needed: { type: "presentation_requested", summary: "Presentation needed", next: "Prepare presentation requirements in Phase 16" }
  } as const;
  const value = map[kind];
  db.prepare("UPDATE leads SET priority_action=?, sync_status='dirty', updated_at=CURRENT_TIMESTAMP WHERE id=?").run(value.next, leadId);
  const event = communicationEventsRepo.create({ leadId, companyId: lead.primaryCompanyId || null, type: value.type,
    channel: "internal", direction: "internal", status: "handoff", summary: value.summary, body: note,
    source: "conversation_handoff", metadata: occurrenceMetadata({ handoffKind: kind, generationDeferred: true }, clientTime), nextAction: value.next });
  const quality = checkCommunicationEventQuality(Number((event as any).id));
  return { ...(event as any), quality };
}

function summarizeConversation(lead: any) {
  const events = communicationEventsRepo.listActiveForLead(Number(lead.id)) as any[];
  const latest = events[0] || null;
  const currentDraftRaw = events.find((event) => event.isCurrentDraft) || null;
  const currentDraft = currentDraftRaw ? attachQuality(currentDraftRaw) : null;
  const latestReply = events.find((event) => event.type === "lead_reply") || null;
  const hasResponseDraft = events.some((event) => event.type === "response_draft" && event.isCurrentDraft);
  const hasFollowUpDraft = events.some((event) => event.type === "follow_up_draft" && event.isCurrentDraft);
  const hasHandoff = events.some((event) => ["meeting_opportunity", "proposal_requested", "presentation_requested"].includes(event.type));
  const quality = auditLeadMessage(lead);
  let state = "needs_message";
  if (hasHandoff) state = "meeting_opportunity";
  else if (latestReply && !hasResponseDraft) state = "needs_response";
  else if (latestReply) state = "reply_received";
  else if (hasFollowUpDraft) state = "follow_up_drafted";
  else if (lead.dateMsgSent && lead.dateToFollowup && lead.dateToFollowup <= new Date().toISOString().slice(0, 10)) state = "follow_up_needed";
  else if (lead.dateMsgSent) state = "awaiting_reply";
  else if (!currentDraft && !events.length) state = "needs_message";
  else if (!String(lead.msg || "").trim() && !currentDraft) state = "needs_message";
  else if (quality.length) state = "needs_improvement";
  else if (currentDraft?.status === "reviewed") state = "ready_to_send";
  else if (currentDraft) state = "draft_available";
  else state = "ready_to_send";
  const lifecycleEvents = currentDraft ? events.map(event => event.id === currentDraft.id ? currentDraft : event) : events;
  const engagementLifecycle = deriveEngagementLifecycle(lead, lifecycleEvents);
  state = conversationStateFromLifecycle(engagementLifecycle, state);
  return { ...lead, conversationState: state, latestEvent: latest, currentDraft,
    qualityIssues: quality.map((item) => item.reason), eventCount: events.length,
    lifecycleState: engagementLifecycle.state, engagementLifecycle,
    nextAction: engagementLifecycle.nextActionLabel || latest?.nextAction || lead.priorityAction || stateLabel(state) };
}

function syncCurrentOutreach(leadId: number, body: string, channel: string) {
  db.prepare("UPDATE leads SET msg=?, platform=?, sync_status='dirty', updated_at=CURRENT_TIMESTAMP WHERE id=?")
    .run(body, channel, leadId);
}

function stateLabel(state: string) {
  return ({ needs_message: "Create an outreach message", needs_improvement: "Improve the draft", draft_available: "Review the draft",
    ready_to_send: "Send the reviewed message", awaiting_reply: "Wait for reply", reply_received: "Review the reply",
    needs_response: "Prepare a response", follow_up_needed: "Prepare a follow-up", follow_up_drafted: "Review the follow-up",
    meeting_opportunity: "Complete the commercial handoff" } as Record<string, string>)[state] || "Review conversation";
}

function qualityEligible(event: any) {
  return ["outreach_draft", "response_draft", "follow_up_draft", "meeting_opportunity", "proposal_requested", "presentation_requested"].includes(event?.type);
}

function applyReviewGate(event: any, quality: any, override: boolean, acknowledgement?: string) {
  if (!quality) throw new Error("Run a quality check before approving this draft.");
  if (quality.status === "blocked") throw new Error(`Quality check found a hard safety block: ${quality.blockedReasons?.[0] || "revision required"}`);
  if (quality.status === "warning" && !override) throw new Error("Quality check found review warnings. Review them and use Approve anyway if appropriate.");
  const overrideAcknowledgement = "I reviewed these warnings and want to use this outreach.";
  if (event.type === "outreach_draft" && quality.status === "warning" && override && acknowledgement !== overrideAcknowledgement) {
    throw new Error("Confirm that you reviewed the warnings before approving this outreach.");
  }
  const overrideAt = new Date().toISOString();
  const metadata = override && quality.status === "warning"
    ? { ...(event.metadata || {}), qualityOverride: { checkId: quality.id, approvedAt: overrideAt,
      overrideByUser: true, overrideAt, overrideReason: acknowledgement || "Explicit warning override confirmed by user.",
      overriddenQualityStatus: quality.status,
      qualityIssuesAtOverride: [...(quality.issues || []), ...(quality.warnings || [])] } }
    : event.metadata || {};
  communicationEventsRepo.update(event.id, { status: "reviewed", metadata, nextAction: "Send the reviewed message" });
}

function attachQuality(event: any) {
  if (!event) return event;
  return { ...event, quality: latestCommunicationQuality(event.id, event.body || event.summary || "") || null };
}

function withQuality(events: any[]) { return events.map(attachQuality); }

function occurrenceMetadata(metadata: Record<string, unknown> | undefined, input: ClientTimeInput = {}) {
  const occurredAt = canonicalOccurredAt(input.clientOccurredAt);
  return {
    ...(metadata || {}),
    ...(input.clientOccurredAt ? { clientOccurredAt: occurredAt } : {}),
    ...(input.clientTimeZone ? { clientTimeZone: input.clientTimeZone } : {}),
    ...(typeof input.clientUtcOffsetMinutes === "number" ? { clientUtcOffsetMinutes: input.clientUtcOffsetMinutes } : {}),
    serverReceivedAt: new Date().toISOString()
  };
}

function correctionOccurrenceMetadata(metadata: Record<string, unknown>, input: ClientTimeInput = {}) {
  return {
    ...metadata,
    ...(input.clientOccurredAt ? { correctionClientOccurredAt: canonicalOccurredAt(input.clientOccurredAt) } : {}),
    ...(input.clientTimeZone ? { correctionClientTimeZone: input.clientTimeZone } : {}),
    ...(typeof input.clientUtcOffsetMinutes === "number" ? { correctionClientUtcOffsetMinutes: input.clientUtcOffsetMinutes } : {}),
    correctionServerReceivedAt: new Date().toISOString()
  };
}

function correctionHistory(metadata: Record<string, unknown> | undefined, entry: Record<string, unknown>) {
  const existing = Array.isArray(metadata?.correctionHistory) ? metadata.correctionHistory.filter(item => item && typeof item === "object") : [];
  return [...existing.slice(-19), entry];
}

function recomputeLeadLifecycle(leadId: number) {
  const lead = getLead(leadId) as any;
  if (!lead) return;
  const activeEvents = communicationEventsRepo.listActiveForLead(leadId) as any[];
  const lifecycle = deriveEngagementLifecycle(lead, activeEvents);
  const latestReply = activeEvents.find(event => event.type === "lead_reply" || event.direction === "inbound");
  const status = ({ needs_first_message: "new", draft_not_sent: "draft", sent_waiting_reply: "waiting_response",
    follow_up_due: "followup_due", needs_response: "replied", meeting_opportunity: "meeting_opportunity",
    proposal_handoff: "proposal_opportunity" } as Record<string, string>)[lifecycle.state] || lead.status || "new";
  db.prepare(`UPDATE leads SET date_msg_sent=?, date_to_followup=?, answer=?, status=?, sync_status='dirty', updated_at=CURRENT_TIMESTAMP WHERE id=?`)
    .run((lifecycle.latestOutboundAt || "").slice(0, 10), (lifecycle.followUpDueAt || "").slice(0, 10), latestReply?.body || "", status, leadId);
}

function canonicalOccurredAt(value?: string) {
  const parsed = value ? new Date(value) : new Date();
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}

function localDateFromOccurrence(occurredAt: string, utcOffsetMinutes?: number) {
  if (typeof utcOffsetMinutes !== "number") return occurredAt.slice(0, 10);
  return new Date(new Date(occurredAt).getTime() - utcOffsetMinutes * 60_000).toISOString().slice(0, 10);
}
