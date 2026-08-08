import { AlertCircle, Crosshair, Menu, Pin, Plus, Search, Settings, X, type LucideIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { battlefieldWorkspaceApi } from "../../api/battlefieldWorkspace.api";
import { groupBattleFieldHistory } from "../../api/battlefieldWorkspace.contracts";
import type { BattleFieldHistoryPresentation } from "../../types/battlefieldWorkspace";
import type { Lang } from "../../types/lead";

export type SidebarNavItem = { key: string; label: string; icon: LucideIcon };

export function SidebarNav({ activePage, selectedBattlefieldId, nav, lang, onNavigate, onOpenBattlefield, onNewBattlefield }: {
  activePage: string;
  selectedBattlefieldId: number | null;
  nav: SidebarNavItem[];
  lang: Lang;
  onNavigate: (page: string) => void;
  onOpenBattlefield: (id: number) => void;
  onNewBattlefield: () => void;
}) {
  const fa = lang === "fa";
  const [query, setQuery] = useState("");
  const [history, setHistory] = useState<BattleFieldHistoryPresentation>({ items: [], page: { total: 0, limit: 60, offset: 0, hasMore: false }, reviewQueueCount: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const settings = nav.find((item) => item.key === "settings") || { key: "settings", label: fa ? "تنظیمات" : "Settings", icon: Settings };
  const SettingsIcon = settings.icon;
  const system = nav.filter((item) => item.key !== "settings");

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true); setError("");
      battlefieldWorkspaceApi.history(query).then((result) => { if (active) setHistory(result); })
        .catch(() => { if (active) setError(fa ? "تاریخچه بارگذاری نشد." : "History could not be loaded."); })
        .finally(() => { if (active) setLoading(false); });
    }, query ? 180 : 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [query, fa, selectedBattlefieldId]);

  const groups = useMemo(() => groupBattleFieldHistory(history.items), [history.items]);
  const labels = {
    newBattlefield: fa ? "BattleField جدید" : "New BattleField", search: fa ? "جست‌وجوی BattleField" : "Search BattleFields",
    history: fa ? "تاریخچه BattleField" : "BattleField history", pinned: fa ? "سنجاق‌شده" : "Pinned",
    today: fa ? "امروز" : "Today", yesterday: fa ? "دیروز" : "Yesterday", previous7: fa ? "۷ روز گذشته" : "Previous 7 days",
    older: fa ? "قدیمی‌تر" : "Older", empty: fa ? "BattleField مطابق جست‌وجو پیدا نشد." : "No matching BattleFields.",
    review: fa ? "صف بازبینی" : "Review Queue", open: fa ? "باز کردن ناوبری" : "Open navigation", close: fa ? "بستن ناوبری" : "Close navigation"
  };
  const closeAnd = (action: () => void) => { action(); setMobileOpen(false); };

  return <>
    <button className="battlefieldMobileMenu" onClick={() => setMobileOpen(true)} aria-label={labels.open} aria-expanded={mobileOpen}><Menu size={20} /></button>
    {mobileOpen && <button className="sidebarScrim" onClick={() => setMobileOpen(false)} aria-label={labels.close} />}
    <aside className={`premiumSidebar ${mobileOpen ? "mobileOpen" : ""}`}>
      <div className="premiumBrand"><div className="premiumBrandMark">IL</div><div><strong>InoLead</strong><span>Agentic sales workspace</span></div><button className="sidebarClose" onClick={() => setMobileOpen(false)} aria-label={labels.close}><X size={18} /></button></div>
      <button className="quickCommand" onClick={() => closeAnd(onNewBattlefield)} aria-label={labels.newBattlefield} title={fa ? "انتخاب صریح لید، شرکت و فرصت موجود" : "Explicitly select Lead, Company, and an existing Opportunity"}><Plus size={17} /><span>{labels.newBattlefield}</span></button>

      <nav className="sidebarSystem" aria-label={fa ? "ناوبری سیستم" : "System navigation"}>{system.map(({ key, label, icon: Icon }) => <button key={key} className={activePage === key ? "active" : ""} onClick={() => closeAnd(() => onNavigate(key))} aria-current={activePage === key ? "page" : undefined} title={label}><Icon size={17} /><span>{label}</span></button>)}</nav>

      <section className="battlefieldHistory" aria-label={labels.history}>
        <label className="battlefieldSearch"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={labels.search} aria-label={labels.search} /></label>
        <div className="battlefieldHistoryScroll" role="listbox" aria-label={labels.history}>
          {loading && <p className="historyState">{fa ? "در حال خواندن…" : "Loading…"}</p>}
          {!loading && error && <p className="historyState error">{error}</p>}
          {!loading && !error && history.items.length === 0 && <p className="historyState">{labels.empty}</p>}
          {!loading && !error && (["pinned", "today", "yesterday", "previous7", "older"] as const).map((group) => groups[group].length > 0 && <section className="historyGroup" key={group}>
            <h2>{labels[group]}</h2>
            {groups[group].map((item) => <button role="option" aria-selected={selectedBattlefieldId === item.battlefieldId} className={selectedBattlefieldId === item.battlefieldId ? "active" : ""} key={item.battlefieldId} onClick={() => closeAnd(() => onOpenBattlefield(item.battlefieldId))}>
              <span className="historyIdentity"><strong>{item.leadLabel}</strong><small>{item.opportunityLabel}</small></span>
              <span className="historySignals">{item.pinned && <Pin size={11} aria-label={labels.pinned} />}{item.needsAction && <AlertCircle size={11} aria-label={item.needsActionReason || "Needs action"} />}<em>{item.lifecycleStage}</em></span>
            </button>)}
          </section>)}
        </div>
      </section>

      <nav className="systemNav" aria-label={fa ? "ناوبری پایین" : "Bottom navigation"}>
        <button className={activePage === "battlefields" ? "active" : ""} onClick={() => closeAnd(() => onNavigate("battlefields"))}><Crosshair size={17} /><span>{labels.review}</span><b>{history.reviewQueueCount}</b></button>
        <button className={activePage === settings.key ? "active" : ""} onClick={() => closeAnd(() => onNavigate(settings.key))}><SettingsIcon size={17} /><span>{settings.label}</span></button>
      </nav>
    </aside>
  </>;
}
