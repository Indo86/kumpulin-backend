import { Router } from "express";
import { authMiddleware } from "../auth/auth.midlleware.js";
import {
  listNotificationsController,
  markNotificationAsReadController,
} from "./notification.controller.js";

const notificationRouter = Router();

notificationRouter.get("/", authMiddleware, listNotificationsController);
notificationRouter.patch(
  "/:notificationId/read",
  authMiddleware,
  markNotificationAsReadController,
);

export default notificationRouter;
