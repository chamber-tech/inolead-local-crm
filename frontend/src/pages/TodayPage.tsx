import { AlertTriangle, ArrowUpRight, CalendarClock, CheckCircle2, FileWarning, Inbox, RefreshCw, ShieldAlert } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { todayApi } from "../api/today.api";
import { EmptyState, StatusChip } from "../components/ui";
import type { Lang } from "../types/lead";
import type { TodayDestination, TodayItem, TodayPresentation } from "../types/today";
import { messageOf } from "../utils/errors";
import "../styles/today.css";

export function TodayPage({ lang, onOpen }: { lang: Lang; onOpen: (destination: TodayDestination) => void }) {
  const fa = lang === "fa";
  const [data, setData] = useState<TodayPresentation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { setData(await todayApi.get()); }
    catch (reason) { setError(messageOf(reason, fa ? "امروز بارگذاری نشد." : "Today could not be loaded.")); }
    finally { setLoading(false); }
  }, [fa]);
  useEffect(() => { void load(); }, [load]);
  const first = useMemo(() => data?.sections.needsAttention[0] || data?.sections.upcoming[0] || data?.sections.review[0], [data]);

  if (loading && !data) return <div className="todayState" role="status"><RefreshCw className="spin" size={18} />{fa ? "در حال خواندن کارهای امروز…" : "Reading today's work…"}</div>;
  if (!data) return <section className="todayError" role="alert"><AlertTriangle size={26} /><h1>{fa ? "امروز در دسترس نیست" : "Today is unavailable"}</h1><p>{error}</p><button onClick={() => void load()}><RefreshCw size={15} />{fa ? "تلاش دوباره" : "Retry"}</button></section>;

  return <main className="todayPage">
    <header className="todayHeader"><div><span className="uiEyebrow">{fa ? "مرکز اقدام قطعی" : "Deterministic action center"}</span><h1>{fa ? "امروز" : "Today"}</h1><p>{fa ? "کارهایی که اکنون به قضاوت شما نیاز دارند—بدون اجرای خودکار AI." : "Work that needs your judgment now—without automatic AI execution."}</p></div><button className="todayRefresh" onClick={() => void load()} disabled={loading}><RefreshCw size={16} className={loading ? "spin" : ""} />{fa ? "بازخوانی" : "Refresh"}</button></header>
    {data.warnings.length > 0 && <div className="todayPartial" role="status"><AlertTriangle size={16} /><span>{fa ? "بخشی از منابع ثانویه در دسترس نیست؛ مورد جایگزینی حدس زده نشده است." : "Some secondary sources are unavailable; no substitute item was inferred."}</span></div>}
    {error && <div className="todayPartial error" role="alert">{error}</div>}

    {first ? <Hero item={first} fa={fa} onOpen={onOpen} /> : <section className="todayEmpty"><EmptyState title={fa ? "صف امروز خالی است" : "Today is clear"} description={fa ? "در حال حاضر اقدام ثبت‌شده‌ای نیازمند توجه نیست. History یا Directory را برای ادامه کار باز کنید." : "No recorded action currently needs attention. Open History or Directory to continue."} /></section>}

    <div className="todaySections">
      <TodaySection title={fa ? "نیازمند توجه" : "Needs attention"} description={fa ? "پاسخ‌ها، موعدها، آمادگی و موانع قطعی" : "Replies, due work, readiness, and deterministic blockers"} icon={Inbox} items={data.sections.needsAttention} heroId={first?.id} fa={fa} onOpen={onOpen} />
      <TodaySection title={fa ? "تعهدهای پیش رو" : "Upcoming"} description={fa ? "تعهدهای ذخیره‌شده در ۱۴ روز آینده" : "Stored commitments within the next 14 days"} icon={CalendarClock} items={data.sections.upcoming} heroId={first?.id} fa={fa} onOpen={onOpen} />
      <TodaySection title={fa ? "بازبینی" : "Review"} description={fa ? "موارد نگاشت و کیفیت داده در Review Center" : "Mapping and data-quality work owned by Review Center"} icon={ShieldAlert} items={data.sections.review} heroId={first?.id} fa={fa} onOpen={onOpen} />
    </div>
    <footer className="todayPolicy"><CheckCircle2 size={14} />{fa ? "نمایش فقط‌خواندنی است. بارگذاری و بازخوانی هیچ داده‌ای را تغییر نمی‌دهد." : "This is a read-only projection. Loading and refreshing change no stored data."}</footer>
  </main>;
}

function Hero({ item, fa, onOpen }: { item: TodayItem; fa: boolean; onOpen: (destination: TodayDestination) => void }) {
  return <section className="todayHero" aria-labelledby="today-hero-title"><div className="todayHeroSignal"><span>{fa ? "حرکت بعدی" : "Next action"}</span><StatusChip status={item.urgency} /></div><div className="todayHeroBody"><div><p>{category(item, fa)}</p><h2 id="today-hero-title">{item.title}</h2><strong>{item.subject}</strong><span>{item.reason}</span></div><button onClick={() => onOpen(item.destination)}>{item.nextAction}<ArrowUpRight size={17} /></button></div><ItemContext item={item} fa={fa} /></section>;
}

function TodaySection({ title, description, icon: Icon, items, heroId, fa, onOpen }: { title: string; description: string; icon: typeof Inbox; items: TodayItem[]; heroId?: string; fa: boolean; onOpen: (destination: TodayDestination) => void }) {
  const visible = items.filter((item) => item.id !== heroId);
  return <section className="todaySection"><header><span className="todaySectionIcon"><Icon size={17} /></span><div><h2>{title}</h2><p>{description}</p></div><strong>{items.length}</strong></header>{visible.length ? <ol>{visible.map((item) => <li key={item.id}><button onClick={() => onOpen(item.destination)}><span className={`todayItemMarker ${item.urgency}`} aria-hidden="true" /><span className="todayItemCopy"><small>{category(item, fa)}</small><strong>{item.title}</strong><b>{item.subject}</b><span>{item.reason}</span><ItemContext item={item} fa={fa} /></span><ArrowUpRight size={16} /></button></li>)}</ol> : <div className="todaySectionEmpty"><FileWarning size={16} />{items.length ? (fa ? "مورد اصلی در بالا نمایش داده شده است." : "The primary item is shown above.") : (fa ? "موردی ثبت نشده است." : "No recorded items.")}</div>}</section>;
}

function ItemContext({ item, fa }: { item: TodayItem; fa: boolean }) {
  return <div className="todayItemContext"><span>{item.battlefield ? `${item.battlefield.lead} • ${item.battlefield.company} • ${item.battlefield.opportunity}` : (fa ? "Review Center" : "Review Center")}</span>{item.battlefield && <StatusChip status={item.battlefield.lifecycleStage} />}{item.dueAt && <time>{fa ? "موعد " : "Due "}{formatDate(item.dueAt, fa)}</time>}<em>{item.source.label} #{item.source.id}</em></div>;
}

function category(item: TodayItem, fa: boolean) {
  const en: Record<TodayItem["category"], string> = { reply: "Reply", follow_up: "Follow-up", meeting_prep: "Meeting preparation", artifact_review: "Artifact review", content_blocked: "Blocked content", failed_action: "Failed action", mapping_review: "Mapping review", data_quality: "Data quality", upcoming_commitment: "Upcoming commitment" };
  const persian: Record<TodayItem["category"], string> = { reply: "پاسخ", follow_up: "پیگیری", meeting_prep: "آمادگی جلسه", artifact_review: "بازبینی Artifact", content_blocked: "محتوای مسدود", failed_action: "اقدام ناموفق", mapping_review: "بازبینی نگاشت", data_quality: "کیفیت داده", upcoming_commitment: "تعهد پیش رو" };
  return (fa ? persian : en)[item.category];
}
function formatDate(value: string, fa: boolean) { const date = new Date(value); return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(fa ? "fa-IR" : "en", { dateStyle: "medium", timeStyle: "short" }).format(date); }
