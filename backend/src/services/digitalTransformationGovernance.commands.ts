import { createHash } from "node:crypto";
import type Database from "better-sqlite3";
import { createDigitalTransformationGovernanceStore, type GovernanceRow } from "../db/repositories/digitalTransformationGovernance.store";
import { stableJson } from "../db/repositories/battlefieldsCommandSafety.store";
import { createDigitalTransformationRuntimeService, DigitalTransformationRuntimeError } from "./digitalTransformationRuntime.service";
import { normalizeBattleFieldActor, type BattleFieldActor } from "./battlefieldActor";
import type { ClassificationReviewCommand, DeprecateCommand, MapArchiveCommand, MapReviewCommand, PublishCommand, StrategyReviewCommand } from "../schemas/digitalTransformationGovernance.schemas";

type ConfirmationLevel = "one_click" | "strong";
type Receipt = { commandType: string; resultCode: string; target: { entityType: string; id: number }; outcome: Record<string, unknown>; replayed: boolean };

export class DigitalTransformationGovernanceError extends Error {
  constructor(public readonly code: string, public readonly status: 400 | 404 | 409 | 422 | 500, message: string) {
    super(message);
    this.name = "DigitalTransformationGovernanceError";
  }
}

export function createDigitalTransformationGovernanceCommands(database: Database.Database) {
  const store = createDigitalTransformationGovernanceStore(database);
  const reads = createDigitalTransformationRuntimeService(database);

  function prepare(commandType: string, routeScope: Record<string, number>, input: CommandInput, level: ConfirmationLevel) {
    if (input.confirmation.confirmed !== true) fail("CONFIRMATION_REQUIRED", 422, "Explicit confirmation is required.");
    if (input.confirmation.level !== level) fail("CONFIRMATION_LEVEL_MISMATCH", 422, `This command requires ${level} confirmation.`);
    const actor = normalizeBattleFieldActor(input.actor);
    const canonical = stableJson({ commandType, routeScope, actor: canonicalActor(actor), confirmationLevel: level,
      expectedState: input.expectedState, payload: input.payload, reason: input.reason });
    return { actor, canonical, commandType };
  }

  function replayInsideTransaction(key: string, commandType: string, canonical: string) {
    const existing = store.auditByKey(key);
    if (!existing) return null;
    if (existing.commandType !== commandType || existing.expectedStateJson !== canonical) fail("IDEMPOTENCY_CONFLICT", 409, "Idempotency key is already associated with a different command.");
    return receiptFromAudit(existing, true);
  }

  function strategyReview(opportunityId: number, input: StrategyReviewCommand): Receipt {
    const ctx = prepare("strategy_review", { opportunityId }, input, "one_click");
    return store.transaction(() => {
      const replay = replayInsideTransaction(input.idempotencyKey, ctx.commandType, ctx.canonical); if (replay) return replay;
      if (!store.opportunity(opportunityId)) missing("OPPORTUNITY_NOT_FOUND", "Opportunity was not found.");
      const authority = store.strategyAuthority(opportunityId);
      if (!authority) {
        if (input.expectedState.currentVersionId !== null || input.expectedState.rowVersion !== 0) stale();
      } else if (Number(authority.currentVersionId) !== input.expectedState.currentVersionId || Number(authority.rowVersion) !== input.expectedState.rowVersion) stale();
      const versionId = store.insertStrategyVersion({ opportunityId, versionNumber: store.nextStrategyVersion(opportunityId), strategy: input.payload.strategy,
        reason: input.reason, actorJson: JSON.stringify(ctx.actor), actorId: ctx.actor.id, now: now() });
      const changed = authority
        ? store.switchStrategyAuthority(opportunityId, Number(authority.currentVersionId), Number(authority.rowVersion), versionId, ctx.actor.id, now())
        : store.insertStrategyAuthority(opportunityId, versionId, ctx.actor.id, now());
      if (changed !== 1) stale();
      return audit(input.idempotencyKey, "strategy_review", "strategy_version", versionId, ctx.actor, ctx.canonical, "STRATEGY_REVIEWED",
        { opportunityId, strategy: input.payload.strategy, currentVersionId: versionId, rowVersion: input.expectedState.rowVersion + 1 });
    });
  }

  function classificationReview(companyId: number, input: ClassificationReviewCommand): Receipt {
    const ctx = prepare("classification_review", { companyId }, input, "one_click");
    return store.transaction(() => {
      const replay = replayInsideTransaction(input.idempotencyKey, ctx.commandType, ctx.canonical); if (replay) return replay;
      if (!store.company(companyId)) missing("COMPANY_NOT_FOUND", "Company was not found.");
      if (input.payload.industryId !== null && !store.industry(input.payload.industryId)) missing("INDUSTRY_NOT_FOUND", "Industry was not found.");
      const authority = store.classificationAuthority(companyId);
      if (!authority) {
        if (input.expectedState.currentReviewedVersionId !== null || input.expectedState.rowVersion !== 0) stale();
      } else if (Number(authority.currentVersionId) !== input.expectedState.currentReviewedVersionId || Number(authority.rowVersion) !== input.expectedState.rowVersion) stale();
      const versionId = store.insertClassificationVersion({ companyId, versionNumber: store.nextClassificationVersion(companyId), industryId: input.payload.industryId,
        confidenceContext: input.payload.confidenceContext || "", actorJson: JSON.stringify(ctx.actor), actorId: ctx.actor.id, now: now() });
      const changed = authority
        ? store.switchClassificationAuthority(companyId, Number(authority.currentVersionId), Number(authority.rowVersion), versionId, ctx.actor.id, now())
        : store.insertClassificationAuthority(companyId, versionId, ctx.actor.id, now());
      if (changed !== 1) stale();
      return audit(input.idempotencyKey, "classification_review", "classification_version", versionId, ctx.actor, ctx.canonical, "CLASSIFICATION_REVIEWED",
        { companyId, industryId: input.payload.industryId, currentReviewedVersionId: versionId, rowVersion: input.expectedState.rowVersion + 1 });
    });
  }

  function capabilityPublish(versionId: number, input: PublishCommand): Receipt {
    const ctx = prepare("capability_publish", { versionId }, input, "strong");
    return store.transaction(() => {
      const replay = replayInsideTransaction(input.idempotencyKey, ctx.commandType, ctx.canonical); if (replay) return replay;
      const current = store.capabilityVersion(versionId), active = store.activeCapability();
      if (!current) missing("CAPABILITY_VERSION_NOT_FOUND", "Capability Library Version was not found.");
      requireDraftExpected(current, input.expectedState);
      requireExactActive(active, input.expectedState.activeVersionId, input.payload.replaceActiveVersionId, versionId);
      validateCapabilityContent(versionId);
      if (active && store.deprecateCapability(Number(active.id), Number(active.row_version)) !== 1) stale();
      if (store.publishCapability(versionId, input.expectedState.rowVersion, ctx.actor.id, now()) !== 1) stale();
      return audit(input.idempotencyKey, "capability_publish", "capability_library_version", versionId, ctx.actor, ctx.canonical, "CAPABILITY_PUBLISHED",
        { versionId, lifecycle: "active", rowVersion: input.expectedState.rowVersion + 1, replacedActiveVersionId: input.payload.replaceActiveVersionId });
    });
  }

  function capabilityDeprecate(versionId: number, input: DeprecateCommand): Receipt {
    const ctx = prepare("capability_deprecate", { versionId }, input, "strong");
    return store.transaction(() => {
      const replay = replayInsideTransaction(input.idempotencyKey, ctx.commandType, ctx.canonical); if (replay) return replay;
      const target = store.capabilityVersion(versionId), active = store.activeCapability();
      if (!target) missing("CAPABILITY_VERSION_NOT_FOUND", "Capability Library Version was not found.");
      if (!target || target.lifecycle !== input.expectedState.lifecycle || Number(target.row_version) !== input.expectedState.rowVersion ||
          !active || Number(active.id) !== versionId || input.expectedState.activeVersionId !== versionId) stale();
      if (store.deprecateCapability(versionId, input.expectedState.rowVersion) !== 1) stale();
      return audit(input.idempotencyKey, "capability_deprecate", "capability_library_version", versionId, ctx.actor, ctx.canonical, "CAPABILITY_DEPRECATED",
        { versionId, lifecycle: "deprecated", rowVersion: input.expectedState.rowVersion + 1 });
    });
  }

  function playbookPublish(versionId: number, input: PublishCommand): Receipt {
    const ctx = prepare("playbook_publish", { versionId }, input, "strong");
    return store.transaction(() => {
      const replay = replayInsideTransaction(input.idempotencyKey, ctx.commandType, ctx.canonical); if (replay) return replay;
      const target = store.playbook(versionId); if (!target) missing("PLAYBOOK_NOT_FOUND", "Playbook Version was not found.");
      const active = store.activePlaybook(Number(target.industry_id));
      requireDraftExpected(target, input.expectedState);
      requireExactActive(active, input.expectedState.activeVersionId, input.payload.replaceActiveVersionId, versionId);
      const library = store.capabilityVersion(Number(target.capability_library_version_id));
      if (!library || library.lifecycle !== "active") fail("CAPABILITY_VERSION_NOT_ACTIVE", 422, "The exact Capability Library must be active before Playbook publication.");
      validatePlaybookContent(versionId, target);
      if (active && store.deprecatePlaybook(Number(active.id), Number(active.row_version)) !== 1) stale();
      if (store.publishPlaybook(versionId, input.expectedState.rowVersion, ctx.actor.id, now()) !== 1) stale();
      return audit(input.idempotencyKey, "playbook_publish", "industry_playbook_version", versionId, ctx.actor, ctx.canonical, "PLAYBOOK_PUBLISHED",
        { versionId, industryId: Number(target.industry_id), lifecycle: "active", rowVersion: input.expectedState.rowVersion + 1, replacedActiveVersionId: input.payload.replaceActiveVersionId });
    });
  }

  function playbookDeprecate(versionId: number, input: DeprecateCommand): Receipt {
    const ctx = prepare("playbook_deprecate", { versionId }, input, "strong");
    return store.transaction(() => {
      const replay = replayInsideTransaction(input.idempotencyKey, ctx.commandType, ctx.canonical); if (replay) return replay;
      const target = store.playbook(versionId), active = target ? store.activePlaybook(Number(target.industry_id)) : null;
      if (!target) missing("PLAYBOOK_NOT_FOUND", "Playbook Version was not found.");
      if (!target || target.lifecycle !== input.expectedState.lifecycle || Number(target.row_version) !== input.expectedState.rowVersion ||
          !active || Number(active.id) !== versionId || input.expectedState.activeVersionId !== versionId) stale();
      if (store.deprecatePlaybook(versionId, input.expectedState.rowVersion) !== 1) stale();
      return audit(input.idempotencyKey, "playbook_deprecate", "industry_playbook_version", versionId, ctx.actor, ctx.canonical, "PLAYBOOK_DEPRECATED",
        { versionId, industryId: Number(target.industry_id), lifecycle: "deprecated", rowVersion: input.expectedState.rowVersion + 1 });
    });
  }

  function mapReview(companyId: number, versionId: number, input: MapReviewCommand): Receipt {
    const ctx = prepare("map_review", { companyId, versionId }, input, "one_click");
    const result = store.transaction((): Receipt | { blocked: true } => {
      const replay = replayInsideTransaction(input.idempotencyKey, ctx.commandType, ctx.canonical);
      if (replay) return replay.resultCode === "MAP_REVIEW_BLOCKED" ? { blocked: true } : replay;
      if (!store.company(companyId)) missing("COMPANY_NOT_FOUND", "Company was not found.");
      if (!store.mapVersion(companyId, versionId)) missing("TRANSFORMATION_MAP_NOT_FOUND", "Transformation Map Version was not found for this Company.");
      const aggregate = store.mapAggregate(companyId), target = store.mapVersion(companyId, versionId);
      requireMapExpected(aggregate, target, input);
      const quality = assessMap(companyId, versionId, target!);
      const qualityId = store.insertQuality({ entityId: versionId, relatedContentId: Number(target!.map_id), ...quality,
        confidence: quality.status === "blocked" ? "deterministic blockers present" : "deterministic structural validation",
        metadata: { ruleVersion: "dt-map-review-v1", mapVersionId: versionId, mapId: Number(target!.map_id), companyId } });
      if (quality.status === "blocked") {
        audit(input.idempotencyKey, "map_review", "transformation_map_version", versionId, ctx.actor, ctx.canonical, "MAP_REVIEW_BLOCKED",
          { companyId, versionId, lifecycle: "draft", qualityStatus: "blocked", qualityCheckId: qualityId, aggregateRowVersion: input.expectedState.aggregateRowVersion });
        return { blocked: true };
      }
      const previous = input.expectedState.currentReviewedVersionId;
      if (previous !== null && store.supersedeMap(previous) !== 1) stale();
      if (store.reviewMap(versionId, input.expectedState.draftRowVersion, ctx.actor.id, now()) !== 1) stale();
      if (store.switchMapPointer(Number(target!.map_id), companyId, previous, input.expectedState.aggregateRowVersion, versionId, ctx.actor.id, now()) !== 1) stale();
      return audit(input.idempotencyKey, "map_review", "transformation_map_version", versionId, ctx.actor, ctx.canonical, "MAP_REVIEWED",
        { companyId, versionId, lifecycle: "reviewed", rowVersion: input.expectedState.draftRowVersion + 1,
          aggregateRowVersion: input.expectedState.aggregateRowVersion + 1, previousReviewedVersionId: previous, qualityStatus: quality.status, qualityCheckId: qualityId });
    });
    if ("blocked" in result) fail("MAP_QUALITY_BLOCKED", 422, "Transformation Map review is blocked by deterministic Content Quality checks.");
    return result;
  }

  function mapArchive(companyId: number, versionId: number, input: MapArchiveCommand): Receipt {
    const ctx = prepare("map_archive", { companyId, versionId }, input, "one_click");
    return store.transaction(() => {
      const replay = replayInsideTransaction(input.idempotencyKey, ctx.commandType, ctx.canonical); if (replay) return replay;
      if (!store.company(companyId)) missing("COMPANY_NOT_FOUND", "Company was not found.");
      if (!store.mapVersion(companyId, versionId)) missing("TRANSFORMATION_MAP_NOT_FOUND", "Transformation Map Version was not found for this Company.");
      const aggregate = store.mapAggregate(companyId), target = store.mapVersion(companyId, versionId);
      if (!aggregate || !target || Number(aggregate.rowVersion) !== input.expectedState.aggregateRowVersion ||
          nullableId(aggregate.currentVersionId) !== input.expectedState.currentReviewedVersionId || Number(target.row_version) !== input.expectedState.targetRowVersion ||
          target.lifecycle !== input.expectedState.targetLifecycle || Number(target.map_id) !== Number(aggregate.id) || Number(target.company_id) !== companyId) stale();
      if (nullableId(aggregate.currentVersionId) === versionId) stale();
      if (store.archiveMap(versionId, input.expectedState.targetLifecycle, input.expectedState.targetRowVersion) !== 1) stale();
      return audit(input.idempotencyKey, "map_archive", "transformation_map_version", versionId, ctx.actor, ctx.canonical, "MAP_ARCHIVED",
        { companyId, versionId, lifecycle: "archived", rowVersion: input.expectedState.targetRowVersion + 1,
          currentReviewedVersionId: input.expectedState.currentReviewedVersionId, aggregateRowVersion: input.expectedState.aggregateRowVersion });
    });
  }

  function validateCapabilityContent(versionId: number) {
    try { reads.capabilityLibraryVersion(versionId); } catch (error) { convertContract(error); }
    const definitions = store.capabilityDefinitions(versionId);
    const keys = definitions.map(row => String(row.capability_key)).sort();
    if (stableJson(keys) !== stableJson(APPROVED_CAPABILITY_KEYS)) contract();
  }

  function validatePlaybookContent(versionId: number, row: GovernanceRow) {
    if (!store.industry(Number(row.industry_id))) contract();
    try { reads.playbook(versionId); } catch (error) { convertContract(error); }
    const links = store.playbookCapabilityLinks(versionId);
    if (links.some(link => Number(link.libraryId) !== Number(row.capability_library_version_id) || Number(link.definitionLibraryId) !== Number(row.capability_library_version_id))) contract();
  }

  function assessMap(companyId: number, versionId: number, target: GovernanceRow) {
    const issues: string[] = [], warnings: string[] = [], blockedReasons: string[] = [];
    const classification = store.classificationVersion(Number(target.industry_classification_version_id));
    if (!classification || Number(classification.company_id) !== companyId || classification.review_state !== "reviewed") contract();
    else if (classification.industry_id === null) fail("INDUSTRY_REVIEW_REQUIRED", 422, "A reviewed known Industry is required for a Playbook-backed Map.");
    const playbook = store.playbook(Number(target.playbook_version_id));
    if (!playbook || Number(playbook.industry_id) !== Number(classification?.industry_id) || Number(playbook.capability_library_version_id) !== Number(target.capability_library_version_id)) contract();
    else if (playbook.lifecycle !== "active") fail("PLAYBOOK_NOT_ACTIVE", 422, "The exact Playbook must be active before Map review.");
    const library = store.capabilityVersion(Number(target.capability_library_version_id));
    if (!library || library.lifecycle !== "active") contract();
    let typed: unknown;
    try { typed = reads.transformationMap(companyId, versionId); } catch (error) { convertContract(error); }
    const initiatives = store.initiatives(versionId);
    for (const item of initiatives) {
      if (!String(item.title).trim()) blockedReasons.push(`Initiative ${item.id} has no title.`);
      if (!String(item.rationale).trim()) blockedReasons.push(`Initiative ${item.id} has no rationale.`);
    }
    for (const link of store.initiativeCapabilityLinks(versionId)) {
      if (link.initiativeMapId === null || link.capabilityId === null || link.definitionLibraryId === null ||
          Number(link.initiativeMapId) !== versionId || Number(link.linkMapId) !== versionId ||
          Number(link.linkLibraryId) !== Number(target.capability_library_version_id) ||
          Number(link.definitionLibraryId) !== Number(target.capability_library_version_id)) blockedReasons.push("Broken, cross-Map, or cross-Library Initiative capability relationship detected.");
    }
    for (const relation of store.claimInitiativeRelations(versionId)) {
      if (relation.initiativeId !== null && (relation.initiativeMapVersionId === null ||
          Number(relation.claimMapVersionId) !== versionId || Number(relation.initiativeMapVersionId) !== versionId ||
          Number(relation.claimMapVersionId) !== Number(relation.initiativeMapVersionId))) blockedReasons.push(`Claim ${relation.claimId} has a broken or cross-Map Initiative relationship.`);
    }
    for (const claim of store.claims(versionId)) {
      if (Number(claim.map_version_id) !== versionId || !["fact", "evidence_based_inference", "hypothesis", "unknown"].includes(String(claim.claim_type)) || !String(claim.statement).trim()) blockedReasons.push(`Claim ${claim.id} is invalid.`);
      const evidence = store.evidence(Number(claim.id));
      if (["fact", "evidence_based_inference"].includes(String(claim.claim_type)) && !evidence.length) blockedReasons.push(`Claim ${claim.id} requires an Evidence snapshot.`);
      for (const item of evidence) {
        const complete = bounded(item.source_type_snapshot, 200) && bounded(item.excerpt_snapshot, 1000) && bounded(item.content_hash, 256);
        if (!complete) blockedReasons.push(`Claim ${claim.id} has malformed or incomplete Evidence.`);
        else if (item.source_evidence_id === null) warnings.push(`Claim ${claim.id} retains a valid immutable Evidence snapshot after its source reference became unavailable.`);
      }
    }
    issues.push(...blockedReasons);
    const status = blockedReasons.length ? "blocked" : warnings.length ? "warning" : "passed";
    const contentHash = createHash("sha256").update(stableJson({ typed, initiativeCapabilities: store.initiativeCapabilityLinks(versionId),
      claimEvidence: store.claims(versionId).map(claim => ({ claimId: Number(claim.id), evidence: store.evidence(Number(claim.id)).map(item => ({ id: Number(item.id), sourceEvidenceId: nullableId(item.source_evidence_id), sourceType: item.source_type_snapshot, title: item.title_snapshot, excerpt: item.excerpt_snapshot, observedAt: item.observed_at_snapshot, confidence: item.confidence_snapshot, contentHash: item.content_hash })) })) })).digest("hex");
    return { status, issues: issues.slice(0, 50), warnings: warnings.slice(0, 50), blockedReasons: blockedReasons.slice(0, 50), contentHash };
  }

  function audit(key: string, commandType: string, entityType: string, id: number, actor: BattleFieldActor, canonical: string, resultCode: string, outcome: Record<string, unknown>): Receipt {
    store.insertAudit({ idempotencyKey: key, commandType, targetEntityType: entityType, targetEntityId: id, actor,
      expectedState: canonical, resultCode, summary: stableJson(outcome) });
    return { commandType, resultCode, target: { entityType, id }, outcome, replayed: false };
  }

  return { strategyReview, classificationReview, capabilityPublish, capabilityDeprecate, playbookPublish, playbookDeprecate, mapReview, mapArchive };
}

type CommandInput = { idempotencyKey: string; actor: Parameters<typeof normalizeBattleFieldActor>[0]; confirmation: { confirmed: boolean; level: ConfirmationLevel }; expectedState: unknown; payload: unknown; reason: string };
function canonicalActor(actor: BattleFieldActor) { return { type: actor.type, id: actor.id, sourceSurface: actor.sourceSurface, commandSource: actor.commandSource }; }
function receiptFromAudit(row: GovernanceRow, replayed: boolean): Receipt {
  let outcome: Record<string, unknown> = {}; try { const parsed = JSON.parse(String(row.summary || "{}")); if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) outcome = parsed; } catch { contract(); }
  return { commandType: String(row.commandType), resultCode: String(row.resultCode), target: { entityType: String(row.targetEntityType), id: Number(row.targetEntityId) }, outcome, replayed };
}
function requireDraftExpected(row: GovernanceRow | null, expected: { lifecycle: "draft"; rowVersion: number }) { if (!row || row.lifecycle !== expected.lifecycle || Number(row.row_version) !== expected.rowVersion) stale(); }
function requireExactActive(active: GovernanceRow | null, expectedId: number | null, replacementId: number | null, targetId: number) {
  const currentId = active ? Number(active.id) : null;
  if (currentId !== expectedId || replacementId !== expectedId || currentId === targetId) stale();
}
function requireMapExpected(aggregate: GovernanceRow | null, target: GovernanceRow | null, input: MapReviewCommand) {
  if (!aggregate || !target || Number(aggregate.rowVersion) !== input.expectedState.aggregateRowVersion || nullableId(aggregate.currentVersionId) !== input.expectedState.currentReviewedVersionId ||
      Number(target.row_version) !== input.expectedState.draftRowVersion || target.lifecycle !== input.expectedState.draftLifecycle ||
      Number(target.map_id) !== Number(aggregate.id) || Number(target.company_id) !== Number(aggregate.companyId)) stale();
}
function convertContract(error: unknown): never { if (error instanceof DigitalTransformationRuntimeError && error.code === "DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION") contract(); throw error; }
function bounded(value: unknown, max: number) { const text = String(value || "").trim(); return Boolean(text && text.length <= max); }
function nullableId(value: unknown) { return value === null || value === undefined ? null : Number(value); }
function now() { return new Date().toISOString(); }
function stale(): never { return fail("STALE_TRANSFORMATION_STATE", 409, "Transformation state changed before the command completed."); }
function contract(): never { return fail("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION", 500, "Stored Digital Transformation data does not match the approved contract."); }
function missing(code: string, message: string): never { return fail(code, 404, message); }
function fail(code: string, status: 400 | 404 | 409 | 422 | 500, message: string): never { throw new DigitalTransformationGovernanceError(code, status, message); }

export type DigitalTransformationGovernanceCommands = ReturnType<typeof createDigitalTransformationGovernanceCommands>;

const APPROVED_CAPABILITY_KEYS = [
  "customer_revenue_operations", "digital_customer_service", "digital_sovereignty_security",
  "document_knowledge_operations", "focused_transformation_pilot", "geo_multilingual_operations",
  "industry_operations", "integration_interoperability", "intelligent_automation",
  "management_intelligence", "operational_workflow_control", "workforce_internal_services"
].sort();
