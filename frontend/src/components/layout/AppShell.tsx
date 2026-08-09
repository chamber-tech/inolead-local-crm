import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { Lang } from "../../types/lead";
import type { CommandAction } from "../../types/command";
import { SidebarNav } from "./SidebarNav";
import { TopCommandBar } from "./TopCommandBar";

export type ShellNavItem = { key: string; label: string; icon: LucideIcon };

export function AppShell({ page, nav, title, searchPlaceholder, languageLabel, languageTitle, lang, selectedBattlefieldId,
  onNavigate, onOpenBattlefield, onNewBattlefield, onToggleLanguage, onCommandAction, children }: {
  page: string;
  nav: ShellNavItem[];
  title: string;
  searchPlaceholder: string;
  languageLabel: string;
  languageTitle: string;
  lang: Lang;
  selectedBattlefieldId: number | null;
  onNavigate: (page: string) => void;
  onOpenBattlefield: (id: number) => void;
  onNewBattlefield: () => void;
  onToggleLanguage: () => void;
  onCommandAction: (action: CommandAction) => void;
  children: ReactNode;
}) {
  const activePage = page === "profile" || page === "companyProfile" || page === "companies" ? "leads" : page;
  return <div className="premiumShell">
    <SidebarNav activePage={activePage} selectedBattlefieldId={selectedBattlefieldId} nav={nav} lang={lang} onNavigate={onNavigate} onOpenBattlefield={onOpenBattlefield} onNewBattlefield={onNewBattlefield} />
    <div className="premiumWorkspace">
      <TopCommandBar title={title} searchPlaceholder={searchPlaceholder} languageLabel={languageLabel} languageTitle={languageTitle} onToggleLanguage={onToggleLanguage} onCommandAction={onCommandAction} battlefieldActive={page === "battlefieldWorkspace"} />
      <main>{children}</main>
    </div>
  </div>;
}
