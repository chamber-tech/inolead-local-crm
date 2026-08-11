import { lazy, Suspense, useEffect, useState } from "react";
import { CalendarCheck2, ContactRound, ShieldCheck, Settings } from "lucide-react";
import type { Lang } from "../types/lead";
import type { CommandAction } from "../types/command";
import type { ProposalStudioTarget } from "../pages/ProposalStudioPage";
import type { TodayDestination } from "../types/today";
import { AppShell } from "../components/layout";
import { EntityContextHost, EntityContextPage } from "../components/entity-context";
import { NewBattlefieldOverlay } from "../components/new-battlefield";
import type { IntakeSource } from "../types/newBattlefield";
import type { EntityContextReviewItem, EntityContextTarget } from "../types/entityContext";
import {
  AddLead,
  copy,
  EmailsPage,
  LeadList,
  SyncLogs
} from "../pages/legacy-pages";

const TodayPage = lazy(() => import("../pages/TodayPage").then(m => ({ default: m.TodayPage })));
const DirectoryPage = lazy(() => import("../pages/DirectoryPage").then(m => ({ default: m.DirectoryPage })));
const LeadAutomationPage = lazy(() => import("../pages/LeadAutomationPage").then(m => ({ default: m.LeadAutomationPage })));
const ConversationWorkspacePage = lazy(() => import("../pages/ConversationWorkspacePage").then(m => ({ default: m.ConversationWorkspacePage })));
const MeetingsWorkspacePage = lazy(() => import("../pages/MeetingsWorkspacePage").then(m => ({ default: m.MeetingsWorkspacePage })));
const ProposalStudioPage = lazy(() => import("../pages/ProposalStudioPage").then(m => ({ default: m.ProposalStudioPage })));
const SettingsHealthPage = lazy(() => import("../pages/SettingsHealthPage").then(m => ({ default: m.SettingsHealthPage })));
const AuditReprocessingPage = lazy(() => import("../pages/AuditReprocessingPage").then(m => ({ default: m.AuditReprocessingPage })));
const BattleFieldsPage = lazy(() => import("../pages/BattleFieldsPage").then(m => ({ default: m.BattleFieldsPage })));
const BattleFieldWorkspacePage = lazy(() => import("../pages/BattleFieldWorkspacePage").then(m => ({ default: m.BattleFieldWorkspacePage })));

export default function App() {
  const [page, setPage] = useState(() => localStorage.getItem("inolead-page") || "dashboard");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selectedCompanyId, setSelectedCompanyId] = useState<number | null>(null);
  const [conversationTarget, setConversationTarget] = useState<{ leadId: number; intent: "reply" | "followUp" | "viewConversation" } | null>(null);
  const [automationTarget, setAutomationTarget] = useState<{ leadId?: number | null } | null>(null);
  const [proposalTarget, setProposalTarget] = useState<ProposalStudioTarget | null>(null);
  const [selectedBattlefieldId, setSelectedBattlefieldId] = useState<number | null>(() => {
    const value = Number(localStorage.getItem("inolead-battlefield-id"));
    return Number.isInteger(value) && value > 0 ? value : null;
  });
  const [battlefieldFocus, setBattlefieldFocus] = useState<Extract<TodayDestination, { kind: "battlefield" }>["focus"]>();
  const [reviewFocus, setReviewFocus] = useState<{ kind: "mapping" | "audit"; id: number } | null>(null);
  const [directoryMode, setDirectoryMode] = useState<"all" | "people" | "companies">(() => localStorage.getItem("inolead-page") === "companies" ? "companies" : "all");
  const [entityContextStack, setEntityContextStack] = useState<EntityContextTarget[]>([]);
  const [newBattlefieldEntry, setNewBattlefieldEntry] = useState<{ source?: IntakeSource; leadId?: number } | null>(null);
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem("inolead-lang") as Lang) || "fa");
  const t = copy[lang];

  useEffect(() => {
    localStorage.setItem("inolead-lang", lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "fa" ? "rtl" : "ltr";
  }, [lang]);

  useEffect(() => localStorage.setItem("inolead-page", page === "profile" ? "leads" : page === "companyProfile" ? "companies" : page), [page]);
  useEffect(() => {
    if (selectedBattlefieldId) localStorage.setItem("inolead-battlefield-id", String(selectedBattlefieldId));
    else localStorage.removeItem("inolead-battlefield-id");
  }, [selectedBattlefieldId]);
  useEffect(() => {
    if (page === "battlefieldWorkspace" && !selectedBattlefieldId) setPage("battlefields");
  }, [page, selectedBattlefieldId]);

  const nav = [
    ["dashboard", lang === "fa" ? "امروز" : "Today", CalendarCheck2],
    ["leads", lang === "fa" ? "دایرکتوری" : "Directory", ContactRound],
    ["battlefields", lang === "fa" ? "مرکز بازبینی" : "Review Center", ShieldCheck],
    ["settings", t.nav.settings, Settings]
  ] as const;
  const openLead = (id: number) => { setSelectedId(id); setPage("profile"); };
  const openCompany = (id: number, _discovery = false) => { setSelectedCompanyId(id); setPage("companyProfile"); };
  const openPersonContext = (id: number) => setEntityContextStack([{ kind: "person", id }]);
  const openCompanyContext = (id: number) => setEntityContextStack([{ kind: "company", id }]);
  const openConversation = (leadId: number, intent: "reply" | "followUp" | "viewConversation" = "viewConversation") => { setConversationTarget({ leadId, intent }); setPage("conversations"); };
  const openAutomation = (leadId?: number | null) => { setAutomationTarget({ leadId }); setPage("automation"); };
  const openNewBattlefield = (source: IntakeSource = "blank", leadId?: number) => {
    setEntityContextStack([]);
    setNewBattlefieldEntry({ source, leadId });
  };
  const openProposal = (target?: ProposalStudioTarget | null) => { setProposalTarget(target || null); setPage("proposals"); };
  const openBattlefieldWorkspace = (id: number, focus?: Extract<TodayDestination, { kind: "battlefield" }>["focus"]) => {
    setSelectedBattlefieldId(id); setBattlefieldFocus(focus); setPage("battlefieldWorkspace");
  };
  const openTodayDestination = (destination: TodayDestination) => {
    if (destination.kind === "battlefield") return openBattlefieldWorkspace(destination.battlefieldId, destination.focus);
    setReviewFocus({ kind: destination.reviewKind, id: destination.reviewId });
    setPage("battlefields");
  };
  const openDirectoryReview = (item: { kind: "mapping" | "audit"; id: number }) => { setReviewFocus(item); setPage("battlefields"); };
  const openContextReview = (item: EntityContextReviewItem) => { setEntityContextStack([]); openDirectoryReview(item); };
  const openContextBattlefield = (id: number) => { setEntityContextStack([]); openBattlefieldWorkspace(id); };
  const navigate = (next: string) => {
    if (next === "automation") return openAutomation(null);
    if (next === "proposals") return openProposal(null);
    if (next === "leads") setDirectoryMode("all");
    if (next === "companies") setDirectoryMode("companies");
    setPage(next);
  };
  const handleCommandAction = (action: CommandAction) => {
    if (action.type === "copy_summary" && action.summary) {
      navigator.clipboard?.writeText(action.summary);
      return;
    }
    if (action.entityType === "battlefield" && action.entityId) return openBattlefieldWorkspace(action.entityId);
    if (action.entityType === "lead" && action.entityId) return openLead(action.entityId);
    if (action.entityType === "company" && action.entityId) return openCompany(action.entityId);
    if (action.page === "profile" && action.entityId) return openLead(action.entityId);
    if (action.page === "companyProfile" && action.entityId) return openCompany(action.entityId);
    if (action.page === "automation") return openAutomation(action.entityType === "lead" ? action.entityId : undefined);
    if (action.page) setPage(action.page);
  };
  const hiddenPageTitles: Record<string, string> = {
    automation: t.nav.automation,
    archived: t.nav.archived,
    emails: t.nav.emails,
    audit: lang === "fa" ? "ممیزی" : "Audit",
    logs: t.nav.logs,
    companies: lang === "fa" ? "شرکت‌ها" : "Companies"
  };
  const pageTitle = page === "profile" ? (lang === "fa" ? "پروفایل لید" : "Lead Profile")
    : page === "companyProfile" ? (lang === "fa" ? "پروفایل شرکت" : "Company Profile")
    : page === "battlefieldWorkspace" ? (lang === "fa" ? "فضای عملیاتی BattleField" : "BattleField Workspace")
      : nav.find(([key]) => key === page)?.[1] || hiddenPageTitles[page] || t.nav.leads;

  return <AppShell
    page={page}
    nav={nav.map(([key, label, icon]) => ({ key, label, icon }))}
    title={pageTitle}
    searchPlaceholder={lang === "fa" ? "جست‌وجوی BattleField، افراد، شرکت‌ها و فرصت‌ها…" : "Search BattleFields, people, companies, and opportunities…"}
    lang={lang}
    selectedBattlefieldId={selectedBattlefieldId}
    languageLabel={lang === "fa" ? "FA" : "EN"}
    languageTitle={lang === "fa" ? "Switch to English" : "Switch to Persian"}
    onNavigate={navigate}
    onOpenBattlefield={openBattlefieldWorkspace}
    onNewBattlefield={() => openNewBattlefield("blank")}
    onToggleLanguage={() => setLang(lang === "fa" ? "en" : "fa")}
    onCommandAction={handleCommandAction}
  >
        <Suspense fallback={<div className="page-fallback" />}>
        {page === "dashboard" && <TodayPage lang={lang} onOpen={openTodayDestination} />}
        {page === "add" && <AddLead t={t} onOpen={openLead} />}
        {page === "automation" && <LeadAutomationPage onOpenLead={openLead} onNavigate={setPage} initialLeadId={automationTarget?.leadId} />}
        {(page === "leads" || page === "companies") && <DirectoryPage lang={lang} initialMode={page === "companies" ? "companies" : directoryMode} onOpenPerson={openPersonContext} onOpenCompany={openCompanyContext} onOpenBattlefield={openBattlefieldWorkspace} onOpenReview={openDirectoryReview} onNewBattlefield={()=>openNewBattlefield("blank")} />}
        {page === "battlefields" && <BattleFieldsPage lang={lang} initialReview={reviewFocus} onReviewConsumed={() => setReviewFocus(null)} onOpenLead={openLead} onOpenCompany={(id) => openCompany(id)} onNavigate={setPage} onOpenConversation={openConversation} onOpenWorkspace={openBattlefieldWorkspace} />}
        {page === "battlefieldWorkspace" && selectedBattlefieldId && <BattleFieldWorkspacePage battlefieldId={selectedBattlefieldId} initialFocus={battlefieldFocus} onFocusConsumed={() => setBattlefieldFocus(undefined)} lang={lang} onBack={() => setPage("battlefields")} onOpenWorkspace={openBattlefieldWorkspace} onOpenLead={openPersonContext} onOpenCompany={openCompanyContext} onOpenConversation={openConversation} onOpenMeetings={() => setPage("meetings")} onOpenArtifact={openProposal} onNewBattlefield={openNewBattlefield} />}
        {page === "archived" && <LeadList t={t} title={t.pages.archiveTitle} subtitle={t.pages.archiveSub} view="archived" onOpen={openLead} />}
        {page === "meetings" && <MeetingsWorkspacePage onOpenLead={openLead} onOpenCompany={(id)=>openCompany(id)} onNavigate={setPage} onOpenProposals={openProposal} />}
        {page === "conversations" && <ConversationWorkspacePage onOpenLead={openLead} onOpenCompany={(id)=>openCompany(id)} onNavigate={setPage} onOpenProposals={openProposal} initialLeadId={conversationTarget?.leadId} initialIntent={conversationTarget?.intent} />}
        {page === "proposals" && <ProposalStudioPage onOpenLead={openLead} onOpenCompany={(id)=>openCompany(id)} initialTarget={proposalTarget} />}
        {page === "emails" && <EmailsPage t={t} lang={lang} />}
        {page === "settings" && <SettingsHealthPage onNavigate={setPage} />}
        {page === "audit" && <AuditReprocessingPage onOpenLead={openLead} onOpenCompany={(id) => openCompany(id)} onNavigate={setPage} onOpenConversation={openConversation} />}
        {page === "logs" && <SyncLogs t={t} />}
        {page === "profile" && selectedId && <EntityContextPage target={{ kind: "person", id: selectedId }} lang={lang} onTarget={(target) => target.kind === "person" ? openLead(target.id) : openCompany(target.id)} onOpenBattlefield={openBattlefieldWorkspace} onOpenReview={openDirectoryReview} />}
        {page === "companyProfile" && selectedCompanyId && <EntityContextPage target={{ kind: "company", id: selectedCompanyId }} lang={lang} onTarget={(target) => target.kind === "person" ? openLead(target.id) : openCompany(target.id)} onOpenBattlefield={openBattlefieldWorkspace} onOpenReview={openDirectoryReview} />}
        </Suspense>
        <EntityContextHost stack={entityContextStack} lang={lang} onStack={setEntityContextStack} onClose={() => setEntityContextStack([])} onOpenBattlefield={openContextBattlefield} onOpenReview={openContextReview} />
        <NewBattlefieldOverlay entry={newBattlefieldEntry} lang={lang} onClose={()=>setNewBattlefieldEntry(null)} onCreated={(id)=>{setNewBattlefieldEntry(null);openBattlefieldWorkspace(id);}} />
  </AppShell>;
}
