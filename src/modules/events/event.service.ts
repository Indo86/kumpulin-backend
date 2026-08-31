import { Prisma } from "../../generated/prisma/client.js";
import type { RegistrationStatus } from "../../generated/prisma/enums.js";
import { AppError } from "../../lib/app-error.js";
import { prisma } from "../../lib/prisma.js";
import type {
  CreateEventInput,
  ListEventsQuery,
  ListMyEventsQuery,
  UpdateEventInput,
} from "./event.schema.js";

const activeRegistrationStatuses: RegistrationStatus[] = [
  "REGISTERED",
  "CHECKED_IN",
];

const eventInclude = {
  organizer: {
    select: {
      id: true,
      name: true,
      imageUrl: true,
      work: true,
    },
  },
  category: true,
  eventTags: {
    select: {
      tag: true,
    },
  },
  _count: {
    select: {
      registrations: {
        where: {
          status: {
            in: activeRegistrationStatuses,
          },
        },
      },
    },
  },
} satisfies Prisma.EventInclude;

type EventWithRelations = Prisma.EventGetPayload<{
  include: typeof eventInclude;
}>;

function formatEvent(event: EventWithRelations) {
  const { eventTags, _count, ...eventData } = event;

  return {
    ...eventData,
    tags: eventTags.map(({ tag }) => tag),
    registrationCount: _count.registrations,
  };
}

async function validateCategoryAndTags(
  categoryId: string | undefined,
  tagIds: string[] | undefined,
) {
  if (categoryId) {
    const category = await prisma.category.findUnique({
      where: { id: categoryId },
      select: { id: true },
    });

    if (!category) {
      throw new AppError(
        400,
        "INVALID_CATEGORY_ID",
        "Category does not exist",
      );
    }
  }

  if (tagIds && tagIds.length > 0) {
    const tags = await prisma.tag.findMany({
      where: { id: { in: tagIds } },
      select: { id: true },
    });

    if (tags.length !== tagIds.length) {
      throw new AppError(
        400,
        "INVALID_TAG_IDS",
        "One or more tags do not exist",
      );
    }
  }
}

async function findOwnedEvent(eventId: string, organizerId: string) {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      id: true,
      organizerId: true,
      status: true,
      startAt: true,
      endAt: true,
    },
  });

  if (!event) {
    throw new AppError(404, "EVENT_NOT_FOUND", "Event not found");
  }

  if (event.organizerId !== organizerId) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Only the event organizer can perform this action",
    );
  }

  return event;
}

export async function createEvent(
  organizerId: string,
  input: CreateEventInput,
) {
  await validateCategoryAndTags(input.categoryId, input.tagIds);

  const event = await prisma.event.create({
    data: {
      organizer: { connect: { id: organizerId } },
      category: { connect: { id: input.categoryId } },
      title: input.title,
      description: input.description,
      location: input.location,
      startAt: input.startAt,
      endAt: input.endAt,
      capacity: input.capacity,
      imageUrl: input.imageUrl ?? null,
      ...(input.tagIds && input.tagIds.length > 0
        ? {
            eventTags: {
              create: input.tagIds.map((tagId) => ({
                tag: { connect: { id: tagId } },
              })),
            },
          }
        : {}),
    },
    include: eventInclude,
  });

  return formatEvent(event);
}

export async function getEventDetail(eventId: string) {
  const event = await prisma.event.findFirst({
    where: {
      id: eventId,
      status: { in: ["PUBLISHED", "COMPLETED"] },
    },
    include: eventInclude,
  });

  if (!event) {
    throw new AppError(404, "EVENT_NOT_FOUND", "Event not found");
  }

  return formatEvent(event);
}

// Unlike getEventDetail (public), this does not filter by status — an
// organizer must be able to load their own DRAFT/CANCELLED events (e.g. to
// edit a draft), which the public detail endpoint intentionally hides.
export async function getOwnEventDetail(eventId: string, organizerId: string) {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: eventInclude,
  });

  if (!event) {
    throw new AppError(404, "EVENT_NOT_FOUND", "Event not found");
  }

  if (event.organizerId !== organizerId) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Only the event organizer can view this event",
    );
  }

  return formatEvent(event);
}

export async function updateOwnEvent(
  eventId: string,
  organizerId: string,
  input: UpdateEventInput,
) {
  const existingEvent = await findOwnedEvent(eventId, organizerId);

  if (existingEvent.status === "CANCELLED") {
    throw new AppError(
      409,
      "EVENT_NOT_EDITABLE",
      "A cancelled event cannot be updated",
    );
  }

  const finalStartAt = input.startAt ?? existingEvent.startAt;
  const finalEndAt = input.endAt ?? existingEvent.endAt;

  if (finalEndAt <= finalStartAt) {
    throw new AppError(
      400,
      "INVALID_EVENT_DATES",
      "endAt must be after startAt",
    );
  }

  await validateCategoryAndTags(input.categoryId, input.tagIds);

  const event = await prisma.event.update({
    where: { id: eventId },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      ...(input.categoryId !== undefined
        ? { category: { connect: { id: input.categoryId } } }
        : {}),
      ...(input.location !== undefined ? { location: input.location } : {}),
      ...(input.startAt !== undefined ? { startAt: input.startAt } : {}),
      ...(input.endAt !== undefined ? { endAt: input.endAt } : {}),
      ...(input.capacity !== undefined ? { capacity: input.capacity } : {}),
      ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
      ...(input.tagIds !== undefined
        ? {
            eventTags: {
              deleteMany: {},
              create: input.tagIds.map((tagId) => ({
                tag: { connect: { id: tagId } },
              })),
            },
          }
        : {}),
    },
    include: eventInclude,
  });

  return formatEvent(event);
}

export async function publishOwnEvent(
  eventId: string,
  organizerId: string,
) {
  const existingEvent = await findOwnedEvent(eventId, organizerId);

  if (
    existingEvent.status === "CANCELLED" ||
    existingEvent.status === "COMPLETED"
  ) {
    throw new AppError(
      409,
      "EVENT_NOT_PUBLISHABLE",
      "Cancelled or completed events cannot be published",
    );
  }

  const event = await prisma.event.update({
    where: { id: eventId },
    data: { status: "PUBLISHED" },
    include: eventInclude,
  });

  return formatEvent(event);
}

export async function cancelOwnEvent(
  eventId: string,
  organizerId: string,
) {
  const event = await prisma.$transaction(async (tx) => {
    const existingEvent = await tx.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        title: true,
        organizerId: true,
        status: true,
        registrations: {
          where: {
            status: {
              in: ["REGISTERED", "WAITING_LIST", "CHECKED_IN"],
            },
          },
          select: { userId: true },
        },
      },
    });

    if (!existingEvent) {
      throw new AppError(404, "EVENT_NOT_FOUND", "Event not found");
    }

    if (existingEvent.organizerId !== organizerId) {
      throw new AppError(
        403,
        "FORBIDDEN",
        "Only the event organizer can cancel this event",
      );
    }

    if (existingEvent.status === "COMPLETED") {
      throw new AppError(
        409,
        "EVENT_NOT_CANCELLABLE",
        "A completed event cannot be cancelled",
      );
    }

    if (existingEvent.status === "CANCELLED") {
      return tx.event.findUniqueOrThrow({
        where: { id: eventId },
        include: eventInclude,
      });
    }

    const cancelledEvent = await tx.event.update({
      where: { id: eventId },
      data: { status: "CANCELLED" },
      include: eventInclude,
    });

    if (existingEvent.registrations.length > 0) {
      await tx.notification.createMany({
        data: existingEvent.registrations.map(({ userId }) => ({
          recipientId: userId,
          eventId,
          createdByUserId: organizerId,
          type: "EVENT_CANCELLED",
          title: "Event cancelled",
          message: `${existingEvent.title} has been cancelled`,
        })),
      });
    }

    return cancelledEvent;
  });

  return formatEvent(event);
}

export async function listPublicEvents(input: ListEventsQuery) {
  const where: Prisma.EventWhereInput = {
    status: input.status,
    ...(input.q
      ? {
          OR: [
            { title: { contains: input.q, mode: "insensitive" } },
            { description: { contains: input.q, mode: "insensitive" } },
            { location: { contains: input.q, mode: "insensitive" } },
          ],
        }
      : {}),
    ...(input.category ? { category: { slug: input.category } } : {}),
    ...(input.tag
      ? { eventTags: { some: { tag: { slug: input.tag } } } }
      : {}),
  };

  const orderBy: Prisma.EventOrderByWithRelationInput =
    input.sort === "newest"
      ? { createdAt: "desc" }
      : input.sort === "start_desc"
        ? { startAt: "desc" }
        : { startAt: "asc" };

  const [events, totalItems] = await prisma.$transaction([
    prisma.event.findMany({
      where,
      orderBy,
      skip: (input.page - 1) * input.pageSize,
      take: input.pageSize,
      include: eventInclude,
    }),
    prisma.event.count({ where }),
  ]);

  return {
    events: events.map(formatEvent),
    pagination: {
      page: input.page,
      pageSize: input.pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / input.pageSize),
    },
  };
}

export async function listMyEvents(
  organizerId: string,
  input: ListMyEventsQuery,
) {
  const where: Prisma.EventWhereInput = {
    organizerId,
    ...(input.status ? { status: input.status } : {}),
  };

  const [events, totalItems] = await prisma.$transaction([
    prisma.event.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (input.page - 1) * input.pageSize,
      take: input.pageSize,
      include: eventInclude,
    }),
    prisma.event.count({ where }),
  ]);

  return {
    events: events.map(formatEvent),
    pagination: {
      page: input.page,
      pageSize: input.pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / input.pageSize),
    },
  };
}
