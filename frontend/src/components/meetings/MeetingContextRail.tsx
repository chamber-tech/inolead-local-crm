import { Building2, ExternalLink, UserRound } from "lucide-react";
import type { MeetingDetail, MeetingWorkspaceItem } from "../../types/meeting";
import { CommunicationTimeline } from "../messages";

export function MeetingContextRail({item,detail,onOpenLead,onOpenCompany,onHandoff}:{item:MeetingWorkspaceItem;detail:MeetingDetail|null;onOpenLead:()=>void;onOpenCompany:()=>void;onHandoff:(kind:string)=>void}){
  const context=detail?.context;return <aside className="meetingContextRail">
    <section><span className="uiEyebrow">Lead & account</span><h2>{item.leadName}</h2><p>{item.role||"Role not set"}<br/>{item.companyName||"Company not linked"}</p><div className="meetingContextActions"><button onClick={onOpenLead}><UserRound size={13}/>Open lead</button>{item.companyId&&<button onClick={onOpenCompany}><Building2 size={13}/>Open company</button>}</div></section>
    <section><span className="uiEyebrow">Conversation source</span><h3>{context?.latestReply?"Latest captured reply":"No reply attached"}</h3><p>{context?.latestReply?.body||detail?.sourceEvent?.body||detail?.sourceEvent?.summary||"Open the conversation to review the source context."}</p></section>
    <section><span className="uiEyebrow">Decision context</span><Context label="Lead brief" value={context?.leadBrief?.payload?.best_angle||context?.leadBrief?.summary}/><Context label="P3 angle" value={context?.lead?.p3_snapshot}/><Context label="Company brief" value={context?.companyBrief?.payload?.main_opportunity||context?.companyBrief?.summary}/><Context label="B3 state" value={context?.company?.b3_snapshot}/><Context label="InoFit" value={context?.leadInofit?.offer||context?.companyInofit?.offer}/></section>
    {item.kind==="meeting"&&<section><span className="uiEyebrow">Commercial handoff</span><p>These actions create timeline events and next actions only. No proposal or deck is generated.</p><button onClick={()=>onHandoff("proposal_opportunity")}>Proposal opportunity</button><button onClick={()=>onHandoff("presentation_needed")}>Presentation needed</button><button onClick={()=>onHandoff("scope_required")}>Scope required</button><button onClick={()=>onHandoff("executive_deck_needed")}>Executive deck needed</button></section>}
    <section><span className="uiEyebrow">Communication timeline</span>{detail?.timeline?.length?<CommunicationTimeline events={detail.timeline.slice(0,8)}/>:<p>No linked timeline events.</p>}</section>
    {item.meetLink&&<a className="meetingExternalLink" href={item.meetLink} target="_blank" rel="noreferrer"><ExternalLink size={13}/>Open Google Meet</a>}
  </aside>;
}
function Context({label,value}:{label:string;value?:string}){return <div className="meetingContextItem"><small>{label}</small><p>{clip(value)||"Not available"}</p></div>}
function clip(value?:string){const text=String(value||"").replace(/\*\*|#{1,6}|\|/g,"").replace(/\s+/g," ").trim();return text.length>220?`${text.slice(0,217)}...`:text;}
