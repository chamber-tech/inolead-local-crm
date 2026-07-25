import { Building2, ExternalLink, UserRound, MessageCircle, Gauge, Target, Lightbulb, Route } from "lucide-react";
import type { MeetingDetail, MeetingWorkspaceItem } from "../../types/meeting";
import { CommunicationTimeline } from "../messages";
import { DecisionWidget } from "../intelligence";
import { widgetPreview } from "../leads/lead-display";
import { normalizeExternalUrl } from "../../utils/externalLinks";

export function MeetingContextRail({item,detail,onOpenLead,onOpenCompany,onHandoff}:{item:MeetingWorkspaceItem;detail:MeetingDetail|null;onOpenLead:()=>void;onOpenCompany:()=>void;onHandoff:(kind:string)=>void}){
  const context=detail?.context;return <aside className="meetingContextRail">
    <section className="meetingIdentity"><span className="uiEyebrow">Lead & account</span><h2>{item.leadName}</h2><p>{item.role||"Role not set"} · {item.companyName||"Company not linked"}</p><div className="meetingContextActions"><button onClick={onOpenLead}><UserRound size={13}/>Open lead</button>{item.companyId&&<button onClick={onOpenCompany}><Building2 size={13}/>Open company</button>}</div></section>
    <section className="meetingDecisionBoard" aria-label="Meeting context widgets">
      <DecisionWidget title="Latest reply" icon={<MessageCircle size={14}/>} preview={widgetPreview(context?.latestReply?.body||detail?.sourceEvent?.body||detail?.sourceEvent?.summary)}/>
      <DecisionWidget title="Meeting stage" icon={<Route size={14}/>} preview={widgetPreview(item.operationalState.replace(/_/g," "))}/>
      <DecisionWidget title="Meeting readiness" icon={<Gauge size={14}/>} preview={widgetPreview(meetingReadiness(item,detail))}/>
      <DecisionWidget title="Lead angle" icon={<Target size={14}/>} preview={widgetPreview(context?.leadBrief?.payload?.best_angle||context?.leadBrief?.summary||context?.lead?.p3_snapshot)}/>
      <DecisionWidget title="Account opportunity" icon={<Building2 size={14}/>} preview={widgetPreview(context?.companyBrief?.payload?.main_opportunity||context?.companyBrief?.summary||context?.company?.b3_snapshot)}/>
      <DecisionWidget title="InoFit readiness" icon={<Lightbulb size={14}/>} preview={widgetPreview(context?.leadInofit?.offer||context?.companyInofit?.offer)}/>
      <DecisionWidget title="Handoff readiness" icon={<Route size={14}/>} preview={widgetPreview(handoffReadiness(item,detail))}/>
      <DecisionWidget title="Missing inputs" icon={<Gauge size={14}/>} preview={widgetPreview(missingInputs(item,detail))}/>
    </section>
    {item.kind==="meeting"&&<section className="meetingHandoffPanel"><span className="uiEyebrow">Commercial handoff</span><p>Record a next action only. No proposal or deck is generated.</p><button onClick={()=>onHandoff("proposal_opportunity")}>Proposal opportunity</button><button onClick={()=>onHandoff("presentation_needed")}>Presentation needed</button><button onClick={()=>onHandoff("scope_required")}>Scope required</button><button onClick={()=>onHandoff("executive_deck_needed")}>Executive deck needed</button></section>}
    <section><span className="uiEyebrow">Recent timeline</span>{detail?.timeline?.length?<CommunicationTimeline events={detail.timeline.slice(0,6)}/>:<p>No linked timeline events.</p>}</section>
    {normalizeExternalUrl(item.meetLink)&&<a className="meetingExternalLink" href={normalizeExternalUrl(item.meetLink)} target="_blank" rel="noreferrer"><ExternalLink size={13}/>Open Google Meet</a>}
  </aside>;
}
function meetingReadiness(item:MeetingWorkspaceItem,detail:MeetingDetail|null){const parts=[item.startsAt?"time scheduled":"time not scheduled",detail?.brief?`brief ${detail.briefState||"ready"}`:"brief missing",item.meetLink?"Meet link available":item.meetingType==="online"?"online link missing":"location reviewed separately"];return `${parts.join("; ")}.`;}
function handoffReadiness(item:MeetingWorkspaceItem,detail:MeetingDetail|null){if(item.handoffCount)return "A commercial handoff is already recorded. Review the timeline before creating another.";if(!detail?.summaries?.some(summary=>summary.status==="saved"))return "Save a reviewed meeting summary before advancing to a proposal or presentation handoff.";return "A reviewed summary is available. Commercial handoff can be recorded explicitly.";}
function missingInputs(item:MeetingWorkspaceItem,detail:MeetingDetail|null){const context=detail?.context;const missing=[!item.startsAt&&"scheduled time",!item.objective&&"objective",!item.companyId&&"company",!context?.lead?.p3_snapshot&&"P3",!context?.company?.b3_snapshot&&"B3",!context?.leadInofit&&!context?.companyInofit&&"InoFit",!detail?.brief&&"meeting brief"].filter(Boolean);return missing.length?`Review: ${missing.join(", ")}.`:"Core scheduling, intelligence, and brief inputs are available.";}
