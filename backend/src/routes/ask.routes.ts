import { Router } from "express";
import { parseBody } from "../schemas";
import { askQuerySchema } from "../schemas/command.schemas";
import { answerAskInoLead } from "../services/askInoLead.service";

export const askRouter = Router();

askRouter.post("/ask/query", (req, res) => {
  const input = parseBody(askQuerySchema, req.body);
  res.json(answerAskInoLead({ query: input.query, mode: input.mode, includeSources: input.includeSources, entityContext: input.entityContext }));
});
