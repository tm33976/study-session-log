// Shapes and normalizes a MongoDB URI without exposing the user or password.

function encodeUserinfo(value) {
  try {
    return encodeURIComponent(decodeURIComponent(value));
  } catch {
    return encodeURIComponent(value);
  }
}

export function normalizeMongoUri(uri) {
  if (!uri) return uri;
  const schemeEnd = uri.indexOf("://");
  if (schemeEnd < 0) return uri;
  const scheme = uri.slice(0, schemeEnd + 3);
  const after = uri.slice(schemeEnd + 3);
  const at = after.lastIndexOf("@");
  if (at < 0) return uri;
  const userinfo = after.slice(0, at);
  const hostAndRest = after.slice(at + 1);
  const colon = userinfo.indexOf(":");
  if (colon < 0) return uri;
  const user = encodeUserinfo(userinfo.slice(0, colon));
  const pass = encodeUserinfo(userinfo.slice(colon + 1));
  return `${scheme}${user}:${pass}@${hostAndRest}`;
}

export function mongoUriShape(uri = "") {
  const shape = {
    present: Boolean(uri),
    scheme: "other",
    host: "",
    database: "(none)",
    hasAngle: uri.includes("<") || uri.includes(">"),
    userinfoChanged: false,
  };
  if (uri.startsWith("mongodb+srv://")) shape.scheme = "mongodb+srv";
  else if (uri.startsWith("mongodb://")) shape.scheme = "mongodb";

  const normalized = normalizeMongoUri(uri);
  shape.userinfoChanged = Boolean(uri) && normalized !== uri;

  try {
    const parsed = new URL(
      normalized.replace(/^mongodb\+srv:\/\//, "https://").replace(/^mongodb:\/\//, "http://")
    );
    shape.host = parsed.hostname;
    const name = decodeURIComponent(parsed.pathname.replace(/^\//, "").split("/")[0] || "");
    shape.database = name || "(none)";
  } catch {
    shape.host = "(unparsed)";
    shape.database = "(unparsed)";
  }
  return shape;
}

export function describeDbError(err) {
  const raw = String(err?.message || "");
  const labels = [];
  if (/whitelist|whitelisted|ip address/i.test(raw)) labels.push("ip-allowlist");
  if (/bad auth|authentication failed/i.test(raw)) labels.push("auth-failed");
  if (/ENOTFOUND/.test(raw)) labels.push("dns-enotfound");
  if (/querySrv|EAI_AGAIN/.test(raw)) labels.push("srv-lookup");
  if (/unescaped/i.test(raw)) labels.push("unescaped-characters");
  if (/ECONNREFUSED|ETIMEDOUT|server selection|timed out/i.test(raw)) labels.push("network");
  if (err?.name === "MongoParseError" || /invalid scheme/i.test(raw)) labels.push("parse-error");

  const detail = raw
    .replace(/mongodb(?:\+srv)?:\/\/\S+/gi, "mongodb://<redacted>")
    .replace(/[^\s/:]*:[^\s@]*@/g, "<redacted>@")
    .slice(0, 240);

  return {
    name: err?.name || "Error",
    code: err?.code ?? "",
    labels,
    detail,
  };
}
