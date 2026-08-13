import type Database from "better-sqlite3";
import { createDigitalTransformationPromotionStore, type PromotionRow } from "../db/repositories/digitalTransformationPromotion.store";
import { stableJson } from "../db/repositories/battlefieldsCommandSafety.store";
import type { InitiativePromotionCommand } from "../schemas/digitalTransformationPromotion.schemas";
import { normalizeBattleFieldActor, type BattleFieldActor } from "./battlefieldActor";

type Receipt = { commandType: "initiative_promote"; resultCode: "INITIATIVE_PROMOTED"; target: { entityType: "initiative_opportunity_promotion"; id: number }; outcome: Record<string, unknown>; replayed: boolean };

export class DigitalTransformationPromotionError extends Error {
  constructor(public readonly code: string, public readonly status: 400 | 404 | 409 | 422 | 500, message: string) {
    super(message);
    this.name = "DigitalTransformationPromotionError";
  }
}

export function createDigitalTransformationPromotionCommands(database: Database.Database, hooks: { beforePromotionInsert?: () => void } = {}) {
  const store = createDigitalTransformationPromotionStore(database);

  function promote(initiativeId: number, input: InitiativePromotionCommand): Receipt {
    if (input.confirmation.confirmed !== true) fail("CONFIRMATION_REQUIRED", 422, "Explicit confirmation is required.");
    if (input.confirmation.level !== "strong") fail("CONFIRMATION_LEVEL_MISMATCH", 422, "Initiative promotion requires strong confirmation.");
    const actor = normalizeBattleFieldActor(input.actor);
    const canonical = stableJson({ commandType: "initiative_promote", routeScope: { initiativeId }, actor: canonicalActor(actor),
      confirmationLevel: "strong", expectedState: input.expectedState, payload: input.payload, reason: input.reason });

    try {
      return store.transaction(() => {
        const existingAudit = store.auditByKey(input.idempotencyKey);
        if (existingAudit) {
          if (existingAudit.commandType !== "initiative_promote" || existingAudit.expectedStateJson !== canonical) {
            fail("IDEMPOTENCY_CONFLICT", 409, "Idempotency key is already associated with a different command.");
          }
          return receiptFromAudit(existingAudit, true);
        }

        const initiative = store.initiative(initiativeId);
        if (!initiative) missing("INITIATIVE_NOT_FOUND", "Initiative was not found.");
        if (Number(initiative.mapVersionId) !== input.expectedState.mapVersionId) stale();
        const map = store.mapVersion(Number(initiative.mapVersionId));
        if (!map) contract();
        const aggregate = store.mapAggregate(Number(map.mapId));
        if (!aggregate || Number(aggregate.companyId) !== Number(map.companyId)) contract();
        if (map.lifecycle !== "reviewed" || Number(aggregate.currentReviewedVersionId) !== Number(map.id)) {
          fail("MAP_NOT_REVIEWED", 422, "Initiative promotion requires the Company's exact current reviewed Map.");
        }
        if (Number(aggregate.rowVersion) !== input.expectedState.mapAggregateRowVersion ||
            Number(aggregate.currentReviewedVersionId) !== input.expectedState.mapCurrentReviewedVersionId) stale();
        if (initiative.status !== "candidate") fail("INITIATIVE_NOT_PROMOTABLE", 422, "Only a candidate Initiative can be promoted.");
        if (store.promotionByInitiative(initiativeId)) fail("INITIATIVE_ALREADY_PROMOTED", 409, "Initiative already has immutable promotion provenance.");

        const companyId = Number(map.companyId);
        let opportunityId: number;
        let strategyVersionId: number;
        let opportunityCreated = false;
        if (input.payload.target.mode === "existing_opportunity") {
          opportunityId = input.payload.target.opportunityId;
          const opportunity = store.opportunity(opportunityId);
          if (!opportunity) missing("OPPORTUNITY_NOT_FOUND", "Opportunity was not found.");
          if (Number(opportunity.companyId) !== companyId) fail("OPPORTUNITY_COMPANY_MISMATCH", 422, "Opportunity does not belong to the Initiative Map Company.");
          if (Number(opportunity.companyId) !== input.expectedState.opportunityCompanyId || String(opportunity.status) !== input.expectedState.opportunityStatus) stale();
          const strategy = store.strategyAuthority(opportunityId);
          if (!strategy || Number(strategy.versionOpportunityId) !== opportunityId || strategy.reviewState !== "reviewed" || strategy.strategy !== "direct_customer") {
            fail("STRATEGY_REVIEW_REQUIRED", 422, "A current reviewed direct_customer Strategy is required before promotion.");
          }
          if (Number(strategy.currentVersionId) !== input.expectedState.strategyVersionId || Number(strategy.rowVersion) !== input.expectedState.strategyRowVersion) stale();
          strategyVersionId = Number(strategy.currentVersionId);
        } else {
          opportunityId = store.createOpportunity(companyId, input.payload.target.title, input.payload.target.description || "");
          opportunityCreated = true;
          const at = new Date().toISOString();
          strategyVersionId = store.createReviewedStrategy(opportunityId, input.reason, JSON.stringify(actor), actor.id, at);
          if (store.createStrategyAuthority(opportunityId, strategyVersionId, actor.id, at) !== 1) contract();
        }

        let leadId: number | null = null;
        let leadLinked = false;
        if (input.payload.leadLink) {
          leadId = input.payload.leadLink.leadId;
          if (!store.lead(leadId)) missing("LEAD_NOT_FOUND", "Lead was not found.");
          const relation = store.leadOpportunity(opportunityId, leadId);
          if (Boolean(relation) !== input.expectedState.leadOpportunityLinked) stale();
          const requestedRole = input.payload.leadLink.relationshipRole || "";
          const requestedPrimary = Boolean(input.payload.leadLink.isPrimary);
          if (relation) {
            if (String(relation.relationshipRole) !== requestedRole || Boolean(relation.isPrimary) !== requestedPrimary) stale();
          } else {
            if (store.linkLead(opportunityId, leadId, requestedRole, requestedPrimary) !== 1) contract();
            leadLinked = true;
          }
        }

        const linkType = opportunityCreated ? "created_existing_opportunity" : "linked_existing";
        hooks.beforePromotionInsert?.();
        const promotionId = store.insertPromotion({ initiativeId, mapVersionId: Number(map.id), companyId, opportunityId,
          strategyVersionId, linkType, actorJson: JSON.stringify(actor), reason: input.reason, idempotencyKey: input.idempotencyKey });
        const outcome = { promotionId, initiativeId, mapVersionId: Number(map.id), companyId, opportunityId, opportunityCreated,
          strategyVersionId, leadId, leadLinked, linkType };
        store.insertAudit({ idempotencyKey: input.idempotencyKey, commandType: "initiative_promote",
          targetEntityType: "initiative_opportunity_promotion", targetEntityId: promotionId, actor,
          expectedState: canonical, resultCode: "INITIATIVE_PROMOTED", summary: stableJson(outcome) });
        return { commandType: "initiative_promote", resultCode: "INITIATIVE_PROMOTED", target: { entityType: "initiative_opportunity_promotion", id: promotionId }, outcome, replayed: false };
      });
    } catch (error) {
      if (error instanceof DigitalTransformationPromotionError || isKnownContractError(error)) throw error;
      fail("PROMOTION_FAILED", 500, "Initiative promotion failed safely and no changes were committed.");
    }
  }

  return { promote };
}

function receiptFromAudit(row: PromotionRow, replayed: boolean): Receipt {
  let outcome: Record<string, unknown>;
  try {
    const parsed = JSON.parse(String(row.summary || "{}"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) contract();
    outcome = parsed;
  } catch (error) {
    if (error instanceof DigitalTransformationPromotionError) throw error;
    contract();
  }
  return { commandType: "initiative_promote", resultCode: "INITIATIVE_PROMOTED", target: { entityType: "initiative_opportunity_promotion", id: Number(row.targetEntityId) }, outcome, replayed };
}
function canonicalActor(actor: BattleFieldActor) { return { type: actor.type, id: actor.id, sourceSurface: actor.sourceSurface, commandSource: actor.commandSource }; }
function isKnownContractError(error: unknown) { return error instanceof Error && error.name === "ActorContractError"; }
function missing(code: string, message: string): never { return fail(code, 404, message); }
function stale(): never { return fail("STALE_TRANSFORMATION_STATE", 409, "Transformation state changed before the command completed."); }
function contract(): never { return fail("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION", 500, "Stored Digital Transformation data does not match the approved contract."); }
function fail(code: string, status: 400 | 404 | 409 | 422 | 500, message: string): never { throw new DigitalTransformationPromotionError(code, status, message); }

export type DigitalTransformationPromotionCommands = ReturnType<typeof createDigitalTransformationPromotionCommands>;
