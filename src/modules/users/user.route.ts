import { Router } from "express";
import { authMiddleware } from "../auth/auth.midlleware.js";
import {
  getMyStatsController,
  listMyRegistrationsController,
} from "./user.controller.js";

const userRouter = Router();

// Both routes are "/me"-scoped and read exclusively from the session user —
// there is no way to request another user's stats or registrations here.
userRouter.get("/me/stats", authMiddleware, getMyStatsController);
userRouter.get(
  "/me/registrations",
  authMiddleware,
  listMyRegistrationsController,
);

export default userRouter;
