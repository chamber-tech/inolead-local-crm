import { createHash } from "node:crypto";
import type Database from "better-sqlite3";
import { createDigitalTransformationLeadEntryInoFitAdoptionStore, type LeadEntryAdoptionRow } from "../db/repositories/digitalTransformationLeadEntryInoFitAdoption.store";
import { stableJson } from "../db/repositories/battlefieldsCommandSafety.store";
import type { LeadEntryInoFitAdoptionCommand } from "../schemas/digitalTransformationLeadEntryInoFitAdoption.schemas";
import { normalizeBattleFieldActor, type BattleFieldActor } from "./battlefieldActor";

type Store = ReturnType<typeof createDigitalTransformationLeadEntryInoFitAdoptionStore>;
type Receipt = { commandType: "lead_entry_inofit_adopt"; resultCode: "LEAD_ENTRY_INOFIT_ADOPTED";
  target: { entityType: "inofit_offer_version"; id: number }; outcome: Record<string, unknown>; replayed: boolean };

export class DigitalTransformationLeadEntryInoFitAdoptionError extends Error {
  constructor(public readonly code: string, public readonly status: 400 | 404 | 409 | 422 | 500, message: string) {
    super(message); this.name = "DigitalTransformationLeadEntryInoFitAdoptionError";
  }
}

export function createDigitalTransformationLeadEntryInoFitAdoptionCommands(database: Database.Database,
  hooks: { afterVersionInsert?: () => void } = {}) {
  const store = createDigitalTransformationLeadEntryInoFitAdoptionStore(database);

  function adopt(opportunityId: number, leadId: number, input: LeadEntryInoFitAdoptionCommand): Receipt {
    if (input.confirmation.confirmed !== true) fail("CONFIRMATION_REQUIRED", 422, "Explicit confirmation is required.");
    if (input.confirmation.level !== "one_click") fail("CONFIRMATION_LEVEL_MISMATCH", 422, "Lead Entry InoFit adoption requires one_click confirmation.");
    const actor = normalizeBattleFieldActor(input.actor);
    const canonical = stableJson({ commandType: "lead_entry_inofit_adopt", routeScope: { opportunityId, leadId },
      actor: canonicalActor(actor), confirmationLevel: "one_click", expectedState: input.expectedState,
      payload: input.payload, reason: input.reason });
    try {
      return store.transaction(() => {
        const audit = store.auditByKey(input.idempotencyKey);
        if (audit) {
          if (audit.commandType !== "lead_entry_inofit_adopt" || audit.expectedStateJson !== canonical) {
            fail("IDEMPOTENCY_CONFLICT", 409, "Idempotency key is already associated with a different command.");
          }
          return receipt(audit, true);
        }

        const opportunity = store.opportunity(opportunityId);
        if (!opportunity) missing("OPPORTUNITY_NOT_FOUND", "Opportunity was not found.");
        if (opportunity.companyId === null) contract();
        const companyId = Number(opportunity.companyId);
        const lead = store.lead(leadId);
        if (!lead) missing("LEAD_NOT_FOUND", "Lead was not found.");
        if (!store.leadLinked(opportunityId, leadId)) {
          fail("LEAD_OPPORTUNITY_LINK_REQUIRED", 422, "The exact Lead must be linked to the Opportunity before Lead Entry adoption.");
        }

        const strategy = store.strategy(opportunityId);
        if (!strategy || Number(strategy.authorityOpportunityId) !== opportunityId ||
            Number(strategy.versionOpportunityId) !== opportunityId || strategy.reviewState !== "reviewed" ||
            strategy.strategy !== "direct_customer") {
          fail("STRATEGY_REVIEW_REQUIRED", 422, "A current reviewed direct_customer Strategy is required for Lead Entry adoption.");
        }
        if (Number(strategy.currentVersionId) !== input.expectedState.strategyCurrentVersionId ||
            Number(strategy.rowVersion) !== input.expectedState.strategyRowVersion) stale();

        const source = store.currentOpportunityInoFit(opportunityId);
        if (!source || source.parentCurrentVersionId === null) {
          if (source && (Number(source.parentVersionRowVersion) !== 0 || store.inofitVersionCount(Number(source.parentId)) !== 0)) contract();
          fail("OPPORTUNITY_INOFIT_REQUIRED", 422, "A current governed Opportunity InoFit Version is required for Lead Entry adoption.");
        }
        validateOpportunityInoFit(source, opportunityId, companyId, store);
        const expectedSource = input.expectedState.opportunityInoFit;
        if (Number(source.parentId) !== expectedSource.inofitOfferId ||
            Number(source.parentCurrentVersionId) !== expectedSource.currentVersionId ||
            Number(source.parentVersionRowVersion) !== expectedSource.versionRowVersion ||
            source.parentStatus !== expectedSource.status) stale();
        if (Number(source.strategy_version_id) !== Number(strategy.currentVersionId)) stale();

        const map = store.map(Number(source.map_version_id));
        const initiative = store.initiative(Number(source.initiative_id));
        const playbook = store.playbook(Number(source.playbook_version_id));
        if (!map || Number(map.companyId) !== companyId || !initiative ||
            Number(initiative.mapVersionId) !== Number(map.id) || initiative.status !== "candidate" ||
            Number(map.capabilityLibraryVersionId) !== Number(source.capability_library_version_id) ||
            Number(map.playbookVersionId) !== Number(source.playbook_version_id) || !playbook ||
            Number(playbook.capabilityLibraryVersionId) !== Number(source.capability_library_version_id)) contract();
        if (!["reviewed", "superseded"].includes(String(map.lifecycle))) {
          fail("MAP_NOT_ELIGIBLE_FOR_ADOPTION", 422, "The source Transformation Map must be reviewed or superseded historical provenance.");
        }

        const proposals = store.proposalCandidates(opportunityId, Number(source.id));
        if (proposals.length === 0) fail("TRANSFORMATION_PROPOSAL_REQUIRED", 422,
          "A current governed Transformation Proposal is required before Lead Entry adoption.");
        if (proposals.length > 1) contract();
        const proposal = proposals[0];
        if (Number(proposal.artifactId) !== input.expectedState.proposal.artifactId ||
            Number(proposal.artifactVersionId) !== input.expectedState.proposal.artifactVersionId) stale();
        validateProposal(proposal, opportunityId, companyId, source, store);

        const p3 = p3Snapshot(lead);
        if (!p3.usable) fail("LEAD_P3_REQUIRED", 422, "Usable current Lead P3 context is required for Lead Entry adoption.");

        let parent = store.leadEntryParent(leadId, companyId);
        const expectedParent = input.expectedState.parent;
        if (parent) validatePointer(parent);
        if (Boolean(parent) !== expectedParent.exists) stale();
        let parentCreated = false;
        if (!parent) {
          const parentId = store.createLeadEntryParent(leadId, companyId);
          parent = store.leadEntryParent(leadId, companyId);
          if (!parent || Number(parent.id) !== parentId) contract();
          parentCreated = true;
        } else {
          if (parent.status !== "active") fail("LEAD_ENTRY_INOFIT_PARENT_NOT_ACTIVE", 422, "Lead Entry InoFit parent must be active.");
          if (!expectedParent.exists || Number(parent.id) !== expectedParent.inofitOfferId ||
              nullable(parent.currentVersionId) !== expectedParent.currentVersionId ||
              Number(parent.versionRowVersion) !== expectedParent.versionRowVersion || parent.status !== expectedParent.status) stale();
        }
        if (parent.scopeType !== "lead_entry" || Number(parent.leadId) !== leadId || Number(parent.companyId) !== companyId ||
            parent.opportunityId !== null) contract();
        const previousVersionId = nullable(parent.currentVersionId);
        if (previousVersionId === null) {
          if (store.inofitVersionCount(Number(parent.id)) !== 0) contract();
        } else {
          validateHistoricalLeadEntryVersion(parent, store.inofitVersion(previousVersionId), companyId, store);
        }

        const evidence = { leadId, jobTitle: bounded(lead.jobTitle, 300), location: bounded(lead.location, 300),
          platform: bounded(lead.platform, 80), p3Snapshot: p3.snapshot, p3Card: p3.card,
          p3Confidence: p3.confidence, p3EvidenceLimitations: p3.limitations, p3Fingerprint: p3.fingerprint };
        const provenance = { source: "explicit_lead_entry_inofit_adoption",
          sourceProposalArtifactId: Number(proposal.artifactId), sourceProposalArtifactVersionId: Number(proposal.artifactVersionId),
          sourceProposalThesisSnapshot: bounded(proposal.thesisSnapshot, 2000),
          sourceOpportunityInoFitVersionId: Number(source.id), strategyVersionId: Number(strategy.currentVersionId),
          mapVersionId: Number(map.id), initiativeId: Number(initiative.id),
          capabilityLibraryVersionId: Number(source.capability_library_version_id), playbookVersionId: Number(source.playbook_version_id),
          p3Fingerprint: p3.fingerprint, commandSource: actor.commandSource };
        const versionNumber = store.nextVersion(Number(parent.id));
        const versionId = store.insertVersion({ parentId: Number(parent.id), versionNumber, previousVersionId,
          offer: input.payload.offer, confidence: input.payload.confidence || "", mapVersionId: Number(map.id),
          initiativeId: Number(initiative.id), strategyVersionId: Number(strategy.currentVersionId),
          capabilityLibraryVersionId: Number(source.capability_library_version_id), playbookVersionId: Number(source.playbook_version_id),
          sourceOpportunityInoFitVersionId: Number(source.id), opportunityId, evidenceJson: stableJson(evidence),
          provenanceJson: stableJson(provenance), actorId: actor.id });
        hooks.afterVersionInsert?.();
        const expectedRowVersion = expectedParent.exists ? expectedParent.versionRowVersion : 0;
        if (store.materialize({ offer: input.payload.offer, confidence: input.payload.confidence || "", versionId,
          now: new Date().toISOString(), parentId: Number(parent.id), leadId, companyId, previousVersionId,
          rowVersion: expectedRowVersion }) !== 1) stale();

        const outcome = { inofitOfferId: Number(parent.id), versionId, versionNumber, previousVersionId, parentCreated,
          leadId, companyId, opportunityId, sourceOpportunityInoFitVersionId: Number(source.id),
          proposalArtifactId: Number(proposal.artifactId), proposalArtifactVersionId: Number(proposal.artifactVersionId),
          strategyVersionId: Number(strategy.currentVersionId), mapVersionId: Number(map.id), initiativeId: Number(initiative.id),
          capabilityLibraryVersionId: Number(source.capability_library_version_id), playbookVersionId: Number(source.playbook_version_id) };
        store.insertAudit({ idempotencyKey: input.idempotencyKey, commandType: "lead_entry_inofit_adopt",
          targetEntityType: "inofit_offer_version", targetEntityId: versionId, actor, expectedState: canonical,
          resultCode: "LEAD_ENTRY_INOFIT_ADOPTED", summary: stableJson(outcome) });
        return { commandType: "lead_entry_inofit_adopt", resultCode: "LEAD_ENTRY_INOFIT_ADOPTED",
          target: { entityType: "inofit_offer_version", id: versionId }, outcome, replayed: false };
      });
    } catch (error) {
      if (error instanceof DigitalTransformationLeadEntryInoFitAdoptionError ||
          (error instanceof Error && error.name === "ActorContractError")) throw error;
      fail("LEAD_ENTRY_INOFIT_ADOPTION_FAILED", 500, "Lead Entry InoFit adoption failed safely and no changes were committed.");
    }
  }
  return { adopt };
}

function validateOpportunityInoFit(row: LeadEntryAdoptionRow, opportunityId: number, companyId: number, store: Store) {
  if (row.parentScopeType !== "opportunity" || Number(row.parentOpportunityId) !== opportunityId ||
      Number(row.parentCompanyId) !== companyId || row.parentStatus !== "active" ||
      !Number.isInteger(Number(row.parentVersionRowVersion)) || Number(row.parentVersionRowVersion) < 1 ||
      Number(row.id) !== Number(row.parentCurrentVersionId) || Number(row.inofit_offer_id) !== Number(row.parentId) ||
      Number(row.opportunity_id) !== opportunityId || row.map_version_id === null || row.initiative_id === null ||
      row.strategy_version_id === null || row.capability_library_version_id === null || row.playbook_version_id === null ||
      row.source_opportunity_inofit_version_id !== null || row.parentOffer !== row.offer || row.parentConfidence !== row.confidence) contract();
  const strategy = store.strategyVersion(Number(row.strategy_version_id));
  if (!strategy || Number(strategy.opportunityId) !== opportunityId) contract();
}

function validateProposal(row: LeadEntryAdoptionRow, opportunityId: number, companyId: number,
  source: LeadEntryAdoptionRow, store: Store) {
  const allowedTypes = new Set(["executive_proposal", "short_business_proposal", "technical_scope_draft",
    "meeting_follow_up_proposal", "custom_crm_workflow_proposal", "google_docs_proposal"]);
  const allowedStatuses = new Set(["draft_ready", "reviewed", "export_ready", "exported", "sent"]);
  if (!allowedStatuses.has(String(row.artifactStatus))) {
    fail("TRANSFORMATION_PROPOSAL_NOT_ELIGIBLE", 422, "The current Transformation Proposal is not in a usable state.");
  }
  const thesis = typeof row.thesisSnapshot === "string" ? row.thesisSnapshot : "";
  if (!allowedTypes.has(String(row.artifactType)) || Number(row.currentVersionId) !== Number(row.artifactVersionId) ||
      Number(row.versionArtifactId) !== Number(row.artifactId) || Number(row.companyId) !== companyId ||
      row.parentContentJson !== row.versionContentJson || row.parentMarkdownContent !== row.versionMarkdownContent ||
      row.parentContentFormat !== row.versionContentFormat || Number(row.opportunityId) !== opportunityId ||
      Number(row.strategyVersionId) !== Number(source.strategy_version_id) || Number(row.mapVersionId) !== Number(source.map_version_id) ||
      Number(row.opportunityInoFitVersionId) !== Number(source.id) ||
      Number(row.capabilityLibraryVersionId) !== Number(source.capability_library_version_id) ||
      Number(row.playbookVersionId) !== Number(source.playbook_version_id) || thesis.trim().length === 0 || thesis.length > 2000 ||
      !store.proposalInitiativeIds(Number(row.artifactVersionId)).includes(Number(source.initiative_id))) contract();
}

function validatePointer(parent: LeadEntryAdoptionRow) {
  const pointer = nullable(parent.currentVersionId), rowVersion = Number(parent.versionRowVersion);
  if (!Number.isInteger(rowVersion) || rowVersion < 0 || (pointer === null && rowVersion !== 0) ||
      (pointer !== null && rowVersion < 1)) contract();
}

function validateHistoricalLeadEntryVersion(parent: LeadEntryAdoptionRow, current: LeadEntryAdoptionRow | null,
  companyId: number, store: Store) {
  if (!current || Number(current.id) !== Number(parent.currentVersionId) ||
      Number(current.inofit_offer_id) !== Number(parent.id) || parent.offer !== current.offer ||
      parent.confidence !== current.confidence || current.opportunity_id === null ||
      current.source_opportunity_inofit_version_id === null || current.map_version_id === null ||
      current.initiative_id === null || current.strategy_version_id === null ||
      current.capability_library_version_id === null || current.playbook_version_id === null) contract();
  const source = store.inofitVersion(Number(current.source_opportunity_inofit_version_id));
  const sourceParent = source ? store.inofitParent(Number(source.inofit_offer_id)) : null;
  const map = store.map(Number(current.map_version_id));
  const initiative = store.initiative(Number(current.initiative_id));
  const strategy = store.strategyVersion(Number(current.strategy_version_id));
  const playbook = store.playbook(Number(current.playbook_version_id));
  if (!source || !sourceParent || sourceParent.scopeType !== "opportunity" || Number(sourceParent.companyId) !== companyId ||
      Number(source.opportunity_id) !== Number(current.opportunity_id) ||
      Number(sourceParent.opportunityId) !== Number(current.opportunity_id) ||
      Number(source.map_version_id) !== Number(current.map_version_id) ||
      Number(source.initiative_id) !== Number(current.initiative_id) ||
      Number(source.strategy_version_id) !== Number(current.strategy_version_id) ||
      Number(source.capability_library_version_id) !== Number(current.capability_library_version_id) ||
      Number(source.playbook_version_id) !== Number(current.playbook_version_id) ||
      source.source_opportunity_inofit_version_id !== null || !strategy ||
      Number(strategy.opportunityId) !== Number(current.opportunity_id) || !map || Number(map.companyId) !== companyId ||
      !["reviewed", "superseded"].includes(String(map.lifecycle)) || !initiative ||
      Number(initiative.mapVersionId) !== Number(map.id) || initiative.status !== "candidate" ||
      Number(map.capabilityLibraryVersionId) !== Number(current.capability_library_version_id) ||
      Number(map.playbookVersionId) !== Number(current.playbook_version_id) || !playbook ||
      Number(playbook.capabilityLibraryVersionId) !== Number(current.capability_library_version_id)) contract();
}

function p3Snapshot(lead: LeadEntryAdoptionRow) {
  const snapshot = bounded(lead.p3Snapshot, 2000), card = bounded(lead.p3Card, 1500);
  const confidence = bounded(lead.p3Confidence, 500), limitations = bounded(lead.p3EvidenceLimitations, 1000);
  const fingerprint = createHash("sha256").update(stableJson({ leadId: Number(lead.id),
    jobTitle: bounded(lead.jobTitle, 300), location: bounded(lead.location, 300), platform: bounded(lead.platform, 80),
    snapshot, card, confidence, limitations })).digest("hex");
  return { snapshot, card, confidence, limitations, fingerprint, usable: Boolean(snapshot || card) };
}

function receipt(row: LeadEntryAdoptionRow, replayed: boolean): Receipt {
  let outcome: Record<string, unknown>;
  try { const parsed = JSON.parse(String(row.summary || "{}")); if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) contract(); outcome = parsed; }
  catch (error) { if (error instanceof DigitalTransformationLeadEntryInoFitAdoptionError) throw error; contract(); }
  return { commandType: "lead_entry_inofit_adopt", resultCode: "LEAD_ENTRY_INOFIT_ADOPTED",
    target: { entityType: "inofit_offer_version", id: Number(row.targetEntityId) }, outcome, replayed };
}
function canonicalActor(actor: BattleFieldActor) { return { type: actor.type, id: actor.id, sourceSurface: actor.sourceSurface, commandSource: actor.commandSource }; }
function bounded(value: unknown, max: number) { return String(value ?? "").trim().slice(0, max); }
function nullable(value: unknown) { return value === null || value === undefined ? null : Number(value); }
function stale(): never { return fail("STALE_TRANSFORMATION_STATE", 409, "Transformation state changed before Lead Entry adoption completed."); }
function contract(): never { return fail("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION", 500, "Stored Digital Transformation data does not match the approved contract."); }
function missing(code: string, message: string): never { return fail(code, 404, message); }
function fail(code: string, status: 400 | 404 | 409 | 422 | 500, message: string): never {
  throw new DigitalTransformationLeadEntryInoFitAdoptionError(code, status, message);
}
