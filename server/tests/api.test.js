import assert from "node:assert/strict";
import { after, before, beforeEach, describe, test } from "node:test";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { createApp } from "../src/app.js";
import { Session } from "../src/models/Session.js";
import { Goal } from "../src/models/Goal.js";
import { getWeekRange } from "../src/week.js";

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
