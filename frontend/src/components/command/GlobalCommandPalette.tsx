import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { commandApi } from "../../api/command.api";
import type { CommandAction, GlobalSearchResponse } from "../../types/command";
import { GlobalSearchResults } from "./GlobalSearchResults";

export function GlobalCommandPalette({ initialQuery, onAction }: { initialQuery: string; onAction: (action: CommandAction) => void }) {
  const [query, setQuery] = useState(initialQuery);
  const [data, setData] = useState<GlobalSearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const text = query.trim();
    setError("");
    if (text.length < 2) {
      setData(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    let active = true;
    const handle = window.setTimeout(async () => {
      try {
        const result = await commandApi.search(text);
        if (active) setData(result);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Search failed.");
      } finally {
        if (active) setLoading(false);
      }
    }, 240);
    return () => {
      active = false;
      window.clearTimeout(handle);
    };
  }, [query]);

  return <section className="globalCommandPalette">
    <div className="paletteSearchBox">
      <Search size={18} />
      <input ref={inputRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search BattleFields, people, companies, and opportunities…" />
    </div>
    {error && <div className="commandError">{error}</div>}
    <GlobalSearchResults groups={data?.groups || []} loading={loading} query={query} onAction={onAction} />
  </section>;
}
