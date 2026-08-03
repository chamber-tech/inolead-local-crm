import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { conversationsApi } from "../api/conversations.api";
import { contentQualityApi } from "../api/contentQuality.api";
import { commandApi } from "../api/command.api";
import { GlassModal, SideDrawer } from "../components/ui";
import { ContentQualityDrawer } from "../components/quality";
import {
  ConversationBulkActions, ConversationContextRail, ConversationFilters, ConversationQueueRail,
  ConversationReviewPanel, FollowUpCalendar, FollowUpGeneratorPanel, MessageReviewDrawer, ReplyCaptureDrawer,
  SuggestedResponsePanel, type ConversationQueueGroup
} from "../components/messages";
import type { CommunicationEvent, ConversationDetail, ConversationItem, HandoffKind } from "../types/conversation";
import type { ContentQualityResult } from "../types/contentQuality";
import { messageOf } from "../utils/errors";
import type { AskAnswer } from "../types/command";
import type { ProposalStudioTarget } from "./ProposalStudioPage";
import { CommandWidget, EntityHeader, TrustCenter } from "../components/workspace";

type Drawer = "review" | "reply" | "response" | "followup" | "quality" | "calendar" | null;

export function ConversationWorkspacePage({ onOpenLead, onOpenCompany, onNavigate, onOpenProposals, initialLeadId, initialIntent }: { onOpenLead:(id:number)=>void;onOpenCompany:(id:number)=>void;onNavigate:(page:string)=>void;onOpenProposals:(target?:ProposalStudioTarget|null)=>void;initialLeadId?:number;initialIntent?:"reply"|"followUp"|"viewConversation" }) {
  const [items,setItems]=useState<ConversationItem[]>([]);const [detail,setDetail]=useState<ConversationDetail|null>(null);
  const [active,setActive]=useState<ConversationQueueGroup>("all_active");const [selectedId,setSelectedId]=useState<number>();
  const [channel,setChannel]=useState("all");const [drawer,setDrawer]=useState<Drawer>(null);
  const [actionEvent,setActionEvent]=useState<CommunicationEvent|null>(null);
  const [focusChat,setFocusChat]=useState(false);const [gmailEvent,setGmailEvent]=useState<CommunicationEvent|null>(null);const [gmailConfirmed,setGmailConfirmed]=useState(false);const [gmailError,setGmailError]=useState("");
  const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [notice,setNotice]=useState("");
  const [qualityMode,setQualityMode]=useState<"idle"|"checking"|"aiRunning">("idle");const [qualityError,setQualityError]=useState("");const [qualityNotice,setQualityNotice]=useState("");const [qualityResult,setQualityResult]=useState<ContentQualityResult|null>(null);const [qualityConfirmOpen,setQualityConfirmOpen]=useState(false);
  const [qualityOverrideConfirmOpen,setQualityOverrideConfirmOpen]=useState(false);const [qualityOverrideConfirmed,setQualityOverrideConfirmed]=useState(false);
  const [correctionEvent,setCorrectionEvent]=useState<CommunicationEvent|null>(null);const [correctionKind,setCorrectionKind]=useState<"remove"|"undo_sent"|"restore"|null>(null);const [correctionReason,setCorrectionReason]=useState("");

  const load=useCallback(async(preferredId?:number)=>{setError("");try{const next=await conversationsApi.list();setItems(next);const id=preferredId||selectedId||next[0]?.id;if(id){setSelectedId(Number(id));setDetail(await conversationsApi.detail(Number(id)));}else setDetail(null);}catch(err){setError(messageOf(err));}},[selectedId]);
  useEffect(()=>{void load(initialLeadId);},[initialLeadId]);
  useEffect(()=>{if(!initialLeadId||selectedId!==initialLeadId)return;if(initialIntent==="reply")setDrawer("reply");if(initialIntent==="followUp")setDrawer("followup");},[initialLeadId,initialIntent,selectedId]);

  const filtered=useMemo(()=>items.filter(item=>channel==="all"||String(item.currentDraft?.channel||item.platform||"").toLowerCase()===channel),[items,channel]);
  const selected=items.find(item=>item.id===selectedId)||detail?.summary;
  const events=detail?.events||[];const removedEvents=detail?.removedEvents||[];const currentDraft=(events.find(event=>event.isCurrentDraft)||detail?.summary.currentDraft||selected?.currentDraft||null) as CommunicationEvent|null;
  const latestReply=[...events].reverse().find(event=>event.type==="lead_reply");
  const relatedLeads=selected?items.filter(item=>item.id!==selected.id&&sameCompany(item,selected)):[];
  const qualityEvent=actionEvent||currentDraft;const activeQuality=qualityResult||qualityEvent?.quality||null;
  const missingQualityContext=qualityEvent&&!reviewableContent(qualityEvent).trim()?"No reviewable content is attached to this item yet. Add or save message content before running quality checks.":!qualityEvent?"No reviewable content is attached to this item yet. Create or save a draft before running quality checks.":"";

  const chooseQueue=(value:ConversationQueueGroup)=>setActive(value);
  const select=async(item:ConversationItem)=>{setSelectedId(Number(item.id));setError("");try{setDetail(await conversationsApi.detail(Number(item.id)));}catch(err){setError(messageOf(err));}};
  useEffect(()=>{setQualityResult(null);setQualityError("");setQualityNotice("");setQualityConfirmOpen(false);setQualityOverrideConfirmOpen(false);setQualityOverrideConfirmed(false);setQualityMode("idle");},[qualityEvent?.id,qualityEvent?.body]);
  const run=async(action:()=>Promise<unknown>,success:string,close=true)=>{setBusy(true);setError("");setNotice("");try{await action();setNotice(success);if(close){setDrawer(null);setActionEvent(null);}await load(selectedId);}catch(err){const message=messageOf(err);setError(message);await load(selectedId);if(message.includes("Quality check"))setDrawer("quality");}finally{setBusy(false);}};
  const saveReply=async(leadId:number,body:string,value:string)=>{
    setBusy(true);setError("");setNotice("");
    try{
      await conversationsApi.captureReply(leadId,body,value);
      const [next,updated]=await Promise.all([conversationsApi.list(),conversationsApi.detail(leadId)]);
      setItems(next);setSelectedId(leadId);setDetail(updated);setActive("needs_response");
      setDrawer(null);setNotice("Reply captured.");
    }catch(err){setError(messageOf(err));}
    finally{setBusy(false);}
  };
  if(!selected)return <section className="conversationWorkspace"><header className="conversationPageHeader"><div><span className="uiEyebrow">Outreach & replies</span><h1>Conversations</h1></div></header>{error?<div className="inlineActionError">{error}</div>:<div className="conversationLoading"><RefreshCw className="spin"/>Loading workspace...</div>}</section>;

  const reviewTarget=actionEvent||currentDraft;
  const openEventDrawer=(event:CommunicationEvent,kind:"review"|"quality")=>{setActionEvent(event);setDrawer(kind);};
  const saveDraft=(body:string,subject:string,reason:string)=>run(()=>reviewTarget?conversationsApi.editEvent(reviewTarget.id,reviewTarget.type==="message_copied"?{summary:body,channel:reviewTarget.channel,editReason:reason}:{body,subject,channel:reviewTarget.channel,editReason:reason}):conversationsApi.createEvent(Number(selected.id),{type:"outreach_draft",channel:normalizeChannel(selected.platform),direction:"outbound",status:"reviewed",subject,body,summary:"Reviewed outreach draft",source:"manual_review",isCurrentDraft:true,nextAction:"Send the reviewed message"}),reviewTarget?"Edited local version saved. Draft quality/review is now stale until checked again.":"Reviewed draft saved and marked ready to send.");
  const saveComposerDraft=(input:{body:string;subject:string;channel:string;type:"outreach_draft"|"response_draft";replyToEventId?:number})=>void run(()=>conversationsApi.createEvent(Number(selected.id),{type:input.type,channel:input.channel,direction:"outbound",status:"draft",subject:input.subject,body:input.body,summary:input.type==="response_draft"?"Manually prepared response draft":"Manually prepared outreach draft",source:"thread_composer",replyToEventId:input.replyToEventId,isCurrentDraft:true,nextAction:"Review the draft before use"}),"Draft saved in the conversation thread.",false);
  const replaceDraft=(body:string,subject:string)=>{if(!reviewTarget||!window.confirm("Replace this draft and keep the previous version in the timeline?"))return;void run(()=>conversationsApi.replaceEvent(reviewTarget.id,body,subject),"New draft version saved.");};
  const copyMessage=async(event:CommunicationEvent)=>{if(event.status!=="reviewed"){setActionEvent(event);setError("Quality check and human review are required before copying this message.");setDrawer("quality");return;}const body=event.body||event.summary||"";await run(async()=>{await conversationsApi.recordCopy(event.id);await navigator.clipboard.writeText(body);},"Message copied. LinkedIn and WhatsApp remain manual-send channels.",false);};
  const markSent=(event:CommunicationEvent)=>{if(event.status!=="reviewed"){setActionEvent(event);setError("Pass the quality gate and save this as a reviewed draft first.");setDrawer("quality");return;}if(window.confirm(`Confirm that this ${normalizeChannel(event.channel)} message was sent manually?`))void run(()=>conversationsApi.markSent(event.id,"manual"),"Message marked as manually sent and follow-up scheduled.",false);};
  const requestGmail=(event:CommunicationEvent)=>{if(!selected.email)return;setGmailEvent(event);setGmailConfirmed(false);setGmailError("");};
  const confirmGmail=async()=>{if(!gmailEvent||!selected.email||!gmailConfirmed)return;setBusy(true);setGmailError("");try{await conversationsApi.sendGmail(selected.email,gmailEvent.subject||`InoFamily conversation with ${selected.name}`,gmailEvent.body||"");await conversationsApi.markSent(gmailEvent.id,"gmail");setGmailEvent(null);setGmailConfirmed(false);setNotice("Email sent by Gmail after final confirmation and recorded in the thread.");await load(selectedId);}catch(err){setGmailError(messageOf(err));}finally{setBusy(false);}};
  const generateOutreach=(value:string)=>run(()=>conversationsApi.generateOutreach(Number(selected.id),value),`${channelName(value)} outreach draft generated for review.`,false);
  const generateFollowUp=(value:string)=>run(()=>conversationsApi.generateFollowUp(Number(selected.id),value),"Follow-up draft generated and added to the thread for review.",false);
  const improveDraft=(event:CommunicationEvent,instruction:string)=>run(async()=>{const result=await conversationsApi.improveMessage(Number(selected.id),event.body||event.summary||"",instruction,normalizeChannel(event.channel));if(result.relationshipReviewRequired)throw new Error("Relationship type needs review before outreach generation.");if(!result.message?.trim())throw new Error("The improvement service returned no reviewable draft.");await conversationsApi.createEvent(Number(selected.id),{type:event.type,channel:normalizeChannel(event.channel),direction:"outbound",status:"draft",subject:event.subject||"",body:result.message,summary:"Improved message draft for review",source:"explicit_ai_improvement",metadata:{basedOnEventId:event.id,revisionDirection:instruction,reason:result.reason||"",relationshipType:result.relationshipType||event.metadata?.relationshipType||"",policyVersion:normalizeChannel(event.channel)==="linkedin"?"linkedin-relationship-aware-v2":"channel-default-v1"},replyToEventId:event.replyToEventId,isCurrentDraft:true,nextAction:"Review the improved draft before use"});},"Improved draft added to the thread for review.",false);
  const askSelectedLead=(query:string):Promise<AskAnswer>=>commandApi.ask(query,"deterministic",{type:"lead",id:Number(selected.id)});
  const handoff=(kind:HandoffKind)=>{const labels={meeting_opportunity:"Meeting Opportunity",proposal_opportunity:"Proposal Opportunity",presentation_needed:"Presentation Needed"};if(window.confirm(`Create a ${labels[kind]} handoff? This records the next action only and generates no artifact.`))void run(()=>conversationsApi.handoff(Number(selected.id),kind),"Handoff recorded.",false);};
  const qualityRequest=()=>{if(!qualityEvent)throw new Error("No reviewable content is attached to this item yet. Create or save a draft before running quality checks.");const content=reviewableContent(qualityEvent);if(!content.trim())throw new Error("No reviewable content is attached to this item yet. Add or save message content before running quality checks.");return {contentType:qualityContentType(qualityEvent.type),entityType:"communication_event" as const,entityId:qualityEvent.id,relatedContentId:qualityEvent.id,content,channel:qualityEvent.channel};};
  const runQualityOp=async(mode:"checking"|"aiRunning",action:()=>Promise<ContentQualityResult>,successMsg:string)=>{setQualityMode(mode);setQualityError("");setQualityNotice("");try{const result=await action();setQualityResult(result);setQualityNotice(successMsg);await load(selectedId);}catch(err){setQualityError(messageOf(err));}finally{setQualityMode("idle");}};
  const runQuality=()=>void runQualityOp("checking",()=>contentQualityApi.check(qualityRequest()),"Deterministic quality check complete.");
  const requestAiQuality=()=>{setQualityError("");setQualityNotice("");try{qualityRequest();setQualityConfirmOpen(true);}catch(err){setQualityError(messageOf(err));}};
  const runAiQuality=()=>{setQualityConfirmOpen(false);void runQualityOp("aiRunning",()=>contentQualityApi.aiReview(qualityRequest()),"AI quality review complete. Content was not changed.");};
  const approveWarning=()=>{if(!qualityEvent)return;setQualityOverrideConfirmed(false);setQualityOverrideConfirmOpen(true);};
  const confirmWarningOverride=()=>{if(!qualityEvent||!qualityOverrideConfirmed)return;setQualityOverrideConfirmOpen(false);void run(()=>conversationsApi.updateEvent(qualityEvent.id,{status:"reviewed",qualityOverride:true,qualityOverrideAcknowledgement:"I reviewed these warnings and want to use this outreach.",isCurrentDraft:true,nextAction:"Use the reviewed message"}),"Marked reviewed with warnings. Copy/manual delivery is now available; Gmail still requires final confirmation.");};
  const requestCorrection=(event:CommunicationEvent,kind:"remove"|"undo_sent"|"restore")=>{setCorrectionEvent(event);setCorrectionKind(kind);setCorrectionReason("");};
  const closeCorrection=()=>{if(!busy){setCorrectionEvent(null);setCorrectionKind(null);setCorrectionReason("");}};
  const confirmCorrection=()=>{if(!correctionEvent||!correctionKind)return;const action=correctionKind==="remove"?conversationsApi.removeEvent(correctionEvent.id,correctionReason):correctionKind==="undo_sent"?conversationsApi.undoSent(correctionEvent.id,correctionReason):conversationsApi.restoreEvent(correctionEvent.id);const message=correctionKind==="remove"?"Event removed from the active conversation. The original remains in local correction history.":correctionKind==="undo_sent"?"Local sent mark undone. No external channel was changed.":"Event restored to the active conversation and lifecycle calculations.";setCorrectionEvent(null);setCorrectionKind(null);setCorrectionReason("");void run(()=>action,message,false);};

  const conversationDecision = conversationLabel(selected.engagementLifecycle?.nextAction || selected.nextAction) || (latestReply ? "Prepare a reviewed response" : currentDraft ? "Review the current draft" : "Create the next message");
  const conversationStage = selected.engagementLifecycle?.label || selected.conversationState.replace(/_/g," ");
  return <section className="conversationWorkspace workspaceSystemPage">
    <EntityHeader
      eyebrow="Conversation workspace"
      title={selected.name}
      subtitle={[selected.jobTitle || selected.roleTitle, selected.company || selected.accountName].filter(Boolean).join(" · ")}
      badges={[
        {label: conversationStage, tone: latestReply ? "success" : "info"},
        {label: normalizeChannel(currentDraft?.channel || selected.platform), tone: "neutral"},
        ...(selected.qualityIssues.length ? [{label: `${selected.qualityIssues.length} quality issue${selected.qualityIssues.length===1?"":"s"}`, tone:"warning" as const}] : [])
      ]}
      stage={conversationStage}
      nextAction={conversationDecision}
      actions={<><ConversationBulkActions items={filtered}/><button onClick={()=>void load(selectedId)}><RefreshCw size={15}/>Refresh</button><button onClick={()=>onOpenLead(Number(selected.id))}>Lead</button></>}
    />
    <CommandWidget
      decision={conversationDecision}
      why={latestReply ? "A captured reply requires a reviewed response." : currentDraft ? "A local draft is ready for review." : "No current reviewed draft is available."}
      nextAction={latestReply ? "Generate or write a response draft" : currentDraft ? "Run quality check and review" : "Create outreach"}
      flow={[
        {label:"Now",value:latestReply?"Respond":currentDraft?"Review":"Draft"},
        {label:"Next",value:"Confirm channel"},
        {label:"Later",value:"Meeting or follow-up"}
      ]}
      primaryAction={<button className="primary" onClick={()=>{if(latestReply){setActionEvent(latestReply);setDrawer("response");}else if(currentDraft)openEventDrawer(currentDraft,"review");else void generateOutreach(normalizeChannel(selected.platform));}}>{latestReply?"Prepare response":currentDraft?"Review draft":"Create draft"}</button>}
      secondaryActions={<><button onClick={()=>{setActionEvent(null);setDrawer("reply");}}>Capture reply</button><button onClick={()=>onNavigate("meetings")}>Meeting</button></>}
    />
    <ConversationFilters channel={channel} onChannel={setChannel}/>
    {error&&<div className="inlineActionError">{error}</div>}{notice&&<div className="inlineActionNotice">{notice}</div>}
    <div className={`conversationWorkspaceGrid ${focusChat?"chatFocus":""}`}>
      <ConversationQueueRail items={filtered} active={active} selectedId={selectedId} onQueue={chooseQueue} onSelect={select} onOpenCalendar={()=>setDrawer("calendar")}/>
      <ConversationReviewPanel item={selected} events={events} removedEvents={removedEvents} draft={currentDraft} busy={busy} focusMode={focusChat} onToggleFocus={()=>setFocusChat(value=>!value)} onEdit={event=>openEventDrawer(event,"review")} onImprove={improveDraft} onQuality={event=>openEventDrawer(event,"quality")} onCopy={event=>void copyMessage(event)} onSent={markSent} onRemove={event=>requestCorrection(event,"remove")} onRestore={event=>requestCorrection(event,"restore")} onUndoSent={event=>requestCorrection(event,"undo_sent")} onReply={()=>{setActionEvent(null);setDrawer("reply");}} onResponse={event=>{setActionEvent(event);setDrawer("response");}} onFollowUp={()=>{setActionEvent(null);setDrawer("followup");}} onGenerateFollowUp={generateFollowUp} onGmail={requestGmail} onSaveDraft={saveComposerDraft} onGenerateOutreach={generateOutreach} onAsk={askSelectedLead} onOpenMeetings={()=>onNavigate("meetings")} onOpenProposals={()=>onOpenProposals(proposalTarget(selected,events))}/>
      <ConversationContextRail item={selected} events={events} relatedLeads={relatedLeads} busy={busy} onHandoff={handoff} onOpenLead={()=>onOpenLead(Number(selected.id))} onOpenCompany={()=>selected.primaryCompanyId&&onOpenCompany(selected.primaryCompanyId)} onSelectRelated={item=>void select(item)} onCreateOutreach={()=>void generateOutreach(normalizeChannel(selected.platform))} onReviewDraft={()=>currentDraft&&openEventDrawer(currentDraft,"review")} onCaptureReply={()=>{setActionEvent(null);setDrawer("reply");}} onGenerateResponse={()=>{if(latestReply){setActionEvent(latestReply);setDrawer("response");}}} onGenerateFollowUp={()=>{setActionEvent(null);setDrawer("followup");}} onOpenMeetings={()=>onNavigate("meetings")} onOpenProposals={()=>onOpenProposals(proposalTarget(selected,events))}/>
    </div>
    <TrustCenter
      activity={events.slice(-3).reverse().map(event=>({label:event.summary||event.subject||event.type.replace(/_/g," "),detail:event.sentAt||event.createdAt,tone:event.requiresResponse?"warning":event.direction==="inbound"?"info":"success"}))}
      evidenceCount={events.filter(event=>event.source&&event.source!=="manual").length}
      sources={[...new Set(events.map(event=>event.source).filter((value):value is string=>Boolean(value)))].slice(0,4)}
      confidence={activeQuality ? `${activeQuality.score}/100` : "Needs quality check"}
      auditStatus={selected.qualityIssues.length ? `${selected.qualityIssues.length} issue${selected.qualityIssues.length===1?"":"s"}` : "No active warning"}
      relationships={<span>{relatedLeads.length} related lead{relatedLeads.length===1?"":"s"}</span>}
      onOpenAudit={()=>{if(qualityEvent)openEventDrawer(qualityEvent,"quality");}}
    />
    <SideDrawer open={drawer==="review"} onClose={()=>{setDrawer(null);setActionEvent(null);}} title={reviewTarget?"Edit local conversation record":"Create message"} summary={reviewTarget&&(reviewTarget.status==="sent"||reviewTarget.sentAt)?"Local correction only · external delivery is unchanged":"Previous content stays in correction history"}><MessageReviewDrawer event={reviewTarget} fallback={selected.msg||""} busy={busy} onSave={saveDraft} onReplace={replaceDraft} onGenerate={()=>void run(()=>conversationsApi.generateOutreach(Number(selected.id),normalizeChannel(selected.platform)),"Outreach draft generated for review.")}/></SideDrawer>
    <SideDrawer open={drawer==="reply"} onClose={()=>setDrawer(null)} title="Capture lead reply" summary="This updates the lead state and communication timeline"><ReplyCaptureDrawer busy={busy} onSave={(body,value)=>void saveReply(Number(selected.id),body,value)}/></SideDrawer>
    <SideDrawer open={drawer==="response"} onClose={()=>{setDrawer(null);setActionEvent(null);}} title="Suggested response" summary="Explicit AI draft based on the selected captured reply and company context">{(actionEvent?.type==="lead_reply"?actionEvent:latestReply)?<SuggestedResponsePanel busy={busy} defaultChannel={(actionEvent?.type==="lead_reply"?actionEvent:latestReply)!.channel} onGenerate={(value,instruction)=>{const reply=(actionEvent?.type==="lead_reply"?actionEvent:latestReply)!;void run(()=>conversationsApi.generateResponse(reply.id,value,instruction),"Response draft generated for review.");}}/>:<p className="compactEmpty">Capture a lead reply first.</p>}</SideDrawer>
    <SideDrawer open={drawer==="followup"} onClose={()=>setDrawer(null)} title="Follow-up draft" summary="Choose a real available channel; nothing is sent automatically"><FollowUpGeneratorPanel busy={busy} originalChannel={normalizeChannel(selected.platform)} available={{linkedin:Boolean(selected.linkedinUrl),email:Boolean(selected.email),whatsapp:Boolean(selected.phone)}} onGenerate={value=>void run(()=>conversationsApi.generateFollowUp(Number(selected.id),value),"Follow-up draft generated for review.")}/></SideDrawer>
    <SideDrawer open={drawer==="calendar"} onClose={()=>setDrawer(null)} title="Follow-up calendar" summary="Monthly planning from the latest outbound + 3 days · local browser time"><FollowUpCalendar items={items} onOpen={item=>{setDrawer(null);void select(item);}}/></SideDrawer>
    <ContentQualityDrawer open={drawer==="quality"} onClose={()=>{setDrawer(null);setActionEvent(null);setQualityError("");setQualityNotice("");}} quality={activeQuality} busy={busy} checking={qualityMode==="checking"} aiRunning={qualityMode==="aiRunning"} missingContext={missingQualityContext} localError={qualityError} localNotice={qualityNotice} onEdit={()=>setDrawer("review")} onCheck={runQuality} onAiReview={requestAiQuality} onApproveWarning={approveWarning}/>
    <GlassModal open={qualityConfirmOpen} onClose={()=>setQualityConfirmOpen(false)} title="Run AI Review" summary="This is review-only and requires explicit confirmation."><div className="qualityConfirmModal"><p>The AI model will analyze the selected message for quality feedback. It will not rewrite, approve, export, or send anything.</p><div className="drawerButtonRow"><button onClick={()=>setQualityConfirmOpen(false)}>Cancel</button><button className="primary" onClick={runAiQuality}>Confirm AI Review</button></div></div></GlassModal>
    <GlassModal open={qualityOverrideConfirmOpen} onClose={()=>{setQualityOverrideConfirmOpen(false);setQualityOverrideConfirmed(false);}} title="Approve outreach with warnings" summary="Explicit human override · no message is sent"><div className="qualityConfirmModal"><p>The listed issues are quality or policy warnings, not technical safety blocks. Approving keeps the warnings in the audit metadata and marks this draft reviewed.</p><label className="gmailFinalCheck"><input type="checkbox" checked={qualityOverrideConfirmed} onChange={event=>setQualityOverrideConfirmed(event.target.checked)}/><span>I reviewed these warnings and want to use this outreach.</span></label><div className="drawerButtonRow"><button onClick={()=>setQualityOverrideConfirmOpen(false)}>Cancel</button><button className="primary" onClick={confirmWarningOverride} disabled={!qualityOverrideConfirmed}>Mark reviewed with warnings</button></div></div></GlassModal>
    <GlassModal open={Boolean(correctionEvent&&correctionKind)} onClose={closeCorrection} title={correctionKind==="undo_sent"?"Undo local sent mark":correctionKind==="restore"?"Restore event":"Remove from active conversation"} summary="Non-destructive local correction · original record is preserved"><div className="eventCorrectionModal"><p>{correctionKind==="undo_sent"?"This does not affect LinkedIn, WhatsApp, or Gmail. It only corrects the local CRM record.":correctionKind==="restore"?"This returns the event to the active thread and includes it in lifecycle and follow-up calculations again.":"This will hide the event from the active thread and lifecycle calculations. The original record will remain in local history."}</p>{correctionEvent&&(correctionEvent.status==="sent"||correctionEvent.sentAt)&&<div className="localCorrectionWarning"><b>External delivery is unchanged</b><span>Removing or correcting this record cannot change content already sent outside InoLead.</span></div>}{correctionKind!=="restore"&&<label>Reason <input value={correctionReason} onChange={event=>setCorrectionReason(event.target.value)} placeholder="Optional correction note"/></label>}<div className="drawerButtonRow"><button onClick={closeCorrection} disabled={busy}>Cancel</button><button className="primary" onClick={confirmCorrection} disabled={busy}>{correctionKind==="undo_sent"?"Confirm local correction":correctionKind==="restore"?"Confirm restore":"Confirm remove"}</button></div></div></GlassModal>
    <GlassModal open={Boolean(gmailEvent)} onClose={()=>{if(!busy){setGmailEvent(null);setGmailConfirmed(false);setGmailError("");}}} title="Confirm Gmail send" summary="Final review required · this action sends a real email" className="gmailConfirmDialog"><div className="gmailConfirmBody"><dl><div><dt>To</dt><dd>{selected.email||"Recipient unavailable"}</dd></div><div><dt>Subject</dt><dd>{gmailEvent?.subject||`InoFamily conversation with ${selected.name}`}</dd></div><div><dt>Sender</dt><dd>Connected Gmail account configured in Settings</dd></div><div><dt>Quality</dt><dd>{gmailEvent?.quality?.status||"Not checked"} · {gmailEvent?.status==="reviewed"?"ready for final confirmation":"review required"}</dd></div></dl><section><b>Body preview</b><p>{gmailEvent?.body||"Message body unavailable."}</p></section>{gmailEvent?.status!=="reviewed"&&<div className="gmailReviewRequired"><b>Email is not ready to send</b><span>Run the quality gate and save this draft as reviewed before final confirmation.</span><button onClick={()=>{setActionEvent(gmailEvent);setGmailEvent(null);setDrawer("quality");}}>Review & quality check</button></div>}{gmailError&&<div className="inlineActionError">Email was not sent. {gmailError}</div>}<label className="gmailFinalCheck"><input type="checkbox" checked={gmailConfirmed} disabled={gmailEvent?.status!=="reviewed"} onChange={event=>setGmailConfirmed(event.target.checked)}/><span>I reviewed the recipient, subject, and body and confirm this email should be sent now.</span></label><div className="drawerButtonRow"><button onClick={()=>setGmailEvent(null)} disabled={busy}>Cancel</button><button className="primary" onClick={()=>void confirmGmail()} disabled={busy||!gmailConfirmed||gmailEvent?.status!=="reviewed"}>{busy?"Sending…":"Confirm & send email"}</button></div></div></GlassModal>
  </section>;
}

function normalizeChannel(value?:string){const channel=String(value||"linkedin").toLowerCase();return channel.includes("mail")?"email":channel.includes("whats")?"whatsapp":"linkedin";}
function channelName(value?:string){const channel=normalizeChannel(value);return channel==="email"?"Email":channel==="whatsapp"?"WhatsApp":"LinkedIn";}
function sameCompany(a:ConversationItem,b:ConversationItem){if(a.primaryCompanyId&&b.primaryCompanyId)return a.primaryCompanyId===b.primaryCompanyId;const left=String(a.accountName||a.company||"").trim().toLowerCase();const right=String(b.accountName||b.company||"").trim().toLowerCase();return Boolean(left&&right&&left===right);}
function qualityContentType(type:string){return type==="response_draft"?"suggested_reply" as const:type==="follow_up_draft"?"follow_up_message" as const:"outreach_message" as const;}
function reviewableContent(event:CommunicationEvent){return [event.subject,event.body||event.summary].filter(Boolean).join("\n\n");}
function conversationLabel(value?:string){if(!value)return "";return value.replace(/_/g," ").replace(/\b\w/g,letter=>letter.toUpperCase());}
function proposalTarget(item:ConversationItem,events:CommunicationEvent[]):ProposalStudioTarget{const handoff=[...events].reverse().find(event=>/proposal|presentation|scope|deck/.test(event.type));return{leadId:Number(item.id),companyId:item.primaryCompanyId||null,sourceEventId:handoff?.id||null};}
