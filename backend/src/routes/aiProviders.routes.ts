import { Router } from "express";
import { describeAiProviders } from "../services/ai/providerRouter";

export const aiProvidersRouter = Router();

aiProvidersRouter.get("/ai/providers/health", (_req, res) => {
  res.json(describeAiProviders());
});
