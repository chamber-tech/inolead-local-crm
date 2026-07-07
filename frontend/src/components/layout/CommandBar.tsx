import { Bell, Bot, Languages, Search, Settings } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { commandApi } from "../../api/command.api";
import { AskInoLeadPanel, GlobalCommandPalette, NotificationCenter } from "../command";
import { GlassModal, SideDrawer } from "../ui";
import type { CommandAction } from "../../types/command";

export function CommandBar({ workspace, title, searchPlaceholder, languageLabel, onToggleLanguage, onCommandAction }: {
  workspace: string;
  title: string;
  searchPlaceholder: string;
  languageLabel: string;
  onToggleLanguage: () => void;
  onCommandAction: (action: CommandAction) => void;
}) {
  const [panel, setPanel] = useState<"search" | "ask" | "notifications" | null>(null);
  const [search, setSearch] = useState("");
  const [notificationCount, setNotificationCount] = useState(0);
  const closingRef = useRef(false);
  const closingTimerRef = useRef<number | null>(null);

  const closePanel = useCallback(() => {
    closingRef.current = true;
    setPanel(null);
    if (closingTimerRef.current) window.clearTimeout(closingTimerRef.current);
    closingTimerRef.current = window.setTimeout(() => {
      closingRef.current = false;
      closingTimerRef.current = null;
    }, 300);
  }, []);

  useEffect(() => {
    commandApi.notifications().then((data) => setNotificationCount(data.unread)).catch(() => setNotificationCount(0));
    const handleKey = (event: KeyboardEvent) => {
      const target = event.target;
      const isTextEntryTarget = target instanceof HTMLInputElement
        || target instanceof HTMLTextAreaElement
        || target instanceof HTMLSelectElement
        || (target instanceof HTMLElement && target.isContentEditable);
      if (event.key === "/" && !isTextEntryTarget) {
        event.preventDefault();
        setPanel("search");
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("keydown", handleKey);
      if (closingTimerRef.current) window.clearTimeout(closingTimerRef.current);
    };
  }, []);

  const runAction = (action: CommandAction) => {
    onCommandAction(action);
    if (action.type !== "copy_summary") closePanel();
  };

  return <header className="commandBar">
    <div className="commandContext"><span className="uiEyebrow">{workspace}</span><strong>{title}</strong></div>
    <div className="globalCommandInput" onClick={() => setPanel("search")}>
      <Search size={16} aria-hidden="true" />
      <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} onFocus={() => { if (!closingRef.current) setPanel("search"); }} placeholder={searchPlaceholder} aria-label={searchPlaceholder} />
      <kbd>/</kbd>
    </div>
    <div className="commandTools">
      <button className="askInoLead" aria-label="Ask InoLead" title="Ask InoLead" onClick={() => setPanel("ask")}><Bot size={17} /><span>Ask InoLead</span></button>
      <button className="iconButton riskIndicator" aria-label="Notifications and risks" title="Notifications and risks" onClick={() => setPanel("notifications")}><Bell size={17} />{notificationCount > 0 && <i />}</button>
      <button className="languageButton" onClick={onToggleLanguage} aria-label={`Switch language. Current: ${languageLabel}`} title={`Switch language. Current: ${languageLabel}`}><Languages size={17} />{languageLabel}</button>
      <button className="userMenuButton" aria-label="User and settings menu" title="User and settings menu"><span>IL</span><Settings size={15} /></button>
    </div>
    <GlassModal open={panel === "search"} onClose={closePanel} title="Global Search" summary="Local CRM search. No AI runs while typing." className="commandPaletteModal">
      <GlobalCommandPalette initialQuery={search} onAction={runAction} />
    </GlassModal>
    <SideDrawer open={panel === "ask"} onClose={closePanel} title="Ask InoLead" summary="Read-only operational assistant." className="commandDrawer">
      <AskInoLeadPanel onAction={runAction} />
    </SideDrawer>
    <SideDrawer open={panel === "notifications"} onClose={closePanel} title="Notifications" summary="Actionable local alerts." className="commandDrawer notificationDrawer">
      <NotificationCenter onAction={runAction} />
    </SideDrawer>
  </header>;
}
