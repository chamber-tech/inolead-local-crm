import { api } from "./client";
import type { MeetingDetail, MeetingWorkspace, ScheduleMeetingInput } from "../types/meeting";
import type { CommunicationEvent } from "../types/conversation";

export const meetingsApi = {
  workspace:()=>api<MeetingWorkspace>("/meeting-workspace"),
  detail:(kind:string,id:number)=>api<MeetingDetail>(`/meeting-workspace/${kind}/${id}`),
  propose:(eventId:number,input:{objective:string;proposedTimes:string[];note?:string})=>api(`/meeting-opportunities/${eventId}/propose`,{method:"POST",body:{...input,confirm:true}}),
  scheduleManual:(input:ScheduleMeetingInput)=>api<MeetingDetail>("/meeting-workspace/manual",{method:"POST",body:{...input,confirm:true}}),
  scheduleCalendar:(input:ScheduleMeetingInput&{addMeet:boolean;invitationsConfirmed?:true;meetConfirmed?:true})=>api<MeetingDetail>("/meeting-workspace/calendar",{method:"POST",body:{...input,confirm:true}}),
  generateBrief:(id:number,force=false,limitedContextConfirmed=false)=>api<MeetingDetail>(`/meetings/${id}/brief/generate`,{method:"POST",body:{confirm:true,force,limitedContextConfirmed}}),
  reviewBrief:(id:number,briefId?:number,userNotes="")=>api<MeetingDetail>(`/meetings/${id}/brief/review`,{method:"POST",body:{confirm:true,briefId,userNotes}}),
  saveBrief:(id:number,briefId:number,payload:Record<string,unknown>,changeNote="")=>api<MeetingDetail>(`/meetings/${id}/brief`,{method:"PUT",body:{confirm:true,briefId,payload,changeNote}}),
  improveBriefSection:(id:number,briefId:number,sectionKey:string,instruction:string)=>api<MeetingDetail>(`/meetings/${id}/brief/improve-section`,{method:"POST",body:{confirm:true,briefId,sectionKey,instruction}}),
  qualityBrief:(id:number,briefId?:number)=>api<MeetingDetail>(`/meetings/${id}/brief/quality-check`,{method:"POST",body:{confirm:true,briefId}}),
  markHeld:(id:number,note="")=>api<MeetingDetail>(`/meetings/${id}/held`,{method:"POST",body:{confirm:true,note}}),
  importTranscript:(id:number,input:{source:string;transcriptText:string;storeRawConfirmed:boolean;selectedExcerpts?:string[]})=>api<MeetingDetail>(`/meetings/${id}/transcripts`,{method:"POST",body:{...input,confirm:true}}),
  generateSummary:(id:number,input:{transcriptId?:number|null;notes?:string})=>api<MeetingDetail>(`/meetings/${id}/summary/generate`,{method:"POST",body:{...input,confirm:true}}),
  saveSummary:(id:number,input:Record<string,unknown>)=>api<MeetingDetail>(`/meetings/${id}/summaries`,{method:"POST",body:{...input,confirm:true}}),
  generateFollowUp:(id:number,channel:string,kind:string)=>api<{event:CommunicationEvent;detail:MeetingDetail}>(`/meetings/${id}/post-follow-up/generate`,{method:"POST",body:{confirm:true,channel,kind}}),
  markFollowUpSent:(id:number,eventId:number)=>api<MeetingDetail>(`/meetings/${id}/post-follow-up/${eventId}/mark-sent`,{method:"POST",body:{confirm:true}}),
  handoff:(id:number,kind:string,note="")=>api<{event:CommunicationEvent;detail:MeetingDetail}>(`/meetings/${id}/handoffs`,{method:"POST",body:{confirm:true,kind,note}})
};
