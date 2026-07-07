import { Router } from "express";
import { parseBody } from "../schemas";
import {
  communicationEventSchema, communicationUpdateSchema, generateFollowUpSchema, generateOutreachSchema,
  generateResponseSchema, handoffSchema, markCommunicationSentSchema,
  replaceCommunicationSchema, replyCaptureSchema
} from "../schemas/communication.schemas";
import {
  captureLeadReply, createCommunicationEvent, createHandoff, generateFollowUpDraft, generateOutreachDraft,
  generateResponseDraft, getCommunicationTimeline, listConversationWorkspace,
  markCommunicationSent, recordCopy, replaceCommunicationEvent, updateCommunicationEvent
} from "../services/communicationTimeline.service";
import { asyncRoute } from "../utils/asyncRoute";

export const communicationRouter = Router();

communicationRouter.get("/conversations", (_req, res) => res.json(listConversationWorkspace()));
communicationRouter.get("/leads/:id/communication-events", (req, res) => res.json(getCommunicationTimeline(Number(req.params.id))));

communicationRouter.post("/leads/:id/communication-events", (req, res) => {
  res.status(201).json(createCommunicationEvent(Number(req.params.id), parseBody(communicationEventSchema, req.body)));
});

communicationRouter.put("/communication-events/:id", (req, res) => {
  res.json(updateCommunicationEvent(Number(req.params.id), parseBody(communicationUpdateSchema, req.body)));
});

communicationRouter.post("/communication-events/:id/replace", (req, res) => {
  const input = parseBody(replaceCommunicationSchema, req.body);
  res.status(201).json(replaceCommunicationEvent(Number(req.params.id), input.body, input.subject, input.summary));
});

communicationRouter.post("/communication-events/:id/mark-sent", (req, res) => {
  const input = parseBody(markCommunicationSentSchema, req.body);
  res.json(markCommunicationSent(Number(req.params.id), input.sentAt));
});

communicationRouter.post("/communication-events/:id/record-copy", (req, res) => {
  res.status(201).json(recordCopy(Number(req.params.id)));
});

communicationRouter.post("/leads/:id/replies", (req, res) => {
  const input = parseBody(replyCaptureSchema, req.body);
  res.status(201).json(captureLeadReply(Number(req.params.id), input.body, input.channel, input.receivedAt));
});

communicationRouter.post("/communication-events/:id/generate-response", asyncRoute(async (req, res) => {
  const input = parseBody(generateResponseSchema, req.body);
  res.status(201).json(await generateResponseDraft(Number(req.params.id), input.channel, input.instruction));
}));

communicationRouter.post("/leads/:id/generate-follow-up", asyncRoute(async (req, res) => {
  const input = parseBody(generateFollowUpSchema, req.body);
  res.status(201).json(await generateFollowUpDraft(Number(req.params.id), input.channel));
}));

communicationRouter.post("/leads/:id/generate-outreach", asyncRoute(async (req, res) => {
  const input = parseBody(generateOutreachSchema, req.body);
  res.status(201).json(await generateOutreachDraft(Number(req.params.id), input.channel));
}));

communicationRouter.post("/leads/:id/communication-handoff", (req, res) => {
  const input = parseBody(handoffSchema, req.body);
  res.status(201).json(createHandoff(Number(req.params.id), input.kind, input.note));
});
