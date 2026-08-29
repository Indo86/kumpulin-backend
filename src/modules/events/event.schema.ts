import { z } from "zod";

const tagIdsSchema = z
  .array(z.string().uuid())
  .refine((tagIds) => new Set(tagIds).size === tagIds.length, {
    message: "tagIds must not contain duplicates",
  });

const eventFields = {
  title: z.string().trim().min(3).max(150),
  description: z.string().trim().min(10),
  categoryId: z.string().uuid(),
  location: z.string().trim().min(2).max(200),
  startAt: z.coerce.date(),
  endAt: z.coerce.date(),
  capacity: z.number().int().positive(),
  tagIds: tagIdsSchema.optional(),
  imageUrl: z.string().url().optional(),
};

export const createEventSchema = z
  .object(eventFields)
  .strict()
  .refine((input) => input.endAt > input.startAt, {
    path: ["endAt"],
    message: "endAt must be after startAt",
  });

export const updateEventSchema = z
  .object({
    title: eventFields.title.optional(),
    description: eventFields.description.optional(),
    categoryId: eventFields.categoryId.optional(),
    location: eventFields.location.optional(),
    startAt: eventFields.startAt.optional(),
    endAt: eventFields.endAt.optional(),
    capacity: eventFields.capacity.optional(),
    tagIds: eventFields.tagIds,
    imageUrl: eventFields.imageUrl.nullable(),
  })
  .strict()
  .refine((input) => Object.keys(input).length > 0, {
    message: "At least one field must be provided",
  })
  .refine(
    (input) =>
      !input.startAt || !input.endAt || input.endAt > input.startAt,
    {
      path: ["endAt"],
      message: "endAt must be after startAt",
    },
  );

export const eventIdParamSchema = z
  .object({
    eventId: z.string().uuid(),
  })
  .strict();

const paginationFields = {
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
};

export const listEventsQuerySchema = z
  .object({
    ...paginationFields,
    q: z.string().trim().min(1).max(100).optional(),
    category: z.string().trim().min(1).max(100).optional(),
    tag: z.string().trim().min(1).max(100).optional(),
    status: z.enum(["PUBLISHED", "COMPLETED"]).default("PUBLISHED"),
    sort: z
      .enum(["start_asc", "start_desc", "newest"])
      .default("start_asc"),
  })
  .strict();

export const listMyEventsQuerySchema = z
  .object({
    ...paginationFields,
    status: z
      .enum(["DRAFT", "PUBLISHED", "COMPLETED", "CANCELLED"])
      .optional(),
  })
  .strict();

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;
export type ListMyEventsQuery = z.infer<typeof listMyEventsQuerySchema>;
