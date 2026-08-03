import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { CommandAction } from "../../types/command";
import { SidebarNav } from "./SidebarNav";
import { TopCommandBar } from "./TopCommandBar";

export type ShellNavItem = { key: string; label: string; icon: LucideIcon };

export function AppShell({ page, nav, title, searchPlaceholder, languageLabel, languageTitle, automationLabel = "Lead Automation", onNavigate, onToggleLanguage, onCommandAction, children }: {
  page: string;
  nav: ShellNavItem[];
  title: string;
  searchPlaceholder: string;
  languageLabel: string;
  languageTitle: string;
  automationLabel?: string;
  onNavigate: (page: string) => void;
  onToggleLanguage: () => void;
  onCommandAction: (action: CommandAction) => void;
  children: ReactNode;
}) {
  const activePage = page === "profile" ? "leads" : page === "companyProfile" ? "companies" : page;
  return <div className="premiumShell">
    <SidebarNav activePage={activePage} nav={nav} automationLabel={automationLabel} onNavigate={onNavigate} />
    <div className="premiumWorkspace">
      <TopCommandBar title={title} searchPlaceholder={searchPlaceholder} languageLabel={languageLabel} languageTitle={languageTitle} onToggleLanguage={onToggleLanguage} onCommandAction={onCommandAction} />
      <main>{children}</main>
    </div>
  </div>;
}
