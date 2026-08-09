import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "../../..");
const page = readFileSync(resolve(root, "frontend/src/pages/DirectoryPage.tsx"), "utf8");
const app = readFileSync(resolve(root, "frontend/src/app/App.tsx"), "utf8");
const api = readFileSync(resolve(root, "frontend/src/api/directory.api.ts"), "utf8");
const types = readFileSync(resolve(root, "frontend/src/types/directory.ts"), "utf8");

test("Directory uses a dedicated typed endpoint and canonical mixed modes", () => {
  assert.match(api, /\/directory\?/); assert.match(types, /"all" \| "people" \| "companies"/);
  assert.match(page, /\["all","people","companies"\]/); assert.match(page, /pageSize:24/);
});

test("Directory exposes exact entity and BattleField navigation without sales execution actions", () => {
  assert.match(page, /onOpenPerson\(item\.id\)/); assert.match(page, /onOpenCompany\(item\.id\)/);
  assert.match(page, /onOpen\(item\.relatedBattlefields\[0\]\.id\)/); assert.match(page, /onOpenReview\(review\)/);
  assert.doesNotMatch(page, /Review & Send|Prepare Resend|Generate Follow-up|markAsSent|sendEmail/);
});

test("legacy company page state converges on Directory while profiles remain explicit", () => {
  assert.match(app, /page === "leads" \|\| page === "companies"/);
  assert.match(app, /page === "companyProfile"/); assert.match(app, /page === "profile"/);
  assert.doesNotMatch(app, /<AllLeadsPage/); assert.doesNotMatch(app, /<CompaniesPage/);
});

test("empty state states that AI and enrichment do not run automatically", () => {
  assert.match(page, /Enrichment and AI never run automatically/);
});
