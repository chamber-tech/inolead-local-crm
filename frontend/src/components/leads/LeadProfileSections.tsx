import { Building2, Check, Clipboard, ExternalLink, FileSearch, MessageSquare, Send, Users } from "lucide-react";
import type { AuditItem, Lead, SourceEvidence } from "../../types/lead";
import { DecisionCopy, DecisionWidget } from "../intelligence";
import { EmptyState, GlassPanel, PriorityChip, StatusChip } from "../ui";
import { intelligenceSections, plain, widgetPreview, type IntelligenceSection } from "./lead-display";
import { normalizeExternalUrl } from "../../utils/externalLinks";

export function LeadIntelligenceCard({ lead }: { lead: Lead }) {
  return <GlassPanel className="leadCompactCard"><div className="moduleTitle"><div><span className="uiEyebrow">Lead intelligence card</span><h2>Who / Where</h2></div></div><dl className="profileFacts"><div><dt>Role</dt><dd>{lead.jobTitle || "Not available"}</dd></div><div><dt>Company</dt><dd>{lead.accountName || lead.company || "Not matched"}</dd></div><div><dt>Location</dt><dd>{lead.location || "Not available"}</dd></div><div><dt>Category</dt><dd>{lead.contactCategory || "Not classified"}</dd></div></dl></GlassPanel>;
}

export function CompanyContextCard({ lead, companyInofit, onOpen }: { lead: Lead; companyInofit?: string; onOpen: () => void }) {
  const b3 = intelligenceSections(lead.b3Snapshot || lead.b3Card, "companyB3");
  const context = widgetPreview(pickBody(b3, ["businessContext", "executiveSummary"]), { maxSentence: 190, maxBullets: 2 });
  const fit = widgetPreview(companyInofit, { maxSentence: 150, maxBullets: 1 });
  return <GlassPanel className="leadCompanyCard"><div className="moduleTitle"><div><span className="uiEyebrow">Account context</span><h2>{lead.accountName || lead.company || "No matched company"}</h2></div><button onClick={onOpen} disabled={!lead.primaryCompanyId}>Open company</button></div><DecisionCopy preview={context}/>{companyInofit && <div className={`microNote ${fit.state === "needs_review" ? "widgetNeedsReview" : ""}`}><Building2 size={14}/><span>{fit.state === "ready" ? fit.summary || fit.bullets[0] : "Company InoFit needs review."}</span></div>}</GlassPanel>;
}

export function RelatedLeadsPanel({ leads, currentId, onOpen }: { leads: Lead[]; currentId?: number; onOpen: (id: number) => void }) {
  const related = leads.filter((lead) => lead.id !== currentId).slice(0, 4);
  return <GlassPanel className="relatedLeads"><div className="moduleTitle"><div><span className="uiEyebrow">Relationship map</span><h2>Related leads</h2></div><span className="uiChip tone-neutral">{related.length}</span></div>{related.length ? <div className="relatedLeadList">{related.map((lead) => <button key={lead.id} onClick={() => onOpen(Number(lead.id))}><span className="relatedAvatar">{lead.name?.slice(0, 1)}</span><span><b>{lead.name}</b><small>{lead.jobTitle || "Role not available"}</small></span><PriorityChip level={lead.priorityLevel}/><StatusChip status={lead.status}/></button>)}</div> : <EmptyState title="No other known contacts" description="This lead is currently the only known contact at the account." icon={<Users size={20}/>}/>}</GlassPanel>;
}

export function LeadInoFitPanel({ lead, onOpen }: { lead: Lead; onOpen: () => void }) {
  const sections = intelligenceSections(lead.inofitOffer, "leadInofit");
  const cards = [
    widget("Best offer path", sections, ["offerAngle", "entryFitSummary"], "primaryInsight"),
    widget("Why it fits", sections, ["whyThisLead", "companyNeedMatched"]),
    widget("Implementation path", sections, ["firstMessageAngle"]),
    widget("Decision risks", sections, ["risks"]),
    widget("Next best action", sections, ["nextBestAction"], "actionInsight"),
    widget("Relevant proof", sections, ["requiredProof"])
  ];
  const needsReview = cards.some((card) => card.preview.state === "needs_review");
  return <GlassPanel className="leadInofitPanel"><div className="moduleTitle"><div><span className="uiEyebrow">Lead Entry InoFit</span><h2>Recommended offer path</h2></div><div className="moduleActions">{needsReview && <span className="uiChip tone-warning">Review needed</span>}<button onClick={onOpen}>{needsReview ? "Review InoFit" : "View full"}</button></div></div><div className="fitDecisionGrid">{cards.map((card) => <DecisionWidget key={card.title} {...card}/>)}</div></GlassPanel>;
}

export function CompanyB3Panel({ lead, onOpen }: { lead: Lead; onOpen: () => void }) {
  const hasCompany = Boolean(lead.primaryCompanyId);
  const sections = intelligenceSections(lead.b3Snapshot || lead.b3Card, "companyB3");
  const cards = [
    widget("Business context", sections, ["businessContext", "executiveSummary"], "primaryInsight"),
    widget("Complexity signals", sections, ["complexitySignals"]),
    widget("Likely bottlenecks", sections, ["likelyBottlenecks"]),
    widget("Opportunity hypothesis", sections, ["opportunityHypothesis"]),
    widget("Recommended offer path", sections, ["recommendedOfferPath"], "actionInsight"),
    widget("Next company action", sections, ["nextBestAction"])
  ];
  const hasContent = Boolean(lead.b3Snapshot || lead.b3Card);
  return <GlassPanel className="companyB3Panel"><div className="moduleTitle"><div><span className="uiEyebrow">{hasCompany ? "Reused from Company Profile" : "Needs company-level review"}</span><h2>{hasCompany ? "Company B3 decision board" : "Legacy B3"}</h2></div>{hasContent && <button onClick={onOpen}>Review B3</button>}</div>{hasContent ? <div className="b3DecisionGrid">{cards.map((card) => <DecisionWidget key={card.title} {...card}/>)}</div> : <EmptyState title="Company B3 is not generated" description="Open the company profile to generate company-level intelligence."/>}</GlassPanel>;
}

export function OutreachPlaybook({ lead, qualityIssue, onMarkSent, onMarkReplied, onImprove }: { lead: Lead; qualityIssue?: AuditItem; onMarkSent: () => void; onMarkReplied: () => void; onImprove: () => void }) {
  const message = widgetPreview(lead.msg, { maxSentence: 220, maxBullets: 2 });
  return <GlassPanel className="outreachPlaybook"><div className="moduleTitle"><div><span className="uiEyebrow">Outreach playbook</span><h2>{lead.messageType || "Message"}</h2></div><StatusChip status={qualityIssue?.issue_type || (lead.msg ? "Message ready" : "Missing message")}/></div><div className="outreachMeta"><span><MessageSquare size={14}/>{lead.platform || "No channel"}</span><span><Send size={14}/>{lead.dateMsgSent || "Not sent"}</span><span><Check size={14}/>{lead.answer || "No reply"}</span></div><div className={`messageBody ${message.state === "needs_review" ? "widgetNeedsReview" : ""}`}><DecisionCopy preview={message}/></div><div className="moduleActions">{lead.msg && <button onClick={() => navigator.clipboard.writeText(lead.msg || "")}><Clipboard size={15}/>Copy full</button>}<button onClick={onImprove}>Improve message</button>{lead.msg && !lead.dateMsgSent && <button className="primary" onClick={onMarkSent}>Mark sent</button>}{lead.dateMsgSent && !lead.answer && <button onClick={onMarkReplied}>Mark replied</button>}</div>{lead.dateToFollowup && <div className="microNote">Next follow-up: {lead.dateToFollowup}</div>}</GlassPanel>;
}

export function LeadAuditStatus({ items, auditAvailable, auditDate, onOpen }: { items: AuditItem[]; auditAvailable: boolean; auditDate?: string; onOpen: () => void }) {
  const top = items[0];
  const title = !auditAvailable ? "Audit not available" : items.length ? "Needs intelligence completion" : "Audit clear";
  return <GlassPanel className="auditStatusWidget"><div className="moduleTitle"><div><span className="uiEyebrow">Data quality</span><h2>{title}</h2></div>{items.length > 0 && <button onClick={onOpen}>View audit items</button>}</div><div className="freshnessLine"><span>{auditAvailable ? "cached deterministic" : "not generated"}</span>{auditDate && <span>Audit {new Date(auditDate).toLocaleDateString()}</span>}</div>{items.length ? <><StatusChip status={top.issue_type}/><ul className="auditIssuePreview">{items.slice(0,3).map((item)=><li key={item.id}>{item.reason}</li>)}</ul><small>{top.recommended_action}</small></> : <p>{auditAvailable ? "No unresolved issues or visible required intelligence gaps were found." : "Run an intelligence audit to validate this lead."}</p>}</GlassPanel>;
}

export function SourceEvidenceList({ evidence }: { evidence: SourceEvidence[] }) {
  return evidence.length ? <div className="evidenceDrawerList">{evidence.map((item) => <article key={item.id}><header><FileSearch size={16}/><b>{item.title || item.source_type}</b><span className="uiChip tone-neutral">{item.confidence || "Unrated"}</span></header><p>{plain(item.excerpt, "No readable excerpt is available.")}</p>{normalizeExternalUrl(item.url) && <a href={normalizeExternalUrl(item.url)} target="_blank" rel="noreferrer"><ExternalLink size={14}/>Open source</a>}</article>)}</div> : <EmptyState title="No source evidence" description="No cached evidence is attached to this lead."/>;
}

function widget(title: string, sections: IntelligenceSection[], keys: string[], className = "") {
  return { title, className, preview: widgetPreview(pickBody(sections, keys), { maxSentence: 175, maxBullets: keys.length > 1 ? 3 : 2 }) };
}

function pickBody(sections: IntelligenceSection[], keys: string[]) {
  return keys.map((key) => sections.find((item) => item.key === key)?.body).filter(Boolean).join("; ");
}
