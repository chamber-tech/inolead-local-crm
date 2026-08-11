import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { groupBattleFieldHistory, normalizeBattleFieldHistory, timelineCategories, timelineCategoryLabels } from "../api/battlefieldWorkspace.contracts";

test("history normalization preserves exact stored IDs, deterministic search payloads, and date groups", () => {
  const history = normalizeBattleFieldHistory({ reviewQueueCount: 4, items: [
    { battlefieldId: 9, leadId: 1, leadLabel: "Pinned Lead", companyId: 2, companyLabel: "Company", opportunityId: 3, opportunityLabel: "Pinned Opportunity", lifecycleStage: "Sent", pinned: true, lastActivityAt: "2026-08-08T08:00:00.000Z", needsAction: false },
    { battlefieldId: 10, leadId: 4, leadLabel: "Today Lead", companyId: 2, companyLabel: "Company", opportunityId: 5, opportunityLabel: "Today Opportunity", lifecycleStage: "Reply Received", pinned: false, lastActivityAt: "2026-08-08T09:00:00.000Z", needsAction: true, needsActionReason: "reply_required" }
  ] });
  const groups = groupBattleFieldHistory(history.items, new Date("2026-08-08T12:00:00.000Z"));
  assert.deepEqual(groups.pinned.map((item) => item.battlefieldId), [9]);
  assert.deepEqual(groups.today.map((item) => item.battlefieldId), [10]);
  assert.equal(history.reviewQueueCount, 4);
});

test("chat Timeline uses compact aggregate filters in both directions", () => {
  assert.deepEqual(timelineCategories, ["all", "messages", "meeting", "artifact", "system"]);
  assert.equal(timelineCategoryLabels("fa").messages, "پیام‌ها");
  assert.equal(timelineCategoryLabels("en").system, "System");
});

test("primary navigation converges while legacy routes remain available", () => {
  const app = readFileSync(new URL("../app/App.tsx", import.meta.url), "utf8");
  const routes = readFileSync(new URL("../app/routes.ts", import.meta.url), "utf8");
  const navBlock = app.slice(app.indexOf("const nav = ["), app.indexOf("] as const;", app.indexOf("const nav = [")));
  for (const legacy of ["conversations", "meetings", "proposals"]) {
    assert.equal(navBlock.includes(`[\"${legacy}\"`), false);
    assert.equal(routes.includes(`\"${legacy}\"`), true);
    assert.equal(app.includes(`page === \"${legacy}\"`), true);
  }
  for (const canonical of ["dashboard", "leads", "battlefields", "settings"]) {
    assert.equal(navBlock.includes(`["${canonical}"`), true);
  }
  assert.equal(navBlock.includes("automation"), false);
  assert.equal(app.includes("onNewBattlefield={() => openNewBattlefield(\"blank\")}"), true);
  assert.equal(app.includes('"Today"'), true);
  assert.equal(app.includes('"Directory"'), true);
  assert.equal(app.includes('"Review Center"'), true);
});

test("composer is a non-executing accessible shell and Context is drawer-based", () => {
  const composer = readFileSync(new URL("../components/battlefield/BattleFieldComposer.tsx", import.meta.url), "utf8");
  const page = readFileSync(new URL("../pages/BattleFieldWorkspacePage.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../styles/battlefield-workspace.css", import.meta.url), "utf8");
  assert.equal(composer.includes("bfComposerSend\" disabled"), true);
  assert.equal(composer.includes("preventDefault"), true);
  assert.equal(/commandApi|generateResponse|generateOutreach|\/ai\//.test(composer), false);
  assert.equal(page.includes("BattleFieldContextDrawer"), true);
  assert.equal(css.includes("grid-template-columns: minmax(205px"), false);
  assert.equal(css.includes("bfChatSurface"), true);
});
