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

sessionsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.subject !== undefined) {
      if (typeof req.query.subject !== "string") {
        res.status(400).json({ error: "subject must be a string" });
        return;
      }
      const subject = req.query.subject.trim();
      if (subject.length > 80) {
        res.status(400).json({ error: "subject must be 80 characters or fewer" });
        return;
      }
      if (subject) filter.subject = subject;
    }

    const docs = await Session.find(filter).collation(collation).sort({ createdAt: -1, _id: -1 });
    res.json(docs.map(serialize));
  }),
);

sessionsRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      badId(res);
      return;
    }
    const { errors, value } = validateSession(req.body, { partial: true });
    if (errors.length) {
      res.status(400).json({ error: errors[0], details: errors });
      return;
    }
    if (Object.keys(value).length === 0) {
      res.status(400).json({ error: "No fields to update" });
      return;
    }
    const doc = await Session.findByIdAndUpdate(req.params.id, value, {
      returnDocument: "after",
      runValidators: true,
    });
    if (!doc) {
      res.status(404).json({ error: "Session not found" });
      return;
    }
    res.json(serialize(doc));
  }),
);

sessionsRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      badId(res);
      return;
    }
    const doc = await Session.findByIdAndDelete(req.params.id);
    if (!doc) {
      res.status(404).json({ error: "Session not found" });
      return;
    }
    res.json({ message: "Session deleted" });
  }),
);
