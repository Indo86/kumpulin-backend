import { Router } from "express";
import { authMiddleware } from "../auth/auth.midlleware.js";
import { createEventAnnouncementController } from "../notifications/notification.controller.js";
import {
  cancelOwnEventController,
  createEventController,
  getEventDetailController,
  getOwnEventDetailController,
  listMyEventsController,
  listPublicEventsController,
  publishOwnEventController,
  updateOwnEventController,
} from "./event.controller.js";

const eventRouter = Router();

eventRouter.get("/", listPublicEventsController);
eventRouter.get("/mine", authMiddleware, listMyEventsController);
eventRouter.post("/", authMiddleware, createEventController);
eventRouter.post("/:eventId/publish", authMiddleware, publishOwnEventController);
eventRouter.post("/:eventId/cancel", authMiddleware, cancelOwnEventController);
eventRouter.post(
  "/:eventId/announcements",
  authMiddleware,
  createEventAnnouncementController,
);
// Organizer-scoped detail — unlike GET /:eventId (public), this is not
// filtered to PUBLISHED/COMPLETED, so an owner can load a DRAFT to edit it.
eventRouter.get("/:eventId/mine", authMiddleware, getOwnEventDetailController);
eventRouter.patch("/:eventId", authMiddleware, updateOwnEventController);
eventRouter.get("/:eventId", getEventDetailController);

export default eventRouter;
