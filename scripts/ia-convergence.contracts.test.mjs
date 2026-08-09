import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

test("canonical shell keeps BattleField history dominant and limits fixed navigation", async () => {
  const [app, sidebar] = await Promise.all([
    read("frontend/src/app/App.tsx"),
    read("frontend/src/components/layout/SidebarNav.tsx")
  ]);
  for (const label of ["Today", "Directory", "Review Center"]) assert.match(app, new RegExp(`\"${label}\"`));
  assert.doesNotMatch(sidebar, /className="sidebarSystem"/);
  assert.ok(sidebar.indexOf("battlefieldHistory") < sidebar.indexOf("systemNav"));
  assert.match(sidebar, /onOpenBattlefield\(item\.battlefieldId\)/);
});

test("global search has canonical typed groups and exact BattleField navigation", async () => {
  const [service, app] = await Promise.all([
    read("backend/src/services/globalSearch.service.ts"),
    read("frontend/src/app/App.tsx")
  ]);
  for (const group of ["battlefields", "people", "companies", "opportunities"]) {
    assert.match(service, new RegExp(`${group}: \"`, "i"));
  }
  assert.match(service, /openEntity\("Open BattleField", "battlefieldWorkspace", "battlefield", row\.id\)/);
  assert.match(service, /Number\(row\.battlefieldCount\) === 1/);
  assert.match(app, /action\.entityType === "battlefield"/);
});

test("v3 tokens, controlled glass fallback, and keyboard focus containment exist", async () => {
  const [tokens, shell, overlays] = await Promise.all([
    read("frontend/src/styles/tokens.css"),
    read("frontend/src/styles/premium-shell.css"),
    read("frontend/src/components/ui/Overlays.tsx")
  ]);
  for (const token of ["--surface-base", "--ink-primary", "--accent-action", "--accent-intelligence", "--accent-ai", "--accent-review", "--accent-relationship"]) {
    assert.match(tokens, new RegExp(token));
  }
  assert.match(shell, /@supports not \(\(backdrop-filter/);
  assert.match(shell, /prefers-contrast: more/);
  assert.match(overlays, /event\.key !== "Tab"/);
  assert.match(overlays, /aria-modal="true"/);
});

test("compatibility routes remain rendered and no AI is connected to search typing", async () => {
  const [app, palette] = await Promise.all([
    read("frontend/src/app/App.tsx"),
    read("frontend/src/components/command/GlobalCommandPalette.tsx")
  ]);
  for (const route of ["automation", "companies", "meetings", "conversations", "proposals", "audit", "emails"]) {
    assert.match(app, new RegExp(`page === \"${route}\"`));
  }
  assert.match(palette, /commandApi\.search\(text\)/);
  assert.doesNotMatch(palette, /commandApi\.ask|ai_synthesis|generate/i);
});
