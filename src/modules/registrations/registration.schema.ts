import { z } from "zod";

export const registrationEventParamSchema = z
  .object({
    eventId: z.string().uuid(),
  })
  .strict();

export const checkInParamSchema = z
  .object({
    eventId: z.string().uuid(),
    registrationId: z.string().uuid(),
  })
  .strict();

export const listRegistrationsQuerySchema = z
  .object({
    page: z.coerce.number().int().positive().default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
    status: z
      .enum(["REGISTERED", "WAITING_LIST", "CHECKED_IN", "CANCELLED"])
      .optional(),
  })
  .strict();

export type ListRegistrationsQuery = z.infer<
  typeof listRegistrationsQuerySchema
>;
