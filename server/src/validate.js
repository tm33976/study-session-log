const SUBJECT_MAX = 80;
const TOPIC_MAX = 160;
const NOTE_MAX = 2000;
const NEXT_TIME_MAX = 300;
const MISTAKE_MAX = 500;
const MINUTES_MAX = 600;
const TARGET_MINUTES_MAX = 10080;

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function optionalString(body, key, max, errors, value) {
  if (!Object.hasOwn(body, key) || body[key] == null) {
    if (Object.hasOwn(body, key)) value[key] = "";
    return;
  }
  if (typeof body[key] !== "string") {
    errors.push(`${key} must be a string`);
    return;
  }
  const trimmed = body[key].trim();
  if (trimmed.length > max) {
    errors.push(`${key} must be ${max} characters or fewer`);
    return;
  }
  value[key] = trimmed;
}

function requiredString(body, key, max, errors, value, partial) {
  const present = Object.hasOwn(body, key);
  if (!present) {
    if (!partial) errors.push(`${key} is required`);
    return;
  }
  if (typeof body[key] !== "string" || !body[key].trim()) {
    errors.push(`${key} is required`);
    return;
  }
  const trimmed = body[key].trim();
  if (trimmed.length > max) {
    errors.push(`${key} must be ${max} characters or fewer`);
    return;
  }
  value[key] = trimmed;
}
