import { db } from "../db";

export type CommandAction = {
  type: "open_page" | "open_entity" | "copy_summary";
  label: string;
  page?: string;
  entityType?: string;
  entityId?: number;
  summary?: string;
};

export type GlobalSearchResult = {
  id: string;
  type: string;
  title: string;
  subtitle: string;
  preview: string;
  priority?: string;
  freshness?: string;
  score: number;
  actions: CommandAction[];
};

export type GlobalSearchGroup = {
  key: string;
  label: string;
  results: GlobalSearchResult[];
  total: number;
};

const groupLabels: Record<string, string> = {
  battlefields: "BattleFields",
  people: "People",
  companies: "Companies",
  opportunities: "Opportunities",
  conversations: "Conversations",
  meetings: "Meetings",
  artifacts: "Proposals / Artifacts",
  briefs: "Decision Briefs",
  audit: "Audit Findings",
  automation: "Automation / Sync / Export Logs",
  settings: "Settings / Integrations"
};

export function globalSearch(query: string) {
  const q = normalize(query);
  const like = `%${q}%`;
  const groups = [
    searchBattlefields(q, like),
    searchLeads(q, like),
    searchCompanies(q, like),
    searchOpportunities(q, like),
    searchConversations(q, like),
    searchMeetings(q, like),
    searchArtifacts(q, like),
    searchBriefs(q, like),
    searchAudit(q, like),
    searchOperations(q, like),
    searchSettings(q)
  ].filter((group) => group.results.length);
  return { query: q, groups, total: groups.reduce((sum, group) => sum + group.total, 0), generatedAt: new Date().toISOString() };
}

function searchBattlefields(q: string, like: string): GlobalSearchGroup {
  if (!tableExists("battlefields") || !q) return group("battlefields", []);
  const rows = db.prepare(`SELECT b.id, b.lifecycle_stage AS lifecycleStage, b.language, b.pinned,
    b.updated_at AS updatedAt, l.name AS leadName, c.name AS companyName, o.title AS opportunityTitle
    FROM battlefields b
    JOIN leads l ON l.id=b.lead_id
    JOIN companies c ON c.id=b.company_id
    JOIN opportunities o ON o.id=b.opportunity_id
    WHERE lower(l.name) LIKE ? OR lower(c.name) LIKE ? OR lower(o.title) LIKE ?
      OR lower(b.lifecycle_stage) LIKE ?
    ORDER BY b.pinned DESC,
      CASE WHEN lower(o.title)=? THEN 0 WHEN lower(l.name)=? THEN 1 WHEN lower(c.name)=? THEN 2 ELSE 3 END,
      b.updated_at DESC, b.id DESC LIMIT 8`)
    .all(like, like, like, like, q, q, q) as any[];
  return group("battlefields", rows.map((row) => ({
    id: `battlefield-${row.id}`,
    type: "battlefield",
    title: compact([row.leadName, row.companyName, row.opportunityTitle]),
    subtitle: compact([row.lifecycleStage, row.language]),
    preview: row.pinned ? "Pinned BattleField" : "Persisted Lead + Company + Opportunity workspace",
    freshness: clean(row.updatedAt),
    score: scoreFor(q, [row.opportunityTitle, row.leadName, row.companyName, row.lifecycleStage]),
    actions: [openEntity("Open BattleField", "battlefieldWorkspace", "battlefield", row.id)]
  })));
}

export function searchSuggestions() {
  return [
    "follow-ups due",
    "replies needing response",
    "meetings today",
    "companies missing B3",
    "proposals waiting review",
    "failed automation runs",
    "Google integration issues",
    "high-risk audit findings"
  ];
}

function searchLeads(q: string, like: string): GlobalSearchGroup {
  const rows = q ? db.prepare(`SELECT id, name, company, job_title AS jobTitle, location, email, phone,
    linkedin_url AS linkedinUrl, priority_level AS priorityLevel, priority_score AS priorityScore,
    status, msg, answer, priority_action AS priorityAction, updated_at AS updatedAt
    FROM leads
    WHERE status!='archived' AND (
      lower(name) LIKE ? OR lower(company) LIKE ? OR lower(job_title) LIKE ? OR lower(email) LIKE ?
      OR lower(phone) LIKE ? OR lower(linkedin_url) LIKE ? OR lower(msg) LIKE ? OR lower(answer) LIKE ?
    )
    ORDER BY CASE WHEN lower(name)=? THEN 0 WHEN lower(name) LIKE ? THEN 1 ELSE 2 END,
      priority_score DESC, updated_at DESC LIMIT 8`)
    .all(like, like, like, like, like, like, like, like, q, `${q}%`) as any[] : [];
  return group("people", rows.map((row) => ({
    id: `lead-${row.id}`,
    type: "lead",
    title: clean(row.name) || "Unnamed lead",
    subtitle: compact([row.jobTitle, row.company, row.location]),
    preview: truncate(clean(row.priorityAction || row.msg || row.answer || row.status), 180),
    priority: clean(row.priorityLevel),
    freshness: clean(row.updatedAt),
    score: scoreFor(q, [row.name, row.company, row.jobTitle], row.priorityLevel),
    actions: [
      openEntity("Open lead", "profile", "lead", row.id),
      { type: "copy_summary", label: "Copy summary", summary: compact([row.name, row.jobTitle, row.company, row.status]) }
    ]
  })));
}

function searchOpportunities(q: string, like: string): GlobalSearchGroup {
  if (!tableExists("opportunities") || !q) return group("opportunities", []);
  const hasBattlefields = tableExists("battlefields");
  const battlefieldSelect = hasBattlefields
    ? "COUNT(b.id) AS battlefieldCount, MIN(b.id) AS battlefieldId"
    : "0 AS battlefieldCount, NULL AS battlefieldId";
  const battlefieldJoin = hasBattlefields ? "LEFT JOIN battlefields b ON b.opportunity_id=o.id" : "";
  const rows = db.prepare(`SELECT o.id, o.title, o.description, o.stage, o.status,
    o.updated_at AS updatedAt, c.name AS companyName, ${battlefieldSelect}
    FROM opportunities o
    LEFT JOIN companies c ON c.id=o.company_id
    ${battlefieldJoin}
    WHERE lower(o.title) LIKE ? OR lower(o.description) LIKE ? OR lower(o.stage) LIKE ?
      OR lower(o.status) LIKE ? OR lower(COALESCE(c.name, '')) LIKE ?
    GROUP BY o.id
    ORDER BY CASE WHEN lower(o.title)=? THEN 0 WHEN lower(o.title) LIKE ? THEN 1 ELSE 2 END,
      o.updated_at DESC, o.id DESC LIMIT 8`)
    .all(like, like, like, like, like, q, `${q}%`) as any[];
  return group("opportunities", rows.map((row) => {
    const exactBattlefield = Number(row.battlefieldCount) === 1 && Number(row.battlefieldId) > 0;
    return {
      id: `opportunity-${row.id}`,
      type: "opportunity",
      title: clean(row.title),
      subtitle: compact([row.companyName, row.stage, row.status]),
      preview: truncate(clean(row.description), 170),
      freshness: clean(row.updatedAt),
      score: scoreFor(q, [row.title, row.companyName, row.stage]),
      actions: [exactBattlefield
        ? openEntity("Open BattleField", "battlefieldWorkspace", "battlefield", Number(row.battlefieldId))
        : openEntity("Open Review Center", "battlefields", "opportunity", row.id)]
    };
  }));
}

function searchCompanies(q: string, like: string): GlobalSearchGroup {
  if (!tableExists("companies") || !q) return group("companies", []);
  const rows = db.prepare(`SELECT id, name, industry, country, city, status, updated_at AS updatedAt
    FROM companies
    WHERE lower(name) LIKE ? OR lower(industry) LIKE ? OR lower(country) LIKE ? OR lower(city) LIKE ?
    ORDER BY CASE WHEN lower(name)=? THEN 0 WHEN lower(name) LIKE ? THEN 1 ELSE 2 END, updated_at DESC LIMIT 8`)
    .all(like, like, like, like, q, `${q}%`) as any[];
  return group("companies", rows.map((row) => ({
    id: `company-${row.id}`,
    type: "company",
    title: clean(row.name),
    subtitle: compact([row.industry, row.city, row.country]),
    preview: clean(row.status) || "Company account",
    freshness: clean(row.updatedAt),
    score: scoreFor(q, [row.name, row.industry]),
    actions: [openEntity("Open company", "companyProfile", "company", row.id)]
  })));
}

function searchConversations(q: string, like: string): GlobalSearchGroup {
  if (!tableExists("communication_events") || !q) return group("conversations", []);
  const rows = db.prepare(`SELECT ce.id, ce.lead_id AS leadId, ce.type, ce.channel, ce.status,
    ce.subject, ce.summary, ce.body, ce.next_action AS nextAction, ce.created_at AS createdAt,
    l.name AS leadName, COALESCE(c.name, l.company) AS companyName
    FROM communication_events ce
    JOIN leads l ON l.id=ce.lead_id
    LEFT JOIN companies c ON c.id=ce.company_id
    WHERE lower(ce.subject) LIKE ? OR lower(ce.summary) LIKE ? OR lower(ce.body) LIKE ?
      OR lower(ce.next_action) LIKE ? OR lower(l.name) LIKE ? OR lower(COALESCE(c.name, l.company, '')) LIKE ?
    ORDER BY ce.created_at DESC, ce.id DESC LIMIT 8`)
    .all(like, like, like, like, like, like) as any[];
  return group("conversations", rows.map((row) => ({
    id: `conversation-${row.id}`,
    type: "conversation",
    title: clean(row.subject || row.summary || `${row.leadName} conversation`),
    subtitle: compact([row.leadName, row.companyName, row.channel, row.status]),
    preview: truncate(clean(row.summary || row.nextAction || row.body), 170),
    freshness: clean(row.createdAt),
    score: scoreFor(q, [row.leadName, row.companyName, row.subject]),
    actions: [openEntity("Open conversation", "conversations", "lead", row.leadId)]
  })));
}

function searchMeetings(q: string, like: string): GlobalSearchGroup {
  if (!q) return group("meetings", []);
  const rows = db.prepare(`SELECT m.id, m.lead_id AS leadId, m.title, m.starts_at AS startsAt,
    m.duration_minutes AS durationMinutes, m.notes, l.name AS leadName, COALESCE(c.name, l.company) AS companyName
    FROM meetings m
    LEFT JOIN leads l ON l.id=m.lead_id
    LEFT JOIN companies c ON c.id=l.primary_company_id
    WHERE lower(m.title) LIKE ? OR lower(m.notes) LIKE ? OR lower(COALESCE(l.name, '')) LIKE ?
      OR lower(COALESCE(c.name, l.company, '')) LIKE ?
    ORDER BY m.starts_at DESC LIMIT 8`).all(like, like, like, like) as any[];
  return group("meetings", rows.map((row) => ({
    id: `meeting-${row.id}`,
    type: "meeting",
    title: clean(row.title),
    subtitle: compact([row.leadName, row.companyName, row.startsAt]),
    preview: truncate(clean(row.notes), 150),
    freshness: clean(row.startsAt),
    score: scoreFor(q, [row.title, row.leadName, row.companyName]),
    actions: [openEntity("Open meetings", "meetings", "meeting", row.id)]
  })));
}

function searchArtifacts(q: string, like: string): GlobalSearchGroup {
  if (!tableExists("sales_artifacts") || !q) return group("artifacts", []);
  const rows = db.prepare(`SELECT a.id, a.lead_id AS leadId, a.company_id AS companyId, a.artifact_type AS artifactType,
    a.title, a.status, a.objective, a.recommended_angle AS recommendedAngle, a.updated_at AS updatedAt,
    l.name AS leadName, COALESCE(c.name, l.company) AS companyName
    FROM sales_artifacts a
    LEFT JOIN leads l ON l.id=a.lead_id
    LEFT JOIN companies c ON c.id=a.company_id
    WHERE lower(a.title) LIKE ? OR lower(a.objective) LIKE ? OR lower(a.recommended_angle) LIKE ?
      OR lower(COALESCE(l.name, '')) LIKE ? OR lower(COALESCE(c.name, l.company, '')) LIKE ?
    ORDER BY a.updated_at DESC LIMIT 8`).all(like, like, like, like, like) as any[];
  return group("artifacts", rows.map((row) => ({
    id: `artifact-${row.id}`,
    type: "artifact",
    title: clean(row.title),
    subtitle: compact([row.artifactType, row.status, row.leadName || row.companyName]),
    preview: truncate(clean(row.recommendedAngle || row.objective), 160),
    freshness: clean(row.updatedAt),
    score: scoreFor(q, [row.title, row.leadName, row.companyName]),
    actions: [openEntity("Open proposal studio", "proposals", "artifact", row.id)]
  })));
}

function searchBriefs(q: string, like: string): GlobalSearchGroup {
  if (!tableExists("decision_briefs") || !q) return group("briefs", []);
  const rows = db.prepare(`SELECT id, entity_type AS entityType, entity_id AS entityId, brief_type AS briefType,
    title, summary, importance, severity, generated_at AS generatedAt
    FROM decision_briefs
    WHERE status='active' AND (lower(title) LIKE ? OR lower(summary) LIKE ? OR lower(brief_type) LIKE ?)
    ORDER BY CASE importance WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END,
      generated_at DESC LIMIT 8`).all(like, like, like) as any[];
  return group("briefs", rows.map((row) => ({
    id: `brief-${row.id}`,
    type: "brief",
    title: clean(row.title),
    subtitle: compact([row.briefType, row.entityType, row.importance]),
    preview: truncate(clean(row.summary), 170),
    priority: clean(row.importance),
    freshness: clean(row.generatedAt),
    score: scoreFor(q, [row.title, row.summary], row.importance),
    actions: [openEntity("Open related workspace", pageForEntity(row.entityType), row.entityType, row.entityId)]
  })));
}

function searchAudit(q: string, like: string): GlobalSearchGroup {
  if (!tableExists("intelligence_audit_items") || !q) return group("audit", []);
  const rows = db.prepare(`SELECT id, entity_type AS entityType, entity_id AS entityId, severity,
    issue_type AS issueType, reason, recommended_action AS recommendedAction, status, created_at AS createdAt
    FROM intelligence_audit_items
    WHERE lower(issue_type) LIKE ? OR lower(reason) LIKE ? OR lower(recommended_action) LIKE ? OR lower(entity_name) LIKE ?
    ORDER BY CASE severity WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END,
    created_at DESC LIMIT 8`).all(like, like, like, like) as any[];
  return group("audit", rows.map((row) => ({
    id: `audit-${row.id}`,
    type: "audit",
    title: clean(row.issueType),
    subtitle: compact([row.severity, row.status, row.entityType]),
    preview: truncate(clean(row.recommendedAction || row.reason), 170),
    priority: clean(row.severity),
    freshness: clean(row.createdAt),
    score: scoreFor(q, [row.issueType, row.reason], row.severity),
    actions: [openEntity("Open Audit", "audit", row.entityType, row.entityId)]
  })));
}

function searchOperations(q: string, like: string): GlobalSearchGroup {
  if (!q) return group("automation", []);
  const results: GlobalSearchResult[] = [];
  if (tableExists("automation_runs")) {
    const rows = db.prepare(`SELECT ar.id, ar.lead_id AS leadId, ar.company_id AS companyId, ar.run_type AS runType,
      ar.status, ar.error_message AS errorMessage, ar.started_at AS startedAt, l.name AS leadName, c.name AS companyName
      FROM automation_runs ar
      LEFT JOIN leads l ON l.id=ar.lead_id
      LEFT JOIN companies c ON c.id=ar.company_id
      WHERE lower(ar.run_type) LIKE ? OR lower(ar.status) LIKE ? OR lower(ar.error_message) LIKE ?
        OR lower(COALESCE(l.name, '')) LIKE ? OR lower(COALESCE(c.name, '')) LIKE ?
      ORDER BY ar.started_at DESC LIMIT 5`).all(like, like, like, like, like) as any[];
    results.push(...rows.map((row) => ({
      id: `automation-${row.id}`,
      type: "automation",
      title: clean(row.runType || "Automation run"),
      subtitle: compact([row.status, row.leadName, row.companyName]),
      preview: truncate(safePreview(row.errorMessage), 160),
      priority: row.status === "failed" ? "high" : "info",
      freshness: clean(row.startedAt),
      score: scoreFor(q, [row.runType, row.status, row.leadName]),
      actions: [openEntity("Open automation", "automation", "automation", row.id)]
    })));
  }
  const logs = db.prepare(`SELECT id, action, status, detail, created_at AS createdAt FROM sync_logs
    WHERE lower(action) LIKE ? OR lower(status) LIKE ? OR lower(detail) LIKE ?
    ORDER BY created_at DESC LIMIT 5`).all(like, like, like) as any[];
  results.push(...logs.map((row: any) => ({
    id: `sync-log-${row.id}`,
    type: "sync_log",
    title: clean(row.action),
    subtitle: clean(row.status),
    preview: truncate(safePreview(row.detail), 160),
    priority: row.status === "success" ? "info" : "medium",
    freshness: clean(row.createdAt),
    score: scoreFor(q, [row.action, row.status]),
    actions: [openEntity("Open sync logs", "logs", "sync_log", row.id)]
  })));
  return group("automation", results.sort((a, b) => b.score - a.score).slice(0, 8));
}

function searchSettings(q: string): GlobalSearchGroup {
  const settings = ["google", "sheets", "gmail", "calendar", "meet", "drive", "slides", "vertex", "gemini", "ai", "sync", "security", "database", "migration"];
  if (!settings.some((item) => item.includes(q) || q.includes(item))) return group("settings", []);
  return group("settings", [{
    id: "settings-health",
    type: "settings",
    title: "Integration Health Center",
    subtitle: "Google, AI, Sync, Database, Security",
    preview: "Open the health center for safe diagnostic summaries and re-authentication guidance.",
    score: 90,
    actions: [openEntity("Open settings", "settings", "settings", 0)]
  }]);
}

function group(key: string, results: GlobalSearchResult[]): GlobalSearchGroup {
  return { key, label: groupLabels[key] || key, results: results.sort((a, b) => b.score - a.score), total: results.length };
}

function openEntity(label: string, page: string, entityType: string, entityId?: number): CommandAction {
  return { type: "open_entity", label, page, entityType, entityId };
}

function pageForEntity(entityType: string) {
  if (entityType === "lead") return "profile";
  if (entityType === "company") return "companyProfile";
  if (entityType === "meeting") return "meetings";
  if (entityType === "opportunity") return "proposals";
  return "dashboard";
}

function scoreFor(q: string, values: unknown[], priority = "") {
  const hay = values.map((value) => normalize(String(value || "")));
  let score = hay.some((value) => value === q) ? 100 : hay.some((value) => value.startsWith(q)) ? 85 : 60;
  if (/p0|p1|critical|high/i.test(priority)) score += 8;
  return score;
}

function normalize(value: string) { return value.toLowerCase().replace(/\s+/g, " ").trim(); }
function clean(value: unknown) { return String(value || "").replace(/\s+/g, " ").trim(); }
function compact(values: unknown[]) { return values.map(clean).filter(Boolean).join(" · "); }
function truncate(value: string, max: number) { return value.length > max ? `${value.slice(0, max - 1)}…` : value; }
function safePreview(value: unknown) {
  const text = redact(value);
  if (!text) return "";
  try {
    const parsed = JSON.parse(text);
    if (parsed?.error_description) return clean(parsed.error_description);
    if (parsed?.message) return clean(parsed.message);
    if (parsed?.error) return typeof parsed.error === "string" ? clean(parsed.error) : clean(parsed.error?.message);
  } catch {
    // Plain text is already safe to show after redaction.
  }
  return text.replace(/[{}"]/g, "").replace(/_/g, " ");
}
function redact(value: unknown) { return clean(value).replace(/(access_token|refresh_token|client_secret|api[_-]?key)["':=\s]+[^,\s}]+/gi, "$1 hidden"); }
function tableExists(table: string) { return Boolean(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table)); }
