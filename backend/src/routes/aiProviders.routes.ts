import { Router } from "express";
import { describeAiProviders, runAiTask } from "../services/ai/providerRouter";
import type { AiProviderName } from "../services/ai/providerTypes";
import { logSync } from "../db/repositories/syncLogs.repo";
import { asyncRoute } from "../utils/asyncRoute";

export const aiProvidersRouter = Router();

aiProvidersRouter.get("/ai/providers/health", (_req, res) => {
  res.json(safeDescription());
});

aiProvidersRouter.post("/ai/providers/:provider/test", asyncRoute(async (req, res) => {
  const provider = String(req.params.provider) as AiProviderName;
  if (!(["google", "azure", "aws"] as string[]).includes(provider)) throw new Error("Unsupported AI provider.");
  if (req.body?.confirm !== true) throw new Error("Explicit provider health-test confirmation is required.");
  const available = safeDescription().providers.find((item) => item.provider === provider);
  if (!available?.configured) throw new Error(`${providerLabel(provider)} is not configured.`);
  try {
    const result = await runAiTask({ task: "generic_completion", prompt: "Reply with exactly: HEALTHY", maxTokens: 16, temperature: 0 }, { provider });
    logSync(`ai.provider-test.${provider}`, "success", `${providerLabel(provider)} health test succeeded.`);
    res.json({ ok: true, provider: providerLabel(provider), modelClass: result.modelLabel, testedAt: new Date().toISOString() });
  } catch (error) {
    const message = safeError(error);
    logSync(`ai.provider-test.${provider}`, "failed", message);
    throw new Error(message);
  }
}));

function safeDescription() {
  const health = describeAiProviders();
  return {
    mode: health.mode,
    providers: health.providers.map((item) => ({ provider: item.provider, label: providerLabel(item.provider), configured: item.available, providerClass: item.mode, modelClasses: item.modelLabels, supports: item.supports })),
    taskPolicy: health.taskPolicy
  };
}

function providerLabel(provider: AiProviderName) {
  return provider === "google" ? "Google Vertex / Gemini" : provider === "azure" ? "Azure OpenAI" : "AWS Bedrock";
}

function safeError(error: unknown) {
  return (error instanceof Error ? error.message : String(error))
    .replace(/https?:\/\/[^\s,)]+/gi, "endpoint hidden")
    .replace(/(api[-_ ]?key|token|secret|credential|access[-_ ]?key)[^,\n]*/gi, "$1 hidden")
    .replace(/\/Users\/[^\s,)]+/g, "path hidden")
    .slice(0, 320);
}
