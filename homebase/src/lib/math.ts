import { addDays, weekStart } from "./dates";

export type MathBook = { title: string; url: string };
export type MathPhaseConfig = {
  idx: number;
  name: string;
  books: MathBook[];
  usedFor: string | null;
};
export type MathBranchConfig = {
  id: string;
  name: string;
  after: number;
  books: MathBook[];
  usedFor: string | null;
};
export type MathPathConfig = {
  project: string;
  phases: MathPhaseConfig[];
  branches: MathBranchConfig[];
};

export type MathQuestion = {
  id: string;
  text: string;
  source: string;
  ref: string;
  url: string;
  solutionUrl: string;
  license: string;
};
export type MathSection = {
  id: string;
  name: string;
  target: number;
  questions: MathQuestion[];
};
export type MathDiagnosticConfig = { minutes: number; sections: MathSection[] };

export type Mark = "right" | "wrong" | "skip";
export type Marks = Record<string, Mark>;
export type Scores = Record<string, { right: number; total: number }>;

export const isMark = (v: unknown): v is Mark => v === "right" || v === "wrong" || v === "skip";

/** Consecutive Mon to Sun weeks with at least one entry, ending this week or, if this week is empty, last week. */
export function weeklyStreak(days: string[], today: string): number {
  const weeks = new Set(days.map((d) => weekStart(d)));
  let cursor = weekStart(today);
  if (!weeks.has(cursor)) cursor = addDays(cursor, -7);
  let n = 0;
  while (weeks.has(cursor)) {
    n += 1;
    cursor = addDays(cursor, -7);
  }
  return n;
}

export function totalMinutes(rows: { minutes: number }[]): number {
  return rows.reduce((a, r) => a + r.minutes, 0);
}

export function weekMinutes(rows: { day: string; minutes: number }[], today: string): number {
  const ws = weekStart(today);
  return rows.reduce((a, r) => (weekStart(r.day) === ws ? a + r.minutes : a), 0);
}

export function hours(minutes: number): string {
  return (minutes / 60).toFixed(1);
}

export function scoreAttempt(
  sections: MathSection[],
  marks: Marks,
): { scores: Scores; weakest: string | null } {
  const scores: Scores = {};
  let weakest: string | null = null;
  let best = Infinity;
  for (const s of sections) {
    if (s.questions.length === 0) continue;
    const right = s.questions.filter((q) => marks[q.id] === "right").length;
    const total = s.questions.length;
    scores[s.id] = { right, total };
    const ratio = right / total;
    if (ratio < best) {
      best = ratio;
      weakest = s.id;
    }
  }
  return { scores, weakest };
}
