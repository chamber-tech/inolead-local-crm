export function plain(value?: unknown, fallback = "Not available") {
  const text = String(value || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/[*_`>|]/g, "")
    .replace(/^\s*[-+]\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
  return text || fallback;
}

export function short(value?: unknown, max = 190, fallback = "Not available") {
  const text = plain(value, fallback);
  return text.length > max ? `${text.slice(0, max - 1).trim()}…` : text;
}

export function sections(value?: unknown) {
  const raw = String(value || "").replace(/\r/g, "");
  const headings = [...raw.matchAll(/^#{1,6}\s+(.+)$/gm)];
  if (!headings.length) return [{ title: "Summary", body: short(raw, 520) }];
  return headings.slice(0, 12).map((match, index) => {
    const start = (match.index || 0) + match[0].length;
    const end = headings[index + 1]?.index ?? raw.length;
    return { title: plain(match[1]), body: short(raw.slice(start, end), 520) };
  }).filter((item) => item.body !== "Not available");
}

export function initials(name?: string) {
  return String(name || "Lead").split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}
