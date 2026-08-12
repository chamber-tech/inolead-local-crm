import {
  auditDigitalTransformationPostApplication,
  formatDigitalTransformationPostApplicationAuditError
} from "./digitalTransformationPostApplicationAudit";

function main() {
  const args = process.argv.slice(2);
  const sourceDb = optionValue(args, "--source-db");
  try {
    const result = auditDigitalTransformationPostApplication({ sourceDb });
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    if (result.status === "FAIL" || result.status === "REVIEW_REQUIRED") process.exitCode = 1;
  } catch (error) {
    process.stdout.write(`${JSON.stringify(formatDigitalTransformationPostApplicationAuditError(error), null, 2)}\n`);
    process.exitCode = 1;
  }
}

function optionValue(args: string[], name: string) {
  const index = args.indexOf(name);
  return index >= 0 ? String(args[index + 1] || "") : "";
}

main();
