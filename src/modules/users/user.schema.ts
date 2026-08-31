import { z } from "zod";

const paginationFields = {
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
};

export const listMyRegistrationsQuerySchema = z
  .object({
    ...paginationFields,
    when: z.enum(["upcoming", "past"]).optional(),
    status: z
      .enum(["REGISTERED", "WAITING_LIST", "CHECKED_IN", "CANCELLED"])
      .optional(),
  })
  .strict();

export type ListMyRegistrationsQuery = z.infer<
  typeof listMyRegistrationsQuerySchema
>;
