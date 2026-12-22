import type { History } from "./types";

export const XP = {
  runPerKm: 10,
  walkPerKm: 4,
  gymSession: 30,
  focusPerHour: 30,
  sleepNight: 10,
  sleepHours: 7,
  mock: 50,
  /** Manual entries are trusted less than synced ones. */
  manualWeight: 0.7,
};

/** XP from each log, trust-weighted. */
export function totalXp(h: History): number {
  let xp = 0;
  for (const a of h.activities) {
    xp += a.km * (a.type === "run" ? XP.runPerKm : XP.walkPerKm) * (a.source === "manual" ? XP.manualWeight : 1);
  }
  for (const g of h.gym) xp += XP.gymSession * Math.min(1, g.planned ? g.exercises.length / g.planned : 0);
  for (const f of h.focus) xp += (f.minutes / 60) * XP.focusPerHour;
  for (const s of h.sleep) if (s.hours >= XP.sleepHours) xp += XP.sleepNight;
  xp += h.mocks.length * XP.mock;
  return Math.round(xp);
}

/** XP needed to go from level L to L + 1. */
export function xpForLevel(level: number): number {
  return Math.round(100 * Math.pow(level, 1.6));
}

export interface Level { level: number; into: number; need: number; total: number }

export function levelFor(total: number): Level {
  let level = 1, left = total;
  while (left >= xpForLevel(level)) { left -= xpForLevel(level); level++; }
  return { level, into: left, need: xpForLevel(level), total };
}
