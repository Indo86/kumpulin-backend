import { Router } from "express";
import { authMiddleware } from "../auth/auth.midlleware.js";
import {
  cancelOwnRegistrationController,
  checkInRegistrationController,
  getMyRegistrationController,
  listEventRegistrationsController,
  registerForEventController,
} from "./registration.controller.js";

const registrationRouter = Router();

registrationRouter.post(
  "/:eventId/register",
  authMiddleware,
  registerForEventController,
);
registrationRouter.post(
  "/:eventId/registration/cancel",
  authMiddleware,
  cancelOwnRegistrationController,
);
registrationRouter.get(
  "/:eventId/registration/me",
  authMiddleware,
  getMyRegistrationController,
);
registrationRouter.get(
  "/:eventId/registrations",
  authMiddleware,
  listEventRegistrationsController,
);
registrationRouter.post(
  "/:eventId/registrations/:registrationId/check-in",
  authMiddleware,
  checkInRegistrationController,
);

export default registrationRouter;
