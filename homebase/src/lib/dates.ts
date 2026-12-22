const DAY_MS = 86_400_000;
const MONTHS = [
  "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
  "JUL", "AUG", "SEP", "OCT", "NOV", "DEC",
];
const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

const istParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function todayIST(now: Date = new Date()): string {
  return istParts.format(now);
}

function parse(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fmt(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(date: string, n: number): string {
  return fmt(new Date(parse(date).getTime() + n * DAY_MS));
}

export function weekStart(date: string): string {
  const dow = (parse(date).getUTCDay() + 6) % 7;
  return addDays(date, -dow);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((parse(b).getTime() - parse(a).getTime()) / DAY_MS);
}

export function isOverdue(due: string | null, today: string): boolean {
  return !!due && due < today;
}

export function dueLabel(due: string, today: string): string {
  const diff = daysBetween(today, due);
  if (diff === -1) return "YESTERDAY";
  if (diff === 0) return "TODAY";
  if (diff === 1) return "TOMORROW";
  const d = parse(due);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

export function isoWeek(date: string): number {
  const d = parse(date);
  const dow = (d.getUTCDay() + 6) % 7;
  const thursday = new Date(d.getTime() + (3 - dow) * DAY_MS);
  const yearStart = Date.UTC(thursday.getUTCFullYear(), 0, 1);
  return Math.floor((thursday.getTime() - yearStart) / DAY_MS / 7) + 1;
}

export function headerDate(today: string): string {
  const d = parse(today);
  return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} · W${String(isoWeek(today)).padStart(2, "0")}`;
}

export function nowMs(): number {
  return Date.now();
}
