import { AlertTriangle, Building2, CalendarDays, Crosshair, FileText, Link2, LockKeyhole, ShieldCheck, UserRound } from "lucide-react";
import type { Lang } from "../../types/lead";
import type { BattleFieldWorkspacePresentation } from "../../types/battlefieldWorkspace";
import { SideDrawer, StatusChip } from "../ui";

export function BattleFieldContextDrawer({ open, workspace, lang, onClose, onLead, onCompany, onMeeting, onArtifact, onBattlefield, onReview }: {
  open: boolean; workspace: BattleFieldWorkspacePresentation; lang: Lang; onClose: () => void; onLead: () => void; onCompany: () => void;
  onMeeting: () => void; onArtifact: (id: number) => void; onBattlefield: (id: number) => void; onReview: () => void;
}) {
  const fa = lang === "fa"; const item = workspace.battlefield;
  return <SideDrawer open={open} onClose={onClose} title={fa ? "Context این BattleField" : "BattleField Context"} summary={fa ? "اطلاعات ذخیره‌شده و فقط‌خواندنی" : "Stored, read-only context"} className="bfContextDrawer">
    <div className="bfContextSections">
      <Context title={fa ? "هویت" : "Identity"} icon={<Crosshair size={15} />}><button onClick={onLead}><UserRound size={14} /><span><small>{fa ? "لید" : "Lead"}</small><b>{item.lead.label}</b></span></button><button onClick={onCompany}><Building2 size={14} /><span><small>{fa ? "شرکت" : "Company"}</small><b>{item.company.label}</b></span></button><div><Crosshair size={14} /><span><small>{fa ? "فرصت" : "Opportunity"}</small><b>{item.opportunity.label}</b></span></div></Context>
      <Context title={fa ? "کار جاری" : "Current work"} icon={<ShieldCheck size={15} />}>{workspace.workItems.map((work, index) => <article key={`${work.kind}-${work.sourceId}-${index}`} data-severity={work.severity}><b>{work.label}</b><p>{work.detail}</p></article>)}</Context>
      {item.stageSuggestion && <Context title={fa ? "پیشنهاد مرحله" : "Suggested Stage"} icon={<AlertTriangle size={15} />}><article className="bfSuggestedStage"><div><StatusChip status={item.lifecycleStage} /><span>→</span><StatusChip status={item.stageSuggestion.suggestedStage} /></div><p>{item.stageSuggestion.reasonLabel}</p><small>{fa ? "اعمال نشده؛ فقط از طریق Action Request تأییدشده." : "Not applied; confirmation through an Action Request is required."}</small></article></Context>}
      {workspace.actionRequests.length > 0 && <Context title="Action Requests" icon={<LockKeyhole size={15} />}>{workspace.actionRequests.map((action) => <article key={action.id}><div><b>{humanize(action.requestType)}</b><StatusChip status={action.status} /></div><p>{action.target}</p>{action.failureMessage && <small>{action.failureMessage}</small>}</article>)}</Context>}
      {workspace.mappingIssues.length > 0 && <Context title={fa ? "کیفیت داده و نگاشت" : "Data quality & mapping"} icon={<Link2 size={15} />}>{workspace.mappingIssues.map((issue) => <button key={issue.id} onClick={onReview}><span><b>{issue.entityLabel}</b><small>{issue.reasonLabel}</small></span><StatusChip status={issue.status} /></button>)}</Context>}
      {workspace.meetings.length > 0 && <Context title={fa ? "جلسه‌ها" : "Meetings"} icon={<CalendarDays size={15} />}>{workspace.meetings.map((meeting) => <button key={meeting.id} onClick={onMeeting}><span><b>{meeting.title}</b><small>{meeting.briefStatus} · {meeting.summaryStatus}</small></span><StatusChip status={meeting.status} /></button>)}</Context>}
      {workspace.artifacts.length > 0 && <Context title={fa ? "Artifactها" : "Artifacts"} icon={<FileText size={15} />}>{workspace.artifacts.map((artifact) => <button key={artifact.id} onClick={() => onArtifact(artifact.id)}><span><b>{artifact.title}</b><small>{artifact.currentVersion ? `v${artifact.currentVersion}` : "No version"}</small></span><StatusChip status={artifact.qualityStatus} /></button>)}</Context>}
      {workspace.relatedBattlefields.length > 0 && <Context title={fa ? "BattleFieldهای مرتبط" : "Related BattleFields"} icon={<Building2 size={15} />}>{workspace.relatedBattlefields.map((related) => <button key={related.battlefieldId} onClick={() => onBattlefield(related.battlefieldId)}><span><b>{related.leadLabel}</b><small>{related.opportunityLabel}</small></span><StatusChip status={related.lifecycleStage} /></button>)}</Context>}
    </div>
  </SideDrawer>;
}

function Context({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) { return <section className="bfContextGroup"><h2>{icon}{title}</h2><div>{children}</div></section>; }
function humanize(value: string) { return value.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()); }
