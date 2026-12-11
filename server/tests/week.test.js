import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { getWeekRange, goalWeek, hoursFromMinutes, upcomingWeeks, weekChoiceLabel } from "../src/week.js";

describe("Asia/Kolkata week", () => {
  test("runs Monday through Sunday", () => {
    // Friday 11 Dec 2026, 10:00 in Asia/Kolkata.
    const friday = new Date("2026-12-11T04:30:00.000Z");
    const range = getWeekRange(friday);
    assert.equal(range.timezone, "Asia/Kolkata");
    assert.equal(range.weekStartDate, "2026-12-07");
    assert.equal(range.weekEndDate, "2026-12-13");
    assert.equal(range.weekStart.toISOString(), "2026-12-06T18:30:00.000Z");
    assert.equal(range.weekEnd.toISOString(), "2026-12-13T18:30:00.000Z");
  });

  test("keeps Sunday in the same week", () => {
    // Sunday 13 Dec 2026, 23:30 in Asia/Kolkata.
    const sunday = new Date("2026-12-13T18:00:00.000Z");
    const range = getWeekRange(sunday);
    assert.equal(range.weekStartDate, "2026-12-07");
    assert.equal(range.weekEndDate, "2026-12-13");
  });

  test("starts the next week at Monday 00:00", () => {
    // Monday 14 Dec 2026, 00:30 in Asia/Kolkata.
    const monday = new Date("2026-12-13T19:00:00.000Z");
    const range = getWeekRange(monday);
    assert.equal(range.weekStartDate, "2026-12-14");
    assert.equal(range.weekEndDate, "2026-12-20");
  });

  test("labels this week and the following Mondays", () => {
    const friday = new Date("2026-12-11T04:30:00.000Z");
    const weeks = upcomingWeeks(8, friday);
    assert.equal(weeks.length, 8);
    assert.equal(weekChoiceLabel(weeks[0], { current: true }), "This week (7–13 Dec)");
    assert.equal(weekChoiceLabel(weeks[1]), "14–20 Dec");
    assert.equal(weeks[1].weekStartDate, "2026-12-14");
    assert.equal(weekChoiceLabel(weeks[3]), "28 Dec–3 Jan");
    assert.equal(weeks[7].weekStartDate, "2027-01-25");
  });

  test("accepts this Monday or a later one and rejects the past", () => {
    const friday = new Date("2026-12-11T04:30:00.000Z");
    assert.equal(goalWeek("2026-12-07", friday).weekEndDate, "2026-12-13");
    assert.equal(goalWeek("2027-06-07", friday).weekStartDate, "2027-06-07");
    assert.equal(goalWeek("2026-11-30", friday), null);
    assert.equal(goalWeek("2026-12-09", friday), null);
  });

  test("converts minutes to hours", () => {
    assert.equal(hoursFromMinutes(90), 1.5);
    assert.equal(hoursFromMinutes(300), 5);
    assert.equal(hoursFromMinutes(null), null);
  });
});
