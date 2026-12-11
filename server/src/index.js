import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { connectDb } from "./db.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const uri = process.env.MONGO_URI;
const port = Number(process.env.PORT) || 5000;

if (!uri) {
  console.error("MONGO_URI is required. Copy .env.example to .env and set it.");
  process.exit(1);
}

try {
  await connectDb(uri);
} catch (err) {
  console.error("Database error: could not connect to MongoDB.");
  console.error(err.message);
  process.exit(1);
}

const app = createApp();
app.listen(port, () => {
  console.log(`Study Session Log API listening on http://localhost:${port}`);
});
