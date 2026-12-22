import { DEMO as SEED } from "../data/demo";
import { strip } from "./store";
import type { Saved } from "./store";
import { craftToComplete, istDate, overlayCraft, withoutCraft, type Phase } from "../../api/history";

// Lives here, not in api/, so Vercel does not deploy it as a function.
const withMs = (ms: { date: string; id: string }[]): Saved => ({ ...strip(SEED), milestones: ms });
const PHASES: Phase[] = [
  { id: "whitepaper.outline", doneAt: new Date("2026-10-02T06:30:00Z") },
  { id: "whitepaper.draft", doneAt: null },
  { id: "proposal.topic", doneAt: new Date("2026-10-04T20:00:00Z") },
];

describe("craft sync with Homebase phases", () => {
  it("overlay replaces craft milestones with the done phases and keeps the rest", () => {
    const d = withMs([{ date: "2026-10-01", id: "other" }, { date: "2026-10-09", id: "whitepaper.draft" }]);
    expect(overlayCraft(d, PHASES).milestones).toEqual([
      { date: "2026-10-01", id: "other" },
      { date: "2026-10-02", id: "whitepaper.outline" },
      { date: "2026-10-05", id: "proposal.topic" },
    ]);
  });
  it("a milestone logged in Solo Leveling completes only an open phase", () => {
    const d = withMs([{ date: "2026-10-02", id: "whitepaper.outline" }, { date: "2026-10-09", id: "whitepaper.draft" }, { date: "2026-10-09", id: "gym.x" }]);
    expect(craftToComplete(d, PHASES).map(m => m.id)).toEqual(["whitepaper.draft"]);
    expect(craftToComplete(withMs([{ date: "bad", id: "whitepaper.draft" }]), PHASES)).toEqual([]);
  });
  it("craft milestones are not stored in sl_history", () => {
    const d = withMs([{ date: "2026-10-01", id: "other" }, { date: "2026-10-09", id: "whitepaper.draft" }]);
    expect(withoutCraft(d, PHASES).milestones.map(m => m.id)).toEqual(["other"]);
  });
  it("dates in India", () => {
    expect(istDate(new Date("2026-10-01T20:00:00Z"))).toBe("2026-10-02");
    expect(istDate(new Date("2026-10-01T10:00:00Z"))).toBe("2026-10-01");
  });
});
