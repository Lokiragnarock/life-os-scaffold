export type Rank = "F" | "E" | "D" | "C" | "B" | "A" | "S";
export const RANKS: readonly Rank[] = ["F", "E", "D", "C", "B", "A", "S"];

export type TreeId = "speed" | "endurance" | "walking" | "strength" | "recovery" | "gmat" | "focus" | "craft";
export const TREE_IDS: readonly TreeId[] = ["speed", "endurance", "walking", "strength", "recovery", "gmat", "focus", "craft"];

/** Calendar date, YYYY-MM-DD. */
export type ISODate = string;

/** Records from the baseline carry `seed: true` so the store can keep them out of saved data. */
interface Entry { seed?: true }

export interface Activity extends Entry {
  id: string;
  date: ISODate;
  type: "run" | "walk";
  km: number;
  /** Moving time in seconds. Missing for a manual entry logged without a time. */
  sec?: number;
  title?: string;
  source: "strava" | "manual";
  /** Counts for distance and daily quests, never for pace. */
  flagged?: boolean;
}

export interface SleepLog extends Entry { date: ISODate; hours: number }

export type GymSessionKind = "legs" | "push" | "pull" | "core";
export interface GymSession extends Entry {
  date: ISODate;
  session: GymSessionKind;
  /** Exercises ticked off. */
  exercises: string[];
  /** Exercises in the planned session. */
  planned: number;
}

/** A gym session the System allotted to a day. */
export interface GymDraw extends Entry { date: ISODate; session: GymSessionKind }

export interface StrengthTest extends Entry { date: ISODate; pushups?: number; pullups?: number }
export interface FocusBlock extends Entry { date: ISODate; minutes: number; tag: "mind" | "craft" }
export interface MockScore extends Entry { date: ISODate; total: number; source: "official" | "in-app" }
export interface Milestone extends Entry { date: ISODate; id: string }
export interface RestLog extends Entry { date: ISODate }

export interface RankRecord { rank: Rank; date: ISODate }

export interface Profile {
  name: string;
  /** All-time 5K before the comeback, in seconds. A target to reclaim, never a head start. */
  allTime5kSec?: number;
}

export interface History {
  profile: Profile;
  activities: Activity[];
  sleep: SleepLog[];
  gym: GymSession[];
  /** Sessions allotted by the Work out button, at most one a day. */
  draws: GymDraw[];
  strength: StrengthTest[];
  focus: FocusBlock[];
  mocks: MockScore[];
  milestones: Milestone[];
  rest: RestLog[];
  /** Highest rank ever earned per tree. Only ever ratchets up. */
  ranks: Partial<Record<TreeId, RankRecord>>;
}

export function emptyHistory(profile: Profile): History {
  return { profile, activities: [], sleep: [], gym: [], draws: [], strength: [], focus: [], mocks: [], milestones: [], rest: [], ranks: {} };
}
