import type Database from "better-sqlite3";

type Row = Record<string, any>;

const LIMITS = {
  battlefields: 12,
  opportunities: 12,
  communications: 5,
  evidence: 12,
  people: 12,
  artifacts: 12
} as const;

export function createEntityContextService(database: Database.Database) {
  const tableExists = (name: string) => Boolean(database.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name));

  function person(id: number) {
    const row = database.prepare(`SELECT l.id,l.name,l.job_title AS role,l.location,l.email,l.phone,
      l.linkedin_url AS linkedIn,l.contact_category AS relationshipLabel,l.status AS recordStatus,
      l.primary_company_id AS primaryCompanyId,c.name AS primaryCompanyLabel,
      p.snapshot AS p3Snapshot,p.card AS p3Card,p.confidence AS p3Confidence
      FROM leads l LEFT JOIN companies c ON c.id=l.primary_company_id
      LEFT JOIN p3_analysis p ON p.lead_id=l.id WHERE l.id=?`).get(id) as Row | undefined;
    if (!row) return null;
    const opportunities = personOpportunities(id);
    const battlefields = relatedBattlefields("lead", id);
    const quality = dataQuality("lead", id);
    const evidence = sourceEvidence("lead_id", id);
    return {
      kind: "person" as const,
      id,
      identity: {
        name: text(row.name) || "Unnamed person",
        role: optional(row.role),
        primaryCompany: row.primaryCompanyId ? { id: Number(row.primaryCompanyId), label: text(row.primaryCompanyLabel) } : null,
        location: optional(row.location)
      },
      contacts: { email: optional(row.email), phone: optional(row.phone), linkedIn: optional(row.linkedIn) },
      relationship: {
        label: optional(row.relationshipLabel),
        semantics: row.relationshipLabel ? "legacy_compatibility" as const : "unknown" as const
      },
      p3: intelligence(row.p3Card, row.p3Snapshot, row.p3Confidence, "p3_analysis"),
      evidence,
      communicationSummary: communicationSummary("lead", id),
      opportunities,
      battlefields,
      dataQuality: quality,
      availability: {
        evidence: tableExists("source_evidence") ? "available" : "unavailable",
        audit: tableExists("intelligence_audit_items") ? "available" : "unavailable",
        mapping: tableExists("battlefield_mapping_issues") ? "available" : "unavailable"
      },
      semantics: {
        readOnly: true as const,
        personAuthority: "leads" as const,
        companyRelationshipAuthority: "leads.primary_company_id" as const,
        timelineAuthority: "communication_events" as const
      },
      limits: LIMITS
    };
  }

  function company(id: number) {
    const row = database.prepare(`SELECT c.id,c.name,c.city,c.country,c.website,c.domain,c.linkedin_url AS linkedIn,
      c.industry,c.status,b.snapshot AS b3Snapshot,b.card AS b3Card,b.confidence AS b3Confidence,
      i.offer AS inofitOffer,i.confidence AS inofitConfidence
      FROM companies c LEFT JOIN b3_profiles b ON b.company_id=c.id AND b.status='active'
      LEFT JOIN inofit_offers i ON i.company_id=c.id AND i.scope_type='company' AND i.status='active'
      WHERE c.id=?`).get(id) as Row | undefined;
    if (!row) return null;
    return {
      kind: "company" as const,
      id,
      identity: {
        name: text(row.name) || "Unnamed company",
        location: optional([row.city, row.country].map(text).filter(Boolean).join(", ")),
        website: optional(row.website), domain: optional(row.domain), linkedIn: optional(row.linkedIn),
        industryText: optional(row.industry),
        industrySemantics: row.industry ? "legacy_crm_free_text" as const : "unknown" as const
      },
      b3: intelligence(row.b3Card, row.b3Snapshot, row.b3Confidence, "b3_profiles"),
      companyInofit: intelligence(row.inofitOffer, null, row.inofitConfidence, "inofit_offers"),
      people: companyPeople(id),
      opportunities: companyOpportunities(id),
      battlefields: relatedBattlefields("company", id),
      artifacts: companyArtifacts(id),
      evidence: sourceEvidence("company_id", id),
      communicationSummary: communicationSummary("company", id),
      dataQuality: dataQuality("company", id),
      availability: {
        evidence: tableExists("source_evidence") ? "available" : "unavailable",
        artifacts: tableExists("sales_artifacts") ? "available" : "unavailable",
        audit: tableExists("intelligence_audit_items") ? "available" : "unavailable",
        mapping: tableExists("battlefield_mapping_issues") ? "available" : "unavailable",
        reviewedIndustryClassification: "unavailable"
      },
      semantics: {
        readOnly: true as const,
        companyAuthority: "companies" as const,
        knownPeopleAuthority: "leads.primary_company_id" as const,
        industry: "legacy_crm_free_text" as const,
        timelineAuthority: "communication_events" as const,
        artifactsAuthority: "sales_artifacts" as const
      },
      limits: LIMITS
    };
  }

  function personOpportunities(leadId: number) {
    const total = count(`SELECT COUNT(*) count FROM opportunity_leads ol JOIN opportunities o ON o.id=ol.opportunity_id WHERE ol.lead_id=?`, leadId);
    const items = database.prepare(`SELECT o.id,o.company_id AS companyId,c.name AS companyLabel,o.title,o.stage,o.status,o.updated_at AS updatedAt,
      (SELECT COUNT(*) FROM battlefields b WHERE b.opportunity_id=o.id AND b.lead_id=?) AS battlefieldCount
      FROM opportunity_leads ol JOIN opportunities o ON o.id=ol.opportunity_id
      LEFT JOIN companies c ON c.id=o.company_id WHERE ol.lead_id=?
      ORDER BY CASE WHEN o.status='open' THEN 0 ELSE 1 END,o.updated_at DESC,o.id DESC LIMIT ?`)
      .all(leadId, leadId, LIMITS.opportunities) as Row[];
    return { total, items: items.map(opportunity) };
  }

  function companyOpportunities(companyId: number) {
    const total = count("SELECT COUNT(*) count FROM opportunities WHERE company_id=?", companyId);
    const items = database.prepare(`SELECT o.id,o.company_id AS companyId,c.name AS companyLabel,o.title,o.stage,o.status,o.updated_at AS updatedAt,
      (SELECT COUNT(*) FROM battlefields b WHERE b.opportunity_id=o.id) AS battlefieldCount
      FROM opportunities o LEFT JOIN companies c ON c.id=o.company_id WHERE o.company_id=?
      ORDER BY CASE WHEN o.status='open' THEN 0 ELSE 1 END,o.updated_at DESC,o.id DESC LIMIT ?`)
      .all(companyId, LIMITS.opportunities) as Row[];
    return { total, items: items.map(opportunity) };
  }

  function opportunity(row: Row) {
    return { id: Number(row.id), company: row.companyId ? { id: Number(row.companyId), label: text(row.companyLabel) } : null,
      title: text(row.title), stage: text(row.stage), status: text(row.status), updatedAt: optional(row.updatedAt),
      battlefieldCount: Number(row.battlefieldCount || 0) };
  }

  function relatedBattlefields(kind: "lead" | "company", id: number) {
    const field = kind === "lead" ? "b.lead_id" : "b.company_id";
    const total = count(`SELECT COUNT(*) count FROM battlefields b WHERE ${field}=?`, id);
    const rows = database.prepare(`SELECT b.id,b.lifecycle_stage AS lifecycleStage,b.closed_at AS closedAt,b.updated_at AS updatedAt,
      l.id AS leadId,l.name AS leadLabel,c.id AS companyId,c.name AS companyLabel,o.id AS opportunityId,o.title AS opportunityLabel,
      (SELECT MAX(COALESCE(NULLIF(ce.sent_at,''),NULLIF(ce.updated_at,''),ce.created_at)) FROM communication_events ce WHERE ce.battlefield_id=b.id) AS latestActivityAt
      FROM battlefields b JOIN leads l ON l.id=b.lead_id JOIN companies c ON c.id=b.company_id
      JOIN opportunities o ON o.id=b.opportunity_id WHERE ${field}=?
      ORDER BY CASE WHEN COALESCE(b.closed_at,'')='' THEN 0 ELSE 1 END,
      COALESCE((SELECT MAX(COALESCE(NULLIF(ce.sent_at,''),NULLIF(ce.updated_at,''),ce.created_at)) FROM communication_events ce WHERE ce.battlefield_id=b.id),b.updated_at) DESC,b.id DESC LIMIT ?`)
      .all(id, LIMITS.battlefields) as Row[];
    return { total, items: rows.map((item) => ({
      id: Number(item.id), lead: { id: Number(item.leadId), label: text(item.leadLabel) },
      company: { id: Number(item.companyId), label: text(item.companyLabel) },
      opportunity: { id: Number(item.opportunityId), label: text(item.opportunityLabel) },
      lifecycleStage: text(item.lifecycleStage), closedAt: optional(item.closedAt),
      latestActivityAt: optional(item.latestActivityAt), updatedAt: optional(item.updatedAt)
    })) };
  }

  function communicationSummary(kind: "lead" | "company", id: number) {
    const field = kind === "lead" ? "b.lead_id" : "b.company_id";
    const total = count(`SELECT COUNT(*) count FROM communication_events ce JOIN battlefields b ON b.id=ce.battlefield_id WHERE ${field}=?`, id);
    const rows = database.prepare(`SELECT ce.id,ce.battlefield_id AS battlefieldId,ce.type,ce.channel,ce.direction,ce.status,
      ce.subject,ce.summary,ce.requires_response AS requiresResponse,
      COALESCE(NULLIF(ce.sent_at,''),NULLIF(ce.updated_at,''),ce.created_at) AS occurredAt
      FROM communication_events ce JOIN battlefields b ON b.id=ce.battlefield_id WHERE ${field}=?
      ORDER BY occurredAt DESC,ce.id DESC LIMIT ?`).all(id, LIMITS.communications) as Row[];
    return { total, recent: rows.map((item) => ({ id: Number(item.id), battlefieldId: Number(item.battlefieldId),
      type: text(item.type), channel: optional(item.channel), direction: optional(item.direction), status: optional(item.status),
      label: text(item.subject) || text(item.summary) || text(item.type).replace(/_/g, " "),
      requiresResponse: Boolean(item.requiresResponse), occurredAt: optional(item.occurredAt) })) };
  }

  function sourceEvidence(field: "lead_id" | "company_id", id: number) {
    if (!tableExists("source_evidence")) return { total: 0, items: [] };
    const total = count(`SELECT COUNT(*) count FROM source_evidence WHERE ${field}=?`, id);
    const rows = database.prepare(`SELECT id,source_type AS sourceType,title,url,excerpt,confidence,observed_at AS observedAt,created_at AS createdAt
      FROM source_evidence WHERE ${field}=? ORDER BY COALESCE(NULLIF(observed_at,''),created_at) DESC,id DESC LIMIT ?`)
      .all(id, LIMITS.evidence) as Row[];
    return { total, items: rows.map((item) => ({ id: Number(item.id), sourceType: text(item.sourceType), title: text(item.title),
      url: safeUrl(item.url), excerpt: safePresentation(item.excerpt), confidence: optional(item.confidence),
      observedAt: optional(item.observedAt), createdAt: optional(item.createdAt) })) };
  }

  function companyPeople(companyId: number) {
    const total = count("SELECT COUNT(*) count FROM leads WHERE primary_company_id=?", companyId);
    const rows = database.prepare(`SELECT id,name,job_title AS role,location,status,updated_at AS updatedAt
      FROM leads WHERE primary_company_id=? ORDER BY lower(COALESCE(name,'')),id LIMIT ?`).all(companyId, LIMITS.people) as Row[];
    return { total, items: rows.map((item) => ({ id: Number(item.id), name: text(item.name), role: optional(item.role),
      location: optional(item.location), status: optional(item.status), updatedAt: optional(item.updatedAt) })) };
  }

  function companyArtifacts(companyId: number) {
    if (!tableExists("sales_artifacts")) return { total: 0, items: [] };
    const total = count("SELECT COUNT(*) count FROM sales_artifacts WHERE company_id=?", companyId);
    const rows = database.prepare(`SELECT a.id,a.battlefield_id AS battlefieldId,a.artifact_type AS artifactType,a.title,a.status,
      a.content_format AS contentFormat,a.quality_status_cache AS qualityStatus,a.current_version_id AS currentVersionId,
      a.updated_at AS updatedAt,(SELECT COUNT(*) FROM artifact_versions v WHERE v.artifact_id=a.id) AS versionCount
      FROM sales_artifacts a WHERE a.company_id=? ORDER BY a.updated_at DESC,a.id DESC LIMIT ?`)
      .all(companyId, LIMITS.artifacts) as Row[];
    return { total, items: rows.map((item) => ({ id: Number(item.id), battlefieldId: item.battlefieldId ? Number(item.battlefieldId) : null,
      artifactType: text(item.artifactType), title: text(item.title), status: text(item.status), contentFormat: text(item.contentFormat),
      qualityStatus: text(item.qualityStatus) || "not_checked", currentVersionId: item.currentVersionId ? Number(item.currentVersionId) : null,
      versionCount: Number(item.versionCount || 0), updatedAt: optional(item.updatedAt) })) };
  }

  function dataQuality(entityType: "lead" | "company", entityId: number) {
    const hasMapping = tableExists("battlefield_mapping_issues");
    const hasAudit = tableExists("intelligence_audit_items");
    if (!hasMapping && !hasAudit) return { state: "unknown" as const, total: 0, items: [], warnings: ["Review sources are unavailable."] };
    const items: Row[] = [];
    if (hasMapping) items.push(...database.prepare(`SELECT id,'mapping' kind,ambiguity_reason label,status,updated_at AS updatedAt
      FROM battlefield_mapping_issues WHERE entity_type=? AND entity_id=? AND status IN ('open','deferred')
      ORDER BY updated_at DESC,id DESC LIMIT 6`).all(entityType, entityId) as Row[]);
    if (hasAudit && items.length < 6) items.push(...database.prepare(`SELECT id,'audit' kind,issue_type label,status,updated_at AS updatedAt
      FROM intelligence_audit_items WHERE entity_type=? AND entity_id=? AND status='open'
      ORDER BY updated_at DESC,id DESC LIMIT ?`).all(entityType, entityId, 6 - items.length) as Row[]);
    const mappingTotal = hasMapping ? count("SELECT COUNT(*) count FROM battlefield_mapping_issues WHERE entity_type=? AND entity_id=? AND status IN ('open','deferred')", entityType, entityId) : 0;
    const auditTotal = hasAudit ? count("SELECT COUNT(*) count FROM intelligence_audit_items WHERE entity_type=? AND entity_id=? AND status='open'", entityType, entityId) : 0;
    const state = mappingTotal ? "blocked" : auditTotal ? "attention" : "clear";
    return { state, total: mappingTotal + auditTotal, items: items.map((item) => ({ id: Number(item.id), kind: item.kind,
      label: text(item.label), status: text(item.status), updatedAt: optional(item.updatedAt) })), warnings: [] };
  }

  function count(sql: string, ...params: unknown[]) {
    return Number((database.prepare(sql).get(...params) as { count: number }).count || 0);
  }

  return { person, company };
}

function intelligence(primary: unknown, fallback: unknown, confidence: unknown, source: string) {
  const presentation = safePresentation(primary) || safePresentation(fallback);
  return { state: presentation ? "available" as const : "missing" as const, presentation,
    confidence: optional(confidence), source, semantics: "stored_analysis" as const };
}
function text(value: unknown) { return String(value ?? "").trim(); }
function optional(value: unknown) { const valueText = text(value); return valueText || null; }
function safeUrl(value: unknown) { const url = text(value); return /^(https?:\/\/)/i.test(url) ? url : null; }
function safePresentation(value: unknown) {
  const valueText = text(value).replace(/\[object Object\]/gi, "").trim();
  if (!valueText) return null;
  if ((valueText.startsWith("{") && valueText.endsWith("}")) || (valueText.startsWith("[") && valueText.endsWith("]"))) {
    try { JSON.parse(valueText); return "Stored structured source details are available in the authority record."; } catch { return plainText(valueText); }
  }
  return plainText(valueText);
}
function plainText(value: string) {
  return value.split(/\n+/).map((line) => line
    .replace(/^\s{0,3}(?:#{1,6}\s+|[-*+]\s+|\d+\.\s+)/, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .trim()).filter(Boolean).join("\n");
}
