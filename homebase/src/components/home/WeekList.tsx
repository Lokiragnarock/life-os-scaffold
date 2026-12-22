import { clock, dayLong, dayNum, duration, eventsOnDay, weekdayShort } from "./time";
import type { HomeData } from "./types";

export function WeekList({ data }: { data: HomeData }) {
  const { today, weekDays, weekEvents, weekChips, quests } = data;

  return (
    <section
      aria-label="Week"
      className="col-span-7 grid grid-cols-7 content-start gap-1 border-l border-line pl-6"
    >
      {weekDays.map((d) => {
        const isToday = d === today;
        const events = eventsOnDay(weekEvents, d);
        const chips = weekChips.filter((c) => c.due === d);
        const windows = d < today ? [] : (quests[d] ?? []);
        return (
          <div key={d} role="group" aria-label={dayLong(d)} className="min-w-0">
            <div
              className={`mb-2 flex items-baseline justify-between px-1.5 py-1 font-mono ${
                isToday ? "bg-ink text-white" : "text-muted"
              }`}
            >
              <span className="text-[11px] leading-4 tracking-[0.08em]">{weekdayShort(d)}</span>
              <span className="text-[13px] leading-4">{dayNum(d)}</span>
            </div>
            <ul className="flex flex-col gap-1">
              {events.map((e) => (
                <li key={e.id} className="border border-ink px-1.5 py-1" title={e.title}>
                  <p className="font-mono text-[11px] leading-4 text-muted">
                    {e.allDay ? "all day" : clock(e.start)}
                  </p>
                  <p className="line-clamp-3 text-[12px] leading-4 break-words">{e.title}</p>
                </li>
              ))}
              {chips.map((c) => (
                <li
                  key={c.id}
                  title={c.title}
                  className="bg-ink px-1.5 py-[3px] text-[12px] leading-4 break-words text-white"
                >
                  <span className="line-clamp-3">{c.title}</span>
                </li>
              ))}
              {windows.map((w) => (
                <li
                  key={w.start}
                  className="border border-dashed border-faint bg-[rgba(17,17,17,0.04)] px-1.5 py-1 font-mono text-[11px] leading-4 text-muted"
                >
                  {clock(w.start)} to {clock(w.end)} · {duration(w.minutes)}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
