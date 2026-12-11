import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { describeDbError, mongoUriShape, normalizeMongoUri } from "../src/mongoUri.js";

describe("MongoDB URI", () => {
  test("leaves a URI without reserved password characters unchanged", () => {
    const uri = "mongodb+srv://app:secret@cluster0.example.mongodb.net/study-session-log?retryWrites=true&w=majority";
    assert.equal(normalizeMongoUri(uri), uri);
    const shape = mongoUriShape(uri);
    assert.equal(shape.scheme, "mongodb+srv");
    assert.equal(shape.host, "cluster0.example.mongodb.net");
    assert.equal(shape.database, "study-session-log");
    assert.equal(shape.hasAngle, false);
    assert.equal(shape.userinfoChanged, false);
    assert.equal(JSON.stringify(shape).includes("secret"), false);
  });

  test("percent-encodes a password that contains an unescaped @", () => {
    const uri = "mongodb+srv://app:p@ss@cluster0.example.mongodb.net/study-session-log";
    const normalized = normalizeMongoUri(uri);
    assert.equal(normalized, "mongodb+srv://app:p%40ss@cluster0.example.mongodb.net/study-session-log");
    const shape = mongoUriShape(uri);
    assert.equal(shape.host, "cluster0.example.mongodb.net");
    assert.equal(shape.database, "study-session-log");
    assert.equal(shape.userinfoChanged, true);
  });

  test("reports angle brackets without treating them as a host", () => {
    const uri = "mongodb+srv://<user>:<password>@cluster0.example.mongodb.net/study-session-log";
    const shape = mongoUriShape(uri);
    assert.equal(shape.hasAngle, true);
    assert.equal(shape.host, "cluster0.example.mongodb.net");
    assert.equal(shape.database, "study-session-log");
  });

  test("labels an Atlas allowlist failure and strips any URI", () => {
    const info = describeDbError(
      new Error(
        "Could not connect to any servers in your MongoDB Atlas cluster. IP address is not whitelisted. mongodb+srv://app:secret@cluster0.example.mongodb.net/study-session-log"
      )
    );
    assert.equal(info.labels.includes("ip-allowlist"), true);
    assert.equal(info.detail.includes("secret"), false);
    assert.equal(info.detail.includes("mongodb+srv://app"), false);
  });
});
