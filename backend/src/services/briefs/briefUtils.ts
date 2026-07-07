import { createHash } from "node:crypto";

export function sourceHash(value: unknown) {
  return createHash("sha256").update(stableStringify(value)).digest("hex");
}

export function compact(value: unknown, max = 180) {
  const text = String(value || "")
    .replace(/\*\*|__|#{1,6}\s*|`/g, "")
    .replace(/\|/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > max ? `${text.slice(0, max - 3).trim()}...` : text;
}

export function firstUseful(value: unknown, fallback = "") {
  const lines = String(value || "").split(/\n+/).map((line) => compact(line.replace(/^[-*]+\s*/, ""), 220));
  return lines.find((line) => line.length > 18 && !/^[-: ]+$/.test(line)) || fallback;
}

export function priorityFromLevel(level?: string, score?: number) {
  const normalized = String(level || "").toUpperCase();
  if (normalized === "P0" || Number(score || 0) >= 90) return "critical" as const;
  if (normalized === "P1" || Number(score || 0) >= 75) return "high" as const;
  if (normalized === "P2" || Number(score || 0) >= 55) return "medium" as const;
  return "low" as const;
}

export function plusHoursIso(hours: number) {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

export function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b))
      .map(([key, item]) => `${JSON.stringify(key)}:${stableStringify(item)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export function hasMeetingCta(message?: string) {
  return /\b(call|meeting|conversation|discuss|schedule|20[- ]?minute|15[- ]?minute)\b|جلسه|گفتگو|تماس/i.test(String(message || ""));
}
