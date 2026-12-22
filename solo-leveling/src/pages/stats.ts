import { fmtDuration, fmtKm, fmtShortDate, overview, PLAN_START, PLAN_WEEKS, weekFor } from "../system";
import type { History } from "../system";
import { $, asOfDate, esc, store, sysline } from "./common";

const asOf = asOfDate();
let h: History = store.load();
const week = weekFor(asOf);

function render() {
  $("sysline").innerHTML = sysline(h, asOf);
  const o = overview(h, asOf);
  const tile = (value: string, unit: string, name: string, cls = "") =>
    `<div class="tile${cls}"><b class="num">${value}${unit ? `<small>${unit}</small>` : ""}</b><span>${name}</span></div>`;
  const pace = (sec: number | null) => (sec === null ? "—" : fmtDuration(sec));
  const note = o.quests
    ? `Week <b class="num">${week}</b> of ${PLAN_WEEKS}, <b class="num">${o.bossDays}</b> days to the boss.`
    : `The plan starts ${fmtShortDate(PLAN_START)}.`;
  $("asof").textContent = fmtShortDate(asOf);
  $("stats").innerHTML = `
    <div class="lv">
      <span class="rank" aria-label="Overall rank ${o.rank}">${o.rank}</span>
      <span class="line"><b class="num">Level ${o.level.level}</b><span class="num">${o.level.total} XP total</span></span>
      <span class="meter" role="progressbar" aria-label="XP to next level" aria-valuemin="0" aria-valuemax="${o.level.need}" aria-valuenow="${o.level.into}"><i style="width:${Math.round(o.level.into / o.level.need * 100)}%"></i></span>
    </div>
    <div class="tiles">
      ${tile(fmtKm(o.totals.runKm), "km", "Run, lifetime")}
      ${tile(fmtKm(o.totals.walkKm), "km", "Walk, lifetime")}
      ${tile(fmtKm(o.totals.runKm + o.totals.walkKm), "km", "Total distance")}
      ${tile(String(o.totals.runs), "", "Runs")}
      ${tile(String(o.totals.walks), "", "Walks")}
      ${tile(String(o.totals.activeDays), "", "Active days")}
      ${tile(fmtKm(o.totals.moveHours), "h", "Time moving")}
      ${tile(pace(o.best5kSec), "", "Best 5K")}
      ${tile(o.longestRunKm === null ? "—" : fmtKm(o.longestRunKm), "km", "Longest run")}
      ${tile(String(o.totals.gymSessions), "", "Calisthenics sessions")}
      ${tile(fmtKm(o.totals.focusHours), "h", "Focus")}
      ${tile(o.bestMock === null ? "—" : String(o.bestMock), "", "Best GMAT mock")}
    </div>
    <ul class="standing" aria-label="Rank by skill">
      ${o.trees.map(t => `<li class="${t.rank === "F" ? "f" : ""}"><b>${t.rank}</b>${esc(t.name)}<span class="num">${t.pct === null ? "no data" : `${t.pct}%`}</span></li>`).join("")}
    </ul>
    <p class="stats-note">${note}</p>`;
}


addEventListener("storage", () => { h = store.load(); render(); });

render();
