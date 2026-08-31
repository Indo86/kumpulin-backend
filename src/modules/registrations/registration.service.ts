import { Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../../lib/app-error.js";
import { prisma } from "../../lib/prisma.js";
import type { ListRegistrationsQuery } from "./registration.schema.js";

const transactionOptions = {
  isolationLevel: "Serializable" as const,
  maxWait: 5_000,
  timeout: 10_000,
};

async function runCapacityTransaction<T>(
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  const maximumAttempts = 3;

  for (let attempt = 1; attempt <= maximumAttempts; attempt += 1) {
    try {
      // Serializable membuat count dan write bertindak sebagai satu keputusan,
      // sehingga dua request bersamaan tidak dapat mengambil slot yang sama.
      return await prisma.$transaction(operation, transactionOptions);
    } catch (error: unknown) {
      const isSerializationConflict =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034";

      if (!isSerializationConflict) {
        throw error;
      }

      if (attempt === maximumAttempts) {
        throw new AppError(
          409,
          "REGISTRATION_CONFLICT",
          "Registration could not be completed due to concurrent requests",
        );
      }
    }
  }

  throw new AppError(
    409,
    "REGISTRATION_CONFLICT",
    "Registration could not be completed due to concurrent requests",
  );
}

export async function registerForEvent(eventId: string, userId: string) {
  try {
    return await runCapacityTransaction(async (tx) => {
      const event = await tx.event.findUnique({
        where: { id: eventId },
        select: {
          id: true,
          title: true,
          organizerId: true,
          status: true,
          capacity: true,
        },
      });

      if (!event) {
        throw new AppError(404, "EVENT_NOT_FOUND", "Event not found");
      }

      if (event.organizerId === userId) {
        throw new AppError(
          409,
          "ORGANIZER_CANNOT_REGISTER",
          "The organizer cannot register for their own event",
        );
      }

      if (event.status !== "PUBLISHED") {
        throw new AppError(
          409,
          "EVENT_NOT_OPEN_FOR_REGISTRATION",
          "Only published events accept registrations",
        );
      }

      const existingRegistration = await tx.registration.findUnique({
        where: {
          eventId_userId: { eventId, userId },
        },
      });

      if (
        existingRegistration &&
        existingRegistration.status !== "CANCELLED"
      ) {
        throw new AppError(
          409,
          "ALREADY_REGISTERED",
          "User already has an active registration for this event",
        );
      }

      const occupiedSlots = await tx.registration.count({
        where: {
          eventId,
          status: { in: ["REGISTERED", "CHECKED_IN"] },
        },
      });

      const status =
        occupiedSlots < event.capacity ? "REGISTERED" : "WAITING_LIST";
      const now = new Date();

      const registration = existingRegistration
        ? await tx.registration.update({
            where: { id: existingRegistration.id },
            data: {
              status,
              registeredAt: now,
              checkedInAt: null,
              cancelledAt: null,
            },
          })
        : await tx.registration.create({
            data: { eventId, userId, status },
          });

      await tx.notification.create({
        data: {
          recipientId: userId,
          eventId,
          type:
            status === "REGISTERED"
              ? "REGISTRATION_SUCCESS"
              : "WAITING_LIST_JOINED",
          title:
            status === "REGISTERED"
              ? "Registration confirmed"
              : "Added to waiting list",
          message:
            status === "REGISTERED"
              ? `Your registration for ${event.title} is confirmed`
              : `You have joined the waiting list for ${event.title}`,
        },
      });

      return registration;
    });
  } catch (error: unknown) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new AppError(
        409,
        "ALREADY_REGISTERED",
        "User already has a registration for this event",
      );
    }

    throw error;
  }
}

export async function cancelOwnRegistration(
  eventId: string,
  userId: string,
) {
  return runCapacityTransaction(async (tx) => {
    const event = await tx.event.findUnique({
      where: { id: eventId },
      select: { id: true, title: true },
    });

    if (!event) {
      throw new AppError(404, "EVENT_NOT_FOUND", "Event not found");
    }

    const registration = await tx.registration.findUnique({
      where: {
        eventId_userId: { eventId, userId },
      },
    });

    if (!registration) {
      throw new AppError(
        404,
        "REGISTRATION_NOT_FOUND",
        "Registration not found",
      );
    }

    if (registration.status === "CANCELLED") {
      throw new AppError(
        409,
        "REGISTRATION_ALREADY_CANCELLED",
        "Registration is already cancelled",
      );
    }

    const occupiedSlot =
      registration.status === "REGISTERED" ||
      registration.status === "CHECKED_IN";

    const cancelledRegistration = await tx.registration.update({
      where: { id: registration.id },
      data: {
        status: "CANCELLED",
        cancelledAt: new Date(),
      },
    });

    if (!occupiedSlot) {
      return { registration: cancelledRegistration, promoted: null };
    }

    const firstWaitingRegistration = await tx.registration.findFirst({
      where: {
        eventId,
        status: "WAITING_LIST",
      },
      orderBy: [{ registeredAt: "asc" }, { id: "asc" }],
    });

    if (!firstWaitingRegistration) {
      return { registration: cancelledRegistration, promoted: null };
    }

    const promotedRegistration = await tx.registration.update({
      where: { id: firstWaitingRegistration.id },
      data: { status: "REGISTERED" },
    });

    await tx.notification.create({
      data: {
        recipientId: promotedRegistration.userId,
        eventId,
        type: "WAITLIST_PROMOTED",
        title: "Registration confirmed",
        message: `A slot opened up for ${event.title}; your registration is now confirmed`,
      },
    });

    return {
      registration: cancelledRegistration,
      promoted: promotedRegistration,
    };
  });
}

// Read-only lookup, so no transaction/isolation is needed — unlike
// register/cancel, there is no capacity decision to protect from
// concurrent writers here, only a status to report back.
export async function getMyRegistration(eventId: string, userId: string) {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { id: true },
  });

  if (!event) {
    throw new AppError(404, "EVENT_NOT_FOUND", "Event not found");
  }

  // Intentionally not filtered by status: a CANCELLED row must still be
  // returned (not treated as null) so the frontend can tell "never
  // registered" apart from "registered, then cancelled" — the latter is
  // eligible to re-register onto the same row.
  return prisma.registration.findUnique({
    where: {
      eventId_userId: { eventId, userId },
    },
  });
}

async function requireOrganizer(eventId: string, organizerId: string) {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { organizerId: true },
  });

  if (!event) {
    throw new AppError(404, "EVENT_NOT_FOUND", "Event not found");
  }

  if (event.organizerId !== organizerId) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Only the event organizer can manage registrations",
    );
  }
}

export async function listEventRegistrations(
  eventId: string,
  organizerId: string,
  input: ListRegistrationsQuery,
) {
  await requireOrganizer(eventId, organizerId);

  const where: Prisma.RegistrationWhereInput = {
    eventId,
    ...(input.status ? { status: input.status } : {}),
  };

  const [registrations, totalItems] = await prisma.$transaction([
    prisma.registration.findMany({
      where,
      orderBy: [{ registeredAt: "asc" }, { id: "asc" }],
      skip: (input.page - 1) * input.pageSize,
      take: input.pageSize,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            imageUrl: true,
            work: true,
          },
        },
      },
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

export async function checkInRegistration(
  eventId: string,
  registrationId: string,
  organizerId: string,
) {
  return prisma.$transaction(async (tx) => {
    const event = await tx.event.findUnique({
      where: { id: eventId },
      select: { organizerId: true },
    });

    if (!event) {
      throw new AppError(404, "EVENT_NOT_FOUND", "Event not found");
    }

    if (event.organizerId !== organizerId) {
      throw new AppError(
        403,
        "FORBIDDEN",
        "Only the event organizer can check in participants",
      );
    }

    const registration = await tx.registration.findFirst({
      where: { id: registrationId, eventId },
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    if (!registration) {
      throw new AppError(
        404,
        "REGISTRATION_NOT_FOUND",
        "Registration not found",
      );
    }

    if (registration.status === "CHECKED_IN") {
      return registration;
    }

    if (registration.status !== "REGISTERED") {
      throw new AppError(
        409,
        "INVALID_REGISTRATION_STATUS",
        "Only registered participants can be checked in",
      );
    }

    return tx.registration.update({
      where: { id: registration.id },
      data: {
        status: "CHECKED_IN",
        checkedInAt: new Date(),
      },
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
      },
    });
  });
}
