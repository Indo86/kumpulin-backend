import { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../lib/prisma.js";
import type { ListMyRegistrationsQuery } from "./user.schema.js";

const registrationEventInclude = {
  event: {
    select: {
      id: true,
      title: true,
      status: true,
      location: true,
      startAt: true,
      endAt: true,
      imageUrl: true,
      organizer: {
        select: { id: true, name: true, imageUrl: true },
      },
    },
  },
} satisfies Prisma.RegistrationInclude;

export async function getMyStats(userId: string) {
  const [hostedCount, attendedCount] = await prisma.$transaction([
    // Every event the user has ever created, regardless of its current
    // status — a cancelled or still-draft event was still hosted by them.
    prisma.event.count({ where: { organizerId: userId } }),
    // "Attended" means the user was actually checked in at the event door,
    // not merely registered or waitlisted — a REGISTERED row with no
    // check-in does not count as attendance.
    prisma.registration.count({
      where: { userId, status: "CHECKED_IN" },
    }),
  ]);

  return { hostedCount, attendedCount };
}

export async function listMyRegistrations(
  userId: string,
  input: ListMyRegistrationsQuery,
) {
  const now = new Date();

  const where: Prisma.RegistrationWhereInput = {
    userId,
    ...(input.status ? { status: input.status } : {}),
    ...(input.when === "upcoming" ? { event: { startAt: { gte: now } } } : {}),
    ...(input.when === "past" ? { event: { startAt: { lt: now } } } : {}),
  };

  // Upcoming reads soonest-first, past reads most-recent-first; with no
  // `when` filter there's no single natural event-time direction, so it
  // falls back to most-recently-registered first.
  const orderBy: Prisma.RegistrationOrderByWithRelationInput =
    input.when === "past"
      ? { event: { startAt: "desc" } }
      : input.when === "upcoming"
        ? { event: { startAt: "asc" } }
        : { registeredAt: "desc" };

  const [registrations, totalItems] = await prisma.$transaction([
    prisma.registration.findMany({
      where,
      orderBy,
      skip: (input.page - 1) * input.pageSize,
      take: input.pageSize,
      include: registrationEventInclude,
    }),
    prisma.registration.count({ where }),
  ]);

  return {
    registrations,
    pagination: {
      page: input.page,
      pageSize: input.pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / input.pageSize),
    },
  };
}
