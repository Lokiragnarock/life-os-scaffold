import type { Activity, ISODate } from "./types";
import { addDays, daysBetween } from "./time";

export const WALK_WINDOW_DAYS = 14;
/** Four walks a week for two weeks. */
export const WALKS_PER_WINDOW = 8;

export interface WalkGate { km: number; pace: number }

export function walks(acts: readonly Activity[], until?: ISODate): Activity[] {
  return acts
    .filter(a => a.type === "walk" && (!until || a.date <= until))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** Seconds per km, or null when the time can't be trusted or wasn't logged. */
export function sessionPace(a: Activity): number | null {
  return a.flagged || !a.sec ? null : a.sec / a.km;
}

/** Distance always counts; pace is checked only where it is known. */
export function meetsWalkGate(a: Activity, g: WalkGate): boolean {
  const p = sessionPace(a);
  return a.km >= g.km && (p === null || p <= g.pace);
}

export function walksInWindow(acts: readonly Activity[], end: ISODate, days = WALK_WINDOW_DAYS): Activity[] {
  const from = addDays(end, -(days - 1));
  return walks(acts, end).filter(a => a.date >= from);
}

/** Distance-weighted average pace over walks with a trusted time. */
export function averagePace(ws: readonly Activity[]): number | null {
  const timed = ws.filter(a => sessionPace(a) !== null);
  const km = timed.reduce((s, a) => s + a.km, 0);
  return km ? timed.reduce((s, a) => s + a.sec!, 0) / km : null;
}

/**
 * Cleared when 8 walks in a row, all inside 14 days, each meet the gate.
 * "Every walk" means no short or slow walk sits between them.
 */
export function walkGateCleared(acts: readonly Activity[], g: WalkGate, until?: ISODate): ISODate | null {
  const ws = walks(acts, until);
  let streak: Activity[] = [];
  for (const w of ws) {
    if (!meetsWalkGate(w, g)) { streak = []; continue; }
    streak.push(w);
    if (streak.length >= WALKS_PER_WINDOW) {
      const first = streak[streak.length - WALKS_PER_WINDOW];
      if (daysBetween(first.date, w.date) < WALK_WINDOW_DAYS) return w.date;
    }
  }
  return null;
}

/** Share of the last two weeks' walks that meet the gate, out of at least 8. */
export function walkGateProgress(acts: readonly Activity[], g: WalkGate, asOf: ISODate): { met: number; of: number } {
  const ws = walksInWindow(acts, asOf);
  return { met: ws.filter(a => meetsWalkGate(a, g)).length, of: Math.max(WALKS_PER_WINDOW, ws.length) };
}
