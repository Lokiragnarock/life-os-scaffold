import { DEMO as SEED } from "../data/demo";
import type { History } from "./types";
import { fmtDuration, fmtHoursMinutes, fmtPace, parseDuration, weekStart, addDays, daysBetween } from "./time";
import { best5k, currentForm5k, first5k, fiveKEquivalent, forecast20k, longestRun } from "./running";
import { averagePace, walkGateCleared, walks } from "./walking";
import { WALKING } from "./ladders";
import { earnedRank, gateBroken, gateCleared, playerRank, progressToNext, rankOf, settleRanks, bossForecast } from "./ranks";
import { GYM, HAS_PULLUP_BAR, allot, autoComplete, canCancel, dailyQuests, dayProgress, gymFor, planWeek, weekGym, taskProgress, PLAN_START, BOSS_DATE, longRunDays } from "./plan";
import { buildTrees } from "./trees";
import { levelFor, totalXp, xpForLevel } from "./xp";
import { allotGym, cancelGym, memoryStore, setDistance, setFocus, setGym, setRest, setSleep, setTest, upsertActivity } from "./store";

const ASOF = "2026-09-27";
/** The demo history before the 5 Oct run, which clears Speed E. */
const BASE: History = { ...SEED, activities: SEED.activities.filter(a => a.date <= "2026-10-02") };
/** The demo history up to the 15 Nov 15 km, before the 1 Dec 55 km clears the last distance gate. */
const NOV15: History = { ...SEED, activities: SEED.activities.filter(a => a.date <= "2026-11-15") };

describe("time", () => {
  it("formats durations and paces", () => {
    expect(fmtDuration(parseDuration("31:10"))).toBe("31:10");
    expect(fmtDuration(parseDuration("2:25:07"))).toBe("2:25:07");
    expect(fmtPace(423)).toBe("7:03/km");
  });
  it("does week maths on ISO dates", () => {
    expect(weekStart("2026-10-04")).toBe("2026-09-28");
    expect(addDays("2026-09-28", 7)).toBe("2026-10-05");
    expect(daysBetween(ASOF, BOSS_DATE)).toBe(66);
  });
});

describe("seed", () => {
  it("has the 13 demo activities from 28 Aug to 1 Dec", () => {
    expect(SEED.activities).toHaveLength(13);
    const km = (t: string) => SEED.activities.filter(a => a.type === t).reduce((s, a) => s + a.km, 0);
    expect(km("walk")).toBeCloseTo(50, 2);
    expect(km("run")).toBeCloseTo(101, 2);
  });
  it("flags the 4 Sep walk whose timer was left running", () => {
    const flagged = SEED.activities.filter(a => a.flagged);
    expect(flagged).toHaveLength(1);
    expect(flagged[0]).toMatchObject({ date: "2026-09-04", type: "walk", km: 8 });
  });
  it("keeps the flagged walk out of pace but in distance", () => {
    expect(fmtPace(averagePace(walks(SEED.activities, "2026-10-02"))!)).toBe("8:59/km");
    expect(autoComplete(SEED.activities, "2026-09-04").walk).toBeCloseTo(8);
  });
});

describe("running", () => {
  it("5K-equivalent needs 3 km+ and ignores short runs", () => {
    const a = SEED.activities;
    expect(fmtDuration(first5k(a)!.value)).toBe("37:30");
    expect(first5k(a)!.date).toBe("2026-09-04");
    expect(fiveKEquivalent(a.find(x => x.date === "2026-08-31")!)).toBeNull();
  });
  it("current form is the best 5K-equivalent in 28 days", () => {
    const f = currentForm5k(SEED.activities, ASOF)!;
    expect(fmtDuration(f.value)).toBe("31:00");
    expect(f.date).toBe("2026-09-16");
    expect(best5k(SEED.activities, ASOF)!.date).toBe("2026-09-16");
    expect(fmtDuration(best5k(SEED.activities)!.value)).toBe("27:15");
    expect(longestRun(BASE.activities)!.value).toBe(6);
    expect(longestRun(NOV15.activities)!.value).toBe(15);
    expect(longestRun(SEED.activities)!.value).toBe(55);
  });
  it("forecasts about 2:25 for 20 km from a 31:10 5K", () => {
    const t = forecast20k(parseDuration("31:10"));
    expect(fmtHoursMinutes(t)).toBe("2:25");
    expect(Math.abs(t - parseDuration("2:25:00"))).toBeLessThan(60);
    expect(fmtHoursMinutes(bossForecast(SEED, ASOF)!)).toBe("2:24");
  });
});

describe("progress to next gate", () => {
  it("Speed is 65% (37:30 → 31:00 → 27:30) with the 28:30 PR marker at 90%", () => {
    const p = progressToNext("speed", BASE, ASOF);
    expect(p.pct).toBe(65);
    expect(p.next).toEqual({ rank: "E", label: "sub-27:30" });
    expect(p.mark!.pct).toBeCloseTo(90, 0);
    expect(p.from).toBe("37:30 · 4 Sep");
    expect(p.now).toBe("31:00");
  });
  it("Endurance is 50% (2 → 6 → 10 km)", () => {
    const p = progressToNext("endurance", BASE, ASOF);
    expect(p.pct).toBe(50);
    expect([p.anchor, p.value, p.gate]).toEqual([2, 6, 10]);
  });
  it("the 11 Oct 10K clears Endurance E and starts the climb to 21.1 km", () => {
    expect(earnedRank("endurance", NOV15)).toBe("E");
    const p = progressToNext("endurance", NOV15, "2026-10-11");
    expect(p.next).toMatchObject({ rank: "D" });
    expect([p.anchor, p.value, p.gate]).toEqual([10, 10, 21.1]);
  });
  it("Walking counts walks that meet the gate over the last two weeks", () => {
    const p = progressToNext("walking", SEED, ASOF);
    expect(p.pct).toBe(12); // 16 Sep 15 km at 8:00 is the only one that counts, out of 8 needed
    expect(p.from).toBe("8:58/km · 28 Aug");
  });
  it("trees without data say so instead of showing 0", () => {
    expect(progressToNext("recovery", SEED, ASOF).pct).toBeNull();
    expect(progressToNext("craft", SEED, ASOF).pct).toBeNull();
    expect(progressToNext("gmat", SEED, ASOF).pct).toBe(0);
    expect(progressToNext("strength", SEED, ASOF).pct).toBe(0);
  });
});

describe("ranks", () => {
  it("everything starts at F", () => {
    for (const t of buildTrees(BASE, ASOF)) expect(t.rank).toBe("F");
    expect(playerRank(BASE)).toBe("F");
  });

  it("earns a gate and never loses it", () => {
    let h: History = NOV15;
    h = upsertActivity(h, { id: "s:1", date: "2026-10-31", type: "run", km: 10.2, sec: parseDuration("1:12:00"), source: "strava" });
    expect(rankOf("endurance", h)).toBe("E");
    expect(h.ranks.endurance).toEqual({ rank: "E", date: "2026-10-31" });
    // Months of short runs later: form drops, rank stays.
    h = upsertActivity(h, { id: "s:2", date: "2027-02-01", type: "run", km: 3, sec: 1500, source: "strava" });
    expect(rankOf("endurance", h)).toBe("E");
    expect(progressToNext("endurance", h, "2027-02-01").next!.rank).toBe("D");
  });

  it("a rank held stays even if the history that earned it no longer does", () => {
    const eight = Array.from({ length: 8 }, (_, i) => ({
      id: `w${i}`, date: addDays("2026-10-01", i), type: "walk" as const, km: 12.5, sec: 12.5 * 590, source: "strava" as const,
    }));
    let h = eight.reduce<History>(upsertActivity, BASE);
    expect(walkGateCleared(h.activities, WALKING[0])).toBe("2026-10-07");
    expect(rankOf("walking", h)).toBe("E");
    // A slow walk logged later inside that window breaks "every walk", but the rank is kept.
    h = upsertActivity(h, { id: "slow", date: "2026-10-03", type: "walk", km: 5, sec: 5 * 700, source: "strava" });
    expect(earnedRank("walking", h)).toBe("F");
    expect(rankOf("walking", h)).toBe("E");
    expect(settleRanks(h, "2026-10-10").ranks.walking!.rank).toBe("E");
  });
});

describe("plan", () => {
  const titles = (d: string, h: History = SEED) => dailyQuests(d, h)!;
  const kinds = (d: string, h: History = SEED) => titles(d, h).tasks.map(t => t.kind);

  it("week 1 daily quests for each weekday", () => {
    const wk = planWeek(1, SEED);
    expect(wk.map(d => d.date)).toEqual(["2026-09-28", "2026-09-29", "2026-09-30", "2026-10-01", "2026-10-02", "2026-10-03", "2026-10-04"]);
    expect(wk.map(d => d.title)).toEqual(["Full Rest", "Tempo Day", "Build Day", "Brisk Day", "Full Rest", "Long Run", "Recovery Day"]);

    expect(kinds("2026-09-29")).toEqual(["run", "focus", "sleep"]);
    expect(titles("2026-09-29").tasks[0]).toMatchObject({ name: "Tempo run", target: 5.5, sub: "1.5 km easy · 2 × 1.5 km at 6:40/km · 1 km easy" });

    expect(kinds("2026-09-30")).toEqual(["run", "walk", "focus", "sleep"]);
    expect(titles("2026-09-30").tasks.map(t => t.target).slice(0, 2)).toEqual([4, 10]);

    expect(kinds("2026-10-01")).toEqual(["walk", "focus", "sleep"]);
    expect(titles("2026-10-01").tasks[0].target).toBe(12);

    expect(kinds("2026-10-03")).toEqual(["run", "walk", "focus", "sleep"]);
    expect(titles("2026-10-03").tasks.map(t => t.target)).toEqual([7, 10, 45, 7]);

    expect(kinds("2026-10-04")).toEqual(["run", "walk", "focus", "sleep"]);
    expect(titles("2026-10-04").tasks[0].target).toBe(3.5);
  });

  it("Mon and Fri are full rest with no walk, run or gym", () => {
    for (const d of ["2026-09-28", "2026-10-02"]) {
      expect(titles(d).rest).toBe(true);
      expect(kinds(d)).toEqual(["rest", "focus", "sleep"]);
    }
  });

  it("follows the long-run and tempo ladders to the boss", () => {
    expect(longRunDays().map(d => d.km)).toEqual([7, 8, 9.5, 8, 10, 12.5, 14, 16.5, 12, 20]);
    expect(titles("2026-10-20").title).toBe("Time Trial");
    expect(titles(BOSS_DATE)).toMatchObject({ title: "Boss: 20 km", boss: true });
    expect(titles(BOSS_DATE).tasks[0].target).toBe(20);
    expect(dailyQuests("2026-09-27", SEED)).toBeNull();
    expect(dailyQuests("2026-12-03", SEED)).toBeNull();
    const h = allotGym(SEED, "2026-11-11", () => 0);
    expect(titles("2026-11-11", h).tasks.find(t => t.kind === "gym")!.items![0]).toBe("Push-ups 4 × 10");
  });

  it("auto-completes distance tasks from a Strava activity", () => {
    const day = dailyQuests("2026-10-03", SEED)!;
    const long = day.tasks.find(t => t.kind === "run")!, walk = day.tasks.find(t => t.kind === "walk")!;
    expect(taskProgress(SEED, day.date, long).done).toBe(false);
    const h = upsertActivity(SEED, { id: "strava:1", date: "2026-10-03", type: "run", km: 7.12, sec: 3300, source: "strava" });
    expect(taskProgress(h, day.date, long)).toMatchObject({ done: true, now: 7.12 });
    expect(taskProgress(h, day.date, walk).done).toBe(false);
  });
});

describe("gym sessions", () => {
  it("every session starts with the fixed push-ups and the pull-up test is hidden", () => {
    expect(HAS_PULLUP_BAR).toBe(false);
    expect(Object.values(GYM).map(g => g.name).sort()).toEqual(["Biceps + Back", "Core", "Legs + Chest", "Triceps + Lats"]);
    for (const g of Object.values(GYM)) expect(g.items(1)[0]).toBe("Push-ups 4 × 10");
    expect(GYM.legs.items(1)).toHaveLength(7);
    for (const wk of [1, 3, 5]) expect(planWeek(wk, SEED).flatMap(d => d.tasks).some(t => t.test === "pullups")).toBe(false);
  });
});

describe("gym allotment", () => {
  // Plan week 1: Mon 28 Sep to Sun 4 Oct.
  const MON = "2026-09-28", TUE = "2026-09-29", WED = "2026-09-30", THU = "2026-10-01", FRI = "2026-10-02", SAT = "2026-10-03";
  const lo = () => 0, hi = () => 0.999;

  it("draws only from the sessions still remaining", () => {
    let h = allotGym(SEED, TUE, lo);
    const first = gymFor(h, TUE)!;
    expect(first).toBe("push");
    h = allotGym(h, WED, lo);
    expect(gymFor(h, WED)).not.toBe(first);
    expect(weekGym(h, 1)).toHaveLength(2);
  });

  it("four allotments exhaust the pool and a fifth is refused", () => {
    let h = SEED;
    for (const d of [MON, TUE, WED, THU]) h = allotGym(h, d, hi);
    expect(new Set(weekGym(h, 1)).size).toBe(4);
    expect(allot(h, SAT)).toBeNull();
    expect(allotGym(h, SAT)).toBe(h);
    expect(h.draws).toHaveLength(4);
  });

  it("allots at most one session a day", () => {
    const h = allotGym(SEED, TUE, lo);
    expect(allot(h, TUE, lo)).toBeNull();
    expect(allotGym(h, TUE, lo).draws).toHaveLength(1);
  });

  it("never gives heavy legs on a Friday while others remain", () => {
    for (const rng of [lo, () => 0.5, hi]) expect(allot(SEED, FRI, rng)).not.toBe("legs");
  });

  it("allows legs on Friday when it is the only session left", () => {
    const h: History = { ...SEED, draws: [MON, TUE, WED].map((date, i) => ({ date, session: (["push", "pull", "core"] as const)[i] })) };
    expect(allot(h, FRI, lo)).toBe("legs");
  });

  it("cancel returns the session to the pool", () => {
    let h = allotGym(SEED, TUE, lo);
    const s = gymFor(h, TUE)!;
    expect(canCancel(h, TUE)).toBe(true);
    h = cancelGym(h, TUE);
    expect(gymFor(h, TUE)).toBeNull();
    expect(weekGym(h, 1)).not.toContain(s);
  });

  it("cannot cancel once an exercise is ticked", () => {
    let h = allotGym(SEED, TUE, lo);
    const task = dailyQuests(TUE, h)!.tasks.find(t => t.kind === "gym")!;
    h = setGym(h, TUE, task.session!, [task.items![0]], task.items!.length);
    expect(canCancel(h, TUE)).toBe(false);
    expect(cancelGym(h, TUE)).toBe(h);
    h = setGym(h, TUE, task.session!, [], task.items!.length);
    expect(canCancel(h, TUE)).toBe(true);
  });

  it("an allotment on a rest day replaces the rest task", () => {
    const h = allotGym(SEED, MON, lo);
    const q = dailyQuests(MON, h)!;
    expect(q.title).toBe("Gym Day");
    expect(q.rest).toBe(false);
    expect(q.tasks.map(t => t.kind)).toEqual(["gym", "focus", "sleep"]);
    expect(q.tasks[0]).toMatchObject({ name: "Triceps + Lats", sub: "Calisthenics + dumbbells" });
  });

  it("days without an allotment carry no gym task", () => {
    expect(kindsOf(dailyQuests(TUE, SEED)!)).not.toContain("gym");
    expect(dayProgress(SEED, dailyQuests(TUE, SEED)!).of).toBe(3);
  });

  it("a logged session without a draw still shows, and counts against the week", () => {
    const h = setGym(SEED, TUE, "legs", ["Calf raise 3 × 20"], 5);
    expect(gymFor(h, TUE)).toBe("legs");
    expect(dailyQuests(TUE, h)!.tasks.find(t => t.kind === "gym")).toMatchObject({ session: "legs" });
    expect(weekGym(h, 1)).toEqual(["legs"]);
    expect(allot(h, WED, hi)).not.toBe("legs");
  });

  it("no gym in boss week or outside the plan", () => {
    expect(allot(SEED, "2026-12-01")).toBeNull();
    expect(allot(SEED, "2026-09-27")).toBeNull();
  });

  it("draws persist through the store", () => {
    const store = memoryStore(SEED);
    store.save(allotGym(store.load(), TUE, lo));
    expect(store.load().draws).toEqual([{ date: TUE, session: "push" }]);
  });
});

const kindsOf = (q: { tasks: { kind: string }[] }) => q.tasks.map(t => t.kind);

describe("logging", () => {
  it("quest ticks write to history and move ranks, progress and XP", () => {
    const store = memoryStore(BASE);
    let h = store.load();
    const xp0 = totalXp(h), walk0 = progressToNext("walking", h, "2026-09-30").pct!;
    h = setDistance(h, "2026-09-30", "walk", 12.2, 12.2 * 580);
    h = setSleep(h, "2026-09-30", 7.5);
    h = setRest(h, "2026-09-28", true);
    h = setGym(h, "2026-09-30", "push", ["Push-ups 5 × 5"], 4);
    h = setTest(h, "2026-10-01", "pullups", 0);
    store.save(h);

    const back = store.load();
    expect(back.activities).toHaveLength(10);
    expect(progressToNext("walking", back, "2026-09-30").pct!).toBeGreaterThan(walk0);
    expect(totalXp(back)).toBeGreaterThan(xp0);
    expect(progressToNext("recovery", back, "2026-09-30").pct).toBe(0);
    const day = dailyQuests("2026-09-30", back)!;
    expect(day.tasks.map(t => taskProgress(back, day.date, t).done)).toEqual([false, true, false, false, true]);
  });

  it("setting a day's distance keeps synced km and replaces the manual part", () => {
    let h = upsertActivity(SEED, { id: "s", date: "2026-10-04", type: "walk", km: 6, sec: 3600, source: "strava" });
    h = setDistance(h, "2026-10-04", "walk", 10);
    h = setDistance(h, "2026-10-04", "walk", 11);
    expect(autoComplete(h.activities, "2026-10-04").walk).toBeCloseTo(11);
    expect(h.activities.filter(a => a.date === "2026-10-04")).toHaveLength(2);
  });

  it("the store saves only the player's own logs", () => {
    const store = memoryStore(SEED);
    store.save(setSleep(store.load(), "2026-09-28", 8));
    const h = store.load();
    expect(h.activities).toHaveLength(13);
    expect(h.sleep).toEqual([{ date: "2026-09-28", hours: 8 }]);
  });
});

describe("mental reps quest", () => {
  const day = dailyQuests("2026-09-30", SEED)!, task = day.tasks.find(t => t.kind === "focus")!;

  it("targets 45 min a day, enough for the E gate's 5 h a week", () => {
    expect(task.target).toBe(45);
    expect(dailyQuests("2026-09-28", SEED)!.tasks.some(t => t.kind === "focus")).toBe(true);
  });
  it("completes at the target and clears when set to null", () => {
    let h = setFocus(SEED, day.date, 30);
    expect(taskProgress(h, day.date, task)).toMatchObject({ now: 30, done: false, logged: true });
    h = setFocus(h, day.date, 45);
    expect(h.focus.filter(f => f.date === day.date)).toHaveLength(1);
    expect(taskProgress(h, day.date, task).done).toBe(true);
    h = setFocus(h, day.date, null);
    expect(taskProgress(h, day.date, task)).toMatchObject({ now: 0, done: false, logged: false });
  });
  it("feeds XP and survives the store round trip", () => {
    const store = memoryStore(SEED);
    const xp0 = totalXp(store.load());
    store.save(setFocus(store.load(), day.date, 60));
    expect(store.load().focus.filter(f => f.date === day.date)).toEqual([{ date: day.date, minutes: 60, tag: "mind" }]);
    expect(totalXp(store.load())).toBeGreaterThan(xp0);
  });
});

describe("xp", () => {
  it("weights manual entries at 0.7", () => {
    const h = setDistance(SEED, "2026-09-30", "run", 4);
    expect(totalXp(h) - totalXp(SEED)).toBe(28);
  });
  it("level L needs 100 × L^1.6 XP", () => {
    expect(xpForLevel(1)).toBe(100);
    expect(xpForLevel(2)).toBe(303);
    expect(levelFor(99).level).toBe(1);
    expect(levelFor(100).level).toBe(2);
    expect(levelFor(403)).toMatchObject({ level: 3, into: 0 });
    expect(levelFor(totalXp(SEED)).level).toBe(3);
  });
});

describe("trees", () => {
  it("strength tree follows the gym log", () => {
    const node = (h: History, id: string) => buildTrees(h, ASOF).find(t => t.id === "strength")!.nodes.find(n => n.id === id)!;
    expect(node(BASE, "p1").state).not.toBe("done");
    expect(node(BASE, "ng").label).toBe("Inverted rows");
    const core = setGym(BASE, "2026-10-06", "core", ["Push-ups 4 × 10"], 7);
    expect(node(core, "p1").state).toBe("done");
    const rows = setGym(core, "2026-10-07", "pull", ["Inverted row under a table 3 × 8–10"], 10);
    expect(node(core, "ng").state).not.toBe("done");
    expect(node(rows, "ng").state).toBe("done");
  });

  it("derives node state from history", () => {
    const trees = buildTrees(BASE, ASOF);
    const speed = trees.find(t => t.id === "speed")!;
    const st = (id: string) => speed.nodes.find(n => n.id === id)!.state;
    expect(speed.nodes.find(n => n.id === "c")!.label).toBe("Form 31:00");
    expect([st("a"), st("b"), st("c"), st("tp"), st("t1"), st("e")]).toEqual(["done", "done", "done", "now", "now", "lock"]);
    const end = trees.find(t => t.id === "endurance")!;
    expect(end.facts).toEqual([{ label: "20 km forecast", value: "2:24" }]);
    expect(end.nodes.find(n => n.id === "sl")!.state).toBe("need");
    expect(trees.find(t => t.id === "strength")!.nodes.find(n => n.id === "pu")!.state).toBe("need");
    expect(PLAN_START).toBe("2026-09-28");
  });
});

describe("broken gates", () => {
  it("endurance: S earned, A broken through", () => {
    expect(earnedRank("endurance", SEED)).toBe("S");
    expect(gateCleared("endurance", "A", SEED)).toBe(false);
    expect(gateBroken("endurance", "A", SEED)).toBe(true);
    expect(gateBroken("endurance", "B", SEED)).toBe(false);
  });
  it("endurance tree shows A broken and S done", () => {
    const t = buildTrees(SEED, "2026-12-08").find(x => x.id === "endurance")!;
    expect(t.nodes.find(n => n.id === "ga")!.state).toBe("broken");
    expect(t.nodes.find(n => n.id === "gs")!.state).toBe("done");
  });
  it("nothing broken in endurance at 15 Nov", () => {
    for (const r of ["E", "D", "C", "B", "A", "S"] as const) expect(gateBroken("endurance", r, NOV15)).toBe(false);
    const t = buildTrees(NOV15, "2026-11-15").find(x => x.id === "endurance")!;
    expect(t.nodes.some(n => n.state === "broken")).toBe(false);
  });
});
