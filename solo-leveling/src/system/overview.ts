import type { History, ISODate, Rank } from "./types";
import { addDays, daysBetween } from "./time";
import { best5k, currentForm5k, longestRun } from "./running";
import { bossForecast, playerRank } from "./ranks";
import { BOSS_DATE, dailyQuests, dayProgress, PLAN_START } from "./plan";
import { levelFor, totalXp, type Level } from "./xp";
import { buildTrees } from "./trees";

export interface Overview {
  rank: Rank;
  level: Level;
  /** Days left to the boss, never negative. */
  bossDays: number;
  /** Forecast 20 km finish in seconds, when there is a 5K reading to project from. */
  forecast: number | null;
  /** Plan days finished so far, out of plan days elapsed (today included). Null before the plan starts. */
  quests: { cleared: number; elapsed: number } | null;
  /** Lifetime, everything logged up to asOf. */
  totals: { runKm: number; walkKm: number; runs: number; walks: number; activeDays: number; moveHours: number; gymSessions: number; focusHours: number; mocks: number };
  bestMock: number | null;
  /** Best clean 5K equivalent ever, and the best inside the last 28 days. */
  best5kSec: number | null;
  form5kSec: number | null;
  longestRunKm: number | null;
  trees: { id: string; name: string; rank: Rank; pct: number | null }[];
}

const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);

/** Where the player stands on a given day. Reads History only, never writes. */
export function overview(h: History, asOf: ISODate): Overview {
  const acts = h.activities.filter(a => a.date <= asOf);
  const km = (as: typeof acts, type: "run" | "walk") => sum(as.filter(a => a.type === type).map(a => a.km));

  let quests: Overview["quests"] = null;
  if (asOf >= PLAN_START) {
    const last = asOf < BOSS_DATE ? asOf : BOSS_DATE;
    const elapsed = daysBetween(PLAN_START, last) + 1;
    let cleared = 0;
    for (let i = 0; i < elapsed; i++) {
      const q = dailyQuests(addDays(PLAN_START, i), h);
      if (q && dayProgress(h, q).complete) cleared++;
    }
    quests = { cleared, elapsed };
  }

  return {
    rank: playerRank(h),
    level: levelFor(totalXp(h)),
    bossDays: Math.max(0, daysBetween(asOf, BOSS_DATE)),
    forecast: bossForecast(h, asOf),
    quests,
    totals: {
      runKm: km(acts, "run"), walkKm: km(acts, "walk"),
      runs: acts.filter(a => a.type === "run").length, walks: acts.filter(a => a.type === "walk").length,
      activeDays: new Set(acts.map(a => a.date)).size,
      moveHours: sum(acts.map(a => a.sec ?? 0)) / 3600,
      gymSessions: h.gym.filter(g => g.date <= asOf).length,
      focusHours: sum(h.focus.filter(f => f.date <= asOf).map(f => f.minutes)) / 60,
      mocks: h.mocks.filter(m => m.date <= asOf).length,
    },
    bestMock: Math.max(0, ...h.mocks.filter(m => m.date <= asOf).map(m => m.total)) || null,
    best5kSec: best5k(h.activities, asOf)?.value ?? null,
    form5kSec: currentForm5k(h.activities, asOf)?.value ?? null,
    longestRunKm: longestRun(h.activities, asOf)?.value ?? null,
    trees: buildTrees(h, asOf).map(t => ({ id: t.id, name: t.short, rank: t.rank, pct: t.progress.pct })),
  };
}
