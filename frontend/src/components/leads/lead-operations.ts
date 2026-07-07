import type { AuditItem, Lead, LeadOperationalContext } from "../../types/lead";

export type QueueKey = "replied" | "followup" | "company" | "message" | "improve" | "ready" | "awaiting" | "intelligence" | "archive";
export type OperationalLead = Lead & {
  queue: QueueKey;
  qualityReasons: string[];
  intelligenceGaps: string[];
  auditItems: AuditItem[];
  auditAvailable: boolean;
  context: LeadOperationalContext;
};

export const queueMeta: Record<QueueKey,{title:string;description:string}> = {
  replied:{title:"Replied / Meeting Potential",description:"A response exists. Confirm intent and move toward a useful meeting."},
  followup:{title:"Follow-up Due",description:"The response window has passed. Review history before following up."},
  company:{title:"Needs Company Match",description:"Account context is missing or still awaiting confirmation."},
  message:{title:"Needs Message",description:"No outreach message is prepared."},
  improve:{title:"Needs Improvement",description:"A message exists but deterministic quality checks found issues."},
  ready:{title:"Ready to Send",description:"Message and required context are ready for explicit sending."},
  awaiting:{title:"Awaiting Reply",description:"Outreach was sent and the follow-up window is still open."},
  intelligence:{title:"Needs Intelligence",description:"Required person or account intelligence is incomplete."},
  archive:{title:"Archive / Nurture",description:"Low-priority, archived, or inactive leads for later review."}
};
export const queueOrder: QueueKey[]=["replied","followup","company","message","improve","ready","awaiting","intelligence","archive"];

export function buildOperationalLead(lead:Lead, context:LeadOperationalContext|undefined, auditItems:AuditItem[], auditAvailable:boolean):OperationalLead {
  const safeContext=context||{leadId:Number(lead.id),sourceEvidenceCount:0,companyHasB3:false,companyHasInofit:false,decisionBriefReady:false,companyTruthStatus:lead.primaryCompanyId?"linked_unverified":"missing",companyTruthReason:lead.primaryCompanyId?"A linked company exists but verification truth is unavailable.":"No linked company is available."};
  const qualityReasons=messageQuality(lead,auditItems);
  const intelligenceGaps=[
    !(lead.p3Snapshot||lead.p3Card)&&"P3 missing",
    !lead.inofitOffer&&"Lead InoFit missing",
    safeContext.companyTruthStatus==="missing"&&"Company missing",
    safeContext.companyTruthStatus==="pending_match"&&"Company match pending",
    safeContext.companyTruthStatus==="linked_unverified"&&"Company link needs verification",
    !safeContext.sourceEvidenceCount&&"Evidence missing",
    !safeContext.decisionBriefReady&&"Decision Brief missing",
    Boolean(lead.primaryCompanyId)&&!safeContext.companyHasB3&&"Company B3 missing",
    Boolean(lead.primaryCompanyId)&&!safeContext.companyHasInofit&&"Company InoFit missing"
  ].filter(Boolean) as string[];
  const today=new Date().toISOString().slice(0,10);
  const replied=Boolean(String(lead.answer||"").trim())||lead.status==="replied";
  const sent=Boolean(lead.dateMsgSent);
  const followDue=sent&&!replied&&Boolean(lead.dateToFollowup)&&String(lead.dateToFollowup)<=today;
  const companyMissing=["missing","pending_match"].includes(safeContext.companyTruthStatus);
  let queue:QueueKey;
  if(replied)queue="replied";else if(followDue)queue="followup";else if(companyMissing)queue="company";else if(!lead.msg?.trim())queue="message";else if(qualityReasons.length)queue="improve";else if(!sent&&!intelligenceGaps.length)queue="ready";else if(sent)queue="awaiting";else if(intelligenceGaps.length)queue="intelligence";else queue="archive";
  if(lead.status==="archived"&&!["replied","followup"].includes(queue))queue="archive";
  return {...lead,queue,qualityReasons,intelligenceGaps,auditItems,auditAvailable,context:safeContext};
}

function messageQuality(lead:Lead,audit:AuditItem[]){
  if(!lead.msg?.trim())return [];
  const fromAudit=audit.filter(item=>item.issue_type==="Weak Message").flatMap(item=>String(item.reason||"").split(":").slice(1).join(":").split(",")).map(value=>value.trim()).filter(Boolean);
  if(fromAudit.length)return [...new Set(fromAudit)];
  const message=lead.msg.trim();const lower=message.toLowerCase();const issues:string[]=[];
  if(/^(hi|hello|dear)\b.{0,45}(hope (you are|you're) well|reaching out|connect)/i.test(message))issues.push("generic opening");
  const company=String(lead.accountName||lead.company||"").toLowerCase().split(/[|,&]/)[0].trim();if(company&&!lower.includes(company))issues.push("missing company context");
  const roleToken=String(lead.jobTitle||"").toLowerCase().split(/\s+/).find(token=>token.length>5);if(roleToken&&!lower.includes(roleToken))issues.push("missing role relevance");
  if(!/(call|conversation|meeting|discuss|explore|connect|available|interested|open to)/i.test(message))issues.push("weak CTA");
  if(message.split(/\s+/).length>220)issues.push("too long");
  return issues;
}

export function messageState(lead:OperationalLead){if(lead.answer)return"Replied";if(lead.dateMsgSent)return"Sent";if(!lead.msg)return"Missing";if(lead.qualityReasons.length)return"Weak";return"Ready";}
export function followupState(lead:OperationalLead){if(!lead.dateToFollowup)return"None";const today=new Date().toISOString().slice(0,10);if(lead.dateToFollowup<today)return"Overdue";if(lead.dateToFollowup===today)return"Due";return"Upcoming";}
export function auditState(lead:OperationalLead){if(!lead.auditAvailable)return"Audit not available";if(lead.auditItems.length||lead.intelligenceGaps.length)return"Needs completion";return"Audit clear";}
export function searchable(lead:Lead){return [lead.name,lead.company,lead.accountName,lead.jobTitle,lead.location,lead.contactCategory,lead.messageType,lead.platform,lead.priorityAction,lead.outreachInternalNote].filter(Boolean).join(" ").toLowerCase();}
