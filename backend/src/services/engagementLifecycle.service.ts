export type ConversationLifecycleState =
  | "needs_first_message"
  | "draft_not_sent"
  | "sent_waiting_reply"
  | "follow_up_due"
  | "needs_response"
  | "meeting_opportunity"
  | "proposal_handoff";

export type FollowUpState = "none" | "upcoming" | "due_today" | "overdue" | "answered";

export type EngagementLifecycle = {
  state: ConversationLifecycleState;
  label: string;
  nextAction: string;
  nextActionLabel: string;
  source: "communication_events";
  latestOutboundAt?: string;
  latestReplyAt?: string;
  followUpDueAt?: string;
  followUpState: FollowUpState;
  overdueDays: number;
  recommendedChannel: "linkedin" | "email" | "whatsapp" | "manual";
  basisEventId?: number;
  basisEventType?: string;
  hasReplyAfterOutbound: boolean;
  hasResponseDraft: boolean;
  hasMeetingOpportunity: boolean;
  hasProposalHandoff: boolean;
  blockers: string[];
  suppressesNoReplyFollowUp: boolean;
  safety: {
    aiDraftRequiresExplicitAction: true;
    autoSend: false;
    linkedinCopyOnly: true;
    whatsappCopyOnly: true;
    gmailRequiresConfirmation: true;
    calendarRequiresConfirmation: true;
    googleFilesRequireConfirmation: true;
  };
};

type LifecycleEvent = {
  id?: number;
  type?: string;
  channel?: string;
  status?: string;
  direction?: string;
  createdAt?: string;
  sentAt?: string;
  metadata?: Record<string, unknown>;
  isCurrentDraft?: boolean;
  requiresResponse?: boolean;
  quality?: { status?: string } | null;
  isRemovedFromActiveThread?: boolean;
};

type LifecycleLead = {
  phone?: string;
  email?: string;
  linkedinUrl?: string;
  platform?: string;
  msg?: string;
  p3Snapshot?: unknown;
  p3Card?: unknown;
  b3Snapshot?: unknown;
  b3Card?: unknown;
  inofitOffer?: unknown;
  companyInofitOffer?: unknown;
};

const FOLLOW_UP_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;

export function deriveEngagementLifecycle(lead: LifecycleLead, events: LifecycleEvent[], now = new Date()): EngagementLifecycle {
  const sorted = events.filter(event => !event.isRemovedFromActiveThread && event.metadata?.isRemovedFromActiveThread !== true)
    .sort((a, b) => eventTime(b) - eventTime(a) || Number(b.id || 0) - Number(a.id || 0));
  const latestOutbound = sorted.find(isMeaningfulOutbound) || null;
  const latestReply = sorted.find(isInboundReply) || null;
  const outboundAt = latestOutbound ? eventTimestamp(latestOutbound) : "";
  const replyAt = latestReply ? eventTimestamp(latestReply) : "";
  const hasReplyAfterOutbound = Boolean(latestReply && (!latestOutbound || eventTime(latestReply) > eventTime(latestOutbound)));
  const responseDraft = sorted.find(event => event.type === "response_draft" && event.isCurrentDraft && (!latestReply || eventTime(event) >= eventTime(latestReply))) || null;
  const currentDraft = sorted.find(event => isDraft(event) && event.isCurrentDraft && (!latestOutbound || eventTime(event) > eventTime(latestOutbound))) || null;
  const meetingEvent = sorted.find(isMeetingEvent) || null;
  const proposalEvent = sorted.find(isProposalEvent) || null;
  const blockers = lifecycleBlockers(lead, currentDraft || sorted.find(isDraft) || null);
  const dueTimestamp = latestOutbound ? addFollowUpWindow(outboundAt) : "";
  const dueAt = dueTimestamp ? parseDueTimestamp(dueTimestamp) : null;
  const dueState = followUpState(dueAt, hasReplyAfterOutbound, now);
  const overdueDays = dueState === "overdue" && dueAt ? Math.floor((now.getTime() - dueAt.getTime()) / 86_400_000) : 0;
  const recommendedChannel = normalizeChannel(currentDraft?.channel || latestOutbound?.channel || lead.platform);

  const common = {
    latestOutboundAt: outboundAt || undefined,
    latestReplyAt: replyAt || undefined,
    followUpDueAt: dueTimestamp || undefined,
    followUpState: dueState,
    overdueDays,
    recommendedChannel,
    hasReplyAfterOutbound,
    hasResponseDraft: Boolean(responseDraft),
    hasMeetingOpportunity: Boolean(meetingEvent),
    hasProposalHandoff: Boolean(proposalEvent),
    blockers,
    suppressesNoReplyFollowUp: hasReplyAfterOutbound
  };

  if (hasReplyAfterOutbound || (!latestOutbound && latestReply)) {
    return lifecycle("needs_response", responseDraft ? "Review response draft" : "Generate response", responseDraft || latestReply, common);
  }
  if (currentDraft) return lifecycle("draft_not_sent", "Review draft", currentDraft, common);
  if (meetingEvent) return lifecycle("meeting_opportunity", "Open meeting workflow", meetingEvent, common);
  if (proposalEvent) return lifecycle("proposal_handoff", "Open proposal handoff", proposalEvent, common);
  if (latestOutbound && (dueState === "due_today" || dueState === "overdue")) {
    return lifecycle("follow_up_due", "Generate follow-up", latestOutbound, common);
  }
  if (latestOutbound) return lifecycle("sent_waiting_reply", "Wait for reply", latestOutbound, common);
  return lifecycle("needs_first_message", "Create first outreach", undefined, common);
}

export function conversationStateFromLifecycle(lifecycle: EngagementLifecycle, fallback: string) {
  const map: Record<ConversationLifecycleState, string> = {
    needs_first_message: "needs_message",
    draft_not_sent: "draft_available",
    sent_waiting_reply: "awaiting_reply",
    follow_up_due: "follow_up_needed",
    needs_response: "needs_response",
    meeting_opportunity: "meeting_opportunity",
    proposal_handoff: "meeting_opportunity"
  };
  return map[lifecycle.state] || fallback;
}

function lifecycle(
  state: ConversationLifecycleState,
  nextActionLabel: string,
  basis: LifecycleEvent | null | undefined,
  derived: Omit<EngagementLifecycle, "state" | "label" | "nextAction" | "nextActionLabel" | "source" | "basisEventId" | "basisEventType" | "safety">
): EngagementLifecycle {
  return {
    state,
    label: lifecycleLabel(state, derived.followUpState, derived.overdueDays),
    nextAction: state,
    nextActionLabel,
    source: "communication_events",
    basisEventId: basis?.id,
    basisEventType: basis?.type,
    ...derived,
    safety: {
      aiDraftRequiresExplicitAction: true,
      autoSend: false,
      linkedinCopyOnly: true,
      whatsappCopyOnly: true,
      gmailRequiresConfirmation: true,
      calendarRequiresConfirmation: true,
      googleFilesRequireConfirmation: true
    }
  };
}

function lifecycleLabel(state: ConversationLifecycleState, due: FollowUpState, overdueDays: number) {
  if (state === "follow_up_due") return due === "due_today" ? "Follow-up due today" : `Overdue · ${Math.max(1, overdueDays)}d`;
  return ({ needs_first_message: "Needs first message", draft_not_sent: "Draft not sent", sent_waiting_reply: "Sent, waiting reply",
    needs_response: "Needs response", meeting_opportunity: "Meeting opportunity", proposal_handoff: "Proposal handoff" } as Record<string, string>)[state] || "Follow-up due";
}

function eventTimestamp(event: LifecycleEvent) {
  const metadata = event.metadata || {};
  return String(metadata.clientOccurredAt || metadata.manualSendConfirmedAt || metadata.gmailConfirmedAt || metadata.receivedAt || event.sentAt || event.createdAt || "");
}

function eventTime(event: LifecycleEvent) {
  const text = eventTimestamp(event);
  const canonical = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(text) ? `${text.replace(" ", "T")}Z` : text;
  const value = new Date(canonical).getTime();
  return Number.isFinite(value) ? value : 0;
}

function addFollowUpWindow(value: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split("-").map(Number);
    const due = new Date(Date.UTC(year, month - 1, day + 3));
    return due.toISOString().slice(0, 10);
  }
  const time = eventTime({ sentAt: value });
  return time ? new Date(time + FOLLOW_UP_WINDOW_MS).toISOString() : "";
}

function parseDueTimestamp(value: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day);
  }
  return new Date(value);
}

function isMeaningfulOutbound(event: LifecycleEvent) {
  const type = String(event.type || "").toLowerCase();
  const status = String(event.status || "").toLowerCase();
  if (["message_copied", "manual_delivery_recorded", "outreach_sent", "message_sent", "follow_up_sent", "gmail_sent"].includes(type)) return true;
  if (type.endsWith("_sent")) return true;
  return event.direction === "outbound" && ["sent", "sent_confirmed", "manual_sent", "confirmed", "delivered"].includes(status);
}

function isInboundReply(event: LifecycleEvent) {
  const type = String(event.type || "").toLowerCase();
  return event.direction === "inbound" || ["lead_reply", "captured_reply", "inbound_email", "reply_received"].includes(type);
}

function isDraft(event: LifecycleEvent) {
  return ["outreach_draft", "response_draft", "follow_up_draft", "post_meeting_follow_up_drafted", "explicit_ai_generation", "explicit_ai_improvement"].includes(String(event.type || ""));
}

function isMeetingEvent(event: LifecycleEvent) {
  return ["meeting_opportunity", "meeting_proposed", "meeting_scheduled", "meeting_summary", "meeting_summary_saved"].includes(String(event.type || ""));
}

function isProposalEvent(event: LifecycleEvent) {
  return /proposal|presentation|sales_artifact|commercial_handoff|scope_required|executive_deck/.test(String(event.type || ""));
}

function followUpState(dueAt: Date | null, answered: boolean, now: Date): FollowUpState {
  if (answered) return "answered";
  if (!dueAt) return "none";
  if (now.getTime() < dueAt.getTime()) return "upcoming";
  const localDay = (value: Date) => `${value.getFullYear()}-${value.getMonth()}-${value.getDate()}`;
  if (localDay(dueAt) === localDay(now)) return "due_today";
  return "overdue";
}

function lifecycleBlockers(lead: LifecycleLead, draft: LifecycleEvent | null) {
  const blockers: string[] = [];
  if (!lead.linkedinUrl && !lead.email && !hasPhone(lead.phone)) blockers.push("No outreach channel");
  if (!(lead.p3Snapshot || lead.p3Card)) blockers.push("Missing P3");
  if (!(lead.b3Snapshot || lead.b3Card)) blockers.push("Missing B3");
  if (!(lead.inofitOffer || lead.companyInofitOffer)) blockers.push("Missing InoFit");
  if (draft?.quality?.status === "blocked") blockers.push("Quality blocked");
  return blockers;
}

function hasPhone(value?: string) { return /\d{5,}/.test(String(value || "").replace(/\D/g, "")); }
function normalizeChannel(value?: string): "linkedin" | "email" | "whatsapp" | "manual" {
  const channel = String(value || "").toLowerCase();
  if (channel.includes("mail")) return "email";
  if (channel.includes("whats")) return "whatsapp";
  if (channel.includes("linked")) return "linkedin";
  return "manual";
}
