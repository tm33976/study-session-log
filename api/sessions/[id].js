import handler from "../[...path].js";

// Vercel does not send /api/sessions/:id to the catch-all function.
// This file is the route DELETE and PATCH use.
export default function sessionById(req, res) {
  const raw = typeof req.url === "string" ? req.url : "/";
  const fromQuery = req.query?.id;
  const fromPath = raw.match(/\/sessions\/([^/?]+)/);
  const id = fromQuery || (fromPath ? decodeURIComponent(fromPath[1]) : "");
  const query = raw.includes("?") ? raw.slice(raw.indexOf("?")) : "";
  if (id) req.url = `/api/sessions/${id}${query}`;
  return handler(req, res);
}
