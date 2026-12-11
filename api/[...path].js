import { createApp } from "../server/src/app.js";
import { connectDb } from "../server/src/db.js";

const app = createApp();

function withApiPrefix(url = "/") {
  const value = url.startsWith("/") ? url : `/${url}`;
  if (value === "/api" || value.startsWith("/api/") || value.startsWith("/api?")) {
    return value;
  }
  return `/api${value}`;
}

export default async function handler(req, res) {
  req.url = withApiPrefix(req.url);
  try {
    await connectDb(process.env.MONGO_URI);
  } catch (err) {
    console.error("Database error: could not connect to MongoDB.");
    console.error(err.message);
    res.status(500).json({ error: "Database error" });
    return;
  }
  return app(req, res);
}
