import { useState } from "react";
import {
  getWeekRange,
  goalWeek,
  monthTitle,
  weekChoiceLabel,
  weekForCalendarDate,
} from "../../server/src/week.js";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function ymd(year, month, day) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function monthCells(year, month) {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const lead = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= days; day += 1) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

function shiftMonth(year, month, delta) {
  const next = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: next.getUTCFullYear(), month: next.getUTCMonth() + 1 };
}

export default function WeekCalendar({ value, onChange }) {
  const current = getWeekRange();
  const selected = goalWeek(value) || current;
  const initial = selected.weekStartDate.split("-").map(Number);
  const [visible, setVisible] = useState({ year: initial[0], month: initial[1] });
  const earliest = current.weekStartDate.split("-").map(Number);
  const atEarliest = visible.year < earliest[0] || (visible.year === earliest[0] && visible.month <= earliest[1]);
  const label = weekChoiceLabel(selected, { current: selected.weekStartDate === current.weekStartDate });

  function show(delta) {
    setVisible((month) => shiftMonth(month.year, month.month, delta));
  }

  return (
    <div className="calendar">
      <div className="calendar-head">
        <button type="button" className="ghost" onClick={() => show(-1)} disabled={atEarliest} aria-label="Previous month">
          Prev
        </button>
        <strong>{monthTitle(visible.year, visible.month)}</strong>
        <button type="button" className="ghost" onClick={() => show(1)} aria-label="Next month">
          Next
        </button>
      </div>
      <div className="calendar-grid" role="grid" aria-label="Choose a week">
        {WEEKDAYS.map((day) => (
          <span key={day} className="calendar-dow">
            {day}
          </span>
        ))}
        {monthCells(visible.year, visible.month).map((day, index) => {
          if (!day) return <span key={`empty-${index}`} />;
          const date = ymd(visible.year, visible.month, day);
          const week = weekForCalendarDate(date);
          const allowed = week && goalWeek(week.weekStartDate);
          const chosen = allowed && week.weekStartDate === selected.weekStartDate;
          return (
            <button
              key={date}
              type="button"
              className="day"
              disabled={!allowed}
              data-selected={chosen ? "true" : "false"}
              aria-pressed={chosen}
              aria-label={allowed ? `${date}, ${weekChoiceLabel(week)}` : date}
              onClick={() => {
                if (allowed) onChange(week.weekStartDate);
              }}
            >
              {day}
            </button>
          );
        })}
      </div>
      <p className="calendar-range">{label}</p>
    </div>
  );
}
