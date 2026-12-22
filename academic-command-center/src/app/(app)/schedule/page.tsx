import { getSubjectsWithStructure, getCompletedTestBlocks, getPendingTestBlocks } from "@/lib/data";
import type { Subject } from "@/lib/types";

// ── Timeline helpers ────────────────────────────────────────────

function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function addMonths(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth() + n, 1);
}

function pct(date: Date, start: Date, end: Date): number {
  const p = ((date.getTime() - start.getTime()) / (end.getTime() - start.getTime())) * 100;
  return Math.min(100, Math.max(0, p));
}

function googleCalendarUrl(title: string, date: Date): string {
  const fmt = (d: Date) =>
    `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const next = new Date(date);
  next.setDate(next.getDate() + 1);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${fmt(date)}/${fmt(next)}`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

const BRANCH_COLORS: Record<string, string> = {
  done: "bg-surface-variant",
  active: "bg-primary",
  pending: "bg-surface-variant/60",
};

export default async function SchedulePage() {
  const [subjects, completedBlocks, pendingBlocks] = await Promise.all([
    getSubjectsWithStructure(),
    getCompletedTestBlocks(),
    getPendingTestBlocks(),
  ]);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Block completion per branch, to fill the gantt bars.
  const totals = new Map<string, { done: number; total: number }>();
  for (const b of completedBlocks) {
    const t = totals.get(b.branch_id) ?? { done: 0, total: 0 };
    t.done += 1;
    t.total += 1;
    totals.set(b.branch_id, t);
  }
  for (const b of pendingBlocks) {
    const t = totals.get(b.branch_id) ?? { done: 0, total: 0 };
    t.total += 1;
    totals.set(b.branch_id, t);
  }

  const examDates = subjects
    .flatMap((s) => s.branches)
    .filter((b) => b.exam_date)
    .map((b) => new Date(b.exam_date as string));

  // Timeline: from the start of the current month to the end of the month of
  // the last exam (or +3 months if no dates are set yet).
  const timelineStart = startOfMonth(
    examDates.length > 0 ? new Date(Math.min(today.getTime(), ...examDates.map((d) => d.getTime()))) : today
  );
  let timelineEnd =
    examDates.length > 0
      ? addMonths(startOfMonth(new Date(Math.max(...examDates.map((d) => d.getTime())))), 1)
      : addMonths(timelineStart, 3);
  if (timelineEnd.getTime() - timelineStart.getTime() < 28 * 86400000) {
    timelineEnd = addMonths(timelineStart, 1);
  }

  const months: Date[] = [];
  for (let m = timelineStart; m < timelineEnd; m = addMonths(m, 1)) months.push(m);

  const datelessBranches = subjects.flatMap((s) =>
    s.branches.filter((b) => !b.exam_date).map((b) => ({ subject: s, branch: b }))
  );

  return (
    <div className="flex-1 overflow-auto">
      <div className="max-w-[1000px] mx-auto px-10 py-10 flex flex-col gap-10">
        <header className="flex items-end justify-between">
          <div>
            <h1 className="text-4xl font-bold font-heading text-on-surface mb-1 tracking-tight">Schedule</h1>
            <p className="text-lg font-body text-on-surface-variant">Branch Timeline &amp; Materials</p>
          </div>
          <a
            href="/schedule/ics"
            className="flex items-center gap-2 border border-surface-variant rounded-lg px-4 py-2 font-label text-sm text-on-surface hover:bg-surface-container transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">download</span>
            Export exams (.ics)
          </a>
        </header>

        {/* ── Monthly Gantt ─────────────────────────────────── */}
        <section className="bg-surface-container-lowest border border-surface-variant rounded-lg">
          <div className="p-4 border-b border-surface-variant bg-surface-container-low rounded-t-lg">
            <span className="text-xs font-label text-on-surface uppercase tracking-wider">
              CIA Branch Timeline
            </span>
          </div>

          {subjects.length === 0 ? (
            <p className="p-6 text-sm font-body text-on-surface-variant">
              No subjects yet — run Term-Zero first.
            </p>
          ) : (
            <div className="p-6 flex flex-col gap-1">
              {/* Month header row */}
              <div className="flex ml-[140px] border-b border-surface-variant pb-1 mb-3">
                {months.map((m) => (
                  <div
                    key={m.toISOString()}
                    className="text-xs font-label text-on-surface-variant uppercase tracking-wider"
                    style={{ width: `${100 / months.length}%` }}
                  >
                    {m.toLocaleDateString("en-US", { month: "short", year: "2-digit" })}
                  </div>
                ))}
              </div>

              {subjects.map((subject) => (
                <SubjectGanttRow
                  key={subject.id}
                  subject={subject}
                  timelineStart={timelineStart}
                  timelineEnd={timelineEnd}
                  totals={totals}
                />
              ))}

              {/* Today marker legend */}
              <div className="relative ml-[140px] h-5 mt-1">
                <div
                  className="absolute top-0 flex items-center gap-1"
                  style={{ left: `${pct(today, timelineStart, timelineEnd)}%` }}
                >
                  <div className="w-px h-3 bg-primary" />
                  <span className="text-[10px] font-label text-primary uppercase tracking-wider">Today</span>
                </div>
              </div>
            </div>
          )}

          {datelessBranches.length > 0 && (
            <div className="px-6 pb-5 flex flex-wrap gap-2 border-t border-surface-variant pt-4">
              <span className="text-xs font-label text-on-surface-variant uppercase tracking-wider w-full">
                No exam date set (add in Term-Zero to place on timeline)
              </span>
              {datelessBranches.map(({ subject, branch }) => (
                <span
                  key={branch.id}
                  className="text-xs font-label px-2 py-1 rounded border border-surface-variant text-on-surface-variant"
                >
                  {subject.code} · CIA {branch.cia_number}
                </span>
              ))}
            </div>
          )}
        </section>

        {/* ── Upcoming exams + Google Calendar links ─────────── */}
        <section className="bg-surface-container-lowest border border-surface-variant rounded-lg">
          <div className="p-4 border-b border-surface-variant bg-surface-container-low rounded-t-lg">
            <span className="text-xs font-label text-on-surface uppercase tracking-wider">Upcoming Exams</span>
          </div>
          <div className="p-4 flex flex-col">
            {subjects
              .flatMap((s) =>
                s.branches
                  .filter((b) => b.exam_date && new Date(b.exam_date) >= today && b.status !== "done")
                  .map((b) => ({ subject: s, branch: b, date: new Date(b.exam_date as string) }))
              )
              .sort((a, b) => a.date.getTime() - b.date.getTime())
              .map(({ subject, branch, date }) => (
                <div
                  key={branch.id}
                  className="flex items-center justify-between py-2.5 border-b border-surface-variant last:border-0"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm text-on-surface w-24">
                      {date.toLocaleDateString("en-US", { month: "short", day: "2-digit" })}
                    </span>
                    <span className="font-label text-sm text-on-surface">
                      {subject.code} · CIA {branch.cia_number}
                    </span>
                    <span className="font-body text-sm text-on-surface-variant hidden sm:inline">
                      {subject.name}
                    </span>
                  </div>
                  <a
                    href={googleCalendarUrl(`CIA ${branch.cia_number} — ${subject.code} ${subject.name}`, date)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-primary font-label text-xs hover:underline"
                  >
                    <span className="material-symbols-outlined text-[16px]">event</span>
                    Add to Google Calendar
                  </a>
                </div>
              ))}
            {subjects.every((s) => s.branches.every((b) => !b.exam_date || new Date(b.exam_date) < today || b.status === "done")) && (
              <p className="text-sm font-body text-on-surface-variant py-2">
                No upcoming exams with dates set.
              </p>
            )}
          </div>
        </section>

        {/* ── Worksheet browser ─────────────────────────────── */}
        <section className="bg-surface-container-lowest border border-surface-variant rounded-lg">
          <div className="p-4 border-b border-surface-variant bg-surface-container-low rounded-t-lg">
            <span className="text-xs font-label text-on-surface uppercase tracking-wider">Worksheets</span>
          </div>
          <div className="p-4 flex flex-col gap-5">
            {subjects.map((subject) => {
              const withSheets = subject.branches.filter((b) => b.worksheets.length > 0);
              if (withSheets.length === 0) return null;
              return (
                <div key={subject.id}>
                  <div className="font-label text-sm text-on-surface mb-2">
                    {subject.code} — {subject.name}
                  </div>
                  <div className="flex flex-col gap-1">
                    {withSheets.flatMap((branch) =>
                      branch.worksheets.map((sheet) => {
                        const isUrl = /^https?:\/\//i.test(sheet.location);
                        return (
                          <div
                            key={sheet.id}
                            className="flex items-center gap-3 px-3 py-2 rounded border border-surface-variant"
                          >
                            <span className="text-[10px] font-label uppercase tracking-wider text-on-surface-variant w-12 shrink-0">
                              CIA {branch.cia_number}
                            </span>
                            <span className="font-label text-sm text-on-surface shrink-0">{sheet.label}</span>
                            {isUrl ? (
                              <a
                                href={sheet.location}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-body text-xs text-primary truncate hover:underline"
                              >
                                {sheet.location}
                              </a>
                            ) : (
                              <span className="font-body text-xs text-on-surface-variant truncate">
                                {sheet.location}
                              </span>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
            {subjects.every((s) => s.branches.every((b) => b.worksheets.length === 0)) && (
              <p className="text-sm font-body text-on-surface-variant">
                No worksheets registered yet — add them in Term-Zero.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function SubjectGanttRow({
  subject,
  timelineStart,
  timelineEnd,
  totals,
}: {
  subject: Subject;
  timelineStart: Date;
  timelineEnd: Date;
  totals: Map<string, { done: number; total: number }>;
}) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayPct = pct(today, timelineStart, timelineEnd);

  // Each branch's bar runs from the previous branch's exam date (or the
  // timeline start for CIA 1) to its own exam date.
  const bars: { branch: Subject["branches"][number]; startPct: number; endPct: number; fill: number }[] = [];
  {
    let prevEnd = timelineStart;
    for (const branch of subject.branches) {
      if (!branch.exam_date) continue;
      const end = new Date(branch.exam_date);
      const start = prevEnd < end ? prevEnd : end;
      prevEnd = end;
      const t = totals.get(branch.id);
      const fill = t && t.total > 0 ? Math.round((t.done / t.total) * 100) : 0;
      bars.push({ branch, startPct: pct(start, timelineStart, timelineEnd), endPct: pct(end, timelineStart, timelineEnd), fill });
    }
  }

  return (
    <div className="flex items-center h-9">
      <div className="w-[140px] shrink-0 font-label text-sm text-on-surface truncate pr-3">{subject.code}</div>
      <div className="relative flex-1 h-6 bg-surface-container-low rounded">
        {/* Today line */}
        <div className="absolute top-0 bottom-0 w-px bg-primary/50 z-10" style={{ left: `${todayPct}%` }} />
        {bars.map(({ branch, startPct, endPct, fill }) => (
          <div
            key={branch.id}
            className={`absolute top-0.5 bottom-0.5 rounded-sm overflow-hidden ${BRANCH_COLORS[branch.status]}`}
            style={{ left: `${startPct}%`, width: `${Math.max(1.5, endPct - startPct)}%` }}
            title={`CIA ${branch.cia_number} · ${fill}% of blocks done · exam ${branch.exam_date}`}
          >
            {branch.status !== "done" && (
              <div className="absolute top-0 bottom-0 left-0 bg-primary/40" style={{ width: `${fill}%` }} />
            )}
            <span className="absolute inset-0 flex items-center justify-center text-[10px] font-label text-on-surface">
              {branch.cia_number}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
