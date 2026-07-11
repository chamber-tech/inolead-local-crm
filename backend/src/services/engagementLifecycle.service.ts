import { addDaysIso, todayIso } from "../utils";

export type EngagementLifecycleState =
  | "draft_ready"
  | "copied_manual"
  | "sent_confirmed"
  | "awaiting_reply"
  | "reply_received"
  | "needs_response"
  | "follow_up_due"
  | "follow_up_drafted"
  | "meeting_opportunity"
  | "meeting_scheduled"
  | "post_meeting_follow_up"
  | "proposal_needed";

export type EngagementNextAction =
  | "review_draft"
  | "confirm_manual_send"
  | "wait_for_reply"
  | "draft_email_follow_up"
  | "draft_whatsapp_follow_up"
  | "review_follow_up_draft"
  | "review_reply"
  | "generate_suggested_response"
  | "schedule_meeting"
  | "prepare_meeting"
  | "prepare_post_meeting_follow_up"
  | "create_proposal_handoff"
  | "review_conversation";

export type EngagementLifecycle = {
  state: EngagementLifecycleState;
  nextAction: EngagementNextAction;
  nextActionLabel: string;
  source: "communication_events";
  dueChannel?: "email" | "whatsapp";
  dueDate?: string;
  basisEventId?: number;
  basisEventType?: string;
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
  isCurrentDraft?: boolean;
  requiresResponse?: boolean;
};

type LifecycleLead = {
  id?: number;
  phone?: string;
  email?: string;
  linkedinUrl?: string;
  platform?: string;
  msg?: string;
  dateMsgSent?: string;
  dateToFollowup?: string;
  answer?: string;
  status?: string;
  meetings?: Array<Record<string, unknown>>;
};

export function deriveEngagementLifecycle(lead: LifecycleLead, events: LifecycleEvent[], currentDate = todayIso()): EngagementLifecycle {
  const sorted = [...events].sort((a, b) => compareEventDesc(a, b));
  const latestReply = sorted.find(isReply);
  const hasReply = Boolean(latestReply || String(lead.answer || "").trim());
  const responseDraft = sorted.find((event) => event.type === "response_draft" && event.isCurrentDraft);
  const currentFollowUpDraft = sorted.find((event) => isFollowUpDraft(event) && event.isCurrentDraft);
  const currentDraft = sorted.find((event) => isDraft(event) && event.isCurrentDraft);
  const proposalEvent = sorted.find(isProposalHandoff);
  const meetingEvent = sorted.find(isMeetingOpportunity);
  const scheduledEvent = sorted.find((event) => event.type === "meeting_scheduled");
  const postMeetingEvent = sorted.find((event) => event.type === "post_meeting_follow_up_drafted" || event.type === "meeting_summary_saved");
  const hasScheduledMeeting = Boolean(scheduledEvent || lead.meetings?.some((meeting) => ["scheduled", "held", "summary_saved"].includes(String(meeting.status || ""))));

  if (proposalEvent) return lifecycle("proposal_needed", "create_proposal_handoff", "Create or review the proposal/deck handoff", proposalEvent, { suppresses: hasReply });
  if (postMeetingEvent) return lifecycle("post_meeting_follow_up", "prepare_post_meeting_follow_up", "Review the post-meeting summary and follow-up", postMeetingEvent, { suppresses: hasReply });
  if (hasScheduledMeeting) return lifecycle("meeting_scheduled", "prepare_meeting", "Prepare or review the meeting workflow", scheduledEvent, { suppresses: hasReply });
  if (meetingEvent) return lifecycle("meeting_opportunity", "schedule_meeting", "Surface the meeting opportunity; Calendar/Meet remain explicit", meetingEvent, { suppresses: hasReply });

  if (hasReply) {
    if (responseDraft) return lifecycle("reply_received", "review_draft", "Review the suggested response draft", responseDraft, { suppresses: true });
    return lifecycle("needs_response", "generate_suggested_response", "Review the reply and generate a response only if requested", latestReply, { suppresses: true });
  }

  if (currentFollowUpDraft) return lifecycle("follow_up_drafted", "review_follow_up_draft", "Review and explicitly confirm the follow-up", currentFollowUpDraft);

  const emailSent = latestSent(sorted, "email", true);
  const whatsappDue = dueAfter(emailSent, 5, currentDate);
  if (whatsappDue && hasPhone(lead)) {
    return lifecycle("follow_up_due", "draft_whatsapp_follow_up", "Suggest a WhatsApp follow-up; copy-only/manual send", emailSent, {
      dueChannel: "whatsapp",
      dueDate: addDaysIso(eventDate(emailSent), 5)
    });
  }

  const linkedinSent = latestLinkedInManualSignal(sorted, lead);
  const emailDue = dueAfter(linkedinSent, 3, currentDate);
  if (emailDue) {
    return lifecycle("follow_up_due", "draft_email_follow_up", "Draft an email follow-up only after explicit action", linkedinSent, {
      dueChannel: "email",
      dueDate: addDaysIso(eventDate(linkedinSent), 3)
    });
  }

  if (linkedinSent) {
    if (linkedinSent.type === "message_copied" && !isSentStatus(linkedinSent)) {
      return lifecycle("copied_manual", "confirm_manual_send", "LinkedIn is copy-only; confirm manual send when done", linkedinSent);
    }
    return lifecycle("awaiting_reply", "wait_for_reply", "Await a reply; no draft is generated automatically", linkedinSent);
  }

  const sent = latestSent(sorted);
  if (sent) return lifecycle("sent_confirmed", "wait_for_reply", "Await a reply; no draft is generated automatically", sent);

  if (currentDraft?.status === "reviewed" || String(lead.msg || "").trim()) {
    return lifecycle("draft_ready", "review_draft", "Review the draft before copy/send", currentDraft);
  }

  return lifecycle("draft_ready", "review_draft", "Create and review an outreach draft", currentDraft);
}

export function conversationStateFromLifecycle(lifecycle: EngagementLifecycle, fallback: string) {
  if (lifecycle.state === "proposal_needed") return "meeting_opportunity";
  if (lifecycle.state === "meeting_opportunity" || lifecycle.state === "meeting_scheduled" || lifecycle.state === "post_meeting_follow_up") return "meeting_opportunity";
  if (lifecycle.state === "follow_up_due") return "follow_up_needed";
  if (lifecycle.state === "follow_up_drafted") return "follow_up_drafted";
  if (lifecycle.state === "needs_response") return "needs_response";
  if (lifecycle.state === "reply_received") return "reply_received";
  if (["awaiting_reply", "copied_manual", "sent_confirmed"].includes(lifecycle.state)) return "awaiting_reply";
  if (lifecycle.state === "draft_ready") return fallback;
  return fallback;
}

function lifecycle(
  state: EngagementLifecycleState,
  nextAction: EngagementNextAction,
  nextActionLabel: string,
  basis?: LifecycleEvent | null,
  options: { dueChannel?: "email" | "whatsapp"; dueDate?: string; suppresses?: boolean } = {}
): EngagementLifecycle {
  return {
    state,
    nextAction,
    nextActionLabel,
    source: "communication_events",
    dueChannel: options.dueChannel,
    dueDate: options.dueDate,
    basisEventId: basis?.id,
    basisEventType: basis?.type,
    suppressesNoReplyFollowUp: Boolean(options.suppresses),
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

function latestSent(events: LifecycleEvent[], channel?: string, followUpOnly = false) {
  return events.find((event) => {
    const matchesChannel = !channel || normalizeChannel(event.channel) === channel;
    const matchesFollowUp = !followUpOnly || isFollowUpDraft(event) || event.type === "follow_up_sent";
    return matchesChannel && matchesFollowUp && (isSentStatus(event) || event.type === "follow_up_sent");
  });
}

function latestLinkedInManualSignal(events: LifecycleEvent[], lead: LifecycleLead) {
  const eventSignal = events.find((event) => {
    const channel = normalizeChannel(event.channel);
    return channel === "linkedin" && (isSentStatus(event) || event.type === "message_copied");
  });
  if (eventSignal) return eventSignal;
  if (lead.dateMsgSent && normalizeChannel(lead.platform) === "linkedin") {
    return { type: "legacy_linkedin_sent", channel: "linkedin", status: "sent", sentAt: lead.dateMsgSent, createdAt: lead.dateMsgSent };
  }
  return null;
}

function dueAfter(event: LifecycleEvent | null | undefined, days: number, currentDate: string) {
  if (!event) return false;
  return addDaysIso(eventDate(event), days) <= currentDate;
}

function eventDate(event: LifecycleEvent | null | undefined) {
  return String(event?.sentAt || event?.createdAt || todayIso()).slice(0, 10);
}

function isReply(event: LifecycleEvent) {
  return event.type === "lead_reply" || event.direction === "inbound" || event.requiresResponse;
}

function isDraft(event: LifecycleEvent) {
  return ["outreach_draft", "response_draft", "follow_up_draft", "post_meeting_follow_up_drafted"].includes(String(event.type || ""));
}

function isFollowUpDraft(event: LifecycleEvent) {
  return event.type === "follow_up_draft" || event.type === "post_meeting_follow_up_drafted";
}

function isMeetingOpportunity(event: LifecycleEvent) {
  return ["meeting_opportunity", "meeting_proposed"].includes(String(event.type || ""));
}

function isProposalHandoff(event: LifecycleEvent) {
  return ["proposal_requested", "proposal_opportunity", "presentation_requested", "presentation_needed", "scope_required", "executive_deck_needed", "follow_up_proposal_requested"].includes(String(event.type || ""));
}

function isSentStatus(event: LifecycleEvent) {
  return ["sent", "sent_confirmed", "manual_sent", "confirmed"].includes(String(event.status || "").toLowerCase());
}

function hasPhone(lead: LifecycleLead) {
  return /\d{5,}/.test(String(lead.phone || "").replace(/\D/g, ""));
}

function normalizeChannel(value?: string) {
  const channel = String(value || "").toLowerCase();
  if (channel.includes("mail")) return "email";
  if (channel.includes("whats")) return "whatsapp";
  if (channel.includes("linked")) return "linkedin";
  return channel || "manual";
}

function compareEventDesc(a: LifecycleEvent, b: LifecycleEvent) {
  const byDate = String(b.createdAt || b.sentAt || "").localeCompare(String(a.createdAt || a.sentAt || ""));
  return byDate || Number(b.id || 0) - Number(a.id || 0);
}
