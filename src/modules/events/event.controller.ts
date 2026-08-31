import type { Request, Response } from "express";
import { AppError } from "../../lib/app-error.js";
import type { AuthUser } from "../auth/auth.type.js";
import {
  createEventSchema,
  eventIdParamSchema,
  listEventsQuerySchema,
  listMyEventsQuerySchema,
  updateEventSchema,
} from "./event.schema.js";
import {
  cancelOwnEvent,
  createEvent,
  getEventDetail,
  getOwnEventDetail,
  listMyEvents,
  listPublicEvents,
  publishOwnEvent,
  updateOwnEvent,
} from "./event.service.js";

function requireAuthenticatedUser(req: Request): AuthUser {
  if (!req.user) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required");
  }

  return req.user;
}

export async function createEventController(req: Request, res: Response) {
  const user = requireAuthenticatedUser(req);
  const input = createEventSchema.parse(req.body);
  const event = await createEvent(user.id, input);

  return res.status(201).json({ success: true, data: event });
}

export async function getEventDetailController(req: Request, res: Response) {
  const { eventId } = eventIdParamSchema.parse(req.params);
  const event = await getEventDetail(eventId);

  return res.status(200).json({ success: true, data: event });
}

export async function getOwnEventDetailController(req: Request, res: Response) {
  const user = requireAuthenticatedUser(req);
  const { eventId } = eventIdParamSchema.parse(req.params);
  const event = await getOwnEventDetail(eventId, user.id);

  return res.status(200).json({ success: true, data: event });
}

export async function updateOwnEventController(req: Request, res: Response) {
  const user = requireAuthenticatedUser(req);
  const { eventId } = eventIdParamSchema.parse(req.params);
  const input = updateEventSchema.parse(req.body);
  const event = await updateOwnEvent(eventId, user.id, input);

  return res.status(200).json({ success: true, data: event });
}

export async function publishOwnEventController(req: Request, res: Response) {
  const user = requireAuthenticatedUser(req);
  const { eventId } = eventIdParamSchema.parse(req.params);
  const event = await publishOwnEvent(eventId, user.id);

  return res.status(200).json({ success: true, data: event });
}

export async function cancelOwnEventController(req: Request, res: Response) {
  const user = requireAuthenticatedUser(req);
  const { eventId } = eventIdParamSchema.parse(req.params);
  const event = await cancelOwnEvent(eventId, user.id);

  return res.status(200).json({ success: true, data: event });
}

export async function listPublicEventsController(req: Request, res: Response) {
  const input = listEventsQuerySchema.parse(req.query);
  const result = await listPublicEvents(input);

  return res.status(200).json({
    success: true,
    data: result.events,
    pagination: result.pagination,
  });
}

export async function listMyEventsController(req: Request, res: Response) {
  const user = requireAuthenticatedUser(req);
  const input = listMyEventsQuerySchema.parse(req.query);
  const result = await listMyEvents(user.id, input);

  return res.status(200).json({
    success: true,
    data: result.events,
    pagination: result.pagination,
  });
}
