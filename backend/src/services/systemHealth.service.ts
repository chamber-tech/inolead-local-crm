import { readFileSync } from "node:fs";
import path from "node:path";
import { config } from "../config";
import { db, getSetting } from "../db";
import { describeAiProviders } from "./ai/providerRouter";

type HealthStatus = "healthy" | "warning" | "error" | "disconnected" | "unavailable" | "unknown";

const startedAt = new Date();

export function getSystemHealthSummary() {
  const settings = safeSettings();
  const logs = recentSyncLogs(80);
  const errors = logs.filter((log) => String(log.status).toLowerCase().includes("error") || String(log.status).toLowerCase().includes("fail"));
  const migrations = migrationStatus();
  const database = databaseHealth(migrations);
  const exports = exportLogs();
  const automation = automationRuns();
  const ai = aiHealth(logs);
  const google = googleHealth(settings, logs);
  const categories = buildCategories({ database, google, ai, logs, automation, exports });
  const security = securityChecklist();
  return {
    generatedAt: new Date().toISOString(),
    app: {
      name: "InoLead Local CRM",
      version: packageVersion(),
      mode: process.env.NODE_ENV || "local",
      uptimeSeconds: Math.floor((Date.now() - startedAt.getTime()) / 1000),
      apiBase: "local backend",
      build: "local"
    },
    settings,
    backend: { status: "healthy" as HealthStatus, message: "Backend process is responding.", lastCheckedAt: new Date().toISOString() },
    database,
    google,
    ai,
    syncLogs: logs,
    recentErrors: errors.slice(0, 12),
    automationRuns: automation,
    exportLogs: exports,
    security,
    categories,
    summary: {
      healthy: categories.filter((item) => item.status === "healthy").length,
      warnings: categories.filter((item) => item.status === "warning").length,
      errors: categories.filter((item) => item.status === "error").length,
      disconnected: categories.filter((item) => item.status === "disconnected").length,
      unavailable: categories.filter((item) => item.status === "unavailable").length,
      lastSync: logs.find((log) => log.status === "success")?.createdAt || "",
      lastError: errors[0]?.createdAt || "",
      webAdressCompatibility: "Preserved"
    }
  };
}

export function getSystemSyncLogs() {
  return recentSyncLogs(200);
}

export function getSystemExportLogs() {
  return exportLogs(100);
}

export function getSystemDatabaseHealth() {
  return databaseHealth(migrationStatus());
}

export function getSystemAiHealth() {
  return aiHealth(recentSyncLogs(80));
}

function safeSettings() {
  const spreadsheetId = getSetting("spreadsheetId", "");
  const sheetName = getSetting("sheetName", "Sheet1");
  return {
    spreadsheetConfigured: Boolean(spreadsheetId),
    spreadsheetIdMasked: maskId(spreadsheetId),
    sheetName,
    syncMode: getSetting("syncMode", "manual"),
    webAdressCompatibility: "Preserved",
    googleOAuthConfigured: Boolean(config.google.clientId && config.google.clientSecret),
    googleRedirectHost: safeHost(config.google.redirectUri)
  };
}

function googleHealth(settings: ReturnType<typeof safeSettings>, logs: any[]) {
  const token = tableExists("google_tokens")
    ? db.prepare("SELECT scope, expiry_date, updated_at FROM google_tokens WHERE id=1").get() as any
    : null;
  const scopes = String(token?.scope || "");
  const tokenExpired = token?.expiry_date ? Number(token.expiry_date) < Date.now() : null;
  const sheetLogs = logs.filter((log) => log.action.startsWith("sheets."));
  const gmailLogs = logs.filter((log) => log.action.startsWith("gmail.") || log.action.includes("gmail"));
  const calendarLogs = logs.filter((log) => log.action.startsWith("calendar.") || log.action.includes("calendar") || log.action.includes("meet"));
  return {
    oauth: {
      status: !settings.googleOAuthConfigured ? "unavailable" : token ? tokenExpired ? "warning" : "healthy" : "disconnected",
      configured: settings.googleOAuthConfigured,
      hasStoredToken: Boolean(token),
      tokenStatus: token ? tokenExpired ? "expired-or-refresh-needed" : "stored" : "not stored",
      accountEmail: "Hidden or not verified in health summary",
      scopeSummary: summarizeScopes(scopes),
      lastUpdatedAt: token?.updated_at || "",
      lastError: latestError(logs, "google")
    },
    sheets: {
      status: !settings.spreadsheetConfigured ? "warning" : token ? "unknown" : "disconnected",
      spreadsheetIdMasked: settings.spreadsheetIdMasked,
      sheetName: settings.sheetName,
      webAdressCompatibility: "Preserved",
      lastPull: latestAction(sheetLogs, "sheets.pull"),
      lastPush: latestAction(sheetLogs, "sheets.push"),
      lastTest: latestAction(sheetLogs, "sheets.test"),
      lastError: latestError(sheetLogs)
    },
    gmail: {
      status: token && scopes.includes("gmail") ? "unknown" : token ? "warning" : "disconnected",
      readAvailable: scopes.includes("gmail.readonly"),
      sendAvailable: scopes.includes("gmail.send"),
      draftAvailable: false,
      lastSend: latestAction(gmailLogs, "gmail.send"),
      lastError: latestError(gmailLogs)
    },
    calendar: {
      status: token && scopes.includes("calendar") ? "unknown" : token ? "warning" : "disconnected",
      eventCreateAvailable: scopes.includes("calendar.events"),
      meetLinkAvailable: scopes.includes("calendar.events"),
      transcriptAvailable: tableExists("meeting_transcripts"),
      lastEvent: latestAction(calendarLogs, "calendar.create"),
      lastMeet: latestAction(calendarLogs, "meet"),
      lastError: latestError(calendarLogs)
    },
    drive: {
      status: "unavailable" as HealthStatus,
      driveAvailable: false,
      docsCreationAvailable: false,
      slidesCreationAvailable: false,
      reason: "Google Drive, Docs, and Slides artifact creation is not implemented in the current local source.",
      lastError: latestError(logs.filter((log) => /drive|docs|slides/i.test(log.action)))
    }
  };
}

function databaseHealth(migrations: any[]) {
  const integrity = safeIntegrityCheck();
  const counts = {
    leads: count("leads"),
    companies: count("companies"),
    communicationEvents: count("communication_events"),
    meetings: count("meetings"),
    salesArtifacts: count("sales_artifacts"),
    decisionBriefs: count("decision_briefs"),
    auditRuns: count("intelligence_audit_runs"),
    automationRuns: count("automation_runs"),
    contentQualityChecks: count("content_quality_checks"),
    syncLogs: count("sync_logs")
  };
  return {
    status: integrity === "ok" ? "healthy" as HealthStatus : "error" as HealthStatus,
    readable: true,
    storage: "Local SQLite (path hidden)",
    journalMode: safePragma("journal_mode"),
    foreignKeys: safePragma("foreign_keys"),
    integrity,
    migrationCount: migrations.length,
    latestMigration: migrations[0]?.id || "",
    migrations,
    counts
  };
}

function aiHealth(logs: any[]) {
  const aiLogs = logs.filter((log) => /ai|gemini|vertex|generation|quality|google-cloud/i.test(`${log.action} ${log.detail}`));
  const provider = config.genai.apiKey && !config.genai.useVertex ? "Gemini API key" : config.genai.useVertex ? "Vertex AI" : "unknown";
  const configured = config.genai.apiKey || config.genai.project || config.genai.useVertex;
  const orchestrator = describeAiProviders();
  return {
    status: configured ? latestError(aiLogs) ? "warning" : "unknown" : "unavailable",
    provider,
    project: config.genai.project ? "configured" : "",
    location: config.genai.location || "",
    model: "configured by service defaults",
    lastSuccess: aiLogs.find((log) => log.status === "success")?.createdAt || "",
    lastError: latestError(aiLogs),
    reauthAvailable: Boolean(config.genai.useVertex),
    features: ["P3", "B3", "InoFit", "Outreach", "Suggested response", "Follow-up", "Meeting brief", "Meeting summary", "Proposal/deck scaffold", "Content quality AI review"]
    ,orchestrator: {
      mode: orchestrator.mode,
      providers: orchestrator.providers.map((item) => ({
        provider: item.provider,
        label: item.provider === "google" ? "Google Vertex / Gemini" : item.provider === "azure" ? "Azure OpenAI" : "AWS Bedrock",
        configured: item.available,
        providerClass: item.mode,
        modelClasses: item.modelLabels,
        supports: item.supports,
        lastSuccess: aiLogs.find((log) => log.action === `ai.provider-test.${item.provider}` && log.status === "success")?.createdAt || "",
        lastError: aiLogs.find((log) => log.action === `ai.provider-test.${item.provider}` && log.status !== "success")?.message || ""
      })),
      taskPolicy: orchestrator.taskPolicy
    }
  };
}

function automationRuns(limit = 80) {
  if (!tableExists("automation_runs")) return [];
  return db.prepare(`SELECT ar.id, ar.lead_id AS leadId, ar.company_id AS companyId, ar.run_type AS runType,
    ar.status, ar.stage_summary_json AS stageSummaryJson, ar.warnings_json AS warningsJson,
    ar.error_message AS errorMessage, ar.started_at AS startedAt, ar.completed_at AS completedAt,
    l.name AS leadName, c.name AS companyName
    FROM automation_runs ar
    LEFT JOIN leads l ON l.id=ar.lead_id
    LEFT JOIN companies c ON c.id=ar.company_id
    ORDER BY ar.started_at DESC, ar.id DESC LIMIT ?`).all(limit).map((row: any) => ({
      id: row.id, leadId: row.leadId, companyId: row.companyId, leadName: row.leadName || "",
      companyName: row.companyName || "", runType: row.runType || "", status: row.status || "unknown",
      stages: safeJsonArray(row.stageSummaryJson).map(summarizeStage), warnings: safeJsonArray(row.warningsJson).map(String),
      errorMessage: summarizeError(row.errorMessage), startedAt: row.startedAt || "", completedAt: row.completedAt || ""
    }));
}

function exportLogs(limit = 80) {
  if (!tableExists("artifact_exports")) return [];
  return db.prepare(`SELECT e.id, e.artifact_id AS artifactId, e.export_type AS exportType,
    e.external_url AS externalUrl, e.metadata_json AS metadataJson, e.created_at AS createdAt,
    a.title, a.artifact_type AS artifactType, a.status, a.lead_id AS leadId, a.company_id AS companyId,
    l.name AS leadName, c.name AS companyName
    FROM artifact_exports e
    JOIN sales_artifacts a ON a.id=e.artifact_id
    LEFT JOIN leads l ON l.id=a.lead_id
    LEFT JOIN companies c ON c.id=a.company_id
    ORDER BY e.created_at DESC, e.id DESC LIMIT ?`).all(limit).map((row: any) => {
      const metadata = safeJsonObject(row.metadataJson);
      return {
        id: row.id, artifactId: row.artifactId, artifactType: row.artifactType || "", title: row.title || "",
        exportType: row.exportType || "", status: row.status || "", leadId: row.leadId, companyId: row.companyId,
        leadName: row.leadName || "", companyName: row.companyName || "",
        externalUrl: safeExternalUrl(row.externalUrl), filename: String(metadata.safeDisplayName || metadata.filename || ""),
        createdAt: row.createdAt || ""
      };
    });
}

function recentSyncLogs(limit = 80) {
  if (!tableExists("sync_logs")) return [];
  return db.prepare("SELECT id, action, status, detail, created_at AS createdAt FROM sync_logs ORDER BY created_at DESC, id DESC LIMIT ?")
    .all(limit).map((row: any) => ({
      id: row.id, service: serviceFromAction(row.action), action: row.action || "", status: row.status || "unknown",
      message: summarizeError(row.detail), likelyAction: likelyLogAction(row.action, row.status), retryAvailable: retryAvailable(row.action),
      createdAt: row.createdAt || ""
    }));
}

function securityChecklist() {
  return [
    item("Frontend API keys", "healthy", "No frontend token exposure is implemented in this phase."),
    item("OAuth tokens", "healthy", "Stored and used backend-side only."),
    item(".env.local", "healthy", "Configured as local secret file; not inspected or exposed."),
    item("SQLite data", "healthy", "Local database path is hidden from frontend health responses."),
    item("Uploads", "healthy", "Runtime uploads are not surfaced in source health output."),
    item("WebAdress", "healthy", "Compatibility is explicitly preserved."),
    item("Auto-send", "healthy", "No auto-send action is introduced."),
    item("AI on page load", "healthy", "Health center does not invoke AI on load."),
    item("External file creation on load", "healthy", "Drive/Docs/Slides are marked unavailable; no creation on load."),
    item("Calendar/Meet creation on load", "healthy", "Calendar/Meet tests are explicit actions only.")
  ];
}

function buildCategories(input: any) {
  const failedAutomation = input.automation.filter((run: any) => run.status === "failed").length;
  const failedExports = input.exports.filter((row: any) => row.status === "failed").length;
  return [
    category("system", "System Status", input.database.status === "healthy" ? "healthy" : "warning", 0),
    category("ai", "AI Orchestrator", input.ai.status, input.ai.lastError ? 1 : 0),
    category("oauth", "Google Integrations", input.google.oauth.status, input.google.oauth.status === "healthy" ? 0 : 1),
    category("gmail", "Gmail", input.google.gmail.status, input.google.gmail.lastError ? 1 : 0),
    category("calendar", "Calendar / Meet", input.google.calendar.status, input.google.calendar.lastError ? 1 : 0),
    category("drive", "Drive / Docs / Slides", input.google.drive.status, 1),
    category("sheets", "Legacy / Optional Data Import", input.google.sheets.status, input.google.sheets.lastError ? 1 : 0),
    category("database", "Data & Local Storage Safety", input.database.status, input.database.status === "healthy" ? 0 : 1),
    category("syncLogs", "Logs / Recent Errors", input.logs.length ? "healthy" : "unknown", input.logs.filter((log: any) => log.status !== "success").length),
    category("automationRuns", "Automation Runs", failedAutomation ? "warning" : "healthy", failedAutomation),
    category("exportLogs", "Export Logs", failedExports ? "warning" : input.exports.length ? "healthy" : "unknown", failedExports),
    category("security", "Security & Privacy", "healthy", 0),
    category("danger", "Developer Diagnostics", "warning", 0)
  ];
}

function category(key: string, label: string, status: HealthStatus, issues: number) {
  return { key, label, status, issues, lastCheckedAt: new Date().toISOString() };
}
function item(label: string, status: HealthStatus, message: string) { return { label, status, message }; }
function migrationStatus() { return tableExists("schema_migrations") ? db.prepare("SELECT id, applied_at AS appliedAt FROM schema_migrations ORDER BY applied_at DESC, id DESC").all() : []; }
function count(table: string) { return tableExists(table) ? Number((db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get() as any)?.count || 0) : 0; }
function tableExists(table: string) { return Boolean(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table)); }
function safePragma(name: string) { try { return String((db.pragma(name) as any[])?.[0]?.[name] ?? ""); } catch { return "unknown"; } }
function safeIntegrityCheck() { try { return String((db.pragma("integrity_check") as any[])?.[0]?.integrity_check || "unknown"); } catch { return "unknown"; } }
function safeJsonArray(value: string) { try { const parsed = JSON.parse(value || "[]"); return Array.isArray(parsed) ? parsed : []; } catch { return []; } }
function safeJsonObject(value: string) { try { const parsed = JSON.parse(value || "{}"); return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {}; } catch { return {}; } }
function summarizeStage(value: any) { return { stage: String(value?.stage || "stage"), status: String(value?.status || "unknown"), reason: summarizeError(value?.reason || ""), warnings: Array.isArray(value?.warnings) ? value.warnings.map(String).slice(0, 3) : [] }; }
function summarizeScopes(scopes: string) { return { sheets: scopes.includes("spreadsheets"), calendar: scopes.includes("calendar"), gmailRead: scopes.includes("gmail.readonly"), gmailSend: scopes.includes("gmail.send"), userEmail: scopes.includes("userinfo.email") }; }
function latestAction(logs: any[], action: string) { return logs.find((log) => log.action === action)?.createdAt || ""; }
function latestError(logs: any[], contains = "") { const row = logs.find((log) => (!contains || log.action.includes(contains) || log.message?.includes(contains)) && log.status !== "success"); return row?.message || ""; }
function retryAvailable(action: string) { return /sheets\.test|calendar\.test|google-cloud\.reauth/i.test(action); }
function likelyLogAction(action: string, status: string) {
  if (status === "success") return "No action required.";
  if (/gmail/i.test(action)) return "Review Gmail connection and scopes; do not resend automatically.";
  if (/calendar|meet/i.test(action)) return "Test Calendar access explicitly, then retry from Meetings.";
  if (/sheets/i.test(action)) return "Open Legacy / Optional Data Import and run an explicit access test.";
  if (/ai|vertex|azure|bedrock|gemini/i.test(action)) return "Open AI Orchestrator and run the selected provider health test explicitly.";
  if (/automation/i.test(action)) return "Open Lead Automation and review the failed run before retrying.";
  return "Review the related health section and retry only after confirming the scope.";
}
function serviceFromAction(action: string) { const prefix = String(action || "").split(".")[0]; return prefix || "system"; }
function maskId(value: string) { if (!value) return ""; const compact = value.replace(/\s+/g, ""); return compact.length <= 10 ? "configured" : `${compact.slice(0, 4)}...${compact.slice(-4)}`; }
function safeHost(value: string) { try { return new URL(value).origin; } catch { return value ? "configured" : ""; } }
function safeExternalUrl(value: string) { if (!value) return ""; try { const url = new URL(value); return `${url.origin}${url.pathname}`; } catch { return ""; } }
function summarizeError(value: unknown) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  let readable = text;
  try {
    const parsed = JSON.parse(text);
    readable = String(parsed?.error_description || parsed?.message || (typeof parsed?.error === "string" ? parsed.error : parsed?.error?.message) || "Structured provider error; open the related integration and retry explicitly.");
  } catch {
    // Plain-text diagnostic.
  }
  return readable
    .replace(/https?:\/\/[^\s,)"']+/gi, "link hidden")
    .replace(/(access_token|refresh_token|client_secret|api[_-]?key|token|secret|credential)["':=\s]+[^,\s}]+/gi, "$1 hidden")
    .replace(/[{}\[\]"]/g, "")
    .slice(0, 420);
}
function packageVersion() {
  try {
    const pkg = JSON.parse(readFileSync(path.resolve(__dirname, "../../package.json"), "utf8"));
    return String(pkg.version || "");
  } catch {
    return "";
  }
}
