import type { LucideIcon } from "lucide-react";
import { Settings, Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import { CommandBar } from "./CommandBar";
import type { CommandAction } from "../../types/command";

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
  const mainNav = nav.filter((item) => item.key !== "settings");
  const settingsItem = nav.find((item) => item.key === "settings") || { key: "settings", label: "Settings", icon: Settings };
  const SettingsIcon = settingsItem.icon;
  const AutomationIcon = Sparkles;
  return <div className="premiumShell">
    <aside className="premiumSidebar">
      <div className="premiumBrand"><div className="premiumBrandMark">IL</div><div><strong>InoLead</strong><span>Local intelligence CRM</span></div></div>
      <button className="quickCommand" onClick={() => onNavigate("automation")} aria-label={automationLabel} title={automationLabel}><AutomationIcon size={17} /><span>{automationLabel}</span></button>
      <nav aria-label="Primary navigation">{mainNav.map(({ key, label, icon: Icon }) => <button key={key} className={activePage === key ? "active" : ""} onClick={() => onNavigate(key)} aria-label={label} aria-current={activePage === key ? "page" : undefined} title={label}><Icon size={18} /><span>{label}</span></button>)}</nav>
      <nav className="systemNav" aria-label="System navigation">
        <button className={activePage === settingsItem.key ? "active" : ""} onClick={() => onNavigate(settingsItem.key)} aria-label={settingsItem.label} aria-current={activePage === settingsItem.key ? "page" : undefined} title={settingsItem.label}><SettingsIcon size={18} /><span>{settingsItem.label}</span></button>
      </nav>
      <div className="sidebarFoot"><span className="systemPulse" /><div><strong>Local system</strong><small>Ready</small></div></div>
    </aside>
    <div className="premiumWorkspace">
      <CommandBar title={title} searchPlaceholder={searchPlaceholder} languageLabel={languageLabel} languageTitle={languageTitle} onToggleLanguage={onToggleLanguage} onCommandAction={onCommandAction} />
      <main>{children}</main>
    </div>
  </div>;
}
