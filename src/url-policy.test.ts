import assert from "node:assert/strict";
import test from "node:test";
import { assertSafeUrl, isBlockedAddress } from "./url-policy.js";

test("classifies private and public addresses", () => {
  assert.equal(isBlockedAddress("127.0.0.1"), true);
  assert.equal(isBlockedAddress("192.168.1.2"), true);
  assert.equal(isBlockedAddress("::1"), true);
  assert.equal(isBlockedAddress("8.8.8.8"), false);
  assert.equal(isBlockedAddress("2606:4700:4700::1111"), false);
});

test("rejects unsafe protocols and embedded credentials", async () => {
  await assert.rejects(() => assertSafeUrl("file:///etc/passwd"), /Only http and https/);
  await assert.rejects(() => assertSafeUrl("https://user:password@example.com"), /embedded credentials/);
});

test("rejects hostnames that resolve to private addresses", async () => {
  await assert.rejects(
    () => assertSafeUrl("https://example.test", { lookup: async () => [{ address: "10.0.0.8", family: 4 }] }),
    /private or reserved/
  );
});

test("allows a specifically trusted local demo host", async () => {
  const url = await assertSafeUrl("http://localhost:3000/demo/broken.html", { privateHosts: new Set(["localhost"]) });
  assert.equal(url.hostname, "localhost");
});

test("enforces an optional top-level host allowlist", async () => {
  await assert.rejects(
    () => assertSafeUrl("https://example.com", {
      enforceAllowlist: true,
      allowedHosts: new Set(["demo.example"]),
      lookup: async () => [{ address: "8.8.8.8", family: 4 }]
    }),
    /not on the configured allowlist/
  );
});
