import assert from "node:assert/strict";
import { test } from "node:test";
import { computeQuestWindows } from "./quest-windows";

const day = "2026-10-21";
const at = (hm: string) => new Date(`${day}T${hm}:00+05:30`).toISOString();
const ev = (s: string, e: string) => ({ start: at(s), end: at(e), allDay: false });

test("a free day becomes three 2 h blocks with 1 h breaks", () => {
  const w = computeQuestWindows([], day);
  assert.deepEqual(w, [
    { start: at("08:00"), end: at("10:00"), minutes: 120 },
    { start: at("11:00"), end: at("13:00"), minutes: 120 },
    { start: at("14:00"), end: at("16:00"), minutes: 120 },
  ]);
});

test("a midday event splits the day with 30 min buffers", () => {
  const w = computeQuestWindows([ev("12:00", "13:00")], day);
  assert.deepEqual(w, [
    { start: at("08:00"), end: at("10:00"), minutes: 120 },
    { start: at("13:30"), end: at("15:30"), minutes: 120 },
    { start: at("16:30"), end: at("18:30"), minutes: 120 },
  ]);
});

test("today starts after now, rounded up to 15 minutes", () => {
  const w = computeQuestWindows([], day, new Date(at("15:07")).getTime());
  assert.deepEqual(w[0], { start: at("15:15"), end: at("17:15"), minutes: 120 });
});

test("gaps under 45 minutes are dropped", () => {
  const w = computeQuestWindows([ev("08:00", "12:00"), ev("13:10", "20:00")], day);
  assert.deepEqual(w, [{ start: at("20:30"), end: at("22:00"), minutes: 90 }]);
});

test("at most 3 windows, longest first then sorted by start", () => {
  const w = computeQuestWindows(
    [ev("09:30", "10:00"), ev("11:30", "12:00"), ev("14:00", "14:30"), ev("17:00", "17:30")],
    day,
  );
  assert.equal(w.length, 3);
  assert.deepEqual(
    w.map((x) => x.start),
    [...w.map((x) => x.start)].sort(),
  );
  assert.ok(!w.some((x) => x.minutes < 45));
});

test("all-day events are ignored", () => {
  const w = computeQuestWindows([{ start: at("00:00"), end: at("23:59"), allDay: true }], day);
  assert.equal(w.length, 3);
});
