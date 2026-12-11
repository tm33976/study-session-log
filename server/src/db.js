import mongoose from "mongoose";

let connecting;

// Local runs keep one process. A warm Vercel instance reuses this connection.
// Mongoose's default pool fits that, so this does not set a custom pool size.
export function connectDb(uri) {
  if (!uri) {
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
      .connect(uri)
      .then(() => mongoose.connection)
      .catch((err) => {
        connecting = undefined;
        throw err;
      });
  }
  return connecting;
}
