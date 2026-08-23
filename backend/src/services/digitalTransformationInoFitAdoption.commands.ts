import type Database from "better-sqlite3";
import { createDigitalTransformationInoFitAdoptionStore, type AdoptionRow } from "../db/repositories/digitalTransformationInoFitAdoption.store";
import { stableJson } from "../db/repositories/battlefieldsCommandSafety.store";
import type { OpportunityInoFitAdoptionCommand } from "../schemas/digitalTransformationInoFitAdoption.schemas";
import { normalizeBattleFieldActor, type BattleFieldActor } from "./battlefieldActor";

type Receipt = { commandType: "opportunity_inofit_adopt"; resultCode: "OPPORTUNITY_INOFIT_ADOPTED"; target: { entityType: "inofit_offer_version"; id: number }; outcome: Record<string, unknown>; replayed: boolean };

export class DigitalTransformationInoFitAdoptionError extends Error {
  constructor(public readonly code: string, public readonly status: 400 | 404 | 409 | 422 | 500, message: string) { super(message); this.name = "DigitalTransformationInoFitAdoptionError"; }
}

export function createDigitalTransformationInoFitAdoptionCommands(database: Database.Database, hooks: { afterVersionInsert?: () => void } = {}) {
  const store = createDigitalTransformationInoFitAdoptionStore(database);
  function adopt(opportunityId: number, input: OpportunityInoFitAdoptionCommand): Receipt {
    if (input.confirmation.confirmed !== true) fail("CONFIRMATION_REQUIRED", 422, "Explicit confirmation is required.");
    if (input.confirmation.level !== "one_click") fail("CONFIRMATION_LEVEL_MISMATCH", 422, "Opportunity InoFit adoption requires one_click confirmation.");
    const actor = normalizeBattleFieldActor(input.actor);
    const canonical = stableJson({ commandType: "opportunity_inofit_adopt", routeScope: { opportunityId }, actor: canonicalActor(actor),
      confirmationLevel: "one_click", expectedState: input.expectedState, payload: input.payload, reason: input.reason });
    try {
      return store.transaction(() => {
        const audit = store.auditByKey(input.idempotencyKey);
        if (audit) {
          if (audit.commandType !== "opportunity_inofit_adopt" || audit.expectedStateJson !== canonical) fail("IDEMPOTENCY_CONFLICT", 409, "Idempotency key is already associated with a different command.");
          return receipt(audit, true);
        }
        const promotion = store.promotion(input.payload.promotionId);
        if (!promotion) missing("INITIATIVE_PROMOTION_NOT_FOUND", "Initiative Promotion was not found.");
        const opportunity = store.opportunity(opportunityId);
        if (!opportunity) missing("OPPORTUNITY_NOT_FOUND", "Opportunity was not found.");
        if (Number(promotion.opportunity_id) !== opportunityId || Number(promotion.company_id) !== Number(opportunity.companyId)) scope();
        const promotionStrategy = store.strategyVersion(Number(promotion.strategy_version_id));
        if (!promotionStrategy || Number(promotionStrategy.opportunityId) !== opportunityId) contract();
        const initiative = store.initiative(Number(promotion.initiative_id));
        const map = store.map(Number(promotion.map_version_id));
        if (!initiative || !map || Number(initiative.mapVersionId) !== Number(promotion.map_version_id) || Number(map.companyId) !== Number(opportunity.companyId)) scope();
        if (!["reviewed", "superseded"].includes(String(map.lifecycle))) fail("MAP_NOT_ELIGIBLE_FOR_ADOPTION", 422, "Promotion Map must be reviewed or superseded historical provenance.");
        const library = store.library(Number(map.capabilityLibraryVersionId)), playbook = store.playbook(Number(map.playbookVersionId));
        if (!library || !playbook || Number(playbook.capabilityLibraryVersionId) !== Number(map.capabilityLibraryVersionId)) contract();
        const strategy = store.strategy(opportunityId);
        if (!strategy || Number(strategy.versionOpportunityId) !== opportunityId || strategy.reviewState !== "reviewed" || strategy.strategy !== "direct_customer") {
          fail("STRATEGY_REVIEW_REQUIRED", 422, "A current reviewed direct_customer Strategy is required for adoption.");
        }
        if (Number(strategy.currentVersionId) !== input.expectedState.strategyCurrentVersionId || Number(strategy.rowVersion) !== input.expectedState.strategyRowVersion) stale();

        let parent = store.parent(opportunityId);
        const expected = input.expectedState.parent;
        if (parent) validateParentPointerState(parent);
        if (Boolean(parent) !== expected.exists) stale();
        if (!parent) {
          const parentId = store.createParent(opportunityId, Number(opportunity.companyId));
          parent = store.parent(opportunityId);
          if (!parent || Number(parent.id) !== parentId) contract();
        } else {
          if (Number(parent.id) !== expected.inofitOfferId || nullable(parent.currentVersionId) !== expected.currentVersionId ||
              Number(parent.versionRowVersion) !== expected.versionRowVersion || parent.status !== expected.status) stale();
          if (parent.status !== "active") fail("INOFIT_PARENT_NOT_ACTIVE", 422, "Opportunity InoFit parent must be active.");
          if (parent.companyId === null) {
            if (store.assignLegacyParentCompany(Number(parent.id),opportunityId,Number(opportunity.companyId)) !== 1) stale();
            parent={...parent,companyId:Number(opportunity.companyId)};
          }
        }
        if (Number(parent.opportunityId) !== opportunityId || (parent.companyId !== null && Number(parent.companyId) !== Number(opportunity.companyId)) || parent.scopeType !== "opportunity") contract();
        const previousVersionId = nullable(parent.currentVersionId);
        if (previousVersionId === null) {
          if (store.versionCount(Number(parent.id)) !== 0) contract();
        } else {
          const current = store.version(previousVersionId);
          validateGovernedCurrentVersion({ current, parent, opportunityId, companyId: Number(opportunity.companyId), store });
        }
        const evidence = store.evidence(Number(initiative.id), Number(map.id)).map(item => ({
          claimId: Number(item.claimId), claimType: String(item.claimType), statement: bounded(item.statement,1500),
          sourceEvidenceId: item.sourceEvidenceId === null ? null : Number(item.sourceEvidenceId), sourceType: bounded(item.sourceType,200),
          title: bounded(item.title,300), excerpt: bounded(item.excerpt,1000), observedAt: nullableText(item.observedAt),
          confidenceContext: bounded(item.evidenceConfidence || item.confidenceContext,500), contentHash: bounded(item.contentHash,256)
        }));
        const provenance = { source: "explicit_opportunity_inofit_adoption", promotionId: Number(promotion.id),
          promotionStrategyVersionId: Number(promotion.strategy_version_id), adoptedStrategyVersionId: Number(strategy.currentVersionId),
          mapVersionId: Number(map.id), initiativeId: Number(initiative.id), capabilityLibraryVersionId: Number(map.capabilityLibraryVersionId),
          playbookVersionId: Number(map.playbookVersionId), commandSource: actor.commandSource };
        const versionNumber = store.nextVersion(Number(parent.id));
        const versionId = store.insertVersion({ parentId: Number(parent.id), versionNumber, previousVersionId,
          offer: input.payload.offer, confidence: input.payload.confidence || "", mapVersionId: Number(map.id), initiativeId: Number(initiative.id),
          strategyVersionId: Number(strategy.currentVersionId), capabilityLibraryVersionId: Number(map.capabilityLibraryVersionId),
          playbookVersionId: Number(map.playbookVersionId), opportunityId, evidenceJson: stableJson(evidence), provenanceJson: stableJson(provenance), actorId: actor.id });
        hooks.afterVersionInsert?.();
        if (store.materialize({ offer: input.payload.offer, confidence: input.payload.confidence || "", versionId, now: new Date().toISOString(),
          parentId: Number(parent.id), opportunityId, companyId: parent.companyId === null ? null : Number(opportunity.companyId), previousVersionId,
          rowVersion: expected.exists ? expected.versionRowVersion : 0, status: "active" }) !== 1) stale();
        const outcome = { inofitOfferId: Number(parent.id), versionId, versionNumber, previousVersionId, opportunityId,
          companyId: Number(opportunity.companyId), promotionId: Number(promotion.id), initiativeId: Number(initiative.id), mapVersionId: Number(map.id),
          strategyVersionId: Number(strategy.currentVersionId), capabilityLibraryVersionId: Number(map.capabilityLibraryVersionId),
          playbookVersionId: Number(map.playbookVersionId), versionRowVersion: (expected.exists ? expected.versionRowVersion : 0) + 1 };
        store.insertAudit({ idempotencyKey: input.idempotencyKey, commandType: "opportunity_inofit_adopt", targetEntityType: "inofit_offer_version",
          targetEntityId: versionId, actor, expectedState: canonical, resultCode: "OPPORTUNITY_INOFIT_ADOPTED", summary: stableJson(outcome) });
        return { commandType: "opportunity_inofit_adopt", resultCode: "OPPORTUNITY_INOFIT_ADOPTED", target: { entityType: "inofit_offer_version", id: versionId }, outcome, replayed: false };
      });
    } catch (error) {
      if (error instanceof DigitalTransformationInoFitAdoptionError || (error instanceof Error && error.name === "ActorContractError")) throw error;
      fail("INOFIT_ADOPTION_FAILED", 500, "Opportunity InoFit adoption failed safely and no changes were committed.");
    }
  }
  return { adopt };
}

function receipt(row: AdoptionRow, replayed: boolean): Receipt { let outcome: Record<string, unknown>; try { const parsed=JSON.parse(String(row.summary||"{}")); if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))contract(); outcome=parsed; } catch(error) { if(error instanceof DigitalTransformationInoFitAdoptionError)throw error; contract(); } return { commandType:"opportunity_inofit_adopt",resultCode:"OPPORTUNITY_INOFIT_ADOPTED",target:{entityType:"inofit_offer_version",id:Number(row.targetEntityId)},outcome,replayed }; }
function canonicalActor(actor:BattleFieldActor){return{type:actor.type,id:actor.id,sourceSurface:actor.sourceSurface,commandSource:actor.commandSource};}
function nullable(value:unknown){return value===null||value===undefined?null:Number(value);}
function nullableText(value:unknown){const text=String(value??"").trim();return text||null;}
function bounded(value:unknown,max:number){return String(value??"").trim().slice(0,max);}
function validateParentPointerState(parent:AdoptionRow){
  const pointer=nullable(parent.currentVersionId),rowVersion=Number(parent.versionRowVersion);
  if(!Number.isInteger(rowVersion)||rowVersion<0||(pointer===null&&rowVersion!==0)||(pointer!==null&&rowVersion<1))contract();
}
function validateGovernedCurrentVersion(input:{current:AdoptionRow|null;parent:AdoptionRow;opportunityId:number;companyId:number;store:ReturnType<typeof createDigitalTransformationInoFitAdoptionStore>}){
  const {current,parent,opportunityId,companyId,store}=input;
  if(!current||Number(current.id)!==Number(parent.currentVersionId)||Number(current.inofit_offer_id)!==Number(parent.id)||
    Number(current.opportunity_id)!==opportunityId||current.map_version_id===null||current.initiative_id===null||
    current.strategy_version_id===null||current.capability_library_version_id===null||current.playbook_version_id===null||
    current.source_opportunity_inofit_version_id!==null||String(parent.offer||"")!==String(current.offer||"")||
    String(parent.confidence||"")!==String(current.confidence||""))contract();
  const map=store.map(Number(current.map_version_id)),initiative=store.initiative(Number(current.initiative_id));
  const strategy=store.strategyVersion(Number(current.strategy_version_id)),playbook=store.playbook(Number(current.playbook_version_id));
  if(!map||Number(map.companyId)!==companyId||!["reviewed","superseded"].includes(String(map.lifecycle))||
    !initiative||Number(initiative.mapVersionId)!==Number(map.id)||!strategy||Number(strategy.opportunityId)!==opportunityId||
    Number(map.capabilityLibraryVersionId)!==Number(current.capability_library_version_id)||
    Number(map.playbookVersionId)!==Number(current.playbook_version_id)||!playbook||
    Number(playbook.capabilityLibraryVersionId)!==Number(current.capability_library_version_id))contract();
}
function scope():never{return fail("PROMOTION_SCOPE_MISMATCH",422,"Promotion does not match the exact Opportunity, Company, Initiative, and Map scope.");}
function stale():never{return fail("STALE_TRANSFORMATION_STATE",409,"Transformation state changed before adoption completed.");}
function contract():never{return fail("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION",500,"Stored Digital Transformation data does not match the approved contract.");}
function missing(code:string,message:string):never{return fail(code,404,message);}
function fail(code:string,status:400|404|409|422|500,message:string):never{throw new DigitalTransformationInoFitAdoptionError(code,status,message);}
