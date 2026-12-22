import type { Activity, GymSessionKind, History, ISODate } from "./types";
import { addDays, dayOfWeek, daysBetween, fmtKm, fmtPace } from "./time";
import { FOCUS, STRENGTH, WALKING } from "./ladders";

/** 28 Sep → boss on Wed 2 Dec. Week 10 is the boss week. */
export const PLAN_START: ISODate = "2026-09-28";
export const BOSS_DATE: ISODate = "2026-12-02";
export const BOSS_KM = 20;
export const PLAN_WEEKS = 10;

export const LONG_RUNS = [7, 8, 9.5, 8, 10, 12.5, 14, 16.5, 12];

export type Tempo = { kind: "tempo"; reps: number; km: number; pace: number } | { kind: "trial" };
const t = (km: number, pace: string, reps = 1): Tempo => ({ kind: "tempo", reps, km, pace: toSec(pace) });
export const TEMPOS: Tempo[] = [
  t(1.5, "6:40", 2), t(2, "6:40"), t(3, "6:35"), { kind: "trial" }, t(3, "6:30"), t(4, "6:25"), t(4, "6:20"), t(5, "6:15"), { kind: "trial" },
];
const WARM_KM = 1.5, COOL_KM = 1;

/** Thursday walk, 12 → 15 km by week 8, back to 12 for the taper. */
export const THU_WALKS = [12, 12.5, 13, 13.5, 13.5, 14, 14.5, 15, 12];
export const MIN_WALK_KM = 10;
export const EASY_RUN_KM = 4;
export const RECOVERY_RUN_KM = 3.5;
export const SLEEP_HOURS = 7;
/** Daily mental reps, rounded up to 15 min so a full week clears the E gate's hours. */
export const FOCUS_MINUTES = Math.ceil(FOCUS[0].hours * 60 / 7 / 15) * 15;
/** Walks aim at the E gate pace. */
export const WALK_PACE = WALKING[0].pace;

const PUSHUPS = "Push-ups 4 × 10";
/** No pull-up bar at home: the pull-up test is left out until there is one. */
export const HAS_PULLUP_BAR = false;

export const GYM: Record<GymSessionKind, { name: string; items: (week: number) => string[] }> = {
  pull: { name: "Biceps + Back", items: () => [PUSHUPS, "DB one-arm row 5 kg 3 × 12 per side", "Inverted row under a table 3 × 8–10", "DB reverse fly 2.5 kg 3 × 15", "DB curl 5 kg 4 × 8", "Hammer curl 5 kg 3 × 10", "Slow-lowering curl (3 s down) 5 kg 3 × 8", "Wrist curl 5 kg 3 × 15", "Reverse wrist curl 2.5 kg 3 × 15", "Farmer's hold 5 kg 3 × 45 s"] },
  push: { name: "Triceps + Lats", items: () => [PUSHUPS, "DB pullover (floor) 5 kg 3 × 12", "Lat-focused one-arm row 5 kg 3 × 12 per side", "Prone towel pulldown 3 × 12", "DB overhead triceps extension 2.5 kg 3 × 12", "Chair dips 3 × 10", "DB kickback 2.5 kg 3 × 12", "Curl hold at 90° 5 kg 3 × 30 s", "Push-up bottom hold 3 × 20 s", "Towel wring grip squeeze 3 × 30 s"] },
  legs: { name: "Legs + Chest", items: () => [PUSHUPS, "Goblet squat 5 kg 4 × 12", "DB Romanian deadlift 5 kg 3 × 12", "Reverse lunge 3 × 8 per leg", "DB floor press 5 kg 3 × 12–15", "DB floor fly 5 kg 3 × 12", "Decline push-up (feet on bed) 3 × 8"] },
  core: { name: "Core", items: () => [PUSHUPS, "Dead bug 3 × 10", "Plank 3 × 45 s", "Side plank 3 × 30 s per side", "Hollow body hold 3 × 20 s", "Russian twist 5 kg 3 × 20", "Lying leg raise 3 × 12"] },
};
export const GYM_KINDS: readonly GymSessionKind[] = ["push", "pull", "legs", "core"];
export const GYM_PER_WEEK = GYM_KINDS.length;

export type TaskKind = "run" | "walk" | "gym" | "sleep" | "rest" | "test" | "focus";
export interface Task {
  id: TaskKind;
  kind: TaskKind;
  name: string;
  sub: string;
  target: number;
  unit: "km" | "h" | "min" | "reps" | "";
  items?: string[];
  session?: GymSessionKind;
  test?: "pushups" | "pullups";
}
export interface DayQuest { date: ISODate; week: number; title: string; rest: boolean; boss: boolean; tasks: Task[] }

function toSec(pace: string): number {
  const [m, s] = pace.split(":").map(Number);
  return m * 60 + s;
}

const sleep: Task = { id: "sleep", kind: "sleep", name: "Sleep", sub: "Last night", target: SLEEP_HOURS, unit: "h" };
const focus: Task = { id: "focus", kind: "focus", name: "Mental reps", sub: "Deep focus, hours clocked", target: FOCUS_MINUTES, unit: "min" };
const rest: Task = { id: "rest", kind: "rest", name: "Full rest", sub: "No run, walk or calisthenics", target: 1, unit: "" };
const run = (name: string, sub: string, km: number): Task => ({ id: "run", kind: "run", name, sub, target: km, unit: "km" });
const walk = (name: string, sub: string, km: number): Task => ({ id: "walk", kind: "walk", name, sub, target: km, unit: "km" });
const gym = (s: GymSessionKind, week: number): Task => {
  const items = GYM[s].items(week);
  return { id: "gym", kind: "gym", name: GYM[s].name, sub: "Calisthenics + dumbbells", target: items.length, unit: "", items, session: s };
};
const test = (which: "pushups" | "pullups", target: number): Task => ({
  id: "test", kind: "test", name: which === "pushups" ? "Push-up test" : "Pull-up test", sub: "Max in one set", target, unit: "reps", test: which,
});

/** Week number (1-based) of a plan date, or null outside the plan. */
export function weekOf(date: ISODate): number | null {
  if (date < PLAN_START || date > BOSS_DATE) return null;
  return Math.floor(daysBetween(PLAN_START, date) / 7) + 1;
}

export function weekDates(week: number): ISODate[] {
  const start = addDays(PLAN_START, (week - 1) * 7);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  return days.filter(d => d <= BOSS_DATE);
}

/** Sessions used in a plan week: allotted draws plus any logged session (older history has no draws). */
export function weekGym(h: History, week: number): GymSessionKind[] {
  const dates = new Set(weekDates(week));
  const used = new Set<GymSessionKind>();
  for (const d of h.draws) if (dates.has(d.date)) used.add(d.session);
  for (const g of h.gym) if (dates.has(g.date)) used.add(g.session);
  return GYM_KINDS.filter(k => used.has(k));
}

/** The gym session on a date: its draw, else a logged session from before draws existed. */
export function gymFor(h: History, date: ISODate): GymSessionKind | null {
  return h.draws.find(d => d.date === date)?.session ?? h.gym.find(g => g.date === date)?.session ?? null;
}

/** Draws a random session still unused this plan week, or null when none can be allotted on that date. */
export function allot(h: History, date: ISODate, rng: () => number = Math.random): GymSessionKind | null {
  const week = weekOf(date);
  if (week === null || week === PLAN_WEEKS || gymFor(h, date)) return null;
  const used = weekGym(h, week);
  let pool = GYM_KINDS.filter(k => !used.includes(k));
  // No heavy lower body the day before the Saturday long run, unless nothing else is left.
  if (dayOfWeek(date) === 5 && pool.length > 1) pool = pool.filter(k => k !== "legs");
  return pool.length ? pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))] : null;
}

/** Whether the Work out button has a session to hand out on that date. */
export const canAllot = (h: History, date: ISODate) => allot(h, date, () => 0) !== null;

/** A draw can be undone only while none of its exercises is ticked. */
export function canCancel(h: History, date: ISODate): boolean {
  return h.draws.some(d => d.date === date) && !h.gym.some(g => g.date === date && g.exercises.length);
}

function tempoTask(week: number): Task {
  const tp = TEMPOS[week - 1];
  if (tp.kind === "trial") return run("5K time trial", `${fmtKm(WARM_KM)} km easy · 5 km all-out · ${fmtKm(COOL_KM)} km easy`, WARM_KM + 5 + COOL_KM);
  const work = tp.reps > 1 ? `${tp.reps} × ${fmtKm(tp.km)} km` : `${fmtKm(tp.km)} km`;
  return run("Tempo run", `${fmtKm(WARM_KM)} km easy · ${work} at ${fmtPace(tp.pace)} · ${fmtKm(COOL_KM)} km easy`, WARM_KM + tp.reps * tp.km + COOL_KM);
}

/** Test days aim at the E strength gate. */
const PUSHUP_GOAL = STRENGTH[0].pushups, PULLUP_GOAL = STRENGTH[0].pullups;

/** The quest for one plan day, or null outside 28 Sep – 2 Dec. */
export function dailyQuests(date: ISODate, h: History): DayQuest | null {
  const week = weekOf(date);
  if (week === null) return null;
  const dow = dayOfWeek(date);
  const day = (title: string, tasks: Task[], isRest = false, boss = false): DayQuest =>
    ({ date, week, title, rest: isRest, boss, tasks: [...tasks, focus, sleep] });

  if (week === PLAN_WEEKS) {
    if (date === BOSS_DATE) return day(`Boss: ${BOSS_KM} km`, [run("Boss run", "Easy pace", BOSS_KM)], false, true);
    if (dow === 1) return day("Shakeout", [run("Easy run", "Easy pace", RECOVERY_RUN_KM)]);
    return day("Full Rest", [rest], true);
  }

  const i = week - 1;
  const session = gymFor(h, date);
  const gymTask = session ? [gym(session, week)] : [];
  const walkSub = `Target pace ${fmtPace(WALK_PACE)}`;
  switch (dow) {
    case 1: case 5: return session ? day("Gym Day", gymTask) : day("Full Rest", [rest], true);
    case 2: return day(TEMPOS[i].kind === "trial" ? "Time Trial" : "Tempo Day", [tempoTask(week), ...gymTask]);
    case 3: return day("Build Day", [
      run("Easy run", "Easy pace", EASY_RUN_KM), walk("Walk", walkSub, MIN_WALK_KM), ...gymTask,
      ...(week % 2 === 0 ? [test("pushups", PUSHUP_GOAL)] : [])]);
    case 4: return day("Brisk Day", [
      walk("Brisk walk", "Intervals · 5 min fast, 2 min easy", THU_WALKS[i]), ...gymTask,
      ...(HAS_PULLUP_BAR && week % 2 === 1 ? [test("pullups", PULLUP_GOAL)] : [])]);
    case 6: return day("Long Run", [run("Long run", "Easy pace", LONG_RUNS[i]), walk("Walk", "Easy pace", MIN_WALK_KM), ...gymTask]);
    default: return day("Recovery Day", [run("Recovery run", "Very easy", RECOVERY_RUN_KM), walk("Walk", walkSub, MIN_WALK_KM), ...gymTask]);
  }
}

export function planWeek(week: number, h: History): DayQuest[] {
  return weekDates(week).map(d => dailyQuests(d, h)!);
}

/** Long-run days (Saturdays plus the boss), with target km. */
export function longRunDays(): { date: ISODate; km: number; week: number }[] {
  const out = LONG_RUNS.map((km, i) => ({ date: addDays(PLAN_START, i * 7 + 5), km, week: i + 1 }));
  return [...out, { date: BOSS_DATE, km: BOSS_KM, week: PLAN_WEEKS }];
}

export function tempoDays(): { date: ISODate; tempo: Tempo; week: number }[] {
  return TEMPOS.map((tempo, i) => ({ date: addDays(PLAN_START, i * 7 + 1), tempo, week: i + 1 }));
}

/** Distance covered on a date, by type: a Strava run or walk fills that day's distance tasks. */
export function autoComplete(activities: readonly Activity[], date: ISODate): { run: number; walk: number } {
  const sum = (type: Activity["type"]) => activities.filter(a => a.date === date && a.type === type).reduce((s, a) => s + a.km, 0);
  return { run: sum("run"), walk: sum("walk") };
}

export interface TaskProgress { now: number; of: number; done: boolean; logged: boolean }

export function taskProgress(h: History, date: ISODate, task: Task): TaskProgress {
  switch (task.kind) {
    case "run": case "walk": {
      const now = autoComplete(h.activities, date)[task.kind];
      return { now, of: task.target, done: now >= task.target, logged: now > 0 };
    }
    case "gym": {
      const s = h.gym.find(g => g.date === date && g.session === task.session);
      const now = s ? s.exercises.length : 0;
      return { now, of: task.target, done: now >= task.target, logged: now > 0 };
    }
    case "sleep": {
      const s = h.sleep.find(x => x.date === date);
      return { now: s?.hours ?? 0, of: task.target, done: !!s && s.hours >= task.target, logged: !!s };
    }
    case "focus": {
      const now = h.focus.filter(f => f.date === date && f.tag === "mind").reduce((n, f) => n + f.minutes, 0);
      return { now, of: task.target, done: now >= task.target, logged: now > 0 };
    }
    case "rest": {
      const done = h.rest.some(r => r.date === date);
      return { now: done ? 1 : 0, of: 1, done, logged: done };
    }
    case "test": {
      const v = h.strength.find(x => x.date === date && x[task.test!] !== undefined)?.[task.test!];
      return { now: v ?? 0, of: task.target, done: v !== undefined, logged: v !== undefined };
    }
  }
}

export function dayProgress(h: History, day: DayQuest): { done: number; of: number; complete: boolean } {
  const done = day.tasks.filter(t => taskProgress(h, day.date, t).done).length;
  return { done, of: day.tasks.length, complete: done === day.tasks.length };
}

/** The plan week to show for a date: its own week, week 1 before the plan, the boss week after. */
export function weekFor(date: ISODate): number {
  if (date < PLAN_START) return 1;
  if (date > BOSS_DATE) return PLAN_WEEKS;
  return weekOf(date)!;
}
