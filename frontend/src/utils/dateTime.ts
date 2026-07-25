export type ClientTimeMetadata = {
  clientOccurredAt: string;
  clientTimeZone: string;
  clientUtcOffsetMinutes: number;
};

const SQLITE_UTC = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export function clientTimeMetadata(): ClientTimeMetadata {
  return {
    clientOccurredAt: new Date().toISOString(),
    clientTimeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    clientUtcOffsetMinutes: new Date().getTimezoneOffset()
  };
}

export function parseLocalTimestamp(value?: unknown): Date | null {
  const text = String(value || "").trim();
  if (!text) return null;
  const canonical = SQLITE_UTC.test(text) ? `${text.replace(" ", "T")}Z`
    : DATE_ONLY.test(text) ? `${text}T00:00:00`
      : text;
  const date = new Date(canonical);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatLocalDateTime(value?: unknown, fallback = "Time unavailable") {
  const date = parseLocalTimestamp(value);
  return date ? new Intl.DateTimeFormat(undefined, {
    month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
  }).format(date) : fallback;
}

export function formatLocalDate(value?: unknown, fallback = "Date unavailable") {
  const date = parseLocalTimestamp(value);
  if (!date) return fallback;
  const today = new Date();
  return localDateKey(date) === localDateKey(today) ? "Today" : new Intl.DateTimeFormat(undefined, {
    year: "numeric", month: "short", day: "numeric"
  }).format(date);
}

export function localDateKey(value?: unknown) {
  const date = value instanceof Date ? value : parseLocalTimestamp(value);
  if (!date || Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value || "";
  return `${read("year")}-${read("month")}-${read("day")}`;
}

export function timestampValue(value?: unknown) {
  return parseLocalTimestamp(value)?.getTime() || 0;
}

export function eventOccurredAt(event: { sentAt?: string; createdAt?: string; metadata?: Record<string, unknown> }) {
  const metadata = event.metadata || {};
  return String(metadata.clientOccurredAt || metadata.manualSendConfirmedAt || metadata.gmailConfirmedAt || metadata.receivedAt || event.sentAt || event.createdAt || "");
}
