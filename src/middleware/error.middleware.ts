import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { AppError } from "../lib/app-error.js";


export function errorMiddleware(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
){
  if(error instanceof ZodError){
    return res.status(400).json({
      success: false,
      error:{
        code: "VALIDATION_ERROR",
        message: "Invalid request data",
        details: error.issues.map((issue)=>(
        {
          field: issue.path.join("."),
          message: issue.message,
        })
      )
      }
    })
  }

  if(error instanceof AppError){
    return res.status(error.statusCode).json({
      success: false,
      error: {
        code: error.code,
        message: error.message,
      }
    })
  }

  if (
    error instanceof SyntaxError &&
    "status" in error &&
    error.status === 400
  ) {
    return res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid JSON body",
      },
    });
  }

  console.error("Unhandled error:", error);

  return res.status(500).json({
    success:false,
    error:{
      code: "INTERNAL_SERVER_ERROR",
      message: "Internal server error",
    },
  });
}
