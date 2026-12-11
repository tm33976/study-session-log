import express from "express";
import { errorHandler } from "./errorHandler.js";

export function createApp() {
  const app = express();
  app.use(express.json({ limit: "100kb" }));
  app.use((req, res) => {
    res.status(404).json({ error: "Not found" });
  });
  app.use(errorHandler);
  return app;
}
