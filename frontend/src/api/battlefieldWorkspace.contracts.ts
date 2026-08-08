import type { Lang } from "../types/lead";
import type { BattleFieldWorkspacePresentation, WorkspaceTimelineCategory } from "../types/battlefieldWorkspace";

export const timelineCategories: WorkspaceTimelineCategory[] = ["all", "outreach", "reply", "follow_up", "meeting", "artifact", "stage", "mapping_system"];

export function normalizeBattleFieldWorkspace(payload: unknown): BattleFieldWorkspacePresentation {
  if (!payload || typeof payload !== "object") throw new Error("Workspace response is unavailable.");
  const value = payload as any;
  for (const entity of [value.battlefield?.lead, value.battlefield?.company, value.battlefield?.opportunity]) {
    if (!Number.isInteger(entity?.id) || entity.id <= 0 || typeof entity.label !== "string") {
      throw new Error("Workspace identity is incomplete.");
    }
  }
  const timelineItems = array(value.timeline?.items).map((item: any) => ({ ...item,
    title: displayText(item.title), summary: displayText(item.summary), content: displayText(item.content),
    actorLabel: displayText(item.actorLabel), provenance: displayText(item.provenance) }));
  return {
    ...value,
    battlefield: { ...value.battlefield, stageSuggestion: value.battlefield.stageSuggestion
      ? { ...value.battlefield.stageSuggestion, reviewOnly: true } : undefined },
    timeline: { items: timelineItems, page: value.timeline?.page || { total: timelineItems.length, limit: 40, offset: 0, hasMore: false },
      category: timelineCategories.includes(value.timeline?.category) ? value.timeline.category : "all" },
    meetings: array(value.meetings), artifacts: array(value.artifacts), mappingIssues: array(value.mappingIssues),
    actionRequests: array(value.actionRequests), capabilities: array(value.capabilities), workItems: array(value.workItems),
    availability: value.availability && typeof value.availability === "object" ? value.availability : {},
    loadedAt: typeof value.loadedAt === "string" ? value.loadedAt : ""
  } as BattleFieldWorkspacePresentation;
}

export function normalizeWorkspaceTimeline(payload: unknown) {
  const value = payload && typeof payload === "object" ? payload as any : {};
  return {
    items: array(value.items).map((item: any) => ({ ...item, title: displayText(item.title),
      summary: displayText(item.summary), content: displayText(item.content), actorLabel: displayText(item.actorLabel),
      provenance: displayText(item.provenance) })),
    page: value.page || { total: 0, limit: 40, offset: 0, hasMore: false },
    category: timelineCategories.includes(value.category) ? value.category : "all"
  };
}

export function timelineCategoryLabels(lang: Lang): Record<WorkspaceTimelineCategory, string> {
  const fa = lang === "fa";
  return {
    all: fa ? "همه" : "All", outreach: fa ? "ارتباط اولیه" : "Outreach", reply: fa ? "پاسخ‌ها" : "Replies",
    follow_up: fa ? "پیگیری" : "Follow-ups", meeting: fa ? "جلسه‌ها" : "Meetings",
    artifact: fa ? "خروجی‌ها" : "Artifacts", stage: fa ? "مرحله" : "Stage",
    mapping_system: fa ? "نگاشت / سیستم" : "Mapping / System"
  };
}

export function exactWorkspaceNavigation(kind: "lead" | "company" | "conversation" | "meeting" | "artifact" | "review", id?: number | null) {
  if (kind === "review") return { kind, id: null } as const;
  if (!Number.isInteger(id) || Number(id) <= 0) return null;
  return { kind, id: Number(id) } as const;
}

export function stageSuggestionIsReadOnly(value: unknown) {
  return Boolean(value && typeof value === "object" && (value as any).reviewOnly === true);
}

function displayText(value: unknown) {
  const text = String(value || "").replace(/\[object Object\]/gi, "").trim();
  if (!text) return "";
  if ((text.startsWith("{") && text.endsWith("}")) || (text.startsWith("[") && text.endsWith("]"))) {
    try { JSON.parse(text); return "Structured content is available in its source surface."; } catch { return text; }
  }
  return text;
}
function array(value: unknown) { return Array.isArray(value) ? value : []; }
