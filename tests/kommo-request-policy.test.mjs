import test from "node:test";
import assert from "node:assert/strict";
import { createRequestGate, retryDelayMs, isRetryableStatus } from "../src/lib/kommo/request-policy.ts";

test("retry policy only allows temporary HTTP failures", () => {
  for (const status of [429, 502, 503, 504]) assert.equal(isRetryableStatus(status), true);
  for (const status of [200, 400, 401, 403, 404]) assert.equal(isRetryableStatus(status), false);
});

test("retry delay honors numeric and date Retry-After", () => {
  assert.equal(retryDelayMs(null, 0), 1000);
  assert.equal(retryDelayMs(null, 1), 2000);
  assert.equal(retryDelayMs("5", 0), 5000);
  assert.equal(retryDelayMs("invalid", 1), 2000);
  const now = Date.parse("2026-12-16T00:00:00Z");
  assert.equal(retryDelayMs("Wed, 16 Dec 2026 00:00:07 GMT", 0, now), 7000);
});

test("concurrent callers receive spaced request slots", async () => {
  const gate = createRequestGate(30);
  const times = await Promise.all(
    Array.from({ length: 3 }, async () => {
      await gate.acquire();
      return Date.now();
    }),
  );
  assert.ok(times[1] - times[0] >= 25);
  assert.ok(times[2] - times[1] >= 25);
});

test("a cooldown blocks pending requests", async () => {
  const gate = createRequestGate(10);
  const before = Date.now();
  gate.pause(40);
  await gate.acquire();
  assert.ok(Date.now() - before >= 35);
});

test("long Retry-After fails quickly instead of blocking the queue", async () => {
  const gate = createRequestGate(10);
  gate.pause(60_000);
  await assert.rejects(gate.acquire(), /espera prolongada/);
});
