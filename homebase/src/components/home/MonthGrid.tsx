import Link from "next/link";
import { dayLong, dayNum, monthTitle, shiftMonth } from "./time";
import type { HomeData } from "./types";

const HEADS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
const NAV = "hover-ink press font-mono text-[12px] leading-4 text-muted";

export function MonthGrid({ data }: { data: HomeData }) {
  const { month, gridDays, eventDays, overdueDays, today, weekDays, weekParam } = data;
  const monthHref = (m: string) => `/?month=${m}${weekParam ? `&week=${weekParam}` : ""}`;

  return (
    <section aria-label="Month" className="mt-16">
      <div className="mb-4 flex items-baseline justify-between">
        <h2 className="text-[22px] leading-7 font-medium">{monthTitle(month)}</h2>
        <nav aria-label="Month navigation" className="flex gap-1">
          <Link href={monthHref(shiftMonth(month, -1))} scroll={false} className={NAV}>
            prev
          </Link>
          <span aria-hidden className="font-mono text-[12px] text-faint">
            /
          </span>
          <Link href={monthHref(shiftMonth(month, 1))} scroll={false} className={NAV}>
            next
          </Link>
        </nav>
      </div>
      <div className="grid grid-cols-7">
        {HEADS.map((h) => (
          <span
            key={h}
            aria-hidden
            className="pb-2 text-center font-mono text-[11px] leading-4 tracking-[0.08em] text-muted"
          >
            {h}
          </span>
        ))}
        {gridDays.map((d) => {
          const inMonth = d.startsWith(month);
          const hasEvents = eventDays.includes(d);
          const overdue = overdueDays.includes(d);
          return (
            <Link
              key={d}
              href={`/?week=${d}&month=${month}`}
              scroll={false}
              aria-label={`${dayLong(d)}${hasEvents ? ", has events" : ""}${overdue ? ", overdue tasks" : ""}. Show this week`}
              className={`hover-fill flex h-12 flex-col items-center pt-1 ${
                weekDays.includes(d) ? "bg-hover nth-[7n+8]:rounded-l-md nth-[7n+14]:rounded-r-md" : ""
              } ${inMonth ? "" : "opacity-40"}`}
            >
              <span
                className={`grid size-7 place-items-center rounded-full font-mono text-[13px] ${
                  d === today ? "border border-ink" : ""
                }`}
              >
                {dayNum(d)}
              </span>
              <span aria-hidden className="mt-0.5 flex h-1 items-center gap-1">
                {hasEvents && <span className="size-[3px] rounded-full bg-ink" />}
                {overdue && <span className="size-1 rounded-full bg-neg" />}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
