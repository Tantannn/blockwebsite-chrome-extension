import assert from "node:assert/strict";
import { test } from "node:test";
import { CODE_LENGTH, createCode, isCodeCorrect, nextSolved } from "../core/challenge.js";
import { isCovered, parseDomain } from "../core/domain.js";
import { CONFIRM_WINDOW_MS, WAIT_MS, formatDuration, getUnlockStatus, isOpen } from "../core/unlock.js";

test("parseDomain normalises websites and rejects everything else", () => {
  assert.equal(parseDomain(" https://www.YouTube.com/watch?v=1 "), "youtube.com");
  assert.equal(parseDomain("m.youtube.com"), "m.youtube.com");
  for (const bad of ["", "hello", "not a site", "chrome://extensions", "file:///C:/a.txt"]) {
    assert.equal(parseDomain(bad), null, bad);
  }
});

test("isCovered matches subdomains but not lookalikes", () => {
  assert.ok(isCovered("m.x.com", ["x.com"]));
  assert.ok(!isCovered("netflix.com", ["x.com"]));
});

test("unlock goes blocked, waiting, ready, then blocked again", () => {
  const at = (now) => getUnlockStatus(0, now).kind;
  assert.equal(getUnlockStatus(undefined, 0).kind, "blocked");
  assert.equal(at(WAIT_MS - 1), "waiting");
  assert.equal(at(WAIT_MS), "ready");
  assert.equal(at(WAIT_MS + CONFIRM_WINDOW_MS), "blocked");
});

test("formatDuration shows hours, minutes and seconds", () => {
  assert.equal(formatDuration(WAIT_MS), "24:00:00");
  assert.equal(formatDuration(61_000), "00:01:01");
});

test("challenge codes ignore case and mistakes cost a round", () => {
  const code = createCode();
  assert.equal(code.length, CODE_LENGTH);
  assert.ok(isCodeCorrect(code, code.toLowerCase()));
  assert.ok(!isCodeCorrect(code, ""));
  assert.equal(nextSolved(3, true), 4);
  assert.equal(nextSolved(3, false), 2);
  assert.equal(nextSolved(0, false), 0);
});

test("isOpen is true only before the end time", () => {
  assert.equal(isOpen(undefined, 1000), false); // never unlocked
  assert.equal(isOpen(2000, 1000), true);       // still open
  assert.equal(isOpen(2000, 2000), false);      // time is up
});