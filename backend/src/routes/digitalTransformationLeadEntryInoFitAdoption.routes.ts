import { Router } from "express";
import type Database from "better-sqlite3";
import { parseBody } from "../schemas";
import { leadEntryInoFitAdoptionCommandSchema } from "../schemas/digitalTransformationLeadEntryInoFitAdoption.schemas";
import { createDigitalTransformationLeadEntryInoFitAdoptionCommands, DigitalTransformationLeadEntryInoFitAdoptionError } from "../services/digitalTransformationLeadEntryInoFitAdoption.commands";

export function createDigitalTransformationLeadEntryInoFitAdoptionRouter(database: Database.Database) {
  const router = Router();
  const commands = createDigitalTransformationLeadEntryInoFitAdoptionCommands(database);
  router.post("/digital-transformation/opportunities/:opportunityId/leads/:leadId/entry-inofit/adopt", (req, res, next) => {
    try {
      res.json(commands.adopt(identifier(req.params.opportunityId), identifier(req.params.leadId),
        parseBody(leadEntryInoFitAdoptionCommandSchema, req.body)));
    } catch (error) { next(error); }
  });
  return router;
}

function identifier(value: unknown) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new DigitalTransformationLeadEntryInoFitAdoptionError("INVALID_IDENTIFIER", 400, "A positive integer identifier is required.");
  }
  return parsed;
}
