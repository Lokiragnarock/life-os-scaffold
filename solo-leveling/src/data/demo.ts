import type { Activity, History } from "../system/types";
import { parseDuration } from "../system/time";

/** Made-up history used by the tests. Swap it into seed.ts to see the app filled in. */
type Row = [date: string, type: Activity["type"], km: number, time: string, flagged?: true];
const ROWS: Row[] = [
  ["2026-08-28", "walk", 6, "1:00:00"],
  ["2026-08-31", "run", 2, "15:00"],
  ["2026-09-04", "run", 3, "22:30"],
  // Timer left running: distance counts, pace doesn't.
  ["2026-09-04", "walk", 8, "2:30:00", true],
  ["2026-09-16", "run", 5, "31:00"],
  ["2026-09-16", "walk", 15, "2:00:00"],
  ["2026-09-20", "walk", 8, "1:20:00"],
  ["2026-09-23", "run", 6, "45:00"],
  ["2026-10-02", "walk", 13, "1:57:00"],
  ["2026-10-05", "run", 5, "27:15"],
  ["2026-10-11", "run", 10, "1:15:00"],
  ["2026-11-15", "run", 15, "2:15:00"],
  ["2026-12-01", "run", 55, "9:00:00"],
];

export const DEMO: History = {
  profile: { name: "Player", allTime5kSec: parseDuration("28:30") },
  activities: ROWS.map(([date, type, km, time, flagged], i) => ({
    id: `seed:${date}:${type}:${i}`,
    date, type, km, sec: parseDuration(time), source: "manual", seed: true,
    ...(flagged ? { flagged } : {}),
  })),
  sleep: [],
  gym: [],
  draws: [],
  strength: [{ date: "2026-09-27", pushups: 6, seed: true }],
  focus: [{ date: "2026-09-14", minutes: 30, tag: "mind", seed: true }],
  mocks: [{ date: "2026-08-17", total: 505, source: "official", seed: true }],
  milestones: [],
  rest: [],
  ranks: {},
};
