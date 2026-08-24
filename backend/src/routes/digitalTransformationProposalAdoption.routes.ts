import { Router } from "express";
import type Database from "better-sqlite3";
import { parseBody } from "../schemas";
import { transformationProposalAdoptionCommandSchema } from "../schemas/digitalTransformationProposalAdoption.schemas";
import { createDigitalTransformationProposalAdoptionCommands, DigitalTransformationProposalAdoptionError } from "../services/digitalTransformationProposalAdoption.commands";

export function createDigitalTransformationProposalAdoptionRouter(database: Database.Database) {
  const router = Router();
  const commands = createDigitalTransformationProposalAdoptionCommands(database);
  router.post("/digital-transformation/opportunities/:opportunityId/proposals/adopt", (req, res, next) => {
    try {
      res.json(commands.adopt(identifier(req.params.opportunityId),
        parseBody(transformationProposalAdoptionCommandSchema, req.body)));
    } catch (error) { next(error); }
  });
  return router;
}

function identifier(value: unknown) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new DigitalTransformationProposalAdoptionError("INVALID_IDENTIFIER", 400, "A positive integer identifier is required.");
  }
  return parsed;
}
