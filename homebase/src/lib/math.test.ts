import assert from "node:assert/strict";
import { test } from "node:test";
import { scoreAttempt, totalMinutes, weekMinutes, weeklyStreak, type MathSection } from "./math";

// 2026-11-08 is a Sunday; its week starts Mon 2026-11-02.
test("streak counts consecutive weeks ending this week", () => {
  assert.equal(weeklyStreak(["2026-11-03", "2026-10-27", "2026-10-21"], "2026-11-08"), 3);
});

test("streak ends at last week when this week is empty", () => {
  assert.equal(weeklyStreak(["2026-10-30", "2026-10-22"], "2026-11-08"), 2);
});

test("streak breaks on a gap and is zero without recent entries", () => {
  assert.equal(weeklyStreak(["2026-11-03", "2026-10-14"], "2026-11-08"), 1);
  assert.equal(weeklyStreak(["2026-10-14"], "2026-11-08"), 0);
  assert.equal(weeklyStreak([], "2026-11-08"), 0);
});

test("hours total and this week", () => {
  const rows = [
    { day: "2026-11-02", minutes: 30 },
    { day: "2026-11-08", minutes: 45 },
    { day: "2026-11-01", minutes: 60 },
  ];
  assert.equal(totalMinutes(rows), 135);
  assert.equal(weekMinutes(rows, "2026-11-08"), 75);
});

const q = (id: string) => ({ id, text: "", source: "", ref: "", url: "", solutionUrl: "", license: "" });
const sections: MathSection[] = [
  { id: "a", name: "A", target: 2, questions: [q("a1"), q("a2")] },
  { id: "b", name: "B", target: 2, questions: [q("b1"), q("b2")] },
  { id: "c", name: "C", target: 2, questions: [] },
];

test("scoring and weakest section", () => {
  const r = scoreAttempt(sections, { a1: "right", a2: "wrong", b1: "right", b2: "right" });
  assert.deepEqual(r.scores, { a: { right: 1, total: 2 }, b: { right: 2, total: 2 } });
  assert.equal(r.weakest, "a");
});

test("weakest ties go to the earlier section; none when nothing to score", () => {
  assert.equal(scoreAttempt(sections, {}).weakest, "a");
  assert.equal(scoreAttempt([sections[2]], {}).weakest, null);
});
