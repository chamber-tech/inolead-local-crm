const { chromium } = require("playwright");

const base = "http://127.0.0.1:5174/";
const screenshotDir = "docs/quality/25f_screenshots";

async function gotoCompanies(page) {
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => {
    localStorage.setItem("inolead-lang", "en");
    localStorage.setItem("inolead-page", "companies");
  });
  await page.reload({ waitUntil: "networkidle" });
}

async function mockProfile(page) {
  await page.route("**/api/companies/*/entry-brief", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({
      id: "mock",
      title: "Entry plan for Gulf Digital Bank",
      summary: "Focus on digital operations and customer journey modernization.",
      priority: "high",
      severity: "medium",
      generated_at: new Date().toISOString(),
      payload: {
        main_opportunity: "Modernize operational workflows and customer onboarding journeys.",
        best_entry_person: { id: 301, name: "Aisha Al-Harthy", role: "Operations Director" },
        recommended_entry_strategy: "Start with operations and digital transformation owners, then validate budget with finance.",
        what_to_offer: "A small owned workflow platform pilot around onboarding and reporting.",
        what_not_to_offer: "Do not lead with generic AI or broad ERP replacement.",
        next_company_action: "Prepare a contact path through operations and digital transformation.",
        confidence: "Medium"
      }
    })
  }));
  await page.route("**/api/companies/*/source-evidence", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify([{ id: 1, source_type: "company_site", title: "Company services page", excerpt: "Digital banking and customer operations context.", confidence: "medium", created_at: new Date().toISOString() }])
  }));
  await page.route("**/api/audit/intelligence/runs", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify([]) }));
  await page.route("**/api/audit/intelligence/items**", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify([]) }));
  await page.route("**/api/companies/*/timeline", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify(Array.from({ length: 8 }, (_, i) => ({
      type: i % 3 === 0 ? "lead_linked" : i % 3 === 1 ? "evidence_added" : "meeting_scheduled",
      title: ["Aisha Al-Harthy linked", "Company evidence reviewed", "Operations meeting noted"][i % 3],
      occurredAt: new Date(Date.now() - i * 86400000).toISOString(),
      entityId: i + 1
    })))
  }));
  await page.route("**/api/companies/*/generate-b3", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    return route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        status: "draft",
        existing: false,
        draft: {
          snapshot: "Business Context: Gulf Digital Bank is modernizing digital operations. Main Need Hypothesis: reduce manual onboarding and reporting friction. Best Opportunity Angle: a small owned workflow pilot.",
          card: "Business Context: Banking and fintech operations. Likely Bottlenecks: onboarding handoffs, reporting visibility, integration gaps. What Not To Offer First: broad ERP replacement.",
          confidence: "Medium",
          evidenceLimitations: "Mocked verification draft; not applied."
        }
      })
    });
  });
  await page.route(/\/api\/companies\/\d+$/, (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({
      id: 999,
      name: "Gulf Digital Bank",
      normalizedName: "gulf digital bank",
      website: "https://example.com",
      domain: "example.com",
      linkedinUrl: "",
      country: "Oman",
      city: "Muscat",
      industry: "Banking / Fintech",
      status: "target",
      knownLeads: 2,
      priorityScore: 88,
      hasB3: false,
      hasInofit: false,
      mainOpportunity: "Digital operations workflow pilot",
      nextAction: "Map operations and digital transformation contacts",
      bestEntryPerson: "Aisha Al-Harthy",
      leads: [
        { id: 301, name: "Aisha Al-Harthy", jobTitle: "Operations Director", roleTitle: "Operations Director", priorityLevel: "P2", priorityScore: 82, status: "active", dateMsgSent: "", answer: "", msg: "", priorityAction: "Operations workflow owner" },
        { id: 302, name: "Salim Al-Balushi", jobTitle: "Relationship Manager", roleTitle: "Relationship Manager", priorityLevel: "P3", priorityScore: 69, status: "active", dateMsgSent: "", answer: "", msg: "", priorityAction: "Banking relationship path" }
      ],
      b3: null,
      inofit: null,
      opportunities: []
    })
  }));
}

async function profilePage(browser, width, height, name) {
  const page = await browser.newPage({ viewport: { width, height } });
  await mockProfile(page);
  await gotoCompanies(page);
  await page.getByText("Open company").first().click();
  await page.locator(".companyIntelligencePage").waitFor({ timeout: 10000 });
  await page.screenshot({ path: `${screenshotDir}/${name}.png`, fullPage: true });
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    width: innerWidth,
    rawObject: document.body.innerText.includes("[object Object]"),
    rawJson: /\{\s*"/.test(document.body.innerText),
    covered: document.body.innerText.includes("Covered"),
    recommended: document.body.innerText.includes("Recommended"),
    timelineButton: document.body.innerText.includes("View full timeline")
  }));
  await page.locator(".contactDiscovery").first().screenshot({ path: `${screenshotDir}/${name}-contact-discovery.png` });
  await page.locator(".compactTimelinePanel").first().screenshot({ path: `${screenshotDir}/${name}-compact-timeline.png` });
  return { page, metrics };
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const results = [];

  const companies1440 = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await gotoCompanies(companies1440);
  await companies1440.locator(".companyCardsDeck,.companyCompactList").waitFor({ timeout: 10000 });
  await companies1440.screenshot({ path: `${screenshotDir}/companies-1440.png`, fullPage: true });
  const badgeMetrics = await companies1440.$$eval(".companyAccountMain .priorityChip", (els) => els.slice(0, 12).map((el) => {
    const rect = el.getBoundingClientRect();
    return { w: Math.round(rect.width), h: Math.round(rect.height), text: el.textContent?.trim() };
  }));
  results.push({ name: "companies-1440", scrollWidth: await companies1440.evaluate(() => document.documentElement.scrollWidth), width: 1440, badgeMetrics });
  await companies1440.close();

  const companies1366 = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  await gotoCompanies(companies1366);
  await companies1366.locator(".companyCardsDeck,.companyCompactList").waitFor({ timeout: 10000 });
  await companies1366.screenshot({ path: `${screenshotDir}/companies-1366.png`, fullPage: true });
  results.push({ name: "companies-1366", scrollWidth: await companies1366.evaluate(() => document.documentElement.scrollWidth), width: 1366 });
  await companies1366.close();

  const p1440 = await profilePage(browser, 1440, 900, "company-profile-1440");
  results.push({ name: "company-profile-1440", ...p1440.metrics });
  await p1440.page.close();

  const p1366 = await profilePage(browser, 1366, 768, "company-profile-1366");
  results.push({ name: "company-profile-1366", ...p1366.metrics });
  const page = p1366.page;
  await page.getByText("Generate B3").first().click();
  await page.locator("text=Generate review draft").waitFor({ timeout: 5000 });
  await page.locator(".glassDialog").screenshot({ path: `${screenshotDir}/b3-workflow-setup.png` });
  const responsePromise = page.waitForResponse((response) => response.url().includes("/generate-b3") && response.request().method() === "POST");
  await page.getByText("Generate review draft").click();
  await page.locator("text=Generating B3 draft for review").waitFor({ timeout: 1000 });
  await page.locator(".glassDialog").screenshot({ path: `${screenshotDir}/b3-workflow-generating.png` });
  await responsePromise;
  await page.locator("text=Review draft").waitFor({ timeout: 5000 });
  await page.locator(".glassDialog").screenshot({ path: `${screenshotDir}/b3-workflow-review.png` });
  const notApplied = await page.evaluate(() => !document.body.innerText.includes("B3 Snapshot"));
  results.push({ name: "b3-workflow", notAppliedBeforeApprove: notApplied, hasApplyButton: await page.getByText("Apply reviewed B3").count() });
  await page.close();

  await browser.close();
  console.log(JSON.stringify(results, null, 2));
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
