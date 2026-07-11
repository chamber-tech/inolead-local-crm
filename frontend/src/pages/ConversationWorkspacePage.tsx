import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { conversationsApi } from "../api/conversations.api";
import { contentQualityApi } from "../api/contentQuality.api";
import { GlassModal, SideDrawer } from "../components/ui";
import { ContentQualityDrawer } from "../components/quality";
import {
  ConversationBulkActions, ConversationContextRail, ConversationFilters, ConversationQueueRail,
  ConversationReviewPanel, FollowUpGeneratorPanel, MessageReviewDrawer, ReplyCaptureDrawer,
  SuggestedResponsePanel, queueDefinitions
} from "../components/messages";
import type { CommunicationEvent, ConversationDetail, ConversationItem, ConversationState, HandoffKind } from "../types/conversation";
import type { ContentQualityResult } from "../types/contentQuality";

type Drawer = "review" | "reply" | "response" | "followup" | "quality" | null;

export function ConversationWorkspacePage({ onOpenLead, onOpenCompany, initialLeadId, initialIntent }: { onOpenLead:(id:number)=>void;onOpenCompany:(id:number)=>void;initialLeadId?:number;initialIntent?:"reply"|"followUp"|"viewConversation" }) {
  const [items,setItems]=useState<ConversationItem[]>([]);const [detail,setDetail]=useState<ConversationDetail|null>(null);
  const [active,setActive]=useState<ConversationState>("needs_message");const [selectedId,setSelectedId]=useState<number>();
  const [channel,setChannel]=useState("all");const [drawer,setDrawer]=useState<Drawer>(null);
  const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [notice,setNotice]=useState("");
  const [qualityMode,setQualityMode]=useState<"idle"|"checking"|"aiRunning">("idle");const [qualityError,setQualityError]=useState("");const [qualityNotice,setQualityNotice]=useState("");const [qualityResult,setQualityResult]=useState<ContentQualityResult|null>(null);const [qualityConfirmOpen,setQualityConfirmOpen]=useState(false);

  const load=useCallback(async(preferredId?:number)=>{setError("");try{const next=await conversationsApi.list();setItems(next);const nextActive=next.some(item=>item.conversationState===active)?active:(queueDefinitions.find(queue=>next.some(item=>item.conversationState===queue.key))?.key||"needs_message");setActive(nextActive);const id=preferredId||selectedId||next.find(item=>item.conversationState===nextActive)?.id;if(id){setSelectedId(Number(id));setDetail(await conversationsApi.detail(Number(id)));}else setDetail(null);}catch(err){setError(messageOf(err));}},[active,selectedId]);
  useEffect(()=>{void load(initialLeadId);},[initialLeadId]);
  useEffect(()=>{if(!initialLeadId||selectedId!==initialLeadId)return;if(initialIntent==="reply")setDrawer("reply");if(initialIntent==="followUp")setDrawer("followup");},[initialLeadId,initialIntent,selectedId]);

  const filtered=useMemo(()=>items.filter(item=>channel==="all"||String(item.currentDraft?.channel||item.platform||"").toLowerCase()===channel),[items,channel]);
  const selected=items.find(item=>item.id===selectedId)||detail?.summary;
  const events=detail?.events||[];const currentDraft=(events.find(event=>event.isCurrentDraft)||detail?.summary.currentDraft||selected?.currentDraft||null) as CommunicationEvent|null;
  const latestReply=events.find(event=>event.type==="lead_reply");
  const activeQuality=qualityResult||currentDraft?.quality||null;
  const missingQualityContext=currentDraft&&!reviewableContent(currentDraft).trim()?"No reviewable content is attached to this item yet. Add or save message content before running quality checks.":!currentDraft?"No reviewable content is attached to this item yet. Create or save a draft before running quality checks.":"";

  const chooseQueue=(value:ConversationState)=>{setActive(value);const first=filtered.find(item=>item.conversationState===value);if(first)void select(first);};
  const select=async(item:ConversationItem)=>{setSelectedId(Number(item.id));setError("");try{setDetail(await conversationsApi.detail(Number(item.id)));}catch(err){setError(messageOf(err));}};
  useEffect(()=>{setQualityResult(null);setQualityError("");setQualityNotice("");setQualityConfirmOpen(false);setQualityMode("idle");},[currentDraft?.id,currentDraft?.body]);
  const run=async(action:()=>Promise<unknown>,success:string,close=true)=>{setBusy(true);setError("");setNotice("");try{await action();setNotice(success);if(close)setDrawer(null);await load(selectedId);}catch(err){const message=messageOf(err);setError(message);await load(selectedId);if(message.includes("Quality check"))setDrawer("quality");}finally{setBusy(false);}};
  const saveReply=async(leadId:number,body:string,value:string)=>{
    setBusy(true);setError("");setNotice("");
    try{
      await conversationsApi.captureReply(leadId,body,value);
      const [next,updated]=await Promise.all([conversationsApi.list(),conversationsApi.detail(leadId)]);
      setItems(next);setSelectedId(leadId);setDetail(updated);setActive(updated.summary.conversationState);
      setDrawer(null);setNotice("Reply captured.");
    }catch(err){setError(messageOf(err));}
    finally{setBusy(false);}
  };
  if(!selected)return <section className="conversationWorkspace"><header className="conversationPageHeader"><div><span className="uiEyebrow">Outreach & replies</span><h1>Conversations</h1></div></header>{error?<div className="inlineActionError">{error}</div>:<div className="conversationLoading"><RefreshCw className="spin"/>Loading workspace...</div>}</section>;

  const saveDraft=(body:string,subject:string)=>run(()=>currentDraft?conversationsApi.updateEvent(currentDraft.id,{body,subject,status:"reviewed",isCurrentDraft:true,nextAction:"Send the reviewed message"}):conversationsApi.createEvent(Number(selected.id),{type:"outreach_draft",channel:normalizeChannel(selected.platform),direction:"outbound",status:"reviewed",subject,body,summary:"Reviewed outreach draft",source:"manual_review",isCurrentDraft:true,nextAction:"Send the reviewed message"}),"Reviewed draft saved and marked ready to send.");
  const replaceDraft=(body:string,subject:string)=>{if(!currentDraft||!window.confirm("Replace this draft and keep the previous version in the timeline?"))return;void run(()=>conversationsApi.replaceEvent(currentDraft.id,body,subject),"New draft version saved.");};
  const copyMessage=async()=>{const body=currentDraft?.body||selected.msg||"";await navigator.clipboard.writeText(body);if(currentDraft)await run(()=>conversationsApi.recordCopy(currentDraft.id),"Message copied. Mark it sent after manual delivery.",false);else setNotice("Message copied.");};
  const markSent=()=>{if(!currentDraft||currentDraft.status!=="reviewed"){setError("Pass the quality gate and save this as a reviewed draft first.");setDrawer("quality");return;}if(window.confirm("Confirm that this message has been sent?"))void run(()=>conversationsApi.markSent(currentDraft.id),"Message marked sent and follow-up scheduled.");};
  const sendGmail=()=>{if(!selected.email||!currentDraft)return;if(currentDraft.status!=="reviewed"){setError("Pass the quality gate and save this as a reviewed draft before Gmail send.");setDrawer("quality");return;}if(window.confirm(`Send this reviewed email to ${selected.email} using connected Gmail?`))void run(async()=>{await conversationsApi.sendGmail(selected.email!,currentDraft.subject||`InoFamily conversation with ${selected.name}`,currentDraft.body||"");await conversationsApi.markSent(currentDraft.id);},"Email sent and timeline updated.");};
  const handoff=(kind:HandoffKind)=>{const labels={meeting_opportunity:"Meeting Opportunity",proposal_opportunity:"Proposal Opportunity",presentation_needed:"Presentation Needed"};if(window.confirm(`Create a ${labels[kind]} handoff? This records the next action only and generates no artifact.`))void run(()=>conversationsApi.handoff(Number(selected.id),kind),"Handoff recorded.",false);};
  const qualityRequest=()=>{if(!currentDraft)throw new Error("No reviewable content is attached to this item yet. Create or save a draft before running quality checks.");const content=reviewableContent(currentDraft);if(!content.trim())throw new Error("No reviewable content is attached to this item yet. Add or save message content before running quality checks.");return {contentType:qualityContentType(currentDraft.type),entityType:"communication_event" as const,entityId:currentDraft.id,relatedContentId:currentDraft.id,content,channel:currentDraft.channel};};
  const runQualityOp=async(mode:"checking"|"aiRunning",action:()=>Promise<ContentQualityResult>,successMsg:string)=>{setQualityMode(mode);setQualityError("");setQualityNotice("");try{const result=await action();setQualityResult(result);setQualityNotice(successMsg);await load(selectedId);}catch(err){setQualityError(messageOf(err));}finally{setQualityMode("idle");}};
  const runQuality=()=>void runQualityOp("checking",()=>contentQualityApi.check(qualityRequest()),"Deterministic quality check complete.");
  const requestAiQuality=()=>{setQualityError("");setQualityNotice("");try{qualityRequest();setQualityConfirmOpen(true);}catch(err){setQualityError(messageOf(err));}};
  const runAiQuality=()=>{setQualityConfirmOpen(false);void runQualityOp("aiRunning",()=>contentQualityApi.aiReview(qualityRequest()),"AI quality review complete. Content was not changed.");};
  const approveWarning=()=>{if(!currentDraft)return;void run(()=>conversationsApi.updateEvent(currentDraft.id,{status:"reviewed",qualityOverride:true,isCurrentDraft:true,nextAction:"Send the reviewed message"}),"Warning approved and draft marked ready to send.");};

  return <section className="conversationWorkspace">
    <header className="conversationPageHeader"><div><span className="uiEyebrow">Outreach & replies</span><h1>Conversation Workspace</h1><p>Review messages, capture replies, and move qualified conversations forward.</p></div><div><ConversationBulkActions items={filtered}/><button onClick={()=>void load(selectedId)}><RefreshCw size={15}/>Refresh</button></div></header>
    <ConversationFilters channel={channel} onChannel={setChannel}/>
    {error&&<div className="inlineActionError">{error}</div>}{notice&&<div className="inlineActionNotice">{notice}</div>}
    <div className="conversationWorkspaceGrid">
      <ConversationQueueRail items={filtered} active={active} selectedId={selectedId} onQueue={chooseQueue} onSelect={select}/>
      <ConversationReviewPanel item={selected} draft={currentDraft} busy={busy} onReview={()=>setDrawer("review")} onQuality={()=>setDrawer("quality")} onCopy={()=>void copyMessage()} onSent={markSent} onReply={()=>setDrawer("reply")} onResponse={()=>setDrawer("response")} onFollowUp={()=>setDrawer("followup")} onGmail={sendGmail}/>
      <ConversationContextRail item={selected} events={events} busy={busy} onHandoff={handoff} onOpenLead={()=>onOpenLead(Number(selected.id))} onOpenCompany={()=>selected.primaryCompanyId&&onOpenCompany(selected.primaryCompanyId)}/>
    </div>
    <SideDrawer open={drawer==="review"} onClose={()=>setDrawer(null)} title={currentDraft?"Review message":"Create message"} summary="No AI generation or sending happens automatically"><MessageReviewDrawer event={currentDraft} fallback={selected.msg||""} busy={busy} onSave={saveDraft} onReplace={replaceDraft} onGenerate={()=>void run(()=>conversationsApi.generateOutreach(Number(selected.id),normalizeChannel(selected.platform)),"Outreach draft generated for review.")}/></SideDrawer>
    <SideDrawer open={drawer==="reply"} onClose={()=>setDrawer(null)} title="Capture lead reply" summary="This updates the lead state and communication timeline"><ReplyCaptureDrawer busy={busy} onSave={(body,value)=>void saveReply(Number(selected.id),body,value)}/></SideDrawer>
    <SideDrawer open={drawer==="response"} onClose={()=>setDrawer(null)} title="Suggested response" summary="Explicit AI draft based on the captured reply and company context">{latestReply?<SuggestedResponsePanel busy={busy} defaultChannel={latestReply.channel} onGenerate={(value,instruction)=>void run(()=>conversationsApi.generateResponse(latestReply.id,value,instruction),"Response draft generated for review.")}/>:<p className="compactEmpty">Capture a lead reply first.</p>}</SideDrawer>
    <SideDrawer open={drawer==="followup"} onClose={()=>setDrawer(null)} title="Follow-up draft" summary="Choose a real available channel; nothing is sent automatically"><FollowUpGeneratorPanel busy={busy} originalChannel={normalizeChannel(selected.platform)} available={{linkedin:Boolean(selected.linkedinUrl),email:Boolean(selected.email),whatsapp:Boolean(selected.phone)}} onGenerate={value=>void run(()=>conversationsApi.generateFollowUp(Number(selected.id),value),"Follow-up draft generated for review.")}/></SideDrawer>
    <ContentQualityDrawer open={drawer==="quality"} onClose={()=>{setDrawer(null);setQualityError("");setQualityNotice("");}} quality={activeQuality} busy={busy} checking={qualityMode==="checking"} aiRunning={qualityMode==="aiRunning"} missingContext={missingQualityContext} localError={qualityError} localNotice={qualityNotice} onCheck={runQuality} onAiReview={requestAiQuality} onApproveWarning={approveWarning}/>
    <GlassModal open={qualityConfirmOpen} onClose={()=>setQualityConfirmOpen(false)} title="Run AI Review" summary="This is review-only and requires explicit confirmation."><div className="qualityConfirmModal"><p>The AI model will analyze the selected message for quality feedback. It will not rewrite, approve, export, or send anything.</p><div className="drawerButtonRow"><button onClick={()=>setQualityConfirmOpen(false)}>Cancel</button><button className="primary" onClick={runAiQuality}>Confirm AI Review</button></div></div></GlassModal>
  </section>;
}

function normalizeChannel(value?:string){const channel=String(value||"linkedin").toLowerCase();return channel.includes("mail")?"email":channel.includes("whats")?"whatsapp":"linkedin";}
function qualityContentType(type:string){return type==="response_draft"?"suggested_reply" as const:type==="follow_up_draft"?"follow_up_message" as const:"outreach_message" as const;}
function reviewableContent(event:CommunicationEvent){return [event.subject,event.body||event.summary].filter(Boolean).join("\n\n");}
function messageOf(error:unknown){return error instanceof Error?error.message:String(error);}
