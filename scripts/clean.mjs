import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const includeLocalData = process.argv.includes("--include-local-data");
const targets = [
  "frontend/dist",
  "backend/dist",
  "dist",
  "frontend/tsconfig.tsbuildinfo",
  ".DS_Store",
  "__MACOSX",
  "backend/uploads"
];

const dataPatterns = [
  /^backend\/data\/.*\.sqlite(-shm|-wal)?$/,
  /^data\/.*\.sqlite(-shm|-wal)?$/
];

function removeTarget(relativePath) {
  fs.rmSync(path.join(root, relativePath), { recursive: true, force: true });
}

function walk(dir, files = []) {
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else files.push(path.relative(root, full));
  }
  return files;
}

for (const target of targets) removeTarget(target);
if (includeLocalData) {
  for (const file of walk(root)) {
    const normalized = file.split(path.sep).join("/");
    if (dataPatterns.some((pattern) => pattern.test(normalized))) removeTarget(normalized);
  }
}

console.log(includeLocalData
  ? "Cleaned generated artifacts and local database files."
  : "Cleaned generated artifacts. Local databases were preserved.");
