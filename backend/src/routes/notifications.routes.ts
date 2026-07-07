import { Router } from "express";
import { parseBody } from "../schemas";
import { notificationSnoozeSchema } from "../schemas/command.schemas";
import { listNotifications, markNotification } from "../services/notificationCenter.service";

export const notificationsRouter = Router();

notificationsRouter.get("/notifications", (_req, res) => {
  res.json(listNotifications());
});

notificationsRouter.post("/notifications/:key/read", (req, res) => {
  res.json(markNotification(req.params.key, "read"));
});

notificationsRouter.post("/notifications/:key/dismiss", (req, res) => {
  res.json(markNotification(req.params.key, "dismissed"));
});

notificationsRouter.post("/notifications/:key/snooze", (req, res) => {
  const input = parseBody(notificationSnoozeSchema, req.body);
  const until = input.until || new Date(Date.now() + Number(input.hours || 24) * 60 * 60 * 1000).toISOString();
  res.json(markNotification(req.params.key, "snoozed", until));
});
