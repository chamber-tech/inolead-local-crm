export function normalizeExternalUrl(value?: string) {
  const url = String(value || "").trim();
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;
  if (/^\/\//.test(url)) return `https:${url}`;
  if (/^[a-z][a-z\d+.-]*:/i.test(url)) return "";
  if (/^(?:www\.)?linkedin\.com\//i.test(url)) return `https://${url}`;
  return `https://${url.replace(/^\/+/, "")}`;
}
