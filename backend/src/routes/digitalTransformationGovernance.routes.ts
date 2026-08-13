import { Router } from "express";
import type Database from "better-sqlite3";
import { parseBody } from "../schemas";
import { classificationReviewCommandSchema, deprecateCommandSchema, mapArchiveCommandSchema, mapReviewCommandSchema, publishCommandSchema, strategyReviewCommandSchema } from "../schemas/digitalTransformationGovernance.schemas";
import { createDigitalTransformationGovernanceCommands, DigitalTransformationGovernanceError } from "../services/digitalTransformationGovernance.commands";

export function createDigitalTransformationGovernanceRouter(database: Database.Database) {
  const router = Router(), commands = createDigitalTransformationGovernanceCommands(database);
  const wrap = (fn: (req: any) => unknown) => (req: any, res: any, next: any) => {
    try { res.json(fn(req)); } catch (error) { next(error); }
  };
  router.post("/digital-transformation/opportunities/:opportunityId/commercial-strategy/review", wrap(req => commands.strategyReview(id(req.params.opportunityId), parseBody(strategyReviewCommandSchema, req.body))));
  router.post("/digital-transformation/companies/:companyId/industry-classification/review", wrap(req => commands.classificationReview(id(req.params.companyId), parseBody(classificationReviewCommandSchema, req.body))));
  router.post("/digital-transformation/capability-library/versions/:versionId/publish", wrap(req => commands.capabilityPublish(id(req.params.versionId), parseBody(publishCommandSchema, req.body))));
  router.post("/digital-transformation/capability-library/versions/:versionId/deprecate", wrap(req => commands.capabilityDeprecate(id(req.params.versionId), parseBody(deprecateCommandSchema, req.body))));
  router.post("/digital-transformation/playbooks/:versionId/publish", wrap(req => commands.playbookPublish(id(req.params.versionId), parseBody(publishCommandSchema, req.body))));
  router.post("/digital-transformation/playbooks/:versionId/deprecate", wrap(req => commands.playbookDeprecate(id(req.params.versionId), parseBody(deprecateCommandSchema, req.body))));
  router.post("/digital-transformation/companies/:companyId/transformation-maps/:versionId/review", wrap(req => commands.mapReview(id(req.params.companyId), id(req.params.versionId), parseBody(mapReviewCommandSchema, req.body))));
  router.post("/digital-transformation/companies/:companyId/transformation-maps/:versionId/archive", wrap(req => commands.mapArchive(id(req.params.companyId), id(req.params.versionId), parseBody(mapArchiveCommandSchema, req.body))));
  return router;
}

function id(value: unknown) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) throw new DigitalTransformationGovernanceError("INVALID_IDENTIFIER", 400, "A positive integer identifier is required.");
  return parsed;
}
