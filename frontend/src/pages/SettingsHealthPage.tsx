import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Database,
  FileText,
  HardDrive,
  KeyRound,
  Mail,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Table2,
  Unplug,
  XCircle
} from "lucide-react";
import { settingsHealthApi } from "../api/settingsHealth.api";
import { SideDrawer } from "../components/ui";
import type { HealthCategory, HealthStatus, SettingsHealthSummary } from "../types/settingsHealth";
import { messageOf } from "../utils/errors";

type DrawerMode = "logs" | "migrations" | "security" | null;

const categoryIcons: Record<string, LucideIcon> = {
  system: CheckCircle2, oauth: KeyRound, sheets: Table2, gmail: Mail, calendar: CalendarDays,
  drive: HardDrive, ai: Sparkles, database: Database, syncLogs: ClipboardList,
  automationRuns: RefreshCw, exportLogs: FileText, security: ShieldCheck, danger: AlertTriangle
};

const explanations: Record<string, string> = {
  system: "Local app process, frontend reachability, backend response, and safe runtime metadata.",
  oauth: "Google OAuth is used for Sheets, Gmail, Calendar, and related Google actions.",
  sheets: "Local SQLite is primary. Google Sheets remains an optional legacy import/sync bridge and WebAdress stays preserved.",
  gmail: "Gmail supports reviewed message workflows only. Nothing is sent from this page.",
  calendar: "Calendar and Meet are used for explicit meeting creation and calendar review.",
  drive: "Drive, Docs, and Slides are future export targets. Unsupported tools must stay unavailable.",
  ai: "Provider routing for Google, Azure OpenAI, and AWS Bedrock. Status reads are local; provider calls require an explicit test.",
  database: "SQLite is the local source of truth. Health checks are read-only.",
  syncLogs: "Recent system, Google, AI, and operational logs in a curated safe view.",
  automationRuns: "Recent automation attempts, their stages, warnings, and failures.",
  exportLogs: "Proposal Studio and artifact export history without local file path exposure.",
  security: "Privacy and operational safety checklist for local-first CRM behavior.",
  danger: "Safe developer diagnostics and intentionally unavailable destructive actions."
};

export function SettingsHealthPage({ onNavigate }: { onNavigate: (page: string) => void }) {
  const [data, setData] = useState<SettingsHealthSummary | null>(null);
  const [selectedKey, setSelectedKey] = useState("system");
  const [drawer, setDrawer] = useState<DrawerMode>(null);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => { void refresh(); }, []);

  const selected = useMemo(() => data?.categories.find((item) => item.key === selectedKey) || data?.categories[0], [data, selectedKey]);

  async function refresh() {
    setBusy("refresh"); setError("");
    try {
      const summary = await settingsHealthApi.summary();
      setData(summary);
      if (!summary.categories.some((item) => item.key === selectedKey)) setSelectedKey(summary.categories[0]?.key || "system");
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy("");
    }
  }

  async function run(label: string, fn: () => Promise<unknown>) {
    setBusy(label); setNotice(""); setError("");
    try {
      await fn();
      setNotice(label);
      await refresh();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy("");
    }
  }

  if (!data) return <div className="settingsHealthPage"><div className="premiumEmptyState"><RefreshCw size={24} /><strong>Loading health center</strong><p>{error || "Checking local system state..."}</p></div></div>;

  return <div className="settingsHealthPage">
    <section className="settingsHealthHero">
      <div>
        <span className="uiEyebrow">Operations cockpit</span>
        <h1>Integration Health Center &amp; AI Orchestrator</h1>
        <p>Safe provider status, Google access, local storage, and actionable diagnostics — without exposing secrets.</p>
      </div>
      <button className="primary" onClick={() => void refresh()} disabled={Boolean(busy)}><RefreshCw size={16} /> Refresh Health</button>
    </section>

    {(notice || error) && <div className={`healthNotice ${error ? "error" : ""}`}>{error || notice}</div>}

    <section className="settingsAdminShortcuts" aria-label="System administration shortcuts">
      <article>
        <ShieldCheck size={20} />
        <div>
          <h2>Audit &amp; Reprocessing</h2>
          <p>Review audit findings and guarded reprocessing jobs.</p>
        </div>
        <button onClick={() => onNavigate("audit")}>Open Audit</button>
      </article>
      <article>
        <ClipboardList size={20} />
        <div>
          <h2>Sync Logs</h2>
          <p>Review sync, Google, AI, automation, and export logs.</p>
        </div>
        <button onClick={() => onNavigate("logs")}>View Sync Logs</button>
      </article>
    </section>

    <section className="settingsHealthGrid">
      <aside className="settingsCategoryRail">
        {data.categories.map((category) => <CategoryButton key={category.key} category={category} selected={category.key === selectedKey} onClick={() => setSelectedKey(category.key)} />)}
      </aside>
      <main className="settingsDetailPanel">
        <CategoryDetail
          data={data}
          selected={selected}
          onRun={run}
          onDrawer={setDrawer}
        />
      </main>
      <aside className="settingsSummaryRail">
        <SummaryRail data={data} onDrawer={setDrawer} />
      </aside>
    </section>

    <SideDrawer open={drawer === "logs"} onClose={() => setDrawer(null)} title="Safe log details" summary="Curated status messages only. No tokens, secrets, or raw stack traces.">
      <LogTable logs={data.syncLogs} />
    </SideDrawer>
    <SideDrawer open={drawer === "migrations"} onClose={() => setDrawer(null)} title="Migration history" summary="Read-only migration status.">
      <div className="healthList">{data.database.migrations.map((item) => <article key={item.id}><b>{item.id}</b><span>{formatDate(item.appliedAt)}</span></article>)}</div>
    </SideDrawer>
    <SideDrawer open={drawer === "security"} onClose={() => setDrawer(null)} title="Security checklist" summary="Verification is source-aware and conservative.">
      <SecurityChecklist items={data.security} />
    </SideDrawer>
  </div>;
}

function CategoryButton({ category, selected, onClick }: { category: HealthCategory; selected: boolean; onClick: () => void }) {
  const Icon = categoryIcons[category.key] || ClipboardList;
  return <button className={selected ? "active" : ""} onClick={onClick}>
    <Icon size={16} />
    <span><b>{category.label}</b><small>{statusLabel(category.status)} · {formatDate(category.lastCheckedAt)}</small></span>
    {category.issues > 0 && <em>{category.issues}</em>}
  </button>;
}

function CategoryDetail({ data, selected, onRun, onDrawer }: {
  data: SettingsHealthSummary; selected?: HealthCategory;
  onRun: (label: string, fn: () => Promise<unknown>) => Promise<void>; onDrawer: (drawer: DrawerMode) => void;
}) {
  const key = selected?.key || "system";
  return <section>
    <header className="detailHeader">
      <div>
        <span className="uiEyebrow">{selected?.label || "System"}</span>
        <h2>{selected?.label || "System Health"}</h2>
        <p>{explanations[key]}</p>
      </div>
      <StatusBadge status={selected?.status || "unknown"} />
    </header>
    {renderPanel(key, data, onRun, onDrawer)}
  </section>;
}

function renderPanel(key: string, data: SettingsHealthSummary, onRun: (label: string, fn: () => Promise<unknown>) => Promise<void>, onDrawer: (drawer: DrawerMode) => void) {
  const google = data.google;
  if (key === "oauth") return <PanelGrid rows={[
    ["Configured", yesNo(google.oauth.configured)], ["Token", google.oauth.tokenStatus], ["Scopes", scopeText(google.oauth.scopeSummary)], ["Last error", google.oauth.lastError || "None"]
  ]} actions={<>
    <button onClick={() => void onRun("OAuth URL opened", async () => { const out = await settingsHealthApi.googleAuthUrl(); window.open(out.url, "_blank"); })}>Reconnect OAuth</button>
    <button onClick={() => confirm("Disconnect Google OAuth from local InoLead?") && void onRun("Google OAuth disconnected", settingsHealthApi.disconnectGoogle)}><Unplug size={15} /> Disconnect</button>
  </>} />;
  if (key === "sheets") return <PanelGrid rows={[
    ["Primary datastore", "Local SQLite"], ["Google Sheets role", "Legacy / optional data import"], ["Spreadsheet", String(data.settings.spreadsheetIdMasked || "Not configured")], ["Tab", String(data.settings.sheetName || "Sheet1")], ["Sync mode", String(data.settings.syncMode || "manual")], ["WebAdress compatibility", "Preserved"], ["Last pull", formatDate(google.sheets.lastPull) || "Not logged"], ["Last push", formatDate(google.sheets.lastPush) || "Not logged"], ["Last error", google.sheets.lastError || "None"]
  ]} actions={<>
    <button onClick={() => void onRun("Sheet settings saved", () => settingsHealthApi.saveSheetSettings({ sheetName: data.settings.sheetName, syncMode: data.settings.syncMode }))}><Save size={15} /> Save Settings</button>
    <button onClick={() => void onRun("Google Sheet tested", () => settingsHealthApi.testSheets({ sheetName: data.settings.sheetName }))}>Test Sheet</button>
    <button onClick={() => confirm("Pull rows from Google Sheets into local InoLead?") && void onRun("Sheet pull completed", () => settingsHealthApi.pullSheets({ sheetName: data.settings.sheetName }))}>Pull Sheet</button>
    <button onClick={() => confirm("Push local dirty leads to Google Sheets? WebAdress will remain unchanged.") && void onRun("Sheet push completed", settingsHealthApi.pushSheets)}>Push Sheet</button>
    <button onClick={() => onDrawer("logs")}>View Sync Logs</button>
  </>} />;
  if (key === "gmail") return <PanelGrid rows={[
    ["Connected", yesNo(google.oauth.hasStoredToken)], ["Read available", yesNo(google.gmail.readAvailable)], ["Send available", yesNo(google.gmail.sendAvailable)], ["Sending rule", "Reviewed content + explicit confirmation"], ["Automatic test email", "Disabled"], ["Draft available", yesNo(google.gmail.draftAvailable)], ["Last send", formatDate(google.gmail.lastSend) || "Not logged"], ["Last error", google.gmail.lastError || "None"]
  ]} actions={<button onClick={() => void onRun("Gmail read test completed", settingsHealthApi.listGmailMessages)}>Test Gmail Read</button>} />;
  if (key === "calendar") return <PanelGrid rows={[
    ["Calendar available", yesNo(google.calendar.eventCreateAvailable)], ["Meet via Calendar", yesNo(google.calendar.meetLinkAvailable)], ["Creation rule", "Explicit final confirmation in Meetings"], ["Health test mutation", "None"], ["Transcript table", yesNo(google.calendar.transcriptAvailable)], ["Last event", formatDate(google.calendar.lastEvent) || "Not logged"], ["Last test", formatDate(google.calendar.lastMeet) || "Not logged"], ["Last error", google.calendar.lastError || "None"]
  ]} actions={<button onClick={() => void onRun("Calendar tested", settingsHealthApi.testCalendar)}>Test Calendar</button>} />;
  if (key === "drive") return <UnavailablePanel title="Drive / Docs / Slides unavailable" message={google.drive.reason} />;
  if (key === "ai") return <AiOrchestratorPanel ai={data.ai} onRun={onRun} />;
  if (key === "database") return <PanelGrid rows={[
    ["Readable", yesNo(data.database.readable)], ["Storage", String(data.database.storage || "Local SQLite")], ["Integrity", String(data.database.integrity || "Unknown")], ["Journal", String(data.database.journalMode || "")], ["Migrations", String(data.database.migrationCount || 0)], ["Latest migration", String(data.database.latestMigration || "None")]
  ]} actions={<><button onClick={() => onDrawer("migrations")}>View Migration History</button><button onClick={() => onDrawer("logs")}>Open Logs</button></>} extra={<CountGrid counts={data.database.counts} />} />;
  if (key === "syncLogs") return <><LogTable logs={data.syncLogs.slice(0, 18)} /><button onClick={() => onDrawer("logs")}>Open Full Logs</button></>;
  if (key === "automationRuns") return <AutomationRuns runs={data.automationRuns} />;
  if (key === "exportLogs") return <ExportLogs logs={data.exportLogs} />;
  if (key === "security") return <><SecurityChecklist items={data.security} /><button onClick={() => onDrawer("security")}>Open Checklist Drawer</button></>;
  if (key === "danger") return <DangerZone />;
  return <PanelGrid rows={[
    ["Backend", data.backend.message], ["App", `${data.app.name} ${data.app.version || ""}`], ["Mode", data.app.mode], ["Uptime", `${data.app.uptimeSeconds}s`], ["Last checked", formatDate(data.generatedAt)]
  ]} actions={<><button onClick={() => navigator.clipboard?.writeText(diagnosticSummary(data))}>Copy Diagnostic Summary</button><button onClick={() => onDrawer("logs")}>Open Logs</button></>} />;
}

function SummaryRail({ data, onDrawer }: { data: SettingsHealthSummary; onDrawer: (drawer: DrawerMode) => void }) {
  const cards = [
    ["Backend", data.backend.status], ["Database", data.database.status], ["OAuth", data.google.oauth.status],
    ["Sheets", data.google.sheets.status], ["Gmail", data.google.gmail.status], ["Calendar", data.google.calendar.status],
    ["Drive", data.google.drive.status], ["AI", data.ai.status], ["WebAdress", "healthy"]
  ] as const;
  return <div className="summaryStack">
    <section><span className="uiEyebrow">Global summary</span><h3>{String(data.summary.healthy || 0)} healthy areas</h3><p>{String(data.summary.warnings || 0)} warnings · {String(data.summary.errors || 0)} errors</p></section>
    <section className="summaryStatusList">{cards.map(([label, status]) => <div key={label}><span>{label}</span><StatusBadge status={status as HealthStatus} /></div>)}</section>
    <section><span className="uiEyebrow">Recent errors</span>{data.recentErrors.length ? data.recentErrors.slice(0, 5).map((log) => <p key={log.id}><b>{log.action}</b><small>{log.message || log.status}</small></p>) : <p>No recent errors logged.</p>}<button onClick={() => onDrawer("logs")}>View logs</button></section>
  </div>;
}

function PanelGrid({ rows, actions, extra }: { rows: Array<[string, string]>; actions?: ReactNode; extra?: ReactNode }) {
  return <div className="healthPanelBody"><div className="healthFacts">{rows.map(([label, value]) => <article key={label}><span>{label}</span><b>{value || "Unknown"}</b></article>)}</div>{extra}<div className="healthActions">{actions}</div></div>;
}
function AiOrchestratorPanel({ ai, onRun }: { ai: Record<string, any>; onRun: (label: string, fn: () => Promise<unknown>) => Promise<void> }) {
  const orchestrator = ai.orchestrator || { mode: "unknown", providers: [], taskPolicy: {} };
  const groupedTasks = Object.entries(orchestrator.taskPolicy || {}) as Array<[string, string[]]>;
  return <div className="healthPanelBody aiOrchestratorPanel">
    <div className="healthFacts">
      <article><span>Routing mode</span><b>{String(orchestrator.mode || "unknown").replace(/_/g, " ")}</b></article>
      <article><span>Provider calls on load</span><b>Disabled</b></article>
      <article><span>Configured providers</span><b>{orchestrator.providers.filter((item: any) => item.configured).map((item: any) => item.label).join(", ") || "None"}</b></article>
      <article><span>Fallback behavior</span><b>Task policy order; explicit provider tests never fall back</b></article>
    </div>
    <div className="providerHealthGrid">
      {orchestrator.providers.map((provider: any) => <article key={provider.provider}>
        <header><div><strong>{provider.label}</strong><small>{provider.providerClass?.replace(/_/g, " ")}</small></div><StatusBadge status={provider.configured ? provider.lastError ? "warning" : "unknown" : "unavailable"} /></header>
        <p>{provider.configured ? `Configured · ${provider.modelClasses?.join(", ") || "provider defaults"}` : "Not configured"}</p>
        <dl><div><dt>Last successful test</dt><dd>{formatDate(provider.lastSuccess) || "Not tested"}</dd></div><div><dt>Last error</dt><dd>{provider.lastError || "None stored"}</dd></div></dl>
        <button disabled={!provider.configured} onClick={() => confirm(`Run an explicit live health test for ${provider.label}? This makes one small provider request.`) && void onRun(`${provider.label} health test completed`, () => settingsHealthApi.testProvider(provider.provider))}>Test provider health</button>
      </article>)}
    </div>
    <section className="taskRoutingMap"><header><strong>Task routing map</strong><span>Provider class order only — no credentials</span></header><div>{groupedTasks.map(([task, providers]) => <article key={task}><b>{task.replace(/_/g, " ")}</b><span>{providers.map(providerLabel).join(" → ")}</span></article>)}</div></section>
    <div className="healthActions"><button onClick={() => confirm("Open Google Cloud Application Default Credentials re-authentication?") && void onRun("Google Cloud reauthentication opened", settingsHealthApi.reauthGoogleCloud)}>Re-authenticate Vertex</button></div>
  </div>;
}
function UnavailablePanel({ title, message }: { title: string; message: string }) { return <div className="unavailableHealth"><XCircle size={22} /><h3>{title}</h3><p>{message}</p></div>; }
function CountGrid({ counts }: { counts: Record<string, number> }) { return <div className="countGrid">{Object.entries(counts).map(([key, value]) => <article key={key}><b>{value}</b><span>{readable(key)}</span></article>)}</div>; }
function LogTable({ logs }: { logs: SettingsHealthSummary["syncLogs"] }) { return <div className="healthLogTable">{logs.length ? logs.map((log) => <article key={log.id}><span>{formatDate(log.createdAt)}</span><b>{log.service || log.action}</b><StatusBadge status={statusFromString(log.status)} /><p>{log.message || "No detail"}</p><small>{log.likelyAction || "Review the related health section."}</small><button onClick={() => navigator.clipboard?.writeText(`${formatDate(log.createdAt)} · ${log.service || "system"} · ${log.action} · ${log.status} · ${log.message || "No detail"}`)}>Copy safe diagnostic</button></article>) : <p className="mutedCopy">No logs yet.</p>}</div>; }
function AutomationRuns({ runs }: { runs: SettingsHealthSummary["automationRuns"] }) { return <div className="healthList">{runs.length ? runs.map((run) => <article key={run.id}><b>{run.leadName || run.runType}</b><span>{run.status} · {formatDate(run.startedAt)}</span><p>{run.errorMessage || run.stages[0]?.reason || "No warning recorded."}</p></article>) : <p>No automation runs found.</p>}</div>; }
function ExportLogs({ logs }: { logs: SettingsHealthSummary["exportLogs"] }) { return <div className="healthList">{logs.length ? logs.map((log) => <article key={log.id}><b>{log.title || log.artifactType}</b><span>{log.exportType} · {formatDate(log.createdAt)}</span><p>{[log.leadName, log.companyName, log.filename || log.externalUrl].filter(Boolean).join(" · ") || "Safe export record"}</p></article>) : <p>No artifact exports yet.</p>}</div>; }
function SecurityChecklist({ items }: { items: SettingsHealthSummary["security"] }) { return <div className="securityChecklist">{items.map((item) => <article key={item.label}><StatusBadge status={item.status} /><div><b>{item.label}</b><p>{item.message}</p></div></article>)}</div>; }
function DangerZone() { return <div className="dangerZonePanel"><AlertTriangle size={22} /><h3>Danger actions are disabled</h3><p>Disconnect Google OAuth is available in the OAuth section with confirmation. Database reset, lead deletion, Google data deletion, and destructive cleanup are not exposed here.</p><button disabled>Reset database unavailable</button></div>; }
function StatusBadge({ status }: { status: HealthStatus }) { return <span className={`healthStatus status-${status}`}>{statusLabel(status)}</span>; }
function statusLabel(status: HealthStatus) { return status.replace(/_/g, " "); }
function statusFromString(value: string): HealthStatus { const lower = value.toLowerCase(); if (/success|ok|started/.test(lower)) return "healthy"; if (/fail|error/.test(lower)) return "error"; if (/warn/.test(lower)) return "warning"; return "unknown"; }
function formatDate(value?: string) { if (!value) return ""; const date = new Date(value); return Number.isNaN(date.getTime()) ? value : date.toLocaleString(); }
function yesNo(value: unknown) { return value ? "Yes" : "No"; }
function readable(value: string) { return value.replace(/([A-Z])/g, " $1").replace(/^./, (letter) => letter.toUpperCase()); }
function providerLabel(value: string) { return value === "google" ? "Google" : value === "azure" ? "Azure OpenAI" : value === "aws" ? "AWS Bedrock" : value; }
function scopeText(scopes: Record<string, boolean>) { return Object.entries(scopes || {}).filter(([, ok]) => ok).map(([key]) => readable(key)).join(", ") || "No scopes stored"; }
function diagnosticSummary(data: SettingsHealthSummary) { return `InoLead health: backend ${data.backend.status}, database ${data.database.status}, OAuth ${data.google.oauth.status}, Sheets ${data.google.sheets.status}, Gmail ${data.google.gmail.status}, Calendar ${data.google.calendar.status}, AI ${data.ai.status}, WebAdress preserved.`; }
