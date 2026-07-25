const SENSITIVE_ASSIGNMENT = /\b(api[-_ ]?key|access[-_ ]?token|refresh[-_ ]?token|client[-_ ]?secret|authorization|password)\s*[:=]\s*\S+/gi;
const LOCAL_PATH = /(?:\/Users\/|\/home\/)[^\s"']+|[A-Za-z]:\\[^\s"']+/g;
const STACK_FRAME = /\n\s*at\s+[^\n]+/g;

export function messageOf(error: unknown, fallback = "The request did not complete. Please try again.") {
  const value = error instanceof Error ? error.message : typeof error === "string" ? error : fallback;
  const safe = value
    .replace(SENSITIVE_ASSIGNMENT, (_, label: string) => `${label}=hidden`)
    .replace(LOCAL_PATH, "local path hidden")
    .replace(STACK_FRAME, "")
    .replace(/\[object Object\]/gi, "")
    .trim();
  return safe ? safe.slice(0, 600) : fallback;
}
