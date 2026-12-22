import assert from "node:assert/strict";
import { test } from "node:test";
import { expandRecurring, parseRecurring } from "./recurring";

test("parses valid entries and skips invalid ones", () => {
  const r = parseRecurring("Thu 20:00 30 Tempo check-in; nope; Fri 25:00 10 Bad; Mon 9:05 45 Plan week;");
  assert.deepEqual(
    r.map((e) => [e.dow, e.hour, e.minute, e.minutes, e.title]),
    [
      [4, 20, 0, 30, "Tempo check-in"],
      [1, 9, 5, 45, "Plan week"],
    ],
  );
  assert.deepEqual(parseRecurring(undefined), []);
  assert.deepEqual(parseRecurring(""), []);
});

test("expands into IST events within the range", () => {
  const ev = expandRecurring(parseRecurring("Thu 20:00 30 Check-in"), "2026-11-02", "2026-11-15");
  assert.equal(ev.length, 2);
  assert.equal(ev[0].start, "2026-11-05T14:30:00.000Z");
  assert.equal(ev[0].end, "2026-11-05T15:00:00.000Z");
  assert.equal(ev[1].start, "2026-11-12T14:30:00.000Z");
});
