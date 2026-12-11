import express from "express";
import cors from "cors";
import { sessionsRouter } from "./routes/sessions.js";
import { goalsRouter } from "./routes/goals.js";
import { summaryRouter } from "./routes/summary.js";
import { errorHandler } from "./errorHandler.js";

function clientCors(req, res, next) {
  const origin = process.env.CLIENT_ORIGIN?.trim().replace(/\/$/, "");
  const middleware = origin ? cors({ origin }) : cors();
  return middleware(req, res, next);
}

export function createApp() {
  const app = express();
  app.set("etag", false);
  app.use((req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    next();
  });
  app.use(clientCors);
  app.use(express.json({ limit: "100kb" }));
  app.use("/api/sessions", sessionsRouter);
  app.use("/api/goals", goalsRouter);
  app.use("/api/summary", summaryRouter);
  app.use((req, res) => {
    res.status(404).json({ error: "Not found" });
  });
  app.use(errorHandler);
  return app;
}
