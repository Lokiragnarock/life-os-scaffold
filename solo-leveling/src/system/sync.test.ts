import { DEMO as SEED } from "../data/demo";
import { strip } from "./store";
import type { Saved } from "./store";
import { newer, union } from "./sync";

const base = (): Saved => strip(SEED);

describe("sync", () => {
  it("last write wins", () => {
    expect(newer({ updatedAt: 2 }, { updatedAt: 1 })).toBe("local");
    expect(newer({ updatedAt: 1 }, { updatedAt: 2 })).toBe("remote");
    expect(newer({ updatedAt: 1 }, { updatedAt: 1 })).toBe("same");
    expect(newer({ updatedAt: 1 }, null)).toBe("local");
  });
  it("union dedupes records and keeps the higher rank", () => {
    const a: Saved = { ...base(), sleep: [{ date: "2026-10-01", hours: 7 }], activities: [{ id: "s1", date: "2026-10-01", type: "run", km: 5, source: "strava" }],
      ranks: { speed: { rank: "E", date: "2026-10-03" }, gmat: { rank: "D", date: "2026-10-04" } } };
    const b: Partial<Saved> = { sleep: [{ hours: 7, date: "2026-10-01" }, { date: "2026-10-02", hours: 8 }],
      activities: [{ id: "s1", date: "2026-10-01", type: "run", km: 5.1, source: "strava" }],
      ranks: { speed: { rank: "D", date: "2026-10-09" }, gmat: { rank: "D", date: "2026-10-01" }, focus: { rank: "E", date: "2026-10-02" } } };
    const u = union(a, b);
    expect(u.sleep).toHaveLength(2);
    expect(u.activities).toHaveLength(1);
    expect(u.ranks).toEqual({ speed: { rank: "D", date: "2026-10-09" }, gmat: { rank: "D", date: "2026-10-01" }, focus: { rank: "E", date: "2026-10-02" } });
  });
});
