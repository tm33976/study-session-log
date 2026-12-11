import express from "express";
import cors from "cors";
import { sessionsRouter } from "./routes/sessions.js";
import { goalsRouter } from "./routes/goals.js";
import { summaryRouter } from "./routes/summary.js";
import { errorHandler } from "./errorHandler.js";

export function createApp() {
  const app = express();
  app.use(cors());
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
