import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("Today consumes one typed read endpoint and replaces the legacy Dashboard body", () => {
  const app = source("../app/App.tsx");
  const page = source("../pages/TodayPage.tsx");
  const api = source("../api/today.api.ts");
  assert.equal(app.includes("<TodayPage"), true);
  assert.equal(app.includes("<DashboardPage"), false);
  assert.equal(api.includes('api<TodayPresentation>("/today")'), true);
  assert.equal(page.includes("todayApi.get()"), true);
  assert.equal(/commandApi|generate|provider|refreshCommandCenterBriefs/i.test(page), false);
});

test("Today routing carries exact persisted destinations without first/latest inference", () => {
  const app = source("../app/App.tsx");
  const types = source("../types/today.ts");
  assert.equal(types.includes('kind: "battlefield"; battlefieldId: number'), true);
  assert.equal(types.includes('kind: "review_center"'), true);
  assert.equal(app.includes("destination.battlefieldId, destination.focus"), true);
  assert.equal(app.includes("destination.reviewKind, id: destination.reviewId"), true);
  assert.equal(/LIMIT 1|firstBattlefield|latestBattlefield/.test(app), false);
});

test("Today UI is action-first, responsive, RTL-capable, and contains no reporting dashboard concepts", () => {
  const page = source("../pages/TodayPage.tsx");
  const css = source("../styles/today.css");
  for (const forbidden of ["Recorded Revenue", "AI Workforce", "Opportunity Intelligence Map", "Business Pulse", "Funnel"]) {
    assert.equal(page.includes(forbidden), false);
  }
  assert.match(page, /data\?\.sections\.needsAttention\[0\]/);
  assert.equal(css.includes("@media(max-width:1024px)"), true);
  assert.equal(css.includes("@media(max-width:767px)"), true);
  assert.equal(css.includes("text-align:start"), true);
  assert.equal(page.includes("automatic AI execution"), true);
});

function source(path: string) { return readFileSync(new URL(path, import.meta.url), "utf8"); }
