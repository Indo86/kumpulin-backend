import { Router } from "express";
import { loginController, logoutController, meController, registerController } from "./auth.controller.js";
import { authMiddleware } from "./auth.midlleware.js";



const authRouter = Router();

// - POST /auth/register
authRouter.post("/register", registerController);
// - POST /auth/login
authRouter.post("/login", loginController);
// - POST /auth/logout
authRouter.post("/logout", logoutController)
// - GET  /auth/me
authRouter.get("/me", authMiddleware, meController);

export default authRouter;
