import { Router } from "express";
import mongoose from "mongoose";
import { Session } from "../models/Session.js";
import { validateSession } from "../validate.js";
import { asyncHandler } from "../asyncHandler.js";

export const sessionsRouter = Router();

const collation = { locale: "en", strength: 2 };

function serialize(doc) {
  return {
    id: doc._id.toString(),
    subject: doc.subject,
    topic: doc.topic,
    minutes: doc.minutes,
    note: doc.note || null,
    nextTime: doc.nextTime || null,
    mistake: doc.mistake || null,
    mistakeFixed: Boolean(doc.mistakeFixed),
    createdAt: doc.createdAt.toISOString(),
  };
}

function badId(res) {
  return res.status(400).json({ error: "Invalid session id" });
}

sessionsRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const { errors, value } = validateSession(req.body);
    if (errors.length) {
      res.status(400).json({ error: errors[0], details: errors });
      return;
    }
    const session = await Session.create(value);
    res.status(201).json(serialize(session));
  }),
);
