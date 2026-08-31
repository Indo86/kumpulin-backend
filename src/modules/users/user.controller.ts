import type { Request, Response } from "express";
import { AppError } from "../../lib/app-error.js";
import type { AuthUser } from "../auth/auth.type.js";
import { listMyRegistrationsQuerySchema } from "./user.schema.js";
import { getMyStats, listMyRegistrations } from "./user.service.js";

function requireAuthenticatedUser(req: Request): AuthUser {
  if (!req.user) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required");
  }

  return req.user;
}

export async function getMyStatsController(req: Request, res: Response) {
  const user = requireAuthenticatedUser(req);
  const stats = await getMyStats(user.id);

  // joinedAt comes straight from the session user, not a fresh query — the
  // session lookup already read this row, so there is nothing more to ask
  // the database for.
  return res.status(200).json({
    success: true,
    data: { ...stats, joinedAt: user.createdAt },
  });
}

export async function listMyRegistrationsController(
  req: Request,
  res: Response,
) {
  const user = requireAuthenticatedUser(req);
  const input = listMyRegistrationsQuerySchema.parse(req.query);
  const result = await listMyRegistrations(user.id, input);

  return res.status(200).json({
    success: true,
    data: result.registrations,
    pagination: result.pagination,
  });
}
