import type { History, ISODate, Rank, TreeId } from "./types";
import { TREE_IDS } from "./types";
import { addDays, fmtDuration, fmtHoursMinutes, fmtKm, fmtPace, fmtShortDate } from "./time";
import { best5k, first5k, firstRun, longestRun, runs } from "./running";
import { averagePace, sessionPace, walks } from "./walking";
import { CRAFT_QUESTS, ENDURANCE, FOCUS, GMAT, GMAT_TARGET, gateLabel, SPEED, STRENGTH, WALKING } from "./ladders";
import { currentForm, gateBroken, progressToNext, rankIndex, rankOf, bossForecast, type Progress } from "./ranks";
import { BOSS_DATE, BOSS_KM, dailyQuests, longRunDays, PLAN_START, PLAN_WEEKS, taskProgress, TEMPOS, tempoDays, THU_WALKS, weekDates, weekOf, type TaskKind } from "./plan";

export type NodeState = "done" | "now" | "lock" | "need" | "broken";
export type NodeKind = "node" | "gate" | "boss";

export interface TreeNode {
  id: string;
  /** Tier: distance from the root along the tree. */
  t: number;
  /** Lane: offset across the tree. */
  l: number;
  label: string;
  sub: string;
  kind: NodeKind;
  state: NodeState;
}

export interface Tree {
  id: TreeId;
  name: string;
  short: string;
  sub: string;
  rank: Rank;
  progress: Progress;
  facts: { label: string; value: string }[];
  nodes: TreeNode[];
  edges: [string, string][];
}

interface Spec { id: string; t: number; l: number; label: string; sub?: string; kind?: NodeKind; done: boolean; need?: boolean; broken?: boolean }

/** done → done; otherwise live ("now", or "need" when data is missing) once any parent is done; else locked. */
function resolve(specs: Spec[], edges: [string, string][]): TreeNode[] {
  const done = new Set(specs.filter(s => s.done || s.broken).map(s => s.id));
  return specs.map(s => {
    const parents = edges.filter(e => e[1] === s.id).map(e => e[0]);
    const live = !parents.length || parents.some(p => done.has(p));
    const state: NodeState = s.done && s.broken ? "broken" : s.done ? "done" : live ? (s.need ? "need" : "now") : "lock";
    return { id: s.id, t: s.t, l: s.l, label: s.label, sub: s.sub ?? "", kind: s.kind ?? "node", state };
  });
}

function edgeList(s: string): [string, string][] {
  return s.split(" ").map(e => e.split("-") as [string, string]);
}

function planDone(h: History, date: ISODate, kind: TaskKind): boolean {
  const q = dailyQuests(date, h);
  const task = q?.tasks.find(t => t.kind === kind);
  return !!task && taskProgress(h, date, task).done;
}

const has = (h: History, tree: TreeId, r: Rank) => rankIndex(rankOf(tree, h)) >= rankIndex(r);
const brk = (h: History, tree: TreeId, r: Rank) => gateBroken(tree, r, h);
const gate = (tree: TreeId, r: Rank) => `${r} Gate`;

/** One gate node per rank, so the map shows the whole climb instead of a collapsed "C → S". */
function gates(h: History, tree: TreeId, ranks: Rank[], t0: number, l: number, sub: (r: Rank) => string): { specs: Spec[]; edges: string } {
  const specs = ranks.map((r, i): Spec => ({ id: `g${r.toLowerCase()}`, t: t0 + i, l, label: gate(tree, r), sub: sub(r), kind: r === "S" ? "boss" : "gate", done: has(h, tree, r), broken: brk(h, tree, r) }));
  const edges = ranks.slice(1).map((r, i) => `g${ranks[i].toLowerCase()}-g${r.toLowerCase()}`).join(" ");
  return { specs, edges };
}
const totalKm = (h: History, type: "run" | "walk") => h.activities.filter(a => a.type === type).reduce((s, a) => s + a.km, 0);

// ---------- trees ----------

function speed(h: History, asOf: ISODate): Spec[] {
  const acts = h.activities, first = first5k(acts), form = currentForm("speed", h, asOf), best = best5k(acts);
  const pr = h.profile.allTime5kSec;
  const tempos = tempoDays(), paced = TEMPOS.flatMap(t => (t.kind === "tempo" ? [t.pace] : []));
  const trials = tempos.filter(t => t.tempo.kind === "trial");
  const lastTempo = [...tempos].reverse().find(t => t.tempo.kind === "tempo")!;
  return [
    { id: "a", t: 0, l: 0, label: "Finish a 5K", sub: "F rank", done: runs(acts).some(a => a.km >= 5) },
    { id: "b", t: 1, l: 0, label: "Comeback", sub: first ? `${fmtPace(first.value / 5)} · ${fmtShortDate(first.date)}` : "", done: !!first },
    { id: "c", t: 2, l: 0, label: form ? `Form ${form.text}` : "Form", sub: form?.date ? fmtShortDate(form.date) : "", done: !!form },
    { id: "tp", t: 3, l: -1, label: "Tempo ladder", sub: `${fmtPace(paced[0])} → ${fmtPace(paced[paced.length - 1])}`, done: planDone(h, lastTempo.date, "run") },
    { id: "t1", t: 3, l: 1, label: "Time trial 1", sub: `Week ${trials[0].week}`, done: planDone(h, trials[0].date, "run") },
    { id: "d", t: 4, l: 0, label: pr ? `Reclaim ${fmtDuration(pr)}` : "Reclaim PR", sub: "All-time PR", done: !!pr && !!best && best.value <= pr },
    { id: "t2", t: 5, l: 1, label: "Time trial 2", sub: `Week ${trials[1].week}`, done: planDone(h, trials[1].date, "run") },
    { id: "e", t: 6, l: 0, label: gate("speed", "E"), sub: `5K under ${fmtDuration(SPEED[0].sec)}`, kind: "gate", done: has(h, "speed", "E"), broken: brk(h, "speed", "E") },
    { id: "f", t: 7, l: 0, label: gate("speed", "D"), sub: `5K under ${fmtDuration(SPEED[1].sec)}`, kind: "gate", done: has(h, "speed", "D"), broken: brk(h, "speed", "D") },
    ...gates(h, "speed", ["C", "B", "A", "S"], 8, 0, r => gateLabel("speed", r)).specs,
    // Volume branch
    { id: "v1", t: 2, l: -2, label: "10 runs", sub: "Logged", done: runs(acts).length >= 10 },
    { id: "v2", t: 4, l: -2, label: "50 km run", sub: "Total distance", done: totalKm(h, "run") >= 50 },
    { id: "v3", t: 6, l: -2, label: "100 km run", sub: "Total distance", done: totalKm(h, "run") >= 100 },
    { id: "v4", t: 9, l: -2, label: "250 km run", sub: "Total distance", done: totalKm(h, "run") >= 250 },
    // Pace branch
    { id: "p1", t: 3, l: 2, label: "Sub-6:30 pace", sub: "Any 5K+ run", done: !!best && best.value <= 32.5 * 60 },
    { id: "p2", t: 5, l: 3, label: "Sub-30 5K", sub: "Any 5K+ run", done: !!best && best.value <= 30 * 60 },
    { id: "p3", t: 8, l: 3, label: "Sub-26 5K", sub: "Any 5K+ run", done: !!best && best.value <= 26 * 60 },
    { id: "p4", t: 10, l: 3, label: "Sub-21 5K", sub: "Any 5K+ run", done: !!best && best.value <= 21 * 60 },
  ];
}
const SPEED_EDGES = "a-b b-c c-tp c-t1 tp-d t1-d d-t2 d-e t2-e e-f f-gc gc-gb gb-ga ga-gs c-v1 v1-v2 v2-v3 v3-v4 t1-p1 p1-p2 p2-p3 p3-p4";

function endurance(h: History): Spec[] {
  const acts = h.activities, first = firstRun(acts), longest = longestRun(acts);
  const lr = longRunDays();
  const reached = (km: number, from: ISODate) => runs(acts).some(a => a.km >= km && a.date >= from);
  const weekStartOf = (w: number) => addDays(PLAN_START, (w - 1) * 7);
  const note: Record<number, string> = { 4: " · recovery", 8: " · peak", 9: " · taper" };
  const rung = (w: number, id: string, t: number, l: number): Spec => {
    const r = lr[w - 1];
    return { id, t, l, label: `${fmtKm(r.km)} km`, sub: `Week ${w}${note[w] ?? ""}`, done: reached(r.km, weekStartOf(w)) };
  };
  const week1 = lr[0].date;
  return [
    { id: "a", t: 0, l: 0, label: first ? `${fmtKm(first.value)} km` : "First run", sub: first ? `First run · ${fmtShortDate(first.date)}` : "", done: !!first },
    { id: "b", t: 1, l: 0, label: longest ? `${fmtKm(longest.value)} km` : "Longest run", sub: longest ? `Longest · ${fmtShortDate(longest.date)}` : "", done: !!longest },
    { id: "sl", t: 2, l: -1, label: "7 h sleep first", sub: "Night before", done: (h.sleep.find(s => s.date === week1)?.hours ?? 0) >= 7, need: !h.sleep.length },
    rung(1, "w1", 2, 0), rung(2, "w2", 3, 0), rung(3, "w3", 4, 0), rung(4, "rw", 5, 1),
    { id: "e", t: 6, l: 0, label: `${gate("endurance", "E")} · ${gateLabel("endurance", "E")}`, sub: `Week ${lr.findIndex(r => r.km >= ENDURANCE[0].km) + 1}`, kind: "gate", done: has(h, "endurance", "E"), broken: brk(h, "endurance", "E") },
    rung(6, "w6", 7, 0), rung(7, "w7", 8, 0), rung(8, "w8", 9, 0), rung(9, "tp", 10, 1),
    { id: "boss", t: 11, l: 0, label: `${BOSS_KM} km`, sub: `Wed ${fmtShortDate(BOSS_DATE)}`, kind: "boss", done: runs(acts).some(a => a.km >= BOSS_KM) },
    { id: "d", t: 12, l: 0, label: `${gate("endurance", "D")} · ${gateLabel("endurance", "D")}`, sub: "Half marathon", kind: "gate", done: has(h, "endurance", "D"), broken: brk(h, "endurance", "D") },
    ...gates(h, "endurance", ["C", "B", "A", "S"], 13, 0, r => gateLabel("endurance", r)).specs,
    // Consistency branch
    { id: "k1", t: 3, l: -2, label: "3 runs a week", sub: "One full week", done: [...new Set(runs(acts).map(a => weekOf(a.date) ?? 0))].some(w => w > 0 && runs(acts).filter(a => weekOf(a.date) === w).length >= 3) },
    { id: "k2", t: 6, l: -2, label: "8 runs logged", sub: "Since week 1", done: runs(acts).filter(a => a.date >= PLAN_START).length >= 8 },
    { id: "k3", t: 9, l: -2, label: "20 runs logged", sub: "Since week 1", done: runs(acts).filter(a => a.date >= PLAN_START).length >= 20 },
    // Distance branch
    { id: "m1", t: 4, l: 2, label: "5 km long run", sub: "Longest run", done: (longest?.value ?? 0) >= 5 },
    { id: "m2", t: 8, l: 2, label: "15 km long run", sub: "Longest run", done: (longest?.value ?? 0) >= 15 },
    { id: "m3", t: 12, l: 2, label: "25 km long run", sub: "Longest run", done: (longest?.value ?? 0) >= 25 },
  ];
}
const ENDURANCE_EDGES = "a-b b-w1 b-sl sl-w1 w1-w2 w2-w3 w3-rw w3-e rw-e e-w6 w6-w7 w7-w8 w8-tp w8-boss tp-boss boss-d d-gc gc-gb gb-ga ga-gs b-k1 k1-k2 k2-k3 b-m1 m1-m2 m2-m3";

function walking(h: History, asOf: ISODate): Spec[] {
  const ws = walks(h.activities);
  const p = progressToNext("walking", h, asOf);
  const fast = ws.filter(a => a.km >= WALKING[0].km && sessionPace(a) !== null)
    .sort((a, b) => sessionPace(a)! - sessionPace(b)!)[0];
  const thursdays = weekDates(8).find(d => dailyQuests(d, h)?.title === "Brisk Day")!;
  const g = (r: Rank) => `${gateLabel("walking", r)} · 2 wks`;
  return [
    { id: "a", t: 0, l: 0, label: "Walks", sub: ws.length && averagePace(ws) !== null ? `Avg ${fmtPace(averagePace(ws)!)}` : "", done: ws.length > 0 },
    { id: "pr", t: 1, l: 1, label: fast ? `${fmtKm(fast.km)} km at ${fmtPace(sessionPace(fast)!)}` : `${WALKING[0].km} km walk`, sub: fast ? fmtShortDate(fast.date) : "", done: !!fast },
    { id: "th", t: 1, l: -1, label: "Thursday walks", sub: `${fmtKm(THU_WALKS[0])} → ${fmtKm(Math.max(...THU_WALKS))} km`, done: planDone(h, thursdays, "walk") },
    { id: "e", t: 2, l: 0, label: gate("walking", "E"), sub: g("E"), kind: "gate", done: has(h, "walking", "E"), broken: brk(h, "walking", "E") },
    { id: "d", t: 3, l: 0, label: gate("walking", "D"), sub: g("D"), kind: "boss", done: has(h, "walking", "D"), broken: brk(h, "walking", "D") },
    { id: "c", t: 4, l: 0, label: gate("walking", "C"), sub: g("C"), kind: "gate", done: has(h, "walking", "C"), broken: brk(h, "walking", "C") },
    ...gates(h, "walking", ["B", "A", "S"], 5, 0, r => gateLabel("walking", r)).specs,
    { id: "w50", t: 2, l: -3, label: "50 km walked", sub: "Total distance", done: totalKm(h, "walk") >= 50 },
    { id: "w150", t: 4, l: -3, label: "150 km walked", sub: "Total distance", done: totalKm(h, "walk") >= 150 },
    { id: "w400", t: 6, l: -3, label: "400 km walked", sub: "Total distance", done: totalKm(h, "walk") >= 400 },
    { id: "w1k", t: 8, l: -3, label: "1,000 km walked", sub: "Total distance", done: totalKm(h, "walk") >= 1000 },
    { id: "lw", t: 3, l: 2, label: "20 km walk", sub: "Longest walk", done: ws.some(a => a.km >= 20) },
    { id: "lw2", t: 6, l: 2, label: "30 km walk", sub: "Longest walk", done: ws.some(a => a.km >= 30) },
  ];
}
const WALKING_EDGES = "a-pr a-th pr-e th-e e-d d-c c-gb gb-ga ga-gs a-w50 w50-w150 w150-w400 w400-w1k pr-lw lw-lw2";

const PUSHUP_CHECKPOINT = 12;
function strength(h: History): Spec[] {
  const tests = [...h.strength].sort((a, b) => (a.date < b.date ? -1 : 1));
  const first = tests.find(t => t.pushups !== undefined);
  const bestPush = Math.max(0, ...tests.map(t => t.pushups ?? 0));
  const bestPull = Math.max(0, ...tests.map(t => t.pullups ?? 0));
  const weeks = new Map<string, Set<string>>();
  for (const g of h.gym) {
    const w = weekOf(g.date) ?? 0;
    if (!weeks.has(String(w))) weeks.set(String(w), new Set());
    weeks.get(String(w))!.add(g.session);
  }
  const pullTested = tests.some(t => t.pullups !== undefined);
  const pushDone = h.gym.some(g => g.exercises.some(x => x.startsWith("Push-ups")));
  const rowDone = h.gym.some(g => g.session === "pull" && g.exercises.some(x => x.startsWith("Inverted row")));
  return [
    { id: "a", t: 0, l: 0, label: first ? `${first.pushups} push-ups` : "Push-up test", sub: first ? fmtShortDate(first.date) : "", done: !!first },
    { id: "p1", t: 1, l: -1, label: "Push-ups 4 × 10", sub: "Every session", done: pushDone },
    { id: "sp", t: 1, l: 0, label: "4 sessions a week", sub: "Biceps + Back · Triceps + Lats · Legs + Chest · Core", done: [...weeks.values()].some(s => s.size >= 4) },
    { id: "pu", t: 1, l: 1, label: "Test pull-ups", sub: "Week 1", done: pullTested, need: !pullTested },
    { id: "p2", t: 2, l: -1, label: `${PUSHUP_CHECKPOINT} push-ups`, sub: "Re-test every 2 wks", done: bestPush >= PUSHUP_CHECKPOINT },
    { id: "ng", t: 2, l: 1, label: "Inverted rows", sub: "Biceps + Back, 3 × 8–10", done: rowDone },
    { id: "e", t: 3, l: 0, label: gate("strength", "E"), sub: gateLabel("strength", "E"), kind: "gate", done: has(h, "strength", "E"), broken: brk(h, "strength", "E") },
    { id: "d", t: 4, l: 0, label: gate("strength", "D"), sub: gateLabel("strength", "D"), kind: "gate", done: has(h, "strength", "D"), broken: brk(h, "strength", "D") },
    ...gates(h, "strength", ["C", "B", "A", "S"], 5, 0, r => gateLabel("strength", r)).specs,
    { id: "p25", t: 3, l: -2, label: "20 push-ups", sub: "One set", done: bestPush >= 20 },
    { id: "p50", t: 5, l: -2, label: "40 push-ups", sub: "One set", done: bestPush >= 40 },
    { id: "p75", t: 7, l: -2, label: "75 push-ups", sub: "One set", done: bestPush >= 75 },
    { id: "u1", t: 3, l: 2, label: "First pull-up", sub: "Strict", done: bestPull >= 1 },
    { id: "u5", t: 5, l: 2, label: "5 pull-ups", sub: "One set", done: bestPull >= 5 },
    { id: "u12", t: 7, l: 2, label: "12 pull-ups", sub: "One set", done: bestPull >= 12 },
    { id: "u20", t: 8, l: 2, label: "20 pull-ups", sub: "One set", done: bestPull >= 20 },
  ];
}
const STRENGTH_EDGES = "a-p1 a-sp a-pu p1-p2 pu-ng p2-e sp-e ng-e e-d d-gc gc-gb gb-ga ga-gs p2-p25 p25-p50 p50-p75 ng-u1 u1-u5 u5-u12 u12-u20";

function recovery(h: History, asOf: ISODate): Spec[] {
  const form = currentForm("recovery", h, asOf);
  const dates = new Set(h.sleep.map(s => s.date));
  const run7 = [...dates].some(d => Array.from({ length: 7 }, (_, i) => addDays(d, i)).every(x => dates.has(x)));
  const restWeek = Array.from({ length: PLAN_WEEKS }, (_, i) => i + 1)
    .some(w => weekDates(w).filter(d => dailyQuests(d, h)?.rest).every(d => h.rest.some(r => r.date === d)));
  return [
    { id: "a", t: 0, l: 0, label: "Sleep", sub: form?.text ?? "Not logged", done: h.sleep.length > 0, need: !h.sleep.length },
    { id: "rd", t: 1, l: -1, label: "2 full rest days", sub: "Mon and Fri", done: restWeek },
    { id: "ls", t: 1, l: 1, label: "Log sleep daily", sub: "7 nights in a row", done: run7, need: !h.sleep.length },
    { id: "e", t: 2, l: 0, label: gate("recovery", "E"), sub: gateLabel("recovery", "E"), kind: "gate", done: has(h, "recovery", "E"), broken: brk(h, "recovery", "E") },
    { id: "d", t: 3, l: 0, label: gate("recovery", "D"), sub: gateLabel("recovery", "D"), kind: "gate", done: has(h, "recovery", "D"), broken: brk(h, "recovery", "D") },
    { id: "cs", t: 4, l: 0, label: "C → S", sub: "Gates TBD", done: false },
    { id: "s3", t: 2, l: -2, label: "3 nights logged", sub: "Sleep", done: h.sleep.length >= 3 },
    { id: "s14", t: 3, l: -2, label: "14 nights logged", sub: "Sleep", done: h.sleep.length >= 14 },
    { id: "s30", t: 4, l: -2, label: "30 nights logged", sub: "Sleep", done: h.sleep.length >= 30 },
    { id: "s7", t: 2, l: 2, label: "7 h night", sub: "One night", done: h.sleep.some(x => x.hours >= 7) },
    { id: "s8", t: 3, l: 2, label: "8 h night", sub: "One night", done: h.sleep.some(x => x.hours >= 8) },
    { id: "s5", t: 4, l: 2, label: "5 nights at 7 h+", sub: "Any week", done: h.sleep.filter(x => x.hours >= 7).length >= 5 },
  ];
}
const RECOVERY_EDGES = "a-rd a-ls rd-e ls-e e-d d-cs a-s3 s3-s14 s14-s30 a-s7 s7-s8 s8-s5";

function gmat(h: History): Spec[] {
  const ms = [...h.mocks].sort((a, b) => (a.date < b.date ? -1 : 1)), first = ms[0], again = ms.length > 1;
  const gi = (r: Rank) => GMAT.find(g => g.rank === r)!;
  const target = GMAT.find(g => g.score === GMAT_TARGET)!;
  const g = (r: Rank): Spec => ({ id: r.toLowerCase(), t: 3 + GMAT.indexOf(gi(r)), l: 0, label: `${gate("gmat", r)} · ${gi(r).score}`, sub: `${gi(r).pct}th pct`, kind: "gate", done: has(h, "gmat", r), broken: brk(h, "gmat", r) });
  return [
    { id: "a", t: 0, l: 0, label: first ? `${first.total}` : "Diagnostic", sub: first ? `Diagnostic · ${fmtShortDate(first.date)}` : "", done: !!first },
    { id: "ds", t: 1, l: -1.5, label: "Data Sufficiency", sub: "Method", done: again },
    { id: "rr", t: 1, l: -0.5, label: "Rates, Ratios, %", sub: "Quant", done: again },
    { id: "cr", t: 1, l: 0.5, label: "CR analysis", sub: "Verbal", done: again },
    { id: "pc", t: 1, l: 1.5, label: "Pacing", sub: "End of section", done: again },
    { id: "m", t: 2, l: 0, label: "Next mock", sub: again ? `${ms[ms.length - 1].total} · ${fmtShortDate(ms[ms.length - 1].date)}` : "", done: again },
    g("E"), g("D"), g("C"),
    { id: "b", t: 6, l: 0, label: `${target.score} · Target`, sub: `${target.pct}th pct`, kind: "boss", done: has(h, "gmat", target.rank), broken: brk(h, "gmat", target.rank) },
    { id: "ga", t: 7, l: 0, label: `${gate("gmat", "A")} · ${gi("A").score}`, sub: `${gi("A").pct}th pct`, kind: "gate", done: has(h, "gmat", "A"), broken: brk(h, "gmat", "A") },
    { id: "gs", t: 8, l: 0, label: `${gate("gmat", "S")} · ${gi("S").score}`, sub: `${gi("S").pct}th pct`, kind: "boss", done: has(h, "gmat", "S"), broken: brk(h, "gmat", "S") },
    // Section skill branches, one per weak area
    { id: "ds2", need: true, t: 3, l: -2.5, label: "DS drills", sub: "Timed sets", done: false },
    { id: "ds3", t: 5, l: -2.5, label: "DS at 80%+", sub: "Mixed sets", done: false },
    { id: "rr2", need: true, t: 3, l: -1.5, label: "Rates drills", sub: "Work, motion, %", done: false },
    { id: "rr3", t: 5, l: -1.5, label: "Rates at 80%+", sub: "Mixed sets", done: false },
    { id: "cr2", need: true, t: 3, l: 1.5, label: "CR drills", sub: "Strengthen · weaken", done: false },
    { id: "cr3", t: 5, l: 1.5, label: "CR at 80%+", sub: "Mixed sets", done: false },
    { id: "m3", t: 4, l: 2.8, label: "3 mocks", sub: "Full length", done: ms.length >= 3 },
    { id: "m5", t: 6, l: 2.8, label: "5 mocks", sub: "Full length", done: ms.length >= 5 },
  ];
}
const GMAT_EDGES = "a-ds a-rr a-cr a-pc ds-m rr-m cr-m pc-m m-e e-d d-c c-b b-ga ga-gs ds-ds2 ds2-ds3 rr-rr2 rr2-rr3 cr-cr2 cr2-cr3 m-m3 m3-m5";

function focus(h: History): Spec[] {
  const bs = [...h.focus].sort((a, b) => (a.date < b.date ? -1 : 1)), first = bs[0];
  const fg = (r: Rank) => FOCUS.find(g => g.rank === r)!;
  return [
    { id: "a", t: 0, l: 0, label: first ? `${first.minutes} min ${first.tag === "mind" ? "GMAT" : "Craft"}` : "First block", sub: first ? fmtShortDate(first.date) : "", done: !!first, need: !first },
    { id: "lb", t: 1, l: 0, label: "Focused blocks", sub: "60–90 min, timed", done: bs.some(b => b.minutes >= 60) },
    { id: "tm", t: 2, l: -1, label: "Tag: Mind", sub: "GMAT and study", done: bs.some(b => b.tag === "mind" && b.minutes >= 60) },
    { id: "tc", t: 2, l: 1, label: "Tag: Craft", sub: "Side quests", done: bs.some(b => b.tag === "craft" && b.minutes >= 60) },
    { id: "e", t: 3, l: 0, label: `${gate("focus", "E")} · ${fg("E").hours} h/wk`, sub: "", kind: "gate", done: has(h, "focus", "E"), broken: brk(h, "focus", "E") },
    { id: "d", t: 4, l: 0, label: `${gate("focus", "D")} · ${fg("D").hours} h/wk`, sub: "", kind: "gate", done: has(h, "focus", "D"), broken: brk(h, "focus", "D") },
    { id: "c", t: 5, l: 0, label: `C · ${fg("C").hours} h/wk`, sub: "", done: has(h, "focus", "C"), broken: brk(h, "focus", "C") },
    { id: "gb", t: 6, l: 0, label: `B · ${fg("B").hours} h/wk`, sub: "", kind: "gate", done: has(h, "focus", "B"), broken: brk(h, "focus", "B") },
    { id: "ga", t: 7, l: 0, label: `A · ${fg("A").hours} h/wk`, sub: "", kind: "gate", done: has(h, "focus", "A"), broken: brk(h, "focus", "A") },
    { id: "gs", t: 8, l: 0, label: `S · ${fg("S").hours} h × ${fg("S").weeks} wks`, sub: gateLabel("focus", "S"), kind: "boss", done: has(h, "focus", "S"), broken: brk(h, "focus", "S") },
    { id: "b90", t: 3, l: -2, label: "90 min block", sub: "One sitting", done: bs.some(b => b.minutes >= 90) },
    { id: "b120", t: 5, l: -2, label: "2 h block", sub: "One sitting", done: bs.some(b => b.minutes >= 120) },
    { id: "n10", t: 4, l: -2, label: "10 blocks", sub: "Logged", done: bs.length >= 10 },
    { id: "n50", t: 6, l: -2, label: "50 blocks", sub: "Logged", done: bs.length >= 50 },
    { id: "h10", t: 3, l: 2, label: "10 h total", sub: "All blocks", done: bs.reduce((x, b) => x + b.minutes, 0) >= 600 },
    { id: "h50", t: 5, l: 2, label: "50 h total", sub: "All blocks", done: bs.reduce((x, b) => x + b.minutes, 0) >= 3000 },
    { id: "h200", t: 7, l: 2, label: "200 h total", sub: "All blocks", done: bs.reduce((x, b) => x + b.minutes, 0) >= 12000 },
  ];
}
const FOCUS_EDGES = "a-lb lb-tm lb-tc tm-e tc-e e-d d-c c-gb gb-ga ga-gs lb-b90 b90-n10 n10-b120 b120-n50 lb-h10 h10-h50 h50-h200";

function craft(h: History): { specs: Spec[]; edges: string } {
  const done = new Set(h.milestones.map(m => m.id));
  const specs: Spec[] = [{ id: "a", t: 0, l: 0, label: `${CRAFT_QUESTS.length} side quests`, sub: "", done: true }];
  const edges: string[] = [];
  const lanes = CRAFT_QUESTS.length, gap = 1.3;
  CRAFT_QUESTS.forEach((q, qi) => {
    const l = (qi - (lanes - 1) / 2) * gap;
    q.steps.forEach((s, si) => {
      const id = `${q.id}.${s.id}`, last = si === q.steps.length - 1;
      specs.push({ id, t: si + 1, l, label: s.label, sub: last ? `Title: ${q.title}` : q.name, kind: last ? "boss" : "node", done: done.has(id), need: si === 0 && !done.has(id) });
      edges.push(`${si === 0 ? "a" : `${q.id}.${q.steps[si - 1].id}`}-${id}`);
    });
  });
  return { specs, edges: edges.join(" ") };
}

const META: Record<TreeId, { name: string; short?: string; sub: string }> = {
  speed: { name: "Speed", sub: "5K time" },
  endurance: { name: "Endurance", sub: "longest run" },
  walking: { name: "Walking", sub: "10 km+ per walk" },
  strength: { name: "Strength", sub: "push-ups · pull-ups" },
  recovery: { name: "Recovery", sub: "sleep and rest" },
  gmat: { name: "GMAT", sub: "Focus score" },
  focus: { name: "Mental reps", short: "Focus", sub: "Hours Clock" },
  craft: { name: "Craft", sub: "side quests" },
};

function facts(tree: TreeId, h: History, asOf: ISODate): { label: string; value: string }[] {
  switch (tree) {
    case "endurance": { const f = bossForecast(h, asOf); return f ? [{ label: `${BOSS_KM} km forecast`, value: fmtHoursMinutes(f) }] : []; }
    default: return [];
  }
}

export function buildTree(id: TreeId, h: History, asOf: ISODate): Tree {
  let specs: Spec[], edges: string;
  switch (id) {
    case "speed": specs = speed(h, asOf); edges = SPEED_EDGES; break;
    case "endurance": specs = endurance(h); edges = ENDURANCE_EDGES; break;
    case "walking": specs = walking(h, asOf); edges = WALKING_EDGES; break;
    case "strength": specs = strength(h); edges = STRENGTH_EDGES; break;
    case "recovery": specs = recovery(h, asOf); edges = RECOVERY_EDGES; break;
    case "gmat": specs = gmat(h); edges = GMAT_EDGES; break;
    case "focus": specs = focus(h); edges = FOCUS_EDGES; break;
    case "craft": ({ specs, edges } = craft(h)); break;
  }
  const e = edgeList(edges);
  const m = META[id];
  return {
    id, name: m.name, short: m.short ?? m.name, sub: m.sub,
    rank: rankOf(id, h), progress: progressToNext(id, h, asOf), facts: facts(id, h, asOf),
    nodes: resolve(specs, e), edges: e,
  };
}

export function buildTrees(h: History, asOf: ISODate): Tree[] {
  return TREE_IDS.map(id => buildTree(id, h, asOf));
}
