import Link from "next/link";
import { getSubjectsWithStructure, getCompletedTestBlocks, getPendingTestBlocks } from "@/lib/data";
import { StatusStrip } from "@/components/StatusStrip";
import { SubjectCard } from "@/components/SubjectCard";

export default async function DashboardPage() {
  const [subjects, blocks, pendingBlocks] = await Promise.all([
    getSubjectsWithStructure(),
    getCompletedTestBlocks(),
    getPendingTestBlocks(),
  ]);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const upcomingExamDates = subjects
    .flatMap((s) => s.branches)
    .filter((b) => b.status !== "done" && b.exam_date)
    .map((b) => new Date(b.exam_date as string))
    .filter((d) => d >= today);
  const daysToExam =
    upcomingExamDates.length > 0
      ? Math.ceil(
          (Math.min(...upcomingExamDates.map((d) => d.getTime())) - today.getTime()) / 86400000
        )
      : null;

  const subjectsById = new Map(subjects.map((s) => [s.id, s]));
  const recentBlocks = blocks.slice(0, 5);

  if (subjects.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="flex flex-col items-center justify-center max-w-md w-full p-12 bg-surface-container-lowest rounded-xl border border-surface-variant">
          <div className="w-16 h-16 rounded-xl bg-primary-tint flex items-center justify-center mb-6">
            <span className="material-symbols-outlined text-[32px] text-primary">description</span>
          </div>
          <h2 className="text-2xl font-semibold font-heading text-on-surface mb-2">Term-Zero not run</h2>
          <p className="font-body text-sm text-on-surface-variant text-center mb-8">
            Add your subjects and branch structure before the dashboard has anything to show.
          </p>
          <Link
            href="/term-zero"
            className="bg-primary text-on-primary font-label text-sm px-6 py-2.5 rounded-lg hover:opacity-90 transition-all flex items-center justify-center"
          >
            <span className="material-symbols-outlined text-sm mr-2">play_arrow</span>
            Begin Setup
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <StatusStrip daysToExam={daysToExam} blocksCompleted={blocks.length} />
      <div className="flex-1 overflow-auto">
        <div className="max-w-[1000px] mx-auto px-10 py-10 flex flex-col gap-10">
          <header>
            <h1 className="text-4xl font-bold font-heading text-on-surface mb-1 tracking-tight">
              Mission Readiness
            </h1>
            <p className="text-lg font-body text-on-surface-variant">
              Subject Overview &amp; Progress Telemetry
            </p>
          </header>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 flex flex-col gap-6">
              {subjects.map((subject) => (
                <SubjectCard key={subject.id} subject={subject} blocks={blocks} pendingBlocks={pendingBlocks} />
              ))}
            </div>

            <div className="flex flex-col gap-6">
              <section className="bg-surface-container-lowest border border-surface-variant rounded-lg flex flex-col h-[400px]">
                <div className="p-4 border-b border-surface-variant flex justify-between items-center bg-surface-container-low rounded-t-lg">
                  <span className="text-xs font-label text-on-surface uppercase tracking-wider">
                    Activity Log
                  </span>
                  <span className="material-symbols-outlined text-on-surface-variant text-[16px]">
                    list_alt
                  </span>
                </div>
                <div className="p-4 flex-1 overflow-y-auto flex flex-col gap-4">
                  {recentBlocks.length === 0 ? (
                    <p className="text-sm font-body text-on-surface-variant">No completed blocks yet.</p>
                  ) : (
                    recentBlocks.map((block) => {
                      const subject = subjectsById.get(block.subject_id);
                      const completed = new Date(block.completed_at as string);
                      return (
                        <div key={block.id} className="flex flex-col border-b border-surface-variant pb-2 last:border-0">
                          <span className="font-label text-sm mb-1 text-on-surface">
                            {subject?.code ?? "—"} • {block.type.toUpperCase()}
                          </span>
                          <div className="flex justify-between text-on-surface-variant font-label text-xs">
                            <span>{block.duration_min}m</span>
                            <span>
                              {completed.toLocaleDateString("en-US", { month: "2-digit", day: "2-digit" })} -{" "}
                              {completed.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </section>

              <section className="p-4 border border-surface-variant border-dashed bg-surface-container-low text-center rounded-lg">
                <span className="material-symbols-outlined text-on-surface-variant mb-1 text-[20px]">
                  construction
                </span>
                <p className="text-sm font-body text-on-surface-variant">
                  Ledger and Packet generator arrive in v2 build.
                </p>
              </section>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
