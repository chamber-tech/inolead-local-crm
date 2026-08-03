import { useCallback, useEffect, useState } from "react";
import { Calendar, RefreshCw, Settings, Sparkles } from "lucide-react";
import { meetingsApi } from "../api/meetings.api";
import { conversationsApi } from "../api/conversations.api";
import { MeetingContextRail, MeetingQueueRail, MeetingReviewPanel, ScheduleMeetingForm,
  MeetingBriefView, MeetingSummaryForm, TranscriptForm, FollowUpForm, meetingInGroup, meetingQueueDefinitions, type MeetingQueueGroup } from "../components/meetings";
import { SideDrawer } from "../components/ui";
import type { MeetingDetail, MeetingWorkspace, MeetingWorkspaceItem, ScheduleMeetingInput } from "../types/meeting";
import type { ProposalStudioTarget } from "./ProposalStudioPage";
import { messageOf } from "../utils/errors";
import { CommandWidget, EntityHeader, TrustCenter } from "../components/workspace";

type Drawer="schedule"|"proposal"|"brief"|"transcript"|"summary"|"followup"|null;

export function MeetingsWorkspacePage({onOpenLead,onOpenCompany,onNavigate,onOpenProposals}:{onOpenLead:(id:number)=>void;onOpenCompany:(id:number)=>void;onNavigate:(page:string)=>void;onOpenProposals:(target?:ProposalStudioTarget|null)=>void}){
  const [workspace,setWorkspace]=useState<MeetingWorkspace|null>(null);const [active,setActive]=useState<MeetingQueueGroup>("needs_meeting");
  const [selected,setSelected]=useState<MeetingWorkspaceItem|null>(null);const [detail,setDetail]=useState<MeetingDetail|null>(null);
  const [drawer,setDrawer]=useState<Drawer>(null);const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [notice,setNotice]=useState("");const [followEvent,setFollowEvent]=useState<any>(null);
  const [scheduleMode,setScheduleMode]=useState<"manual"|"calendar">("manual");
  const load=useCallback(async(preferred?:MeetingWorkspaceItem)=>{setError("");try{const data=await meetingsApi.workspace();setWorkspace(data);const available=data.items.some(item=>meetingInGroup(item,active))?active:(meetingQueueDefinitions.find(group=>data.items.some(item=>meetingInGroup(item,group.key)))?.key||"needs_meeting");setActive(available);const item=preferred||selected&&data.items.find(value=>value.key===selected.key)||data.items.find(value=>meetingInGroup(value,available))||data.items[0]||null;setSelected(item);setDetail(item?await meetingsApi.detail(item.kind,item.id):null);}catch(err){setError(messageOf(err));}},[active,selected?.key]);
  useEffect(()=>{void load();},[]);
  const items=workspace?.items||[];
  const chooseQueue=(key:MeetingQueueGroup)=>{setActive(key);const item=items.find(value=>meetingInGroup(value,key))||null;setSelected(item);if(item)void meetingsApi.detail(item.kind,item.id).then(setDetail).catch(err=>setError(messageOf(err)));else setDetail(null);};
  const choose=async(item:MeetingWorkspaceItem)=>{setSelected(item);setError("");try{setDetail(await meetingsApi.detail(item.kind,item.id));}catch(err){setError(messageOf(err));}};
  const run=async(action:()=>Promise<any>,success:string,close=true)=>{setBusy(true);setError("");setNotice("");try{const result=await action();const nextDetail=result?.detail||result;if(nextDetail?.item){setDetail(nextDetail);setSelected(nextDetail.item);}setNotice(success);if(close)setDrawer(null);await load(nextDetail?.item);}catch(err){setError(messageOf(err));}finally{setBusy(false);}};
  const schedule=(input:ScheduleMeetingInput,mode:"manual"|"calendar",options:{addMeet:boolean;invitationsConfirmed:boolean})=>{const warning=mode==="calendar"?(options.invitationsConfirmed?"Google Calendar may email the attendee. Create this event now?":"Create this Google Calendar event now?"):"Create this local meeting record?";if(!window.confirm(warning))return;void run(()=>mode==="calendar"?meetingsApi.scheduleCalendar({...input,addMeet:options.addMeet,invitationsConfirmed:options.invitationsConfirmed?true:undefined,meetConfirmed:options.addMeet?true:undefined}):meetingsApi.scheduleManual(input),"Meeting scheduled. Prep is now required.");};
  const handoff=(kind:string)=>{if(!selected||selected.kind!=="meeting"||!window.confirm("Record this handoff and next action only? No proposal or presentation will be generated."))return;void run(()=>meetingsApi.handoff(selected.id,kind),"Commercial handoff recorded.",false);};
  if(!workspace)return <section className="meetingsWorkspace"><div className="meetingLoading"><RefreshCw className="spin"/>Loading meeting lifecycle...</div>{error&&<div className="inlineActionError">{error}</div>}</section>;
  if(!selected)return <section className="meetingsWorkspace"><PageHeader workspace={workspace} onRefresh={()=>void load()} onSettings={()=>onNavigate("settings")}/><div className="meetingEmpty"><Calendar size={28}/><b>No meetings or meeting opportunities yet</b><p>Capture a lead reply or create a Meeting Opportunity from the Conversation Workspace.</p><button onClick={()=>onNavigate("conversations")}>Open conversations</button></div></section>;
  const briefQuality=detail?.quality?.find(item=>item.contentType==="meeting_brief");
  const meetingDecision=selected.nextAction||selected.objective||"Prepare the next meeting step";
  const meetingStage=selected.operationalState.replace(/_/g," ");
  const meetingTimeline=detail?.timeline||[];
  return <section className="meetingsWorkspace workspaceSystemPage">
    <EntityHeader
      eyebrow="Meeting workspace"
      title={selected.title||`Meeting with ${selected.leadName}`}
      subtitle={[selected.leadName,selected.role,selected.companyName].filter(Boolean).join(" · ")}
      badges={[
        {label:meetingStage,tone:selected.operationalState==="completed"?"success":"info"},
        {label:selected.priorityLevel||"Unranked",tone:"accent"},
        {label:workspace.google.calendarAvailable?"Calendar available":"Calendar unavailable",tone:workspace.google.calendarAvailable?"success":"warning"}
      ]}
      stage={meetingStage}
      nextAction={meetingDecision}
      actions={<><button className="primary" onClick={()=>selected.kind==="meeting"?setDrawer("brief"):setDrawer("proposal")}>{selected.kind==="meeting"?"Brief":"Propose"}</button><button onClick={()=>void load(selected)}><RefreshCw size={14}/>Refresh</button><button onClick={()=>onNavigate("settings")}><Settings size={14}/>Settings</button></>}
    />
    <CommandWidget
      decision={meetingDecision}
      why={selected.reason||selected.objective||"A qualified conversation needs an explicit meeting step."}
      nextAction={selected.kind==="opportunity"?"Propose times or schedule explicitly":detail?.briefState==="missing"?"Prepare the meeting brief":selected.nextAction||"Review meeting readiness"}
      flow={[
        {label:"Now",value:selected.kind==="opportunity"?"Propose":"Prepare"},
        {label:"Next",value:"Hold meeting"},
        {label:"Later",value:"Summary & follow-up"}
      ]}
      primaryAction={<button className="primary" onClick={()=>selected.kind==="opportunity"?setDrawer("proposal"):setDrawer("brief")}>{selected.kind==="opportunity"?"Propose times":"Open brief"}</button>}
      secondaryActions={<><button onClick={()=>{setScheduleMode("manual");setDrawer("schedule");}}>Schedule</button><button onClick={()=>onNavigate("conversations")}>Conversation</button></>}
    />
    {error&&<div className="inlineActionError">{error}</div>}{notice&&<div className="inlineActionNotice">{notice}</div>}
    <div className="meetingsWorkspaceGrid"><MeetingQueueRail items={items} active={active} selectedKey={selected.key} onQueue={chooseQueue} onSelect={choose}/><MeetingReviewPanel item={selected} detail={detail} busy={busy} google={workspace.google} onSchedule={mode=>{setScheduleMode(mode);setDrawer("schedule");}} onPropose={()=>setDrawer("proposal")} onBrief={()=>setDrawer("brief")} onReviewBrief={()=>setDrawer("brief")} onHeld={()=>selected.kind==="meeting"&&window.confirm("Mark this meeting as held?")&&void run(()=>meetingsApi.markHeld(selected.id),"Meeting marked held.",false)} onSummary={()=>setDrawer("summary")} onTranscript={()=>setDrawer("transcript")} onFollowUp={()=>setDrawer("followup")} onOpenConversation={()=>onNavigate("conversations")} onOpenProposal={()=>onOpenProposals({leadId:selected.leadId,companyId:selected.companyId,meetingId:selected.kind==="meeting"?selected.id:null,sourceEventId:selected.sourceEventId})}/><MeetingContextRail item={selected} detail={detail} onOpenLead={()=>onOpenLead(selected.leadId)} onOpenCompany={()=>selected.companyId&&onOpenCompany(selected.companyId)} onHandoff={handoff}/></div>
    <TrustCenter
      activity={meetingTimeline.slice(-3).reverse().map(event=>({label:event.summary||event.subject||event.type.replace(/_/g," "),detail:event.sentAt||event.createdAt,tone:event.requiresResponse?"warning":"info"}))}
      evidenceCount={(detail?.transcripts?.length||0)+(detail?.context?.latestReply?1:0)}
      sources={[detail?.transcripts?.length?"Transcript / notes":"",detail?.context?.latestReply?"Lead reply":"",detail?.brief?"Meeting brief":""].filter(Boolean)}
      confidence={briefQuality?`${briefQuality.score}/100`:detail?.briefState||"Needs review"}
      auditStatus={briefQuality?.status||"Not checked"}
      relationships={<span>{detail?.previousMeetings?.length||0} previous meeting{detail?.previousMeetings?.length===1?"":"s"}</span>}
      onOpenEvidence={()=>setDrawer("transcript")}
      onOpenAudit={()=>setDrawer("brief")}
    />
    <SideDrawer open={drawer==="schedule"} onClose={()=>setDrawer(null)} title="Schedule meeting" summary="Calendar and Meet creation happen only after your final confirmation"><ScheduleMeetingForm item={selected} detail={detail} google={workspace.google} busy={busy} initialMode={scheduleMode} onSave={schedule}/></SideDrawer>
    <SideDrawer open={drawer==="proposal"} onClose={()=>setDrawer(null)} title="Propose meeting times" summary="This records a proposal event; it does not create a calendar event"><ProposalForm item={selected} busy={busy} onSave={(objective,times,note)=>void run(()=>meetingsApi.propose(selected.sourceEventId||selected.id,{objective,proposedTimes:times,note}),"Meeting proposal recorded.")}/></SideDrawer>
    <SideDrawer open={drawer==="brief"} onClose={()=>setDrawer(null)} title="Meeting brief" summary="Explicit preparation using current lead, account, and conversation context"><MeetingBriefView brief={detail?.brief} state={detail?.briefState} quality={briefQuality} busy={busy} onGenerate={(force,limitedContextConfirmed)=>selected.kind==="meeting"&&void run(()=>meetingsApi.generateBrief(selected.id,force,Boolean(limitedContextConfirmed)),force?"Meeting brief refreshed.":"Meeting brief generated.",false)} onReview={notes=>selected.kind==="meeting"&&void run(()=>meetingsApi.reviewBrief(selected.id,detail?.brief?Number(detail.brief.id):undefined,notes),"Meeting brief marked reviewed.")} onSave={payload=>selected.kind==="meeting"&&detail?.brief&&void run(()=>meetingsApi.saveBrief(selected.id,Number(detail.brief!.id),payload,"Human-edited meeting brief"),"Meeting brief edits saved as a new version.",false)} onImprove={(sectionKey,instruction)=>selected.kind==="meeting"&&detail?.brief&&void run(()=>meetingsApi.improveBriefSection(selected.id,Number(detail.brief!.id),sectionKey,instruction),"Meeting brief section improved as a new version.",false)} onQuality={()=>selected.kind==="meeting"&&void run(()=>meetingsApi.qualityBrief(selected.id,detail?.brief?Number(detail.brief.id):undefined),"Meeting brief quality check completed.",false)}/></SideDrawer>
    <SideDrawer open={drawer==="transcript"} onClose={()=>setDrawer(null)} title="Transcript / meeting notes" summary="Optional explicit import; no automatic transcript access or summary"><TranscriptForm busy={busy} onImport={input=>selected.kind==="meeting"&&void run(()=>meetingsApi.importTranscript(selected.id,input),"Transcript or notes imported.")}/></SideDrawer>
    <SideDrawer open={drawer==="summary"} onClose={()=>setDrawer(null)} title="Meeting summary" summary="Review AI drafts before saving them to the lead and company timeline">{detail&&<MeetingSummaryForm detail={detail} busy={busy} onGenerate={input=>selected.kind==="meeting"&&void run(()=>meetingsApi.generateSummary(selected.id,input),"Summary draft generated for review.",false)} onSave={input=>selected.kind==="meeting"&&void run(()=>meetingsApi.saveSummary(selected.id,input),input.status==="saved"?"Reviewed meeting summary saved.":"Summary draft saved.")}/>}</SideDrawer>
    <SideDrawer open={drawer==="followup"} onClose={()=>setDrawer(null)} title="Post-meeting follow-up" summary="Generate, edit, review, and explicitly confirm delivery"><FollowUpForm busy={busy} event={followEvent} onGenerate={(channel,kind)=>selected.kind==="meeting"&&void run(async()=>{const result=await meetingsApi.generateFollowUp(selected.id,channel,kind);setFollowEvent(result.event);return result.detail;},"Follow-up draft generated for review.",false)} onSave={(event,body,subject)=>{if(event.quality?.status==="blocked"){setError("Quality check blocked this follow-up. Revise it before review.");return;}const override=event.quality?.status==="warning";if(override&&!window.confirm("Quality warnings remain. Save this follow-up as reviewed with an explicit warning override?"))return;void run(async()=>{const updated=await conversationsApi.updateEvent(event.id,{body,subject,status:"reviewed",qualityOverride:override,isCurrentDraft:true});setFollowEvent(updated);return detail;},"Reviewed follow-up draft saved.",false);}} onMarkSent={event=>selected.kind==="meeting"&&window.confirm("Confirm that this post-meeting follow-up was sent manually? No message is sent by this button.")&&void run(()=>meetingsApi.markFollowUpSent(selected.id,event.id),"Follow-up marked sent manually.")}/></SideDrawer>
  </section>;
}

function PageHeader({workspace,onRefresh,onSettings}:{workspace:MeetingWorkspace;onRefresh:()=>void;onSettings:()=>void}){return <header className="meetingsPageHeader"><div><span className="uiEyebrow">Meeting lifecycle</span><h1>Meetings Workspace</h1><p>Prepare, run, summarize, and advance qualified conversations.</p></div><div><span className={`calendarConnection ${workspace.google.calendarAvailable?"connected":"disconnected"}`}>{workspace.google.calendarAvailable?"Calendar connected":"Calendar disconnected"}</span><button onClick={onRefresh}><RefreshCw size={14}/>Refresh</button><button onClick={onSettings}><Settings size={14}/>Settings</button></div></header>}
function ProposalForm({item,busy,onSave}:{item:MeetingWorkspaceItem;busy:boolean;onSave:(objective:string,times:string[],note:string)=>void}){const [objective,setObjective]=useState(item.objective||item.reason);const [times,setTimes]=useState("");const [note,setNote]=useState("");const timezone=Intl.DateTimeFormat().resolvedOptions().timeZone||"Local timezone";const slots=times.split(/\n+/).map(value=>value.trim()).filter(Boolean);return <div className="meetingForm meetingProposalForm"><section className="meetingFormSection"><span className="uiEyebrow">Purpose</span><label>Meeting objective<textarea rows={4} value={objective} onChange={e=>setObjective(e.target.value)}/></label></section><section className="meetingFormSection"><span className="uiEyebrow">Candidate times</span><p className="meetingSoftNote">Times are shown exactly as entered in {timezone}. Include a timezone in the text when the attendee is elsewhere.</p><label>Proposed times, one per line<textarea rows={5} placeholder="Tue 14 Jul, 10:00 Asia/Tehran" value={times} onChange={e=>setTimes(e.target.value)}/></label>{slots.length>0&&<div className="meetingSlotPreview">{slots.map(slot=><span key={slot}>{slot}</span>)}</div>}</section><section className="meetingProposalPreview"><span className="uiEyebrow">Message preview</span><p>Hi {item.leadName}, I’d like to schedule a short meeting about {objective.trim()||"the agreed objective"}.</p>{slots.length?<ul>{slots.map(slot=><li key={slot}>{slot}</li>)}</ul>:<small>Add at least one candidate time to complete the proposal.</small>}<b>This records a proposal only. It does not send a message or create a calendar event.</b></section><label>Internal note<textarea rows={3} value={note} onChange={e=>setNote(e.target.value)}/></label><button className="primary" disabled={busy||!objective.trim()||!slots.length} onClick={()=>onSave(objective,slots,note)}><Sparkles size={14}/>Record meeting proposal</button></div>}
