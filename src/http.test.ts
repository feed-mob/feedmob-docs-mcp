import assert from "node:assert/strict";
import test from "node:test";
import { createHealthResponse } from "./http.js";

test("health response is ok and does not require a database", () => {
  assert.deepEqual(createHealthResponse(), { ok: true });
});
