import { db } from "../db";
import { communicationEventsRepo, type CommunicationEventInput } from "../db/repositories/communicationEvents.repo";
import { auditLeadMessage } from "./audit/messageAudit.service";
import { getLead, listLeads, saveGeneratedFollowup } from "./leads.service";
import { markReplied } from "./lifecycle.service";
import { addDaysIso, todayIso } from "../utils";
import { buildSuggestedResponse } from "./suggestedResponse.service";
import { buildFollowUpDraft } from "./followUpDraft.service";
import { generateSelectedOutreachAutomation } from "./ai/aiClient";
import { checkCommunicationEventQuality, latestCommunicationQuality } from "./contentQuality.service";
import { conversationStateFromLifecycle, deriveEngagementLifecycle } from "./engagementLifecycle.service";

export function listConversationWorkspace() {
  return (listLeads("WHERE l.status != 'archived'") as any[]).map((lead) => summarizeConversation(lead));
}

export function getCommunicationTimeline(leadId: number) {
  const lead = getLead(leadId) as any;
  if (!lead) throw new Error("Lead not found.");
  return { lead, events: withQuality(communicationEventsRepo.listForLead(leadId) as any[]), summary: summarizeConversation(lead) };
}

export function createCommunicationEvent(leadId: number, input: Omit<CommunicationEventInput, "leadId" | "companyId">) {
  const lead = getLead(leadId) as any;
  if (!lead) throw new Error("Lead not found.");
  const wantsReview = input.status === "reviewed";
  const event = communicationEventsRepo.create({ ...input, status: wantsReview ? "draft" : input.status,
    leadId, companyId: lead.primaryCompanyId || null }) as any;
  if (input.type === "outreach_draft" && input.body) syncCurrentOutreach(leadId, input.body, input.channel || lead.platform || "LinkedIn");
  const quality = qualityEligible(event) ? checkCommunicationEventQuality(event.id) as any : null;
  if (wantsReview) applyReviewGate(event, quality, Boolean(input.qualityOverride));
  return attachQuality(communicationEventsRepo.get(event.id) as any);
}

export function updateCommunicationEvent(id: number, input: Partial<CommunicationEventInput>) {
  const event = communicationEventsRepo.get(id) as any;
  if (!event) throw new Error("Communication event not found.");
  const wantsReview = input.status === "reviewed";
  const updated = communicationEventsRepo.update(id, { ...input, status: wantsReview ? "draft" : input.status }) as any;
  if (event.type === "outreach_draft" && input.body) syncCurrentOutreach(event.leadId, input.body, input.channel || event.channel);
  const quality = qualityEligible(updated) && (input.body !== undefined || wantsReview)
    ? checkCommunicationEventQuality(id) as any : latestCommunicationQuality(id, updated.body) as any;
  if (wantsReview) applyReviewGate(updated, quality, Boolean(input.qualityOverride));
  return attachQuality(communicationEventsRepo.get(id) as any);
}

export function replaceCommunicationEvent(id: number, body: string, subject = "", summary = "") {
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
    metadata: { replacementConfirmed: true },
    replacedEventId: id,
    isCurrentDraft: true,
    requiresResponse: false,
    nextAction: "Review and send"
  });
}

export function captureLeadReply(leadId: number, body: string, channel: string, receivedAt?: string) {
  const lead = getLead(leadId) as any;
  if (!lead) throw new Error("Lead not found.");
  const event = communicationEventsRepo.create({
    leadId, companyId: lead.primaryCompanyId || null, type: "lead_reply", channel,
    direction: "inbound", status: "received", body, summary: "Lead reply captured",
    source: "manual_reply_capture", metadata: { receivedAt: receivedAt || new Date().toISOString() },
    requiresResponse: true, nextAction: "Review the reply and prepare a response"
  });
  markReplied(leadId, body);
  return { event, lead: getLead(leadId) };
}

export function markCommunicationSent(id: number, sentAt?: string) {
  const event = communicationEventsRepo.get(id) as any;
  if (!event) throw new Error("Communication event not found.");
  if (!event.body) throw new Error("Cannot mark an empty message as sent.");
  const quality = latestCommunicationQuality(id, event.body) as any || checkCommunicationEventQuality(id) as any;
  if (quality.status === "blocked") throw new Error("Quality check blocked this message. Revise it before sending.");
  if (quality.status === "warning" && !event.metadata?.qualityOverride) throw new Error("Approve the quality warning before sending this message.");
  if (event.status !== "reviewed") throw new Error("Save this message as a reviewed draft before sending.");
  const date = String(sentAt || todayIso()).slice(0, 10);
  communicationEventsRepo.update(id, { status: "sent", sentAt: date, isCurrentDraft: false, requiresResponse: true, nextAction: "Wait for reply" });
  const isFollowUp = event.type === "follow_up_draft";
  db.prepare(`UPDATE leads SET date_msg_sent=?, date_to_followup=?, status=?, sync_status='dirty', updated_at=CURRENT_TIMESTAMP WHERE id=?`)
    .run(date, addDaysIso(date, isFollowUp ? 5 : 3), isFollowUp ? "followup_waiting_response" : "waiting_response", event.leadId);
  db.prepare("INSERT INTO outreach_events (lead_id, channel, message, event_type, sent_at) VALUES (?, ?, ?, ?, ?)")
    .run(event.leadId, event.channel || "manual", event.body, isFollowUp ? "followup" : "initial", date);
  if (!isFollowUp) db.prepare("INSERT INTO followups (lead_id, due_date, status) VALUES (?, ?, 'due')").run(event.leadId, addDaysIso(date, 3));
  return { event: communicationEventsRepo.get(id), lead: getLead(event.leadId) };
}

export function recordCopy(id: number) {
  const event = communicationEventsRepo.get(id) as any;
  if (!event) throw new Error("Communication event not found.");
  return communicationEventsRepo.create({ leadId: event.leadId, companyId: event.companyId, type: "message_copied",
    channel: event.channel, direction: "internal", status: "recorded", summary: `Copied ${event.channel || "manual"} message`,
    source: "workspace_copy", metadata: { copiedEventId: id }, nextAction: "Send manually, then mark sent" });
}

export async function generateResponseDraft(eventId: number, channel?: string, instruction?: string) {
  const reply = communicationEventsRepo.get(eventId) as any;
  if (!reply || reply.type !== "lead_reply") throw new Error("Select a captured lead reply first.");
  const lead = getLead(reply.leadId) as any;
  const result = await buildSuggestedResponse(lead, reply.body, channel || reply.channel, instruction) as any;
  return createCommunicationEvent(reply.leadId, {
    type: "response_draft", channel: result.channel || channel || reply.channel || "linkedin", direction: "outbound",
    status: "draft", subject: result.subject || "", body: result.message || result.body || "",
    summary: "Suggested response generated for review", source: "explicit_ai_generation",
    metadata: { basedOnReplyEventId: eventId, rationale: result.reason || "" }, replyToEventId: eventId,
    isCurrentDraft: true, nextAction: "Review and send" });
}

export async function generateFollowUpDraft(leadId: number, channel?: string) {
  const lead = getLead(leadId) as any;
  if (!lead) throw new Error("Lead not found.");
  const result = await buildFollowUpDraft(lead, channel);
  saveGeneratedFollowup(leadId, result);
  return createCommunicationEvent(leadId, {
    type: "follow_up_draft", channel: result.channel, direction: "outbound", status: "draft", body: result.body,
    summary: `Follow-up draft for ${result.channel}`, source: "explicit_ai_generation",
    metadata: { primaryChannel: result.primaryChannel || "", backupChannel: result.backupChannel || "" },
    isCurrentDraft: true, nextAction: "Review and send follow-up" });
}

export async function generateOutreachDraft(leadId: number, channel?: string) {
  const lead = getLead(leadId) as any;
  if (!lead) throw new Error("Lead not found.");
  const result = await generateSelectedOutreachAutomation({
    research: { lead, p3Snapshot: lead.p3Snapshot || "", p3Card: lead.p3Card || "" },
    b3: { b3Snapshot: lead.b3Snapshot || "", b3Card: lead.b3Card || "" },
    fit: { inofitOffer: lead.inofitOffer || "", selectedOpportunity: lead.priorityAction || "" },
    requestedChannel: channel || lead.platform || "linkedin"
  }) as any;
  const selected = channel && result[channel] ? channel : result.primaryChannel || ["linkedin", "email", "whatsapp"].find((key) => result[key]) || "linkedin";
  return createCommunicationEvent(leadId, { type: "outreach_draft", channel: selected, direction: "outbound",
    status: "draft", body: result[selected] || "", summary: "AI outreach draft generated for review",
    source: "explicit_ai_generation", metadata: { salutationChoice: result.salutationChoice || "", salutationReason: result.salutationReason || "" },
    isCurrentDraft: true, nextAction: "Review and send" });
}

export function createHandoff(leadId: number, kind: "meeting_opportunity" | "proposal_opportunity" | "presentation_needed", note = "") {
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
    source: "conversation_handoff", metadata: { handoffKind: kind, generationDeferred: true }, nextAction: value.next });
  const quality = checkCommunicationEventQuality(Number((event as any).id));
  return { ...(event as any), quality };
}

function summarizeConversation(lead: any) {
  const events = communicationEventsRepo.listForLead(Number(lead.id)) as any[];
  const latest = events[0] || null;
  const currentDraftRaw = events.find((event) => event.isCurrentDraft) || null;
  const currentDraft = currentDraftRaw ? attachQuality(currentDraftRaw) : null;
  const latestReply = events.find((event) => event.type === "lead_reply") || null;
  const hasResponseDraft = events.some((event) => event.type === "response_draft" && event.isCurrentDraft);
  const hasFollowUpDraft = events.some((event) => event.type === "follow_up_draft" && event.isCurrentDraft);
  const hasHandoff = events.some((event) => ["meeting_opportunity", "proposal_requested", "presentation_requested"].includes(event.type));
  const quality = auditLeadMessage(lead);
  const today = todayIso();
  let state = "needs_message";
  if (hasHandoff) state = "meeting_opportunity";
  else if (latestReply && !hasResponseDraft) state = "needs_response";
  else if (latestReply) state = "reply_received";
  else if (hasFollowUpDraft) state = "follow_up_drafted";
  else if (lead.dateMsgSent && lead.dateToFollowup && lead.dateToFollowup <= today) state = "follow_up_needed";
  else if (lead.dateMsgSent) state = "awaiting_reply";
  else if (!String(lead.msg || "").trim() && !currentDraft) state = "needs_message";
  else if (quality.length) state = "needs_improvement";
  else if (currentDraft?.status === "reviewed") state = "ready_to_send";
  else if (currentDraft) state = "draft_available";
  else state = "ready_to_send";
  const engagementLifecycle = deriveEngagementLifecycle(lead, events);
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

function applyReviewGate(event: any, quality: any, override: boolean) {
  if (!quality) throw new Error("Run a quality check before approving this draft.");
  if (quality.status === "blocked") throw new Error(`Quality check blocked this draft: ${quality.blockedReasons?.[0] || "revision required"}`);
  if (quality.status === "warning" && !override) throw new Error("Quality check found warnings. Review them and use Approve with Warning if appropriate.");
  const metadata = override && quality.status === "warning"
    ? { ...(event.metadata || {}), qualityOverride: { checkId: quality.id, approvedAt: new Date().toISOString() } }
    : event.metadata || {};
  communicationEventsRepo.update(event.id, { status: "reviewed", metadata, nextAction: "Send the reviewed message" });
}

function attachQuality(event: any) {
  if (!event) return event;
  return { ...event, quality: latestCommunicationQuality(event.id, event.body || event.summary || "") || null };
}

function withQuality(events: any[]) { return events.map(attachQuality); }
