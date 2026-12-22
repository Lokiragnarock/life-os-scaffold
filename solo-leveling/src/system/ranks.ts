import type { History, ISODate, Rank, RankRecord, TreeId } from "./types";
import { RANKS, TREE_IDS } from "./types";
import { addDays, fmtDuration, fmtKm, fmtPace, fmtShortDate, weekStart } from "./time";
import { best5k, bestMarathon, currentForm5k, first5k, firstRun, FORM_WINDOW_DAYS, forecast20k, longestRun, runs, type Reading } from "./running";
import { averagePace, walkGateCleared, walkGateProgress, walks, walksInWindow } from "./walking";
import { CRAFT, CRAFT_QUESTS, ENDURANCE, FOCUS, GMAT, gateLabel, RECOVERY, SPEED, STRENGTH, WALKING } from "./ladders";
import { longRunDays } from "./plan";

export interface Progress {
  tree: TreeId;
  /** 0–100, floored; null when the tree has no data yet. */
  pct: number | null;
  /** First reading (or the gate just cleared), as display text. */
  from: string | null;
  /** Current form, as display text. */
  now: string | null;
  /** Next gate, or null past the last set gate. */
  next: { rank: Rank; label: string } | null;
  /** Marker position on the bar (0–100), e.g. the all-time 5K PR. */
  mark?: { pct: number; label: string };
  /** Raw values behind pct, in the tree's unit. */
  anchor?: number;
  value?: number;
  gate?: number;
}

export function rankIndex(r: Rank): number {
  return RANKS.indexOf(r);
}
export function maxRank(a: Rank, b: Rank): Rank {
  return rankIndex(a) >= rankIndex(b) ? a : b;
}

/** (anchor − now) / (anchor − gate), clamped to 0–1. Works for lower-is-better and higher-is-better. */
export function fraction(anchor: number, now: number, gate: number): number {
  if (anchor === gate) return now === gate ? 1 : 0;
  return Math.min(1, Math.max(0, (anchor - now) / (anchor - gate)));
}
const pctOf = (f: number) => Math.floor(f * 100 + 1e-9);
const round1 = (n: number) => Math.round(n * 10) / 10;

// ---------- per-tree readings ----------

function sleepOn(h: History, d: ISODate): number | undefined {
  return h.sleep.find(s => s.date === d)?.hours;
}

function sleepWeeks(h: History, hours: number, until?: ISODate): { week: ISODate; nights: number }[] {
  const logs = h.sleep.filter(s => !until || s.date <= until);
  if (!logs.length) return [];
  const first = weekStart(logs.reduce((m, s) => (s.date < m ? s.date : m), logs[0].date));
  const last = weekStart(until ?? logs.reduce((m, s) => (s.date > m ? s.date : m), logs[0].date));
  const out: { week: ISODate; nights: number }[] = [];
  for (let w = first; w <= last; w = addDays(w, 7)) {
    const end = addDays(w, 6);
    out.push({ week: w, nights: logs.filter(s => s.date >= w && s.date <= end && s.hours >= hours).length });
  }
  return out;
}

function focusWeeks(h: History, until?: ISODate): { week: ISODate; hours: number }[] {
  const blocks = h.focus.filter(b => !until || b.date <= until);
  if (!blocks.length) return [];
  const first = weekStart(blocks.reduce((m, b) => (b.date < m ? b.date : m), blocks[0].date));
  const last = weekStart(until ?? blocks.reduce((m, b) => (b.date > m ? b.date : m), blocks[0].date));
  const out: { week: ISODate; hours: number }[] = [];
  for (let w = first; w <= last; w = addDays(w, 7)) {
    const end = addDays(w, 6);
    out.push({ week: w, hours: blocks.filter(b => b.date >= w && b.date <= end).reduce((s, b) => s + b.minutes, 0) / 60 });
  }
  return out;
}

function longestStreak<T>(xs: T[], ok: (x: T) => boolean): number {
  let best = 0, cur = 0;
  for (const x of xs) { cur = ok(x) ? cur + 1 : 0; best = Math.max(best, cur); }
  return best;
}
function trailingStreak<T>(xs: T[], ok: (x: T) => boolean): number {
  let n = 0;
  for (let i = xs.length - 1; i >= 0 && ok(xs[i]); i--) n++;
  return n;
}

function strengthBest(h: History, key: "pushups" | "pullups"): number | undefined {
  const vs = h.strength.map(t => t[key]).filter((v): v is number => v !== undefined);
  return vs.length ? Math.max(...vs) : undefined;
}
function strengthLatest(h: History, key: "pushups" | "pullups", asOf: ISODate): Reading | null {
  const ts = h.strength.filter(t => t[key] !== undefined && t.date <= asOf).sort((a, b) => (a.date < b.date ? -1 : 1));
  const t = ts[ts.length - 1];
  return t ? { value: t[key]!, date: t.date } : null;
}

function craftSubmitted(h: History): number {
  return CRAFT_QUESTS.filter(q => h.milestones.some(m => m.id === `${q.id}.${q.steps[q.steps.length - 1].id}`)).length;
}

function mocksSorted(h: History, asOf?: ISODate) {
  return h.mocks.filter(m => !asOf || m.date <= asOf).sort((a, b) => (a.date < b.date ? -1 : 1));
}

// ---------- gates ----------

const GATES: Record<TreeId, readonly { rank: Rank }[]> = {
  speed: SPEED, endurance: ENDURANCE, walking: WALKING, strength: STRENGTH,
  recovery: RECOVERY, gmat: GMAT, focus: FOCUS, craft: CRAFT,
};

function cleared(tree: TreeId, i: number, h: History): boolean {
  const acts = h.activities;
  switch (tree) {
    case "speed": { const b = best5k(acts); return !!b && b.value <= SPEED[i].sec; }
    case "endurance": {
      const g = ENDURANCE[i];
      if (g.maxSec) { const m = bestMarathon(acts); return !!m && m.value <= g.maxSec; }
      const l = longestRun(acts); return !!l && l.value >= g.km;
    }
    case "walking": return walkGateCleared(acts, WALKING[i]) !== null;
    case "strength": {
      const g = STRENGTH[i];
      return (strengthBest(h, "pushups") ?? 0) >= g.pushups && (strengthBest(h, "pullups") ?? 0) >= g.pullups;
    }
    case "recovery": {
      const g = RECOVERY[i];
      if (g.kind === "longRunSleep") {
        return longestStreak(longRunDays(), d => (sleepOn(h, d.date) ?? 0) >= g.hours) >= g.count;
      }
      return longestStreak(sleepWeeks(h, g.hours), w => w.nights >= g.nights) >= g.weeks;
    }
    case "gmat": return h.mocks.some(m => m.total >= GMAT[i].score);
    case "focus": { const g = FOCUS[i]; return longestStreak(focusWeeks(h), w => w.hours >= g.hours) >= g.weeks; }
    case "craft": return craftSubmitted(h) >= CRAFT[i].submitted;
  }
}

/** True when the gate for `rank` is met on its own condition. */
export function gateCleared(tree: TreeId, rank: Rank, h: History): boolean {
  const i = GATES[tree].findIndex(g => g.rank === rank);
  return i >= 0 && cleared(tree, i, h);
}

/** Highest gate cleared on its own condition. Lower gates left uncleared are broken through. */
export function earnedRank(tree: TreeId, h: History): Rank {
  const gates = GATES[tree];
  for (let i = gates.length - 1; i >= 0; i--) if (cleared(tree, i, h)) return gates[i].rank;
  return "F";
}

/** A gate below the held rank that was not cleared on its own condition: beaten by breaking through. */
export function gateBroken(tree: TreeId, rank: Rank, h: History): boolean {
  return rankIndex(rankOf(tree, h)) >= rankIndex(rank) && !gateCleared(tree, rank, h);
}

/** Stored rank ratcheted with what the history earns. Never lower than before. */
export function rankOf(tree: TreeId, h: History): Rank {
  return maxRank(h.ranks[tree]?.rank ?? "F", earnedRank(tree, h));
}

/** Writes any newly earned ranks into history. A rank already held is never lowered. */
export function settleRanks(h: History, asOf: ISODate): History {
  const ranks: Partial<Record<TreeId, RankRecord>> = { ...h.ranks };
  let changed = false;
  for (const tree of TREE_IDS) {
    const earned = earnedRank(tree, h), held = h.ranks[tree]?.rank ?? "F";
    if (rankIndex(earned) > rankIndex(held)) { ranks[tree] = { rank: earned, date: asOf }; changed = true; }
  }
  return changed ? { ...h, ranks } : h;
}

/** The player's overall rank: the lowest across all trees. */
export function playerRank(h: History): Rank {
  return TREE_IDS.map(t => rankOf(t, h)).reduce((m, r) => (rankIndex(r) < rankIndex(m) ? r : m), "S" as Rank);
}

// ---------- form ----------

export interface Form { value: number; text: string; date?: ISODate }

/** Current form: moves up and down, unlike rank. */
export function currentForm(tree: TreeId, h: History, asOf: ISODate): Form | null {
  const acts = h.activities;
  switch (tree) {
    case "speed": { const f = currentForm5k(acts, asOf); return f && { value: f.value, text: fmtDuration(f.value), date: f.date }; }
    case "endurance": {
      const f = longestRun(runs(acts, asOf).filter(a => a.date > addDays(asOf, -FORM_WINDOW_DAYS)));
      return f && { value: f.value, text: `${fmtKm(f.value)} km`, date: f.date };
    }
    case "walking": {
      const p = averagePace(walksInWindow(acts, asOf));
      return p === null ? null : { value: p, text: fmtPace(p) };
    }
    case "strength": {
      const p = strengthLatest(h, "pushups", asOf), u = strengthLatest(h, "pullups", asOf);
      if (!p && !u) return null;
      return { value: p?.value ?? 0, text: `${p ? p.value : "—"} push-ups · ${u ? u.value : "—"} pull-ups` };
    }
    case "recovery": {
      const nights = h.sleep.filter(s => s.date <= asOf && s.date > addDays(asOf, -7));
      if (!nights.length) return null;
      const avg = nights.reduce((s, n) => s + n.hours, 0) / nights.length;
      return { value: avg, text: `${round1(avg)} h avg` };
    }
    case "gmat": { const ms = mocksSorted(h, asOf); const m = ms[ms.length - 1]; return m ? { value: m.total, text: String(m.total), date: m.date } : null; }
    case "focus": {
      if (!h.focus.length) return null;
      const hrs = h.focus.filter(b => b.date <= asOf && b.date > addDays(asOf, -7)).reduce((s, b) => s + b.minutes, 0) / 60;
      return { value: hrs, text: `${round1(hrs)} h this week` };
    }
    case "craft": {
      if (!h.milestones.length) return null;
      const n = craftSubmitted(h);
      return { value: n, text: `${n} submitted` };
    }
  }
}

// ---------- progress ----------

export function progressToNext(tree: TreeId, h: History, asOf: ISODate): Progress {
  const rank = rankOf(tree, h), gates = GATES[tree];
  const i = gates.findIndex(g => rankIndex(g.rank) > rankIndex(rank));
  const form = currentForm(tree, h, asOf);
  const next = i < 0 ? null : { rank: gates[i].rank, label: gateLabel(tree, gates[i].rank) };
  const base: Progress = { tree, pct: null, from: null, now: form?.text ?? null, next };
  const acts = h.activities;

  switch (tree) {
    case "speed": {
      const first = first5k(acts);
      if (!first) return base;
      const anchor = i > 0 ? SPEED[i - 1].sec : first.value;
      const from = i > 0 ? `${fmtDuration(anchor)} · ${gates[i - 1].rank}` : `${fmtDuration(anchor)} · ${fmtShortDate(first.date)}`;
      if (i < 0) return { ...base, pct: 100, from };
      const gate = SPEED[i].sec, value = form?.value ?? anchor;
      const pr = h.profile.allTime5kSec;
      const mark = pr && pr < anchor ? { pct: round1(fraction(anchor, pr, gate) * 100), label: `PR ${fmtDuration(pr)}` } : undefined;
      return { ...base, pct: pctOf(fraction(anchor, value, gate)), from, anchor, value, gate, mark };
    }
    case "endurance": {
      const first = firstRun(acts);
      if (!first) return base;
      if (i < 0) return { ...base, pct: 100, from: `${fmtKm(first.value)} km · ${fmtShortDate(first.date)}` };
      const g = ENDURANCE[i];
      if (g.maxSec) {
        const firstM = runs(acts).find(a => a.km >= g.km && a.sec && !a.flagged);
        const m = bestMarathon(acts, asOf);
        const from = firstM ? `${fmtDuration(firstM.sec!)} · ${fmtShortDate(firstM.date)}` : null;
        return { ...base, pct: firstM && m ? pctOf(fraction(firstM.sec!, m.value, g.maxSec)) : 0, from, now: m ? fmtDuration(m.value) : null };
      }
      const anchor = i > 0 ? ENDURANCE[i - 1].km : first.value;
      const from = i > 0 ? `${fmtKm(anchor)} km · ${gates[i - 1].rank}` : `${fmtKm(anchor)} km · ${fmtShortDate(first.date)}`;
      const value = form?.value ?? anchor;
      return { ...base, pct: pctOf(fraction(anchor, value, g.km)), from, anchor, value, gate: g.km };
    }
    case "walking": {
      const ws = walks(acts);
      if (!ws.length) return base;
      const start = averagePace(ws.filter(a => a.date <= addDays(ws[0].date, 29)));
      const from = start === null ? null : `${fmtPace(start)} · ${fmtShortDate(ws[0].date)}`;
      if (i < 0) return { ...base, pct: 100, from };
      const p = walkGateProgress(acts, WALKING[i], asOf);
      return { ...base, pct: pctOf(p.met / p.of), from, now: `${form?.text ?? "—"} · ${p.met}/${p.of} walks`, anchor: 0, value: p.met, gate: p.of };
    }
    case "strength": {
      if (!h.strength.length) return base;
      const firstP = [...h.strength].sort((a, b) => (a.date < b.date ? -1 : 1)).find(t => t.pushups !== undefined);
      const from = firstP ? `${firstP.pushups} push-ups · ${fmtShortDate(firstP.date)}` : null;
      if (i < 0) return { ...base, pct: 100, from };
      const g = STRENGTH[i], prev = i > 0 ? STRENGTH[i - 1] : { pushups: firstP?.pushups ?? 0, pullups: 0 };
      const p = strengthLatest(h, "pushups", asOf)?.value ?? prev.pushups;
      const u = strengthLatest(h, "pullups", asOf)?.value ?? prev.pullups;
      const f = (fraction(prev.pushups, p, g.pushups) + fraction(prev.pullups, u, g.pullups)) / 2;
      return { ...base, pct: pctOf(f), from };
    }
    case "recovery": {
      if (!h.sleep.length) return base;
      const first = [...h.sleep].sort((a, b) => (a.date < b.date ? -1 : 1))[0];
      const from = `${first.hours} h · ${fmtShortDate(first.date)}`;
      if (i < 0) return { ...base, pct: null, from };
      const g = RECOVERY[i];
      if (g.kind === "longRunSleep") {
        const past = longRunDays().filter(d => d.date <= asOf).slice(-g.count);
        const met = trailingStreak(past, d => (sleepOn(h, d.date) ?? 0) >= g.hours);
        return { ...base, pct: pctOf(met / g.count), from, value: met, gate: g.count };
      }
      const met = trailingStreak(sleepWeeks(h, g.hours, asOf), w => w.nights >= g.nights);
      return { ...base, pct: pctOf(Math.min(met, g.weeks) / g.weeks), from, value: met, gate: g.weeks };
    }
    case "gmat": {
      const ms = mocksSorted(h);
      if (!ms.length) return base;
      if (i < 0) return { ...base, pct: 100, from: `${ms[0].total} · ${fmtShortDate(ms[0].date)}` };
      const anchor = i > 0 ? GMAT[i - 1].score : ms[0].total;
      const from = i > 0 ? `${anchor} · ${gates[i - 1].rank}` : `${anchor} · ${fmtShortDate(ms[0].date)}`;
      const value = form?.value ?? anchor, gate = GMAT[i].score;
      return { ...base, pct: pctOf(fraction(anchor, value, gate)), from, anchor, value, gate };
    }
    case "focus": {
      if (!h.focus.length) return base;
      const first = [...h.focus].sort((a, b) => (a.date < b.date ? -1 : 1))[0];
      const from = `${first.minutes} min · ${fmtShortDate(first.date)}`;
      if (i < 0) return { ...base, pct: 100, from };
      const g = FOCUS[i];
      if (g.weeks > 1) {
        const met = trailingStreak(focusWeeks(h, asOf), w => w.hours >= g.hours);
        return { ...base, pct: pctOf(Math.min(met, g.weeks) / g.weeks), from };
      }
      const anchor = i > 0 ? FOCUS[i - 1].hours : 0, value = form?.value ?? 0;
      return { ...base, pct: pctOf(fraction(anchor, value, g.hours)), from, anchor, value, gate: g.hours };
    }
    case "craft": {
      if (!h.milestones.length) return base;
      const from = `${CRAFT_QUESTS.length} side quests`;
      if (i < 0) return { ...base, pct: 100, from };
      const done = new Set(h.milestones.map(m => m.id));
      const open = CRAFT_QUESTS.filter(q => !done.has(`${q.id}.${q.steps[q.steps.length - 1].id}`));
      const best = Math.max(0, ...open.map(q => q.steps.filter(s => done.has(`${q.id}.${s.id}`)).length / q.steps.length));
      return { ...base, pct: pctOf(best), from };
    }
  }
}

/** Forecast finish for the 20 km boss from current 5K form. */
export function bossForecast(h: History, asOf: ISODate): number | null {
  const f = currentForm5k(h.activities, asOf) ?? best5k(h.activities, asOf);
  return f ? forecast20k(f.value) : null;
}
