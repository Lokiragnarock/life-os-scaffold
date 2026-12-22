import Link from "next/link";
import type { Subject, TestBlock } from "@/lib/types";

function branchFill(status: string, covered: number, total: number): string {
  if (status === "done") return "bg-primary";
  if (status === "active" && total > 0) {
    const pct = Math.round((covered / total) * 100);
    return `linear-gradient(90deg, var(--color-primary) ${pct}%, var(--color-surface-dim) ${pct}%)`;
  }
  return "bg-surface-dim";
}

const TYPE_LABEL: Record<string, string> = {
  topic: "Topic Test",
  section: "Section Test",
  mock: "Branch Mock",
};

export function SubjectCard({
  subject,
  blocks,
  pendingBlocks,
}: {
  subject: Subject;
  blocks: TestBlock[];
  pendingBlocks: TestBlock[];
}) {
  const active = subject.branches.find((b) => b.status === "active") ?? subject.branches[0];
  const allDone = subject.branches.length > 0 && subject.branches.every((b) => b.status === "done");

  const topics = active?.topics ?? [];
  const topicsCovered = topics.filter((t) => t.covered).length;
  const topicsTotal = topics.length;

  const subjectBlocks = blocks.filter((b) => b.subject_id === subject.id);
  const sections = subjectBlocks.filter((b) => b.type === "section").length;
  const mocks = subjectBlocks.filter((b) => b.type === "mock").length;

  const nextBlock = active
    ? pendingBlocks.find((b) => b.branch_id === active.id)
    : undefined;

  return (
    <article className="bg-surface-container-lowest border border-surface-variant rounded-lg p-6 flex flex-col gap-4">
      <div className="flex justify-between items-start">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-label text-on-surface-variant uppercase">{subject.code}</span>
          </div>
          <h2 className="text-2xl font-semibold font-heading text-on-surface">{subject.name}</h2>
        </div>
        {active && (
          <span className="px-2 py-1 bg-surface-container-low text-on-surface-variant text-xs font-label uppercase rounded">
            CIA {active.cia_number}
          </span>
        )}
      </div>

      <div className="bg-surface-container-low rounded p-4 flex flex-col gap-2">
        <div className="flex justify-between text-xs font-label text-on-surface-variant uppercase tracking-wider">
          {subject.branches.map((b) => (
            <span key={b.id}>CIA {b.cia_number}</span>
          ))}
        </div>
        <div className="flex gap-1 h-1.5">
          {subject.branches.map((b, i) => {
            const bTopics = b.topics;
            const covered = bTopics.filter((t) => t.covered).length;
            const fill = branchFill(b.status, covered, bTopics.length);
            const isGradient = fill.startsWith("linear-gradient");
            return (
              <div
                key={b.id}
                className={`flex-1 ${isGradient ? "" : fill} ${i === 0 ? "rounded-l-full" : ""} ${
                  i === subject.branches.length - 1 ? "rounded-r-full" : ""
                }`}
                style={isGradient ? { background: fill } : undefined}
              />
            );
          })}
        </div>
      </div>

      <div className="flex items-center gap-6 py-4 border-y border-surface-variant text-xs font-label text-on-surface-variant uppercase">
        <div className="flex flex-col">
          <span className="text-on-surface font-heading text-2xl font-semibold normal-case">
            {topicsCovered}/{topicsTotal}
          </span>
          Topics
        </div>
        <div className="w-px h-8 bg-surface-variant" />
        <div className="flex flex-col">
          <span className="text-on-surface font-heading text-2xl font-semibold normal-case">{sections}</span>
          Sections
        </div>
        <div className="w-px h-8 bg-surface-variant" />
        <div className="flex flex-col">
          <span className="text-on-surface font-heading text-2xl font-semibold normal-case">{mocks}</span>
          Mocks
        </div>
      </div>

      <div className="flex justify-between items-center">
        {allDone ? (
          <>
            <span className="text-xs font-label text-success uppercase">Status: Ready for exam</span>
            <Link
              href="/term-zero"
              className="text-sm font-label text-on-surface bg-surface-container-lowest border border-surface-variant px-4 py-2 rounded-lg hover:bg-surface-container-low transition-colors flex items-center gap-1"
            >
              Review <span className="material-symbols-outlined text-[16px]">refresh</span>
            </Link>
          </>
        ) : nextBlock ? (
          <>
            <span className="text-sm font-body text-on-surface-variant">
              Next block:{" "}
              <span className="text-on-surface">
                {nextBlock.label ?? TYPE_LABEL[nextBlock.type]} · {nextBlock.duration_min} min
              </span>
            </span>
            <Link
              href={`/blocks/${nextBlock.id}`}
              className="text-sm font-label text-primary hover:opacity-80 transition-colors flex items-center gap-1"
            >
              Start <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
            </Link>
          </>
        ) : (
          <>
            <span className="text-sm font-body text-on-surface-variant">
              {topicsTotal - topicsCovered > 0
                ? `${topicsTotal - topicsCovered} topics remaining in CIA ${active?.cia_number ?? "—"}`
                : "No block scheduled"}
            </span>
            <Link
              href="/term-zero"
              className="text-sm font-label text-on-primary bg-primary px-4 py-2 rounded-lg hover:opacity-90 transition-colors flex items-center gap-1"
            >
              Manage <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
            </Link>
          </>
        )}
      </div>
    </article>
  );
}
