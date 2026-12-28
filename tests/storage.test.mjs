import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { addDomain, closedDomains, confirmUnlock, readState, removeEndedOpenings, statusOf } from "../core/storage.js";
import { OPEN_MS, WAIT_MS } from "../core/unlock.js";

let stored;

beforeEach(() => {
  stored = { blockedUrls: ["a.com", "b.com"] };
  globalThis.chrome = {
    storage: {
      local: {
        get: async () => structuredClone(stored),
        set: async (patch) => Object.assign(stored, patch),
      },
    },
  };
});

test("a confirmed site stays on the list, opens for OPEN_MS, then is blocked again", async () => {
  stored.unlockRequests = { "a.com": Date.now() - WAIT_MS };
  assert.ok(await confirmUnlock("a.com"));

  const state = await readState();
  const { kind, until } = statusOf(state, "a.com");
  assert.equal(kind, "open");
  assert.ok(until <= Date.now() + OPEN_MS);
  assert.deepEqual(state.domains, ["a.com", "b.com"]);
  assert.deepEqual(closedDomains(state), ["b.com"]);
  assert.deepEqual(closedDomains(state, until), ["a.com", "b.com"]);
  assert.equal(statusOf(state, "a.com", until).kind, "blocked");
});

test("a site cannot be confirmed before the wait is over", async () => {
  stored.unlockRequests = { "a.com": Date.now() };
  assert.equal(await confirmUnlock("a.com"), false);
  assert.equal(stored.openUntil, undefined);
});

test("removeEndedOpenings keeps the sites that are still open", async () => {
  const later = Date.now() + OPEN_MS;
  stored.openUntil = { "a.com": 1, "b.com": later };
  assert.ok(await removeEndedOpenings());
  assert.deepEqual(stored.openUntil, { "b.com": later });
  assert.equal(await removeEndedOpenings(), false);
});

test("adding an open site blocks it again at once", async () => {
  stored.openUntil = { "a.com": Date.now() + OPEN_MS };
  assert.ok(await addDomain("a.com"));
  assert.deepEqual(closedDomains(await readState()), ["a.com", "b.com"]);
  assert.equal(await addDomain("a.com"), false);
});
