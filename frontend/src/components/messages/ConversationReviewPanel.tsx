import { useEffect, useMemo, useState } from "react";
import { Bot, CalendarClock, CheckCircle2, Clipboard, Clock3, Eye, FileText, Mail, Maximize2, MessageSquareReply, Minimize2, Paperclip, PencilLine, Presentation, RefreshCw, RotateCcw, Send, ShieldCheck, Sparkles, Trash2, Undo2, UserRound } from "lucide-react";
import { PriorityChip, StatusChip } from "../ui";
import type { CommunicationEvent, ConversationItem } from "../../types/conversation";
import type { AskAnswer } from "../../types/command";
import { ContentQualityBadge } from "../quality";
import { eventOccurredAt, formatLocalDate, formatLocalDateTime, localDateKey, timestampValue } from "../../utils/dateTime";

type ThreadProps = {
  item:ConversationItem;events:CommunicationEvent[];removedEvents:CommunicationEvent[];draft?:CommunicationEvent|null;busy:boolean;focusMode:boolean;
  onToggleFocus:()=>void;onEdit:(event:CommunicationEvent)=>void;onImprove:(event:CommunicationEvent,instruction:string)=>Promise<void>;
  onQuality:(event:CommunicationEvent)=>void;onCopy:(event:CommunicationEvent)=>void;onSent:(event:CommunicationEvent)=>void;
  onReply:()=>void;onResponse:(event:CommunicationEvent)=>void;onFollowUp:()=>void;onGenerateFollowUp:(channel:string)=>Promise<void>;onGmail:(event:CommunicationEvent)=>void;
  onSaveDraft:(input:{body:string;subject:string;channel:string;type:"outreach_draft"|"response_draft";replyToEventId?:number})=>void;
  onGenerateOutreach:(channel:string)=>Promise<void>;onAsk:(query:string)=>Promise<AskAnswer>;onOpenMeetings:()=>void;onOpenProposals:()=>void;
  onRemove:(event:CommunicationEvent)=>void;onRestore:(event:CommunicationEvent)=>void;onUndoSent:(event:CommunicationEvent)=>void;
};

type CommandCard = { kind:"loading"|"insight"|"draft"|"action"|"error"; title:string; body:string; answer?:AskAnswer; action?:"meetings"|"proposals" };
type CommandTurn = { id:number; query:string; card:CommandCard };
type CommandIntent = "info_question"|"latest_status"|"message_recommendation"|"rewrite_improve"|"follow_up_generation"|"meeting_or_proposal_action"|"outreach_generation";

const draftTypes=new Set(["outreach_draft","response_draft","follow_up_draft","post_meeting_follow_up_drafted"]);
const sentTypes=new Set(["outreach_sent","follow_up_sent","post_meeting_follow_up_sent"]);
const messageTypes=new Set([...draftTypes,...sentTypes,"lead_reply"]);

export function ConversationReviewPanel(props:ThreadProps) {
  const {item,events,removedEvents,draft,busy}=props;
  const ordered=useMemo(()=>[...events].sort(compareEvents),[events]);
  const removedOrdered=useMemo(()=>[...removedEvents].sort(compareEvents),[removedEvents]);
  const latestReply=[...ordered].reverse().find(event=>event.type==="lead_reply");
  const [commandTurns,setCommandTurns]=useState<CommandTurn[]>([]);const [commandBusy,setCommandBusy]=useState(false);
  const [showRemoved,setShowRemoved]=useState(false);
  useEffect(()=>{setCommandTurns([]);setCommandBusy(false);},[item.id]);
  const runCommand=async(query:string,channel:string)=>{
    const value=query.trim();if(!value||commandBusy)return;
    const intent=classifyCommandIntent(value);const turnId=Date.now();setCommandBusy(true);
    const update=(card:CommandCard)=>setCommandTurns(turns=>turns.map(turn=>turn.id===turnId?{...turn,card}:turn));
    setCommandTurns(turns=>[...turns,{id:turnId,query:value,card:{kind:"loading",title:"InoLead is working…",body:"Reviewing the selected lead, account, conversation, and requested action."}}]);
    try{
      if(intent==="meeting_or_proposal_action"){
        const proposal=/proposal|one.?page|deck|presentation|handoff|پروپوزال|ارائه|پرزنت/.test(value.toLowerCase());
        update(proposal?{kind:"action",title:"Proposal handoff ready",body:"Open the artifact studio to continue this reviewed handoff. No Drive, Docs, or Slides file was created.",action:"proposals"}:{kind:"action",title:"Meeting action ready",body:"Open the meeting workspace to prepare or review this action. No Calendar or Meet object was created.",action:"meetings"});return;
      }
      if(intent==="rewrite_improve"){
        if(!draft)throw new Error("Create or select a current draft before requesting a rewrite.");
        await props.onImprove(draft,value);update({kind:"draft",title:"InoLead suggestion",body:"A new AI-generated draft was added above as a reviewable message bubble. The earlier version and sent content were preserved."});return;
      }
      if(intent==="follow_up_generation"){await props.onGenerateFollowUp(channel);update({kind:"draft",title:"InoLead suggestion",body:"A reviewable AI-generated follow-up draft was added to this thread. Nothing was sent."});return;}
      if(intent==="message_recommendation"){
        const policyCurrent=channel!=="linkedin"||draft?.metadata?.policyVersion==="linkedin-relationship-aware-v2";
        if(draft&&policyCurrent){update({kind:"draft",title:"InoLead suggestion",body:`${draft.status==="reviewed"?"Recommended reviewed draft":"Recommended current draft · review before use"}:\n\n${safeText(draft.body||draft.summary)}\n\nNothing was sent.`});return;}
        await props.onGenerateOutreach(channel);update({kind:"draft",title:"InoLead suggestion",body:"A new reviewable AI-generated outreach draft was added to this thread. Nothing was sent."});return;
      }
      if(intent==="outreach_generation"){await props.onGenerateOutreach(channel);update({kind:"draft",title:"InoLead suggestion",body:"A new AI-generated draft bubble was added for review. Nothing was sent."});return;}
      const answer=await props.onAsk(value);update({kind:"insight",title:"InoLead answer",body:answer.answer,answer});
    }catch(error){update({kind:"error",title:"InoLead could not complete this action",body:cleanCommandError(error)});}finally{setCommandBusy(false);}
  };
  const primary=latestReply?{label:"Create response",action:()=>props.onResponse(latestReply)}:draft?{label:"Review draft",action:()=>props.onEdit(draft)}:item.lifecycleState==="proposal_handoff"?{label:"Open proposals",action:props.onOpenProposals}:item.lifecycleState==="meeting_opportunity"?{label:"Open meetings",action:props.onOpenMeetings}:item.lifecycleState==="follow_up_due"?{label:"Generate follow-up",action:props.onFollowUp}:null;
  return <main className="conversationReviewPanel conversationThreadPanel">
    <header className="conversationThreadHeader"><div><span className="uiEyebrow">Lead chat command center</span><h1>{item.name}</h1><p>{item.jobTitle||"Role not set"} · {item.accountName||item.company||"Company not set"}</p></div><div className="reviewHeaderChips"><PriorityChip level={item.priorityLevel}/><StatusChip status={(item.lifecycleState||item.conversationState).replace(/_/g," ")}/><button className="focusChatButton" onClick={props.onToggleFocus} title={props.focusMode?"Restore context rail":"Make the chat nearly full width"}>{props.focusMode?<Minimize2 size={14}/>:<Maximize2 size={14}/>}<span>{props.focusMode?"Exit focus":"Focus chat"}</span></button></div></header>
    <section className="threadNextAction"><span><small>Next best action</small><strong>{item.nextAction}</strong></span><div><button onClick={props.onReply} disabled={busy}><MessageSquareReply size={14}/>Capture reply</button>{primary&&<button className="primary" onClick={primary.action} disabled={busy}><Sparkles size={14}/>{primary.label}</button>}</div></section>
    <section className="conversationThread" aria-label={`Conversation with ${item.name}`}>
      {removedEvents.length>0&&<div className="correctionHistoryToggle"><button onClick={()=>setShowRemoved(value=>!value)}><Eye size={13}/>{showRemoved?"Hide":"Show"} removed/corrected events ({removedEvents.length})</button><span>Removed items do not affect lifecycle or follow-up dates.</span></div>}
      {ordered.length?<ThreadEvents events={ordered} item={item} props={props}/>:<ThreadEmpty item={item} busy={busy||commandBusy} onOutreach={props.onGenerateOutreach} onReply={props.onReply} onAsk={()=>void runCommand("What is the latest status of this lead?",normalizeChannel(item.platform))}/>}
      {showRemoved&&removedOrdered.length>0&&<section className="correctionHistory"><header><b>Local correction history</b><span>Original records preserved · restore is explicit</span></header><ThreadEvents events={removedOrdered} item={item} props={props}/></section>}
      {item.conversationState==="follow_up_needed"&&!ordered.some(event=>event.type==="follow_up_draft"&&event.isCurrentDraft)&&<DueEventCard onFollowUp={props.onFollowUp}/>}
      {commandTurns.map(turn=><CommandTurnBubble key={turn.id} turn={turn} onMeetings={props.onOpenMeetings} onProposals={props.onOpenProposals}/>)}
    </section>
    <ThreadComposer item={item} latestReply={latestReply} draft={draft} busy={busy||commandBusy} onSave={props.onSaveDraft} onGenerateResponse={latestReply?()=>props.onResponse(latestReply):undefined} onFollowUp={props.onFollowUp} onQuality={draft?()=>props.onQuality(draft):undefined} onCommand={(query,channel)=>void runCommand(query,channel)}/>
  </main>;
}

function ThreadEvents({events,item,props}:{events:CommunicationEvent[];item:ConversationItem;props:ThreadProps}){
  let previousDate="";
  return <>{events.map(event=>{const date=dateKey(event);const separator=date!==previousDate;previousDate=date;return <div className="threadEventGroup" key={event.id}>{separator&&<div className="threadDateSeparator"><span>{formatDate(eventTime(event))}</span></div>}{messageTypes.has(event.type)?<MessageBubble event={event} item={item} props={props}/>:<SystemEventCard event={event} props={props}/>}</div>;})}</>;
}

function MessageBubble({event,item,props}:{event:CommunicationEvent;item:ConversationItem;props:ThreadProps}){
  const inbound=event.direction==="inbound"||event.type==="lead_reply";const sent=event.status==="sent"||sentTypes.has(event.type);const replaced=event.status==="replaced";const removed=Boolean(event.isRemovedFromActiveThread);const kind=inbound?"reply":sent?"sent":event.type==="response_draft"?"response":event.type.includes("follow_up")?"followup":"draft";
  const aiGenerated=!inbound&&!sent&&String(event.source||"").includes("ai_");
  const isActionable=!inbound&&!sent&&!replaced&&draftTypes.has(event.type);const channel=channelLabel(event.channel);const delivery=aiGenerated?"AI-generated draft · review before use":deliveryLabel(event,sent);
  return <article className={`threadBubbleRow ${inbound?"leadSide":"operatorSide"}`} data-event-type={event.type}>
    {inbound&&<span className="threadAvatar">{initials(item.name)}</span>}
    <div className={`threadBubble threadBubble-${kind} ${aiGenerated?"threadBubble-aiDraft":""} ${replaced?"threadBubble-replaced":""} ${removed?"threadBubble-removed":""}`}>
      <header><span><b>{aiGenerated?"AI-generated draft":bubbleTitle(event,item.name)}</b><small>{delivery}</small></span>{event.quality&&<ContentQualityBadge quality={event.quality} compact/>}</header>
      {event.subject&&<strong className="threadSubject">Subject: {safeText(event.subject)}</strong>}<p>{safeText(event.body||event.summary||"Message content is unavailable.")}</p>
      <footer><span>{channel} · {formatTime(eventTime(event))}</span>{event.isCurrentDraft&&<em>Current draft</em>}{event.editedAt&&<em>Edited</em>}{replaced&&<em>Previous version</em>}{removed&&<em>Removed</em>}</footer>
      {!removed&&isActionable&&<div className="threadBubbleActions"><button onClick={()=>props.onImprove(event,"Improve this message for clarity, specificity, and executive tone.")} disabled={props.busy}><Sparkles size={13}/>Improve</button><button onClick={()=>props.onQuality(event)} disabled={props.busy}><ShieldCheck size={13}/>Quality check</button><button onClick={()=>props.onCopy(event)} disabled={props.busy}><Clipboard size={13}/>Copy</button><button onClick={()=>props.onSent(event)} disabled={props.busy}><Send size={13}/>Mark sent</button>{normalizeChannel(event.channel)==="email"&&item.email&&<button onClick={()=>props.onGmail(event)} disabled={props.busy}><Mail size={13}/>Send by Gmail</button>}</div>}
      {!removed&&inbound&&<div className="threadBubbleActions"><button onClick={()=>props.onResponse(event)} disabled={props.busy}><Sparkles size={13}/>Generate response</button><button onClick={props.onReply} disabled={props.busy}><MessageSquareReply size={13}/>Capture another reply</button></div>}
      <div className="threadCorrectionActions">{removed?<button onClick={()=>props.onRestore(event)} disabled={props.busy}><RotateCcw size={13}/>Restore</button>:<><button onClick={()=>props.onEdit(event)} disabled={props.busy}><PencilLine size={13}/>Edit local record</button>{sent&&String(event.metadata?.deliveryMethod||"").toLowerCase()!=="gmail"&&<button onClick={()=>props.onUndoSent(event)} disabled={props.busy}><Undo2 size={13}/>Undo mark sent</button>}<button className="dangerText" onClick={()=>props.onRemove(event)} disabled={props.busy}><Trash2 size={13}/>{sent&&String(event.metadata?.deliveryMethod||"").toLowerCase()==="gmail"?"Hide local event":"Remove"}</button></>}</div>
    </div>
  </article>;
}

function SystemEventCard({event,props}:{event:CommunicationEvent;props:ThreadProps}){
  const meeting=event.type.includes("meeting");const proposal=event.type.includes("proposal")||event.type.includes("presentation")||event.type.includes("scope")||event.type.includes("deck");const quality=event.type.includes("quality");const Icon=meeting?CalendarClock:proposal?event.type.includes("presentation")||event.type.includes("deck")?Presentation:FileText:event.type==="message_copied"?Clipboard:quality?ShieldCheck:CheckCircle2;
  if(event.type==="message_copied")return <article className={`threadDeliveryEvent ${event.isRemovedFromActiveThread?"threadDeliveryEvent-removed":""}`} data-event-type={event.type}><Clipboard size={12}/><span><b>Copied for manual {channelLabel(event.channel)} delivery</b><small>{formatTime(eventTime(event))}</small></span><em>{event.isRemovedFromActiveThread?"Removed from active lifecycle; original local record preserved.":"Copy-only. Mark sent separately after manual delivery."}</em><div className="threadCorrectionActions">{event.isRemovedFromActiveThread?<button onClick={()=>props.onRestore(event)} disabled={props.busy}><RotateCcw size={13}/>Restore</button>:<><button onClick={()=>props.onEdit(event)} disabled={props.busy}><PencilLine size={13}/>Edit note/channel</button><button className="dangerText" onClick={()=>props.onRemove(event)} disabled={props.busy}><Trash2 size={13}/>Remove delivery record</button></>}</div></article>;
  return <article className={`threadSystemEvent ${event.isRemovedFromActiveThread?"threadSystemEvent-removed":""}`} data-event-type={event.type}><span><Icon size={15}/></span><div><header><b>{systemTitle(event)}</b><small>{formatTime(eventTime(event))}</small></header><p>{safeText(event.summary||event.body||"Conversation milestone recorded.")}</p><small>{systemCaption(event)}</small>{(meeting||proposal||quality)&&!event.isRemovedFromActiveThread&&<div className="threadSystemActions">{meeting&&<button onClick={props.onOpenMeetings}>Open meeting workspace</button>}{proposal&&<button onClick={props.onOpenProposals}>Open artifact studio</button>}{quality&&<button onClick={()=>props.onQuality(event)}>Fix quality issues</button>}</div>}{event.isRemovedFromActiveThread&&<div className="threadCorrectionActions"><button onClick={()=>props.onRestore(event)} disabled={props.busy}><RotateCcw size={13}/>Restore</button></div>}</div></article>;
}

function ThreadComposer({item,latestReply,draft,busy,onSave,onGenerateResponse,onFollowUp,onQuality,onCommand}:{item:ConversationItem;latestReply?:CommunicationEvent;draft?:CommunicationEvent|null;busy:boolean;onSave:ThreadProps["onSaveDraft"];onGenerateResponse?:()=>void;onFollowUp:()=>void;onQuality?:()=>void;onCommand:(query:string,channel:string)=>void}){
  const [body,setBody]=useState("");const [subject,setSubject]=useState("");const [channel,setChannel]=useState(normalizeChannel(latestReply?.channel||draft?.channel||item.platform));const [mode,setMode]=useState<"message"|"command">("message");const [command,setCommand]=useState("");
  useEffect(()=>{setBody("");setSubject("");setCommand("");setMode("message");setChannel(normalizeChannel(latestReply?.channel||draft?.channel||item.platform));},[item.id,latestReply?.id,draft?.id]);
  const save=()=>{const type=latestReply?"response_draft":"outreach_draft";onSave({body,subject,channel,type,replyToEventId:latestReply?.id});setBody("");setSubject("");};
  const runCommand=()=>{const value=command.trim();if(value){onCommand(value,channel);setCommand("");}};
  const suggestions=["What should I say next?","Make this warmer","Create a short follow-up email","Summarize this lead history"];
  return <section className="threadComposer"><header><span><small>Chat command composer</small><b>{mode==="message"?(latestReply?"Continue this conversation":"Create an outreach draft"):"Ask or request a reviewed next action"}</b></span><div className="composerMode"><button className={mode==="message"?"active":""} onClick={()=>setMode("message")} disabled={busy}>Message</button><button className={mode==="command"?"active":""} onClick={()=>setMode("command")} disabled={busy}><Bot size={12}/>Command</button></div></header>{mode==="message"?<>{channel==="email"&&<input aria-label="Message subject" value={subject} onChange={event=>setSubject(event.target.value)} placeholder="Email subject (optional)"/>}<textarea aria-label="Create next response" rows={3} value={body} onChange={event=>setBody(event.target.value)} placeholder={latestReply?`Write the next response to ${item.name}…`:`Write a message to ${item.name}…`}/></>:<><div className="commandSuggestions">{suggestions.map(value=><button key={value} onClick={()=>setCommand(value)} disabled={busy}>{value}</button>)}</div><textarea aria-label="Ask or command InoLead" rows={2} value={command} onChange={event=>setCommand(event.target.value)} placeholder="Ask about this lead, request a rewrite, or ask what to send next…"/></>}<div className="threadComposerFooter"><div><select aria-label="Composer channel" value={channel} onChange={event=>setChannel(event.target.value)} disabled={busy}><option value="linkedin">LinkedIn · copy only</option><option value="email">Email · confirmation required</option><option value="whatsapp">WhatsApp · copy only</option></select><button title="Selected lead, account, P3, B3, InoFit, and conversation history" disabled><Paperclip size={14}/>Lead context attached</button></div><div>{mode==="command"?<button className="primary" onClick={runCommand} disabled={busy||!command.trim()}>{busy?<RefreshCw className="spin" size={14}/>:<Bot size={14}/>} {busy?"Asking InoLead…":commandButtonLabel(command)}</button>:<>{onGenerateResponse&&<button onClick={onGenerateResponse} disabled={busy}><Sparkles size={14}/>{busy?"Generating…":"Generate response"}</button>}<button onClick={onFollowUp} disabled={busy}><RefreshCw className={busy?"spin":undefined} size={14}/>{busy?"Generating…":"Generate follow-up"}</button>{onQuality&&<button onClick={onQuality} disabled={busy}><ShieldCheck size={14}/>{busy?"Checking…":"Quality check"}</button>}<button className="primary" onClick={save} disabled={busy||!body.trim()}><CheckCircle2 size={14}/>{busy?"Saving…":"Save draft"}</button></>}</div></div><p className="composerSafety">AI runs only after you click. Drafts remain reviewable. Nothing sends automatically.</p></section>;
}

function ThreadEmpty({item,busy,onOutreach,onReply,onAsk}:{item:ConversationItem;busy:boolean;onOutreach:(channel:string)=>void;onReply:()=>void;onAsk:()=>void}){return <div className="threadEmpty operationalEmpty"><MessageSquareReply size={26}/><b>No outreach yet</b><p>Create the first reviewed outreach draft for this lead. Generation starts only after you choose an action, and nothing is sent automatically.</p><div><button className="primary" onClick={()=>onOutreach("linkedin")} disabled={busy}>Create LinkedIn outreach</button><button onClick={()=>onOutreach("email")} disabled={busy||!item.email} title={!item.email?"Add a recipient email first":undefined}>Create email draft</button><button onClick={onReply} disabled={busy}>Capture lead reply</button><button onClick={onAsk} disabled={busy}><Bot size={13}/>Ask InoLead</button></div></div>;}
function DueEventCard({onFollowUp}:{onFollowUp:()=>void}){return <article className="threadSystemEvent threadDueEvent"><span><Clock3 size={15}/></span><div><header><b>Follow-up is due</b><small>System reminder</small></header><p>No reply was recorded by the current follow-up date.</p><small>Generate a reviewable draft explicitly; no message will be sent.</small><div className="threadSystemActions"><button onClick={onFollowUp}>Generate follow-up</button></div></div></article>;}
function CommandTurnBubble({turn,onMeetings,onProposals}:{turn:CommandTurn;onMeetings:()=>void;onProposals:()=>void}){const {card}=turn;return <section className="commandChatTurn"><article className="threadCommandBubble"><span>Operator command</span><p>{safeText(turn.query)}</p></article><article className={`threadAssistantBubble commandResult-${card.kind}`}><span className="threadAssistantAvatar"><Bot size={15}/></span><div><header><b>{card.title}</b><small>{card.kind==="draft"?"Reviewable · not sent":card.kind==="action"?"Confirmation protected":card.kind==="error"?"Retry available":"Read-only · no record changed"}</small></header><p className={card.kind==="error"?"insightError":undefined}>{safeText(card.body)}</p>{card.answer&&<><small>{safeText(card.answer.source_summary)}</small>{card.answer.recommendations?.[0]&&<em>{safeText(card.answer.recommendations[0])}</em>}</>}{card.action&&<div className="threadSystemActions"><button onClick={card.action==="meetings"?onMeetings:onProposals}>Open {card.action==="meetings"?"meeting workspace":"artifact studio"}</button></div>}</div></article></section>;}

export function classifyCommandIntent(value:string):CommandIntent{
  const text=value.toLowerCase().replace(/ي/g,"ی").replace(/ك/g,"ک").trim();
  if(/warmer|executive|softer|shorter|rewrite|improve|change|better|بهتر\s*(کن|بکن|کنید)|بازنویسی|بازنویسیش|گرم.?تر|کوتاه.?تر|رسمی.?تر|اصلاح.*(متن|پیام|اوتریچ)|این\s*(پیام|متن|اوتریچ).*بهتر/.test(text))return"rewrite_improve";
  if(/follow.?up|پیگیری|فالو.?آپ/.test(text))return"follow_up_generation";
  if(/meeting|schedule|جلسه|ملاقات|قرار|proposal|one.?page|deck|presentation|handoff|پروپوزال|ارائه|پرزنت/.test(text))return"meeting_or_proposal_action";
  if(/what.*(send|say)|should.*(send|say)|message.*send|give me the message|چه\s*(پیام|متن).*(بفرستم|ارسال|بگم)|چی\s*(بفرستم|بگم)|چه\s*بنویسم|پیام\s*پیشنهاد/.test(text))return"message_recommendation";
  if(/outreach|first message|first draft|create.*message|draft.*message|اوتریچ.*(بساز|ایجاد)|پیام.*(بساز|ایجاد)|پیش.?نویس.*(بساز|ایجاد)/.test(text))return"outreach_generation";
  if(/latest.*status|current.*status|آخرین.*وضعیت|وضعیت.*(فعلی|الان|کنونی)|چه\s*خبر|الان.*کجاست/.test(text))return"latest_status";
  return"info_question";
}
function commandButtonLabel(value:string){const intent=classifyCommandIntent(value);if(intent==="rewrite_improve")return"Improve draft";if(["follow_up_generation","message_recommendation","outreach_generation"].includes(intent))return"Generate draft";if(intent==="meeting_or_proposal_action")return"Open workflow";return"Ask InoLead";}
function cleanCommandError(error:unknown){const text=error instanceof Error?error.message:"";if(/draft before requesting/i.test(text))return text;if(/relationship type needs review/i.test(text))return"Relationship type needs review before outreach generation.";return"The request did not complete. Review the selected lead context and try again; no message was sent and no record was silently changed.";}

function compareEvents(a:CommunicationEvent,b:CommunicationEvent){const delta=timestampValue(eventTime(a))-timestampValue(eventTime(b));return delta||a.id-b.id;}
function eventTime(event:CommunicationEvent){return eventOccurredAt(event);}
function dateKey(event:CommunicationEvent){return localDateKey(eventTime(event))||`unknown-${event.id}`;}
function formatDate(value?:string){return formatLocalDate(value);}
function formatTime(value?:string){return formatLocalDateTime(value);}
function normalizeChannel(value?:string){const text=String(value||"linkedin").toLowerCase();return text.includes("mail")?"email":text.includes("whats")?"whatsapp":"linkedin";}
function channelLabel(value?:string){const channel=normalizeChannel(value);return channel==="email"?"Email":channel==="whatsapp"?"WhatsApp":"LinkedIn";}
function deliveryLabel(event:CommunicationEvent,sent:boolean){if(event.status==="replaced")return"Replaced · preserved in history";if(event.type==="lead_reply")return"Lead reply";if(!sent)return event.status==="reviewed"?"Reviewed · not sent yet":"Draft · not sent yet";if(event.metadata?.deliveryMethod==="gmail")return"Sent by Gmail · confirmed by user";if(normalizeChannel(event.channel)==="email")return"Email sent · delivery method not recorded";return`Sent via ${channelLabel(event.channel)} · copied/manual send`;}
function bubbleTitle(event:CommunicationEvent,name:string){if(event.type==="lead_reply")return`${name} replied`;if(event.type==="response_draft")return"Suggested response";if(event.type.includes("follow_up"))return event.status==="sent"?"Follow-up sent":"Follow-up draft";if(event.status==="sent"||sentTypes.has(event.type))return`${channelLabel(event.channel)} message`;return`${channelLabel(event.channel)} draft`;}
function systemTitle(event:CommunicationEvent){const labels:Record<string,string>={message_copied:"Message copied for manual delivery",meeting_opportunity:"Meeting opportunity created",meeting_proposed:"Meeting time proposed",meeting_scheduled:"Meeting scheduled",proposal_requested:"Proposal handoff created",presentation_requested:"Presentation handoff created",scope_required:"One-page scope handoff created",executive_deck_needed:"Executive deck handoff created",meeting_brief_created:"Meeting brief created",meeting_brief_reviewed:"Meeting brief reviewed",meeting_held:"Meeting held",meeting_summary_saved:"Meeting summary saved",post_meeting_follow_up_drafted:"Post-meeting follow-up created",content_approved:"Content approved",quality_warning:"Quality warning"};return labels[event.type]||event.type.replace(/_/g," ").replace(/\b\w/g,letter=>letter.toUpperCase());}
function systemCaption(event:CommunicationEvent){if(event.type==="message_copied")return"Copy only. Mark sent separately after manual delivery.";if(event.status==="handoff")return"Handoff only. No artifact or external event was created automatically.";return`${channelLabel(event.channel)} · ${event.status||"recorded"}`;}
function safeText(value?:string){const text=String(value||"").replace(/\[object Object\]/gi,"Content unavailable").trim();return text||"Content unavailable.";}
function initials(value:string){return value.split(/\s+/).slice(0,2).map(part=>part[0]).join("").toUpperCase()||<UserRound size={14}/>;}
