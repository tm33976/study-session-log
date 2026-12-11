import mongoose from "mongoose";
import { normalizeMongoUri } from "./mongoUri.js";

let connecting;

// Local runs keep one process. A warm Vercel instance reuses this connection.
// Mongoose's default pool fits that, so this does not set a custom pool size.
export function connectDb(uri) {
  const normalized = normalizeMongoUri(uri);
  if (!normalized) {
    return Promise.reject(new Error("MONGO_URI is required"));
  }
  if (mongoose.connection.readyState === 1) {
    return Promise.resolve(mongoose.connection);
  }
  if (!connecting) {
    mongoose.set("strictQuery", true);
    // Fail a request when MongoDB is down instead of queueing it.
    mongoose.set("bufferCommands", false);
    connecting = mongoose
      .connect(normalized, { serverSelectionTimeoutMS: 20000 })
      .then(() => mongoose.connection)
      .catch((err) => {
        connecting = undefined;
        throw err;
      });
  }
  return connecting;
}
