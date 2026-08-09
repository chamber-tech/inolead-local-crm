import type Database from "better-sqlite3";

export type DirectoryMode = "all" | "people" | "companies";
export type DirectoryQuality = "all" | "clear" | "attention" | "blocked" | "unknown";
export type DirectoryBattlefieldFilter = "all" | "with" | "without";
export type DirectoryRecordState = "active" | "archived" | "all";

type DirectoryQuery = {
  mode?: DirectoryMode; q?: string; page?: number; pageSize?: number;
  quality?: DirectoryQuality; battlefields?: DirectoryBattlefieldFilter; recordState?: DirectoryRecordState;
};

type Row = Record<string, any>;

export function createDirectoryService(database: Database.Database) {
  const tableExists = (name: string) => Boolean(database.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name));

  function list(input: DirectoryQuery = {}) {
    const mode: DirectoryMode = ["people", "companies"].includes(String(input.mode)) ? input.mode! : "all";
    const q = String(input.q || "").trim().toLocaleLowerCase().slice(0, 120);
    const pageSize = Math.max(1, Math.min(50, Number(input.pageSize) || 24));
    const page = Math.max(1, Number(input.page) || 1);
    const quality: DirectoryQuality = ["clear", "attention", "blocked", "unknown"].includes(String(input.quality)) ? input.quality! : "all";
    const battlefields: DirectoryBattlefieldFilter = ["with", "without"].includes(String(input.battlefields)) ? input.battlefields! : "all";
    const recordState: DirectoryRecordState = ["archived", "all"].includes(String(input.recordState)) ? input.recordState! : "active";
    const hasAudit = tableExists("intelligence_audit_items");
    const hasMapping = tableExists("battlefield_mapping_issues");
    const qualityExpr = !hasAudit && !hasMapping ? "'unknown'" : `CASE
      ${hasMapping ? "WHEN EXISTS (SELECT 1 FROM battlefield_mapping_issues mi WHERE mi.entity_type=base.kind AND mi.entity_id=base.entityId AND mi.status IN ('open','deferred')) THEN 'blocked'" : ""}
      ${hasAudit ? "WHEN EXISTS (SELECT 1 FROM intelligence_audit_items ai WHERE ai.entity_type=base.kind AND ai.entity_id=base.entityId AND ai.status='open') THEN 'attention'" : ""}
      ELSE 'clear' END`;
    const base = `WITH base AS (
      SELECT 'lead' AS kind, l.id AS entityId, COALESCE(NULLIF(trim(l.name),''),'Unnamed person') AS label,
        l.job_title AS role, l.email, l.phone, l.location, l.priority_level AS priority,
        l.contact_category AS relationshipState, l.status AS recordStatus, l.updated_at AS updatedAt,
        c.id AS primaryCompanyId, c.name AS primaryCompanyLabel, '' AS industryText, '' AS country, '' AS city,
        CASE WHEN EXISTS (SELECT 1 FROM p3_analysis p WHERE p.lead_id=l.id AND (trim(p.snapshot)!='' OR trim(p.card)!='')) THEN 'available' ELSE 'missing' END AS p3State,
        'not_applicable' AS b3State, 'not_applicable' AS inofitState, 0 AS knownPeopleCount, 0 AS openOpportunityCount,
        (SELECT COUNT(*) FROM battlefields b WHERE b.lead_id=l.id) AS relatedBattlefieldCount,
        (SELECT COUNT(*) FROM battlefields b WHERE b.lead_id=l.id AND COALESCE(b.closed_at,'')='') AS activeBattlefieldCount,
        (SELECT MAX(COALESCE(NULLIF(ce.sent_at,''),NULLIF(ce.updated_at,''),ce.created_at)) FROM communication_events ce JOIN battlefields b ON b.id=ce.battlefield_id WHERE b.lead_id=l.id) AS latestActivityAt,
        lower(COALESCE(l.name,'')) || ' ' || lower(COALESCE(l.job_title,'')) || ' ' || lower(COALESCE(c.name,'')) || ' ' || lower(COALESCE(l.location,'')) || ' ' || lower(COALESCE(l.email,'')) AS searchText
      FROM leads l LEFT JOIN companies c ON c.id=l.primary_company_id
      UNION ALL
      SELECT 'company', c.id, COALESCE(NULLIF(trim(c.name),''),'Unnamed company'), '', '', '',
        trim(COALESCE(c.city,'') || CASE WHEN trim(COALESCE(c.city,''))!='' AND trim(COALESCE(c.country,''))!='' THEN ', ' ELSE '' END || COALESCE(c.country,'')),
        '', '', c.status, c.updated_at, NULL, '', c.industry, c.country, c.city, 'not_applicable',
        CASE WHEN EXISTS (SELECT 1 FROM b3_profiles bp WHERE bp.company_id=c.id AND bp.status='active' AND (trim(bp.snapshot)!='' OR trim(bp.card)!='')) THEN 'available' ELSE 'missing' END,
        CASE WHEN EXISTS (SELECT 1 FROM inofit_offers io WHERE io.company_id=c.id AND io.scope_type='company' AND io.status='active' AND trim(io.offer)!='') THEN 'available' ELSE 'missing' END,
        (SELECT COUNT(*) FROM leads l WHERE l.primary_company_id=c.id),
        (SELECT COUNT(*) FROM opportunities o WHERE o.company_id=c.id AND o.status='open'),
        (SELECT COUNT(*) FROM battlefields b WHERE b.company_id=c.id),
        (SELECT COUNT(*) FROM battlefields b WHERE b.company_id=c.id AND COALESCE(b.closed_at,'')=''),
        (SELECT MAX(COALESCE(NULLIF(ce.sent_at,''),NULLIF(ce.updated_at,''),ce.created_at)) FROM communication_events ce JOIN battlefields b ON b.id=ce.battlefield_id WHERE b.company_id=c.id),
        lower(COALESCE(c.name,'')) || ' ' || lower(COALESCE(c.industry,'')) || ' ' || lower(COALESCE(c.country,'')) || ' ' || lower(COALESCE(c.city,'')) || ' ' || lower(COALESCE(c.website,'')) || ' ' || lower(COALESCE(c.domain,''))
      FROM companies c
    ), enriched AS (SELECT base.*, ${qualityExpr} AS dataQuality FROM base)
    `;
    const where: string[] = [];
    const params: unknown[] = [];
    if (mode !== "all") { where.push("kind=?"); params.push(mode === "people" ? "lead" : "company"); }
    if (recordState !== "all") where.push(recordState === "archived" ? "recordStatus='archived'" : "recordStatus!='archived'");
    if (q) { where.push("instr(searchText,?)>0"); params.push(q); }
    if (quality !== "all") { where.push("dataQuality=?"); params.push(quality); }
    if (battlefields !== "all") where.push(battlefields === "with" ? "relatedBattlefieldCount>0" : "relatedBattlefieldCount=0");
    const predicate = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const total = Number((database.prepare(`${base} SELECT COUNT(*) AS count FROM enriched ${predicate}`).get(...params) as Row).count);
    const orderParams: unknown[] = [];
    const searchOrder = q ? "CASE WHEN lower(label)=? THEN 0 WHEN lower(label) LIKE ? THEN 1 ELSE 2 END," : "";
    if (q) orderParams.push(q, `${q}%`);
    const rows = database.prepare(`${base} SELECT * FROM enriched ${predicate}
      ORDER BY ${searchOrder} CASE WHEN latestActivityAt IS NULL OR latestActivityAt='' THEN 1 ELSE 0 END,
      latestActivityAt DESC, lower(label), kind, entityId LIMIT ? OFFSET ?`)
      .all(...params, ...orderParams, pageSize, (page - 1) * pageSize) as Row[];
    const related = relatedBattlefields(rows);
    const reviews = reviewItems(rows, hasAudit, hasMapping);
    const items = rows.map((row) => ({
      kind: row.kind === "lead" ? "person" : "company", id: row.entityId, label: row.label,
      role: row.role || null, email: row.email || null, phone: row.phone || null, location: row.location || null,
      priority: row.priority || null, relationshipState: row.relationshipState || null, recordStatus: row.recordStatus,
      primaryCompany: row.primaryCompanyId ? { id: row.primaryCompanyId, label: row.primaryCompanyLabel } : null,
      industryText: row.industryText || null, industrySemantics: row.kind === "company" && row.industryText ? "legacy_crm_free_text" : null,
      country: row.country || null, city: row.city || null,
      intelligence: { p3: row.p3State, b3: row.b3State, companyInofit: row.inofitState },
      knownPeopleCount: row.knownPeopleCount, openOpportunityCount: row.openOpportunityCount,
      relatedBattlefieldCount: row.relatedBattlefieldCount, activeBattlefieldCount: row.activeBattlefieldCount,
      relatedBattlefields: related.get(`${row.kind}:${row.entityId}`) || [],
      latestActivityAt: row.latestActivityAt || null, updatedAt: row.updatedAt || null,
      dataQuality: { state: row.dataQuality, reviewItems: reviews.get(`${row.kind}:${row.entityId}`) || [] }
    }));
    return { mode, query: q, page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)), items,
      availability: { audit: hasAudit ? "available" : "unavailable", mapping: hasMapping ? "available" : "unavailable" },
      warnings: [...(!hasAudit ? ["Audit quality source is unavailable."] : []), ...(!hasMapping ? ["Mapping quality source is unavailable."] : [])],
      semantics: { readOnly: true, personCompanyAuthority: "leads.primary_company_id", industry: "legacy_crm_free_text", activeBattlefield: "closed_at_is_empty" } };
  }

  function relatedBattlefields(rows: Row[]) {
    const map = new Map<string, Row[]>();
    const people = rows.filter(r => r.kind === "lead").map(r => r.entityId);
    const companies = rows.filter(r => r.kind === "company").map(r => r.entityId);
    const parts: string[] = []; const params: unknown[] = [];
    if (people.length) { parts.push(`SELECT 'lead' relationKind,b.lead_id relationId,b.id,b.lifecycle_stage lifecycleStage,b.closed_at closedAt,b.updated_at updatedAt,l.name lead,c.name company,o.title opportunity FROM battlefields b JOIN leads l ON l.id=b.lead_id JOIN companies c ON c.id=b.company_id JOIN opportunities o ON o.id=b.opportunity_id WHERE b.lead_id IN (${people.map(()=>"?").join(",")})`); params.push(...people); }
    if (companies.length) { parts.push(`SELECT 'company' relationKind,b.company_id relationId,b.id id,b.lifecycle_stage lifecycleStage,b.closed_at closedAt,b.updated_at updatedAt,l.name lead,c.name company,o.title opportunity FROM battlefields b JOIN leads l ON l.id=b.lead_id JOIN companies c ON c.id=b.company_id JOIN opportunities o ON o.id=b.opportunity_id WHERE b.company_id IN (${companies.map(()=>"?").join(",")})`); params.push(...companies); }
    if (!parts.length) return map;
    for (const row of database.prepare(`SELECT * FROM (${parts.join(" UNION ALL ")}) related
      ORDER BY CASE WHEN COALESCE(related.closedAt,'')='' THEN 0 ELSE 1 END, related.updatedAt DESC, related.id DESC`).all(...params) as Row[]) {
      const key = `${row.relationKind}:${row.relationId}`; const list = map.get(key) || [];
      if (list.length < 3) list.push({ id: row.id, lead: row.lead, company: row.company, opportunity: row.opportunity, lifecycleStage: row.lifecycleStage, closedAt: row.closedAt || null });
      map.set(key, list);
    }
    return map;
  }

  function reviewItems(rows: Row[], hasAudit: boolean, hasMapping: boolean) {
    const map = new Map<string, Row[]>();
    for (const row of rows) {
      const values: Row[] = [];
      if (hasMapping) values.push(...database.prepare("SELECT id,'mapping' kind,ambiguity_reason label FROM battlefield_mapping_issues WHERE entity_type=? AND entity_id=? AND status IN ('open','deferred') ORDER BY updated_at DESC,id DESC LIMIT 3").all(row.kind, row.entityId) as Row[]);
      if (hasAudit && values.length < 3) values.push(...database.prepare("SELECT id,'audit' kind,issue_type label FROM intelligence_audit_items WHERE entity_type=? AND entity_id=? AND status='open' ORDER BY updated_at DESC,id DESC LIMIT ?").all(row.kind, row.entityId, 3-values.length) as Row[]);
      if (values.length) map.set(`${row.kind}:${row.entityId}`, values);
    }
    return map;
  }
  return { list };
}
