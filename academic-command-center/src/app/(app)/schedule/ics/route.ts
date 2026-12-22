import { getSubjectsWithStructure } from "@/lib/data";

// Downloadable iCalendar feed of all CIA exam dates, importable into
// Google Calendar (Settings → Import & export) or any calendar app.
export async function GET() {
  const subjects = await getSubjectsWithStructure();

  const fmt = (d: Date) =>
    `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;

  const events = subjects.flatMap((s) =>
    s.branches
      .filter((b) => b.exam_date)
      .map((b) => {
        const date = new Date(b.exam_date as string);
        const next = new Date(date);
        next.setDate(next.getDate() + 1);
        return [
          "BEGIN:VEVENT",
          `UID:${b.id}@academic-command-center`,
          `DTSTART;VALUE=DATE:${fmt(date)}`,
          `DTEND;VALUE=DATE:${fmt(next)}`,
          `SUMMARY:CIA ${b.cia_number} — ${s.code} ${s.name}`,
          "END:VEVENT",
        ].join("\r\n");
      })
  );

  const body = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Academic Command Center//Schedule//EN",
    ...events,
    "END:VCALENDAR",
  ].join("\r\n");

  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="cia-exams.ics"',
    },
  });
}
