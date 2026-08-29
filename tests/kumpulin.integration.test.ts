import assert from "node:assert/strict";
import type { Server } from "node:http";
import { after, before, test } from "node:test";
import app from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";

type ApiError = {
  code: string;
  message: string;
};

type Pagination = {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
};

type ApiBody<T> = {
  success: boolean;
  data?: T;
  error?: ApiError;
  pagination?: Pagination;
};

type EventData = {
  id: string;
  title: string;
  status: string;
  tags: Array<{ id: string; name: string }>;
};

type RegistrationData = {
  id: string;
  userId: string;
  status: string;
};

type NotificationData = {
  id: string;
  type: string;
  isRead: boolean;
};

type RequestOptions = {
  method?: string;
  cookie?: string;
  body?: unknown;
};

const testMarker = "kumpulin-mvp-test";
const password = "StrongPassword123!";

let server: Server;
let baseUrl = "";
let categoryId = "";
let categorySlug = "";
let tagId = "";
let organizerCookie = "";
let participantOneCookie = "";
let participantTwoCookie = "";
let participantThreeCookie = "";
let eventId = "";
let participantTwoRegistrationId = "";

async function cleanupTestData(): Promise<void> {
  await prisma.event.deleteMany({
    where: { title: { startsWith: `[${testMarker}]` } },
  });
  await prisma.category.deleteMany({
    where: { slug: { startsWith: testMarker } },
  });
  await prisma.tag.deleteMany({
    where: { slug: { startsWith: testMarker } },
  });
  await prisma.user.deleteMany({
    where: { email: { startsWith: `${testMarker}-` } },
  });
}

async function request<T>(
  path: string,
  options: RequestOptions = {},
): Promise<{ status: number; body: ApiBody<T>; cookie?: string }> {
  const headers = new Headers();

  if (options.body !== undefined) {
    headers.set("content-type", "application/json");
  }

  if (options.cookie) {
    headers.set("cookie", options.cookie);
  }

  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? "GET",
    headers,
    ...(options.body !== undefined
      ? { body: JSON.stringify(options.body) }
      : {}),
  });
  const body = (await response.json()) as ApiBody<T>;
  const setCookie = response.headers.get("set-cookie");
  const cookie = setCookie?.split(";", 1)[0];

  return {
    status: response.status,
    body,
    ...(cookie ? { cookie } : {}),
  };
}

async function registerAndLogin(
  name: string,
  email: string,
): Promise<string> {
  const registerResponse = await request("/auth/register", {
    method: "POST",
    body: { name, email, password },
  });
  assert.equal(registerResponse.status, 201);

  const loginResponse = await request("/auth/login", {
    method: "POST",
    body: { email, password },
  });
  assert.equal(loginResponse.status, 200);
  assert.ok(loginResponse.cookie);

  return loginResponse.cookie;
}

function requireData<T>(body: ApiBody<T>): T {
  assert.ok(body.data !== undefined);
  return body.data;
}

before(async () => {
  await cleanupTestData();

  const suffix = Date.now().toString();
  const category = await prisma.category.create({
    data: {
      name: `Test Category ${suffix}`,
      slug: `${testMarker}-category-${suffix}`,
    },
  });
  const tag = await prisma.tag.create({
    data: {
      name: `Test Tag ${suffix}`,
      slug: `${testMarker}-tag-${suffix}`,
    },
  });
  categoryId = category.id;
  categorySlug = category.slug;
  tagId = tag.id;

  await new Promise<void>((resolve, reject) => {
    server = app.listen(0, "127.0.0.1", (error?: Error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  baseUrl = `http://127.0.0.1:${address.port}`;

  organizerCookie = await registerAndLogin(
    "Test Organizer",
    `${testMarker}-organizer@example.com`,
  );
  participantOneCookie = await registerAndLogin(
    "Test Participant One",
    `${testMarker}-participant-1@example.com`,
  );
  participantTwoCookie = await registerAndLogin(
    "Test Participant Two",
    `${testMarker}-participant-2@example.com`,
  );
  participantThreeCookie = await registerAndLogin(
    "Test Participant Three",
    `${testMarker}-participant-3@example.com`,
  );
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
  await cleanupTestData();
  await prisma.$disconnect();
});

test("AUTH: invalid login dan protected route ditolak", async () => {
  const invalidLogin = await request("/auth/login", {
    method: "POST",
    body: {
      email: `${testMarker}-organizer@example.com`,
      password: "incorrect-password",
    },
  });
  assert.equal(invalidLogin.status, 401);
  assert.equal(invalidLogin.body.error?.code, "INVALID_CREDENTIALS");

  const protectedResponse = await request("/events", {
    method: "POST",
    body: {},
  });
  assert.equal(protectedResponse.status, 401);
  assert.equal(protectedResponse.body.error?.code, "UNAUTHORIZED");
});

test("EVENT: schema dan reference validation bekerja", async () => {
  const validBody = {
    title: `[${testMarker}] Validation Event`,
    description: "An integration event used to test validation rules.",
    categoryId,
    location: "Jakarta",
    startAt: "2030-01-10T09:00:00.000Z",
    endAt: "2030-01-10T11:00:00.000Z",
    capacity: 10,
    tagIds: [tagId],
  };

  const invalidDate = await request("/events", {
    method: "POST",
    cookie: organizerCookie,
    body: { ...validBody, endAt: "2030-01-10T08:00:00.000Z" },
  });
  assert.equal(invalidDate.status, 400);
  assert.equal(invalidDate.body.error?.code, "VALIDATION_ERROR");

  const invalidCategory = await request("/events", {
    method: "POST",
    cookie: organizerCookie,
    body: {
      ...validBody,
      categoryId: "00000000-0000-4000-8000-000000000001",
    },
  });
  assert.equal(invalidCategory.status, 400);
  assert.equal(invalidCategory.body.error?.code, "INVALID_CATEGORY_ID");

  const invalidTag = await request("/events", {
    method: "POST",
    cookie: organizerCookie,
    body: {
      ...validBody,
      tagIds: ["00000000-0000-4000-8000-000000000002"],
    },
  });
  assert.equal(invalidTag.status, 400);
  assert.equal(invalidTag.body.error?.code, "INVALID_TAG_IDS");
});

test("EVENT: organizer membuat event dan non-owner tidak dapat update", async () => {
  const createResponse = await request<EventData>("/events", {
    method: "POST",
    cookie: organizerCookie,
    body: {
      title: `[${testMarker}] Capacity Event`,
      description: "An integration event used to test the complete MVP flow.",
      categoryId,
      location: "Bandung",
      startAt: "2030-02-10T09:00:00.000Z",
      endAt: "2030-02-10T11:00:00.000Z",
      capacity: 1,
      tagIds: [tagId],
    },
  });
  assert.equal(createResponse.status, 201);
  const event = requireData(createResponse.body);
  assert.equal(event.status, "DRAFT");
  assert.equal(event.tags.length, 1);
  eventId = event.id;

  const nonOwnerUpdate = await request(`/events/${eventId}`, {
    method: "PATCH",
    cookie: participantOneCookie,
    body: { title: `[${testMarker}] Unauthorized Update` },
  });
  assert.equal(nonOwnerUpdate.status, 403);
  assert.equal(nonOwnerUpdate.body.error?.code, "FORBIDDEN");

  const publishResponse = await request<EventData>(
    `/events/${eventId}/publish`,
    { method: "POST", cookie: organizerCookie },
  );
  assert.equal(publishResponse.status, 200);
  assert.equal(requireData(publishResponse.body).status, "PUBLISHED");
});

test("DISCOVERY: public list dan owner list memiliki visibility yang tepat", async () => {
  const publicResponse = await request<EventData[]>(
    `/events?category=${encodeURIComponent(categorySlug)}`,
  );
  assert.equal(publicResponse.status, 200);
  assert.ok(
    requireData(publicResponse.body).some((event) => event.id === eventId),
  );

  const detailResponse = await request<EventData>(`/events/${eventId}`);
  assert.equal(detailResponse.status, 200);
  assert.equal(requireData(detailResponse.body).id, eventId);

  const mineResponse = await request<EventData[]>("/events/mine", {
    cookie: organizerCookie,
  });
  assert.equal(mineResponse.status, 200);
  assert.ok(requireData(mineResponse.body).some((event) => event.id === eventId));
});

test("REGISTRATION: capacity, waiting list, duplicate, dan organizer rule", async () => {
  const firstRegistration = await request<RegistrationData>(
    `/events/${eventId}/register`,
    { method: "POST", cookie: participantOneCookie },
  );
  assert.equal(firstRegistration.status, 201);
  assert.equal(requireData(firstRegistration.body).status, "REGISTERED");

  const secondRegistration = await request<RegistrationData>(
    `/events/${eventId}/register`,
    { method: "POST", cookie: participantTwoCookie },
  );
  assert.equal(secondRegistration.status, 201);
  const second = requireData(secondRegistration.body);
  assert.equal(second.status, "WAITING_LIST");
  participantTwoRegistrationId = second.id;

  const thirdRegistration = await request<RegistrationData>(
    `/events/${eventId}/register`,
    { method: "POST", cookie: participantThreeCookie },
  );
  assert.equal(thirdRegistration.status, 201);
  assert.equal(requireData(thirdRegistration.body).status, "WAITING_LIST");

  const duplicateRegistration = await request(`/events/${eventId}/register`, {
    method: "POST",
    cookie: participantOneCookie,
  });
  assert.equal(duplicateRegistration.status, 409);
  assert.equal(duplicateRegistration.body.error?.code, "ALREADY_REGISTERED");

  const organizerRegistration = await request(`/events/${eventId}/register`, {
    method: "POST",
    cookie: organizerCookie,
  });
  assert.equal(organizerRegistration.status, 409);
  assert.equal(
    organizerRegistration.body.error?.code,
    "ORGANIZER_CANNOT_REGISTER",
  );
});

test("WAITING LIST: cancellation mempromosikan peserta terdepan dan memberi notification", async () => {
  const cancellation = await request<{
    registration: RegistrationData;
    promoted: RegistrationData | null;
  }>(`/events/${eventId}/registration/cancel`, {
    method: "POST",
    cookie: participantOneCookie,
  });
  assert.equal(cancellation.status, 200);
  const cancellationData = requireData(cancellation.body);
  assert.equal(cancellationData.registration.status, "CANCELLED");
  assert.equal(cancellationData.promoted?.id, participantTwoRegistrationId);
  assert.equal(cancellationData.promoted?.status, "REGISTERED");

  const notifications = await request<NotificationData[]>("/notifications", {
    cookie: participantTwoCookie,
  });
  assert.equal(notifications.status, 200);
  assert.ok(
    requireData(notifications.body).some(
      (notification) => notification.type === "WAITLIST_PROMOTED",
    ),
  );

  const reRegistration = await request<RegistrationData>(
    `/events/${eventId}/register`,
    { method: "POST", cookie: participantOneCookie },
  );
  assert.equal(reRegistration.status, 201);
  assert.equal(requireData(reRegistration.body).status, "WAITING_LIST");
});

test("CHECK-IN: hanya organizer dapat check-in dan repeated request idempotent", async () => {
  const nonOwnerCheckIn = await request(
    `/events/${eventId}/registrations/${participantTwoRegistrationId}/check-in`,
    { method: "POST", cookie: participantOneCookie },
  );
  assert.equal(nonOwnerCheckIn.status, 403);

  const checkIn = await request<RegistrationData>(
    `/events/${eventId}/registrations/${participantTwoRegistrationId}/check-in`,
    { method: "POST", cookie: organizerCookie },
  );
  assert.equal(checkIn.status, 200);
  assert.equal(requireData(checkIn.body).status, "CHECKED_IN");

  const repeatedCheckIn = await request<RegistrationData>(
    `/events/${eventId}/registrations/${participantTwoRegistrationId}/check-in`,
    { method: "POST", cookie: organizerCookie },
  );
  assert.equal(repeatedCheckIn.status, 200);
  assert.equal(requireData(repeatedCheckIn.body).status, "CHECKED_IN");
});

test("NOTIFICATION: user tidak dapat membaca notification milik user lain", async () => {
  const notifications = await request<NotificationData[]>("/notifications", {
    cookie: participantTwoCookie,
  });
  const notification = requireData(notifications.body)[0];
  assert.ok(notification);

  const foreignUpdate = await request(
    `/notifications/${notification.id}/read`,
    { method: "PATCH", cookie: participantOneCookie },
  );
  assert.equal(foreignUpdate.status, 404);
  assert.equal(foreignUpdate.body.error?.code, "NOTIFICATION_NOT_FOUND");

  const ownUpdate = await request<NotificationData>(
    `/notifications/${notification.id}/read`,
    { method: "PATCH", cookie: participantTwoCookie },
  );
  assert.equal(ownUpdate.status, 200);
  assert.equal(requireData(ownUpdate.body).isRead, true);
});

test("MANAGEMENT: organizer melihat peserta dan mengirim announcement", async () => {
  const registrations = await request<RegistrationData[]>(
    `/events/${eventId}/registrations`,
    { cookie: organizerCookie },
  );
  assert.equal(registrations.status, 200);
  assert.equal(requireData(registrations.body).length, 3);

  const announcement = await request<{ recipientCount: number }>(
    `/events/${eventId}/announcements`,
    {
      method: "POST",
      cookie: organizerCookie,
      body: {
        title: "Venue update",
        message: "Please arrive fifteen minutes before the event starts.",
      },
    },
  );
  assert.equal(announcement.status, 201);
  assert.equal(requireData(announcement.body).recipientCount, 3);
});

test("EVENT CANCELLATION: hanya organizer dapat cancel dan peserta mendapat notification", async () => {
  const nonOwnerCancellation = await request(`/events/${eventId}/cancel`, {
    method: "POST",
    cookie: participantOneCookie,
  });
  assert.equal(nonOwnerCancellation.status, 403);

  const cancellation = await request<EventData>(`/events/${eventId}/cancel`, {
    method: "POST",
    cookie: organizerCookie,
  });
  assert.equal(cancellation.status, 200);
  assert.equal(requireData(cancellation.body).status, "CANCELLED");

  const notifications = await request<NotificationData[]>("/notifications", {
    cookie: participantTwoCookie,
  });
  assert.ok(
    requireData(notifications.body).some(
      (notification) => notification.type === "EVENT_CANCELLED",
    ),
  );
});
