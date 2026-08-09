import { ArrowUpRight, Copy, Search } from "lucide-react";
import type { CommandAction, GlobalSearchGroup } from "../../types/command";

export function GlobalSearchResults({ groups, loading, query, onAction }: {
  groups: GlobalSearchGroup[];
  loading: boolean;
  query: string;
  onAction: (action: CommandAction) => void;
}) {
  if (loading) return <div className="commandEmpty">Searching local CRM…</div>;
  if (!query.trim()) return <div className="commandEmpty"><Search size={18} />Search BattleFields, people, companies, and opportunities. Existing operational results remain available for compatibility.</div>;
  if (!groups.length) return <div className="commandEmpty">No local result found.</div>;
  return <div className="globalSearchResults">
    {groups.map((group) => <section key={group.key} className="searchGroup">
      <header><span>{group.label}</span><b>{group.total}</b></header>
      <div className="searchResultList">
        {group.results.map((result) => <article key={result.id} className="searchResult">
          <div>
            <h3>{result.title}</h3>
            {result.subtitle && <p>{result.subtitle}</p>}
            {result.preview && <small>{result.preview}</small>}
          </div>
          <div className="searchResultActions">
            {result.priority && <span className={`commandChip severity-${result.priority.toLowerCase()}`}>{result.priority}</span>}
            {result.actions.slice(0, 2).map((action) => <button key={`${result.id}-${action.label}`} onClick={() => onAction(action)}>
              {action.type === "copy_summary" ? <Copy size={14} /> : <ArrowUpRight size={14} />}
              {action.label}
            </button>)}
          </div>
        </article>)}
      </div>
    </section>)}
  </div>;
}
