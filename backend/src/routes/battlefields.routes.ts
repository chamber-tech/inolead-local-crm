import { Router } from "express";
import { parseBody } from "../schemas";
import { actionRequestDecisionSchema, actionRequestResolutionSchema,
  battlefieldCapabilitySchema, changeBattlefieldActivationSchema, createBattlefieldSchema,
  createStageActionRequestSchema, mappingIssueDispositionSchema,
  resolveMappingIssueSchema } from "../schemas/battlefield.schemas";
import { battlefieldWorkspaceService, battlefieldsReviewService, battlefieldsService } from "../services/battlefields.service";
import type { WorkspaceTimelineCategory } from "../services/battlefieldWorkspace.service";
import { BattleFieldCommandError } from "../services/battlefields.commands";

export const battlefieldsRouter = Router();

battlefieldsRouter.get("/battlefields-workspace-history", (req, res) => {
  res.json(battlefieldWorkspaceService.getHistory({
    search: optionalString(req.query.search), limit: optionalPositiveInt(req.query.limit),
    offset: optionalNonNegativeInt(req.query.offset)
  }));
});

battlefieldsRouter.get("/battlefields-workspace/:id", (req, res) => {
  res.json(battlefieldWorkspaceService.getWorkspace(requiredPositiveInt(req.params.id), {
    limit: optionalPositiveInt(req.query.limit), offset: optionalNonNegativeInt(req.query.offset)
  }));
});

battlefieldsRouter.get("/battlefields-workspace/:id/timeline", (req, res) => {
  res.json(battlefieldWorkspaceService.getTimeline(requiredPositiveInt(req.params.id), {
    category: optionalString(req.query.category) as WorkspaceTimelineCategory | undefined,
    limit: optionalPositiveInt(req.query.limit), offset: optionalNonNegativeInt(req.query.offset)
  }));
});

battlefieldsRouter.get("/battlefields-review/summary", (_req, res) => {
  res.json(battlefieldsReviewService.getSummary());
});

battlefieldsRouter.get("/battlefields-review/battlefields", (req, res) => {
  res.json(battlefieldsReviewService.listBattlefields({
    stage: optionalString(req.query.stage),
    pinned: optionalBoolean(req.query.pinned),
    reviewRequired: optionalBoolean(req.query.reviewRequired),
    companyId: optionalPositiveInt(req.query.companyId),
    leadId: optionalPositiveInt(req.query.leadId),
    opportunityId: optionalPositiveInt(req.query.opportunityId),
    activitySince: optionalString(req.query.activitySince),
    search: optionalString(req.query.search),
    limit: optionalPositiveInt(req.query.limit),
    offset: optionalNonNegativeInt(req.query.offset)
  }));
});

battlefieldsRouter.get("/battlefields-review/battlefields/:id", (req, res) => {
  const item = battlefieldsReviewService.getBattlefieldDetail(requiredPositiveInt(req.params.id));
  if (!item) throw new BattleFieldCommandError(404, "BATTLEFIELD_NOT_FOUND", "BattleField not found.");
  res.json(item);
});

battlefieldsRouter.get("/battlefields-review/mapping-issues", (req, res) => {
  const status = optionalString(req.query.status);
  if (status && !["open", "resolved", "ignored", "deferred"].includes(status)) {
    throw new BattleFieldCommandError(400, "INVALID_MAPPING_STATUS", "Unsupported mapping issue status.");
  }
  res.json(battlefieldsReviewService.listMappingIssues({
    status: status as "open" | "resolved" | "ignored" | "deferred" | undefined,
    entityType: optionalString(req.query.entityType),
    limit: optionalPositiveInt(req.query.limit),
    offset: optionalNonNegativeInt(req.query.offset)
  }));
});

battlefieldsRouter.get("/battlefields-review/mapping-issues/:id", (req, res) => {
  const item = battlefieldsReviewService.getMappingIssue(requiredPositiveInt(req.params.id));
  if (!item) throw new BattleFieldCommandError(404, "MAPPING_ISSUE_NOT_FOUND", "Mapping Issue not found.");
  res.json(item);
});

battlefieldsRouter.get("/battlefields-review/activation", (_req, res) => {
  res.json({ items: battlefieldsReviewService.getActivationPresentation() });
});

battlefieldsRouter.get("/battlefields-review/action-requests", (req, res) => {
  res.json(battlefieldsReviewService.listActionRequests({
    battlefieldId: optionalPositiveInt(req.query.battlefieldId),
    status: optionalString(req.query.status),
    limit: optionalPositiveInt(req.query.limit),
    offset: optionalNonNegativeInt(req.query.offset)
  }));
});

battlefieldsRouter.get("/battlefields-review/command-audit", (req, res) => {
  res.json({ items: battlefieldsReviewService.listRecentAudit(optionalPositiveInt(req.query.limit)) });
});

battlefieldsRouter.get("/battlefields", (req, res) => {
  const filters = {
    leadId: optionalPositiveInt(req.query.leadId),
    companyId: optionalPositiveInt(req.query.companyId),
    opportunityId: optionalPositiveInt(req.query.opportunityId),
    limit: optionalPositiveInt(req.query.limit)
  };
  res.json({ items: battlefieldsService.store.list(filters) });
});

battlefieldsRouter.get("/battlefields/pinned", (_req, res) => {
  res.json({ items: battlefieldsService.store.listPinned() });
});

battlefieldsRouter.get("/battlefield-mapping-issues", (req, res) => {
  const status = req.query.status === undefined ? undefined : String(req.query.status);
  if (status && !["open", "resolved", "ignored", "deferred"].includes(status)) {
    throw new BattleFieldCommandError(400, "INVALID_MAPPING_STATUS", "Unsupported mapping issue status.");
  }
  res.json({ items: battlefieldsService.store.listMappingIssues(status) });
});

battlefieldsRouter.get("/battlefield-command-activation", (_req, res) => {
  res.json({ activation: battlefieldsService.getActivationState() });
});

battlefieldsRouter.post("/battlefield-command-activation/:capability/confirm", (req, res) => {
  const capability = battlefieldCapabilitySchema.parse(req.params.capability);
  const input = parseBody(changeBattlefieldActivationSchema, req.body);
  res.json(battlefieldsService.changeActivation({ capability, ...input }));
});

battlefieldsRouter.get("/battlefields/:id", (req, res) => {
  const item = battlefieldsService.store.getById(requiredPositiveInt(req.params.id));
  if (!item) throw new BattleFieldCommandError(404, "BATTLEFIELD_NOT_FOUND", "BattleField not found.");
  res.json(item);
});

battlefieldsRouter.get("/battlefields/:id/timeline", (req, res) => {
  const id = requiredPositiveInt(req.params.id);
  if (!battlefieldsService.store.getById(id)) throw new BattleFieldCommandError(404, "BATTLEFIELD_NOT_FOUND", "BattleField not found.");
  res.json({ items: battlefieldsService.store.getTimeline(id) });
});

battlefieldsRouter.get("/battlefields/:id/context", (req, res) => {
  const context = battlefieldsService.store.getContext(requiredPositiveInt(req.params.id));
  if (!context) throw new BattleFieldCommandError(404, "BATTLEFIELD_NOT_FOUND", "BattleField not found.");
  res.json(context);
});

battlefieldsRouter.get("/battlefields/:id/stage-suggestion", (req, res) => {
  res.json({ suggestion: battlefieldsService.getStageSuggestion(requiredPositiveInt(req.params.id)) });
});

battlefieldsRouter.get("/battlefields/:id/action-requests", (req, res) => {
  const id = requiredPositiveInt(req.params.id);
  if (!battlefieldsService.store.getById(id)) throw new BattleFieldCommandError(404, "BATTLEFIELD_NOT_FOUND", "BattleField not found.");
  res.json({ items: battlefieldsService.store.listActionRequests(id) });
});

battlefieldsRouter.get("/action-requests/:id/attempts", (req, res) => {
  const id = requiredPositiveInt(req.params.id);
  if (!battlefieldsService.store.getActionRequest(id)) {
    throw new BattleFieldCommandError(404, "ACTION_REQUEST_NOT_FOUND", "Action Request not found.");
  }
  res.json({ items: battlefieldsService.listActionRequestAttempts(id) });
});

battlefieldsRouter.post("/battlefields", (req, res) => {
  const result = battlefieldsService.createBattlefield(parseBody(createBattlefieldSchema, req.body));
  res.status(result.created ? 201 : 200).json(result);
});

battlefieldsRouter.post("/battlefields/:id/action-requests", (req, res) => {
  const input = parseBody(createStageActionRequestSchema, req.body);
  const result = battlefieldsService.createStageActionRequest(requiredPositiveInt(req.params.id), input);
  res.status(result.replayed ? 200 : 201).json(result);
});

battlefieldsRouter.post("/action-requests/:id/confirm", (req, res) => {
  res.json(battlefieldsService.confirmActionRequest(requiredPositiveInt(req.params.id),
    parseBody(actionRequestDecisionSchema, req.body)));
});

battlefieldsRouter.post("/action-requests/:id/ignore", (req, res) => {
  const input = parseBody(actionRequestResolutionSchema, req.body);
  res.json(battlefieldsService.ignoreActionRequest(requiredPositiveInt(req.params.id), input.actor));
});

battlefieldsRouter.post("/action-requests/:id/cancel", (req, res) => {
  const input = parseBody(actionRequestResolutionSchema, req.body);
  res.json(battlefieldsService.cancelActionRequest(requiredPositiveInt(req.params.id), input.actor));
});

battlefieldsRouter.post("/action-requests/:id/retry", (req, res) => {
  res.json(battlefieldsService.retryActionRequest(requiredPositiveInt(req.params.id),
    parseBody(actionRequestDecisionSchema, req.body)));
});

battlefieldsRouter.post("/battlefield-mapping-issues/:id/resolve", (req, res) => {
  res.json(battlefieldsService.resolveMappingIssue(requiredPositiveInt(req.params.id),
    parseBody(resolveMappingIssueSchema, req.body)));
});

battlefieldsRouter.post("/battlefield-mapping-issues/:id/ignore", (req, res) => {
  res.json(battlefieldsService.ignoreMappingIssue(requiredPositiveInt(req.params.id),
    parseBody(mappingIssueDispositionSchema, req.body)));
});

battlefieldsRouter.post("/battlefield-mapping-issues/:id/defer", (req, res) => {
  res.json(battlefieldsService.deferMappingIssue(requiredPositiveInt(req.params.id),
    parseBody(mappingIssueDispositionSchema, req.body)));
});

battlefieldsRouter.post("/battlefield-mapping-issues/:id/reopen", (req, res) => {
  res.json(battlefieldsService.reopenMappingIssue(requiredPositiveInt(req.params.id),
    parseBody(mappingIssueDispositionSchema, req.body)));
});

function requiredPositiveInt(value: unknown) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new BattleFieldCommandError(400, "INVALID_ID", "A positive integer identifier is required.");
  }
  return parsed;
}

function optionalPositiveInt(value: unknown) {
  if (value === undefined || value === null || value === "") return undefined;
  return requiredPositiveInt(value);
}

function optionalNonNegativeInt(value: unknown) {
  if (value === undefined || value === null || value === "") return undefined;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new BattleFieldCommandError(400, "INVALID_OFFSET", "A non-negative integer offset is required.");
  }
  return parsed;
}

function optionalBoolean(value: unknown) {
  if (value === undefined || value === null || value === "") return undefined;
  if (value === "true" || value === true || value === "1") return true;
  if (value === "false" || value === false || value === "0") return false;
  throw new BattleFieldCommandError(400, "INVALID_BOOLEAN", "A true or false value is required.");
}

function optionalString(value: unknown) {
  if (value === undefined || value === null || value === "") return undefined;
  const text = String(value).trim();
  if (text.length > 200) throw new BattleFieldCommandError(400, "INVALID_FILTER", "Filter value is too long.");
  return text || undefined;
}
