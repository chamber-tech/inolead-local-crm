import { api } from "./client";
import { normalizeBattleFieldHistory, normalizeBattleFieldWorkspace, normalizeWorkspaceTimeline } from "./battlefieldWorkspace.contracts";
import type { WorkspaceTimelineCategory } from "../types/battlefieldWorkspace";

export const battlefieldWorkspaceApi = {
  get: async (id: number, limit = 40) => normalizeBattleFieldWorkspace(await api(`/battlefields-workspace/${id}?limit=${limit}`)),
  timeline: async (id: number, category: WorkspaceTimelineCategory, offset = 0, limit = 40) =>
    normalizeWorkspaceTimeline(await api(`/battlefields-workspace/${id}/timeline?category=${category}&offset=${offset}&limit=${limit}`)),
  history: async (search = "", limit = 60) => normalizeBattleFieldHistory(await api(
    `/battlefields-workspace-history?search=${encodeURIComponent(search)}&limit=${limit}`))
};
