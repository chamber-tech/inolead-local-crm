import { Router } from "express";
import { db } from "../db";
import { createEntityContextService } from "../services/entityContext.service";

export const entityContextRouter = Router();
const service = createEntityContextService(db);

entityContextRouter.get("/entity-context/person/:id", (req, res) => {
  const result = service.person(positiveId(req.params.id));
  if (!result) return res.status(404).json({ error: { code: "PERSON_CONTEXT_NOT_FOUND", message: "Person context was not found." } });
  res.json(result);
});

entityContextRouter.get("/entity-context/company/:id", (req, res) => {
  const result = service.company(positiveId(req.params.id));
  if (!result) return res.status(404).json({ error: { code: "COMPANY_CONTEXT_NOT_FOUND", message: "Company context was not found." } });
  res.json(result);
});

function positiveId(value: unknown) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : 0;
}
