import type { Lead } from "./lead";
import type { ContentQualityResult } from "./contentQuality";

export type ConversationState = "needs_message" | "draft_available" | "needs_improvement" | "ready_to_send" |
  "awaiting_reply" | "reply_received" | "needs_response" | "follow_up_needed" | "follow_up_drafted" | "meeting_opportunity";

export type EngagementLifecycleState = "needs_first_message" | "draft_not_sent" | "sent_waiting_reply" |
  "follow_up_due" | "needs_response" | "meeting_opportunity" | "proposal_handoff";

export type FollowUpState = "none" | "upcoming" | "due_today" | "overdue" | "answered";

export type EngagementLifecycle = {
  state: EngagementLifecycleState;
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

export type CommunicationEvent = {
  id: number;
  leadId: number;
  companyId?: number;
  type: string;
  channel: string;
  direction: "inbound" | "outbound" | "internal";
  status: string;
  subject?: string;
  body?: string;
  summary?: string;
  source?: string;
  metadata?: Record<string, unknown>;
  sentAt?: string;
  replyToEventId?: number;
  replacedEventId?: number;
  isCurrentDraft: boolean;
  requiresResponse: boolean;
  nextAction?: string;
  createdAt: string;
  updatedAt: string;
  quality?: ContentQualityResult | null;
  isRemovedFromActiveThread?: boolean;
  editedAt?: string;
  correctionType?: string;
};

export type ConversationItem = Lead & {
  conversationState: ConversationState;
  lifecycleState?: EngagementLifecycleState;
  engagementLifecycle?: EngagementLifecycle;
  latestEvent?: CommunicationEvent | null;
  currentDraft?: CommunicationEvent | null;
  qualityIssues: string[];
  eventCount: number;
  nextAction: string;
};

export type ConversationDetail = {
  lead: Lead;
  events: CommunicationEvent[];
  removedEvents: CommunicationEvent[];
  summary: ConversationItem;
};

export type HandoffKind = "meeting_opportunity" | "proposal_opportunity" | "presentation_needed";
