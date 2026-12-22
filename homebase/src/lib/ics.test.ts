import assert from "node:assert/strict";
import { test } from "node:test";
import { expandEvents } from "./ics";

const ICS = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//t//EN
BEGIN:VEVENT
UID:a1
DTSTART;TZID=Asia/Kolkata:20261019T100000
DTEND;TZID=Asia/Kolkata:20261019T110000
RRULE:FREQ=DAILY;COUNT=5
EXDATE;TZID=Asia/Kolkata:20261021T100000
SUMMARY:Standup
END:VEVENT
BEGIN:VEVENT
UID:b1
DTSTART;VALUE=DATE:20261022
DTEND;VALUE=DATE:20261023
SUMMARY:Holiday
END:VEVENT
END:VCALENDAR`;

test("expands recurrence, respects exdate, handles all-day", () => {
  const ev = expandEvents(ICS, "2026-10-19", "2026-10-25");
  const standups = ev.filter((e) => e.title === "Standup");
  assert.equal(standups.length, 4);
  assert.ok(!standups.some((e) => e.start.startsWith("2026-10-21")));
  assert.equal(standups[0].start, "2026-10-19T04:30:00.000Z");
  const hol = ev.find((e) => e.title === "Holiday")!;
  assert.equal(hol.allDay, true);
  assert.equal(hol.start, "2026-10-21T18:30:00.000Z");
});
