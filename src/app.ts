import cors from "cors"
import express from "express"
import helmet from "helmet"
import { prisma } from "./lib/prisma.js"
import { AppError } from "./lib/app-error.js"
import authRouter from "./modules/auth/auth.route.js"
import eventRouter from "./modules/events/event.route.js"
import registrationRouter from "./modules/registrations/registration.route.js"
import notificationRouter from "./modules/notifications/notification.route.js"
import { categoryRouter, tagRouter } from "./modules/taxonomy/taxonomy.route.js"
import userRouter from "./modules/users/user.route.js"
import { errorMiddleware } from "./middleware/error.middleware.js"
import cookieParser from "cookie-parser"
const app = express()
const allowedOrigins = (process.env.CLIENT_ORIGIN ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter((origin) => origin.length > 0)

app.use(helmet())
app.use(cors({
  credentials: true,
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true)
      return
    }

    callback(new AppError(403, "CORS_ORIGIN_DENIED", "Origin is not allowed"))
  },
}))
app.use(express.json())
app.use(cookieParser())

app.use("/auth", authRouter)
app.use("/events", eventRouter)
app.use("/events", registrationRouter)
app.use("/notifications", notificationRouter)
app.use("/categories", categoryRouter)
app.use("/tags", tagRouter)
app.use("/users", userRouter)

app.get("/health", (_req, res) =>{
  res.status(200).json({
    status: "ok",
    service: "kumpulin-api"
  })
})

app.get("/health/db", async (_req, res) => {
  try{
    await prisma.$queryRaw`SELECT 1`;

    res.status(200).json({
      status: "ok",
      database: "connected",
    });
  } catch (error: unknown) {
    console.error("Database health check failed:", error);

    res.status(503).json({
      status: "error",
      database: "disconnected",
    })
  }
})

app.use((_req, _res, next) => {
  next(new AppError(404, "NOT_FOUND", "Route not found"))
})

app.use(errorMiddleware)


export default app;


