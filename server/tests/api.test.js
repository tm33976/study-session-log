import assert from "node:assert/strict";
import { after, before, beforeEach, describe, test } from "node:test";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { createApp } from "../src/app.js";
import { errorHandler } from "../src/errorHandler.js";
import { Session } from "../src/models/Session.js";
import { Goal } from "../src/models/Goal.js";
import { getWeekRange, upcomingWeeks } from "../src/week.js";

const app = createApp();
let mongo;

function payload(overrides = {}) {
  return {
    subject: "Physics",
    topic: "Newton's laws",
    minutes: 45,
    note: "Chapter 3 examples",
    nextTime: "Try the pulley problems",
    mistake: "Forgot the normal force",
    mistakeFixed: false,
    ...overrides,
  };
}

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await Promise.all([Session.init(), Goal.init()]);
});

after(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

beforeEach(async () => {
  await Promise.all([Session.deleteMany({}), Goal.deleteMany({})]);
});

describe("cors", () => {
  test("allows the configured client origin", async () => {
    process.env.CLIENT_ORIGIN = "https://study.example/";
    try {
      const allowed = await request(app).get("/api/sessions").set("Origin", "https://study.example");
      assert.equal(allowed.status, 200);
      assert.equal(allowed.headers["access-control-allow-origin"], "https://study.example");

      const other = await request(app).get("/api/sessions").set("Origin", "https://other.example");
      assert.equal(other.status, 200);
      assert.equal(other.headers["access-control-allow-origin"], "https://study.example");
    } finally {
      delete process.env.CLIENT_ORIGIN;
    }
  });
});

describe("request body", () => {
  test("rejects invalid JSON from the platform parser", () => {
    const err = new Error("Invalid JSON");
    err.statusCode = 400;
    let status;
    let body;
    const res = {
      headersSent: false,
      status(code) {
        status = code;
        return this;
      },
      json(payload) {
        body = payload;
      },
    };
    errorHandler(err, {}, res, () => {});
    assert.equal(status, 400);
    assert.match(body.error, /json/i);
  });
});

describe("sessions", () => {
  test("creates a session", async () => {
    const res = await request(app).post("/api/sessions").send(payload());
    assert.equal(res.status, 201);
    assert.equal(res.body.subject, "Physics");
    assert.equal(res.body.topic, "Newton's laws");
    assert.equal(res.body.minutes, 45);
    assert.equal(res.body.note, "Chapter 3 examples");
    assert.equal(res.body.nextTime, "Try the pulley problems");
    assert.equal(res.body.mistake, "Forgot the normal force");
    assert.equal(res.body.mistakeFixed, false);
    assert.ok(res.body.id);
    assert.ok(res.body.createdAt);
  });

  test("validation failure", async () => {
    const cases = [
      { body: payload({ subject: "  " }), pattern: /subject/i },
      { body: payload({ topic: "" }), pattern: /topic/i },
      { body: payload({ minutes: 0 }), pattern: /minutes/i },
      { body: payload({ minutes: 601 }), pattern: /minutes/i },
      { body: payload({ minutes: 1.5 }), pattern: /minutes/i },
      { body: payload({ mistakeFixed: "yes" }), pattern: /mistakeFixed/i },
    ];

    for (const item of cases) {
      const res = await request(app).post("/api/sessions").send(item.body);
      assert.equal(res.status, 400, JSON.stringify(res.body));
      const text = `${res.body.error} ${(res.body.details || []).join(" ")}`;
      assert.match(text, item.pattern);
    }

    assert.equal(await Session.countDocuments(), 0);
  });

  test("filters the list by subject", async () => {
    await request(app).post("/api/sessions").send(payload({ subject: "Physics" }));
    await request(app)
      .post("/api/sessions")
      .send(payload({ subject: "History", topic: "Mauryan administration", minutes: 30 }));

    const res = await request(app).get("/api/sessions").query({ subject: "history" });
    assert.equal(res.status, 200);
    assert.equal(res.body.length, 1);
    assert.equal(res.body[0].subject, "History");
    assert.equal(res.body[0].topic, "Mauryan administration");

    const all = await request(app).get("/api/sessions");
    assert.equal(all.status, 200);
    assert.equal(all.body.length, 2);
  });

  test("updates a session", async () => {
    const created = await request(app).post("/api/sessions").send(payload());
    const res = await request(app)
      .patch(`/api/sessions/${created.body.id}`)
      .send({ minutes: 60, mistakeFixed: true, nextTime: "Redo the free-body diagram" });

    assert.equal(res.status, 200);
    assert.equal(res.body.minutes, 60);
    assert.equal(res.body.mistakeFixed, true);
    assert.equal(res.body.nextTime, "Redo the free-body diagram");
    assert.equal(res.body.topic, "Newton's laws");
    assert.equal(res.body.subject, "Physics");

    const invalid = await request(app)
      .patch(`/api/sessions/${created.body.id}`)
      .send({ minutes: 900 });
    assert.equal(invalid.status, 400);
    assert.match(invalid.body.error, /minutes/i);

    const after = await request(app).get("/api/sessions");
    assert.equal(after.body[0].minutes, 60);
  });

  test("deletes a session", async () => {
    const created = await request(app).post("/api/sessions").send(payload());
    const removed = await request(app).delete(`/api/sessions/${created.body.id}`);
    assert.equal(removed.status, 200);
    assert.equal(removed.body.message, "Session deleted");

    const list = await request(app).get("/api/sessions");
    assert.equal(list.body.length, 0);

    const missing = await request(app).delete(`/api/sessions/${created.body.id}`);
    assert.equal(missing.status, 404);
    assert.match(missing.body.error, /not found/i);
  });

  test("rejects a bad id", async () => {
    const patched = await request(app).patch("/api/sessions/not-an-id").send({ minutes: 10 });
    assert.equal(patched.status, 400);
    assert.match(patched.body.error, /invalid session id/i);

    const removed = await request(app).delete("/api/sessions/not-an-id");
    assert.equal(removed.status, 400);
    assert.match(removed.body.error, /invalid session id/i);
  });
});

describe("weekly summary", () => {
  test("compares minutes logged this week with the goal", async () => {
    const first = await request(app).post("/api/sessions").send(payload({ minutes: 40 }));
    const second = await request(app)
      .post("/api/sessions")
      .send(payload({ minutes: 50, topic: "Friction" }));
    assert.equal(first.status, 201);
    assert.equal(second.status, 201);
    await request(app)
      .post("/api/sessions")
      .send(payload({ subject: "History", topic: "Mauryan administration", minutes: 30 }));

    const goal = await request(app).put("/api/goals").send({ subject: "Physics", targetMinutes: 300 });
    assert.equal(goal.status, 200);
    assert.equal(goal.body.targetMinutes, 300);
    assert.equal(goal.body.timezone, "Asia/Kolkata");

    const updated = await request(app).put("/api/goals").send({ subject: "physics", targetMinutes: 180 });
    assert.equal(updated.status, 200);
    assert.equal(await Goal.countDocuments(), 1);

    const res = await request(app).get("/api/summary").query({ subject: "Physics" });
    assert.equal(res.status, 200);
    assert.equal(res.body.timezone, "Asia/Kolkata");
    assert.equal(res.body.minutesLogged, 90);
    assert.equal(res.body.targetMinutes, 180);
    assert.equal(res.body.hoursLogged, 1.5);
    assert.equal(res.body.targetHours, 3);
    assert.ok(res.body.weekStart);
    assert.ok(res.body.weekEnd);

    const range = getWeekRange();
    await Session.create({
      subject: "Physics",
      topic: "Last week",
      minutes: 200,
      createdAt: new Date(range.weekStart.getTime() - 60 * 1000),
    });

    const again = await request(app).get("/api/summary").query({ subject: "Physics" });
    assert.equal(again.body.minutesLogged, 90);
    assert.equal(again.body.targetMinutes, 180);

    const all = await request(app).get("/api/summary");
    assert.equal(all.body.minutesLogged, 120);

    const later = getWeekRange(new Date(Date.now() + 120 * 24 * 60 * 60 * 1000));
    const far = await request(app)
      .put("/api/goals")
      .send({ subject: "Geology", targetMinutes: 40, weekStart: later.weekStartDate });
    assert.equal(far.status, 200);
    assert.equal(far.body.weekStart, later.weekStartDate);
    const afterFar = await request(app).get("/api/summary");
    assert.equal(
      afterFar.body.bySubject.some((row) => row.subject === "Geology"),
      false,
    );

    const nextWeek = upcomingWeeks(8)[1];
    const future = await request(app)
      .put("/api/goals")
      .send({ subject: "Chemistry", targetMinutes: 90, weekStart: nextWeek.weekStartDate });
    assert.equal(future.status, 200);
    assert.equal(future.body.weekStart, nextWeek.weekStartDate);
    assert.equal(future.body.weekEnd, nextWeek.weekEndDate);
    const stored = await Goal.findOne({ subjectKey: "chemistry" });
    assert.equal(stored.weekStart.toISOString(), nextWeek.weekStart.toISOString());
    const afterFuture = await request(app).get("/api/summary");
    assert.equal(afterFuture.body.minutesLogged, 120);
    assert.equal(
      afterFuture.body.bySubject.some((row) => row.subject === "Chemistry"),
      false,
    );

    const rejected = await request(app)
      .put("/api/goals")
      .send({ subject: "Chemistry", targetMinutes: 90, weekStart: "2020-01-06" });
    assert.equal(rejected.status, 400);
    assert.match(rejected.body.error, /week/i);

    const missingGoal = await request(app).put("/api/goals").send({ subject: "Physics" });
    assert.equal(missingGoal.status, 400);
    assert.match(missingGoal.body.error, /targetMinutes/i);
  });
});
