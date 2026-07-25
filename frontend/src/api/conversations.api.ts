import { api } from "./client";
import type { CommunicationEvent, ConversationDetail, ConversationItem, HandoffKind } from "../types/conversation";
import { clientTimeMetadata } from "../utils/dateTime";

const timed = (body: Record<string, unknown> = {}) => ({ ...body, ...clientTimeMetadata() });

export const conversationsApi = {
  list: () => api<ConversationItem[]>("/conversations"),
  detail: (leadId: number) => api<ConversationDetail>(`/leads/${leadId}/communication-events`),
  createEvent: (leadId: number, input: Record<string, unknown>) => api<CommunicationEvent>(`/leads/${leadId}/communication-events`, { method: "POST", body: timed(input) }),
  updateEvent: (id: number, input: Record<string, unknown>) => api<CommunicationEvent>(`/communication-events/${id}`, { method: "PUT", body: timed(input) }),
  editEvent: (id: number, input: {body?:string;subject?:string;summary?:string;channel?:string;editReason?:string}) => api(`/communication-events/${id}/edit`, { method: "POST", body: timed(input) }),
  removeEvent: (id: number, reason = "") => api(`/communication-events/${id}/remove`, { method: "POST", body: timed({ confirm: true, reason }) }),
  restoreEvent: (id: number) => api(`/communication-events/${id}/restore`, { method: "POST", body: timed({ confirm: true }) }),
  undoSent: (id: number, reason = "") => api(`/communication-events/${id}/undo-sent`, { method: "POST", body: timed({ confirm: true, reason }) }),
  replaceEvent: (id: number, body: string, subject = "") => api<CommunicationEvent>(`/communication-events/${id}/replace`, { method: "POST", body: timed({ confirm: true, body, subject }) }),
  recordCopy: (id: number) => api<CommunicationEvent>(`/communication-events/${id}/record-copy`, { method: "POST", body: timed() }),
  markSent: (id: number, deliveryMethod: "manual" | "gmail" = "manual") => api(`/communication-events/${id}/mark-sent`, { method: "POST", body: timed({ confirm: true, deliveryMethod }) }),
  captureReply: (leadId: number, body: string, channel: string) => api(`/leads/${leadId}/replies`, { method: "POST", body: timed({ body, channel, receivedAt: new Date().toISOString() }) }),
  generateResponse: (eventId: number, channel: string, instruction = "") => api<CommunicationEvent>(`/communication-events/${eventId}/generate-response`, { method: "POST", body: timed({ confirm: true, channel, instruction }) }),
  generateFollowUp: (leadId: number, channel?: string) => api<CommunicationEvent>(`/leads/${leadId}/generate-follow-up`, { method: "POST", body: timed({ confirm: true, channel }) }),
  generateOutreach: (leadId: number, channel?: string) => api<CommunicationEvent>(`/leads/${leadId}/generate-outreach`, { method: "POST", body: timed({ confirm: true, channel }) }),
  improveMessage: (leadId: number, message: string, instruction = "", channel = "linkedin") => api<{ message?: string; reason?: string; relationshipType?: string; relationshipReviewRequired?: boolean }>("/ai/improve-message", { method: "POST", body: { leadId, message, instruction, channel } }),
  handoff: (leadId: number, kind: HandoffKind, note = "") => api<CommunicationEvent>(`/leads/${leadId}/communication-handoff`, { method: "POST", body: timed({ kind, note }) }),
  sendGmail: (to: string, subject: string, body: string) => api("/google/gmail/send", { method: "POST", body: { to, subject, body } })
};
