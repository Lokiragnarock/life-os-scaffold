import type { Activity, ISODate } from "./types";
import { addDays } from "./time";

export interface Reading { value: number; date: ISODate }

const MIN_5K_EQ_KM = 3;
export const FORM_WINDOW_DAYS = 28;

function byDate(a: { date: ISODate }, b: { date: ISODate }): number {
  return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
}

export function runs(acts: readonly Activity[], until?: ISODate): Activity[] {
  return acts.filter(a => a.type === "run" && (!until || a.date <= until)).sort(byDate);
}

/** Pace × 5, for unflagged runs of 3 km or more with a time. */
export function fiveKEquivalent(a: Activity): number | null {
  if (a.type !== "run" || a.flagged || !a.sec || a.km < MIN_5K_EQ_KM) return null;
  return (a.sec / a.km) * 5;
}

function fiveKReadings(acts: readonly Activity[], until?: ISODate): Reading[] {
  return runs(acts, until).flatMap(a => {
    const v = fiveKEquivalent(a);
    return v === null ? [] : [{ value: v, date: a.date }];
  });
}

function minBy(rs: Reading[]): Reading | null {
  return rs.reduce<Reading | null>((m, r) => (!m || r.value < m.value ? r : m), null);
}
function maxBy(rs: Reading[]): Reading | null {
  return rs.reduce<Reading | null>((m, r) => (!m || r.value > m.value ? r : m), null);
}

/** The first 5K-equivalent on record: the anchor for Speed progress. */
export function first5k(acts: readonly Activity[]): Reading | null {
  return fiveKReadings(acts)[0] ?? null;
}

export function best5k(acts: readonly Activity[], until?: ISODate): Reading | null {
  return minBy(fiveKReadings(acts, until));
}

/** Best 5K-equivalent in the 28 days up to and including asOf. */
export function currentForm5k(acts: readonly Activity[], asOf: ISODate): Reading | null {
  const from = addDays(asOf, -(FORM_WINDOW_DAYS - 1));
  return minBy(fiveKReadings(acts, asOf).filter(r => r.date >= from));
}

/** Flagged runs still count: distance is trustworthy even when the timer isn't. */
export function longestRun(acts: readonly Activity[], until?: ISODate): Reading | null {
  return maxBy(runs(acts, until).map(a => ({ value: a.km, date: a.date })));
}

export function firstRun(acts: readonly Activity[]): Reading | null {
  const r = runs(acts)[0];
  return r ? { value: r.km, date: r.date } : null;
}

export const MARATHON_KM = 42.195;

/** Fastest unflagged run of marathon distance or more. */
export function bestMarathon(acts: readonly Activity[], until?: ISODate): Reading | null {
  return minBy(runs(acts, until)
    .filter(a => a.km >= MARATHON_KM && a.sec && !a.flagged)
    .map(a => ({ value: a.sec!, date: a.date })));
}

export function riegel(t1: number, d1: number, d2: number, k = 1.06): number {
  return t1 * Math.pow(d2 / d1, k);
}

/** A first-ever 20 km: Riegel from the 5K, plus 7% for thin long-run history. */
export function forecast20k(t5k: number): number {
  return riegel(t5k, 5, 20) * 1.07;
}
