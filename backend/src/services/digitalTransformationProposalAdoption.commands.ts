import type Database from "better-sqlite3";
import { createDigitalTransformationProposalAdoptionStore, type ProposalAdoptionRow } from "../db/repositories/digitalTransformationProposalAdoption.store";
import { stableJson } from "../db/repositories/battlefieldsCommandSafety.store";
import type { TransformationProposalAdoptionCommand } from "../schemas/digitalTransformationProposalAdoption.schemas";
import { normalizeBattleFieldActor, type BattleFieldActor } from "./battlefieldActor";

type Receipt = {
  commandType: "transformation_proposal_adopt";
  resultCode: "TRANSFORMATION_PROPOSAL_ADOPTED";
  target: { entityType: "artifact_version"; id: number };
  outcome: Record<string, unknown>;
  replayed: boolean;
};

export class DigitalTransformationProposalAdoptionError extends Error {
  constructor(public readonly code: string, public readonly status: 400 | 404 | 409 | 422 | 500, message: string) {
    super(message);
    this.name = "DigitalTransformationProposalAdoptionError";
  }
}

export function createDigitalTransformationProposalAdoptionCommands(database: Database.Database,
  hooks: { afterProvenanceInsert?: () => void } = {}) {
  const store = createDigitalTransformationProposalAdoptionStore(database);

  function adopt(opportunityId: number, input: TransformationProposalAdoptionCommand): Receipt {
    if (input.confirmation.confirmed !== true) fail("CONFIRMATION_REQUIRED", 422, "Explicit confirmation is required.");
    if (input.confirmation.level !== "one_click") fail("CONFIRMATION_LEVEL_MISMATCH", 422, "Transformation Proposal adoption requires one_click confirmation.");
    const actor = normalizeBattleFieldActor(input.actor);
    const canonical = stableJson({ commandType: "transformation_proposal_adopt", routeScope: { opportunityId },
      actor: canonicalActor(actor), confirmationLevel: "one_click", expectedState: input.expectedState,
      payload: input.payload, reason: input.reason });

    try {
      return store.transaction(() => {
        const audit = store.auditByKey(input.idempotencyKey);
        if (audit) {
          if (audit.commandType !== "transformation_proposal_adopt" || audit.expectedStateJson !== canonical) {
            fail("IDEMPOTENCY_CONFLICT", 409, "Idempotency key is already associated with a different command.");
          }
          return receipt(audit, true);
        }

        const opportunity = store.opportunity(opportunityId);
        if (!opportunity) fail("OPPORTUNITY_NOT_FOUND", 404, "Opportunity was not found.");
        if (opportunity.companyId === null) scope("Opportunity must belong to an exact Company.");
        const companyId = Number(opportunity.companyId);

        const strategy = store.strategy(opportunityId);
        if (!strategy || Number(strategy.authorityOpportunityId) !== opportunityId ||
            Number(strategy.versionOpportunityId) !== opportunityId || strategy.reviewState !== "reviewed" ||
            strategy.strategy !== "direct_customer") {
          fail("STRATEGY_REVIEW_REQUIRED", 422, "A current reviewed direct_customer Strategy is required for Proposal adoption.");
        }
        if (Number(strategy.currentVersionId) !== input.expectedState.strategyCurrentVersionId ||
            Number(strategy.rowVersion) !== input.expectedState.strategyRowVersion) stale();

        const inofit = store.currentInoFit(opportunityId);
        if (!inofit) {
          fail("OPPORTUNITY_INOFIT_REQUIRED", 422, "A current governed Opportunity InoFit Version is required for Proposal adoption.");
        }
        if (inofit.parentCurrentVersionId === null) {
          if (Number(inofit.parentVersionRowVersion) !== 0 || store.inofitVersionCount(Number(inofit.parentId)) !== 0) contract();
          fail("OPPORTUNITY_INOFIT_REQUIRED", 422, "A current governed Opportunity InoFit Version is required for Proposal adoption.");
        }
        validateCurrentInoFit(inofit, opportunityId, companyId, store);
        const expectedInoFit = input.expectedState.opportunityInoFit;
        if (Number(inofit.parentId) !== expectedInoFit.inofitOfferId ||
            Number(inofit.parentCurrentVersionId) !== expectedInoFit.currentVersionId ||
            Number(inofit.parentVersionRowVersion) !== expectedInoFit.versionRowVersion ||
            inofit.parentStatus !== expectedInoFit.status) stale();
        if (Number(inofit.strategy_version_id) !== Number(strategy.currentVersionId)) stale();

        const map = store.map(Number(inofit.map_version_id));
        const selectedInitiative = store.initiative(Number(inofit.initiative_id));
        const playbook = store.playbook(Number(inofit.playbook_version_id));
        if (!map || Number(map.companyId) !== companyId || !selectedInitiative || Number(selectedInitiative.mapVersionId) !== Number(map.id) ||
            selectedInitiative.status !== "candidate" ||
            Number(map.capabilityLibraryVersionId) !== Number(inofit.capability_library_version_id) ||
            Number(map.playbookVersionId) !== Number(inofit.playbook_version_id) || !playbook ||
            Number(playbook.capabilityLibraryVersionId) !== Number(inofit.capability_library_version_id)) contract();
        if (!["reviewed", "superseded"].includes(String(map.lifecycle))) {
          fail("MAP_NOT_ELIGIBLE_FOR_ADOPTION", 422, "The source Transformation Map must be reviewed or superseded historical provenance.");
        }

        const includedInitiativeIds = [...input.payload.includedInitiativeIds].sort((left, right) => left - right);
        validateIncludedInitiatives(includedInitiativeIds, Number(selectedInitiative.id), Number(map.id), opportunityId, companyId, store);

        const currentCandidates = store.currentProposalCandidates(opportunityId, Number(inofit.id));
        if (currentCandidates.length > 1) contract();

        const target = input.payload.target;
        let artifact: ProposalAdoptionRow;
        let artifactCreated = false;
        if (target.mode === "create_artifact") {
          if (currentCandidates.length === 1) alreadyExists();
          if (input.expectedState.artifact.mode !== "create_artifact") stale();
          const battlefield = target.battlefieldId === undefined ? null : requireBattlefield(target.battlefieldId, opportunityId, companyId, store);
          const artifactId = store.createArtifact({ battlefieldId: battlefield?.id || null, leadId: battlefield?.leadId || null,
            companyId, artifactType: input.payload.proposal.artifactType, title: input.payload.proposal.title,
            language: input.payload.proposal.language || "English", tone: input.payload.proposal.tone || "executive",
            templateStyle: input.payload.proposal.templateStyle || "minimal" });
          const createdArtifact = store.artifact(artifactId);
          if (!createdArtifact) contract();
          artifact = createdArtifact;
          artifactCreated = true;
        } else {
          if (input.expectedState.artifact.mode !== "existing_artifact") stale();
          const existingArtifact = store.artifact(target.artifactId);
          if (!existingArtifact) fail("TRANSFORMATION_PROPOSAL_NOT_FOUND", 404, "Proposal Artifact was not found.");
          artifact = existingArtifact;
          if (currentCandidates.length === 1 && Number(currentCandidates[0].artifactId) !== Number(artifact.id)) alreadyExists();
          validateExistingArtifact(artifact, opportunityId, companyId, input, store);
        }

        const previousVersionId = nullable(artifact.currentVersionId);
        validateArtifactCurrentVersion(artifact, previousVersionId, opportunityId, companyId, store);
        const versionNumber = store.nextArtifactVersion(Number(artifact.id));
        const title = input.payload.proposal.title;
        const content = { schemaVersion: 1, kind: "transformation_proposal", title,
          markdownContent: input.payload.proposal.markdownContent };
        const contentJson = stableJson(content);
        const artifactVersionId = store.insertVersion({ artifactId: Number(artifact.id), versionNumber, contentJson,
          markdownContent: input.payload.proposal.markdownContent, previousVersionId, reason: input.reason, actorId: actor.id });
        const provenance = { source: "explicit_transformation_proposal_adoption", opportunityInoFitVersionId: Number(inofit.id),
          mapVersionId: Number(map.id), strategyVersionId: Number(strategy.currentVersionId),
          selectedInitiativeId: Number(selectedInitiative.id), commandSource: actor.commandSource };
        store.insertProvenance({ artifactVersionId, artifactId: Number(artifact.id), opportunityId,
          strategyVersionId: Number(strategy.currentVersionId), mapVersionId: Number(map.id),
          opportunityInoFitVersionId: Number(inofit.id), capabilityLibraryVersionId: Number(inofit.capability_library_version_id),
          playbookVersionId: Number(inofit.playbook_version_id), thesisSnapshot: input.payload.thesisSnapshot,
          provenanceJson: stableJson(provenance) });
        store.insertInitiatives(artifactVersionId, includedInitiativeIds);
        hooks.afterProvenanceInsert?.();

        const expectedStatus = artifactCreated ? "requested" : input.expectedState.artifact.mode === "existing_artifact"
          ? input.expectedState.artifact.status : String(artifact.status);
        if (store.materialize({ artifactId: Number(artifact.id), artifactVersionId, previousVersionId,
          expectedStatus, title, language: input.payload.proposal.language || artifact.language || "English",
          tone: input.payload.proposal.tone || artifact.tone || "executive",
          templateStyle: input.payload.proposal.templateStyle || artifact.templateStyle || "minimal",
          contentJson, markdownContent: input.payload.proposal.markdownContent, now: new Date().toISOString() }) !== 1) stale();

        const outcome = { artifactId: Number(artifact.id), artifactVersionId, versionNumber, previousVersionId,
          artifactCreated, opportunityId, companyId, opportunityInoFitVersionId: Number(inofit.id),
          strategyVersionId: Number(strategy.currentVersionId), mapVersionId: Number(map.id),
          selectedInitiativeId: Number(selectedInitiative.id), includedInitiativeIds,
          capabilityLibraryVersionId: Number(inofit.capability_library_version_id), playbookVersionId: Number(inofit.playbook_version_id) };
        store.insertAudit({ idempotencyKey: input.idempotencyKey, commandType: "transformation_proposal_adopt",
          targetEntityType: "artifact_version", targetEntityId: artifactVersionId, actor, expectedState: canonical,
          resultCode: "TRANSFORMATION_PROPOSAL_ADOPTED", summary: stableJson(outcome) });
        return { commandType: "transformation_proposal_adopt", resultCode: "TRANSFORMATION_PROPOSAL_ADOPTED",
          target: { entityType: "artifact_version", id: artifactVersionId }, outcome, replayed: false };
      });
    } catch (error) {
      if (error instanceof DigitalTransformationProposalAdoptionError || (error instanceof Error && error.name === "ActorContractError")) throw error;
      fail("TRANSFORMATION_PROPOSAL_ADOPTION_FAILED", 500, "Transformation Proposal adoption failed safely and no changes were committed.");
    }
  }

  return { adopt };
}

function validateCurrentInoFit(row: ProposalAdoptionRow, opportunityId: number, companyId: number,
  store: ReturnType<typeof createDigitalTransformationProposalAdoptionStore>) {
  if (row.parentScopeType !== "opportunity" || Number(row.parentOpportunityId) !== opportunityId ||
      Number(row.parentCompanyId) !== companyId || row.parentStatus !== "active" ||
      !Number.isInteger(Number(row.parentVersionRowVersion)) || Number(row.parentVersionRowVersion) < 1 ||
      Number(row.id) !== Number(row.parentCurrentVersionId) || Number(row.inofit_offer_id) !== Number(row.parentId) ||
      Number(row.opportunity_id) !== opportunityId || row.map_version_id === null || row.initiative_id === null ||
      row.strategy_version_id === null || row.capability_library_version_id === null || row.playbook_version_id === null ||
      row.source_opportunity_inofit_version_id !== null || String(row.parentOffer || "") !== String(row.offer || "") ||
      String(row.parentConfidence || "") !== String(row.confidence || "")) contract();
  const strategy = store.strategyVersion(Number(row.strategy_version_id));
  if (!strategy || Number(strategy.opportunityId) !== opportunityId) contract();
}

function validateIncludedInitiatives(ids: number[], selectedId: number, mapVersionId: number, opportunityId: number,
  companyId: number, store: ReturnType<typeof createDigitalTransformationProposalAdoptionStore>) {
  if (!ids.includes(selectedId)) fail("PROPOSAL_SCOPE_MISMATCH", 422, "The selected Opportunity InoFit Initiative must be included.");
  const rows = store.initiatives(ids);
  if (rows.length !== ids.length) fail("PROPOSAL_SCOPE_MISMATCH", 422, "Every included Initiative must exist on the exact source Map.");
  for (const row of rows) {
    if (Number(row.mapVersionId) !== mapVersionId || row.status !== "candidate") {
      fail("PROPOSAL_SCOPE_MISMATCH", 422, "Every included Initiative must be a candidate on the exact source Map.");
    }
    if (Number(row.id) !== selectedId) {
      const promotion = store.promotion(Number(row.id), opportunityId);
      if (!promotion || Number(promotion.mapVersionId) !== mapVersionId || Number(promotion.companyId) !== companyId) {
        fail("PROPOSAL_SCOPE_MISMATCH", 422, "Additional Initiatives require immutable promotion to the same exact Opportunity.");
      }
    }
  }
}

function validateExistingArtifact(artifact: ProposalAdoptionRow, opportunityId: number, companyId: number,
  input: TransformationProposalAdoptionCommand, store: ReturnType<typeof createDigitalTransformationProposalAdoptionStore>) {
  const allowed = new Set(["executive_proposal", "short_business_proposal", "technical_scope_draft",
    "meeting_follow_up_proposal", "custom_crm_workflow_proposal", "google_docs_proposal"]);
  if (!allowed.has(String(artifact.artifactType))) {
    fail("INVALID_PROPOSAL_ARTIFACT_TYPE", 422, "The selected Artifact is not an approved Proposal type.");
  }
  if (Number(artifact.companyId) !== companyId) scope("Proposal Artifact does not match the exact Opportunity Company.");
  if (artifact.battlefieldId !== null) requireBattlefield(Number(artifact.battlefieldId), opportunityId, companyId, store);
  if (input.expectedState.artifact.mode !== "existing_artifact" || Number(artifact.id) !== input.expectedState.artifact.artifactId ||
      nullable(artifact.currentVersionId) !== input.expectedState.artifact.currentVersionId ||
      String(artifact.status) !== input.expectedState.artifact.status) stale();
}

function validateArtifactCurrentVersion(artifact: ProposalAdoptionRow, currentVersionId: number | null,
  opportunityId: number, companyId: number, store: ReturnType<typeof createDigitalTransformationProposalAdoptionStore>) {
  if (currentVersionId === null) {
    if (store.artifactVersionCount(Number(artifact.id)) !== 0) contract();
    return;
  }
  const version = store.artifactVersion(currentVersionId);
  if (!version || Number(version.artifactId) !== Number(artifact.id)) contract();
  const provenance = store.provenance(currentVersionId);
  if (!provenance) return;
  if (artifact.contentJson !== version.contentJson || artifact.markdownContent !== version.markdownContent ||
      artifact.contentFormat !== version.contentFormat) contract();
  const strategy = store.strategyVersion(Number(provenance.strategyVersionId));
  const map = store.map(Number(provenance.mapVersionId));
  const playbook = store.playbook(Number(provenance.playbookVersionId));
  const initiativeIds = store.provenanceInitiativeIds(currentVersionId);
  const initiatives = store.initiatives(initiativeIds);
  const inofit = store.inofitVersion(Number(provenance.opportunityInoFitVersionId));
  const inofitParent = inofit ? store.inofitParent(Number(inofit.inofit_offer_id)) : null;
  if (Number(provenance.artifactVersionId) !== currentVersionId || Number(provenance.artifactId) !== Number(artifact.id) ||
      Number(provenance.opportunityId) !== opportunityId || !strategy || Number(strategy.opportunityId) !== opportunityId ||
      !map || Number(map.companyId) !== companyId || !["reviewed", "superseded"].includes(String(map.lifecycle)) ||
      !playbook || Number(playbook.capabilityLibraryVersionId) !== Number(provenance.capabilityLibraryVersionId) ||
      Number(map.capabilityLibraryVersionId) !== Number(provenance.capabilityLibraryVersionId) ||
      Number(map.playbookVersionId) !== Number(provenance.playbookVersionId) || !inofit ||
      !inofitParent || inofitParent.scopeType !== "opportunity" || Number(inofitParent.companyId) !== companyId ||
      Number(inofitParent.opportunityId) !== opportunityId ||
      Number(inofit.opportunity_id) !== opportunityId || Number(inofit.map_version_id) !== Number(map.id) ||
      Number(inofit.strategy_version_id) !== Number(provenance.strategyVersionId) ||
      Number(inofit.capability_library_version_id) !== Number(provenance.capabilityLibraryVersionId) ||
      Number(inofit.playbook_version_id) !== Number(provenance.playbookVersionId) || inofit.initiative_id === null ||
      inofit.source_opportunity_inofit_version_id !== null || typeof provenance.thesisSnapshot !== "string" ||
      provenance.thesisSnapshot.trim().length === 0 || provenance.thesisSnapshot.length > 2000 || initiativeIds.length === 0 ||
      initiatives.length !== initiativeIds.length || initiatives.some(row => Number(row.mapVersionId) !== Number(map.id)) ||
      !initiativeIds.includes(Number(inofit.initiative_id))) contract();
}

function requireBattlefield(id: number, opportunityId: number, companyId: number,
  store: ReturnType<typeof createDigitalTransformationProposalAdoptionStore>) {
  const battlefield = store.battlefield(id);
  if (!battlefield || !battlefield.identityValid || Number(battlefield.opportunityId) !== opportunityId ||
      Number(battlefield.companyId) !== companyId) scope("BattleField does not match the exact valid Opportunity identity.");
  return battlefield;
}

function receipt(row: ProposalAdoptionRow, replayed: boolean): Receipt {
  let outcome: Record<string, unknown>;
  try {
    const parsed = JSON.parse(String(row.summary || "{}"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) contract();
    outcome = parsed;
  } catch (error) {
    if (error instanceof DigitalTransformationProposalAdoptionError) throw error;
    contract();
  }
  return { commandType: "transformation_proposal_adopt", resultCode: "TRANSFORMATION_PROPOSAL_ADOPTED",
    target: { entityType: "artifact_version", id: Number(row.targetEntityId) }, outcome, replayed };
}

function canonicalActor(actor: BattleFieldActor) {
  return { type: actor.type, id: actor.id, sourceSurface: actor.sourceSurface, commandSource: actor.commandSource };
}
function nullable(value: unknown) { return value === null || value === undefined ? null : Number(value); }
function alreadyExists(): never { return fail("TRANSFORMATION_PROPOSAL_ALREADY_EXISTS", 409, "A current governed Transformation Proposal already exists for this Opportunity InoFit Version."); }
function scope(message: string): never { return fail("PROPOSAL_SCOPE_MISMATCH", 422, message); }
function stale(): never { return fail("STALE_TRANSFORMATION_STATE", 409, "Transformation state changed before Proposal adoption completed."); }
function contract(): never { return fail("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION", 500, "Stored Digital Transformation data does not match the approved contract."); }
function fail(code: string, status: 400 | 404 | 409 | 422 | 500, message: string): never {
  throw new DigitalTransformationProposalAdoptionError(code, status, message);
}
