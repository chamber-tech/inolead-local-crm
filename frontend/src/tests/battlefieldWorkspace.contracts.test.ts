import assert from "node:assert/strict";
import test from "node:test";
import { exactWorkspaceNavigation, normalizeBattleFieldWorkspace, normalizeWorkspaceTimeline,
  stageSuggestionIsReadOnly, timelineCategories, timelineCategoryLabels } from "../api/battlefieldWorkspace.contracts";

test("workspace payload normalization preserves exact identity and safe partial context", () => {
  const result = normalizeBattleFieldWorkspace(fixture());
  assert.deepEqual([result.battlefield.lead.id, result.battlefield.company.id, result.battlefield.opportunity.id], [11, 22, 33]);
  assert.deepEqual(result.meetings, []);
  assert.deepEqual(result.mappingIssues, []);
  assert.equal(result.timeline.items[0].content, "Structured content is available in its source surface.");
  assert.equal(JSON.stringify(result).includes("[object Object]"), false);
});

test("Timeline filter contract is complete, read-only, and normalizes unknown categories", () => {
  assert.deepEqual(timelineCategories, ["all", "outreach", "reply", "follow_up", "meeting", "artifact", "stage", "mapping_system"]);
  const result = normalizeWorkspaceTimeline({ items: [], page: { total: 0, limit: 40, offset: 0, hasMore: false }, category: "unknown" });
  assert.equal(result.category, "all");
  assert.equal("body" in result, false);
  assert.equal("command" in result, false);
});

test("navigation accepts only exact stored IDs", () => {
  assert.deepEqual(exactWorkspaceNavigation("lead", 8), { kind: "lead", id: 8 });
  assert.deepEqual(exactWorkspaceNavigation("artifact", 42), { kind: "artifact", id: 42 });
  assert.deepEqual(exactWorkspaceNavigation("review"), { kind: "review", id: null });
  assert.equal(exactWorkspaceNavigation("meeting", 0), null);
  assert.equal(exactWorkspaceNavigation("conversation", undefined), null);
});

test("Stage suggestions remain marked read-only and labels support RTL/LTR", () => {
  const result = normalizeBattleFieldWorkspace(fixture());
  assert.equal(stageSuggestionIsReadOnly(result.battlefield.stageSuggestion), true);
  assert.equal(timelineCategoryLabels("fa").reply, "پاسخ‌ها");
  assert.equal(timelineCategoryLabels("en").reply, "Replies");
  assert.equal((result.battlefield.stageSuggestion as any).confirmPayload, undefined);
  assert.equal((result as any).commandPayload, undefined);
});

function fixture() {
  return {
    battlefield: {
      id: 7, lead: { id: 11, label: "Synthetic Lead", available: true },
      company: { id: 22, label: "Synthetic Company", available: true },
      opportunity: { id: 33, label: "Synthetic Opportunity", available: true },
      lifecycleStage: "Follow-up", language: "English", pinned: false, reviewRequired: true,
      stageSuggestion: { suggestedStage: "Reply Received", reasonLabel: "Persisted evidence exists.", evidenceEventIds: [9], reviewOnly: true },
      createdAt: "2026-08-01T00:00:00.000Z", updatedAt: "2026-08-02T00:00:00.000Z", lastActivityAt: null
    },
    health: { openMappingIssues: 0, deferredMappingIssues: 0, unresolvedActionRequests: 0, failedActionRequests: 0, controlledWritesAvailable: false },
    timeline: { items: [{ id: 9, eventType: "reply_received", category: "reply", title: "Reply", summary: "Stored reply",
      content: "{\"raw\":\"storage\"}", channel: "email", state: "received", direction: "inbound", actorLabel: "Recorded source",
      occurredAt: "2026-08-02T00:00:00.000Z", provenance: "Communication Event 9", qualityStatus: "not_checked", canInspect: true }],
      page: { total: 1, limit: 40, offset: 0, hasMore: false }, category: "all" },
    artifacts: [], actionRequests: [], capabilities: [], workItems: [], availability: { identity: "available" }, loadedAt: "2026-08-03T00:00:00.000Z"
  };
}
