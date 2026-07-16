import assert from "node:assert/strict";
import test from "node:test";
import { assertDemoTarget, internalDemoTarget, SlidingWindowRunLimiter } from "./deployment-policy.js";

test("allows only the configured public proof fixtures", () => {
  assert.doesNotThrow(() => assertDemoTarget("https://aria-journey.onrender.com/demo/broken.html", "aria-journey.onrender.com"));
  assert.doesNotThrow(() => assertDemoTarget("https://aria-journey.onrender.com/demo/fixed.html", "https://aria-journey.onrender.com/"));
  assert.throws(() => assertDemoTarget("https://example.com/demo/broken.html", "aria-journey.onrender.com"), /restricted/);
  assert.throws(() => assertDemoTarget("https://aria-journey.onrender.com/", "aria-journey.onrender.com"), /restricted/);
  assert.throws(() => assertDemoTarget("https://aria-journey.onrender.com/demo/broken.html?next=elsewhere", "aria-journey.onrender.com"), /restricted/);
});

test("maps an approved hosted fixture to container-local loopback", () => {
  assert.equal(
    internalDemoTarget("https://aria-journey.onrender.com/demo/fixed.html", 3000),
    "http://127.0.0.1:3000/demo/fixed.html"
  );
});

test("limits each client and releases the quota after the window", () => {
  const limiter = new SlidingWindowRunLimiter(2, 10, 1000);
  assert.deepEqual(limiter.consume("visitor", 0), { allowed: true });
  assert.deepEqual(limiter.consume("visitor", 100), { allowed: true });
  assert.deepEqual(limiter.consume("visitor", 200), { allowed: false, retryAfterSeconds: 1 });
  assert.deepEqual(limiter.consume("visitor", 1001), { allowed: true });
});

test("enforces a global ceiling across clients", () => {
  const limiter = new SlidingWindowRunLimiter(5, 2, 1000);
  assert.deepEqual(limiter.consume("one", 0), { allowed: true });
  assert.deepEqual(limiter.consume("two", 10), { allowed: true });
  assert.deepEqual(limiter.consume("three", 20), { allowed: false, retryAfterSeconds: 1 });
});
