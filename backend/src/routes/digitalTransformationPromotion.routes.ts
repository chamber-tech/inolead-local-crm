import { Router } from "express";
import type Database from "better-sqlite3";
import { parseBody } from "../schemas";
import { initiativePromotionCommandSchema } from "../schemas/digitalTransformationPromotion.schemas";
import { createDigitalTransformationPromotionCommands, DigitalTransformationPromotionError } from "../services/digitalTransformationPromotion.commands";

export function createDigitalTransformationPromotionRouter(database: Database.Database) {
  const router = Router();
  const commands = createDigitalTransformationPromotionCommands(database);
  router.post("/digital-transformation/initiatives/:initiativeId/promote", (req, res, next) => {
    try { res.json(commands.promote(identifier(req.params.initiativeId), parseBody(initiativePromotionCommandSchema, req.body))); }
    catch (error) { next(error); }
  });
  return router;
}

function identifier(value: unknown) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) throw new DigitalTransformationPromotionError("INVALID_IDENTIFIER", 400, "A positive integer identifier is required.");
  return parsed;
}
