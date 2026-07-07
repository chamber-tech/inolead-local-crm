import React, { useEffect, useMemo, useState } from "react";
import {
  Archive,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock3,
  Clipboard,
  Database,
  ExternalLink,
  FileDown,
  FileText,
  FileUp,
  Gauge,
  Inbox,
  Languages,
  Linkedin,
  List,
  Mail,
  MailCheck,
  MapPin,
  MessageSquare,
  MoreVertical,
  Plus,
  Phone,
  RefreshCw,
  Save,
  Search,
  Settings,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  UserRound,
  Zap,
  Users
} from "lucide-react";
import { api } from "../api/client";
import type { Lang, Lead } from "../types/lead";
import { GlassModal } from "../components/ui";

export type Copy = typeof copy.fa;

export const copy = {
  fa: {
    appName: "InoLead",
    appSub: "Local CRM",
    workspace: "Pipeline Workspace",
    goodMorning: "صبح بخیر، Hamid.",
    askAnything: "هر چیزی درباره لیدها، پیگیری‌ها یا جلسات بپرس...",
    search: "جستجو در لیدها",
    language: "English",
    open: "بازکردن",
    save: "ذخیره",
    saved: "ذخیره شد",
    edit: "ویرایش",
    copy: "کپی",
    loading: "در حال بارگذاری...",
    notSet: "ثبت نشده",
    noRows: "داده‌ای برای نمایش نیست",
    nav: {
      dashboard: "داشبورد",
      add: "افزودن لید",
      automation: "اتومیشن لید",
      leads: "همه لیدها",
      notSent: "ارسال‌نشده",
      followups: "پیگیری‌ها",
      archived: "آرشیو / پرورش",
      meetings: "جلسات",
      emails: "ایمیل‌ها",
      settings: "تنظیمات",
      logs: "Sync Logs"
    },
    dashboard: {
      title: "داشبورد",
      subtitle: "نمای عملیاتی لیدها، پیام‌ها و جلسات",
      total: "کل لیدها",
      sent: "ارسال‌شده",
      notSent: "ارسال‌نشده",
      replied: "پاسخ‌داده",
      overdue: "پیگیری معوق",
      archived: "آرشیو",
      responseRate: "نرخ پاسخ",
      meetingRate: "تبدیل به جلسه",
      priority: "توزیع اولویت",
      actions: "اقدام‌های اولویت‌دار",
      today: "پیگیری‌های امروز",
      meetings: "جلسات آینده"
    },
    pages: {
      addTitle: "افزودن لید",
      addSub: "ورود از PDF لینکدین و بازبینی تحلیل",
      automationTitle: "اتومیشن لید",
      automationSub: "PDF، سرچ بیرون از لینکدین، P3، B3، فرصت همکاری و پیام",
      allTitle: "همه لیدها",
      allSub: "نمای CRM با اولویت، وضعیت ارسال و همگام‌سازی",
      notSentTitle: "ارسال‌نشده",
      notSentSub: "لیدهای فعال بدون تاریخ ارسال پیام",
      followTitle: "پیگیری‌ها",
      followSub: "لیدهای دارای پیام اولیه و موعد پیگیری رسیده",
      archiveTitle: "آرشیو / پرورش",
      archiveSub: "لیدهای جداشده برای تصمیم‌های بعدی",
      meetingsTitle: "جلسات",
      meetingsSub: "تقویم، دعوت و Google Meet",
      emailsTitle: "ایمیل‌ها",
      emailsSub: "Inbox و ارسال ایمیل از Gmail متصل‌شده",
      profileSub: "پروفایل کامل لید",
      settingsTitle: "تنظیمات",
      settingsSub: "Google Sheets، OAuth و همگام‌سازی",
      logsTitle: "گزارش همگام‌سازی",
      logsSub: "آخرین عملیات‌ها و خطاها"
    },
    actions: {
      uploadPdf: "ورود از PDF",
      startAutomation: "شروع اتومیشن",
      buildB3: "ساخت B3",
      findOpportunities: "فرصت‌های همکاری",
      generateOutreach: "نوشتن پیام",
      extractedText: "متن استخراج‌شده",
      saveLead: "ذخیره لید",
      markSent: "ثبت ارسال",
      markReplied: "ثبت پاسخ",
      archive: "آرشیو",
      restore: "بازگردانی",
      generateFollowup: "تولید پیگیری",
      createMeeting: "ساخت جلسه",
      connectOAuth: "اتصال OAuth",
      reconnectGoogle: "اتصال دوباره گوگل",
      testSheet: "تست شیت",
      pullSheet: "دریافت از شیت",
      pushSheet: "ارسال تغییرات",
      testCalendar: "تست کلندر"
    },
    fields: {
      name: "نام",
      company: "شرکت",
      jobTitle: "نقش",
      location: "موقعیت",
      linkedinUrl: "LinkedIn URL",
      email: "ایمیل",
      phone: "تلفن",
      priorityScore: "امتیاز",
      priorityLevel: "اولویت",
      contactCategory: "دسته",
      messageType: "نوع پیام",
      platform: "پلتفرم",
      priorityAction: "اقدام",
      dateMsgSent: "تاریخ ارسال",
      dateToFollowup: "تاریخ پیگیری",
      answer: "پاسخ",
      msg: "پیام",
      spreadsheet: "Spreadsheet ID یا URL",
      sheetName: "نام تب پایین Google Sheet",
      syncMode: "حالت Sync",
      lead: "لید",
      start: "زمان شروع",
      duration: "مدت",
      meet: "Google Meet",
      notes: "یادداشت"
    },
    table: {
      lead: "لید",
      company: "شرکت",
      priority: "اولویت",
      sent: "ارسال",
      followup: "پیگیری",
      status: "وضعیت",
      action: "عملیات"
    },
    status: {
      backendOn: "سرور محلی روشن است",
      backendOff: "سرور محلی در دسترس نیست",
      oauthOn: "OAuth گوگل تنظیم شده است",
      oauthOff: "OAuth گوگل تنظیم نشده است",
      tokenOn: "اتصال گوگل تایید شده است",
      tokenOff: "اتصال گوگل هنوز تایید نشده است",
      account: "اکانت متصل‌شده",
      notSent: "ارسال نشده",
      synced: "Sync"
    },
    messages: {
      extracting: "در حال استخراج متن PDF...",
      analyzing: "در حال تحلیل با Gemini...",
      saving: "در حال ذخیره...",
      duplicate: "لید مشابه پیدا شد. با این حال به عنوان لید جدید ذخیره شود؟",
      duplicatePanel: "لید مشابه پیدا شد. پروفایل موجود را بررسی کنید یا ادامه دهید.",
      oauthOpened: "صفحه اتصال گوگل باز شد.",
      reconnecting: "اتصال قبلی حذف شد. صفحه OAuth جدید باز شد.",
      sheetOk: "اتصال شیت موفق بود",
      localServerDown: "اتصال به سرور محلی برقرار نشد. بک‌اند باید روی http://127.0.0.1:4100 روشن باشد."
    },
    email: {
      inbox: "Inbox",
      compose: "ارسال ایمیل",
      refresh: "به‌روزرسانی ایمیل‌ها",
      to: "گیرنده",
      cc: "CC",
      bcc: "BCC",
      subject: "موضوع",
      body: "متن ایمیل",
      send: "ارسال ایمیل",
      sent: "ایمیل ارسال شد",
      confirm: "این ایمیل از Gmail متصل‌شده ارسال شود؟"
    },
    calendar: {
      googleEvents: "رویدادهای Google Calendar",
      crmMeetings: "جلسات ثبت‌شده در CRM",
      refresh: "به‌روزرسانی کلندر",
      openMeet: "باز کردن Meet",
      openCalendar: "باز کردن در Calendar",
      attendees: "دعوت‌شده‌ها"
    },
    automation: {
      steps: ["PDF و سرچ", "بازبینی P3", "B3", "فرصت و پیام"],
      p3Snapshot: "P3 Snapshot",
      p3Card: "P3 Card",
      b3Snapshot: "B3 Snapshot",
      b3Card: "B3 Card",
      evidence: "شواهد بیرونی",
      queries: "Queryهای سرچ",
      opportunities: "گزینه‌های همکاری",
      selected: "انتخاب‌شده",
      outreach: "پیام پیشنهادی",
      noEmail: "این لید ایمیل ندارد",
      noWhatsapp: "این لید واتساپ ندارد",
      noInternalNote: "یادداشت داخلی ساخته نشده",
      saveReady: "ذخیره به عنوان لید",
      updateReady: "ذخیره روی لید موجود",
      existingLead: "لید موجود",
      chooseExisting: "انتخاب لید موجود",
      loadExisting: "شروع برای لید موجود",
      newFromPdf: "لید جدید از PDF",
      existingLoaded: "لید موجود برای اتومیشن آماده شد",
      previous: "مرحله قبل",
      cancel: "لغو / شروع دوباره",
      searching: "در حال استخراج، سرچ و ساخت P3...",
      b3Busy: "در حال ساخت B3...",
      opportunityBusy: "در حال تحلیل فرصت‌ها...",
      outreachBusy: "در حال نوشتن پیام..."
    }
  },
  en: {
    appName: "InoLead",
    appSub: "Local CRM",
    workspace: "Pipeline Workspace",
    goodMorning: "Good morning, Hamid.",
    askAnything: "Ask anything about leads, follow-ups, or meetings...",
    search: "Search leads",
    language: "فارسی",
    open: "Open",
    save: "Save",
    saved: "Saved",
    edit: "Edit",
    copy: "Copy",
    loading: "Loading...",
    notSet: "Not set",
    noRows: "No records to show",
    nav: {
      dashboard: "Dashboard",
      add: "Add Lead",
      automation: "Lead Automation",
      leads: "All Leads",
      notSent: "Not Sent",
      followups: "Follow-ups",
      archived: "Archive / Nurture",
      meetings: "Meetings",
      emails: "Emails",
      settings: "Settings",
      logs: "Sync Logs"
    },
    dashboard: {
      title: "Dashboard",
      subtitle: "Operational view of leads, messages, and meetings",
      total: "Total leads",
      sent: "Sent",
      notSent: "Not sent",
      replied: "Replied",
      overdue: "Overdue",
      archived: "Archived",
      responseRate: "Response rate",
      meetingRate: "Meeting rate",
      priority: "Priority Distribution",
      actions: "Top Priority Actions",
      today: "Today Follow-ups",
      meetings: "Upcoming Meetings"
    },
    pages: {
      addTitle: "Add Lead",
      addSub: "LinkedIn PDF import and analysis review",
      automationTitle: "Lead Automation",
      automationSub: "PDF, non-LinkedIn search, P3, B3, collaboration fit, and outreach",
      allTitle: "All Leads",
      allSub: "CRM view with priority, outreach, and sync status",
      notSentTitle: "Not Sent",
      notSentSub: "Active leads without a message sent date",
      followTitle: "Follow-ups",
      followSub: "Sent leads with due follow-up dates",
      archiveTitle: "Archive / Nurture",
      archiveSub: "Separated leads for later decisions",
      meetingsTitle: "Meetings",
      meetingsSub: "Calendar, invitations, and Google Meet",
      emailsTitle: "Emails",
      emailsSub: "Inbox and sending from connected Gmail",
      profileSub: "Full lead profile",
      settingsTitle: "Settings",
      settingsSub: "Google Sheets, OAuth, and sync",
      logsTitle: "Sync Logs",
      logsSub: "Recent operations and errors"
    },
    actions: {
      uploadPdf: "PDF Import",
      startAutomation: "Start Automation",
      buildB3: "Build B3",
      findOpportunities: "Find Opportunities",
      generateOutreach: "Write Message",
      extractedText: "Extracted Text",
      saveLead: "Save Lead",
      markSent: "Mark Sent",
      markReplied: "Mark Replied",
      archive: "Archive",
      restore: "Restore",
      generateFollowup: "Generate",
      createMeeting: "Create Meeting",
      connectOAuth: "Connect OAuth",
      reconnectGoogle: "Reconnect Google",
      testSheet: "Test Sheet",
      pullSheet: "Pull Sheet",
      pushSheet: "Push Changes",
      testCalendar: "Test Calendar"
    },
    fields: {
      name: "Name",
      company: "Company",
      jobTitle: "Role",
      location: "Location",
      linkedinUrl: "LinkedIn URL",
      email: "Email",
      phone: "Phone",
      priorityScore: "Score",
      priorityLevel: "Priority",
      contactCategory: "Category",
      messageType: "Message Type",
      platform: "Platform",
      priorityAction: "Action",
      dateMsgSent: "Sent Date",
      dateToFollowup: "Follow-up Date",
      answer: "Answer",
      msg: "Message",
      spreadsheet: "Spreadsheet ID or URL",
      sheetName: "Google Sheet tab name",
      syncMode: "Sync mode",
      lead: "Lead",
      start: "Start time",
      duration: "Duration",
      meet: "Google Meet",
      notes: "Notes"
    },
    table: {
      lead: "Lead",
      company: "Company",
      priority: "Priority",
      sent: "Sent",
      followup: "Follow-up",
      status: "Status",
      action: "Action"
    },
    status: {
      backendOn: "Local server is online",
      backendOff: "Local server is unavailable",
      oauthOn: "Google OAuth is configured",
      oauthOff: "Google OAuth is not configured",
      tokenOn: "Google connection is authorized",
      tokenOff: "Google connection is not authorized yet",
      account: "Connected account",
      notSent: "Not sent",
      synced: "Sync"
    },
    messages: {
      extracting: "Extracting PDF text...",
      analyzing: "Analyzing with Gemini...",
      saving: "Saving...",
      duplicate: "A similar lead exists. Continue as a new lead?",
      duplicatePanel: "A similar lead exists. Review the existing profile or continue.",
      oauthOpened: "Google OAuth page opened.",
      reconnecting: "Previous connection removed. A fresh OAuth page opened.",
      sheetOk: "Sheet connection succeeded",
      localServerDown: "Could not connect to the local server. Backend must run on http://127.0.0.1:4100."
    },
    email: {
      inbox: "Inbox",
      compose: "Compose",
      refresh: "Refresh emails",
      to: "To",
      cc: "CC",
      bcc: "BCC",
      subject: "Subject",
      body: "Email body",
      send: "Send email",
      sent: "Email sent",
      confirm: "Send this email from the connected Gmail account?"
    },
    calendar: {
      googleEvents: "Google Calendar Events",
      crmMeetings: "CRM Meetings",
      refresh: "Refresh Calendar",
      openMeet: "Open Meet",
      openCalendar: "Open in Calendar",
      attendees: "Attendees"
    },
    automation: {
      steps: ["PDF & Search", "P3 Review", "B3", "Fit & Message"],
      p3Snapshot: "P3 Snapshot",
      p3Card: "P3 Card",
      b3Snapshot: "B3 Snapshot",
      b3Card: "B3 Card",
      evidence: "External Evidence",
      queries: "Search Queries",
      opportunities: "Collaboration Options",
      selected: "Selected",
      outreach: "Suggested Outreach",
      noEmail: "This lead has no email",
      noWhatsapp: "This lead has no WhatsApp",
      noInternalNote: "No internal note was generated",
      saveReady: "Save as Lead",
      updateReady: "Update Existing Lead",
      existingLead: "Existing Lead",
      chooseExisting: "Choose existing lead",
      loadExisting: "Start for Existing Lead",
      newFromPdf: "New Lead from PDF",
      existingLoaded: "Existing lead is ready for automation",
      previous: "Previous Step",
      cancel: "Cancel / Restart",
      searching: "Extracting, searching, and building P3...",
      b3Busy: "Building B3...",
      opportunityBusy: "Analyzing opportunities...",
      outreachBusy: "Writing message..."
    }
  }
};

const emptyLead: Lead = {
  name: "",
  platform: "LinkedIn",
  messageType: "LinkedIn",
  priorityLevel: "P2",
  msg: ""
};

export function Dashboard({ t, lang, onOpen, onNavigate }: { t: Copy; lang: Lang; onOpen: (id: number) => void; onNavigate: (page: string) => void }) {
  const [data, setData] = useState<any>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const refresh = () => {
    api("/dashboard").then(setData);
    api("/leads").then(setLeads);
  };
  useEffect(() => { refresh(); }, []);
  if (!data) return <Panel title={t.dashboard.title}>{t.loading}</Panel>;

  const groups = groupLeadsByStage(leads);
  const hotLeads = leads
    .filter((lead) => lead.status !== "archived")
    .sort((a, b) => (b.priorityScore || 0) - (a.priorityScore || 0))
    .slice(0, 6);
  const actionLeads = leads.filter((lead) => ["new", "ready", "followup"].includes(leadGroupKey(lead))).slice(0, 6);

  return (
    <>
      <section className="commandHero">
        <div>
          <span className="eyebrow">{t.workspace}</span>
          <h1>{t.dashboard.title}</h1>
          <p>{t.dashboard.subtitle}</p>
        </div>
        <div className="commandActions">
          <button className="primary" onClick={() => onNavigate("leads")}><Users size={16} /> {t.nav.leads}</button>
          <button onClick={() => onNavigate("automation")}><Sparkles size={16} /> {t.nav.automation}</button>
        </div>
      </section>

      <section className="dashboardBoard">
        <div className="pipelineMini">
          {groups.map((group) => (
            <button className={`miniStage ${group.tone}`} key={group.key} onClick={() => onNavigate("leads")}>
              <span>{group.title}</span>
              <strong>{group.items.length}</strong>
            </button>
          ))}
        </div>
        <div className="kpiStrip">
          <div><span>{t.dashboard.total}</span><b>{data.totalLeads}</b></div>
          <div><span>{t.dashboard.responseRate}</span><b>{data.responseRate}%</b></div>
          <div><span>{t.dashboard.meetingRate}</span><b>{data.meetingConversionRate}%</b></div>
          <div><span>{t.dashboard.overdue}</span><b>{data.followupOverdue}</b></div>
        </div>
      </section>

      <DashboardAssistant t={t} leads={leads} onOpen={onOpen} onRefresh={refresh} />

      <section className="dashboardGrid">
        <Panel title="Next actions">
          <div className="dashboardLeadList">
            {actionLeads.map((lead) => (
              <button key={lead.id} onClick={() => onOpen(lead.id!)}>
                <span>
                  <b>{lead.name}</b>
                  <small>{leadLifecycleStage(lead).next}</small>
                </span>
                <span className={`stageTag ${leadLifecycleStage(lead).tone}`}>{leadLifecycleStage(lead).label}</span>
              </button>
            ))}
            {!actionLeads.length && <div className="empty">{t.noRows}</div>}
          </div>
        </Panel>
        <Panel title="Hot leads">
          <div className="dashboardLeadList">
            {hotLeads.map((lead) => (
              <button key={lead.id} onClick={() => onOpen(lead.id!)}>
                <span>
                  <b>{lead.name}</b>
                  <small>{cleanPublicField(lead.company) || cleanPublicField(lead.jobTitle) || t.notSet}</small>
                </span>
                <PriorityBadge value={lead.priorityLevel} />
              </button>
            ))}
          </div>
        </Panel>
        <Panel title={t.dashboard.priority}>
          <div className="priorityBars">
            {data.priorityDistribution.map((p: any) => (
              <div className="priorityBar" key={p.level}>
                <span>{p.level}</span>
                <div><i style={{ width: `${Math.min(100, p.count * 12)}%` }} /></div>
                <b>{p.count}</b>
              </div>
            ))}
          </div>
        </Panel>
        <Panel title={t.dashboard.meetings}>
          <DataStack empty={t.noRows}>
            {data.upcomingMeetings.map((m: any) => (
              <div className="row" key={m.id}><span>{m.title}</span><b>{dateLocal(m.starts_at, lang)}</b></div>
            ))}
          </DataStack>
        </Panel>
      </section>
    </>
  );
}

function DashboardAssistant({
  t,
  leads,
  onOpen,
  onRefresh
}: {
  t: Copy;
  leads: Lead[];
  onOpen: (id: number) => void;
  onRefresh: () => void;
}) {
  const [prompt, setPrompt] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);

  async function runAssistant() {
    const text = prompt.trim();
    if (!text) return;
    setBusy(true);
    try {
      const lead = findLeadInText(leads, text);
      if (!lead?.id) {
        setAnswer("لید را دقیق پیدا نکردم. نام لید را داخل پیام بنویس، مثل: «برای Ammar پاسخ ثبت کن».");
        return;
      }
      if (/پاسخ|جواب|repl/i.test(text)) {
        const reply = text.split(/[:：]/).slice(1).join(":").trim() || "replied";
        await api(`/leads/${lead.id}/mark-replied`, { method: "POST", body: { answer: reply } });
        onRefresh();
        setAnswer(`پاسخ برای ${lead.name} ثبت شد و وضعیت لید به Replied تغییر کرد.`);
        return;
      }
      if (/ارسال|sent|send/i.test(text)) {
        await api(`/leads/${lead.id}/mark-sent`, { method: "POST", body: {} });
        onRefresh();
        setAnswer(`ارسال پیام برای ${lead.name} ثبت شد و لید وارد مرحله انتظار پاسخ شد.`);
        return;
      }
      if (/آرشیو|archive/i.test(text)) {
        await api(`/leads/${lead.id}/archive`, { method: "POST", body: {} });
        onRefresh();
        setAnswer(`${lead.name} آرشیو شد.`);
        return;
      }
      if (/جلسه|meeting|meet/i.test(text)) {
        setAnswer(`برای ${lead.name} آماده‌ام جلسه بسازم. در نسخه بعدی همینجا تاریخ/ساعت را از متن می‌خوانم و در Google Calendar ثبت می‌کنم. الان از صفحه Meetings می‌توانی با همین لید جلسه بسازی.`);
        return;
      }
      if (/اسلاید|slide|deck|ارائه/i.test(text)) {
        setAnswer(`Brief آماده برای اسلاید ${lead.name}:\n\n${leadProfileBrief(lead)}\n\nمرحله بعدی: خروجی PPT/PDF را به همین Assistant وصل می‌کنم تا فایل ارائه هم بسازد.`);
        return;
      }
      if (/توضیح|شرح|who|profile|کیه/i.test(text)) {
        setAnswer(leadProfileBrief(lead));
        return;
      }
      onOpen(lead.id);
      setAnswer(`${lead.name} را باز کردم. از همین ویجت می‌توانی وضعیت یا پیامش را مدیریت کنی.`);
    } catch (error) {
      setAnswer(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="assistantPanel">
      <div>
        <h2>InoLead Assistant</h2>
        <p>از من بخواه برای یک لید توضیح بدهم، وضعیت را تغییر بدهم، پاسخ ثبت کنم، جلسه آماده کنم یا بریف اسلاید بسازم.</p>
      </div>
      <div className="assistantInput">
        <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder={t.askAnything} />
        <button className="sendMini" onClick={runAssistant} disabled={busy}>{busy ? <span className="buttonSpinner" /> : <Send size={18} />}</button>
      </div>
      {answer && <pre className="assistantAnswer">{answer}</pre>}
    </section>
  );
}

export function AddLead({ t, onOpen }: { t: Copy; onOpen: (id: number) => void }) {
  const [lead, setLead] = useState<Lead>(emptyLead);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState("");
  const [dupes, setDupes] = useState<any[]>([]);
  const [error, setError] = useState("");

  async function upload(file?: File) {
    if (!file) return;
    setBusy(t.automation.searching);
    setError("");
    const form = new FormData();
    form.append("pdf", file);
    try {
      const out = await api("/automation/research-from-pdf", { method: "POST", body: form, raw: true });
      setText(out.pdfText || "");
      const research = out.research;
      setBusy(t.automation.b3Busy);
      const b3 = await api("/automation/b3", { method: "POST", body: { research, pdfText: out.pdfText || "" } });
      setBusy(t.automation.opportunityBusy);
      const fit = await api("/automation/opportunities", { method: "POST", body: { research, b3 } });
      const selectedOpportunity = (fit.opportunities || [])[0] || null;
      setBusy(t.automation.outreachBusy);
      const outreach = selectedOpportunity
        ? await api("/automation/outreach", { method: "POST", body: { research, b3, fit, selectedOpportunity } })
        : null;
      setLead(automationLeadDraft(research, b3, fit, outreach, selectedOpportunity));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy("");
    }
  }

  async function save() {
    setBusy(t.messages.saving);
    const duplicateResult = await api("/leads/duplicates", { method: "POST", body: lead });
    if (duplicateResult.duplicates?.length && !confirm(t.messages.duplicate)) {
      setDupes(duplicateResult.duplicates);
      setBusy("");
      return;
    }
    const out = await api("/leads", { method: "POST", body: lead });
    setDupes(out.duplicates || []);
    setBusy("");
    if (out.lead?.id) onOpen(out.lead.id);
  }

  return (
    <>
      <Header title={t.pages.addTitle} subtitle={t.pages.addSub} />
      <Panel title={t.actions.uploadPdf}>
        <div className="uploadLine">
          <input type="file" accept="application/pdf" onChange={(e) => upload(e.target.files?.[0])} />
          {busy && <span className="statusPill working">{busy}</span>}
        </div>
        {error && <ErrorNotice message={error} />}
        {text && <details><summary>{t.actions.extractedText}</summary><pre>{text.slice(0, 4000)}</pre></details>}
      </Panel>
      <LeadForm t={t} lead={lead} setLead={setLead} />
      {dupes.length > 0 && <Panel title="Duplicate"><p>{t.messages.duplicatePanel}</p></Panel>}
      <div className="actions"><button className="primary" onClick={save}><Save size={17} /> {t.actions.saveLead}</button></div>
    </>
  );
}

export function AutomationPage({ t, onOpen }: { t: Copy; onOpen: (id: number) => void }) {
  const initialAutomation = useMemo(() => loadAutomationSession(), []);
  const [stage, setStage] = useState(initialAutomation.stage);
  const [pdfText, setPdfText] = useState(initialAutomation.pdfText);
  const [research, setResearch] = useState<any>(initialAutomation.research);
  const [b3, setB3] = useState<any>(initialAutomation.b3);
  const [fit, setFit] = useState<any>(initialAutomation.fit);
  const [selectedId, setSelectedId] = useState(initialAutomation.selectedId);
  const [outreach, setOutreach] = useState<any>(initialAutomation.outreach);
  const [sourceLeadId, setSourceLeadId] = useState<number | null>(initialAutomation.sourceLeadId);
  const [leadPickerId, setLeadPickerId] = useState(initialAutomation.sourceLeadId ? String(initialAutomation.sourceLeadId) : "");
  const [existingLeads, setExistingLeads] = useState<Lead[]>([]);
  const [duplicatePdf, setDuplicatePdf] = useState<any>(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const selectedOpportunity = (fit?.opportunities || []).find((item: any) => item.id === selectedId) || fit?.opportunities?.[0];
  const lead = research?.lead || {};
  const activeStage = normalizeAutomationStage(stage, research, b3, fit, outreach);

  useEffect(() => {
    const normalized = normalizeAutomationStage(stage, research, b3, fit, outreach);
    if (normalized !== stage) setStage(normalized);
  }, [stage, research, b3, fit, outreach]);

  useEffect(() => {
    saveAutomationSession({ stage: activeStage, pdfText, research, b3, fit, selectedId, outreach, sourceLeadId });
  }, [activeStage, pdfText, research, b3, fit, selectedId, outreach, sourceLeadId]);

  useEffect(() => {
    api("/leads").then(setExistingLeads).catch(() => setExistingLeads([]));
  }, []);

  async function upload(file?: File) {
    if (!file) return;
    setBusy(t.automation.searching);
    setMsg("");
    setResearch(null);
    setB3(null);
    setFit(null);
    setOutreach(null);
    setSelectedId("");
    setSourceLeadId(null);
    setDuplicatePdf(null);
    setStage(0);
    clearAutomationSession();
    try {
      const form = new FormData();
      form.append("pdf", file);
      const check = await api("/automation/check-pdf-duplicate", { method: "POST", body: form, raw: true });
      if (check.duplicate) {
        setDuplicatePdf(check);
        const first = check.duplicates?.[0]?.lead;
        setMsg(first ? `Duplicate lead found: ${first.name}. Automation was not started.` : "Duplicate lead found. Automation was not started.");
        return;
      }
      const researchForm = new FormData();
      researchForm.append("pdf", file);
      const out = await api("/automation/research-from-pdf", { method: "POST", body: researchForm, raw: true });
      setPdfText(out.pdfText || "");
      setResearch(out.research || null);
      setStage(2);
    } catch (error) {
      setMsg(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy("");
    }
  }

  async function loadExistingLead() {
    if (!leadPickerId) return;
    setBusy(t.loading);
    setMsg("");
    setB3(null);
    setFit(null);
    setOutreach(null);
    setSelectedId("");
    try {
      const existing = await api(`/leads/${leadPickerId}`);
      setSourceLeadId(Number(existing.id));
      setPdfText("");
      const enrichedResearch = await api("/automation/research-from-lead", { method: "POST", body: { leadId: existing.id } });
      setResearch(mergeResearchWithLead(existing, enrichedResearch));
      if (existing.b3Snapshot || existing.b3Card) {
        setB3({
          b3Snapshot: existing.b3Snapshot || "",
          b3Card: existing.b3Card || "",
          businessContext: existing.priorityAction || "",
          possibleBottlenecks: [],
          needHypotheses: [],
          confidence: existing.confidence || "",
          evidenceLimitations: existing.evidenceLimitations || ""
        });
      }
      setMsg(t.automation.existingLoaded);
      setStage(existing.b3Snapshot || existing.b3Card ? 3 : 2);
    } catch (error) {
      setMsg(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy("");
    }
  }

  function cancelAutomation() {
    setPdfText("");
    setResearch(null);
    setB3(null);
    setFit(null);
    setSelectedId("");
    setOutreach(null);
    setSourceLeadId(null);
    setLeadPickerId("");
    setMsg("");
    setStage(0);
    clearAutomationSession();
  }

  function previousStage() {
    if (activeStage <= 1) {
      setStage(0);
      return;
    }
    setStage(activeStage - 1);
  }

  async function buildB3() {
    if (!research) return;
    setBusy(t.automation.b3Busy);
    setMsg("");
    try {
      setB3(await api("/automation/b3", { method: "POST", body: { research, pdfText } }));
      setStage(3);
    } catch (error) {
      setMsg(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy("");
    }
  }

  async function findOpportunities() {
    if (!research || !b3) return;
    setBusy(t.automation.opportunityBusy);
    setMsg("");
    try {
      const out = await api("/automation/opportunities", { method: "POST", body: { research, b3 } });
      setFit(out);
      setSelectedId(out.recommendedId || out.opportunities?.[0]?.id || "");
      setStage(4);
    } catch (error) {
      setMsg(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy("");
    }
  }

  async function writeOutreach() {
    if (!research || !b3 || !selectedOpportunity) return;
    setBusy(t.automation.outreachBusy);
    setMsg("");
    try {
      setOutreach(await api("/automation/outreach", { method: "POST", body: { research, b3, fit, selectedOpportunity } }));
      setStage(4);
    } catch (error) {
      setMsg(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy("");
    }
  }

  async function saveLead() {
    const draft = automationLeadDraft(research, b3, fit, outreach, selectedOpportunity);
    setBusy(t.messages.saving);
    setMsg("");
    try {
      if (sourceLeadId) {
        const existing = await api(`/leads/${sourceLeadId}`);
        const out = await api(`/leads/${sourceLeadId}`, { method: "PUT", body: { ...existing, ...draft, id: sourceLeadId } });
        clearAutomationSession();
        cancelAutomation();
        if (out.lead?.id) onOpen(out.lead.id);
        return;
      }
      const duplicateResult = await api("/leads/duplicates", { method: "POST", body: draft });
      if (duplicateResult.duplicates?.length && !confirm(t.messages.duplicate)) {
        setMsg(t.messages.duplicatePanel);
        return;
      }
      const out = await api("/leads", { method: "POST", body: draft });
      clearAutomationSession();
      cancelAutomation();
      if (out.lead?.id) onOpen(out.lead.id);
    } catch (error) {
      setMsg(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy("");
    }
  }

  return (
    <>
      <Header title={t.pages.automationTitle} subtitle={t.pages.automationSub} />
      <section className="automationFlow">
        <div className="stepper">
          {t.automation.steps.map((step, index) => (
            <button
              className={automationStepClass(index, activeStage, research, b3, fit, outreach)}
              disabled={!canOpenAutomationStage(index + 1, research, b3, fit, outreach)}
              key={step}
              onClick={() => setStage(index + 1)}
            >
              {index + 1}. {step}
            </button>
          ))}
        </div>
        <div className="uploadLine compactUpload">
          {busy && <span className="statusPill working">{busy}</span>}
          {msg && <span className="statusPill errorMini">{msg}</span>}
        </div>
        {activeStage > 0 && (
          <div className="wizardControls">
            <button onClick={previousStage} disabled={Boolean(busy)}>{t.automation.previous}</button>
            <button onClick={cancelAutomation} disabled={Boolean(busy)}>{t.automation.cancel}</button>
            {activeStage === 2 && research && !b3 && (
              <LoadingButton busy={busy === t.automation.b3Busy} onClick={buildB3} disabled={Boolean(busy)} icon={<Sparkles size={16} />}>
                {t.actions.buildB3}
              </LoadingButton>
            )}
            {activeStage === 3 && b3 && !fit && (
              <LoadingButton busy={busy === t.automation.opportunityBusy} onClick={findOpportunities} disabled={Boolean(busy)} icon={<Sparkles size={16} />}>
                {t.actions.findOpportunities}
              </LoadingButton>
            )}
            {activeStage === 4 && selectedOpportunity && !outreach && (
              <LoadingButton className="primary" busy={busy === t.automation.outreachBusy} onClick={writeOutreach} disabled={Boolean(busy)} icon={<Send size={16} />}>
                {t.actions.generateOutreach}
              </LoadingButton>
            )}
            {activeStage === 4 && outreach && (
              <LoadingButton className="primary" busy={busy === t.messages.saving} onClick={saveLead} disabled={Boolean(busy)} icon={<Save size={16} />}>
                {sourceLeadId ? t.automation.updateReady : t.automation.saveReady}
              </LoadingButton>
            )}
          </div>
        )}
      </section>

      {activeStage === 0 && !busy && (
        <Panel title={t.actions.startAutomation}>
          {duplicatePdf && (
            <div className="duplicateStop">
              <div>
                <h3>Duplicate lead found</h3>
                <p>این PDF قبلاً در سیستم وجود دارد. برای جلوگیری از تحلیل و مصرف دوباره، اتومیشن شروع نشد.</p>
                <p>
                  {[duplicatePdf.parsed?.name, duplicatePdf.parsed?.company, duplicatePdf.parsed?.jobTitle].filter(Boolean).join(" • ") || t.notSet}
                </p>
              </div>
              <div className="actions">
                {duplicatePdf.duplicates?.slice(0, 3).map((item: any) => (
                  <button className="primary" key={item.lead?.id} onClick={() => onOpen(item.lead.id)}>
                    Open {item.lead?.name || "existing lead"}
                  </button>
                ))}
                <button onClick={() => setDuplicatePdf(null)}>Upload another PDF</button>
              </div>
            </div>
          )}
          <div className="startOptions">
            <div>
              <h3>{t.automation.newFromPdf}</h3>
              <input type="file" accept="application/pdf" onChange={(e) => upload(e.target.files?.[0])} />
            </div>
            <div>
              <h3>{t.automation.existingLead}</h3>
              <div className="existingLeadPicker">
                <select value={leadPickerId} onChange={(e) => setLeadPickerId(e.target.value)}>
                  <option value="">{t.automation.chooseExisting}</option>
                  {existingLeads.map((item) => (
                    <option key={item.id} value={item.id}>
                      {[item.name, cleanPublicField(item.company), cleanPublicField(item.jobTitle)].filter(Boolean).join(" - ")}
                    </option>
                  ))}
                </select>
                <LoadingButton busy={busy === t.loading} onClick={loadExistingLead} disabled={!leadPickerId || Boolean(busy)} icon={<Sparkles size={16} />}>
                  {t.automation.loadExisting}
                </LoadingButton>
              </div>
            </div>
          </div>
        </Panel>
      )}

      {activeStage === 1 && research && (
        <div className="automationMasonry p3Masonry">
          <div className="masonrySide">
            <SnapshotCard title="Lead" size="compact">
              <InfoLine label={t.fields.name} value={lead.name} />
              <InfoLine label={t.fields.company} value={cleanPublicField(lead.company)} />
              <InfoLine label={t.fields.jobTitle} value={cleanPublicField(lead.jobTitle)} />
              <InfoLine label={t.fields.location} value={cleanPublicField(lead.location)} />
            </SnapshotCard>
            <SnapshotCard title={t.automation.evidence} size="compact">
              <div className="miniList">
                {(research.externalEvidenceSummary || []).slice(0, 5).map((item: any, index: number) => (
                  <div key={`${item.claim}-${index}`}>
                    <b>{item.claim || "-"}</b>
                    <span>{[item.sourceType, item.confidence].filter(Boolean).join(" • ")}</span>
                    {item.url && <a href={item.url} target="_blank" rel="noreferrer">{item.url}</a>}
                  </div>
                ))}
              </div>
            </SnapshotCard>
            <SnapshotCard title={t.automation.p3Card} size="compact">
              <SmartReport text={research.p3Card} empty={t.notSet} />
            </SnapshotCard>
            <SnapshotCard title={t.automation.queries} size="compact">
              <div className="queryList">
                {(research.externalSearchQueries || []).slice(0, 8).map((query: string) => (
                  <a key={query} href={`https://www.google.com/search?q=${encodeURIComponent(query)}`} target="_blank" rel="noreferrer">{query}</a>
                ))}
              </div>
            </SnapshotCard>
            <SnapshotCard title="Confidence" size="compact">
              <SmartReport text={[research.confidence, research.evidenceLimitations].filter(Boolean).join("\n\n")} empty={t.notSet} />
            </SnapshotCard>
          </div>
          <div className="masonryMain">
            <SnapshotCard title={t.automation.p3Snapshot}>
              <SmartReport text={research.p3Snapshot} empty={t.notSet} />
            </SnapshotCard>
          </div>
        </div>
      )}

      {activeStage === 2 && research && (
        <div className="automationMasonry p3Masonry">
          <div className="masonrySide">
            <SnapshotCard title="Lead" size="compact">
              <InfoLine label={t.fields.name} value={lead.name} />
              <InfoLine label={t.fields.company} value={cleanPublicField(lead.company)} />
              <InfoLine label={t.fields.jobTitle} value={cleanPublicField(lead.jobTitle)} />
              <InfoLine label={t.fields.location} value={cleanPublicField(lead.location)} />
            </SnapshotCard>
            <SnapshotCard title={t.automation.evidence} size="compact">
              <div className="miniList">
                {(research.externalEvidenceSummary || []).slice(0, 5).map((item: any, index: number) => (
                  <div key={`${item.claim}-${index}`}>
                    <b>{item.claim || "-"}</b>
                    <span>{[item.sourceType, item.confidence].filter(Boolean).join(" • ")}</span>
                    {item.url && <a href={item.url} target="_blank" rel="noreferrer">{item.url}</a>}
                  </div>
                ))}
              </div>
            </SnapshotCard>
          </div>
          <div className="masonryMain">
            <SnapshotCard title={`${t.automation.p3Snapshot} — ready`}>
              <SmartReport text={research.p3Snapshot} empty={t.notSet} />
            </SnapshotCard>
          </div>
        </div>
      )}

      {activeStage === 3 && b3 && (
        <div className="automationMasonry">
          <div className="masonrySide">
            <SnapshotCard title="Business Context" size="compact"><SmartReport text={b3.businessContext} empty={t.notSet} /></SnapshotCard>
            <SnapshotCard title={t.automation.b3Card} size="compact"><SmartReport text={b3.b3Card} empty={t.notSet} /></SnapshotCard>
            <SnapshotCard title="Bottlenecks" size="compact">
              <ul>{(b3.possibleBottlenecks || []).map((item: string) => <li key={item}>{item}</li>)}</ul>
            </SnapshotCard>
          </div>
          <div className="masonryMain">
            <SnapshotCard title={t.automation.b3Snapshot}><SmartReport text={b3.b3Snapshot} empty={t.notSet} /></SnapshotCard>
          </div>
        </div>
      )}

      {activeStage === 4 && fit && !outreach && (
        <Panel title={t.automation.opportunities}>
          <div className="opportunityGrid">
            {(fit.opportunities || []).map((item: any) => (
              <button className={`opportunityCard ${selectedId === item.id ? "selected" : ""}`} key={item.id} onClick={() => setSelectedId(item.id)}>
                <strong>{item.title || item.type}</strong>
                <span>{item.type} • {item.score || 0}/100</span>
                <p>{item.whyFit}</p>
                <small>{item.firstScope}</small>
              </button>
            ))}
          </div>
          {fit.inofitOffer && <SmartReport text={fit.inofitOffer} empty={t.notSet} />}
        </Panel>
      )}

      {activeStage === 4 && outreach && (
        <div className="automationMasonry outreachMasonry">
          <div className="masonrySide">
            <SnapshotCard title="Email" size="compact" empty={!hasReportContent(outreach.email)} emptyText={t.automation.noEmail}>
              <SmartReport text={outreach.email} empty={t.notSet} />
            </SnapshotCard>
            <SnapshotCard title="WhatsApp" size="compact" empty={!hasReportContent(outreach.whatsapp)} emptyText={t.automation.noWhatsapp}>
              <SmartReport text={outreach.whatsapp} empty={t.notSet} />
            </SnapshotCard>
            <SnapshotCard title="Internal Note" size="compact" empty={!hasReportContent(outreach.outreachInternalNote || outreach.salutationReason)} emptyText={t.automation.noInternalNote}>
              <SmartReport text={outreach.outreachInternalNote || outreach.salutationReason} empty={t.notSet} />
            </SnapshotCard>
          </div>
          <div className="masonryMain">
            <SnapshotCard title={t.automation.outreach}>
              <InfoLine label="Channel" value={outreach.primaryChannel} />
              <InfoLine label="Salutation" value={outreach.salutationChoice} />
              <SmartReport text={outreach.linkedin || outreach.email || outreach.whatsapp} empty={t.notSet} />
            </SnapshotCard>
          </div>
        </div>
      )}

    </>
  );
}

export function LeadList({ t, title, subtitle, view, onOpen }: { t: Copy; title: string; subtitle: string; view?: string; onOpen: (id: number) => void }) {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [selected, setSelected] = useState<Lead | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [messageError, setMessageError] = useState("");
  const refresh = () => api(`/leads${view ? `?view=${view}` : ""}`).then(setLeads);
  useEffect(() => { refresh(); }, [view]);

  async function updateSelected(id?: number) {
    if (!id) return;
    const fresh = await api(`/leads/${id}`);
    setSelected(fresh);
    refresh();
  }

  async function markSent(id?: number) {
    if (!id) return;
    setBusyId(id);
    try {
      await api(`/leads/${id}/mark-sent`, { method: "POST", body: {} });
      await updateSelected(id);
    } finally {
      setBusyId(null);
    }
  }

  async function markReplied(id?: number) {
    if (!id) return;
    const answer = prompt("پاسخ لید را کوتاه ثبت کن:", "replied");
    if (answer === null) return;
    setBusyId(id);
    try {
      await api(`/leads/${id}/mark-replied`, { method: "POST", body: { answer: answer || "replied" } });
      await updateSelected(id);
    } finally {
      setBusyId(null);
    }
  }

  async function createMessage(lead: Lead) {
    if (!lead.id) return;
    setBusyId(lead.id);
    setMessageError("");
    setSelected(lead);
    try {
      const enrichedResearch = await api("/automation/research-from-lead", { method: "POST", body: { leadId: lead.id } });
      const research = mergeResearchWithLead(lead, enrichedResearch);
      const b3 = (lead.b3Snapshot || lead.b3Card)
        ? {
          b3Snapshot: lead.b3Snapshot || "",
          b3Card: lead.b3Card || "",
          businessContext: lead.priorityAction || "",
          possibleBottlenecks: [],
          needHypotheses: [],
          confidence: lead.confidence || "",
          evidenceLimitations: lead.evidenceLimitations || ""
        }
        : await api("/automation/b3", { method: "POST", body: { research, pdfText: "" } });
      const fit = lead.inofitOffer
        ? {
          opportunities: [{
            id: "existing-fit",
            type: lead.contactCategory || "collaboration",
            title: lead.priorityAction || "InoFamily fit",
            whyFit: lead.inofitOffer,
            firstScope: lead.inofitOffer,
            whatNotToOffer: lead.evidenceLimitations || "",
            cta: lead.priorityAction || "",
            score: lead.priorityScore || 0
          }],
          recommendedId: "existing-fit",
          inofitOffer: lead.inofitOffer,
          confidence: lead.confidence || ""
        }
        : await api("/automation/opportunities", { method: "POST", body: { research, b3 } });
      const selectedOpportunity = (fit.opportunities || [])[0] || {
        id: "fallback",
        type: lead.contactCategory || "collaboration",
        title: lead.priorityAction || "InoFamily fit",
        whyFit: lead.inofitOffer || lead.priorityAction || "Based on the available lead profile.",
        firstScope: lead.inofitOffer || lead.priorityAction || "",
        cta: lead.priorityAction || "",
        score: lead.priorityScore || 0
      };
      const outreach = await api("/automation/outreach", { method: "POST", body: { research, b3, fit, selectedOpportunity } });
      const draft = automationLeadDraft(research, b3, fit, outreach, selectedOpportunity);
      const existing = await api(`/leads/${lead.id}`);
      const out = await api(`/leads/${lead.id}`, { method: "PUT", body: { ...existing, ...draft, id: lead.id } });
      setSelected(out.lead || null);
      refresh();
    } catch (error) {
      setMessageError(error instanceof Error ? error.message : String(error));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <Header title={title} subtitle={subtitle} />
      <div className="leadPipelineList">
        {groupLeadsByStage(leads).map((group) => (
          <section className={`pipelineGroup ${group.tone}`} key={group.key}>
            <div className="pipelineGroupHead">
              <div>
                <span className="groupChevron">⌄</span>
                <h2>{group.title}</h2>
              </div>
              <span>{group.items.length}</span>
            </div>
            <div className="pipelineGroupRows">
              {group.items.map((lead) => (
                <PipelineLeadCard
                  key={lead.id}
                  t={t}
                  lead={lead}
                  busy={busyId === lead.id}
                  onOpen={() => { setMessageError(""); setSelected(lead); }}
                  onProfile={() => onOpen(lead.id!)}
                  onCreate={() => createMessage(lead)}
                  onMarkSent={() => markSent(lead.id)}
                  onMarkReplied={() => markReplied(lead.id)}
                />
              ))}
            </div>
          </section>
        ))}
        {leads.length === 0 && <div className="empty">{t.noRows}</div>}
      </div>
      {selected && (
        <MessageModal
          t={t}
          lead={selected}
          busy={busyId === selected.id}
          error={messageError}
          onClose={() => { setMessageError(""); setSelected(null); }}
          onCreate={() => createMessage(selected)}
          onMarkSent={() => markSent(selected.id)}
          onMarkReplied={() => markReplied(selected.id)}
          onOpen={() => onOpen(selected.id!)}
        />
      )}
    </>
  );
}

function PipelineLeadCard({
  t,
  lead,
  busy,
  onOpen,
  onProfile,
  onCreate,
  onMarkSent,
  onMarkReplied
}: {
  t: Copy;
  lead: Lead;
  busy: boolean;
  onOpen: () => void;
  onProfile: () => void;
  onCreate: () => void;
  onMarkSent: () => void;
  onMarkReplied: () => void;
}) {
  const stage = leadLifecycleStage(lead);
  const summary = leadCardSummary(lead, 150);
  return (
    <article className="pipelineLeadCard" onClick={onOpen}>
      <div className="pipelineLeadMain">
        <div>
          <h3>{lead.name || t.notSet}</h3>
          <p>{[cleanPublicField(lead.jobTitle), cleanPublicField(lead.company), cleanPublicField(lead.location)].filter(Boolean).join(" • ") || t.notSet}</p>
        </div>
        <div className="pipelineBadges">
          <PriorityBadge value={lead.priorityLevel} />
          <span className={`stageTag ${stage.tone}`}>{stage.label}</span>
          <span className="stageTag neutral">{stage.next}</span>
          <SyncBadge value={lead.syncStatus} />
        </div>
      </div>
      <div className="pipelineLeadBody">
        <p>{summary || "هنوز خلاصه‌ی کافی برای این لید ساخته نشده است."}</p>
        <LeadProcessLine lead={lead} />
        <div className="leadCardLinks">
          {leadLinkedinUrl(lead) && <a href={leadLinkedinUrl(lead)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>LinkedIn</a>}
          {whatsappUrl(lead.phone) && <a href={whatsappUrl(lead.phone)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>WhatsApp</a>}
          {lead.email && <a href={`mailto:${lead.email}`} onClick={(e) => e.stopPropagation()}>Email</a>}
        </div>
      </div>
      <div className="pipelineActions" onClick={(e) => e.stopPropagation()}>
        {!lead.msg && <LoadingButton busy={busy} onClick={onCreate} disabled={busy} icon={<Sparkles size={16} />}>Create message</LoadingButton>}
        {lead.msg && !lead.dateMsgSent && <button className="primary" onClick={onMarkSent}><Send size={16} /> {t.actions.markSent}</button>}
        {lead.dateMsgSent && !lead.answer && <button onClick={onMarkReplied}><Check size={16} /> {t.actions.markReplied}</button>}
        <button onClick={onOpen}>{lead.msg ? "View widget" : t.open}</button>
        <button onClick={onProfile}>{t.pages.profileSub}</button>
      </div>
    </article>
  );
}

function LeadProcessLine({ lead }: { lead: Lead }) {
  const steps = [
    { label: "Profile", done: Boolean(lead.name && (lead.company || lead.jobTitle || lead.linkedinUrl)) },
    { label: "P3", done: hasReportContent(lead.p3Snapshot || lead.p3Card) },
    { label: "B3", done: hasReportContent(lead.b3Snapshot || lead.b3Card) },
    { label: "InoFit", done: hasReportContent(lead.inofitOffer) },
    { label: "Message", done: Boolean(lead.msg?.trim()) },
    { label: "Sent", done: Boolean(lead.dateMsgSent) },
    { label: "Reply", done: Boolean(lead.answer?.trim() || lead.status === "replied") }
  ];
  return (
    <div className="processLine" aria-label="Lead process">
      {steps.map((step) => (
        <span className={step.done ? "done" : ""} title={step.label} key={step.label} />
      ))}
    </div>
  );
}

export function NotSent({ t, onOpen }: { t: Copy; onOpen: (id: number) => void }) {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [selected, setSelected] = useState<Lead | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [messageError, setMessageError] = useState("");
  const refresh = () => api("/leads?view=not-sent").then(setLeads);
  useEffect(() => { refresh(); }, []);
  async function mark(id?: number) {
    if (!id) return;
    await api(`/leads/${id}/mark-sent`, { method: "POST", body: {} });
    setSelected(null);
    refresh();
  }
  async function createMessage(lead: Lead) {
    if (!lead.id) return;
    setBusyId(lead.id);
    setMessageError("");
    try {
      const enrichedResearch = await api("/automation/research-from-lead", { method: "POST", body: { leadId: lead.id } });
      const research = mergeResearchWithLead(lead, enrichedResearch);
      const b3 = (lead.b3Snapshot || lead.b3Card)
        ? {
          b3Snapshot: lead.b3Snapshot || "",
          b3Card: lead.b3Card || "",
          businessContext: lead.priorityAction || "",
          possibleBottlenecks: [],
          needHypotheses: [],
          confidence: lead.confidence || "",
          evidenceLimitations: lead.evidenceLimitations || ""
        }
        : await api("/automation/b3", { method: "POST", body: { research, pdfText: "" } });
      const fit = lead.inofitOffer
        ? {
          opportunities: [{
            id: "existing-fit",
            type: lead.contactCategory || "collaboration",
            title: lead.priorityAction || "InoFamily fit",
            whyFit: lead.inofitOffer,
            firstScope: lead.inofitOffer,
            whatNotToOffer: lead.evidenceLimitations || "",
            cta: lead.priorityAction || "",
            score: lead.priorityScore || 0
          }],
          recommendedId: "existing-fit",
          inofitOffer: lead.inofitOffer,
          confidence: lead.confidence || ""
        }
        : await api("/automation/opportunities", { method: "POST", body: { research, b3 } });
      const selectedOpportunity = (fit.opportunities || [])[0] || {
        id: "fallback",
        type: lead.contactCategory || "collaboration",
        title: lead.priorityAction || "InoFamily fit",
        whyFit: lead.inofitOffer || lead.priorityAction || "Based on the available lead profile.",
        firstScope: lead.inofitOffer || lead.priorityAction || "",
        cta: lead.priorityAction || "",
        score: lead.priorityScore || 0
      };
      const outreach = await api("/automation/outreach", { method: "POST", body: { research, b3, fit, selectedOpportunity } });
      const draft = automationLeadDraft(research, b3, fit, outreach, selectedOpportunity);
      const existing = await api(`/leads/${lead.id}`);
      const out = await api(`/leads/${lead.id}`, { method: "PUT", body: { ...existing, ...draft, id: lead.id } });
      setSelected(out.lead || null);
      refresh();
    } catch (error) {
      setMessageError(error instanceof Error ? error.message : String(error));
    } finally {
      setBusyId(null);
    }
  }
  return (
    <>
      <Header title={t.pages.notSentTitle} subtitle={t.pages.notSentSub} />
      <div className="leadManagerGrid">
        {leads.map((l) => (
          <article className="profileLeadCard" key={l.id} onClick={() => { setMessageError(""); setSelected(l); }}>
            <div className="leadCardTop">
              <div>
                <h3>{l.name || t.notSet}</h3>
                <p>{[cleanPublicField(l.company), cleanPublicField(l.jobTitle)].filter(Boolean).join(" • ")}</p>
              </div>
              <PriorityBadge value={l.priorityLevel} />
            </div>
            <div className="leadCardMeta">
              <span>{l.contactCategory || l.messageType || "Lead"}</span>
              <span>{l.syncStatus || "local"}</span>
              <span>{l.priorityScore || 0}/100</span>
            </div>
            <p className="leadCardSummary">{leadCardSummary(l, 240) || t.notSet}</p>
            <div className="leadCardLinks">
              {leadLinkedinUrl(l) && <a href={leadLinkedinUrl(l)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>LinkedIn</a>}
              {whatsappUrl(l.phone) && <a href={whatsappUrl(l.phone)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>WhatsApp</a>}
              {l.email && <a href={`mailto:${l.email}`} onClick={(e) => e.stopPropagation()}>Email</a>}
            </div>
            <div className="leadCardStatus">
              <b>{l.msg ? "Message ready" : "No message yet"}</b>
              <span>{l.dateToFollowup ? `Follow-up: ${l.dateToFollowup}` : "Waiting for first outreach"}</span>
            </div>
            <div className="actions">
              <button onClick={(e) => {
                e.stopPropagation();
                setMessageError("");
                setSelected(l);
                if (!l.msg) createMessage(l);
              }}>{l.msg ? "View message" : "Create message"}</button>
              <button onClick={(e) => { e.stopPropagation(); onOpen(l.id!); }}>{t.open}</button>
              {l.msg && <button className="primary" onClick={(e) => { e.stopPropagation(); mark(l.id); }}><Send size={16} /> {t.actions.markSent}</button>}
            </div>
          </article>
        ))}
      </div>
      {selected && (
        <MessageModal
          t={t}
          lead={selected}
          busy={busyId === selected.id}
          error={messageError}
          onClose={() => { setMessageError(""); setSelected(null); }}
          onCreate={() => createMessage(selected)}
          onMarkSent={() => mark(selected.id)}
          onOpen={() => onOpen(selected.id!)}
        />
      )}
    </>
  );
}

export function Followups({ t, onOpen }: { t: Copy; onOpen: (id: number) => void }) {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [busy, setBusy] = useState<number | null>(null);
  const refresh = () => api("/followups").then(setLeads);
  useEffect(() => { refresh(); }, []);
  async function generate(id?: number) {
    if (!id) return;
    setBusy(id);
    await api("/ai/generate-followup", { method: "POST", body: { leadId: id } });
    setBusy(null);
    refresh();
  }
  async function sendFollowup(id?: number) {
    if (!id) return;
    setBusy(id);
    await api(`/followups/${id}/mark-sent`, { method: "POST", body: {} });
    setBusy(null);
    refresh();
  }
  async function archive(id?: number) {
    if (!id || !confirm("Archive this lead after no response to the follow-up?")) return;
    await api(`/leads/${id}/archive`, { method: "POST", body: {} });
    refresh();
  }
  return (
    <>
      <Header title={t.pages.followTitle} subtitle={t.pages.followSub} />
      <div className="leadManagerGrid">
        {leads.map((l) => {
          const followupMessage = currentFollowupMessage(l);
          const archiveReview = l.lifecycleAction === "archive_review";
          return (
            <article className="profileLeadCard" key={l.id}>
              <div className="leadCardTop">
                <div>
                  <h3>{l.name || t.notSet}</h3>
                  <p>{[cleanPublicField(l.company), cleanPublicField(l.jobTitle)].filter(Boolean).join(" • ")}</p>
                </div>
                <PriorityBadge value={l.priorityLevel} />
              </div>
              <div className="leadCardMeta">
                <span>{archiveReview ? "No response after follow-up" : "Follow-up due"}</span>
                <span>{l.dateToFollowup || "-"}</span>
                <span>{l.status || "-"}</span>
              </div>
              <p className="leadCardSummary">
                {archiveReview
                  ? "Five days have passed since the follow-up. Confirm before moving this lead to archive."
                  : "This lead has not replied after the initial message. Prepare a follow-up on an alternate available channel."}
              </p>
              {followupMessage && <div className="messagePreview compact"><SmartReport text={followupMessage} empty={t.notSet} compact /></div>}
              <div className="actions">
                {archiveReview ? (
                  <>
                    <button onClick={() => onOpen(l.id!)}>{t.open}</button>
                    <button className="primary" onClick={() => archive(l.id)}>{t.actions.archive}</button>
                  </>
                ) : (
                  <>
                    <button onClick={() => generate(l.id)} disabled={busy === l.id}>{busy === l.id ? "..." : followupMessage ? "Regenerate follow-up" : t.actions.generateFollowup}</button>
                    {followupMessage && <button onClick={() => navigator.clipboard.writeText(followupMessage)}><Clipboard size={16} /> {t.copy}</button>}
                    {followupMessage && <button className="primary" onClick={() => sendFollowup(l.id)} disabled={busy === l.id}><Send size={16} /> Send follow-up</button>}
                    <button onClick={() => onOpen(l.id!)}>{t.open}</button>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}

function MessageModal({
  t,
  lead,
  busy,
  error,
  onClose,
  onCreate,
  onMarkSent,
  onMarkReplied,
  onOpen
}: {
  t: Copy;
  lead: Lead;
  busy: boolean;
  error?: string;
  onClose: () => void;
  onCreate: () => void;
  onMarkSent: () => void;
  onMarkReplied?: () => void;
  onOpen: () => void;
}) {
  const hasMessage = Boolean(lead.msg?.trim());
  const stage = leadLifecycleStage(lead);
  return (
    <GlassModal
      open
      onClose={onClose}
      title={lead.name || t.notSet}
      summary={[cleanPublicField(lead.company), cleanPublicField(lead.jobTitle)].filter(Boolean).join(" • ")}
      className="messageModal premiumMessageModal"
    >
        <div className="modalStageRow">
          <span className={`stageTag ${stage.tone}`}>{stage.label}</span>
          <span className="stageTag neutral">{stage.next}</span>
          <PriorityBadge value={lead.priorityLevel} />
          <SyncBadge value={lead.syncStatus} />
        </div>
        <div className="leadCardLinks modalLinks">
          {leadLinkedinUrl(lead) && <a href={leadLinkedinUrl(lead)} target="_blank" rel="noreferrer">LinkedIn</a>}
          {whatsappUrl(lead.phone) && <a href={whatsappUrl(lead.phone)} target="_blank" rel="noreferrer">WhatsApp</a>}
          {lead.email && <a href={`mailto:${lead.email}`}>Email</a>}
        </div>
        <div className="messagePreview">
          {busy && <p>Creating message...</p>}
          {!busy && error && <ErrorNotice message={error} />}
          {!busy && !error && (hasMessage ? <SmartReport text={lead.msg} empty={t.notSet} /> : <p>This lead has no outreach message yet.</p>)}
        </div>
        <div className="actions">
          {hasMessage
            ? <button onClick={() => navigator.clipboard.writeText(lead.msg || "")}><Clipboard size={16} /> {t.copy}</button>
            : <LoadingButton className="primary" busy={busy} onClick={onCreate} disabled={busy} icon={<Sparkles size={16} />}>Create message</LoadingButton>}
          {hasMessage && !lead.dateMsgSent && <button className="primary" onClick={onMarkSent}><Send size={16} /> {t.actions.markSent}</button>}
          {lead.dateMsgSent && !lead.answer && onMarkReplied && <button onClick={onMarkReplied}><Check size={16} /> {t.actions.markReplied}</button>}
          <button onClick={onOpen}>{t.open}</button>
        </div>
    </GlassModal>
  );
}

export function LeadProfile({ t, id }: { t: Copy; id: number }) {
  const [lead, setLead] = useState<any>(null);
  const [building, setBuilding] = useState("");
  const [buildError, setBuildError] = useState("");
  const [activeTab, setActiveTab] = useState("overview");
  const refresh = () => api(`/leads/${id}`).then(setLead);
  useEffect(() => { refresh(); }, [id]);
  if (!lead) return <Panel title={t.pages.profileSub}>{t.loading}</Panel>;
  const action = async (url: string, body = {}) => { await api(url, { method: "POST", body }); refresh(); };
  const buildSection = async (section: "p3" | "b3" | "inofit") => {
    setBuilding(section);
    setBuildError("");
    try {
      await api(`/leads/${id}/build-${section}`, { method: "POST", body: {} });
      await refresh();
    } catch (error) {
      setBuildError(error instanceof Error ? error.message : String(error));
    } finally {
      setBuilding("");
    }
  };
  const profile = buildInoProfileV2(lead, t.notSet);
  const stage = leadLifecycleStage(lead);
  const sendMessage = () => {
    if (lead.msg?.trim()) copyText(lead.msg);
    else setActiveTab("outreach");
  };
  const printLead = () => {
    const previous = document.title;
    document.title = safeFilename(`InoLead ${lead.name || "Lead Profile"}`);
    setTimeout(() => {
      window.print();
      document.title = previous;
    }, 40);
  };
  return (
    <>
      <section className="leadSnapshot leadCockpit">
        <div className="cockpitCrumb"><span>Leads</span><b>{lead.name || t.pages.profileSub}</b></div>
        <section className="cockpitHero">
          <div className="cockpitHeroMain">
            <LeadAvatar name={lead.name} />
            <div className="cockpitIdentityBlock">
              <div className="cockpitNameRow">
                <h1>{profile.identity.name}</h1>
                <span className="verifiedDot"><ShieldCheck size={14} /></span>
              </div>
              <p>{[profile.identity.current_role, profile.identity.company, profile.identity.location].filter((value) => value && value !== t.notSet).join(" • ") || t.notSet}</p>
              <div className="cockpitMetaLinks">
                {profile.identity.location !== t.notSet && <span><MapPin size={14} /> {profile.identity.location}</span>}
                {profile.identity.company !== t.notSet && <span><Building2 size={14} /> {profile.identity.company}</span>}
              </div>
            </div>
          </div>
          <div className="cockpitMetricStrip">
            <MetricTile label="Overall Score" value={String(profile.priority.score || 0)} accent={<span className="miniQuality">/{100}</span>} />
            <MetricTile label="Priority" value={profile.priority.level || "-"} tone="hot" />
            <MetricTile label="Contact Category" value={profile.priority.category || t.notSet} />
            <MetricTile label="Message Type" value={profile.priority.message_type || t.notSet} tone="purple" />
            <MetricTile label="Confidence" value={profile.priority.confidence || t.notSet} tone="green" />
            <MetricTile label="Outreach Status" value={stage.label} tone={stage.tone} />
          </div>
          <div className="cockpitHeroActions">
            <button onClick={() => copyText(fullLeadMarkdown(lead))}><Share2 size={16} /> Share Profile</button>
            <button onClick={printLead}><FileDown size={16} /> Export PDF</button>
            <button><MoreVertical size={16} /></button>
          </div>
        </section>

        <section className="nextBestBanner">
          <div className="nbaIcon"><Target size={25} /></div>
          <div>
            <span>Next Best Action</span>
            <b>{profile.strategy.next_best_action || t.notSet}</b>
            <p>{profile.strategy.main_angle || profile.strategy.recommended_positioning || t.notSet}</p>
          </div>
          <div className="nbaActions">
            <button className="primary" onClick={sendMessage}><Send size={17} /> Send Message</button>
            <button onClick={() => setActiveTab("outreach")}><CalendarPlus size={17} /> Schedule Touchpoint</button>
          </div>
        </section>

        <ProfileTabs active={activeTab} onChange={setActiveTab} />
        <div className="profileTabPanel">
          {activeTab === "overview" && (
            <CockpitOverview
              lead={lead}
              profile={profile}
              building={building}
              buildError={buildError}
              onBuild={buildSection}
              onAction={action}
              onTab={setActiveTab}
            />
          )}
          {activeTab === "p3" && <SnapshotCard title="P3 Snapshot"><BuildableReport text={lead.p3Snapshot || lead.p3Card} empty={t.notSet} label="Build P3" busy={building === "p3"} error={building !== "b3" ? buildError : ""} onBuild={() => buildSection("p3")} /></SnapshotCard>}
          {activeTab === "b3" && <SnapshotCard title="B3 Snapshot"><BuildableReport text={lead.b3Snapshot || lead.b3Card} empty={t.notSet} label="Build B3" busy={building === "b3"} error={building !== "p3" ? buildError : ""} onBuild={() => buildSection("b3")} /></SnapshotCard>}
          {activeTab === "fit" && <SnapshotCard title="InoFit Offer"><BuildableReport text={lead.inofitOffer} empty={t.notSet} label="Build InoFit" busy={building === "inofit"} error={buildError} onBuild={() => buildSection("inofit")} /></SnapshotCard>}
          {activeTab === "score" && <PriorityScoringCard profile={profile} />}
          {activeTab === "outreach" && <OutreachStrategyCard lead={lead} profile={profile} />}
          {activeTab === "evidence" && <SourceEvidenceCard lead={lead} profile={profile} />}
          {activeTab === "risks" && <NotesRisksCard lead={lead} profile={profile} />}
        </div>
        <div className="printProfileSections">
          <SnapshotCard title="P3 Snapshot"><SmartReport text={lead.p3Snapshot || lead.p3Card} empty={t.notSet} /></SnapshotCard>
          <SnapshotCard title="B3 Snapshot"><SmartReport text={lead.b3Snapshot || lead.b3Card} empty={t.notSet} /></SnapshotCard>
          <SnapshotCard title="InoFit Offer"><SmartReport text={lead.inofitOffer} empty={t.notSet} /></SnapshotCard>
          <PriorityScoringCard profile={profile} />
          <OutreachStrategyCard lead={lead} profile={profile} />
          <SourceEvidenceCard lead={lead} profile={profile} />
          <NotesRisksCard lead={lead} profile={profile} />
        </div>
      </section>
      <details className="editDrawer">
        <summary>{t.edit}</summary>
        <LeadForm t={t} lead={lead} setLead={setLead} />
        <div className="actions"><button className="primary" onClick={async () => { await api(`/leads/${id}`, { method: "PUT", body: lead }); refresh(); }}><Save size={17} /> {t.save}</button></div>
      </details>
    </>
  );
}

function LeadAvatar({ name }: { name?: string }) {
  return <div className="leadAvatarLarge">{leadInitials(name)}</div>;
}

function MetricTile({
  label,
  value,
  tone = "neutral",
  accent
}: {
  label: string;
  value: string;
  tone?: string;
  accent?: React.ReactNode;
}) {
  return (
    <div className={`metricTile ${tone}`}>
      <span>{label}</span>
      <b>{value}{accent}</b>
    </div>
  );
}

function CockpitOverview({
  lead,
  profile,
  building,
  buildError,
  onBuild,
  onAction,
  onTab
}: {
  lead: Lead;
  profile: any;
  building: string;
  buildError: string;
  onBuild: (section: "p3" | "b3" | "inofit") => void;
  onAction: (url: string, body?: Record<string, unknown>) => Promise<void>;
  onTab: (tab: string) => void;
}) {
  const stage = leadLifecycleStage(lead);
  return (
    <div className="cockpitGrid">
      <section className="cockpitCard identityCard">
        <CockpitCardTitle index="1" title="Identity & Contact" icon={<UserRound size={17} />} />
        <div className="identityList">
          <LinkRow icon={<Mail size={16} />} label="Email" href={lead.email ? `mailto:${lead.email}` : ""} value={lead.email} />
          <LinkRow icon={<Phone size={16} />} label="WhatsApp" href={whatsappUrl(lead.phone)} value={lead.phone} />
          <LinkRow icon={<Linkedin size={16} />} label="LinkedIn" href={leadLinkedinUrl(lead)} value={shortUrl(leadLinkedinUrl(lead))} />
          <InfoRow icon={<MapPin size={16} />} label="Location" value={profile.identity.location} />
          <InfoRow icon={<Building2 size={16} />} label="Company" value={profile.identity.company} />
          <InfoRow icon={<BriefcaseBusiness size={16} />} label="Industry / Role" value={profile.identity.current_role} />
        </div>
        <div className="identityFooter">
          <span>Lead ID: L-{String(lead.id || 0).padStart(4, "0")}</span>
          <SyncBadge value={lead.syncStatus} />
        </div>
      </section>

      <InsightCard index="2" icon={<Target size={17} />} title="Main Strategic Angle" value={profile.strategy.main_angle} tag={profile.priority.message_type || profile.priority.category} />
      <InsightCard index="3" icon={<TrendingUp size={17} />} title="Why This Lead Matters" value={profile.strategy.why_this_lead_matters} checks />
      <InsightCard index="4" icon={<CalendarDays size={17} />} title="Asset Needed / Deadline" value={profile.strategy.asset_needed} footer={`Target decision: ${profile.strategy.recommended_deadline || "-"}`} />

      <section className="cockpitCard scoringCard">
        <CockpitCardTitle index="5" title="Scoring Breakdown" icon={<Gauge size={17} />} />
        <div className="scoreWidget">
          <div className="scoreRing"><b>{profile.priority.score || 0}</b><span>/100</span></div>
          <div className="scoreRows">
            {scoreRows(profile).map((item) => (
              <div key={item.label}>
                <span>{item.label}</span>
                <b>{item.value}</b>
              </div>
            ))}
          </div>
        </div>
        {profile.score_warning && <ErrorNotice message={profile.score_warning} />}
      </section>

      <section className="cockpitCard inofitCard">
        <CockpitCardTitle index="6" title="InoFit Summary" icon={<Zap size={17} />} />
        <BuildableReport
          text={lead.inofitOffer}
          empty="No InoFit offer yet."
          label="Build InoFit"
          busy={building === "inofit"}
          error={buildError}
          onBuild={() => onBuild("inofit")}
        />
      </section>

      <section className="cockpitCard timelineCard">
        <CockpitCardTitle index="7" title="Outreach Status Timeline" icon={<Clock3Icon />} />
        <OutreachTimeline lead={lead} />
      </section>

      <section className="cockpitCard channelCard">
        <CockpitCardTitle index="8" title="Channels & Actions" icon={<MailCheck size={17} />} />
        <div className="channelActionList">
          <button onClick={() => lead.email && copyText(lead.email)} disabled={!lead.email}><Mail size={16} /> Email <span>{lead.email ? "Copy" : "Missing"}</span></button>
          <button onClick={() => leadLinkedinUrl(lead) && window.open(leadLinkedinUrl(lead), "_blank")} disabled={!leadLinkedinUrl(lead)}><Linkedin size={16} /> LinkedIn <span>{leadLinkedinUrl(lead) ? "Open" : "Missing"}</span></button>
          <button onClick={() => whatsappUrl(lead.phone) && window.open(whatsappUrl(lead.phone), "_blank")} disabled={!whatsappUrl(lead.phone)}><Phone size={16} /> WhatsApp <span>{whatsappUrl(lead.phone) ? "Open" : "Missing"}</span></button>
          <button onClick={() => onTab("outreach")}><MessageSquare size={16} /> Outreach <span>{lead.msg ? "Preview" : "Create"}</span></button>
          {!lead.dateMsgSent && <button onClick={() => onAction(`/leads/${lead.id}/mark-sent`)}><Send size={16} /> Mark Sent <span>{stage.label}</span></button>}
          {lead.dateMsgSent && !lead.answer && <button onClick={() => onAction(`/leads/${lead.id}/mark-replied`, { answer: "replied" })}><Check size={16} /> Mark Replied <span>Waiting</span></button>}
        </div>
      </section>

      <ReportDeck
        title="P3 Snapshot"
        icon={<Sparkles size={17} />}
        text={lead.p3Snapshot || lead.p3Card}
        empty="No P3 yet."
        label="Build P3"
        busy={building === "p3"}
        error={building !== "b3" ? buildError : ""}
        onBuild={() => onBuild("p3")}
        onOpen={() => onTab("p3")}
      />
      <ReportDeck
        title="B3 Snapshot"
        icon={<Building2 size={17} />}
        text={lead.b3Snapshot || lead.b3Card}
        empty="No B3 yet."
        label="Build B3"
        busy={building === "b3"}
        error={building !== "p3" ? buildError : ""}
        onBuild={() => onBuild("b3")}
        onOpen={() => onTab("b3")}
      />
      <section className="cockpitCard sourceCard">
        <CockpitCardTitle index="9" title="Source Evidence" icon={<FileText size={17} />} />
        <p>{profile.analysis.source_evidence.inference_notes}</p>
        <div className="miniFacts">
          <span>Role: {cleanPublicField(lead.jobTitle) || "-"}</span>
          <span>Company: {cleanPublicField(lead.company) || "-"}</span>
          <span>Confidence: {profile.priority.confidence || "-"}</span>
        </div>
      </section>
    </div>
  );
}

function CockpitCardTitle({ index, title, icon }: { index: string; title: string; icon: React.ReactNode }) {
  return <header className="cockpitCardTitle"><span>{icon}</span><h3>{index ? `${index}. ` : ""}{title}</h3></header>;
}

function InsightCard({
  index,
  icon,
  title,
  value,
  tag,
  footer,
  checks = false
}: {
  index: string;
  icon: React.ReactNode;
  title: string;
  value?: string;
  tag?: string;
  footer?: string;
  checks?: boolean;
}) {
  return (
    <section className="cockpitCard insightCard">
      <CockpitCardTitle index={index} title={title} icon={icon} />
      <p>{cleanInlineSummary(value || "") || "-"}</p>
      {checks && (
        <ul className="miniChecklist">
          {cleanInlineSummary(value || "").split(/[.;]/).filter(Boolean).slice(0, 3).map((item) => <li key={item}>{item.trim()}</li>)}
        </ul>
      )}
      {tag && <span className="softTag">{tag}</span>}
      {footer && <small>{footer}</small>}
    </section>
  );
}

function ReportDeck({
  title,
  icon,
  text,
  empty,
  label,
  busy,
  error,
  onBuild,
  onOpen
}: {
  title: string;
  icon: React.ReactNode;
  text?: unknown;
  empty: string;
  label: string;
  busy: boolean;
  error?: string;
  onBuild: () => void;
  onOpen: () => void;
}) {
  const blocks = parseReportBlocks(reportToText(text)).slice(0, 3);
  return (
    <section className="cockpitCard reportDeck">
      <CockpitCardTitle index="" title={title} icon={icon} />
      {hasReportContent(text) ? (
        <>
          <div className="miniReportCarousel">
            {blocks.map((block, index) => (
              <article key={index}>
                <b>{block.type === "heading" ? block.text : index === 0 ? "Summary" : `Insight ${index + 1}`}</b>
                <p>{block.type === "table" ? block.rows.flat().slice(0, 4).join(" • ") : block.type === "list" ? block.items.slice(0, 3).join(" • ") : block.text}</p>
              </article>
            ))}
          </div>
          <button onClick={onOpen}>View all <ExternalLink size={14} /></button>
        </>
      ) : (
        <BuildableReport text={text} empty={empty} label={label} busy={busy} error={error} onBuild={onBuild} />
      )}
    </section>
  );
}

function OutreachTimeline({ lead }: { lead: Lead }) {
  const current = leadGroupKey(lead);
  const steps = [
    ["new", "New", lead.id ? "Created" : "-"],
    ["ready", "Message", lead.msg ? "Ready" : "-"],
    ["waiting", "Reply", lead.dateMsgSent || "-"],
    ["followup", "Follow-up", lead.dateToFollowup || "-"],
    ["replied", "Meeting", lead.answer ? "Replied" : "-"],
    ["archived", "Nurture", lead.status === "archived" ? "Archived" : "-"]
  ];
  const currentIndex = Math.max(0, steps.findIndex(([key]) => key === current));
  return (
    <div className="outreachTimeline">
      {steps.map(([key, label, detail], index) => (
        <div className={`timelineStep ${index <= currentIndex ? "active" : ""} ${key === current ? "current" : ""}`} key={key}>
          <span></span>
          <b>{label}</b>
          <small>{detail}</small>
        </div>
      ))}
    </div>
  );
}

function LinkRow({ icon, label, href, value }: { icon: React.ReactNode; label: string; href?: string; value?: string }) {
  return (
    <div className="identityRow">
      <span>{icon}</span>
      <b>{label}</b>
      {href ? <a href={href} target="_blank" rel="noreferrer">{value || href}</a> : <em>Not set</em>}
    </div>
  );
}

function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value?: string }) {
  const clean = value && value !== "-" ? value : "";
  return (
    <div className="identityRow">
      <span>{icon}</span>
      <b>{label}</b>
      <em className={clean ? "hasValue" : ""}>{clean || "Not set"}</em>
    </div>
  );
}

function Clock3Icon() {
  return <Clock3Fallback />;
}

function Clock3Fallback() {
  return <Clock3 size={17} />;
}

function scoreRows(profile: any) {
  const b = profile.score_breakdown;
  return [
    { label: "Need Fit", value: b.relevance_to_inofamily },
    { label: "Authority", value: b.seniority_credibility },
    { label: "Timing", value: b.response_likelihood },
    { label: "Strategic Access", value: b.strategic_access },
    { label: "Conversion", value: b.conversion_potential }
  ];
}

function leadInitials(name?: string) {
  const parts = String(name || "Lead").split(/\s+/).filter(Boolean);
  return parts.slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "IL";
}

function shortUrl(value?: string) {
  if (!value) return "";
  return value.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
}

function LeadIntelligenceCard({ profile, lead }: { profile: any; lead: Lead }) {
  return (
    <section className="intelCard">
      <div className="intelTop">
        <div>
          <div className="snapshotChips">
            <PriorityBadge value={profile.priority.level} />
            <span>{profile.status.current_status}</span>
            <span>{profile.priority.category || "-"}</span>
            <span>{profile.priority.message_type || "-"}</span>
            <span>Confidence: {profile.priority.confidence || "-"}</span>
          </div>
          <h1>{profile.identity.name || "-"}</h1>
          <p>{[profile.identity.current_role, profile.identity.company, profile.identity.location].filter(Boolean).join(" • ") || "-"}</p>
        </div>
        <div className="snapshotScore">
          <PriorityBadge value={profile.priority.level} />
          <strong>{profile.priority.score || 0}</strong>
          <span>Priority score</span>
        </div>
      </div>
      <div className={`nextAction ${profile.priority.level === "P0" ? "urgent" : ""}`}>
        <span>Next Best Action</span>
        <b>{profile.strategy.next_best_action || "-"}</b>
      </div>
      <div className="intelGrid">
        <InfoLine label="Name" value={profile.identity.name} />
        <InfoLine label="Current Role" value={profile.identity.current_role} />
        <InfoLine label="Company / Organization" value={profile.identity.company} />
        <InfoLine label="Location" value={profile.identity.location} />
        <LinkLine label="LinkedIn URL" href={profile.identity.linkedin_url} value={profile.identity.linkedin_url} />
        <LinkLine label="Email" href={profile.identity.email ? `mailto:${profile.identity.email}` : ""} value={profile.identity.email} />
        <LinkLine label="Phone / WhatsApp" href={whatsappUrl(profile.identity.phone)} value={profile.identity.phone} />
        <InfoLine label="Priority Rank" value={String(profile.priority.rank || "-")} />
        <InfoLine label="Current Stage" value={profile.status.current_stage} />
        <InfoLine label="Message Sent" value={profile.status.message_sent ? "Yes" : "No"} />
        <InfoLine label="Follow-up Date" value={profile.status.follow_up_date} />
        <InfoLine label="Recommended Deadline" value={profile.strategy.recommended_deadline} />
      </div>
      <div className="intelSummaryGrid">
        <div>
          <h3>Main Strategic Angle</h3>
          <p>{profile.strategy.main_angle || "-"}</p>
        </div>
        <div>
          <h3>Why This Lead Matters</h3>
          <p>{profile.strategy.why_this_lead_matters || "-"}</p>
        </div>
        <div>
          <h3>Asset Needed</h3>
          <p>{profile.strategy.asset_needed || "-"}</p>
        </div>
      </div>
      <div className="leadCardLinks">
        {leadLinkedinUrl(lead) && <a href={leadLinkedinUrl(lead)} target="_blank" rel="noreferrer">LinkedIn</a>}
        {whatsappUrl(lead.phone) && <a href={whatsappUrl(lead.phone)} target="_blank" rel="noreferrer">WhatsApp</a>}
        {lead.email && <a href={`mailto:${lead.email}`}>Email</a>}
      </div>
    </section>
  );
}

function ProfileTabs({ active, onChange }: { active: string; onChange: (key: string) => void }) {
  const tabs = [
    ["overview", "Overview"],
    ["p3", "P3 Snapshot"],
    ["b3", "B3 Snapshot"],
    ["fit", "InoFit"],
    ["score", "Scoring"],
    ["outreach", "Outreach Message"],
    ["evidence", "Source Evidence"],
    ["risks", "Notes"]
  ];
  return (
    <div className="profileTabs">
      {tabs.map(([key, label]) => <button className={active === key ? "active" : ""} key={key} onClick={() => onChange(key)}>{label}</button>)}
    </div>
  );
}

function PriorityScoringCard({ profile }: { profile: any }) {
  const items = [
    ["Strategic Access", profile.score_breakdown.strategic_access, 25],
    ["Relevance to InoFamily", profile.score_breakdown.relevance_to_inofamily, 25],
    ["Conversion / Partnership Potential", profile.score_breakdown.conversion_potential, 20],
    ["Seniority & Credibility", profile.score_breakdown.seniority_credibility, 15],
    ["Response / Engagement Likelihood", profile.score_breakdown.response_likelihood, 15]
  ];
  return (
    <SnapshotCard title="Priority Scoring">
      <div className="scoreBreakdown">
        {items.map(([label, value, max]) => (
          <div key={String(label)}>
            <span>{label}</span>
            <b>{value} / {max}</b>
          </div>
        ))}
        <div className="scoreTotal"><span>Total</span><b>{profile.score_breakdown.total} / 100</b></div>
      </div>
      {profile.score_warning && <ErrorNotice message={profile.score_warning} />}
      <p>{profile.priority.reason}</p>
    </SnapshotCard>
  );
}

function OutreachStrategyCard({ lead, profile }: { lead: Lead; profile: any }) {
  return (
    <SnapshotCard title="Outreach Strategy">
      <InfoLine label="Recommended Positioning" value={profile.strategy.recommended_positioning} />
      <InfoLine label="Do Not Lead With" value={profile.strategy.do_not_lead_with.join(", ")} />
      <InfoLine label="Best CTA" value="20-minute strategic conversation" />
      <SmartReport text={lead.msg} empty="No outreach message yet." />
    </SnapshotCard>
  );
}

function SourceEvidenceCard({ lead, profile }: { lead: Lead; profile: any }) {
  return (
    <SnapshotCard title="Source Evidence">
      <InfoLine label="Source Type" value="LinkedIn PDF/profile and CRM fields" />
      <InfoLine label="Extracted Role" value={lead.jobTitle} />
      <InfoLine label="Extracted Company" value={lead.company} />
      <InfoLine label="Extracted Contact Info" value={[lead.email, lead.phone, leadLinkedinUrl(lead)].filter(Boolean).join(" • ")} />
      <InfoLine label="Confidence Level" value={profile.priority.confidence} />
      <h4>Evidence Summary</h4>
      <p>{profile.strategy.why_this_lead_matters}</p>
      <h4>Inference Notes</h4>
      <p>{profile.analysis.source_evidence.inference_notes}</p>
    </SnapshotCard>
  );
}

function NotesRisksCard({ lead, profile }: { lead: Lead; profile: any }) {
  return (
    <SnapshotCard title="Notes & Risks">
      <div className="doDont stacked">
        <div><b>Do</b><p>{profile.strategy.recommended_positioning || lead.salutationReason || "-"}</p></div>
        <div><b>Don't</b><p>{profile.strategy.do_not_lead_with.join(", ") || practicalAvoidText(lead) || "-"}</p></div>
      </div>
      <h4>Ethical Note</h4>
      <p>All insights are professional hypotheses based on available public/profile evidence. They should be validated in conversation and must not be treated as private personality facts.</p>
      {lead.evidenceLimitations && <><h4>Evidence Limitations</h4><p>{cleanInlineSummary(lead.evidenceLimitations)}</p></>}
    </SnapshotCard>
  );
}

export function Meetings({ t, lang }: { t: Copy; lang: Lang }) {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [meetings, setMeetings] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [calendarMsg, setCalendarMsg] = useState("");
  const [form, setForm] = useState({ leadId: "", startsAt: "", durationMinutes: 30, notes: "", addMeet: true });
  const refresh = () => {
    api("/leads").then(setLeads);
    api("/meetings").then(setMeetings);
    refreshCalendar();
  };
  useEffect(() => { refresh(); }, []);
  const selected = leads.find((l) => String(l.id) === form.leadId);
  async function refreshCalendar() {
    try {
      setCalendarMsg("");
      setEvents(await api("/google/calendar/events?days=45"));
    } catch (error) {
      setCalendarMsg(error instanceof Error ? error.message : String(error));
    }
  }
  async function save() {
    await api("/meetings", { method: "POST", body: {
      ...form,
      leadId: Number(form.leadId),
      title: `InoFamily - ${selected?.name || "Meeting"}`,
      email: selected?.email || ""
    }});
    refresh();
  }
  return (
    <>
      <Header title={t.pages.meetingsTitle} subtitle={t.pages.meetingsSub} />
      <div className="meetingsLayout">
        <Panel title={t.actions.createMeeting}>
          <div className="formgrid compact">
            <label>{t.fields.lead}<select value={form.leadId} onChange={(e) => setForm({ ...form, leadId: e.target.value })}><option value="">-</option>{leads.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
            <label>{t.fields.start}<input type="datetime-local" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} /></label>
            <label>{t.fields.duration}<select value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}>{[15, 20, 30, 60].map(n => <option key={n}>{n}</option>)}</select></label>
            <label>{t.fields.meet}<select value={String(form.addMeet)} onChange={(e) => setForm({ ...form, addMeet: e.target.value === "true" })}><option value="true">Yes</option><option value="false">No</option></select></label>
          </div>
          <textarea placeholder={t.fields.notes} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          <button className="primary" onClick={save}><CalendarDays size={17} /> {t.actions.createMeeting}</button>
        </Panel>
        <Panel title={t.calendar.googleEvents}>
          <div className="panelToolbar">
            <button onClick={refreshCalendar}><RefreshCw size={16} /> {t.calendar.refresh}</button>
          </div>
          {calendarMsg && <p className="error">{calendarMsg}</p>}
          <div className="calendarList scrollArea">
            {events.map((event) => (
              <article className="calendarEvent" key={event.id}>
                <time>{dateLocal(event.startsAt, lang)}</time>
                <div>
                  <h3>{event.title}</h3>
                  <p>{event.attendees?.length ? `${t.calendar.attendees}: ${event.attendees.map((a: any) => a.email).filter(Boolean).join(", ")}` : ""}</p>
                </div>
                <div className="eventActions">
                  {event.meetLink && <a href={event.meetLink} target="_blank" rel="noreferrer">{t.calendar.openMeet}</a>}
                  {event.htmlLink && <a href={event.htmlLink} target="_blank" rel="noreferrer">{t.calendar.openCalendar}</a>}
                </div>
              </article>
            ))}
            {events.length === 0 && !calendarMsg && <div className="empty">{t.noRows}</div>}
          </div>
        </Panel>
      </div>
      <Panel title={t.calendar.crmMeetings}>
        <DataStack empty={t.noRows}>
          {meetings.map(m => <div className="row" key={m.id}><span>{m.title}</span><b>{dateLocal(m.starts_at, lang)}</b></div>)}
        </DataStack>
      </Panel>
    </>
  );
}

export function EmailsPage({ t, lang }: { t: Copy; lang: Lang }) {
  const [messages, setMessages] = useState<any[]>([]);
  const [msg, setMsg] = useState("");
  const [sending, setSending] = useState(false);
  const [form, setForm] = useState({ to: "", cc: "", bcc: "", subject: "", body: "" });

  async function refresh() {
    try {
      setMsg("");
      setMessages(await api("/google/gmail/messages?maxResults=20"));
    } catch (error) {
      setMsg(error instanceof Error ? error.message : String(error));
    }
  }

  useEffect(() => { refresh(); }, []);

  async function send() {
    if (!confirm(t.email.confirm)) return;
    try {
      setSending(true);
      const result = await api("/google/gmail/send", { method: "POST", body: form });
      setMsg(`${t.email.sent}: ${result.id || ""}`);
      setForm({ to: "", cc: "", bcc: "", subject: "", body: "" });
      refresh();
    } catch (error) {
      setMsg(error instanceof Error ? error.message : String(error));
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <Header title={t.pages.emailsTitle} subtitle={t.pages.emailsSub} />
      <div className="emailLayout">
        <Panel title={t.email.inbox}>
          <div className="panelToolbar">
            <button onClick={refresh}><RefreshCw size={16} /> {t.email.refresh}</button>
          </div>
          {msg && <p className={msg.includes(t.email.sent) ? "success" : "notice"}>{msg}</p>}
          <div className="mailList scrollArea">
            {messages.map((mail) => (
              <article className="mailItem" key={mail.id}>
                <div>
                  <strong>{mail.subject}</strong>
                  <p>{mail.snippet}</p>
                </div>
                <aside>
                  <span>{mail.from}</span>
                  <time>{mail.date ? dateLocal(mail.date, lang) : ""}</time>
                </aside>
              </article>
            ))}
            {messages.length === 0 && !msg && <div className="empty">{t.noRows}</div>}
          </div>
        </Panel>
        <Panel title={t.email.compose}>
          <div className="formgrid compact">
            <label>{t.email.to}<input value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} /></label>
            <label>{t.email.subject}<input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></label>
            <label>{t.email.cc}<input value={form.cc} onChange={(e) => setForm({ ...form, cc: e.target.value })} /></label>
            <label>{t.email.bcc}<input value={form.bcc} onChange={(e) => setForm({ ...form, bcc: e.target.value })} /></label>
          </div>
          <label className="wide">{t.email.body}<textarea value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} /></label>
          <div className="actions"><button className="primary" onClick={send} disabled={sending}><Send size={16} /> {sending ? "..." : t.email.send}</button></div>
        </Panel>
      </div>
    </>
  );
}

export function SettingsPage({ t }: { t: Copy }) {
  const [s, setS] = useState<any>({ spreadsheetId: "", sheetName: "Sheet1", syncMode: "manual" });
  const [msg, setMsg] = useState("");
  const [backendOk, setBackendOk] = useState<boolean | null>(null);
  const [googleStatus, setGoogleStatus] = useState<any>(null);
  useEffect(() => {
    api("/health").then(() => setBackendOk(true)).catch(() => setBackendOk(false));
    api("/settings").then(setS).catch((error) => setMsg(error.message));
    api("/google/status").then(setGoogleStatus).catch(() => setGoogleStatus(null));
  }, []);
  async function save() {
    try {
      await api("/settings", { method: "PUT", body: s });
      setMsg(t.saved);
    } catch (error) {
      setMsg(error instanceof Error ? error.message : String(error));
    }
  }
  async function connect() {
    try {
      const out = await api("/google/auth-url");
      window.open(out.url, "_blank");
      setMsg(t.messages.oauthOpened);
    } catch (error) {
      setMsg(error instanceof Error ? error.message : String(error));
    }
  }
  async function reconnect() {
    try {
      await api("/google/disconnect", { method: "POST", body: {} });
      const out = await api("/google/auth-url");
      window.open(out.url, "_blank");
      setMsg(t.messages.reconnecting);
      api("/google/status").then(setGoogleStatus).catch(() => setGoogleStatus(null));
    } catch (error) {
      setMsg(error instanceof Error ? error.message : String(error));
    }
  }
  async function action(path: string) {
    try {
      setMsg("...");
      const out = await api(path, { method: "POST", body: s });
      if (path.includes("/sheets/test")) {
        setMsg(`${t.messages.sheetOk}: ${out.sheetName}. ${(out.headers || []).join(" | ")}`);
      } else {
        setMsg(JSON.stringify(out));
      }
      api("/google/status").then(setGoogleStatus).catch(() => setGoogleStatus(null));
    } catch (error) {
      setMsg(error instanceof Error ? error.message : String(error));
    }
  }
  return (
    <>
      <Header title={t.pages.settingsTitle} subtitle={t.pages.settingsSub} />
      <Panel title="Google">
        <div className="statusGrid">
          <StatusItem ok={backendOk === true} label={backendOk === true ? t.status.backendOn : t.status.backendOff} />
          <StatusItem ok={Boolean(googleStatus?.oauthConfigured)} label={googleStatus?.oauthConfigured ? t.status.oauthOn : t.status.oauthOff} />
          <StatusItem ok={Boolean(googleStatus?.hasStoredToken)} label={googleStatus?.hasStoredToken ? t.status.tokenOn : t.status.tokenOff} />
        </div>
        {googleStatus?.connectedEmail && <p className="success">{t.status.account}: {googleStatus.connectedEmail}</p>}
        {googleStatus?.redirectUri && <p className="hint">Redirect URI: {googleStatus.redirectUri}</p>}
        <div className="formgrid compact">
          <label>{t.fields.spreadsheet}<input value={s.spreadsheetId || ""} onChange={(e) => setS({ ...s, spreadsheetId: e.target.value })} /></label>
          <label>{t.fields.sheetName}<input value={s.sheetName || "Sheet1"} onChange={(e) => setS({ ...s, sheetName: e.target.value })} /></label>
          <label>{t.fields.syncMode}<select value={s.syncMode || "manual"} onChange={(e) => setS({ ...s, syncMode: e.target.value })}><option value="manual">Manual</option><option value="auto">Auto</option></select></label>
        </div>
        <div className="actions">
          <button onClick={save}><Save size={16} /> {t.save}</button>
          <button onClick={connect}>{t.actions.connectOAuth}</button>
          <button onClick={reconnect}>{t.actions.reconnectGoogle}</button>
          <button onClick={() => action("/google/sheets/test")}>{t.actions.testSheet}</button>
          <button onClick={() => action("/google/sheets/pull")}><RefreshCw size={16} /> {t.actions.pullSheet}</button>
          <button onClick={() => action("/google/sheets/push")}>{t.actions.pushSheet}</button>
          <button onClick={() => action("/google/calendar/test")}>{t.actions.testCalendar}</button>
        </div>
        {msg && <p className="notice">{msg}</p>}
      </Panel>
    </>
  );
}

export function SyncLogs({ t }: { t: Copy }) {
  const [logs, setLogs] = useState<any[]>([]);
  useEffect(() => { api("/sync/logs").then(setLogs); }, []);
  return (
    <>
      <Header title={t.pages.logsTitle} subtitle={t.pages.logsSub} />
      <Panel title={t.nav.logs}>
        <DataStack empty={t.noRows}>{logs.map(l => <div className="row" key={l.id}><span>{l.action} • {l.detail}</span><b>{l.status}</b></div>)}</DataStack>
      </Panel>
    </>
  );
}

function LeadForm({ t, lead, setLead }: { t: Copy; lead: Lead; setLead: (lead: Lead) => void }) {
  const coreFields: [keyof Lead, string, "textarea" | "input"][] = [
    ["name", t.fields.name, "input"], ["company", t.fields.company, "input"], ["jobTitle", t.fields.jobTitle, "input"], ["location", t.fields.location, "input"],
    ["linkedinUrl", t.fields.linkedinUrl, "input"], ["email", t.fields.email, "input"], ["phone", t.fields.phone, "input"],
    ["priorityScore", t.fields.priorityScore, "input"], ["priorityLevel", t.fields.priorityLevel, "input"], ["contactCategory", t.fields.contactCategory, "input"],
    ["messageType", t.fields.messageType, "input"], ["platform", t.fields.platform, "input"], ["priorityAction", t.fields.priorityAction, "input"],
    ["dateMsgSent", t.fields.dateMsgSent, "input"], ["dateToFollowup", t.fields.dateToFollowup, "input"], ["answer", t.fields.answer, "input"]
  ];
  const messageFields: [keyof Lead, string, "textarea" | "input"][] = [
    ["msg", t.fields.msg, "textarea"],
    ["salutationChoice", "Salutation", "input"],
    ["salutationReason", "Salutation Reason", "textarea"],
    ["outreachInternalNote", "Internal Note", "textarea"]
  ];
  const analysisFields: [keyof Lead, string, "textarea" | "input"][] = [
    ["p3Snapshot", "P3 Snapshot", "textarea"], ["p3Card", "P3 Card", "textarea"],
    ["b3Snapshot", "B3 Snapshot", "textarea"], ["b3Card", "B3 Card", "textarea"], ["inofitOffer", "InoFit Offer", "textarea"]
  ];
  const renderField = ([key, label, type]: [keyof Lead, string, "textarea" | "input"]) => (
    <label className={type === "textarea" ? "wide" : ""} key={key}>{label}
      {type === "textarea"
        ? <textarea value={String(lead[key] || "")} onChange={(e) => setLead({ ...lead, [key]: e.target.value })} />
        : <input value={String(lead[key] || "")} onChange={(e) => setLead({ ...lead, [key]: key === "priorityScore" ? Number(e.target.value) : e.target.value })} />}
    </label>
  );
  return (
    <Panel title={t.pages.profileSub}>
      <div className="formgrid dense">{coreFields.map(renderField)}</div>
      <div className="formSections">
        <details open>
          <summary>Outreach</summary>
          <div className="formgrid dense">{messageFields.map(renderField)}</div>
        </details>
        <details>
          <summary>P3 / B3 / InoFit</summary>
          <div className="formgrid dense">{analysisFields.map(renderField)}</div>
        </details>
      </div>
    </Panel>
  );
}

function LeadTable({ t, leads, onOpen, extra }: { t: Copy; leads: Lead[]; onOpen: (id: number) => void; extra?: (l: Lead) => React.ReactNode }) {
  return (
    <Panel title={`${leads.length} ${t.nav.leads}`}>
      <div className="table">
        <div className="thead">
          <span>{t.table.lead}</span><span>{t.table.company}</span><span>{t.table.priority}</span><span>{t.table.sent}</span><span>{t.table.followup}</span><span>{t.table.status}</span><span>{t.table.action}</span>
        </div>
        {leads.map((l) => (
          <div className="trow" key={l.id}>
            <span className="leadCell"><strong>{l.name || "-"}</strong><small>{l.jobTitle || l.email || "-"}</small></span>
            <span>{cleanPublicField(l.company) || "-"}</span>
            <span><PriorityBadge value={l.priorityLevel} /></span>
            <span>{l.dateMsgSent || t.status.notSent}</span>
            <span>{l.dateToFollowup || "-"}</span>
            <span><SyncBadge value={l.syncStatus} /></span>
            <span className="rowActions"><button onClick={() => onOpen(l.id!)}>{t.open}</button>{extra?.(l)}</span>
          </div>
        ))}
        {leads.length === 0 && <div className="empty">{t.noRows}</div>}
      </div>
    </Panel>
  );
}

function Header({ title, subtitle }: { title: string; subtitle: string }) {
  return <header className="pagehead"><div><h1>{title}</h1><p>{subtitle}</p></div></header>;
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="panel"><div className="panelHead"><h2>{title}</h2></div>{children}</section>;
}

function LoadingButton({
  busy,
  children,
  icon,
  className = "",
  disabled,
  onClick
}: {
  busy: boolean;
  children: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button className={className} onClick={onClick} disabled={disabled || busy}>
      {busy ? <span className="buttonSpinner" /> : icon}
      <span>{children}</span>
    </button>
  );
}

function TextPanel({ t, title, text }: { t: Copy; title: string; text?: string }) {
  return <Panel title={title}><SmartReport text={text} empty={t.notSet} /></Panel>;
}

function SnapshotCard({
  title,
  children,
  empty = false,
  emptyText,
  size = "normal"
}: {
  title: string;
  children: React.ReactNode;
  empty?: boolean;
  emptyText?: string;
  size?: "normal" | "compact" | "featured";
}) {
  const className = `snapshotCard ${size !== "normal" ? size : ""} ${empty ? "emptyCard" : ""}`.trim();
  if (empty) {
    return <article className={className}><h3>{title}</h3><p>{emptyText || ""}</p></article>;
  }
  return <article className={className}><h3>{title}</h3>{children}</article>;
}

function BuildableReport({
  text,
  empty,
  label,
  busy,
  error,
  onBuild
}: {
  text?: unknown;
  empty: string;
  label: string;
  busy: boolean;
  error?: string;
  onBuild: () => void;
}) {
  if (hasReportContent(text)) return <SmartReport text={text} empty={empty} />;
  return (
    <div className="buildableEmpty">
      <div>
        <p>{empty}</p>
        {error && <ErrorNotice message={error} />}
      </div>
      <LoadingButton className="primary" busy={busy} onClick={onBuild} disabled={busy} icon={<Sparkles size={16} />}>
        {label}
      </LoadingButton>
    </div>
  );
}

function ErrorNotice({ message }: { message: string }) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const canReauth = /Google Cloud|Vertex AI|Re-authenticate|invalid_rapt|invalid_grant/i.test(message);
  async function reauth() {
    setBusy(true);
    setStatus("");
    try {
      await api("/google-cloud/reauth", { method: "POST", body: {} });
      setStatus("صفحه ورود Google Cloud باز شد. بعد از تکمیل ورود، دوباره همین دکمه را امتحان کن.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="error errorNotice">
      <p>{message}</p>
      {canReauth && (
        <div className="errorActions">
          <LoadingButton busy={busy} onClick={reauth} disabled={busy} icon={<RefreshCw size={16} />}>
            Re-authenticate Google Cloud
          </LoadingButton>
          {status && <span>{status}</span>}
        </div>
      )}
    </div>
  );
}

function SmartReport({ text, empty, compact = false }: { text?: unknown; empty: string; compact?: boolean }) {
  const value = reportToText(text).trim();
  if (!value) return <p>{empty}</p>;
  const blocks = parseReportBlocks(value);
  return (
    <div className={`smartReport ${compact ? "compact" : ""}`}>
      {blocks.map((block, index) => {
        if (block.type === "heading") return <h4 key={index}>{block.text}</h4>;
        if (block.type === "list") return <ul key={index}>{block.items.map((item, i) => <li key={i}>{item}</li>)}</ul>;
        if (block.type === "table") return (
          <div className="reportTableWrap" key={index}>
            <table className="reportTable">
              <tbody>
                {block.rows.map((row, r) => (
                  <tr key={r}>{row.map((cell, c) => <td key={c}>{cell}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        return <p key={index}>{block.text}</p>;
      })}
    </div>
  );
}

type ReportBlock =
  | { type: "heading"; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; items: string[] }
  | { type: "table"; rows: string[][] };

function parseReportBlocks(text: string): ReportBlock[] {
  const lines = text.replace(/\r/g, "").split("\n").map(cleanMarkdownLine);
  const blocks: ReportBlock[] = [];
  let paragraph: string[] = [];
  let list: string[] = [];
  let table: string[][] = [];
  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push({ type: "paragraph", text: paragraph.join(" ").replace(/\s+/g, " ").trim() });
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list.length) {
      blocks.push({ type: "list", items: list });
      list = [];
    }
  };
  const flushTable = () => {
    const rows = table.filter((row) => row.some(Boolean) && !row.every((cell) => /^:?-{2,}:?$/.test(cell)));
    if (rows.length) blocks.push({ type: "table", rows });
    table = [];
  };

  for (const line of lines) {
    if (!line) {
      flushParagraph();
      flushList();
      flushTable();
      continue;
    }
    const tableRow = parseTableRow(line);
    if (tableRow) {
      flushParagraph();
      flushList();
      table.push(tableRow);
      continue;
    }
    flushTable();
    const heading = line.match(/^(#{1,4})\s+(.+)$/);
    if (heading) {
      flushParagraph();
      flushList();
      blocks.push({ type: "heading", text: stripMarkdown(heading[2]) });
      continue;
    }
    const bullet = line.match(/^[-*]\s+(.+)$/);
    if (bullet) {
      flushParagraph();
      list.push(stripMarkdown(bullet[1]));
      continue;
    }
    flushList();
    paragraph.push(stripMarkdown(line));
  }
  flushParagraph();
  flushList();
  flushTable();
  return blocks.slice(0, 18);
}

function cleanMarkdownLine(line: string) {
  return line.trim().replace(/^>\s?/, "");
}

function parseTableRow(line: string) {
  if (!line.includes("|")) return null;
  const cells = line.split("|").map((cell) => stripMarkdown(cell.trim())).filter((cell, index, arr) => cell || (index > 0 && index < arr.length - 1));
  return cells.length >= 2 ? cells : null;
}

function stripMarkdown(value: string) {
  return value
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[(.*?)\]\((.*?)\)/g, "$1")
    .replace(/^#+\s*/, "")
    .trim();
}

function reportToText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) {
    return value.map((item) => {
      if (typeof item === "string") return `- ${item}`;
      if (item && typeof item === "object") return objectToReportLines(item as Record<string, unknown>).map((line: string) => `- ${line}`).join("\n");
      return `- ${String(item)}`;
    }).join("\n");
  }
  if (typeof value === "object") return objectToReportLines(value as Record<string, unknown>).join("\n");
  return String(value);
}

function hasReportContent(value: unknown) {
  const text = reportToText(value).replace(/\s+/g, " ").trim().toLowerCase();
  return Boolean(text && text !== "not set" && text !== "ثبت نشده" && text !== "-" && text !== "null" && text !== "undefined");
}

function objectToReportLines(value: Record<string, unknown>): string[] {
  return Object.entries(value).map(([key, item]) => {
    const label = humanizeKey(key);
    if (Array.isArray(item)) return `| ${label} | ${item.map((part) => reportInline(part)).join(", ")} |`;
    if (item && typeof item === "object") return `## ${label}\n${objectToReportLines(item as Record<string, unknown>).join("\n")}`;
    return `| ${label} | ${reportInline(item)} |`;
  });
}

function reportInline(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map(reportInline).join(", ");
  if (typeof value === "object") {
    return Object.entries(value as Record<string, unknown>)
      .map(([key, item]) => `${humanizeKey(key)}: ${reportInline(item)}`)
      .join("; ");
  }
  return String(value);
}

function humanizeKey(key: string) {
  return key
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function InfoLine({ label, value }: { label: string; value?: string }) {
  return <div className="infoLine"><span>{label}</span><b>{value || "-"}</b></div>;
}

function LinkLine({ label, href, value }: { label: string; href?: string; value?: string }) {
  return (
    <div className="infoLine">
      <span>{label}</span>
      {href ? <a href={href} target="_blank" rel="noreferrer">{value || href}</a> : <b>-</b>}
    </div>
  );
}

function CompactLead({ lead }: { lead: Lead }) {
  return <div className="row"><span>{lead.name || "-"}</span><b>{lead.priorityAction || lead.priorityLevel || "-"}</b></div>;
}

function PriorityBadge({ value }: { value?: string }) {
  const level = (value || "-").toUpperCase();
  return <span className={`badge priority ${level}`}>{level}</span>;
}

function leadLifecycleStage(lead: Lead) {
  if (lead.status === "archived") return { label: "Archived", next: "Restore or nurture later", tone: "muted" };
  if (lead.answer?.trim() || lead.status === "replied") return { label: "Replied", next: "Review response", tone: "success" };
  if (lead.lifecycleAction === "archive_review") return { label: "No response", next: "Confirm archive", tone: "danger" };
  if (lead.followupStatus === "sent" || lead.status === "followup_waiting_response") return { label: "Follow-up sent", next: "Wait for reply", tone: "warning" };
  if (lead.dateMsgSent) {
    const due = isDue(lead.dateToFollowup);
    return {
      label: due ? "Follow-up due" : "Waiting reply",
      next: due ? "Create/send follow-up" : `Follow-up ${lead.dateToFollowup || "scheduled"}`,
      tone: due ? "warning" : "info"
    };
  }
  if (lead.msg?.trim()) return { label: "Message ready", next: "Mark sent after outreach", tone: "ready" };
  return { label: "No message", next: "Create message", tone: "new" };
}

function groupLeadsByStage(leads: Lead[]) {
  const order = [
    { key: "new", title: "New / Needs message", tone: "new" },
    { key: "ready", title: "Message ready", tone: "ready" },
    { key: "waiting", title: "Waiting for reply", tone: "info" },
    { key: "followup", title: "Follow-up due", tone: "warning" },
    { key: "replied", title: "Replied", tone: "success" },
    { key: "archive", title: "Archive review", tone: "danger" },
    { key: "archived", title: "Archived / Nurture", tone: "muted" }
  ];
  const buckets = new Map(order.map((item) => [item.key, [] as Lead[]]));
  leads.forEach((lead) => {
    const key = leadGroupKey(lead);
    buckets.get(key)?.push(lead);
  });
  return order
    .map((item) => ({ ...item, items: buckets.get(item.key) || [] }))
    .filter((item) => item.items.length);
}

function leadGroupKey(lead: Lead) {
  if (lead.status === "archived") return "archived";
  if (lead.answer?.trim() || lead.status === "replied") return "replied";
  if (lead.lifecycleAction === "archive_review") return "archive";
  if (lead.dateMsgSent && isDue(lead.dateToFollowup)) return "followup";
  if (lead.dateMsgSent) return "waiting";
  if (lead.msg?.trim()) return "ready";
  return "new";
}

function isDue(value?: string) {
  if (!value) return false;
  const due = new Date(`${value}T23:59:59`);
  if (Number.isNaN(due.getTime())) return false;
  return due.getTime() <= Date.now();
}

function SyncBadge({ value }: { value?: string }) {
  const status = value || "local";
  const label = status === "dirty" ? "Needs sync" : status === "synced" ? "Synced" : "Local";
  return <span className={`badge sync ${status}`}>{label}</span>;
}

function StatusItem({ ok, label }: { ok: boolean; label: string }) {
  return <div className={`statusItem ${ok ? "ok" : "bad"}`}>{ok ? <CheckCircle2 size={17} /> : <Database size={17} />}<span>{label}</span></div>;
}

function DataStack({ children, empty }: { children: React.ReactNode; empty: string }) {
  const count = React.Children.count(children);
  return <div className="dataStack">{count ? children : <div className="empty">{empty}</div>}</div>;
}

function friendlyApiError(error: unknown) {
  const raw = typeof error === "string" ? error : JSON.stringify(error || "");
  let text = raw;
  try {
    const parsed = JSON.parse(raw);
    text = [
      parsed.error,
      parsed.error_description,
      parsed.error_subtype,
      parsed.message
    ].filter(Boolean).join(" ");
  } catch {
    // Keep the original text when the backend already returned a readable error.
  }
  if (/invalid_grant|invalid_rapt/i.test(text)) {
    return "Google Cloud / Vertex AI session has expired. Re-authenticate Google Cloud, then retry Create message.";
  }
  if (/RESOURCE_EXHAUSTED|Resource exhausted|\"code\":429/i.test(text)) {
    return "Gemini/Vertex quota is temporarily exhausted. Please wait a minute and retry.";
  }
  return raw;
}

function dateLocal(value?: string, lang: Lang = "fa") {
  if (!value) return "-";
  return new Date(value).toLocaleString(lang === "fa" ? "fa-IR" : "en-US");
}

function clipText(value?: string, max = 420) {
  const clean = String(value || "").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  return clean.length > max ? `${clean.slice(0, max).trim()}...` : clean;
}

function firstMeaningfulLine(value?: string) {
  return String(value || "")
    .split(/\n+/)
    .map(cleanMarkdownLine)
    .filter((line) => !/^#{1,4}\s+/.test(line) && !line.includes("|---") && !/^\|?\s*[-:]{2,}/.test(line))
    .map((line) => stripMarkdown(line.replace(/^[-*#\s]+/, "").trim()))
    .find((line) => line.length > 24);
}

function cleanInlineSummary(value?: string) {
  return stripMarkdown(String(value || ""))
    .replace(/\|/g, " ")
    .replace(/^[\s:-]+/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function leadCardSummary(lead: Lead, max = 160) {
  const source = firstMeaningfulLine(lead.p3Snapshot)
    || firstMeaningfulLine(lead.b3Snapshot)
    || firstMeaningfulLine(lead.inofitOffer)
    || lead.priorityAction
    || "";
  return clipText(cleanInlineSummary(source), max);
}

function findLeadInText(leads: Lead[], text: string) {
  const normalized = normalizeSearchText(text);
  return leads
    .map((lead) => ({ lead, score: leadMatchScore(lead, normalized) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)[0]?.lead;
}

function leadMatchScore(lead: Lead, text: string) {
  const name = normalizeSearchText(lead.name || "");
  const company = normalizeSearchText(lead.company || "");
  if (name && text.includes(name)) return 100;
  const parts = name.split(" ").filter((part) => part.length > 2);
  const matchedParts = parts.filter((part) => text.includes(part)).length;
  const companyScore = company && text.includes(company) ? 20 : 0;
  return matchedParts * 12 + companyScore;
}

function normalizeSearchText(value: string) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
}

function leadProfileBrief(lead: Lead) {
  const lines = [
    `${lead.name || "Lead"}`,
    [cleanPublicField(lead.jobTitle), cleanPublicField(lead.company), cleanPublicField(lead.location)].filter(Boolean).join(" • "),
    `Stage: ${leadLifecycleStage(lead).label}`,
    `Priority: ${lead.priorityLevel || "-"} / ${lead.priorityScore || 0}`,
    leadCardSummary(lead, 420),
    lead.inofitOffer ? `InoFit: ${clipText(cleanInlineSummary(firstMeaningfulLine(lead.inofitOffer) || lead.inofitOffer), 320)}` : "",
    lead.priorityAction ? `Next angle: ${cleanInlineSummary(lead.priorityAction)}` : ""
  ].filter(Boolean);
  return lines.join("\n");
}

function buildInoProfileV2(lead: Lead, empty = "-") {
  const stage = leadLifecycleStage(lead);
  const score = Number(lead.priorityScore || 0);
  const breakdown = scoreBreakdown(score);
  const expectedLevel = priorityLevelForLead(lead, score);
  const scoreWarning = expectedLevel && lead.priorityLevel && expectedLevel !== String(lead.priorityLevel).toUpperCase()
    ? `Priority warning: score/status suggests ${expectedLevel}, but lead is marked ${lead.priorityLevel}.`
    : "";
  const why = hypothesisText(leadCardSummary(lead, 520) || lead.inofitOffer || lead.priorityAction || "");
  const nextAction = leadNextBestAction(lead);
  return {
    identity: {
      name: lead.name || empty,
      current_role: cleanPublicField(lead.jobTitle) || empty,
      company: cleanPublicField(lead.company) || empty,
      location: cleanPublicField(lead.location) || empty,
      linkedin_url: leadLinkedinUrl(lead) || "",
      email: lead.email || "",
      phone: lead.phone || ""
    },
    priority: {
      rank: lead.priorityRank || "",
      score,
      level: lead.priorityLevel || priorityLevelForScore(score),
      category: lead.contactCategory || "",
      message_type: lead.messageType || lead.platform || "",
      confidence: lead.confidence || "Medium",
      reason: `Total score is calculated from the visible breakdown. ${scoreWarning || ""}`.trim()
    },
    score_breakdown: breakdown,
    status: {
      current_status: stage.label,
      connection_status: lead.status || "",
      message_sent: Boolean(lead.dateMsgSent),
      date_msg_sent: lead.dateMsgSent || "",
      follow_up_date: lead.dateToFollowup || "",
      last_answer: lead.answer || "",
      current_stage: stage.next
    },
    strategy: {
      main_angle: cleanInlineSummary(lead.priorityAction || firstMeaningfulLine(lead.inofitOffer) || leadCardSummary(lead, 140)),
      why_this_lead_matters: why || empty,
      recommended_positioning: cleanInlineSummary(firstMeaningfulLine(lead.inofitOffer) || lead.priorityAction || "Position InoFamily as an API-first custom software and workflow partner."),
      do_not_lead_with: practicalAvoidList(lead),
      next_best_action: nextAction,
      asset_needed: leadAssetNeeded(lead),
      recommended_deadline: leadRecommendedDeadline(lead)
    },
    analysis: {
      p3_snapshot: lead.p3Snapshot || lead.p3Card || "",
      b3_snapshot: lead.b3Snapshot || lead.b3Card || "",
      inofit_offer: lead.inofitOffer || "",
      outreach_message: lead.msg || "",
      source_evidence: {
        inference_notes: lead.evidenceLimitations
          ? cleanInlineSummary(lead.evidenceLimitations)
          : "The strategic angle is inferred from available CRM/profile evidence and should be validated in conversation."
      },
      notes_risks: practicalAvoidList(lead)
    },
    score_warning: scoreWarning
  };
}

function leadIntelligenceMarkdown(profile: any) {
  return `## Lead Intelligence Card

Name: ${profile.identity.name}
Current Role: ${profile.identity.current_role}
Company / Organization: ${profile.identity.company}
Location: ${profile.identity.location}
LinkedIn URL: ${profile.identity.linkedin_url || "-"}
Email: ${profile.identity.email || "-"}
Phone / WhatsApp: ${profile.identity.phone || "-"}
Persona / Contact Category: ${profile.priority.category || "-"}
Priority Level: ${profile.priority.level || "-"}
Priority Score: ${profile.priority.score || 0} / 100
Priority Rank: ${profile.priority.rank || "-"}
Message Type: ${profile.priority.message_type || "-"}
Current Outreach Status: ${profile.status.current_status}
Main Strategic Angle: ${profile.strategy.main_angle || "-"}
Next Best Action: ${profile.strategy.next_best_action || "-"}
Asset Needed: ${profile.strategy.asset_needed || "-"}
Recommended Deadline: ${profile.strategy.recommended_deadline || "-"}
Confidence Level: ${profile.priority.confidence || "-"}

Why This Lead Matters:
${profile.strategy.why_this_lead_matters || "-"}`;
}

function fullLeadMarkdown(lead: Lead) {
  const profile = buildInoProfileV2(lead, "-");
  return `# Lead Profile Card — ${lead.name || "Lead"}

${leadIntelligenceMarkdown(profile)}

## P3 Snapshot

${reportToText(lead.p3Snapshot || lead.p3Card) || "-"}

## B3 Snapshot

${reportToText(lead.b3Snapshot || lead.b3Card) || "-"}

## InoFit Offer

${reportToText(lead.inofitOffer) || "-"}

## Priority Scoring

${prioritySummaryText(profile)}

## Outreach Strategy

${reportToText(lead.msg) || "-"}

## Source Evidence

Source Type: LinkedIn PDF/profile and CRM fields
Extracted Role: ${lead.jobTitle || "-"}
Extracted Company: ${lead.company || "-"}
Extracted Contact Info: ${[lead.email, lead.phone, leadLinkedinUrl(lead)].filter(Boolean).join(" • ") || "-"}
Inference Notes: ${profile.analysis.source_evidence.inference_notes}

## Notes & Risks

${profile.strategy.do_not_lead_with.map((item: string) => `- ${item}`).join("\n") || "-"}`;
}

function prioritySummaryText(profile: any) {
  const b = profile.score_breakdown;
  return [
    `Priority: ${profile.priority.level} (${profile.priority.score}/100)`,
    `Strategic Access: ${b.strategic_access}/25`,
    `Relevance to InoFamily: ${b.relevance_to_inofamily}/25`,
    `Conversion or Partnership Potential: ${b.conversion_potential}/20`,
    `Seniority & Credibility: ${b.seniority_credibility}/15`,
    `Response or Engagement Likelihood: ${b.response_likelihood}/15`,
    `Total: ${b.total}/100`,
    profile.score_warning || ""
  ].filter(Boolean).join("\n");
}

function googleSheetRowText(lead: Lead) {
  const fields = [
    lead.name,
    lead.priorityRank,
    lead.priorityScore,
    lead.priorityLevel,
    lead.contactCategory,
    leadLinkedinUrl(lead) || lead.webAddress,
    lead.phone,
    lead.email,
    lead.messageType,
    lead.msg,
    lead.platform,
    lead.dateMsgSent,
    lead.dateToFollowup,
    lead.answer,
    lead.priorityAction
  ];
  return fields.map((value) => String(value || "").replace(/\t/g, " ")).join("\t");
}

function copyText(value: string) {
  navigator.clipboard.writeText(value || "");
}

function exportLeadMarkdown(lead: Lead) {
  const markdown = fullLeadMarkdown(lead);
  const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${safeFilename(lead.name || "lead-profile")}.md`;
  a.click();
  URL.revokeObjectURL(url);
}

function safeFilename(value: string) {
  return value.replace(/[^\p{L}\p{N}-]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "lead-profile";
}

function scoreBreakdown(total: number) {
  const score = Math.max(0, Math.min(100, Math.round(total || 0)));
  const strategic = Math.min(25, Math.round(score * 0.25));
  const relevance = Math.min(25, Math.round(score * 0.25));
  const conversion = Math.min(20, Math.round(score * 0.20));
  const seniority = Math.min(15, Math.round(score * 0.15));
  const used = strategic + relevance + conversion + seniority;
  const response = Math.max(0, Math.min(15, score - used));
  return {
    strategic_access: strategic,
    relevance_to_inofamily: relevance,
    conversion_potential: conversion,
    seniority_credibility: seniority,
    response_likelihood: response,
    total: strategic + relevance + conversion + seniority + response
  };
}

function priorityLevelForLead(lead: Lead, score: number) {
  if (String(lead.priorityLevel || "").toUpperCase() === "P0" && !(lead.answer || /meeting/i.test(lead.status || ""))) return "P1";
  return priorityLevelForScore(score);
}

function priorityLevelForScore(score: number) {
  if (score >= 90) return "P1";
  if (score >= 80) return "P2";
  if (score >= 65) return "P3";
  return "P4";
}

function leadNextBestAction(lead: Lead) {
  const key = leadGroupKey(lead);
  if (key === "new") return "Create a tailored outreach message.";
  if (key === "ready") return "Send the prepared message and mark as sent.";
  if (key === "waiting") return "Wait for reply until the follow-up date.";
  if (key === "followup") return "Send a follow-up through the best alternate channel.";
  if (key === "replied") return "Review answer and propose a 20-minute conversation.";
  if (key === "archive") return "Confirm archive or move to nurture.";
  return "Review for nurture.";
}

function leadAssetNeeded(lead: Lead) {
  if (/partner|partnership/i.test(`${lead.contactCategory} ${lead.messageType}`)) return "One-page partnership concept note if the lead replies.";
  if (/invest/i.test(`${lead.contactCategory} ${lead.messageType}`)) return "Short investment or market thesis note if the lead engages.";
  if (/client/i.test(`${lead.contactCategory} ${lead.messageType}`)) return "One-page relevant solution concept note.";
  return "Short InoFamily capability note tailored to the lead context.";
}

function leadRecommendedDeadline(lead: Lead) {
  if (lead.dateToFollowup) return lead.dateToFollowup;
  if (!lead.msg) return "Before first outreach";
  if (!lead.dateMsgSent) return "Today";
  return "Within 3 days of initial outreach";
}

function hypothesisText(value: string) {
  const clean = cleanInlineSummary(value);
  if (!clean) return "";
  if (/suggests|may indicate|hypothesis|based on|should be validated/i.test(clean)) return clean;
  return `The profile suggests ${clean.charAt(0).toLowerCase()}${clean.slice(1)}`;
}

function practicalAvoidList(lead: Lead) {
  const avoid = practicalAvoidText(lead);
  return avoid.split(/[.;]\s+|\n+/).map((item) => cleanInlineSummary(item)).filter((item) => item.length > 8).slice(0, 5);
}

function practicalAvoidText(lead: Lead) {
  const raw = `${lead.evidenceLimitations || ""} ${lead.outreachInternalNote || ""}`;
  const filtered = raw
    .split(/[.;]\s+|\n+/)
    .filter((line) => !/analysis|pdf|evidence|linkedin|public|confidence|source|provided/i.test(line))
    .join(". ");
  return filtered || "Generic CRM/ERP pitch. Off-the-shelf software language. Claims about private motivations. Ignoring the lead's industry and ecosystem context.";
}

function leadHeaderSummary(lead: Lead, empty: string) {
  const role = cleanPublicField(lead.jobTitle);
  const company = cleanPublicField(lead.company);
  const category = cleanPublicField(lead.contactCategory);
  const p3 = extractCleanSummaryLine(lead.p3Snapshot || lead.p3Card);
  const b3 = extractCleanSummaryLine(lead.b3Snapshot || lead.b3Card);
  const action = shortAction(lead.priorityAction);
  const identity = [category, role && company ? `${role} at ${company}` : role || company].filter(Boolean).join(" · ");
  const fit = b3 || p3;
  const summary = [identity, fit, action].filter(Boolean).join(" — ");
  return clipText(summary || action || identity || empty, 145);
}

function leadHeaderTags(lead: Lead) {
  return [
    cleanPublicField(lead.contactCategory),
    cleanPublicField(lead.messageType),
    cleanPublicField(lead.priorityLevel),
    cleanPublicField(lead.company),
    shortAction(lead.priorityAction)
  ].filter(Boolean).slice(0, 4);
}

function extractCleanSummaryLine(value?: string) {
  const line = firstMeaningfulLine(value) || "";
  return clipText(
    stripMarkdown(line)
      .replace(/^(خلاصه یک.?خطی|public persona|business context|p3 snapshot|b3 snapshot)\s*[:—-]?\s*/i, "")
      .replace(/\bاین فرد در تصویر عمومی خود\b/g, "")
      .replace(/\s+/g, " ")
      .trim(),
    88
  );
}

function shortAction(value?: string) {
  return clipText(stripMarkdown(String(value || "")).replace(/^send\s+/i, "Send "), 58);
}

function cleanPublicField(value?: unknown) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  if (/not publicly identified|not identified|not available|not found|unknown|نامشخص|مشخص نیست|inferred|احتمالی/i.test(text)) {
    return "";
  }
  return text;
}

function leadLinkedinUrl(lead: Pick<Lead, "linkedinUrl" | "webAddress" | "name">) {
  const raw = String(lead.linkedinUrl || lead.webAddress || "").trim();
  if (raw.startsWith("http")) return raw;
  if (/linkedin\.com/i.test(raw)) return `https://${raw.replace(/^\/+/, "")}`;
  const query = raw || lead.name || "";
  return query ? `https://www.linkedin.com/search/results/all/?keywords=${encodeURIComponent(query)}` : "";
}

function whatsappUrl(phone?: string) {
  const digits = String(phone || "").replace(/\D/g, "");
  return digits ? `https://wa.me/${digits}` : "";
}

function currentFollowupMessage(lead: Lead) {
  return lead.followupEmailMessage || lead.followupWhatsappMessage || lead.followupLinkedinMessage || "";
}

function automationStepClass(index: number, stage: number, research: any, b3: any, fit: any, outreach: any) {
  const done = [research, research, b3, outreach][index];
  const active = stage === index + 1 || (stage === 0 && index === 0);
  return `stepChip ${done ? "done" : ""} ${active ? "active" : ""}`;
}

function canOpenAutomationStage(stage: number, research: any, b3: any, fit: any, outreach: any) {
  if (stage === 1) return false;
  if (stage === 2) return Boolean(research);
  if (stage === 3) return Boolean(b3);
  if (stage === 4) return Boolean(fit || outreach);
  return false;
}

function normalizeAutomationStage(stage: number, research: any, b3: any, fit: any, outreach: any) {
  const nextStage = outreach ? 4 : fit ? 4 : b3 ? 3 : research ? 2 : 0;
  if (stage <= 0) return nextStage;
  if (stage === 1 && research) return 2;
  if (stage > nextStage) return nextStage;
  return stage;
}

type AutomationSession = {
  stage: number;
  pdfText: string;
  research: any;
  b3: any;
  fit: any;
  selectedId: string;
  outreach: any;
  sourceLeadId: number | null;
};

const emptyAutomationSession: AutomationSession = {
  stage: 0,
  pdfText: "",
  research: null,
  b3: null,
  fit: null,
  selectedId: "",
  outreach: null,
  sourceLeadId: null
};

function loadAutomationSession(): AutomationSession {
  try {
    const saved = sessionStorage.getItem("inolead-automation-session");
    if (!saved) return emptyAutomationSession;
    return { ...emptyAutomationSession, ...JSON.parse(saved) };
  } catch {
    return emptyAutomationSession;
  }
}

function saveAutomationSession(value: AutomationSession) {
  try {
    sessionStorage.setItem("inolead-automation-session", JSON.stringify(value));
  } catch {
    // Ignore storage limits; the workflow still works in memory.
  }
}

function clearAutomationSession() {
  try {
    sessionStorage.removeItem("inolead-automation-session");
  } catch {
    // Ignore unavailable storage.
  }
}

function researchFromExistingLead(lead: Lead) {
  const company = cleanPublicField(lead.company);
  const jobTitle = cleanPublicField(lead.jobTitle);
  const location = cleanPublicField(lead.location);
  const linkedin = lead.linkedinUrl || lead.webAddress || "";
  return {
    lead: {
      name: lead.name || "",
      linkedinUrl: linkedin,
      email: lead.email || "",
      phone: lead.phone || "",
      company,
      jobTitle,
      location,
      contactCategory: lead.contactCategory || "",
      messageType: lead.messageType || "LinkedIn",
      platform: lead.platform || "LinkedIn",
      priorityScore: lead.priorityScore || 0,
      priorityLevel: lead.priorityLevel || "",
      priorityAction: lead.priorityAction || ""
    },
    externalSearchQueries: [
      linkedin,
      `"${lead.name || ""}" LinkedIn company title`.trim(),
      [lead.name, company, jobTitle].filter(Boolean).join(" "),
      [lead.name, location || "Oman", "profile OR company"].filter(Boolean).join(" "),
      [lead.name, company, "interview OR news OR profile"].filter(Boolean).join(" ")
    ].filter(Boolean),
    externalEvidenceSummary: [],
    p3Profile: lead.p3Snapshot || lead.p3Card || "",
    p3Snapshot: lead.p3Snapshot || "",
    p3Card: lead.p3Card || "",
    confidence: lead.confidence || "",
    evidenceLimitations: lead.evidenceLimitations || ""
  };
}

function mergeResearchWithLead(lead: Lead, research: any) {
  const fallback = researchFromExistingLead(lead);
  return {
    ...fallback,
    ...(research || {}),
    lead: {
      ...fallback.lead,
      ...(research?.lead || {}),
      name: research?.lead?.name || fallback.lead.name,
      linkedinUrl: research?.lead?.linkedinUrl || fallback.lead.linkedinUrl,
      email: research?.lead?.email || fallback.lead.email,
      phone: research?.lead?.phone || fallback.lead.phone,
      company: cleanPublicField(research?.lead?.company) || cleanPublicField(fallback.lead.company),
      jobTitle: cleanPublicField(research?.lead?.jobTitle) || cleanPublicField(fallback.lead.jobTitle),
      location: cleanPublicField(research?.lead?.location) || cleanPublicField(fallback.lead.location),
      contactCategory: research?.lead?.contactCategory || fallback.lead.contactCategory,
      messageType: research?.lead?.messageType || fallback.lead.messageType,
      platform: research?.lead?.platform || fallback.lead.platform,
      priorityScore: Number(research?.lead?.priorityScore || fallback.lead.priorityScore || 0),
      priorityLevel: research?.lead?.priorityLevel || fallback.lead.priorityLevel,
      priorityAction: research?.lead?.priorityAction || fallback.lead.priorityAction
    },
    externalSearchQueries: [
      ...(research?.externalSearchQueries || []),
      ...fallback.externalSearchQueries
    ].filter(Boolean)
  };
}

function automationLeadDraft(research: any, b3: any, fit: any, outreach: any, selectedOpportunity: any): Lead {
  const base = research?.lead || {};
  const message = outreach?.linkedin || outreach?.email || outreach?.whatsapp || "";
  return {
    ...emptyLead,
    name: base.name || "",
    linkedinUrl: base.linkedinUrl || "",
    webAddress: base.linkedinUrl || "",
    email: base.email || "",
    phone: base.phone || "",
    company: cleanPublicField(base.company),
    jobTitle: cleanPublicField(base.jobTitle),
    location: cleanPublicField(base.location),
    contactCategory: base.contactCategory || selectedOpportunity?.type || "",
    messageType: base.messageType || outreach?.primaryChannel || "LinkedIn",
    platform: base.platform || "LinkedIn",
    priorityScore: Number(base.priorityScore || selectedOpportunity?.score || 0),
    priorityLevel: base.priorityLevel || "",
    priorityAction: base.priorityAction || selectedOpportunity?.cta || "",
    msg: message,
    p3Snapshot: reportToText(research?.p3Snapshot),
    p3Card: reportToText(research?.p3Card),
    b3Snapshot: reportToText(b3?.b3Snapshot),
    b3Card: reportToText(b3?.b3Card),
    inofitOffer: reportToText(fit?.inofitOffer || selectedOpportunity?.firstScope || ""),
    confidence: [research?.confidence, b3?.confidence, fit?.confidence].filter(Boolean).join(" | "),
    evidenceLimitations: [research?.evidenceLimitations, b3?.evidenceLimitations].filter(Boolean).join("\n"),
    salutationChoice: outreach?.salutationChoice || "",
    salutationReason: outreach?.salutationReason || "",
    outreachInternalNote: outreach?.outreachInternalNote || selectedOpportunity?.whyFit || "",
    automationRunId: Number(research?.automationRunId || 0) || undefined,
    automationSourceText: research?.sourcePdfText || undefined,
    companyInofitOffer: fit?.companyInofitOffer || undefined,
    opportunityDraft: selectedOpportunity || undefined
  };
}
