import type { Request, Response } from "express";
import { registerSchema } from "./auth.schema.js";
import { loginSchema } from "./auth.schema.js";
import { registerUser } from "./auth.service.js";
import { loginUser } from "./auth.service.js";
import { AppError } from "../../lib/app-error.js";
import { createSession, deleteSession } from "./session.service.js";

export async function registerController(req:Request, res: Response) {
  // validasi req body
  const input = registerSchema.parse(req.body)
  // panggil register
  const user = await registerUser(input)
  // return response 
  return res.status(201).json({
    success: true,
    data: user,
  })
}

export async function loginController(req:Request, res: Response) {
  const input = loginSchema.parse(req.body)

  const user = await loginUser(input)
  const session = await createSession(user.id);

  res.cookie("session", session.token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    expires: session.expiresAt,
    path: "/"
  })

  return res.status(200).json({
    success: true,
    data: user,
  })
}

export async function meController(req: Request, res: Response) {
  if (!req.user) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required");
  }

  return res.status(200).json({
    success: true,
    data: req.user,
  })
}

export async function logoutController(
  req: Request,
  res: Response,
) {
  const token: unknown = req.cookies.session;

  if (typeof token === "string" && token.length > 0) {
    await deleteSession(token);
  }

  res.clearCookie("session", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });

  return res.status(200).json({
    success: true,
    message: "Logged out successfully",
  });
}
