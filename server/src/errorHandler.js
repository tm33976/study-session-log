export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err instanceof SyntaxError && err.status === 400 && Object.hasOwn(err, "body")) {
    res.status(400).json({ error: "Request body must be valid JSON" });
    return;
  }

  if (err.name === "CastError") {
    res.status(400).json({ error: "Invalid session id" });
    return;
  }

  if (err.name === "ValidationError") {
    const details = Object.values(err.errors).map((item) => item.message);
    res.status(400).json({ error: details[0] || "Validation failed", details });
    return;
  }

  if (/mongo/i.test(err.name || "")) {
    console.error(err);
    res.status(500).json({ error: "Database error" });
    return;
  }

  console.error(err);
  res.status(500).json({ error: "Server error" });
}
