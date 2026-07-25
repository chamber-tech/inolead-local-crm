import { Router } from "express";
import { db } from "../db";
import { meetingSchema, parseBody } from "../schemas";
import { createCalendarEvent } from "../services/google/googleCalendar.service";
import { asyncRoute } from "../utils/asyncRoute";
import { refreshMeetingBriefSet } from "../services/briefs/briefRefresh.service";
import { markCommunicationSentSchema } from "../schemas/communication.schemas";
import {
  calendarMeetingSchema, manualMeetingSchema, meetingBriefGenerateSchema, meetingBriefReviewSchema,
  meetingBriefSectionSchema, meetingBriefUpdateSchema,
  meetingHandoffSchema, meetingHeldSchema, meetingProposalSchema, meetingSummarySchema,
  postMeetingFollowUpSchema, summaryGenerateSchema, transcriptSchema
} from "../schemas/meetingLifecycle.schemas";
import {
  createGoogleMeeting, createManualMeeting, createMeetingHandoff, generateMeetingBrief,
  generatePostMeetingFollowUp, generateSummaryDraft, getMeetingWorkspace, getMeetingWorkspaceDetail,
  importMeetingTranscript, markMeetingHeld, markPostMeetingFollowUpSent, proposeMeeting,
  reviewMeetingBrief, runMeetingBriefQuality, saveMeetingBriefEdit, improveMeetingBriefSection, saveMeetingSummary
} from "../services/meetingLifecycle.service";

export const meetingsRouter = Router();
meetingsRouter.get("/meetings", (_req, res) => res.json(db.prepare("SELECT * FROM meetings ORDER BY starts_at DESC").all()));
meetingsRouter.post("/meetings", asyncRoute(async (req, res) => {
  const meeting = await createCalendarEvent(parseBody(meetingSchema, req.body));
  refreshMeetingBriefsSafely(Number(meeting.id));
  res.status(201).json(meeting);
}));
meetingsRouter.post("/google/calendar/create-event", asyncRoute(async (req, res) => {
  const meeting = await createCalendarEvent(parseBody(meetingSchema, req.body));
  refreshMeetingBriefsSafely(Number(meeting.id));
  res.json(meeting);
}));

meetingsRouter.get("/meeting-workspace", (_req, res) => res.json(getMeetingWorkspace()));
meetingsRouter.get("/meeting-workspace/:kind/:id", (req, res) => {
  res.json(getMeetingWorkspaceDetail(req.params.kind, Number(req.params.id)));
});
meetingsRouter.post("/meeting-opportunities/:id/propose", (req, res) => {
  res.status(201).json(proposeMeeting(Number(req.params.id), parseBody(meetingProposalSchema, req.body)));
});
meetingsRouter.post("/meeting-workspace/manual", (req, res) => {
  res.status(201).json(createManualMeeting(parseBody(manualMeetingSchema, req.body)));
});
meetingsRouter.post("/meeting-workspace/calendar", asyncRoute(async (req, res) => {
  res.status(201).json(await createGoogleMeeting(parseBody(calendarMeetingSchema, req.body)));
}));
meetingsRouter.post("/meetings/:id/brief/generate", (req, res) => {
  const input = parseBody(meetingBriefGenerateSchema, req.body);
  res.status(201).json(generateMeetingBrief(Number(req.params.id), input.force, input.limitedContextConfirmed));
});
meetingsRouter.post("/meetings/:id/brief/review", (req, res) => {
  const input = parseBody(meetingBriefReviewSchema, req.body);
  res.status(201).json(reviewMeetingBrief(Number(req.params.id), input.briefId, input.userNotes));
});
meetingsRouter.put("/meetings/:id/brief", (req, res) => {
  const input = parseBody(meetingBriefUpdateSchema, req.body);
  res.json(saveMeetingBriefEdit(Number(req.params.id), input.briefId, input.payload, input.changeNote));
});
meetingsRouter.post("/meetings/:id/brief/improve-section", (req, res) => {
  const input = parseBody(meetingBriefSectionSchema, req.body);
  res.json(improveMeetingBriefSection(Number(req.params.id), input.briefId, input.sectionKey, input.instruction));
});
meetingsRouter.post("/meetings/:id/brief/quality-check", (req, res) => {
  const input = parseBody(meetingBriefReviewSchema, req.body);
  res.json(runMeetingBriefQuality(Number(req.params.id), input.briefId));
});
meetingsRouter.post("/meetings/:id/held", (req, res) => {
  const input = parseBody(meetingHeldSchema, req.body);
  res.json(markMeetingHeld(Number(req.params.id), input.heldAt, input.note));
});
meetingsRouter.post("/meetings/:id/transcripts", (req, res) => {
  res.status(201).json(importMeetingTranscript(Number(req.params.id), parseBody(transcriptSchema, req.body)));
});
meetingsRouter.post("/meetings/:id/summary/generate", asyncRoute(async (req, res) => {
  const input = parseBody(summaryGenerateSchema, req.body);
  res.status(201).json(await generateSummaryDraft(Number(req.params.id), input.transcriptId, input.notes));
}));
meetingsRouter.post("/meetings/:id/summaries", (req, res) => {
  res.status(201).json(saveMeetingSummary(Number(req.params.id), parseBody(meetingSummarySchema, req.body)));
});
meetingsRouter.post("/meetings/:id/post-follow-up/generate", asyncRoute(async (req, res) => {
  const input = parseBody(postMeetingFollowUpSchema, req.body);
  res.status(201).json(await generatePostMeetingFollowUp(Number(req.params.id), input.channel, input.kind));
}));
meetingsRouter.post("/meetings/:id/post-follow-up/:eventId/mark-sent", (req, res) => {
  const input = parseBody(markCommunicationSentSchema, req.body);
  res.json(markPostMeetingFollowUpSent(Number(req.params.id), Number(req.params.eventId), input.sentAt));
});
meetingsRouter.post("/meetings/:id/handoffs", (req, res) => {
  const input = parseBody(meetingHandoffSchema, req.body);
  res.status(201).json(createMeetingHandoff(Number(req.params.id), input.kind, input.note));
});

function refreshMeetingBriefsSafely(meetingId: number) {
  try {
    refreshMeetingBriefSet(meetingId);
  } catch (error) {
    console.warn(`Decision brief refresh failed for meeting ${meetingId}:`, error);
  }
}
