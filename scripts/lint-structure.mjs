import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const requiredIgnoreRules = [
  "node_modules/",
  "dist/",
  "frontend/dist/",
  "backend/dist/",
  ".env",
  ".env.local",
  "backend/data/",
  "backend/uploads/",
  "*.tsbuildinfo",
  "*.sqlite",
  "*.sqlite-shm",
  "*.sqlite-wal"
];
const forbiddenSourcePatterns = [
  { label: "macOS user-home path", pattern: /\/Users\/[^/\s]+\/(?:Desktop|Documents|Downloads)\// },
  { label: "Linux user-home path", pattern: /\/home\/[^/\s]+\/(?:Desktop|Documents|Downloads)\// },
  { label: "Windows user-home path", pattern: /[A-Za-z]:\\Users\\[^\\\s]+\\(?:Desktop|Documents|Downloads)\\/ }
];

function walk(dir, files = []) {
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else files.push(path.relative(root, full).split(path.sep).join("/"));
  }
  return files;
}

const errors = [];
const ignoreRules = fs.readFileSync(path.join(root, ".gitignore"), "utf8").split(/\r?\n/);
for (const rule of requiredIgnoreRules) {
  if (!ignoreRules.includes(rule)) errors.push(`Missing .gitignore rule: ${rule}`);
}
const sourceFiles = [
  ...walk(path.join(root, "backend/src")),
  ...walk(path.join(root, "frontend/src"))
];

for (const file of sourceFiles) {
  if (/\.(ts|tsx|js|mjs|css)$/.test(file)) {
    const text = fs.readFileSync(path.join(root, file), "utf8");
    for (const { label, pattern } of forbiddenSourcePatterns) {
      if (pattern.test(text)) errors.push(`Hardcoded ${label} found in ${file}`);
    }
  }
}

const requiredArchitectureFiles = [
  "frontend/src/app/App.tsx",
  "frontend/src/api/client.ts",
  "frontend/src/types/lead.ts",
  "frontend/src/styles/tokens.css",
  "frontend/src/styles/index.css",
  "frontend/src/styles/premium-shell.css",
  "frontend/src/styles/premium-primitives.css",
  "frontend/src/styles/premium-intelligence.css",
  "frontend/src/components/layout/AppShell.tsx",
  "frontend/src/components/layout/CommandBar.tsx",
  "frontend/src/components/ui/GlassPanel.tsx",
  "frontend/src/components/ui/Overlays.tsx",
  "frontend/src/components/ui/Chips.tsx",
  "frontend/src/components/intelligence/DecisionBrief.tsx",
  "frontend/src/components/intelligence/Deck.tsx",
  "frontend/src/components/intelligence/LeadCompanyDecks.tsx",
  "frontend/src/components/intelligence/IntelligenceCards.tsx",
  "frontend/src/pages/DashboardPage.tsx",
  "frontend/src/api/dashboard.api.ts",
  "frontend/src/types/dashboard.ts",
  "frontend/src/components/dashboard/DashboardHero.tsx",
  "frontend/src/components/dashboard/WatchRail.tsx",
  "frontend/src/components/dashboard/UrgentQueue.tsx",
  "frontend/src/components/dashboard/BriefDetailModal.tsx",
  "frontend/src/styles/dashboard-command-center.css",
  "backend/src/app.ts",
  "backend/src/routes/leads.routes.ts",
  "backend/src/routes/google.routes.ts",
  "backend/src/services/ai/core.ts",
  "backend/src/services/google/core.ts",
  "backend/src/db/accountBasedMigration.ts",
  "backend/src/db/repositories/companies.repo.ts",
  "backend/src/db/repositories/b3Profiles.repo.ts",
  "backend/src/db/repositories/inofitOffers.repo.ts",
  "backend/src/db/repositories/opportunities.repo.ts",
  "backend/src/services/companyMatching.service.ts",
  "backend/src/services/accountAutomation.service.ts",
  "backend/src/db/repositories/companyMatchCandidates.repo.ts",
  "backend/src/db/repositories/automationRuns.repo.ts",
  "backend/src/db/repositories/sourceEvidence.repo.ts",
  "backend/src/db/repositories/decisionBriefs.repo.ts",
  "backend/src/routes/briefs.routes.ts",
  "backend/src/routes/dashboard.routes.ts",
  "backend/src/schemas/brief.schema.ts",
  "backend/src/types/brief.ts",
  "backend/src/services/briefs/dailyActionBrief.service.ts",
  "backend/src/services/briefs/leadDecisionBrief.service.ts",
  "backend/src/services/briefs/companyEntryBrief.service.ts",
  "backend/src/services/briefs/meetingPrepBrief.service.ts",
  "backend/src/services/briefs/messageImprovementBrief.service.ts",
  "backend/src/services/briefs/relationshipRiskBrief.service.ts",
  "backend/src/services/briefs/nextBestActionBrief.service.ts"
];
for (const file of requiredArchitectureFiles) {
  if (!fs.existsSync(path.join(root, file))) errors.push(`Missing architecture file: ${file}`);
}

const entrypointLimits = new Map([
  ["frontend/src/main.tsx", 30],
  ["frontend/src/app/App.tsx", 180],
  ["backend/src/server.ts", 40],
  ["backend/src/app.ts", 100]
]);
for (const [file, limit] of entrypointLimits) {
  const full = path.join(root, file);
  if (!fs.existsSync(full)) continue;
  const lines = fs.readFileSync(full, "utf8").split(/\r?\n/).length;
  if (lines > limit) errors.push(`${file} has ${lines} lines; entrypoint limit is ${limit}`);
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

console.log("Structure lint passed.");
