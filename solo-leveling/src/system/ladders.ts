import type { Rank } from "./types";
import { fmtDuration, fmtKm, fmtPace } from "./time";
import { MARATHON_KM } from "./running";

/** Rank gates for all 8 trees. Everything starts at F; each gate is the bar for the rank it names. */

export interface SpeedGate { rank: Rank; sec: number }
export const SPEED: SpeedGate[] = [
  { rank: "E", sec: 27 * 60 + 30 },
  { rank: "D", sec: 25 * 60 },
  { rank: "C", sec: 22 * 60 },
  { rank: "B", sec: 20 * 60 },
  { rank: "A", sec: 18 * 60 },
  { rank: "S", sec: 16 * 60 },
];

/** Longest run, except A: a marathon under `maxSec`. */
export interface EnduranceGate { rank: Rank; km: number; maxSec?: number }
export const ENDURANCE: EnduranceGate[] = [
  { rank: "E", km: 10 },
  { rank: "D", km: 21.1 },
  { rank: "C", km: 30 },
  { rank: "B", km: MARATHON_KM },
  { rank: "A", km: MARATHON_KM, maxSec: 3.5 * 3600 },
  { rank: "S", km: 50 },
];

/** Every walk for two weeks at this distance and pace (sec/km). */
export interface WalkingGate { rank: Rank; km: number; pace: number }
export const WALKING: WalkingGate[] = [
  { rank: "E", km: 12, pace: 600 },
  { rank: "D", km: 15, pace: 570 },
  { rank: "C", km: 15, pace: 540 },
  { rank: "B", km: 15, pace: 510 },
  { rank: "A", km: 15, pace: 480 },
  { rank: "S", km: 20, pace: 480 },
];

export interface StrengthGate { rank: Rank; pushups: number; pullups: number }
export const STRENGTH: StrengthGate[] = [
  { rank: "E", pushups: 15, pullups: 1 },
  { rank: "D", pushups: 25, pullups: 5 },
  { rank: "C", pushups: 35, pullups: 10 },
  { rank: "B", pushups: 50, pullups: 15 },
  { rank: "A", pushups: 70, pullups: 20 },
  { rank: "S", pushups: 100, pullups: 25 },
];

/** C and above are not set yet. */
export type RecoveryGate =
  | { rank: Rank; kind: "longRunSleep"; hours: number; count: number }
  | { rank: Rank; kind: "nightsPerWeek"; hours: number; nights: number; weeks: number };
export const RECOVERY: RecoveryGate[] = [
  { rank: "E", kind: "longRunSleep", hours: 7, count: 4 },
  { rank: "D", kind: "nightsPerWeek", hours: 7, nights: 5, weeks: 8 },
];

export interface GmatGate { rank: Rank; score: number; pct: number }
export const GMAT: GmatGate[] = [
  { rank: "E", score: 555, pct: 48 },
  { rank: "D", score: 605, pct: 70 },
  { rank: "C", score: 645, pct: 87 },
  { rank: "B", score: 685, pct: 96 },
  { rank: "A", score: 705, pct: 98 },
  { rank: "S", score: 725, pct: 99 },
];
/** Target score: the B gate. */
export const GMAT_TARGET = 685;

/** Focused hours in a Mon–Sun week, held for `weeks` weeks in a row. */
export interface FocusGate { rank: Rank; hours: number; weeks: number }
export const FOCUS: FocusGate[] = [
  { rank: "E", hours: 5, weeks: 1 },
  { rank: "D", hours: 10, weeks: 1 },
  { rank: "C", hours: 15, weeks: 1 },
  { rank: "B", hours: 20, weeks: 1 },
  { rank: "A", hours: 25, weeks: 1 },
  { rank: "S", hours: 25, weeks: 12 },
];

export interface CraftGate { rank: Rank; submitted: number }
export const CRAFT: CraftGate[] = [
  { rank: "E", submitted: 1 },
  { rank: "D", submitted: 2 },
  { rank: "C", submitted: 3 },
];

export interface CraftQuest { id: string; name: string; title: string; steps: { id: string; label: string }[] }
/** A side quest is submitted when its last step is logged as a Milestone `${quest}.${step}`. */
export const CRAFT_QUESTS: CraftQuest[] = [
  { id: "whitepaper", name: "Whitepaper", title: "Published Analyst", steps: [
    { id: "outline", label: "Outline" }, { id: "draft", label: "Draft" }, { id: "review", label: "Review" }, { id: "submit", label: "Submit" }] },
  { id: "proposal", name: "Research proposal", title: "Researcher", steps: [
    { id: "topic", label: "Topic" }, { id: "litreview", label: "Literature review" }, { id: "draft", label: "Draft" }, { id: "submit", label: "Submit" }] },
  { id: "linkedin", name: "LinkedIn", title: "Signal", steps: [
    { id: "post1", label: "First post" }, { id: "post3", label: "3 posts" }, { id: "post10", label: "10 posts" }] },
];

/** Short text for each gate, as shown on a tree or a bar. */
export function gateLabel(tree: string, rank: Rank): string {
  switch (tree) {
    case "speed": { const g = SPEED.find(x => x.rank === rank)!; return `sub-${fmtDuration(g.sec)}`; }
    case "endurance": {
      const g = ENDURANCE.find(x => x.rank === rank)!;
      if (g.maxSec) return `sub-${fmtDuration(g.maxSec).replace(/:00$/, "")} marathon`;
      return g.km === MARATHON_KM ? "marathon" : `${fmtKm(g.km)} km`;
    }
    case "walking": { const g = WALKING.find(x => x.rank === rank)!; return `${fmtKm(g.km)} km at ${fmtPace(g.pace)}`; }
    case "strength": { const g = STRENGTH.find(x => x.rank === rank)!; return `${g.pushups} push-ups · ${g.pullups} pull-up${g.pullups === 1 ? "" : "s"}`; }
    case "recovery": {
      const g = RECOVERY.find(x => x.rank === rank);
      if (!g) return "TBD";
      return g.kind === "longRunSleep" ? `${g.hours} h+ before ${g.count} long runs` : `${g.hours} h+ on ${g.nights} of 7 nights · ${g.weeks} wks`;
    }
    case "gmat": { const g = GMAT.find(x => x.rank === rank)!; return `${g.score} · ${g.pct}th`; }
    case "focus": { const g = FOCUS.find(x => x.rank === rank)!; return g.weeks > 1 ? `${g.hours} h/wk × ${g.weeks} wks` : `${g.hours} h/wk`; }
    case "craft": { const g = CRAFT.find(x => x.rank === rank); return g ? `${g.submitted} submitted` : "TBD"; }
  }
  return "";
}
