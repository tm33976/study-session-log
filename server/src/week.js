const TIMEZONE = "Asia/Kolkata";
const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

const WEEKDAY_INDEX = {
  Mon: 0,
  Tue: 1,
  Wed: 2,
  Thu: 3,
  Fri: 4,
  Sat: 5,
  Sun: 6,
};

function kolkataCalendar(date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  }).formatToParts(date);
  const get = (type) => parts.find((part) => part.type === type)?.value;
  const weekday = get("weekday");
  if (!Object.hasOwn(WEEKDAY_INDEX, weekday)) {
    throw new Error(`Could not read the weekday in ${TIMEZONE}`);
  }
  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    weekday,
  };
}

function shiftCalendar(calendar, deltaDays) {
  const shifted = new Date(Date.UTC(calendar.year, calendar.month - 1, calendar.day + deltaDays));
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
}

function formatYmd({ year, month, day }) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

// Midnight in Asia/Kolkata for a calendar date, as a UTC instant.
function kolkataMidnightUtc(calendar) {
  return new Date(Date.UTC(calendar.year, calendar.month - 1, calendar.day) - IST_OFFSET_MS);
}

// Monday 00:00 through the next Monday 00:00, Asia/Kolkata.
export function getWeekRange(date = new Date()) {
  const today = kolkataCalendar(date);
  const monday = shiftCalendar(today, -WEEKDAY_INDEX[today.weekday]);
  const nextMonday = shiftCalendar(monday, 7);
  const sunday = shiftCalendar(nextMonday, -1);
  return {
    timezone: TIMEZONE,
    weekStart: kolkataMidnightUtc(monday),
    weekEnd: kolkataMidnightUtc(nextMonday),
    weekStartDate: formatYmd(monday),
    weekEndDate: formatYmd(sunday),
  };
}

export function hoursFromMinutes(minutes) {
  if (minutes == null) return null;
  return Math.round((minutes / 60) * 10) / 10;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parseYmd(ymd) {
  const [year, month, day] = ymd.split("-").map(Number);
  return { year, month, day };
}

// This week plus the following weeks, Monday–Sunday in Asia/Kolkata.
export function upcomingWeeks(count = 8, date = new Date()) {
  const weeks = [];
  let instant = date;
  for (let index = 0; index < count; index += 1) {
    const range = getWeekRange(instant);
    weeks.push(range);
    instant = new Date(range.weekEnd.getTime());
  }
  return weeks;
}

export function weekChoiceLabel(range, { current = false } = {}) {
  const start = parseYmd(range.weekStartDate);
  const end = parseYmd(range.weekEndDate);
  const span =
    start.month === end.month
      ? `${start.day}–${end.day} ${MONTHS[end.month - 1]}`
      : `${start.day} ${MONTHS[start.month - 1]}–${end.day} ${MONTHS[end.month - 1]}`;
  return current ? `This week (${span})` : span;
}

export function monthTitle(year, month) {
  return `${MONTHS[month - 1]} ${year}`;
}

// The Asia/Kolkata week that contains this calendar date.
export function weekForCalendarDate(ymd) {
  if (typeof ymd !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const { year, month, day } = parseYmd(ymd);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const probe = new Date(Date.UTC(year, month - 1, day) - IST_OFFSET_MS + 12 * 60 * 60 * 1000);
  const seen = kolkataCalendar(probe);
  if (formatYmd(seen) !== ymd) return null;
  return getWeekRange(probe);
}

// A Monday that is this week or later. Past weeks and non-Mondays are rejected.
export function goalWeek(weekStartDate, now = new Date()) {
  const range = weekForCalendarDate(weekStartDate);
  if (!range || range.weekStartDate !== weekStartDate) return null;
  const current = getWeekRange(now);
  if (range.weekStart.getTime() < current.weekStart.getTime()) return null;
  return range;
}
