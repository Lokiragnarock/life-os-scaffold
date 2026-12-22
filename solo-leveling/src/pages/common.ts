import { SEED } from "../data/seed";
import { BOSS_DATE, BOSS_KM, bossForecast, daysBetween, fmtHoursMinutes, fmtShortDate, levelFor, playerRank, remoteStore, todayISO, totalXp } from "../system";
import type { History, ISODate } from "../system";

export const store = remoteStore(SEED);
store.start();

/** Today, or ?date=YYYY-MM-DD to view another day in dev. */
export function asOfDate(): ISODate {
  const q = new URLSearchParams(location.search).get("date");
  return q && /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : todayISO();
}

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export function esc(s: unknown): string {
  return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}

export const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The bracketed system line: name, rank, level and the boss countdown. */
export function sysline(h: History, asOf: ISODate, extra: string[] = []): string {
  const lv = levelFor(totalXp(h));
  const left = Math.max(0, daysBetween(asOf, BOSS_DATE));
  const fc = bossForecast(h, asOf);
  const boss = [`${BOSS_KM} km`, fmtShortDate(BOSS_DATE), `<b class="num">${left}</b> days`, ...(fc ? [`<b class="num">${fmtHoursMinutes(fc)}</b>`] : [])];
  return `[<b>${esc(h.profile.name)}</b> · Rank ${playerRank(h)} · Lv <b class="num">${lv.level}</b> <span class="xp num">${lv.into}/${lv.need} XP</span>${extra.map(x => ` · ${x}`).join("")} · <span class="boss">${boss.join(" · ")}</span>]`;
}
