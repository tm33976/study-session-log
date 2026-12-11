import { upcomingWeeks } from "./week.js";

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

export function validateSession(body, { partial = false } = {}) {
  if (!isPlainObject(body)) {
    return { errors: ["Request body must be a JSON object"], value: {} };
  }

  const errors = [];
  const value = {};

  requiredString(body, "subject", SUBJECT_MAX, errors, value, partial);
  requiredString(body, "topic", TOPIC_MAX, errors, value, partial);

  if (!partial || Object.hasOwn(body, "minutes")) {
    if (!Object.hasOwn(body, "minutes")) {
      errors.push("minutes is required");
    } else if (!Number.isInteger(body.minutes) || body.minutes < 1 || body.minutes > MINUTES_MAX) {
      errors.push("minutes must be a whole number from 1 to 600");
    } else {
      value.minutes = body.minutes;
    }
  }

  optionalString(body, "note", NOTE_MAX, errors, value);
  optionalString(body, "nextTime", NEXT_TIME_MAX, errors, value);
  optionalString(body, "mistake", MISTAKE_MAX, errors, value);

  if (Object.hasOwn(body, "mistakeFixed")) {
    if (typeof body.mistakeFixed !== "boolean") {
      errors.push("mistakeFixed must be true or false");
    } else {
      value.mistakeFixed = body.mistakeFixed;
    }
  } else if (!partial) {
    value.mistakeFixed = false;
  }

  return { errors, value };
}

export function validateGoal(body) {
  if (!isPlainObject(body)) {
    return { errors: ["Request body must be a JSON object"], value: {} };
  }

  const errors = [];
  const value = {};

  if (typeof body.subject !== "string" || !body.subject.trim()) {
    errors.push("subject is required");
  } else if (body.subject.trim().length > SUBJECT_MAX) {
    errors.push("subject must be 80 characters or fewer");
  } else {
    value.subject = body.subject.trim();
    value.subjectKey = value.subject.toLowerCase();
  }

  if (!Number.isInteger(body.targetMinutes) || body.targetMinutes < 1 || body.targetMinutes > TARGET_MINUTES_MAX) {
    errors.push("targetMinutes must be a whole number from 1 to 10080");
  } else {
    value.targetMinutes = body.targetMinutes;
  }

  const weeks = upcomingWeeks(8);
  const requested = body.weekStart;
  const week =
    requested == null || requested === ""
      ? weeks[0]
      : weeks.find((item) => item.weekStartDate === requested);
  if (!week) {
    errors.push("weekStart must be this week or one of the next 7 weeks");
  } else {
    value.weekStart = week.weekStart;
    value.weekStartDate = week.weekStartDate;
    value.weekEndDate = week.weekEndDate;
    value.timezone = week.timezone;
  }

  return { errors, value };
}

export function subjectKey(subject) {
  return subject.trim().toLowerCase();
}
