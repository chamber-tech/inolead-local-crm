import { db, logSync } from "../../db";

export { logSync };
export const listSyncLogs = () => (db.prepare("SELECT * FROM sync_logs ORDER BY created_at DESC LIMIT 200").all() as any[])
  .map((row) => ({ ...row, detail: safeLogDetail(row.detail, row.action) }));

function safeLogDetail(value: unknown, action = "") {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text) return "No detail recorded.";
  let readable = text;
  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) {
      readable = parsed.map((item) => item?.message || item?.error_description || item?.error?.message).filter(Boolean).join(" · ") || "Structured validation error.";
    } else {
      readable = String(parsed?.error_description || parsed?.message || (typeof parsed?.error === "string" ? parsed.error : parsed?.error?.message) || "Structured integration error.");
    }
  } catch {
    // Plain text is retained after redaction.
  }
  const redacted = readable
    .replace(/https?:\/\/[^\s,)"']+/gi, "link hidden")
    .replace(/projects?\/[a-z0-9-]+|project\s*#?[a-z0-9-]+/gi, "project hidden")
    .replace(/(access_token|refresh_token|client_secret|api[_-]?key|token|secret|credential)["':=\s]+[^,\s}]+/gi, "$1 hidden")
    .replace(/\/Users\/[^\s,)]+/g, "path hidden")
    .replace(/[{}\[\]"]/g, "")
    .slice(0, 420);
  return action === "google-cloud.reauth" ? redacted.replace(/opened for .+$/i, "opened for configured project.") : redacted;
}
