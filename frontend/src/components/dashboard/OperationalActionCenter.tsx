import { ArrowUpRight, CircleAlert, Gauge, ShieldCheck } from "lucide-react";
import type { DashboardActionQueue, DashboardOperations, DashboardQueueItem } from "../../types/dashboard";

export function OperationalActionCenter({ data, language, onAction }: {
  data: DashboardOperations;
  language: "fa" | "en";
  onAction: (item: { page: string; entityType?: string; entityId?: number }) => void;
}) {
  const isFa = language === "fa";
  return <section className="dashboardOperations" aria-label={isFa ? "مرکز عملیات زنده" : "Live operations center"}>
    <div className="dashboardNextStrip">
      <div className="dashboardNextHeading"><Gauge size={18} /><span><small>{isFa ? "اقدام بعدی" : "NEXT BEST ACTIONS"}</small><strong>{isFa ? "صف تصمیم زنده" : "Live decision queue"}</strong></span></div>
      <div className="dashboardNextItems">
        {data.nextBestActions.length ? data.nextBestActions.slice(0, 3).map((item) => <ActionButton key={item.key} item={item} onAction={onAction} />) : <span className="dashboardAllClear"><ShieldCheck size={16} />{isFa ? "اقدام فوری ثبت نشده است" : "No urgent action is recorded"}</span>}
      </div>
      <button className="dashboardAuditButton" onClick={() => onAction(data.auditSummary.action)}><CircleAlert size={16} />{data.auditSummary.open} {isFa ? "یافته ممیزی" : "audit findings"}<small>{data.auditSummary.highRisk} {isFa ? "پرریسک" : "high risk"}</small></button>
    </div>

    <div className="dashboardWidgetGrid">
      {data.widgets.slice(0, 10).map((widget) => <button key={widget.key} className="dashboardLiveWidget" onClick={() => onAction(widget.action)}>
        <span className="dashboardWidgetCount">{widget.count}</span>
        <span><strong>{widget.label}</strong><small>{widget.meaning}</small><em>{widget.whyItMatters}</em></span>
        <ArrowUpRight size={15} />
      </button>)}
    </div>

    <div className="dashboardQueueHeader"><div><small>{isFa ? "صف‌های اقدام" : "ACTION QUEUES"}</small><h2>{isFa ? "کارهایی که باید تصمیم بگیرند" : "Work that needs a decision"}</h2></div><span>{isFa ? "داده محلی زنده · بدون AI خودکار" : "Live local data · no automatic AI"}</span></div>
    <div className="dashboardQueueGrid">
      {data.queues.map((queue) => <QueueCard key={queue.key} queue={queue} onAction={onAction} isFa={isFa} />)}
    </div>
  </section>;
}

function ActionButton({ item, onAction }: { item: DashboardQueueItem; onAction: (action: DashboardQueueItem["action"]) => void }) {
  return <button className={`dashboardNextAction severity-${item.severity}`} onClick={() => onAction(item.action)}><span>{item.queueLabel || item.title}</span><strong>{item.entity || item.title}</strong><ArrowUpRight size={14} /></button>;
}

function QueueCard({ queue, onAction, isFa }: { queue: DashboardActionQueue; onAction: (action: DashboardQueueItem["action"]) => void; isFa: boolean }) {
  return <article className="dashboardQueueCard">
    <header><span><small>{queue.count}</small><strong>{queue.label}</strong></span><button onClick={() => onAction(queue.action)}>{isFa ? "باز کردن" : "Open"}<ArrowUpRight size={13} /></button></header>
    <p>{queue.whyItMatters}</p>
    <div className="dashboardQueueItems">
      {queue.items.slice(0, 3).map((item) => <button key={item.key} onClick={() => onAction(item.action)}><i className={`severity-${item.severity}`} /><span><strong>{item.entity || item.title}</strong><small>{item.title} · {item.reason}</small></span><ArrowUpRight size={13} /></button>)}
      {!queue.items.length && <span className="dashboardQueueClear"><ShieldCheck size={14} />{isFa ? "مورد بازی در این صف نیست" : "No open item in this queue"}</span>}
    </div>
  </article>;
}
