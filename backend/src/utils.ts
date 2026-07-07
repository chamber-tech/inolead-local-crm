export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysIso(dateIso: string, days: number) {
  const base = dateIso ? new Date(`${dateIso}T00:00:00`) : new Date();
  base.setDate(base.getDate() + days);
  return base.toISOString().slice(0, 10);
}

export function normalizeText(value?: unknown) {
  return String(value ?? "").trim();
}

export function parseSpreadsheetId(input: string) {
  const clean = input.trim();
  const match = clean.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return match?.[1] || clean;
}

export function fuzzyScore(a: string, b: string) {
  const ax = a.toLowerCase().replace(/\s+/g, " ").trim();
  const bx = b.toLowerCase().replace(/\s+/g, " ").trim();
  if (!ax || !bx) return 0;
  if (ax === bx) return 1;
  const as = new Set(ax.split(" "));
  const bs = new Set(bx.split(" "));
  let shared = 0;
  for (const token of as) if (bs.has(token)) shared++;
  return shared / Math.max(as.size, bs.size);
}
