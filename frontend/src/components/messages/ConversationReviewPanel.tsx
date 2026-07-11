import { Clipboard, Mail, MessageSquareReply, PencilLine, RefreshCw, Send, Sparkles } from "lucide-react";
import { PriorityChip, StatusChip } from "../ui";
import type { CommunicationEvent, ConversationItem } from "../../types/conversation";
import { ContentQualityPanel } from "../quality";

export function ConversationReviewPanel({ item, draft, busy, onReview, onQuality, onCopy, onSent, onReply, onResponse, onFollowUp, onGmail }: {
  item: ConversationItem; draft?: CommunicationEvent|null; busy:boolean;
  onReview:()=>void;onQuality:()=>void;onCopy:()=>void;onSent:()=>void;onReply:()=>void;onResponse:()=>void;onFollowUp:()=>void;onGmail:()=>void;
}) {
  const body=draft?.body||item.msg||"";const latestReply=item.latestEvent?.type==="lead_reply"?item.latestEvent:null;
  return <main className="conversationReviewPanel">
    <header><div><span className="uiEyebrow">Conversation review</span><h1>{item.name}</h1><p>{item.jobTitle||"Role not set"} · {item.accountName||item.company||"Company not set"}</p></div><div className="reviewHeaderChips"><PriorityChip level={item.priorityLevel}/><StatusChip status={(item.lifecycleState||item.conversationState).replace(/_/g," ")}/></div></header>
    <section className="nextConversationAction"><span><b>Next best action</b><strong>{item.nextAction}</strong></span><button className="primary" onClick={body?onReview:item.conversationState==="follow_up_needed"?onFollowUp:onReview} disabled={busy}><Sparkles size={16}/>{body?"Review message":"Create message"}</button></section>
    <ContentQualityPanel quality={draft?.quality} compact onOpen={onQuality}/>
    <section className="messageSurface">
      <div className="messageSurfaceHeader"><span><b>{draft?.type==="follow_up_draft"?"Follow-up draft":draft?.type==="response_draft"?"Suggested response":"Outreach message"}</b><small>{draft?.channel||item.platform||"LinkedIn"} · {draft?.status||(!body?"missing":"review")}</small></span>{draft?.isCurrentDraft&&<em>Current draft</em>}</div>
      {body?<div className="messageBody">{draft?.subject&&<strong>Subject: {draft.subject}</strong>}<p>{body}</p></div>:<div className="messageMissing"><Mail size={22}/><b>No message yet</b><span>Create a reviewed draft using lead and company context.</span></div>}
      <div className="messageActions">
        {body&&<><button onClick={onCopy} disabled={busy}><Clipboard size={15}/>Copy</button><button onClick={onReview} disabled={busy}><PencilLine size={15}/>Edit / replace</button><button onClick={onSent} disabled={busy}><Send size={15}/>Mark sent</button>{(draft?.channel||item.platform)?.toLowerCase()==="email"&&item.email&&<button onClick={onGmail} disabled={busy}><Mail size={15}/>Send with Gmail</button>}</>}
        <button onClick={onReply} disabled={busy}><MessageSquareReply size={15}/>Capture reply</button>
        {latestReply&&<button onClick={onResponse} disabled={busy}><Sparkles size={15}/>Suggest response</button>}
        {item.conversationState==="follow_up_needed"&&<button onClick={onFollowUp} disabled={busy}><RefreshCw size={15}/>Draft follow-up</button>}
      </div>
    </section>
  </main>;
}
