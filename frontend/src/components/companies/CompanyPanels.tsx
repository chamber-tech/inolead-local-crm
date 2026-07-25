import { ArrowRight, Building2, CheckCircle2, Clock3, Users } from "lucide-react";
import type { CompanyIntelligence, CompanyTimelineEvent } from "../../types/company";
import type { AuditItem, Lead } from "../../types/lead";
import { DecisionCopy, DecisionWidget } from "../intelligence";
import { EmptyState, GlassPanel, PriorityChip, StatusChip } from "../ui";
import { intelligenceSections, short, widgetPreview, type IntelligenceSection } from "../leads/lead-display";
import { useMemo, useState } from "react";

export function AccountIntelligenceCard({ company, brief }: { company: CompanyIntelligence; brief: any }) {
  const p = brief?.payload || {};
  const b3 = intelligenceSections(company.b3?.snapshot || company.b3?.card, "companyB3");
  const opportunity = widgetPreview(p.main_opportunity || companyBody(b3, ["opportunityHypothesis", "businessContext"]), { maxSentence: 155, maxBullets: 1 });
  const nextAction = widgetPreview(p.next_company_action || companyBody(b3, ["nextBestAction"]), { maxSentence: 145, maxBullets: 1 });
  return <GlassPanel className="accountIntelligenceCard"><div className="moduleTitle"><div><span className="uiEyebrow">Account at a glance</span><h2>Entry readiness</h2></div></div><dl className="accountFacts"><div><dt>Why it matters</dt><dd><DecisionCopy preview={opportunity}/></dd></div><div><dt>Best entry</dt><dd>{p.best_entry_person?.name || "Contact discovery"}</dd></div><div><dt>Relationship</dt><dd>{company.leads.length ? `${company.leads.length} known contact${company.leads.length===1?"":"s"}`:"No known contacts"}</dd></div><div className="accountNextAction"><dt>Next action</dt><dd><DecisionCopy preview={nextAction}/></dd></div></dl></GlassPanel>;
}

export function RelationshipMap({ leads, bestId, onOpen }: { leads: Lead[]; bestId?: number; onOpen:(id:number)=>void }) { return <GlassPanel className="companyRelationship"><div className="moduleTitle"><div><span className="uiEyebrow">Relationship map</span><h2>Known contacts</h2></div><span className="uiChip tone-neutral">{leads.length}</span></div>{leads.length?<><div className="relationshipContactList">{leads.slice(0,4).map((lead)=><button key={lead.id} onClick={()=>onOpen(Number(lead.id))} className={lead.id===bestId?"bestEntry":""}><span className="contactNode">{lead.name?.[0]}</span><span><b>{lead.name}</b><small>{lead.jobTitle||"Role unavailable"}</small></span><PriorityChip level={lead.priorityLevel}/><StatusChip status={lead.answer?"Replied":lead.dateMsgSent?"Contacted":lead.msg?"Message ready":"New"}/><ArrowRight size={15}/></button>)}</div>{leads.length>4&&<p className="relationshipOverflowNote">+{leads.length-4} more known contacts · open Companies to review all</p>}</>:<EmptyState title="No known leads" description="Start with contact discovery before outreach." icon={<Users size={20}/>} />}</GlassPanel>; }

export function CompanyB3Carousel({ company, onGenerate, onOpen }: { company:CompanyIntelligence;onGenerate:()=>void;onOpen:()=>void }) {
  if (!company.b3) return <GlassPanel><EmptyState title="Company B3 is not generated yet" description="Generate company-level business intelligence explicitly." action={<button className="primary" onClick={onGenerate}>Generate B3</button>}/></GlassPanel>;
  const sections = intelligenceSections(company.b3.snapshot || company.b3.card, "companyB3");
  const cards = [
    companyWidget("Business context", sections, ["businessContext", "executiveSummary"], "primaryInsight"),
    companyWidget("Complexity signals", sections, ["complexitySignals"]),
    companyWidget("Likely bottlenecks", sections, ["likelyBottlenecks"]),
    companyWidget("Opportunity hypothesis", sections, ["opportunityHypothesis"]),
    companyWidget("Capability match", sections, ["recommendedOfferPath"], "actionInsight"),
    companyWidget("Next company action", sections, ["nextBestAction"])
  ];
  const needsReview = cards.some((card) => card.preview.state === "needs_review");
  return <GlassPanel className="companyDeckModule"><div className="moduleTitle"><div><span className="uiEyebrow">Company-level intelligence</span><h2>B3 decision board</h2></div><div className="moduleActions">{needsReview && <span className="uiChip tone-warning">Review needed</span>}<button onClick={onOpen}>View full</button><button onClick={onGenerate}>Review B3</button></div></div><div className="companyDecisionWidgets">{cards.map((card) => <DecisionWidget key={card.title} {...card} icon={<Building2 size={15}/>}/>)}</div></GlassPanel>;
}

export function CompanyInoFitMap({ company, onGenerate, onOpen }: { company:CompanyIntelligence;onGenerate:()=>void;onOpen:()=>void }) {
  if (!company.inofit) return <GlassPanel><EmptyState title="Company InoFit is not generated yet" description={company.b3?"Generate an account-level fit explicitly.":"Company B3 is required before InoFit."} action={<button onClick={onGenerate} disabled={!company.b3}>Generate Company InoFit</button>}/></GlassPanel>;
  const sections = intelligenceSections(company.inofit.offer, "companyInofit");
  const cards = [
    companyWidget("Best offer path", sections, ["bestOfferPath", "fitSummary"], "primaryInsight"),
    companyWidget("Lead & company fit", sections, ["businessValue"]),
    companyWidget("Implementation path", sections, ["implementationPath"]),
    companyWidget("Decision risks", sections, ["decisionRisks"]),
    companyWidget("Next best action", sections, ["nextBestAction"], "actionInsight"),
    companyWidget("Proof needed", sections, ["proofNeeded"])
  ];
  const needsReview = cards.some((card) => card.preview.state === "needs_review");
  return <GlassPanel className="companyFit"><div className="moduleTitle"><div><span className="uiEyebrow">Company InoFit map</span><h2>Offer decision board</h2></div><div className="moduleActions">{needsReview && <span className="uiChip tone-warning">Review needed</span>}<button onClick={onOpen}>{needsReview ? "Review InoFit" : "View full"}</button></div></div><div className="companyDecisionWidgets">{cards.map((card) => <DecisionWidget key={card.title} {...card} icon={<Building2 size={15}/>}/>)}</div></GlassPanel>;
}

function companyWidget(title: string, sections: IntelligenceSection[], keys: string[], className = "") {
  return { title, className, preview: widgetPreview(companyBody(sections, keys), { maxSentence: 175, maxBullets: keys.length > 1 ? 3 : 2 }) };
}

function companyBody(sections: IntelligenceSection[], keys: string[]) {
  return keys.map((key) => sections.find((item) => item.key === key)?.body).filter(Boolean).join("; ");
}

type DiscoveryRole = { role: string; reason: string; keywords: string[]; priority: number };
const roleTemplates: Record<string, DiscoveryRole[]> = {
  finance: [
    { role: "Head of Digital Transformation", reason: "Digital banking and workflow modernization owner", keywords: ["digital", "transformation", "innovation"], priority: 1 },
    { role: "Operations Director", reason: "Owns process bottlenecks and service delivery", keywords: ["operations", "process", "service"], priority: 2 },
    { role: "Treasury / Finance Director", reason: "Economic buyer for finance and reporting systems", keywords: ["treasury", "finance", "cfo"], priority: 3 },
    { role: "Head of IT / Technology", reason: "Technical sponsor for integrations and owned platforms", keywords: ["technology", "it", "cio", "cto"], priority: 4 },
    { role: "Partnerships Lead", reason: "Useful path for ecosystem or channel initiatives", keywords: ["partnership", "business development"], priority: 5 }
  ],
  government: [
    { role: "Digital Transformation Director", reason: "Likely owner for public-service modernization", keywords: ["digital", "transformation", "innovation"], priority: 1 },
    { role: "Program Owner", reason: "Owns a specific initiative that software can support", keywords: ["program", "project", "initiative"], priority: 2 },
    { role: "Procurement Lead", reason: "Clarifies buying path and vendor requirements", keywords: ["procurement", "purchase", "contracts"], priority: 3 },
    { role: "Operations Director", reason: "Understands internal delivery bottlenecks", keywords: ["operations", "service"], priority: 4 }
  ],
  realEstate: [
    { role: "Sales / Leasing Director", reason: "Owns pipeline, listings, and customer conversion", keywords: ["sales", "leasing", "commercial"], priority: 1 },
    { role: "CRM / Customer Experience Lead", reason: "Maps buyer journey and relationship workflows", keywords: ["crm", "customer", "experience"], priority: 2 },
    { role: "Marketing Director", reason: "Owns demand generation and campaign systems", keywords: ["marketing", "brand"], priority: 3 },
    { role: "Investment / Portfolio Manager", reason: "Connects operational data to portfolio goals", keywords: ["investment", "portfolio", "asset"], priority: 4 }
  ],
  default: [
    { role: "Operations Director", reason: "Best first owner for workflow bottlenecks", keywords: ["operations", "process"], priority: 1 },
    { role: "Digital Transformation Lead", reason: "Owns modernization and internal platform needs", keywords: ["digital", "transformation"], priority: 2 },
    { role: "Business Development / Partnerships Lead", reason: "Good path for strategic collaboration", keywords: ["business development", "partnership"], priority: 3 },
    { role: "Head of IT / Technology", reason: "Validates implementation and integration feasibility", keywords: ["technology", "it", "cto", "cio"], priority: 4 },
    { role: "Finance / Commercial Director", reason: "Can validate budget, value, and buying process", keywords: ["finance", "commercial", "cfo"], priority: 5 }
  ]
};
export function ContactDiscoveryPlan({ company, onAddLead }: { company:CompanyIntelligence;onAddLead:()=>void }) { const [expanded,setExpanded]=useState(false); const plan=useMemo(()=>buildDiscoveryPlan(company),[company]); const visible=expanded?plan:plan.slice(0,5); return <GlassPanel className="contactDiscovery"><div className="moduleTitle"><div><span className="uiEyebrow">Contact discovery plan</span><h2>Who to find next</h2></div><button onClick={onAddLead}>Add lead</button></div><div className="discoveryRoles">{visible.map((item,index)=>{const query=`${company.name} ${item.role} ${company.country||company.industry||""}`.trim();return <article key={item.role} className={`discoveryRole ${item.status.toLowerCase()}`}><span>{index+1}</span><div><b>{item.role}</b><small>{item.status}{item.person?` · ${item.person}`:""} · {item.reason}</small></div>{item.status==="Covered"?<span className="uiChip tone-active">Covered</span>:<button onClick={()=>navigator.clipboard.writeText(query)}>Copy search</button>}</article>})}</div>{plan.length>5&&<button className="viewAllDiscovery" onClick={()=>setExpanded(!expanded)}>{expanded?"Show less":"View full plan"}</button>}</GlassPanel>; }

export function CompanyTimeline({ events }: { events:CompanyTimelineEvent[] }) { const [expanded,setExpanded]=useState(false); const visible=expanded?events:events.slice(0,4); return <GlassPanel className="compactTimelinePanel"><div className="moduleTitle"><div><span className="uiEyebrow">Account activity</span><h2>Timeline</h2></div><Clock3 size={17}/></div>{events.length?<><div className="companyTimeline compact">{visible.map((event,index)=><article key={`${event.type}-${event.entityId}-${index}`}><span/><div><b>{event.title}</b><small>{event.type.replace(/_/g," ")} · {event.occurredAt?new Date(event.occurredAt).toLocaleDateString():"Date unavailable"}</small></div></article>)}</div>{events.length>4&&<button className="viewAllDiscovery" onClick={()=>setExpanded(!expanded)}>{expanded?"Show recent only":`View full timeline (${events.length})`}</button>}</>:<EmptyState title="No account events yet" description="Linked leads and future interactions will appear here."/>}</GlassPanel>; }

export function CompanyAuditStatus({ items,auditAvailable,auditDate,onOpen }:{items:AuditItem[];auditAvailable:boolean;auditDate?:string;onOpen:()=>void}) { const top=items[0]; const title=!auditAvailable?"Audit not available":items.length?"Needs company intelligence completion":"Audit clear"; return <GlassPanel><div className="moduleTitle"><div><span className="uiEyebrow">Account data quality</span><h2>{title}</h2></div>{items.length>0&&<button onClick={onOpen}>View audit items</button>}</div><div className="freshnessLine"><span>{auditAvailable?"cached deterministic":"not generated"}</span>{auditDate&&<span>Audit {new Date(auditDate).toLocaleDateString()}</span>}</div>{top?<><StatusChip status={top.issue_type}/><ul className="auditIssuePreview">{items.slice(0,3).map((item)=><li key={item.id}>{item.reason}</li>)}</ul><div className="microNote"><CheckCircle2 size={14}/>{top.recommended_action}</div></>:<p className="mutedCopy">{auditAvailable?"No unresolved issues or visible required intelligence gaps were found.":"Run an intelligence audit to validate this account."}</p>}</GlassPanel>; }

function buildDiscoveryPlan(company: CompanyIntelligence) {
  const context = `${company.industry || ""} ${company.name || ""} ${short(company.b3?.snapshot || company.b3?.card, 1200, "")} ${short(company.inofit?.offer, 1200, "")}`.toLowerCase();
  const template = context.includes("bank") || context.includes("financ") || context.includes("fintech") ? roleTemplates.finance
    : context.includes("ministry") || context.includes("government") || context.includes("public") ? roleTemplates.government
      : context.includes("real estate") || context.includes("property") || context.includes("developer") ? roleTemplates.realEstate
        : roleTemplates.default;
  const existing = company.leads.map((lead) => ({ lead, text: `${lead.name || ""} ${lead.jobTitle || ""} ${lead.roleTitle || ""} ${lead.priorityAction || ""}`.toLowerCase() }));
  const seniorCovered = existing.some(({ text }) => /\b(ceo|chief executive|managing director|general manager|founder|owner)\b/.test(text));
  const roles = seniorCovered ? template : [{ role: "Managing Director / General Manager", reason: "Senior sponsor when no leadership contact is known", keywords: ["ceo", "chief executive", "managing director", "general manager", "founder", "owner"], priority: 0 }, ...template];
  return roles.map((role, index) => {
    const match = existing.find(({ text }) => role.keywords.some((keyword) => roleKeywordMatches(text, keyword)));
    return { ...role, status: match ? "Covered" : index < 4 ? "Recommended" : "Missing", person: match?.lead.name || "" };
  }).sort((a, b) => (a.status === "Covered" ? -1 : b.status === "Covered" ? 1 : a.priority - b.priority));
}

function roleKeywordMatches(text: string, keyword: string) {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (keyword.length <= 3) return new RegExp(`\\b${escaped}\\b`, "i").test(text);
  return text.includes(keyword);
}
