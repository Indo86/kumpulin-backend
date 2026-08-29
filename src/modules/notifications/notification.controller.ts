import type { Request, Response } from "express";
import { AppError } from "../../lib/app-error.js";
import type { AuthUser } from "../auth/auth.type.js";
import {
  announcementParamSchema,
  createAnnouncementSchema,
  listNotificationsQuerySchema,
  notificationIdParamSchema,
} from "./notification.schema.js";
import {
  createEventAnnouncement,
  listNotifications,
  markNotificationAsRead,
} from "./notification.service.js";

function requireAuthenticatedUser(req: Request): AuthUser {
  if (!req.user) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required");
  }

  return req.user;
}

export async function listNotificationsController(
  req: Request,
  res: Response,
) {
  const user = requireAuthenticatedUser(req);
  const input = listNotificationsQuerySchema.parse(req.query);
  const result = await listNotifications(user.id, input);

  return res.status(200).json({
    success: true,
    data: result.notifications,
    pagination: result.pagination,
  });
}

export async function markNotificationAsReadController(
  req: Request,
  res: Response,
) {
  const user = requireAuthenticatedUser(req);
  const { notificationId } = notificationIdParamSchema.parse(req.params);
  const notification = await markNotificationAsRead(notificationId, user.id);

  return res.status(200).json({ success: true, data: notification });
}

export async function createEventAnnouncementController(
  req: Request,
  res: Response,
) {
  const user = requireAuthenticatedUser(req);
  const { eventId } = announcementParamSchema.parse(req.params);
  const input = createAnnouncementSchema.parse(req.body);
  const result = await createEventAnnouncement(eventId, user.id, input);

  return res.status(201).json({ success: true, data: result });
}
