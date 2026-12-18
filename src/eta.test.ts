import { test } from "node:test";
import assert from "node:assert/strict";
import { etaFor, pace, humanMinutes, type EtaStop } from "./eta.ts";

const T0 = Date.parse("2026-12-24T19:00:00+05:30");
const at = (min: number) => new Date(T0 + min * 60000).toISOString();

const home = (id: string, position: number, extra: Partial<EtaStop> = {}): EtaStop => ({
  id,
  position,
  state: "waiting",
  reply: "none",
  ...extra,
});

test("before the round starts, the plan is used", () => {
  const stops = [home("a", 1), home("b", 2), home("c", 3)];
  assert.equal(pace(stops, 15).measured, false);
  assert.deepEqual(etaFor(stops, "c", 15, T0), { homesAhead: 2, minutes: 30 });
});

test("measured pace is blended with the plan", () => {
  // First home took 30 minutes instead of 15.
  const stops = [home("a", 1, { state: "sung", arrivedAt: at(0), leftAt: at(30) }), home("b", 2), home("c", 3)];
  const p = pace(stops, 15);
  assert.equal(p.measured, true);
  assert.equal(Math.round(p.minutes * 10) / 10, 22.5); // half measured (30), half plan (15)
});

test("current home's remaining time is counted, not a full stop", () => {
  const stops = [
    home("a", 1, { state: "singing", arrivedAt: at(0) }),
    home("b", 2),
    home("c", 3),
  ];
  // 10 minutes into a 15 minute stop: 5 left, plus one home (b) ahead of c.
  assert.deepEqual(etaFor(stops, "c", 15, T0 + 10 * 60000), { homesAhead: 1, minutes: 20 });
});

test("homes that asked to be skipped do not delay anyone", () => {
  const stops = [home("a", 1), home("b", 2, { reply: "skip" }), home("c", 3)];
  assert.deepEqual(etaFor(stops, "c", 15, T0), { homesAhead: 1, minutes: 15 });
});

test("no estimate for a home that is done, skipped or being sung", () => {
  const stops = [
    home("a", 1, { state: "sung", arrivedAt: at(0), leftAt: at(15) }),
    home("b", 2, { state: "singing", arrivedAt: at(18) }),
    home("c", 3, { state: "skipped" }),
  ];
  assert.equal(etaFor(stops, "a", 15, T0), null);
  assert.equal(etaFor(stops, "b", 15, T0), null);
  assert.equal(etaFor(stops, "c", 15, T0), null);
});

test("a running choir never shows less than 2 minutes for the current home", () => {
  const stops = [home("a", 1, { state: "singing", arrivedAt: at(0) }), home("b", 2)];
  assert.deepEqual(etaFor(stops, "b", 15, T0 + 40 * 60000), { homesAhead: 0, minutes: 2 });
});

test("human readable minutes", () => {
  assert.equal(humanMinutes(3), "any minute now");
  assert.equal(humanMinutes(33), "about 35 min");
  assert.equal(humanMinutes(60), "about 1 hr");
  assert.equal(humanMinutes(95), "about 1 hr 30 min");
});
