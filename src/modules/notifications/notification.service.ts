import { Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../../lib/app-error.js";
import { prisma } from "../../lib/prisma.js";
import type {
  CreateAnnouncementInput,
  ListNotificationsQuery,
} from "./notification.schema.js";

const notificationInclude = {
  event: {
    select: {
      id: true,
      title: true,
      status: true,
      startAt: true,
      imageUrl: true,
    },
  },
  createdByUser: {
    select: {
      id: true,
      name: true,
      imageUrl: true,
    },
  },
} satisfies Prisma.NotificationInclude;

export async function listNotifications(
  userId: string,
  input: ListNotificationsQuery,
) {
  const where: Prisma.NotificationWhereInput = {
    recipientId: userId,
    ...(input.isRead !== undefined ? { isRead: input.isRead } : {}),
  };

  const [notifications, totalItems] = await prisma.$transaction([
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (input.page - 1) * input.pageSize,
      take: input.pageSize,
      include: notificationInclude,
    }),
    prisma.notification.count({ where }),
  ]);

  return {
    notifications,
    pagination: {
      page: input.page,
      pageSize: input.pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / input.pageSize),
    },
  };
}

export async function markNotificationAsRead(
  notificationId: string,
  userId: string,
) {
  const result = await prisma.notification.updateMany({
    where: {
      id: notificationId,
      recipientId: userId,
    },
    data: { isRead: true },
  });

  if (result.count === 0) {
    throw new AppError(
      404,
      "NOTIFICATION_NOT_FOUND",
      "Notification not found",
    );
  }

  return prisma.notification.findUniqueOrThrow({
    where: { id: notificationId },
    include: notificationInclude,
  });
}

export async function createEventAnnouncement(
  eventId: string,
  organizerId: string,
  input: CreateAnnouncementInput,
) {
  return prisma.$transaction(async (tx) => {
    const event = await tx.event.findUnique({
      where: { id: eventId },
      select: {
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

    if (!event) {
      throw new AppError(404, "EVENT_NOT_FOUND", "Event not found");
    }

    if (event.organizerId !== organizerId) {
      throw new AppError(
        403,
        "FORBIDDEN",
        "Only the event organizer can send announcements",
      );
    }

    if (event.status === "CANCELLED") {
      throw new AppError(
        409,
        "EVENT_CANCELLED",
        "Announcements cannot be sent for a cancelled event",
      );
    }

    if (event.registrations.length === 0) {
      return { recipientCount: 0 };
    }

    const result = await tx.notification.createMany({
      data: event.registrations.map(({ userId }) => ({
        recipientId: userId,
        eventId,
        createdByUserId: organizerId,
        type: "EVENT_ANNOUNCEMENT",
        title: input.title,
        message: input.message,
      })),
    });

    return { recipientCount: result.count };
  });
}
