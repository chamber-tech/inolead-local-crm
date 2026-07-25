import { api } from "./client";
import type { SettingsHealthSummary } from "../types/settingsHealth";

export const settingsHealthApi = {
  summary: () => api<SettingsHealthSummary>("/system/health-summary"),
  googleAuthUrl: () => api<{ url: string }>("/google/auth-url"),
  disconnectGoogle: () => api<{ ok: boolean }>("/google/disconnect", { method: "POST", body: {} }),
  reauthGoogleCloud: () => api<{ ok: boolean; message: string }>("/google-cloud/reauth", { method: "POST", body: {} }),
  saveSheetSettings: (body: Record<string, unknown>) => api<{ ok: boolean }>("/settings", { method: "PUT", body }),
  testSheets: (body: Record<string, unknown>) => api("/google/sheets/test", { method: "POST", body }),
  pullSheets: (body: Record<string, unknown>) => api("/google/sheets/pull", { method: "POST", body }),
  pushSheets: () => api("/google/sheets/push", { method: "POST", body: {} }),
  testCalendar: () => api("/google/calendar/test", { method: "POST", body: {} }),
  listGmailMessages: () => api("/google/gmail/messages?maxResults=1"),
  providerHealth: () => api("/ai/providers/health"),
  testProvider: (provider: string) => api(`/ai/providers/${encodeURIComponent(provider)}/test`, { method: "POST", body: { confirm: true } })
};
