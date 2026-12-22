import type { Activity, GymSessionKind, History, ISODate } from "./types";
import { settleRanks } from "./ranks";
import { allot, canCancel } from "./plan";

/** Where History lives. localStorage for now; a database later behind the same interface. */
export interface Store {
  load(): History;
  save(h: History): void;
}

export type Saved = Omit<History, "profile">;
export const KEYS = ["activities", "sleep", "gym", "draws", "strength", "focus", "mocks", "milestones", "rest"] as const;

/** Only the player's own logs are saved; the baseline is merged back in on load. */
export function strip(h: History): Saved {
  const out = { ranks: h.ranks } as Saved;
  for (const k of KEYS) (out[k] as unknown[]) = (h[k] as { seed?: true }[]).filter(x => !x.seed);
  return out;
}
export function merge(seed: History, saved: Partial<Saved>): History {
  const out: History = { ...seed, ranks: { ...seed.ranks, ...(saved.ranks ?? {}) } };
  for (const k of KEYS) (out[k] as unknown[]) = [...seed[k], ...((saved[k] as unknown[]) ?? [])];
  return out;
}

export function memoryStore(seed: History): Store {
  let saved: Saved = strip(seed);
  return {
    load: () => merge(seed, saved),
    save: h => { saved = JSON.parse(JSON.stringify(strip(h))); },
  };
}

export function localStorageStore(seed: History, key = "the-system/history/v1", storage: Pick<Storage, "getItem" | "setItem"> | null = safeStorage()): Store {
  return {
    load() {
      try { return merge(seed, JSON.parse(storage?.getItem(key) ?? "{}") ?? {}); } catch { return merge(seed, {}); }
    },
    save(h) {
      try { storage?.setItem(key, JSON.stringify(strip(h))); } catch { /* private mode or full: keep going in memory */ }
    },
  };
}

function safeStorage(): Storage | null {
  try { return typeof localStorage === "undefined" ? null : localStorage; } catch { return null; }
}

// ---------- logging: pure History → History, each followed by settleRanks ----------

const settle = (h: History, date: ISODate) => settleRanks(h, date);

/** Sets the day's total for a run or walk; synced activities stay, the manual entry makes up the rest. */
export function setDistance(h: History, date: ISODate, type: Activity["type"], km: number, sec?: number): History {
  const synced = h.activities.filter(a => a.date === date && a.type === type && a.source !== "manual");
  const syncedKm = synced.reduce((s, a) => s + a.km, 0);
  const others = h.activities.filter(a => !(a.date === date && a.type === type && a.source === "manual"));
  const manualKm = Math.round((km - syncedKm) * 100) / 100;
  const add: Activity[] = manualKm > 0
    ? [{ id: `manual:${date}:${type}`, date, type, km: manualKm, ...(sec ? { sec } : {}), source: "manual" }]
    : [];
  return settle({ ...h, activities: [...others, ...add] }, date);
}

/** Adds or replaces a synced activity by id (Strava import). */
export function upsertActivity(h: History, a: Activity): History {
  return settle({ ...h, activities: [...h.activities.filter(x => x.id !== a.id), a] }, a.date);
}

export function setSleep(h: History, date: ISODate, hours: number | null): History {
  const rest = h.sleep.filter(s => s.date !== date);
  return settle({ ...h, sleep: hours === null ? rest : [...rest, { date, hours }] }, date);
}

/** Sets the day's mental reps total in minutes; null or 0 clears it. */
export function setFocus(h: History, date: ISODate, minutes: number | null): History {
  const rest = h.focus.filter(f => !(f.date === date && f.tag === "mind" && !f.seed));
  return settle({ ...h, focus: minutes && minutes > 0 ? [...rest, { date, minutes, tag: "mind" }] : rest }, date);
}

export function setRest(h: History, date: ISODate, taken: boolean): History {
  const rest = h.rest.filter(r => r.date !== date);
  return settle({ ...h, rest: taken ? [...rest, { date }] : rest }, date);
}

export function setGym(h: History, date: ISODate, session: GymSessionKind, exercises: string[], planned: number): History {
  const rest = h.gym.filter(g => !(g.date === date && g.session === session));
  return settle({ ...h, gym: exercises.length ? [...rest, { date, session, exercises, planned }] : rest }, date);
}

/** Work out: draws a random session still unused this plan week for the date. No-op when none can be allotted. */
export function allotGym(h: History, date: ISODate, rng: () => number = Math.random): History {
  const session = allot(h, date, rng);
  return session ? settle({ ...h, draws: [...h.draws, { date, session }] }, date) : h;
}

/** Returns the day's session to the pool, only while no exercise is ticked. */
export function cancelGym(h: History, date: ISODate): History {
  return canCancel(h, date) ? settle({ ...h, draws: h.draws.filter(d => d.date !== date) }, date) : h;
}

export function setTest(h: History, date: ISODate, which: "pushups" | "pullups", reps: number | null): History {
  const cur = h.strength.find(t => t.date === date && !t.seed);
  const others = h.strength.filter(t => t !== cur);
  const next = { ...(cur ?? { date }), [which]: reps ?? undefined };
  if (reps === null) delete next[which];
  const keep = next.pushups !== undefined || next.pullups !== undefined;
  return settle({ ...h, strength: keep ? [...others, next] : others }, date);
}
