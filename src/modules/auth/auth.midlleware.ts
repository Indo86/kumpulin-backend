import type { NextFunction, Request, Response } from "express";
import { getSessionUser } from "./session.service.js";

export async function authMiddleware(req: Request, res: Response, next: NextFunction) {
  // mengambil cookie session
  const token: unknown = req.cookies.session;
  
  //  cookie tidak ada -> 401
  if (typeof token !== "string" || token.length === 0) {
    return res.status(401).json({
      success: false,
      error:{
        code: "UNAUTHORIZED",
        message: "Authentication required"
      },
    })
  }
  // cari session/user
  const user = await getSessionUser(token)

  // session invalid -> 401
  if(!user){
    return res.status(401).json({
      success: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Invalid or expired session",
      }
    })
  }
  // simpan user ke request
  req.user = user;

  next();
  
  // next()
}
