import { Settings, Sparkles, type LucideIcon } from "lucide-react";

export type SidebarNavItem = { key: string; label: string; icon: LucideIcon };

export function SidebarNav({ activePage, nav, automationLabel, onNavigate }: {
  activePage: string;
  nav: SidebarNavItem[];
  automationLabel: string;
  onNavigate: (page: string) => void;
}) {
  const mainNav = nav.filter((item) => item.key !== "settings");
  const settings = nav.find((item) => item.key === "settings") || { key: "settings", label: "Settings", icon: Settings };
  const SettingsIcon = settings.icon;
  return <aside className="premiumSidebar">
    <div className="premiumBrand"><div className="premiumBrandMark">IL</div><div><strong>InoLead</strong><span>Revenue intelligence OS</span></div></div>
    <button className="quickCommand" onClick={() => onNavigate("automation")} aria-label={automationLabel} title={automationLabel}><Sparkles size={17} /><span>{automationLabel}</span></button>
    <nav aria-label="Primary navigation">{mainNav.map(({ key, label, icon: Icon }) => <button key={key} className={activePage === key ? "active" : ""} onClick={() => onNavigate(key)} aria-label={label} aria-current={activePage === key ? "page" : undefined} title={label}><Icon size={18} /><span>{label}</span></button>)}</nav>
    <nav className="systemNav" aria-label="System navigation">
      <button className={activePage === settings.key ? "active" : ""} onClick={() => onNavigate(settings.key)} aria-label={settings.label} aria-current={activePage === settings.key ? "page" : undefined} title={settings.label}><SettingsIcon size={18} /><span>{settings.label}</span></button>
    </nav>
    <div className="sidebarFoot"><span className="systemPulse" /><div><strong>Local system</strong><small>Ready</small></div></div>
  </aside>;
}
