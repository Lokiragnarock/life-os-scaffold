import type { ISODate } from "./types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAY_MS = 86_400_000;

/** "31:10" or "2:25:07" → seconds. */
export function parseDuration(s: string): number {
  const parts = s.trim().split(":").map(Number);
  if (parts.some(Number.isNaN)) throw new Error(`Bad duration: ${s}`);
  return parts.reduce((acc, n) => acc * 60 + n, 0);
}

/** Seconds → "31:10" under an hour, "2:25:07" from an hour. */
export function fmtDuration(sec: number): string {
  const s = Math.round(sec);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const mm = h ? String(m).padStart(2, "0") : String(m);
  return `${h ? h + ":" : ""}${mm}:${String(r).padStart(2, "0")}`;
}

/** Seconds → "2:25", rounded to the minute. For forecasts. */
export function fmtHoursMinutes(sec: number): string {
  const m = Math.round(sec / 60);
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
}

/** Seconds per km → "7:03/km". */
export function fmtPace(secPerKm: number): string {
  return `${fmtDuration(secPerKm)}/km`;
}

/** 7 → "7", 6.01 → "6.01", 9.5 → "9.5". */
export function fmtKm(km: number): string {
  return String(Math.round(km * 100) / 100);
}

function toUTC(d: ISODate): number {
  const [y, m, day] = d.split("-").map(Number);
  return Date.UTC(y, m - 1, day);
}
function fromUTC(ms: number): ISODate {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Today's calendar date in the device's time zone. */
export function todayISO(now: Date = new Date()): ISODate {
  const y = now.getFullYear(), m = now.getMonth() + 1, d = now.getDate();
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function addDays(d: ISODate, n: number): ISODate {
  return fromUTC(toUTC(d) + n * DAY_MS);
}

/** Whole days from a to b (positive when b is later). */
export function daysBetween(a: ISODate, b: ISODate): number {
  return Math.round((toUTC(b) - toUTC(a)) / DAY_MS);
}

/** 0 = Sun … 6 = Sat. */
export function dayOfWeek(d: ISODate): number {
  return new Date(toUTC(d)).getUTCDay();
}
export function dowName(d: ISODate): string {
  return DOW[dayOfWeek(d)];
}

/** Monday of the week containing d. */
export function weekStart(d: ISODate): ISODate {
  return addDays(d, -((dayOfWeek(d) + 6) % 7));
}

/** "4 Sep". */
export function fmtShortDate(d: ISODate): string {
  const [, m, day] = d.split("-").map(Number);
  return `${day} ${MONTHS[m - 1]}`;
}

export function dayOfMonth(d: ISODate): number {
  return Number(d.slice(8, 10));
}

/** Inclusive window check. */
export function inRange(d: ISODate, from: ISODate, to: ISODate): boolean {
  return d >= from && d <= to;
}
