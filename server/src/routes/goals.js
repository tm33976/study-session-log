import { Router } from "express";
import { Goal } from "../models/Goal.js";
import { validateGoal } from "../validate.js";
import { hoursFromMinutes } from "../week.js";
import { asyncHandler } from "../asyncHandler.js";

export const goalsRouter = Router();

goalsRouter.put(
  "/",
  asyncHandler(async (req, res) => {
    const { errors, value } = validateGoal(req.body);
    if (errors.length) {
      res.status(400).json({ error: errors[0], details: errors });
      return;
    }

    const update = {
      subject: value.subject,
      subjectKey: value.subjectKey,
      targetMinutes: value.targetMinutes,
      weekStart: value.weekStart,
    };
    const filter = { weekStart: value.weekStart, subjectKey: value.subjectKey };
    let goal;
    try {
      goal = await Goal.findOneAndUpdate(filter, update, {
        returnDocument: "after",
        upsert: true,
        runValidators: true,
      });
    } catch (err) {
      if (err.code !== 11000) throw err;
      goal = await Goal.findOneAndUpdate(filter, update, { returnDocument: "after", runValidators: true });
    }

    res.json({
      subject: goal.subject,
      targetMinutes: goal.targetMinutes,
      targetHours: hoursFromMinutes(goal.targetMinutes),
      timezone: value.timezone,
      weekStart: value.weekStartDate,
      weekEnd: value.weekEndDate,
    });
  }),
);
