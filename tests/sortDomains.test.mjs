// Practice task: write core/sortDomains.js, then remove the `skip` option below.
import assert from "node:assert/strict";
import { test } from "node:test";
import { WAIT_MS } from "../core/unlock.js";

test("sortDomains: ready first, then waiting (soonest first), then blocked A-Z", async () => {
  const { sortDomains } = await import("../core/sortDomains.js");
  const now = WAIT_MS * 10;
  const domains = ["z.com", "wait-long.com", "a.com", "ready.com", "wait-short.com"];
  const unlockRequests = {
    "ready.com": now - WAIT_MS - 1,
    "wait-long.com": now - 1000,
    "wait-short.com": now - WAIT_MS + 1000,
  };

  assert.deepEqual(sortDomains(domains, unlockRequests, now), [
    "ready.com", "wait-short.com", "wait-long.com", "a.com", "z.com",
  ]);
  assert.equal(domains[0], "z.com", "the input array must not be changed");
});
