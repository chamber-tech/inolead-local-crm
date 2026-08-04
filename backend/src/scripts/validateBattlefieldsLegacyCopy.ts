import { formatValidationError, runLegacyDatabaseValidation } from "./battlefieldsLegacyValidation";

async function main() {
  const args = process.argv.slice(2);
  const sourceDb = optionValue(args, "--source-db");
  const destinationDb = optionValue(args, "--destination-db");
  const keepCopy = args.includes("--keep-copy");
  try {
    const result = await runLegacyDatabaseValidation({ sourceDb, destinationDb, keepCopy });
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    if (result.status === "FAIL") process.exitCode = 1;
  } catch (error) {
    process.stdout.write(`${JSON.stringify(formatValidationError(error), null, 2)}\n`);
    process.exitCode = 1;
  }
}

function optionValue(args: string[], name: string) {
  const index = args.indexOf(name);
  return index >= 0 ? String(args[index + 1] || "") : "";
}

void main();
