import { createApp } from "../server/src/app.js";
import { connectDb } from "../server/src/db.js";
import { describeDbError, mongoUriShape } from "../server/src/mongoUri.js";

const app = createApp();
let loggedShape = false;

function withApiPrefix(url = "/") {
  const value = url.startsWith("/") ? url : `/${url}`;
  if (value === "/api" || value.startsWith("/api/") || value.startsWith("/api?")) {
    return value;
  }
  return `/api${value}`;
}

export default async function handler(req, res) {
  req.url = withApiPrefix(req.url);
  const rawUri = process.env.MONGO_URI || "";
  const shape = mongoUriShape(rawUri);
  const safeShape = {
    present: shape.present,
    scheme: shape.scheme,
    host: shape.host,
    hasAngle: shape.hasAngle,
    userinfoChanged: shape.userinfoChanged,
  };
  if (!loggedShape) {
    loggedShape = true;
    console.log(`DB_SHAPE ${JSON.stringify(safeShape)}`);
  }
  try {
    await connectDb(rawUri);
  } catch (err) {
    const info = describeDbError(err);
    console.error(
      `DB_DIAG ${JSON.stringify({ ...safeShape, name: info.name, code: info.code, labels: info.labels })}`
    );
    res.status(500).json({ error: "Database error" });
    return;
  }
  return app(req, res);
}
