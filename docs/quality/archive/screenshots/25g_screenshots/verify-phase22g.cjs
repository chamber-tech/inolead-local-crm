const { chromium } = require("playwright");
const fs = require("fs");

const outDir = "docs/quality/25g_screenshots";
fs.mkdirSync(outDir, { recursive: true });

const base = "http://127.0.0.1:5174/";
const now = "2026-07-08T10:00:00.000Z";

const deterministicQuality = {
  id: 901,
  contentType: "outreach_message",
  entityType: "communication_event",
  entityId: 501,
  relatedContentId: 501,
  contentHash: "phase22g-deterministic",
  status: "warning",
  score: 72,
  issues: ["Message lacks a specific operational trigger."],
  warnings: ["CTA could be more concrete."],
  suggestions: ["Reference the onboarding workflow and ask for a short review call."],
  blockedReasons: [],
  confidence: "high",
  checkedBy: "deterministic",
  checkedAt: now,
  metadata: { ruleVersion: "quality-gate-v1" }
};

const aiQuality = {
  ...deterministicQuality,
  id: 902,
  contentHash: "phase22g-ai",
  status: "warning",
  score: 78,
  issues: ["Unsupported claim: exact conversion lift is not sourced."],
  warnings: ["Keep the ask narrow."],
  suggestions: ["Ask to compare the workflow against a known onboarding bottleneck."],
  confidence: "medium",
  checkedBy: "mixed",
  checkedAt: now,
  metadata: { riskLevel: "medium", recommendedAction: "revise", toneAssessment: "clear", personalizationAssessment: "moderate" }
};

const lead = {
  id: 201,
  name: "Maya Rahimi",
  priorityLevel: "P2",
  priorityScore: 82,
  contactCategory: "Decision maker",
  company: "Atlas Health",
  accountName: "Atlas Health",
  primaryCompanyId: 301,
  jobTitle: "Operations Director",
  platform: "linkedin",
  msg: "Hi Maya, hope you are well. I wanted to connect about operations and see if a quick call makes sense.",
  status: "Active",
  confidence: "medium",
  p3Snapshot: "Operations leader focused on patient onboarding.",
  inofitOffer: "Workflow pilot for onboarding visibility."
};

const draft = {
  id: 501,
  leadId: 201,
  companyId: 301,
  type: "outreach_draft",
  channel: "linkedin",
  direction: "outbound",
  status: "draft",
  subject: "Atlas Health onboarding workflow",
  body: lead.msg,
  summary: "Current outreach draft",
  source: "manual",
  isCurrentDraft: true,
  requiresResponse: false,
  nextAction: "Review quality",
  createdAt: now,
  updatedAt: now,
  quality: null
};

function conversationItem(quality = null) {
  return {
    ...lead,
    conversationState: "needs_improvement",
    currentDraft: { ...draft, quality },
    latestEvent: { ...draft, quality },
    qualityIssues: ["generic opening", "weak CTA"],
    eventCount: 1,
    nextAction: "Improve and review the draft."
  };
}

async function routeMocks(page) {
  let checkMode = "success";
  let aiMode = "success";
  let checkRequests = 0;
  let aiRequests = 0;
  let improveRequests = 0;
  let saveRequests = 0;
  let storedQuality = null;

  await page.route("http://127.0.0.1:4100/api/conversations", async (route) => {
    await route.fulfill({ contentType: "application/json", body: JSON.stringify([conversationItem(storedQuality)]) });
  });
  await page.route("http://127.0.0.1:4100/api/conversations/201", async (route) => {
    await route.fulfill({ contentType: "application/json", body: JSON.stringify({ lead, events: [{ ...draft, quality: storedQuality }], summary: conversationItem(storedQuality) }) });
  });
  await page.route("http://127.0.0.1:4100/api/content-quality/check", async (route) => {
    checkRequests += 1;
    await new Promise((resolve) => setTimeout(resolve, 650));
    if (checkMode === "error") {
      await route.fulfill({ status: 422, contentType: "application/json", body: JSON.stringify({ error: { message: "No reviewable content is attached to this item yet." } }) });
      return;
    }
    storedQuality = deterministicQuality;
    await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify(deterministicQuality) });
  });
  await page.route("http://127.0.0.1:4100/api/content-quality/ai-review", async (route) => {
    aiRequests += 1;
    const body = route.request().postDataJSON();
    if (body.confirm !== true) throw new Error("AI review called without confirm:true");
    await new Promise((resolve) => setTimeout(resolve, 650));
    if (aiMode === "error") {
      await route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: { message: "AI review failed in verification mock." } }) });
      return;
    }
    storedQuality = aiQuality;
    await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify(aiQuality) });
  });
  await page.route("http://127.0.0.1:4100/api/leads", async (route) => {
    await route.fulfill({ contentType: "application/json", body: JSON.stringify([lead]) });
  });
  await page.route("http://127.0.0.1:4100/api/leads-operational-context", async (route) => {
    await route.fulfill({ contentType: "application/json", body: JSON.stringify([{ leadId: 201, sourceEvidenceCount: 2, companyHasB3: true, companyHasInofit: true, decisionBriefReady: true, companyTruthStatus: "confirmed", companyTruthReason: "Confirmed company match." }]) });
  });
  await page.route("http://127.0.0.1:4100/api/audit/intelligence/runs", async (route) => {
    await route.fulfill({ contentType: "application/json", body: JSON.stringify([{ id: 77, status: "completed", created_at: now }]) });
  });
  await page.route(/http:\/\/127\.0\.0\.1:4100\/api\/audit\/intelligence\/items.*/, async (route) => {
    await route.fulfill({ contentType: "application/json", body: JSON.stringify([{ id: 1, entity_type: "message", entity_id: 201, issue_type: "Weak Message", severity: "warning", reason: "Weak Message: generic opening, weak CTA", recommended_action: "Improve draft", status: "open" }]) });
  });
  await page.route("http://127.0.0.1:4100/api/ai/improve-message", async (route) => {
    improveRequests += 1;
    await new Promise((resolve) => setTimeout(resolve, 650));
    await route.fulfill({ contentType: "application/json", body: JSON.stringify({ message: "Maya, Atlas Health appears to be tightening patient onboarding workflows. Would it be useful to compare your current handoff process with a small owned workflow pilot for reporting and follow-up visibility?", reason: "Added company context, clearer operational value, and a narrower CTA." }) });
  });
  await page.route("http://127.0.0.1:4100/api/leads/201", async (route) => {
    saveRequests += 1;
    const body = route.request().postDataJSON();
    await route.fulfill({ contentType: "application/json", body: JSON.stringify({ lead: { ...lead, msg: body.msg }, duplicates: [] }) });
  });

  return {
    setCheckMode: (mode) => { checkMode = mode; },
    setAiMode: (mode) => { aiMode = mode; },
    metrics: () => ({ checkRequests, aiRequests, improveRequests, saveRequests })
  };
}

async function setPage(page, key) {
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.evaluate((pageKey) => {
    localStorage.setItem("inolead-lang", "en");
    localStorage.setItem("inolead-page", pageKey);
  }, key);
  await page.reload({ waitUntil: "networkidle" });
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const controls = await routeMocks(page);
  const results = [];

  await setPage(page, "conversations");
  await page.getByText("Details").first().click();
  await page.locator(".sideDrawer").screenshot({ path: `${outDir}/content-quality-initial.png` });
  const initialAi = controls.metrics().aiRequests;

  await page.getByRole("button", { name: "Run Quality Check" }).click();
  await page.locator("text=Checking deterministic rules only").waitFor();
  await page.locator(".sideDrawer").screenshot({ path: `${outDir}/content-quality-loading.png` });
  await page.locator("text=Deterministic quality check complete").waitFor();
  await page.locator(".sideDrawer").screenshot({ path: `${outDir}/content-quality-result.png` });

  controls.setCheckMode("error");
  await page.getByRole("button", { name: "Run Quality Check" }).click();
  await page.locator("text=No reviewable content is attached").waitFor();
  await page.locator(".sideDrawer").screenshot({ path: `${outDir}/content-quality-error.png` });
  controls.setCheckMode("success");

  await page.getByRole("button", { name: "Run AI Review" }).click();
  await page.locator(".glassDialog").screenshot({ path: `${outDir}/ai-review-confirmation.png` });
  await page.getByRole("button", { name: "Cancel" }).click();
  const afterCancelAi = controls.metrics().aiRequests;
  await page.getByRole("button", { name: "Run AI Review" }).click();
  await page.getByRole("button", { name: "Confirm AI Review" }).click();
  await page.locator("text=Running AI review").waitFor();
  await page.locator(".sideDrawer").screenshot({ path: `${outDir}/ai-review-running.png` });
  await page.locator("text=AI quality review complete").waitFor();
  await page.locator(".sideDrawer").screenshot({ path: `${outDir}/ai-review-result.png` });

  controls.setAiMode("error");
  await page.getByRole("button", { name: "Run AI Review" }).click();
  await page.getByRole("button", { name: "Confirm AI Review" }).click();
  await page.locator("text=AI review failed in verification mock").waitFor();
  await page.locator(".sideDrawer").screenshot({ path: `${outDir}/ai-review-error.png` });

  await page.setViewportSize({ width: 1366, height: 768 });
  await setPage(page, "leads");
  await page.getByRole("button", { name: /Improve message/i }).first().click();
  await page.locator(".sideDrawer").screenshot({ path: `${outDir}/improve-message-drawer.png` });
  await page.getByRole("button", { name: "Run Quality Check" }).click();
  await page.locator("text=Deterministic quality check complete").waitFor();
  await page.locator(".sideDrawer").screenshot({ path: `${outDir}/improve-message-quality-result.png` });
  await page.getByRole("button", { name: "Generate improved draft" }).click();
  await page.locator("text=Generating improved draft").waitFor();
  await page.locator(".sideDrawer").screenshot({ path: `${outDir}/improve-message-generating.png` });
  await page.locator("text=Improved draft - edit before use").waitFor();
  await page.locator(".sideDrawer").screenshot({ path: `${outDir}/improve-message-review.png` });
  await page.getByRole("button", { name: "Save reviewed draft" }).click();
  await page.locator("text=Improved draft saved for Maya Rahimi.").waitFor();
  await page.screenshot({ path: `${outDir}/improve-message-saved.png`, fullPage: true });

  for (const size of [[1440, 900], [1366, 768], [1280, 800], [1024, 768], [390, 844]]) {
    await page.setViewportSize({ width: size[0], height: size[1] });
    await setPage(page, "conversations");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    results.push({ viewport: size.join("x"), page: "conversations", overflow });
  }

  const textSample = await page.locator("body").innerText();
  results.push({
    initialAi,
    afterCancelAi,
    finalMetrics: controls.metrics(),
    aiCancelPreventedCall: initialAi === afterCancelAi,
    noObjectObject: !textSample.includes("[object Object]"),
    noRawJson: !/[{}]"?[A-Za-z0-9_]+"?:/.test(textSample)
  });

  fs.writeFileSync(`${outDir}/verification-results.json`, JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
  await browser.close();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
