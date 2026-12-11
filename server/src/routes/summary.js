import { Router } from "express";
import { Session } from "../models/Session.js";
import { Goal } from "../models/Goal.js";
import { subjectKey } from "../validate.js";
import { getWeekRange, hoursFromMinutes } from "../week.js";
import { asyncHandler } from "../asyncHandler.js";

export const summaryRouter = Router();

const collation = { locale: "en", strength: 2 };

function blankRow(subject) {
  return {
    subject,
    minutesLogged: 0,
    targetMinutes: null,
  };
}

summaryRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    let subjectFilter = "";
    if (req.query.subject !== undefined && req.query.subject !== "") {
      if (typeof req.query.subject !== "string") {
        res.status(400).json({ error: "subject must be a string" });
        return;
      }
      subjectFilter = req.query.subject.trim();
      if (subjectFilter.length > 80) {
        res.status(400).json({ error: "subject must be 80 characters or fewer" });
        return;
      }
    }

    const week = getWeekRange();
    const sessionFilter = {
      createdAt: { $gte: week.weekStart, $lt: week.weekEnd },
    };
    const goalFilter = { weekStart: week.weekStart };
    if (subjectFilter) {
      sessionFilter.subject = subjectFilter;
      goalFilter.subject = subjectFilter;
    }

    const [sessions, goals] = await Promise.all([
      Session.find(sessionFilter).collation(collation),
      Goal.find(goalFilter).collation(collation),
    ]);

    const rows = new Map();
    const ensure = (subject) => {
      const key = subjectKey(subject);
      if (!rows.has(key)) rows.set(key, blankRow(subject));
      return rows.get(key);
    };

    for (const session of sessions) {
      const row = ensure(session.subject);
      row.minutesLogged += session.minutes;
    }
    for (const goal of goals) {
      const row = ensure(goal.subject);
      row.subject = goal.subject;
      row.targetMinutes = goal.targetMinutes;
    }
    if (subjectFilter && rows.size === 0) {
      ensure(subjectFilter);
    }

    const bySubject = [...rows.values()]
      .map((row) => ({
        ...row,
        hoursLogged: hoursFromMinutes(row.minutesLogged),
        targetHours: hoursFromMinutes(row.targetMinutes),
      }))
      .sort((a, b) => a.subject.localeCompare(b.subject));

    const minutesLogged = bySubject.reduce((sum, row) => sum + row.minutesLogged, 0);
    const goalsSet = bySubject.filter((row) => row.targetMinutes != null);
    const targetMinutes = goalsSet.length
      ? goalsSet.reduce((sum, row) => sum + row.targetMinutes, 0)
      : null;

    res.json({
      timezone: week.timezone,
      weekStart: week.weekStartDate,
      weekEnd: week.weekEndDate,
      subject: subjectFilter || null,
      minutesLogged,
      targetMinutes,
      hoursLogged: hoursFromMinutes(minutesLogged),
      targetHours: hoursFromMinutes(targetMinutes),
      bySubject,
    });
  }),
);
