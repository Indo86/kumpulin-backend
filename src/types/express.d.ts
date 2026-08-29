import type { AuthUser } from "../modules/auth/auth.type.js";

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export {};
