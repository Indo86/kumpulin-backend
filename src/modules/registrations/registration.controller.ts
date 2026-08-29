import type { Request, Response } from "express";
import { AppError } from "../../lib/app-error.js";
import type { AuthUser } from "../auth/auth.type.js";
import {
  checkInParamSchema,
  listRegistrationsQuerySchema,
  registrationEventParamSchema,
} from "./registration.schema.js";
import {
  cancelOwnRegistration,
  checkInRegistration,
  listEventRegistrations,
  registerForEvent,
} from "./registration.service.js";

function requireAuthenticatedUser(req: Request): AuthUser {
  if (!req.user) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required");
  }

  return req.user;
}

export async function registerForEventController(req: Request, res: Response) {
  const user = requireAuthenticatedUser(req);
  const { eventId } = registrationEventParamSchema.parse(req.params);
  const registration = await registerForEvent(eventId, user.id);

  return res.status(201).json({ success: true, data: registration });
}

export async function cancelOwnRegistrationController(
  req: Request,
  res: Response,
) {
  const user = requireAuthenticatedUser(req);
  const { eventId } = registrationEventParamSchema.parse(req.params);
  const result = await cancelOwnRegistration(eventId, user.id);

  return res.status(200).json({ success: true, data: result });
}

export async function listEventRegistrationsController(
  req: Request,
  res: Response,
) {
  const user = requireAuthenticatedUser(req);
  const { eventId } = registrationEventParamSchema.parse(req.params);
  const input = listRegistrationsQuerySchema.parse(req.query);
  const result = await listEventRegistrations(eventId, user.id, input);

  return res.status(200).json({
    success: true,
    data: result.registrations,
    pagination: result.pagination,
  });
}

export async function checkInRegistrationController(
  req: Request,
  res: Response,
) {
  const user = requireAuthenticatedUser(req);
  const { eventId, registrationId } = checkInParamSchema.parse(req.params);
  const registration = await checkInRegistration(
    eventId,
    registrationId,
    user.id,
  );

  return res.status(200).json({ success: true, data: registration });
}
