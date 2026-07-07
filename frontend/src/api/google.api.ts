import { api } from "./client";

export const googleApi = {
  status: () => api("/google/status"),
  testSheets: (settings: unknown) => api("/google/sheets/test", { method: "POST", body: JSON.stringify(settings) }),
  pullSheets: (settings: unknown) => api("/google/sheets/pull", { method: "POST", body: JSON.stringify(settings) }),
  pushSheets: () => api("/google/sheets/push", { method: "POST" }),
  testCalendar: () => api("/google/calendar/test", { method: "POST" })
};
