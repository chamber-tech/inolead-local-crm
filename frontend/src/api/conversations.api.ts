import { api } from "./client";
import type { CommunicationEvent, ConversationDetail, ConversationItem, HandoffKind } from "../types/conversation";

export const conversationsApi = {
  list: () => api<ConversationItem[]>("/conversations"),
  detail: (leadId: number) => api<ConversationDetail>(`/leads/${leadId}/communication-events`),
  createEvent: (leadId: number, input: Record<string, unknown>) => api<CommunicationEvent>(`/leads/${leadId}/communication-events`, { method: "POST", body: input }),
  updateEvent: (id: number, input: Record<string, unknown>) => api<CommunicationEvent>(`/communication-events/${id}`, { method: "PUT", body: input }),
  replaceEvent: (id: number, body: string, subject = "") => api<CommunicationEvent>(`/communication-events/${id}/replace`, { method: "POST", body: { confirm: true, body, subject } }),
  recordCopy: (id: number) => api<CommunicationEvent>(`/communication-events/${id}/record-copy`, { method: "POST", body: {} }),
  markSent: (id: number) => api(`/communication-events/${id}/mark-sent`, { method: "POST", body: { confirm: true } }),
  captureReply: (leadId: number, body: string, channel: string) => api(`/leads/${leadId}/replies`, { method: "POST", body: { body, channel } }),
  generateResponse: (eventId: number, channel: string, instruction = "") => api<CommunicationEvent>(`/communication-events/${eventId}/generate-response`, { method: "POST", body: { confirm: true, channel, instruction } }),
  generateFollowUp: (leadId: number, channel?: string) => api<CommunicationEvent>(`/leads/${leadId}/generate-follow-up`, { method: "POST", body: { confirm: true, channel } }),
  generateOutreach: (leadId: number, channel?: string) => api<CommunicationEvent>(`/leads/${leadId}/generate-outreach`, { method: "POST", body: { confirm: true, channel } }),
  handoff: (leadId: number, kind: HandoffKind, note = "") => api<CommunicationEvent>(`/leads/${leadId}/communication-handoff`, { method: "POST", body: { kind, note } }),
  sendGmail: (to: string, subject: string, body: string) => api("/google/gmail/send", { method: "POST", body: { to, subject, body } })
};
