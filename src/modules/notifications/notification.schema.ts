import { z } from "zod";

export const notificationIdParamSchema = z
  .object({
    notificationId: z.string().uuid(),
  })
  .strict();

export const listNotificationsQuerySchema = z
  .object({
    page: z.coerce.number().int().positive().default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
    isRead: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),
  })
  .strict();

export const announcementParamSchema = z
  .object({
    eventId: z.string().uuid(),
  })
  .strict();

export const createAnnouncementSchema = z
  .object({
    title: z.string().trim().min(3).max(150),
    message: z.string().trim().min(3).max(2_000),
  })
  .strict();

export type ListNotificationsQuery = z.infer<
  typeof listNotificationsQuerySchema
>;
export type CreateAnnouncementInput = z.infer<
  typeof createAnnouncementSchema
>;
