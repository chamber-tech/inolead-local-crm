import { describeAiProviders, runAiTask } from "../services/ai/providerRouter";
import { aiTasks } from "../services/ai/tasks";
import type { AiProviderName, AiTask } from "../services/ai/providerTypes";

const args = process.argv.slice(2);
const provider = valueFor("--provider") as AiProviderName | undefined;
const task = (valueFor("--task") || "generic_completion") as AiTask;

if (provider && !["google", "azure", "aws"].includes(provider)) {
  console.log("Unsupported provider. Use google, azure, or aws.");
  process.exit(0);
}
if (!aiTasks.includes(task)) {
  console.log(`Unsupported task. Use one of: ${aiTasks.join(", ")}`);
  process.exit(0);
}

const health = describeAiProviders();
const selected = provider ? health.providers.find((item) => item.provider === provider) : undefined;
if (selected && !selected.available) {
  console.log(JSON.stringify({ ok: false, provider, task, unavailable: selected.missing }, null, 2));
  process.exit(0);
}

runAiTask({
  task,
  responseMimeType: "application/json",
  prompt: "Return valid JSON only: {\"ok\":true,\"message\":\"provider smoke test\"}. Do not include any real customer data."
}, provider ? { provider } : {})
  .then((result) => {
    console.log(JSON.stringify({
      ok: true,
      provider: result.provider,
      modelLabel: result.modelLabel,
      task,
      textPreview: result.text.slice(0, 240),
      warnings: result.warnings || []
    }, null, 2));
  })
  .catch((error) => {
    console.log(JSON.stringify({ ok: false, provider: provider || "router", task, error: safeError(error) }, null, 2));
    process.exit(0);
  });

function valueFor(flag: string) {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : "";
}

function safeError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return message
    .replace(/https?:\/\/[^\s,)]+/gi, "endpoint hidden")
    .replace(/(api[-_ ]?key|token|secret|credential)[^,\n]*/gi, "$1 hidden");
}
