import { api } from "./client";
import type { AskAnswer, AskMode, GlobalSearchResponse, NotificationsResponse } from "../types/command";

export const commandApi = {
  search: (query: string) => api<GlobalSearchResponse>(`/search/global?q=${encodeURIComponent(query)}`),
  suggestions: () => api<{ suggestions: string[] }>("/search/suggestions"),
  ask: (query: string, mode: AskMode = "deterministic", entityContext?: { type: string; id: number }) => api<AskAnswer>("/ask/query", { method: "POST", body: { query, mode, entityContext, includeSources: true } }),
  notifications: () => api<NotificationsResponse>("/notifications"),
  markNotificationRead: (key: string) => api(`/notifications/${encodeURIComponent(key)}/read`, { method: "POST" }),
  dismissNotification: (key: string) => api(`/notifications/${encodeURIComponent(key)}/dismiss`, { method: "POST" }),
  snoozeNotification: (key: string, hours = 24) => api(`/notifications/${encodeURIComponent(key)}/snooze`, { method: "POST", body: { hours } })
};
