import type { Lead } from "./lead";
import type { ContentQualityResult } from "./contentQuality";

export type ConversationState = "needs_message" | "draft_available" | "needs_improvement" | "ready_to_send" |
  "awaiting_reply" | "reply_received" | "needs_response" | "follow_up_needed" | "follow_up_drafted" | "meeting_opportunity";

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
};

export type ConversationItem = Lead & {
  conversationState: ConversationState;
  latestEvent?: CommunicationEvent | null;
  currentDraft?: CommunicationEvent | null;
  qualityIssues: string[];
  eventCount: number;
  nextAction: string;
};

export type ConversationDetail = {
  lead: Lead;
  events: CommunicationEvent[];
  summary: ConversationItem;
};

export type HandoffKind = "meeting_opportunity" | "proposal_opportunity" | "presentation_needed";
