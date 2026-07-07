import { useState } from "react";
import { Bot, Send, Sparkles } from "lucide-react";
import { commandApi } from "../../api/command.api";
import type { AskAnswer, CommandAction } from "../../types/command";
import { AskInoLeadAnswer } from "./AskInoLeadAnswer";
import { AskSuggestions } from "./AskSuggestions";

export function AskInoLeadPanel({ onAction }: { onAction: (action: CommandAction) => void }) {
  const [query, setQuery] = useState("");
  const [answer, setAnswer] = useState<AskAnswer | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const ask = async (nextQuery = query) => {
    const text = nextQuery.trim();
    if (!text) return;
    setQuery(text);
    setBusy(true);
    setError("");
    try {
      setAnswer(await commandApi.ask(text, "deterministic"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ask InoLead failed.");
    } finally {
      setBusy(false);
    }
  };

  return <section className="askInoLeadPanel">
    <div className="askHeader">
      <Bot size={20} /><div><h2>Ask InoLead</h2><p>Local CRM answers only. No send, no Google write, no AI on load.</p></div>
    </div>
    <div className="askInput">
      <input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") ask(); }} placeholder="Ask about follow-ups, replies, meetings, proposals, or integrations…" />
      <button onClick={() => ask()} disabled={busy || !query.trim()}><Send size={15} />Ask</button>
    </div>
    <div className="aiSynthesisNote"><Sparkles size={15} />AI synthesis is intentionally gated; deterministic answers are used in this phase.</div>
    {!answer && !error && <AskSuggestions onPick={ask} />}
    {busy && <div className="commandEmpty">Checking local CRM data…</div>}
    {error && <div className="commandError">{error}</div>}
    {answer && !busy && <AskInoLeadAnswer answer={answer} onAction={onAction} />}
  </section>;
}
