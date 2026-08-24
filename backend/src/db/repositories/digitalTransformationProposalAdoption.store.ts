import type Database from "better-sqlite3";
import { createBattlefieldsCommandSafetyStore } from "./battlefieldsCommandSafety.store";

export type ProposalAdoptionRow = Record<string, any>;

export function createDigitalTransformationProposalAdoptionStore(database: Database.Database) {
  const safety = createBattlefieldsCommandSafetyStore(database);
  const one = (sql: string, ...params: unknown[]) => database.prepare(sql).get(...params) as ProposalAdoptionRow | undefined;
  const all = (sql: string, ...params: unknown[]) => database.prepare(sql).all(...params) as ProposalAdoptionRow[];

  return {
    transaction<T>(work: () => T) { return database.transaction(work)(); },
    auditByKey: safety.getAuditByKey,
    insertAudit: safety.insertAudit,
    opportunity: (id: number) => one("SELECT id,company_id companyId,stage,status FROM opportunities WHERE id=?", id) || null,
    strategy: (opportunityId: number) => one(`SELECT a.opportunity_id authorityOpportunityId,a.current_version_id currentVersionId,a.row_version rowVersion,
      v.id versionId,v.opportunity_id versionOpportunityId,v.strategy,v.review_state reviewState
      FROM opportunity_commercial_strategies a LEFT JOIN opportunity_commercial_strategy_versions v ON v.id=a.current_version_id
      WHERE a.opportunity_id=?`, opportunityId) || null,
    strategyVersion: (id: number) => one("SELECT id,opportunity_id opportunityId,review_state reviewState,strategy FROM opportunity_commercial_strategy_versions WHERE id=?", id) || null,
    currentInoFit: (opportunityId: number) => one(`SELECT p.id parentId,p.scope_type parentScopeType,p.company_id parentCompanyId,p.opportunity_id parentOpportunityId,
      p.offer parentOffer,p.confidence parentConfidence,p.status parentStatus,p.current_version_id parentCurrentVersionId,
      p.version_row_version parentVersionRowVersion,v.*
      FROM inofit_offers p LEFT JOIN inofit_offer_versions v ON v.id=p.current_version_id
      WHERE p.scope_type='opportunity' AND p.opportunity_id=?`, opportunityId) || null,
    inofitVersionCount: (parentId: number) => Number(one("SELECT COUNT(*) value FROM inofit_offer_versions WHERE inofit_offer_id=?", parentId)!.value),
    inofitVersion: (id: number) => one("SELECT * FROM inofit_offer_versions WHERE id=?", id) || null,
    inofitParent: (id: number) => one(`SELECT id,scope_type scopeType,company_id companyId,opportunity_id opportunityId
      FROM inofit_offers WHERE id=?`, id) || null,
    map: (id: number) => one(`SELECT id,map_id mapId,company_id companyId,lifecycle,
      capability_library_version_id capabilityLibraryVersionId,playbook_version_id playbookVersionId
      FROM company_transformation_map_versions WHERE id=?`, id) || null,
    initiative: (id: number) => one("SELECT id,map_version_id mapVersionId,status FROM transformation_initiatives WHERE id=?", id) || null,
    initiatives: (ids: number[]) => ids.length ? all(`SELECT id,map_version_id mapVersionId,status FROM transformation_initiatives
      WHERE id IN (${ids.map(() => "?").join(",")}) ORDER BY id`, ...ids) : [],
    promotion: (initiativeId: number, opportunityId: number) => one(`SELECT id,initiative_id initiativeId,map_version_id mapVersionId,
      company_id companyId,opportunity_id opportunityId,strategy_version_id strategyVersionId
      FROM transformation_initiative_opportunity_links WHERE initiative_id=? AND opportunity_id=?`, initiativeId, opportunityId) || null,
    playbook: (id: number) => one("SELECT id,capability_library_version_id capabilityLibraryVersionId FROM industry_playbook_versions WHERE id=?", id) || null,
    battlefield: (id: number) => one(`SELECT b.id,b.lead_id leadId,b.company_id companyId,b.opportunity_id opportunityId,
      CASE WHEN l.id IS NOT NULL AND c.id IS NOT NULL AND o.id IS NOT NULL AND o.company_id=b.company_id
        AND EXISTS(SELECT 1 FROM opportunity_leads ol WHERE ol.opportunity_id=b.opportunity_id AND ol.lead_id=b.lead_id)
        THEN 1 ELSE 0 END identityValid
      FROM battlefields b LEFT JOIN leads l ON l.id=b.lead_id LEFT JOIN companies c ON c.id=b.company_id
      LEFT JOIN opportunities o ON o.id=b.opportunity_id WHERE b.id=?`, id) || null,
    artifact: (id: number) => one(`SELECT id,battlefield_id battlefieldId,lead_id leadId,company_id companyId,meeting_id meetingId,
      source_event_id sourceEventId,artifact_type artifactType,title,status,language,tone,template_style templateStyle,
      content_json contentJson,markdown_content markdownContent,content_format contentFormat,
      current_version_id currentVersionId FROM sales_artifacts WHERE id=?`, id) || null,
    artifactVersion: (id: number) => one(`SELECT id,artifact_id artifactId,version_number versionNumber,parent_version_id parentVersionId,
      content_json contentJson,markdown_content markdownContent,content_format contentFormat FROM artifact_versions WHERE id=?`, id) || null,
    artifactVersionCount: (artifactId: number) => Number(one("SELECT COUNT(*) value FROM artifact_versions WHERE artifact_id=?", artifactId)!.value),
    nextArtifactVersion: (artifactId: number) => Number(one("SELECT COALESCE(MAX(version_number),0)+1 value FROM artifact_versions WHERE artifact_id=?", artifactId)!.value),
    currentProposalCandidates: (opportunityId: number, inofitVersionId: number) => all(`SELECT p.artifact_id artifactId,p.artifact_version_id artifactVersionId
      FROM artifact_version_transformation_provenance p
      JOIN sales_artifacts a ON a.id=p.artifact_id AND a.current_version_id=p.artifact_version_id
      WHERE p.opportunity_id=? AND p.opportunity_inofit_version_id=? ORDER BY p.artifact_id,p.artifact_version_id`, opportunityId, inofitVersionId),
    provenance: (artifactVersionId: number) => one(`SELECT artifact_version_id artifactVersionId,artifact_id artifactId,opportunity_id opportunityId,
      strategy_version_id strategyVersionId,map_version_id mapVersionId,opportunity_inofit_version_id opportunityInoFitVersionId,
      capability_library_version_id capabilityLibraryVersionId,playbook_version_id playbookVersionId,thesis_snapshot thesisSnapshot
      FROM artifact_version_transformation_provenance WHERE artifact_version_id=?`, artifactVersionId) || null,
    provenanceInitiativeIds: (artifactVersionId: number) => all(`SELECT initiative_id initiativeId
      FROM artifact_version_transformation_initiatives WHERE artifact_version_id=? ORDER BY initiative_id`, artifactVersionId).map(row => Number(row.initiativeId)),
    createArtifact(input: ProposalAdoptionRow) {
      const result = database.prepare(`INSERT INTO sales_artifacts
        (battlefield_id,lead_id,company_id,meeting_id,source_event_id,artifact_type,title,status,language,tone,template_style,
         objective,recommended_angle,outline_json,content_json,markdown_content,content_format,export_format,external_url,metadata_json,
         latest_quality_check_id,quality_status_cache)
        VALUES(?,?,?,NULL,NULL,?,?, 'requested',?,?,?,'','','[]','{}','','markdown_legacy','','','{}',NULL,'not_checked')`)
        .run(input.battlefieldId, input.leadId, input.companyId, input.artifactType, input.title,
          input.language, input.tone, input.templateStyle);
      return Number(result.lastInsertRowid);
    },
    insertVersion(input: ProposalAdoptionRow) {
      const result = database.prepare(`INSERT INTO artifact_versions
        (artifact_id,version_number,content_json,markdown_content,change_note,parent_version_id,trigger_reason,user_instruction,
         model_used,created_by,content_format,confidence_json,latest_quality_check_id)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,'{}',NULL)`)
        .run(input.artifactId, input.versionNumber, input.contentJson, input.markdownContent,
          "Explicit governed Transformation Proposal adoption", input.previousVersionId,
          "transformation_proposal_adoption", input.reason, "", input.actorId, "markdown_legacy");
      return Number(result.lastInsertRowid);
    },
    insertProvenance(input: ProposalAdoptionRow) {
      database.prepare(`INSERT INTO artifact_version_transformation_provenance
        (artifact_version_id,artifact_id,opportunity_id,strategy_version_id,map_version_id,opportunity_inofit_version_id,
         capability_library_version_id,playbook_version_id,thesis_snapshot,provenance_json)
        VALUES(?,?,?,?,?,?,?,?,?,?)`).run(input.artifactVersionId, input.artifactId, input.opportunityId,
          input.strategyVersionId, input.mapVersionId, input.opportunityInoFitVersionId,
          input.capabilityLibraryVersionId, input.playbookVersionId, input.thesisSnapshot, input.provenanceJson);
    },
    insertInitiatives(artifactVersionId: number, initiativeIds: number[]) {
      const insert = database.prepare(`INSERT INTO artifact_version_transformation_initiatives
        (artifact_version_id,initiative_id) VALUES(?,?)`);
      for (const initiativeId of initiativeIds) insert.run(artifactVersionId, initiativeId);
    },
    materialize(input: ProposalAdoptionRow) {
      const pointerClause = input.previousVersionId === null ? "current_version_id IS NULL" : "current_version_id=?";
      const params = [input.title, input.language, input.tone, input.templateStyle, input.contentJson,
        input.markdownContent, input.artifactVersionId, input.now, input.artifactId,
        ...(input.previousVersionId === null ? [] : [input.previousVersionId]), input.expectedStatus];
      return database.prepare(`UPDATE sales_artifacts SET title=?,language=?,tone=?,template_style=?,content_json=?,markdown_content=?,
        current_version_id=?,content_format='markdown_legacy',status='draft_ready',latest_quality_check_id=NULL,
        quality_status_cache='not_checked',updated_at=? WHERE id=? AND ${pointerClause} AND status=?`).run(...params).changes;
    }
  };
}
