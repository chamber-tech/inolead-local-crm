import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const childIndex = process.argv.indexOf("--child");

if (childIndex < 0) {
  const source = path.join(root, "backend/data/inolead.sqlite");
  const copied = "/private/tmp/inolead-phase6-validation.sqlite";
  const empty = "/private/tmp/inolead-phase6-quiet.sqlite";
  removeSqlite(copied);
  removeSqlite(empty);
  execFileSync("sqlite3", [source, `.backup ${copied}`], { stdio: "inherit" });
  runChild("quiet", empty);
  runChild("copied", copied);
  console.log("Phase 6 decision brief validation passed.");
  process.exit(0);
}

const mode = process.argv[childIndex + 1];
const databasePath = process.argv[childIndex + 2];
const { config } = require(path.join(root, "backend/dist/config.js"));
config.databasePath = databasePath;
const { db, migrate } = require(path.join(root, "backend/dist/db.js"));
migrate();

if (mode === "quiet") validateQuietState();
else if (mode === "copied") validateCopiedDatabase();
else throw new Error(`Unknown validation mode: ${mode}`);

db.close();

function validateQuietState() {
  const { generateDailyActionBrief } = requireService("dailyActionBrief.service.js");
  const brief = generateDailyActionBrief();
  assert.equal(brief.payload.quiet_state_message, "No critical action today.");
  assert.equal(brief.payload.critical_actions.length, 0);
  assert.equal(brief.model, "deterministic");
}

function validateCopiedDatabase() {
  const existingLeadCount = db.prepare("SELECT count(*) AS count FROM leads").get().count;
  assert.ok(existingLeadCount > 0, "Copied database must preserve existing leads.");

  const suffix = Date.now();
  const companyId = Number(db.prepare(`INSERT INTO companies
    (name, normalized_name, industry, country, city) VALUES (?, ?, ?, ?, ?)`).run(
      `Phase 6 Validation Account ${suffix}`, `phase 6 validation account ${suffix}`,
      "Enterprise software", "Oman", "Muscat"
    ).lastInsertRowid);
  const leadOne = insertLead({
    name: `Phase6 Decision Lead ${suffix}`, company: `Phase 6 Validation Account ${suffix}`,
    score: 97, level: "P1", answer: "Interested; please share next steps.", sent: yesterday(),
    message: "Hi, we offer solutions. Let me know if interested."
  }, companyId);
  const leadTwo = insertLead({
    name: `Phase6 Secondary Lead ${suffix}`, company: `Phase 6 Validation Account ${suffix}`,
    score: 75, level: "P2", answer: "", sent: yesterday(),
    message: "Hello, I wanted to introduce our company and services."
  }, companyId);

  db.prepare("INSERT INTO p3_analysis (lead_id, snapshot, card, confidence) VALUES (?, ?, ?, ?)")
    .run(leadOne, "Strategic operator who values measurable execution.", "Executive operator", "High");
  db.prepare(`INSERT INTO b3_profiles
    (company_id, snapshot, card, confidence, status) VALUES (?, ?, ?, ?, 'active')`)
    .run(companyId, "The account has a complex multi-team workflow and visibility need.", "Workflow intelligence", "High");
  db.prepare(`INSERT INTO inofit_offers
    (scope_type, company_id, offer, confidence, status) VALUES ('company', ?, ?, ?, 'active')`)
    .run(companyId, "A focused operations intelligence and workflow discovery engagement.", "High");
  db.prepare(`INSERT INTO followups (lead_id, due_date, status) VALUES (?, ?, 'due')`).run(leadOne, yesterday().slice(0, 10));
  db.prepare(`INSERT INTO company_match_candidates
    (lead_id, candidate_company_id, proposed_company_name, normalized_name, confidence, status)
    VALUES (?, ?, ?, ?, 0.72, 'pending')`).run(leadTwo, companyId, `Phase 6 Validation Account ${suffix}`, `phase 6 validation account ${suffix}`);
  const meetingId = Number(db.prepare(`INSERT INTO meetings
    (lead_id, title, starts_at, notes) VALUES (?, ?, ?, ?)`).run(
      leadTwo, "Phase 6 validation meeting", futureHours(24), "Confirm the operational priority and next owner."
    ).lastInsertRowid);

  const { generateLeadDecisionBrief } = requireService("leadDecisionBrief.service.js");
  const { generateCompanyEntryBrief } = requireService("companyEntryBrief.service.js");
  const { generateMeetingPrepBrief } = requireService("meetingPrepBrief.service.js");
  const { generateMessageImprovementBrief } = requireService("messageImprovementBrief.service.js");
  const { generateRelationshipRiskBrief } = requireService("relationshipRiskBrief.service.js");
  const { generateDailyActionBrief } = requireService("dailyActionBrief.service.js");
  const { refreshCommandCenterBriefs } = requireService("briefRefresh.service.js");
  const { decisionBriefsRepo } = require(path.join(root, "backend/dist/db/repositories/decisionBriefs.repo.js"));

  const firstLeadBrief = generateLeadDecisionBrief(leadOne);
  const secondLeadBrief = generateLeadDecisionBrief(leadOne);
  assert.equal(firstLeadBrief.id, secondLeadBrief.id, "Unchanged source hash must reuse the cached brief.");
  assert.match(firstLeadBrief.payload.why_this_lead_matters, /Phase 6 Validation Account/i);

  const companyBrief = generateCompanyEntryBrief(companyId);
  assert.equal(companyBrief.payload.best_entry_person.id, leadOne);
  assert.match(companyBrief.payload.main_opportunity, /operations|workflow/i);

  const meetingBrief = generateMeetingPrepBrief(meetingId);
  assert.equal(meetingBrief.entity_type, "meeting");
  assert.equal(meetingBrief.payload.lead_name, `Phase6 Secondary Lead ${suffix}`);

  const messageBrief = generateMessageImprovementBrief(leadOne);
  assert.ok(messageBrief, "Generic message must create an improvement brief.");
  assert.ok(messageBrief.payload.current_message_weakness);

  const riskBrief = generateRelationshipRiskBrief(companyId);
  assert.ok(riskBrief, "Multiple contacted leads must create a relationship risk.");
  assert.equal(riskBrief.payload.known_leads.length, 2);

  const daily = generateDailyActionBrief({ force: true });
  assert.ok(daily.payload.critical_actions.some((item) => item.lead_id === leadOne));
  assert.ok(daily.payload.followups_due.some((item) => item.leadId === leadOne));
  assert.ok(daily.payload.company_matches_pending.some((item) => item.leadId === leadTwo));
  assert.ok(daily.payload.meetings_to_prepare.some((item) => item.id === meetingId));

  decisionBriefsRepo.setStatus(firstLeadBrief.id, "dismissed");
  refreshCommandCenterBriefs();
  assert.ok(!decisionBriefsRepo.list({ visibleOnly: true }).some((brief) => brief.id === firstLeadBrief.id));

  decisionBriefsRepo.setStatus(companyBrief.id, "snoozed", futureHours(2));
  assert.ok(!decisionBriefsRepo.list({ visibleOnly: true }).some((brief) => brief.id === companyBrief.id));
  db.prepare("UPDATE decision_briefs SET snoozed_until=? WHERE id=?").run(yesterday(), Number(companyBrief.id));
  assert.ok(decisionBriefsRepo.list({ visibleOnly: true }).some((brief) => brief.id === companyBrief.id));

  const aiModules = Object.keys(require.cache).filter((key) => key.includes(`${path.sep}services${path.sep}ai${path.sep}`));
  assert.equal(aiModules.length, 0, "Command center deterministic refresh must not load heavy AI services.");

  const afterLeadCount = db.prepare("SELECT count(*) AS count FROM leads WHERE id<=?").get(existingLeadCount).count;
  assert.ok(afterLeadCount > 0, "Existing copied lead records must remain readable after migration.");
}

function insertLead(input, companyId) {
  const result = db.prepare(`INSERT INTO leads
    (name, company, job_title, location, priority_score, priority_level, answer, date_msg_sent,
     msg, status, primary_company_id, company_match_status)
    VALUES (?, ?, 'Chief Operating Officer', 'Muscat, Oman', ?, ?, ?, ?, ?, 'active', ?, 'matched')`)
    .run(input.name, input.company, input.score, input.level, input.answer, input.sent, input.message, companyId);
  const leadId = Number(result.lastInsertRowid);
  db.prepare(`INSERT INTO lead_company_roles
    (lead_id, company_id, role_title, is_primary, confidence, source)
    VALUES (?, ?, 'Chief Operating Officer', 1, 'high', 'phase6_validation')`).run(leadId, companyId);
  return leadId;
}

function requireService(file) {
  return require(path.join(root, "backend/dist/services/briefs", file));
}

function futureHours(hours) {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

function yesterday() {
  return new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
}

function runChild(mode, databasePath) {
  const result = spawnSync(process.execPath, [fileURLToPath(import.meta.url), "--child", mode, databasePath], {
    cwd: root,
    encoding: "utf8"
  });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.status !== 0) process.exit(result.status || 1);
}

function removeSqlite(databasePath) {
  for (const file of [databasePath, `${databasePath}-shm`, `${databasePath}-wal`]) {
    if (fs.existsSync(file)) fs.unlinkSync(file);
  }
}
