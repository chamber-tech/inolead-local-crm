import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowUpRight, Building2, ChevronRight, ContactRound, Expand, ExternalLink, FileText, History, Minimize2, ShieldAlert } from "lucide-react";
import { entityContextApi } from "../../api/entityContext.api";
import type { Lang } from "../../types/lead";
import type { CompanyContextPresentation, EntityContextPresentation, EntityContextReviewItem, EntityContextTarget, PersonContextPresentation, StoredIntelligence } from "../../types/entityContext";
import { messageOf } from "../../utils/errors";
import { GlassModal, SideDrawer, StatusChip } from "../ui";
import "../../styles/entity-context.css";

export type EntityContextActions = {
  onClose: () => void;
  onOpenBattlefield: (id: number) => void;
  onOpenReview: (item: EntityContextReviewItem) => void;
};

export function EntityContextHost({ stack, lang, onStack, onClose, onOpenBattlefield, onOpenReview }: {
  stack: EntityContextTarget[]; lang: Lang; onStack: (stack: EntityContextTarget[]) => void;
} & Omit<EntityContextActions, "onClose"> & { onClose: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const target = stack[stack.length - 1];
  const { data, loading, error, retry } = useEntityContext(target);
  useEffect(() => { if (!target) setExpanded(false); }, [target]);
  if (!target) return null;
  const fa = lang === "fa";
  const title = data ? entityName(data) : target.kind === "person" ? (fa ? "Context شخص" : "Person Context") : (fa ? "Context شرکت" : "Company Context");
  const actions = <>
    {stack.length > 1 && <button className="entityContextBack" onClick={() => onStack(stack.slice(0, -1))}><ArrowLeft size={17} />{fa ? "بازگشت" : "Back"}</button>}
    <button className="iconButton" onClick={() => setExpanded(value => !value)} aria-label={expanded ? (fa ? "نمای جمع‌وجور" : "Return to drawer") : (fa ? "گسترش Context" : "Expand context")}>{expanded ? <Minimize2 size={18} /> : <Expand size={18} />}</button>
  </>;
  const body = <EntityContextState data={data} loading={loading} error={error} retry={retry} lang={lang}
    onTarget={(next) => onStack([...stack, next].slice(-6))} onOpenBattlefield={onOpenBattlefield} onOpenReview={onOpenReview} />;
  if (expanded) return <GlassModal open onClose={onClose} title={title} summary={fa ? "نمای گسترده و فقط‌خواندنی" : "Expanded read-only context"} actions={actions} className="entityContextExpanded">{body}</GlassModal>;
  return <SideDrawer open onClose={onClose} title={title} summary={fa ? "Context ذخیره‌شده؛ بدون اجرای AI" : "Stored context · no AI on open"} actions={actions} className="entityContextDrawer">{body}</SideDrawer>;
}

export function EntityContextPage({ target, lang, onTarget, onOpenBattlefield, onOpenReview }: {
  target: EntityContextTarget; lang: Lang; onTarget: (target: EntityContextTarget) => void;
  onOpenBattlefield: (id: number) => void; onOpenReview: (item: EntityContextReviewItem) => void;
}) {
  const { data, loading, error, retry } = useEntityContext(target);
  return <main className="entityContextFullPage" data-mode="full_page">
    <header><span className="uiEyebrow">{target.kind === "person" ? "Person Context" : "Company Context"}</span><h1>{data ? entityName(data) : "Entity Context"}</h1><p>Read-only compatibility view using the same shared Context presentation.</p></header>
    <EntityContextState data={data} loading={loading} error={error} retry={retry} lang={lang} onTarget={onTarget} onOpenBattlefield={onOpenBattlefield} onOpenReview={onOpenReview} />
  </main>;
}

function useEntityContext(target?: EntityContextTarget) {
  const [data, setData] = useState<EntityContextPresentation | null>(null);
  const [loading, setLoading] = useState(Boolean(target));
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    if (!target) return;
    setLoading(true); setError(""); setData(null);
    try { setData(target.kind === "person" ? await entityContextApi.person(target.id) : await entityContextApi.company(target.id)); }
    catch (reason) { setError(messageOf(reason, "Context could not be loaded.")); }
    finally { setLoading(false); }
  }, [target?.kind, target?.id]);
  useEffect(() => { void load(); }, [load]);
  return { data, loading, error, retry: load };
}

function EntityContextState({ data, loading, error, retry, lang, onTarget, onOpenBattlefield, onOpenReview }: {
  data: EntityContextPresentation | null; loading: boolean; error: string; retry: () => void; lang: Lang;
  onTarget: (target: EntityContextTarget) => void; onOpenBattlefield: (id: number) => void; onOpenReview: (item: EntityContextReviewItem) => void;
}) {
  if (loading) return <div className="entityContextLoading" role="status"><span />Loading stored context…</div>;
  if (error || !data) return <section className="entityContextError" role="alert"><ShieldAlert size={26} /><h2>Context unavailable</h2><p>{error || "The requested record was not found."}</p><button onClick={retry}>Retry</button></section>;
  return data.kind === "person"
    ? <PersonContext data={data} lang={lang} onTarget={onTarget} onOpenBattlefield={onOpenBattlefield} onOpenReview={onOpenReview} />
    : <CompanyContext data={data} lang={lang} onTarget={onTarget} onOpenBattlefield={onOpenBattlefield} onOpenReview={onOpenReview} />;
}

function PersonContext({ data, lang, onTarget, onOpenBattlefield, onOpenReview }: { data: PersonContextPresentation; lang: Lang; onTarget: (target: EntityContextTarget) => void; onOpenBattlefield: (id:number)=>void; onOpenReview:(item:EntityContextReviewItem)=>void }) {
  const fa = lang === "fa";
  return <div className="entityContextContent" data-kind="person">
    <EntityHero icon={<ContactRound />} eyebrow={fa ? "شخص" : "Person"} title={data.identity.name} subtitle={[data.identity.role, data.identity.location].filter(Boolean).join(" · ")} quality={data.dataQuality.state} />
    <ContextSection title={fa ? "هویت و ارتباط" : "Identity & relationship"} defaultOpen>
      <FactGrid items={[[fa?"نقش":"Role",data.identity.role],[fa?"ایمیل":"Email",data.contacts.email],[fa?"تلفن":"Phone",data.contacts.phone],["LinkedIn",data.contacts.linkedIn],[fa?"رابطه CRM":"CRM relationship",data.relationship.label],[fa?"معنا":"Semantics",data.relationship.semantics === "legacy_compatibility" ? "Legacy compatibility value" : "Not recorded"]]} />
      {data.identity.primaryCompany ? <button className="entityLink" onClick={() => onTarget({ kind:"company", id:data.identity.primaryCompany!.id })}><Building2 size={16}/>{data.identity.primaryCompany.label}<ChevronRight size={15}/></button> : <p className="entityEmpty">{fa ? "شرکت اصلی ساختاریافته ثبت نشده است؛ نام متنی حدس زده نمی‌شود." : "No explicit primary Company is recorded; free-text company is not inferred."}</p>}
    </ContextSection>
    <IntelligenceSection title="P3" intelligence={data.p3} missing={fa ? "P3 ذخیره‌شده‌ای موجود نیست." : "No stored P3 is available."} />
    <CommunicationSection data={data.communicationSummary} lang={lang} onOpen={onOpenBattlefield} />
    <OpportunitySection data={data.opportunities} lang={lang} />
    <BattleFieldSection data={data.battlefields} lang={lang} onOpen={onOpenBattlefield} />
    <EvidenceSection data={data.evidence} lang={lang} />
    <QualitySection data={data.dataQuality} lang={lang} onOpen={onOpenReview} />
  </div>;
}

function CompanyContext({ data, lang, onTarget, onOpenBattlefield, onOpenReview }: { data: CompanyContextPresentation; lang: Lang; onTarget:(target:EntityContextTarget)=>void; onOpenBattlefield:(id:number)=>void; onOpenReview:(item:EntityContextReviewItem)=>void }) {
  const fa = lang === "fa";
  return <div className="entityContextContent" data-kind="company">
    <EntityHero icon={<Building2 />} eyebrow={fa ? "شرکت" : "Company"} title={data.identity.name} subtitle={data.identity.location || "Location not recorded"} quality={data.dataQuality.state} />
    <ContextSection title={fa ? "نمای کلی" : "Overview"} defaultOpen>
      <FactGrid items={[[fa?"مکان":"Location",data.identity.location],[fa?"دامنه":"Domain",data.identity.domain],[fa?"وب‌سایت":"Website",data.identity.website],[fa?"صنعت CRM":"CRM industry",data.identity.industryText],[fa?"معنای صنعت":"Industry semantics",data.identity.industrySemantics === "legacy_crm_free_text" ? "Legacy CRM free text · not reviewed classification" : "Not available"]]} />
    </ContextSection>
    <IntelligenceSection title="Company B3" intelligence={data.b3} missing={fa ? "B3 ذخیره‌شده‌ای موجود نیست." : "No stored Company B3 is available."} />
    <IntelligenceSection title="Company InoFit" intelligence={data.companyInofit} missing={fa ? "Company InoFit ذخیره‌شده‌ای موجود نیست." : "No stored Company InoFit is available."} />
    <ContextSection title={`${fa?"افراد شناخته‌شده":"Known People"} · ${data.people.total}`}>
      {data.people.items.length ? <div className="entityRows">{data.people.items.map(person => <button className="entityRow entityRowButton" key={person.id} onClick={() => onTarget({kind:"person",id:person.id})}><span><strong>{person.name}</strong><small>{[person.role,person.location].filter(Boolean).join(" · ") || "Stored Person"}</small></span><ChevronRight size={16}/></button>)}</div> : <p className="entityEmpty">{fa ? "هیچ شخصی با primary_company_id صریح ثبت نشده است." : "No Person has this explicit primary_company_id."}</p>}
    </ContextSection>
    <OpportunitySection data={data.opportunities} lang={lang} />
    <BattleFieldSection data={data.battlefields} lang={lang} onOpen={onOpenBattlefield} />
    <ArtifactSection data={data.artifacts} lang={lang} onOpen={onOpenBattlefield} />
    <CommunicationSection data={data.communicationSummary} lang={lang} onOpen={onOpenBattlefield} />
    <EvidenceSection data={data.evidence} lang={lang} />
    <QualitySection data={data.dataQuality} lang={lang} onOpen={onOpenReview} />
    <ContextSection title={fa ? "تحول دیجیتال (آینده)" : "Digital Transformation (future)"}><p className="entityEmpty">{fa ? "جایگاه Context رزرو شده است؛ در این فاز داده یا runtime جدیدی ایجاد نشده است." : "Context placement is reserved. No Digital Transformation runtime or data is implemented in this phase."}</p></ContextSection>
  </div>;
}

function EntityHero({ icon, eyebrow, title, subtitle, quality }: { icon: React.ReactNode; eyebrow:string; title:string; subtitle:string; quality:string }) {
  return <header className="entityHero"><div className="entityHeroIcon">{icon}</div><div><span className="uiEyebrow">{eyebrow}</span><h2>{title}</h2><p>{subtitle || "Stored identity"}</p></div><StatusChip status={quality}/></header>;
}
function ContextSection({ title, children, defaultOpen=false }: { title:string; children:React.ReactNode; defaultOpen?:boolean }) {
  return <details className="entitySection" open={defaultOpen}><summary><span>{title}</span><ChevronRight size={17}/></summary><div className="entitySectionBody">{children}</div></details>;
}
function FactGrid({ items }: { items:Array<[string,string|null]> }) { return <dl className="entityFacts">{items.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value || "Not recorded"}</dd></div>)}</dl>; }
function IntelligenceSection({ title, intelligence, missing }: { title:string; intelligence:StoredIntelligence; missing:string }) {
  return <ContextSection title={`${title} · ${intelligence.state}`}><div className="entityIntelligenceMeta"><StatusChip status={intelligence.state}/><span>{intelligence.source}</span>{intelligence.confidence&&<span>Confidence: {intelligence.confidence}</span>}</div>{intelligence.presentation ? <SourcePresentation value={intelligence.presentation}/> : <p className="entityEmpty">{missing} Opening Context never starts generation.</p>}</ContextSection>;
}
function SourcePresentation({ value }: { value:string }) {
  const paragraphs = value.split(/\n+/).map(line => line.trim()).filter(Boolean);
  return <div className="entitySourcePresentation">{paragraphs.map((paragraph,index)=><p key={`${index}-${paragraph.slice(0,20)}`}>{paragraph}</p>)}</div>;
}
function CommunicationSection({ data, lang, onOpen }: { data:PersonContextPresentation["communicationSummary"];lang:Lang;onOpen:(id:number)=>void }) {
  const fa=lang==="fa"; return <ContextSection title={`${fa?"خلاصه ارتباطات":"Communication summary"} · ${data.total}`}><p className="entitySemantics">{fa?"نمای محدود از communication_events؛ Timeline مستقلی نیست.":"A bounded communication_events projection, not a second Timeline."}</p>{data.recent.length?<div className="entityRows">{data.recent.map(item=><div className="entityRow" key={item.id}><History size={16}/><span><strong>{item.label}</strong><small>{[item.channel,formatDate(item.occurredAt,lang)].filter(Boolean).join(" · ")}</small></span><button onClick={()=>onOpen(item.battlefieldId)}>{fa?"BattleField دقیق":"Open exact BattleField"}</button></div>)}</div>:<p className="entityEmpty">{fa?"رویداد ارتباطی مرتبطی ثبت نشده است.":"No related Communication Event is recorded."}</p>}</ContextSection>;
}
function OpportunitySection({ data, lang }: { data:PersonContextPresentation["opportunities"];lang:Lang }) { const fa=lang==="fa";return <ContextSection title={`${fa?"فرصت‌ها":"Opportunities"} · ${data.total}`}>{data.items.length?<div className="entityRows">{data.items.map(item=><div className="entityRow" key={item.id}><span><strong>{item.title}</strong><small>{item.status} · {item.stage} · {item.battlefieldCount} BattleField</small></span></div>)}</div>:<p className="entityEmpty">{fa?"فرصت دقیقی ثبت نشده است؛ چیزی ساخته یا حدس زده نمی‌شود.":"No exact Opportunity is recorded; none is created or inferred."}</p>}</ContextSection>; }
function BattleFieldSection({ data, lang, onOpen }: { data:PersonContextPresentation["battlefields"];lang:Lang;onOpen:(id:number)=>void }) { const fa=lang==="fa";return <ContextSection title={`${fa?"BattleFieldهای مرتبط":"Related BattleFields"} · ${data.total}`}><p className="entitySemantics">{data.total>1?(fa?"یک BattleField را صریح انتخاب کنید.":"Choose an exact BattleField explicitly."):(fa?"فقط شناسه‌های ذخیره‌شده نمایش داده می‌شوند.":"Only persisted exact IDs are shown.")}</p>{data.items.length?<div className="entityRows">{data.items.map(item=><button className="entityRow entityRowButton" key={item.id} onClick={()=>onOpen(item.id)}><span><strong>{item.lead.label} · {item.opportunity.label}</strong><small>{item.company.label} · {item.lifecycleStage} · {formatDate(item.latestActivityAt||item.updatedAt,lang)}</small></span><ArrowUpRight size={16}/></button>)}</div>:<p className="entityEmpty">{fa?"BattleField مرتبطی وجود ندارد؛ صفر همان صفر باقی می‌ماند.":"No related BattleField exists; zero remains zero."}</p>}</ContextSection>; }
function EvidenceSection({ data, lang }: { data:PersonContextPresentation["evidence"];lang:Lang }) { const fa=lang==="fa";return <ContextSection title={`${fa?"شواهد منبع‌دار":"Source-backed evidence"} · ${data.total}`}>{data.items.length?<div className="entityRows">{data.items.map(item=><article className="entityEvidence" key={item.id}><header><strong>{item.title||item.sourceType}</strong><span>{item.sourceType}</span></header>{item.excerpt&&<SourcePresentation value={item.excerpt}/>} {item.url&&<a href={item.url} target="_blank" rel="noreferrer">{fa?"بازکردن منبع":"Open source"}<ExternalLink size={14}/></a>}</article>)}</div>:<p className="entityEmpty">{fa?"شواهدی در authority فعلی ثبت نشده است.":"No evidence is recorded in the current authority."}</p>}</ContextSection>; }
function ArtifactSection({ data, lang, onOpen }: { data:CompanyContextPresentation["artifacts"];lang:Lang;onOpen:(id:number)=>void }) { const fa=lang==="fa";return <ContextSection title={`${fa?"Artifactها":"Artifacts"} · ${data.total}`}>{data.items.length?<div className="entityRows">{data.items.map(item=><div className="entityRow" key={item.id}><FileText size={16}/><span><strong>{item.title||item.artifactType}</strong><small>{item.status} · {item.versionCount} versions · quality {item.qualityStatus}</small></span>{item.battlefieldId&&<button onClick={()=>onOpen(item.battlefieldId!)}>{fa?"BattleField دقیق":"Open BattleField"}</button>}</div>)}</div>:<p className="entityEmpty">{fa?"Artifact مرتبطی ثبت نشده است.":"No related Artifact is recorded."}</p>}</ContextSection>; }
function QualitySection({ data, lang, onOpen }: { data:PersonContextPresentation["dataQuality"];lang:Lang;onOpen:(item:EntityContextReviewItem)=>void }) { const fa=lang==="fa";return <ContextSection title={`${fa?"کیفیت داده":"Data quality"} · ${data.state}`}><div className="entityIntelligenceMeta"><StatusChip status={data.state}/><span>{fa?"بر پایه Mapping و Audit فعلی":"From current Mapping and Audit authorities"}</span></div>{data.items.length?<div className="entityRows">{data.items.map(item=><button className="entityRow entityRowButton" key={`${item.kind}-${item.id}`} onClick={()=>onOpen(item)}><span><strong>{item.label}</strong><small>{item.kind} #{item.id}</small></span><ChevronRight size={16}/></button>)}</div>:<p className="entityEmpty">{data.state==="unknown"?(fa?"منبع بازبینی در دسترس نیست.":"Review source is unavailable."):(fa?"مورد باز فعالی ثبت نشده است.":"No open structured review item is recorded.")}</p>}</ContextSection>; }
function entityName(data:EntityContextPresentation){return data.identity.name;}
function formatDate(value:string|null,lang:Lang){if(!value)return "No activity";const date=new Date(value);return Number.isNaN(date.getTime())?value:new Intl.DateTimeFormat(lang==="fa"?"fa-IR":"en",{dateStyle:"medium"}).format(date);}
