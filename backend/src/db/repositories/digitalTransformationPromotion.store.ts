import type Database from "better-sqlite3";
import { createBattlefieldsCommandSafetyStore } from "./battlefieldsCommandSafety.store";

export type PromotionRow = Record<string, any>;

export function createDigitalTransformationPromotionStore(database: Database.Database) {
  const safety = createBattlefieldsCommandSafetyStore(database);
  const one = (sql: string, ...params: unknown[]) => database.prepare(sql).get(...params) as PromotionRow | undefined;

  return {
    transaction<T>(work: () => T) { return database.transaction(work)(); },
    auditByKey: safety.getAuditByKey,
    insertAudit: safety.insertAudit,
    initiative: (id: number) => one("SELECT id,map_version_id mapVersionId,status FROM transformation_initiatives WHERE id=?", id) || null,
    mapVersion: (id: number) => one("SELECT id,map_id mapId,company_id companyId,lifecycle FROM company_transformation_map_versions WHERE id=?", id) || null,
    mapAggregate: (id: number) => one("SELECT id,company_id companyId,current_reviewed_version_id currentReviewedVersionId,row_version rowVersion FROM company_transformation_maps WHERE id=?", id) || null,
    promotionByInitiative: (id: number) => one("SELECT id FROM transformation_initiative_opportunity_links WHERE initiative_id=?", id) || null,
    opportunity: (id: number) => one("SELECT id,company_id companyId,title,description,stage,status FROM opportunities WHERE id=?", id) || null,
    strategyAuthority: (opportunityId: number) => one(`SELECT a.opportunity_id opportunityId,a.current_version_id currentVersionId,a.row_version rowVersion,
      v.opportunity_id versionOpportunityId,v.strategy,v.review_state reviewState
      FROM opportunity_commercial_strategies a LEFT JOIN opportunity_commercial_strategy_versions v ON v.id=a.current_version_id
      WHERE a.opportunity_id=?`, opportunityId) || null,
    lead: (id: number) => one("SELECT id,primary_company_id primaryCompanyId FROM leads WHERE id=?", id) || null,
    leadOpportunity: (opportunityId: number, leadId: number) => one(`SELECT opportunity_id opportunityId,lead_id leadId,
      COALESCE(relationship_role,'') relationshipRole,COALESCE(is_primary,0) isPrimary
      FROM opportunity_leads WHERE opportunity_id=? AND lead_id=?`, opportunityId, leadId) || null,
    createOpportunity(companyId: number, title: string, description: string) {
      const result = database.prepare(`INSERT INTO opportunities(company_id,title,description,stage,status)
        VALUES(?,?,?,'discovery','open')`).run(companyId, title, description);
      return Number(result.lastInsertRowid);
    },
    createReviewedStrategy(opportunityId: number, reason: string, actorJson: string, actorId: string, at: string) {
      const result = database.prepare(`INSERT INTO opportunity_commercial_strategy_versions
        (opportunity_id,version_number,strategy,review_state,reason,source,compatibility_signals_json,actor_json,reviewed_by,reviewed_at)
        VALUES(?,1,'direct_customer','reviewed',?,'explicit_promotion_creation','[]',?,?,?)`)
        .run(opportunityId, reason, actorJson, actorId, at);
      return Number(result.lastInsertRowid);
    },
    createStrategyAuthority(opportunityId: number, versionId: number, actorId: string, at: string) {
      return database.prepare(`INSERT INTO opportunity_commercial_strategies(opportunity_id,current_version_id,row_version,updated_by,updated_at)
        VALUES(?,?,1,?,?)`).run(opportunityId, versionId, actorId, at).changes;
    },
    linkLead(opportunityId: number, leadId: number, relationshipRole: string, isPrimary: boolean) {
      return database.prepare(`INSERT INTO opportunity_leads(opportunity_id,lead_id,relationship_role,is_primary)
        VALUES(?,?,?,?)`).run(opportunityId, leadId, relationshipRole, isPrimary ? 1 : 0).changes;
    },
    insertPromotion(input: PromotionRow) {
      const result = database.prepare(`INSERT INTO transformation_initiative_opportunity_links
        (initiative_id,map_version_id,company_id,opportunity_id,strategy_version_id,link_type,action_request_id,actor_json,action_reason,idempotency_key)
        VALUES(?,?,?,?,?,?,NULL,?,?,?)`).run(input.initiativeId, input.mapVersionId, input.companyId, input.opportunityId,
          input.strategyVersionId, input.linkType, input.actorJson, input.reason, input.idempotencyKey);
      return Number(result.lastInsertRowid);
    }
  };
}

export type DigitalTransformationPromotionStore = ReturnType<typeof createDigitalTransformationPromotionStore>;
