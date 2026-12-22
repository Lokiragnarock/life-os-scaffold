"use client";

import { useMemo, useRef, useState } from "react";
import type { Subject, TestBlock } from "@/lib/types";
import {
  createSubject,
  deleteSubject,
  addTopic,
  deleteTopic,
  toggleTopicCovered,
  addWorksheet,
  deleteWorksheet,
  setBranchStatus,
  commitBaseline,
  importSubjectBundle,
  importBranchContentAction,
  generateBlockQueue,
  addBlock,
  updateBlockLabel,
  adjustBlockDuration,
  deleteBlock,
  reorderBlocks,
} from "./actions";
import { NotebookLMImport } from "@/components/NotebookLMImport";
import { ONE_SHOT_PROMPT, branchContentPrompt } from "@/lib/notebooklm-prompts";

const STEPS = [
  { n: 1, label: "Subjects" },
  { n: 2, label: "Branch Structure" },
  { n: 3, label: "Worksheets" },
  { n: 4, label: "Block Schedule" },
];

export function TermZeroWizard({
  subjects,
  pendingBlocks,
}: {
  subjects: Subject[];
  pendingBlocks: TestBlock[];
}) {
  const [step, setStep] = useState(1);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(
    subjects[0]?.id ?? null
  );
  const [expanded, setExpanded] = useState<Set<string>>(
    () => new Set(subjects.flatMap((s) => s.branches).filter((b) => b.status === "active").map((b) => b.id))
  );

  const totals = useMemo(() => {
    const branches = subjects.flatMap((s) => s.branches);
    return {
      subjects: subjects.length,
      branches: branches.length,
      topics: branches.reduce((sum, b) => sum + b.topics.length, 0),
      worksheets: branches.reduce((sum, b) => sum + b.worksheets.length, 0),
      blocks: pendingBlocks.length,
    };
  }, [subjects, pendingBlocks]);

  const blocksByBranch = useMemo(() => {
    const map = new Map<string, TestBlock[]>();
    for (const block of pendingBlocks) {
      const list = map.get(block.branch_id) ?? [];
      list.push(block);
      map.set(block.branch_id, list);
    }
    for (const list of map.values()) list.sort((a, b) => a.sort_order - b.sort_order);
    return map;
  }, [pendingBlocks]);

  const selectedSubject = subjects.find((s) => s.id === selectedSubjectId) ?? subjects[0] ?? null;

  function toggleExpanded(branchId: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(branchId)) next.delete(branchId);
      else next.add(branchId);
      return next;
    });
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-6 items-start">
      {/* Left rail */}
      <div className="flex flex-col gap-4">
        <nav className="bg-surface-container-lowest border border-surface-variant rounded-lg p-2 flex flex-col gap-1">
          {STEPS.map((s) => (
            <button
              key={s.n}
              onClick={() => setStep(s.n)}
              className={`text-left px-3 py-2 rounded font-label text-sm flex items-center gap-2 ${
                step === s.n
                  ? "border-l-2 border-primary text-on-surface bg-surface-container-low"
                  : "text-on-surface-variant hover:bg-surface-container-low"
              }`}
            >
              <span className="text-xs font-label opacity-70">{String(s.n).padStart(2, "0")}</span>
              {s.label}
            </button>
          ))}
        </nav>
        <div className="bg-surface-container-lowest border border-surface-variant rounded-lg p-3 text-xs font-label text-on-surface-variant uppercase tracking-wide">
          {totals.subjects} SUBJECTS / {totals.branches} BRANCHES / {totals.topics} TOPICS /{" "}
          {totals.worksheets} WORKSHEETS / {totals.blocks} BLOCKS
        </div>
      </div>

      {/* Main panel */}
      <div className="bg-surface-container-lowest border border-surface-variant rounded-lg p-6 flex flex-col gap-6">
        {step === 1 && <SubjectsStep subjects={subjects} />}
        {step === 2 && selectedSubject && (
          <BranchStructureStep
            subjects={subjects}
            selectedSubject={selectedSubject}
            onSelectSubject={setSelectedSubjectId}
            expanded={expanded}
            onToggleExpanded={toggleExpanded}
            mode="topics"
          />
        )}
        {step === 2 && !selectedSubject && <EmptyNotice text="Add a subject in Step 1 first." />}
        {step === 3 && selectedSubject && (
          <BranchStructureStep
            subjects={subjects}
            selectedSubject={selectedSubject}
            onSelectSubject={setSelectedSubjectId}
            expanded={expanded}
            onToggleExpanded={toggleExpanded}
            mode="worksheets"
          />
        )}
        {step === 3 && !selectedSubject && <EmptyNotice text="Add a subject in Step 1 first." />}
        {step === 4 && selectedSubject && (
          <BlockScheduleStep
            subjects={subjects}
            selectedSubject={selectedSubject}
            onSelectSubject={setSelectedSubjectId}
            expanded={expanded}
            onToggleExpanded={toggleExpanded}
            blocksByBranch={blocksByBranch}
          />
        )}
        {step === 4 && !selectedSubject && <EmptyNotice text="Add a subject in Step 1 first." />}

        <div className="flex justify-between items-center pt-4 border-t border-surface-variant">
          <button
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            disabled={step === 1}
            className="text-sm font-label text-on-surface bg-surface-container-lowest border border-surface-variant px-4 py-2 rounded-lg hover:bg-surface-container-low transition-colors disabled:opacity-40"
          >
            ← Back
          </button>
          {step < STEPS.length ? (
            <button
              onClick={() => setStep((s) => Math.min(STEPS.length, s + 1))}
              className="text-sm font-label text-on-primary bg-primary px-4 py-2 rounded-lg hover:opacity-90 transition-colors"
            >
              Next →
            </button>
          ) : (
            <button
              onClick={() => commitBaseline()}
              className="text-sm font-label text-on-primary bg-primary px-4 py-2 rounded-lg hover:opacity-90 transition-colors"
            >
              Commit baseline
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function EmptyNotice({ text }: { text: string }) {
  return <p className="text-sm font-body text-on-surface-variant">{text}</p>;
}

function SubjectsStep({ subjects }: { subjects: Subject[] }) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-lg font-semibold font-heading text-on-surface mb-3">Subjects</h2>
        {subjects.length === 0 ? (
          <p className="text-sm font-body text-on-surface-variant mb-4">No subjects yet.</p>
        ) : (
          <div className="border border-surface-variant rounded-lg overflow-hidden mb-4">
            {subjects.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between px-4 py-2.5 border-b border-surface-variant last:border-0 bg-surface-container-lowest"
              >
                <div className="flex items-center gap-3">
                  <span className="text-xs font-label text-on-surface-variant uppercase w-16">{s.code}</span>
                  <span className="text-sm font-body text-on-surface">{s.name}</span>
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex gap-2 text-xs font-label text-on-surface-variant">
                    {s.branches.map((b) => (
                      <span key={b.id}>
                        CIA{b.cia_number}: {b.exam_date ?? "—"}
                      </span>
                    ))}
                  </div>
                  <button
                    onClick={() => deleteSubject(s.id)}
                    className="text-on-surface-variant hover:text-danger"
                    title="Delete subject"
                  >
                    <span className="material-symbols-outlined text-[18px]">delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <NotebookLMImport
        title="Import subject from NotebookLM"
        prompt={ONE_SHOT_PROMPT}
        placeholder={`{"code":"CS301","name":"Data Structures","branches":[...]}`}
        onImport={(json) => importSubjectBundle(json)}
      />

      <form
        action={async (formData) => {
          await createSubject(formData);
        }}
        className="flex flex-col gap-3 bg-surface-container-low rounded-lg p-4"
      >
        <span className="text-xs font-label text-on-surface-variant uppercase tracking-wide">
          Add subject manually
        </span>
        <div className="flex gap-3">
          <input
            name="code"
            placeholder="CODE"
            required
            className="w-32 bg-surface-container-lowest border border-surface-variant rounded px-2 py-1.5 text-sm font-label uppercase focus:border-primary focus:outline-none"
          />
          <input
            name="name"
            placeholder="Subject name"
            required
            className="flex-1 bg-surface-container-lowest border border-surface-variant rounded px-2 py-1.5 text-sm font-body focus:border-primary focus:outline-none"
          />
        </div>
        <div className="grid grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((n) => (
            <label key={n} className="flex flex-col gap-1">
              <span className="text-xs font-label text-on-surface-variant">CIA {n} exam</span>
              <input
                type="date"
                name={`exam_date_${n}`}
                className="bg-surface-container-lowest border border-surface-variant rounded px-2 py-1.5 text-sm font-label focus:border-primary focus:outline-none"
              />
            </label>
          ))}
        </div>
        <button
          type="submit"
          className="self-start text-sm font-label text-on-primary bg-primary px-4 py-2 rounded-lg hover:opacity-90 transition-colors mt-1"
        >
          Add subject
        </button>
      </form>
    </div>
  );
}

function BranchStructureStep({
  subjects,
  selectedSubject,
  onSelectSubject,
  expanded,
  onToggleExpanded,
  mode,
}: {
  subjects: Subject[];
  selectedSubject: Subject;
  onSelectSubject: (id: string) => void;
  expanded: Set<string>;
  onToggleExpanded: (id: string) => void;
  mode: "topics" | "worksheets";
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2 flex-wrap">
        {subjects.map((s) => (
          <button
            key={s.id}
            onClick={() => onSelectSubject(s.id)}
            className={`px-3 py-1.5 rounded text-xs font-label uppercase ${
              s.id === selectedSubject.id
                ? "bg-primary-tint text-primary"
                : "bg-surface-container text-on-surface-variant hover:bg-surface-container-high"
            }`}
          >
            {s.code}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        {selectedSubject.branches.map((branch) => {
          const isExpanded = expanded.has(branch.id);
          return (
            <div key={branch.id} className="bg-surface-container-lowest border border-surface-variant rounded-lg">
              <button
                onClick={() => onToggleExpanded(branch.id)}
                className="w-full flex items-center justify-between px-4 py-3 bg-surface-container-low rounded-t-lg"
              >
                <div className="flex items-center gap-2">
                  {branch.status === "done" && (
                    <span className="material-symbols-outlined text-success text-[18px]">check_circle</span>
                  )}
                  <span className="text-xs font-label uppercase text-on-surface">CIA {branch.cia_number}</span>
                  <span className="text-xs font-label text-on-surface-variant">
                    {branch.exam_date ? `EXAM: ${branch.exam_date}` : "NO EXAM DATE"}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-label text-on-surface-variant">
                    {branch.topics.length} TOPICS · {branch.topics.reduce((s, t) => s + t.bar_count, 0)} BARS
                  </span>
                  <span className="material-symbols-outlined text-on-surface-variant text-[18px]">
                    {isExpanded ? "expand_less" : "expand_more"}
                  </span>
                </div>
              </button>

              {isExpanded && (
                <div className="p-4 flex flex-col gap-3">
                  <div className="flex gap-2 text-xs font-label">
                    {(["pending", "active", "done"] as const).map((st) => (
                      <button
                        key={st}
                        onClick={() => setBranchStatus(branch.id, st)}
                        className={`px-2 py-1 rounded uppercase ${
                          branch.status === st
                            ? "bg-primary text-on-primary"
                            : "bg-surface-container text-on-surface-variant hover:bg-surface-container-high"
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>

                  <NotebookLMImport
                    title={`Import CIA ${branch.cia_number} content from NotebookLM`}
                    prompt={branchContentPrompt(selectedSubject.code, selectedSubject.name, branch.cia_number)}
                    placeholder={`{"topics":[...],"worksheets":[...],"tests":[...]}`}
                    onImport={(json) => importBranchContentAction(branch.id, selectedSubject.id, json)}
                  />

                  {mode === "topics" ? (
                    <TopicsList branchId={branch.id} topics={branch.topics} />
                  ) : (
                    <WorksheetsList branchId={branch.id} worksheets={branch.worksheets} />
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TopicsList({
  branchId,
  topics,
}: {
  branchId: string;
  topics: Subject["branches"][number]["topics"];
}) {
  return (
    <div className="flex flex-col">
      {topics.map((topic) => (
        <div
          key={topic.id}
          className="flex items-center gap-3 h-9 border-b border-surface-variant last:border-0"
        >
          <span className="material-symbols-outlined text-on-surface-variant text-[16px] cursor-grab">
            drag_indicator
          </span>
          <input
            type="checkbox"
            checked={topic.covered}
            onChange={(e) => toggleTopicCovered(topic.id, e.target.checked)}
            className="accent-[--color-primary]"
          />
          <span className="flex-1 text-sm font-body text-on-surface">{topic.name}</span>
          <span className="text-xs font-label text-on-surface-variant w-16 text-right">
            {topic.bar_count} bars
          </span>
          <button onClick={() => deleteTopic(topic.id)} className="text-on-surface-variant hover:text-danger">
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>
      ))}

      <form
        action={async (formData) => {
          await addTopic(formData);
        }}
        className="flex items-center gap-2 h-9 pt-1"
      >
        <input type="hidden" name="branch_id" value={branchId} />
        <span className="material-symbols-outlined text-on-surface-variant text-[16px] opacity-0">
          drag_indicator
        </span>
        <input
          name="name"
          placeholder="+ Add topic"
          required
          className="flex-1 bg-transparent border-0 border-b border-transparent focus:border-primary text-sm font-body focus:outline-none py-1"
        />
        <input
          name="bar_count"
          type="number"
          min={1}
          defaultValue={1}
          className="w-16 bg-transparent border border-surface-variant rounded px-1 py-0.5 text-xs font-label text-right"
        />
        <button type="submit" className="text-primary hover:opacity-70">
          <span className="material-symbols-outlined text-[16px]">add</span>
        </button>
      </form>
    </div>
  );
}

function WorksheetsList({
  branchId,
  worksheets,
}: {
  branchId: string;
  worksheets: Subject["branches"][number]["worksheets"];
}) {
  return (
    <div className="flex flex-col">
      {worksheets.map((ws) => (
        <div
          key={ws.id}
          className="flex items-center gap-3 h-9 border-b border-surface-variant last:border-0"
        >
          <span className="text-sm font-body text-on-surface w-40 truncate">{ws.label}</span>
          <a
            href={ws.location}
            target="_blank"
            rel="noreferrer"
            className="flex-1 text-xs font-label text-primary truncate hover:underline"
          >
            {ws.location}
          </a>
          <button onClick={() => deleteWorksheet(ws.id)} className="text-on-surface-variant hover:text-danger">
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>
      ))}

      <form
        action={async (formData) => {
          await addWorksheet(formData);
        }}
        className="flex items-center gap-2 h-9 pt-1"
      >
        <input type="hidden" name="branch_id" value={branchId} />
        <input
          name="label"
          placeholder="Label"
          required
          className="w-40 bg-transparent border-0 border-b border-transparent focus:border-primary text-sm font-body focus:outline-none py-1"
        />
        <input
          name="location"
          placeholder="URL or path"
          required
          className="flex-1 bg-transparent border-0 border-b border-transparent focus:border-primary text-xs font-label focus:outline-none py-1"
        />
        <button type="submit" className="text-primary hover:opacity-70">
          <span className="material-symbols-outlined text-[16px]">add</span>
        </button>
      </form>
    </div>
  );
}

function formatHM(totalMin: number): string {
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h === 0 ? `${m}M` : `${h}H ${String(m).padStart(2, "0")}M`;
}

function BlockScheduleStep({
  subjects,
  selectedSubject,
  onSelectSubject,
  expanded,
  onToggleExpanded,
  blocksByBranch,
}: {
  subjects: Subject[];
  selectedSubject: Subject;
  onSelectSubject: (id: string) => void;
  expanded: Set<string>;
  onToggleExpanded: (id: string) => void;
  blocksByBranch: Map<string, TestBlock[]>;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2 flex-wrap">
        {subjects.map((s) => (
          <button
            key={s.id}
            onClick={() => onSelectSubject(s.id)}
            className={`px-3 py-1.5 rounded text-xs font-label uppercase ${
              s.id === selectedSubject.id
                ? "bg-primary-tint text-primary"
                : "bg-surface-container text-on-surface-variant hover:bg-surface-container-high"
            }`}
          >
            {s.code}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        {selectedSubject.branches.map((branch) => {
          const isExpanded = expanded.has(branch.id);
          const blocks = blocksByBranch.get(branch.id) ?? [];
          const totalMin = blocks.reduce((sum, b) => sum + b.duration_min, 0);

          return (
            <div key={branch.id} className="bg-surface-container-lowest border border-surface-variant rounded-lg">
              <button
                onClick={() => onToggleExpanded(branch.id)}
                className="w-full flex items-center justify-between px-4 py-3 bg-surface-container-low rounded-t-lg"
              >
                <div className="flex items-center gap-2">
                  <span className="text-xs font-label uppercase text-on-surface">CIA {branch.cia_number}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-label text-on-surface-variant">
                    {blocks.length} BLOCKS · {formatHM(totalMin)}
                  </span>
                  <span className="material-symbols-outlined text-on-surface-variant text-[18px]">
                    {isExpanded ? "expand_less" : "expand_more"}
                  </span>
                </div>
              </button>

              {isExpanded && (
                <div className="p-4 flex flex-col gap-3">
                  {branch.topics.length === 0 ? (
                    <p className="text-sm font-body text-on-surface-variant">
                      Add topics in Step 2 before generating a queue.
                    </p>
                  ) : blocks.length === 0 ? (
                    <button
                      onClick={() => generateBlockQueue(branch.id, selectedSubject.id)}
                      className="self-start text-sm font-label text-on-primary bg-primary px-4 py-2 rounded-lg hover:opacity-90 transition-colors"
                    >
                      Generate queue
                    </button>
                  ) : (
                    <>
                      <BlockQueueTable
                        key={blocks.map((b) => b.id).sort().join(",")}
                        branchId={branch.id}
                        blocks={blocks}
                        totalTopics={branch.topics.length}
                      />
                      <button
                        onClick={() => addBlock(branch.id, selectedSubject.id)}
                        className="flex items-center gap-2 text-on-surface-variant hover:text-primary transition-colors text-sm font-body border-t border-dashed border-surface-variant pt-2"
                      >
                        <span className="material-symbols-outlined text-[16px]">add</span> Add block
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const TYPE_TAG: Record<string, string> = { topic: "TOPIC", section: "SECTION", mock: "MOCK" };
const TYPE_STYLE: Record<string, string> = {
  topic: "bg-surface-container text-on-surface-variant",
  section: "bg-surface-container-high text-on-surface",
  mock: "bg-primary-tint text-primary font-semibold",
};

function BlockQueueTable({
  branchId,
  blocks,
  totalTopics,
}: {
  branchId: string;
  blocks: TestBlock[];
  totalTopics: number;
}) {
  const [order, setOrder] = useState(() => blocks.map((b) => b.id));
  const dragId = useRef<string | null>(null);

  const byId = new Map(blocks.map((b) => [b.id, b]));

  function handleDrop(targetId: string) {
    const sourceId = dragId.current;
    if (!sourceId || sourceId === targetId) return;
    const next = order.filter((id) => id !== sourceId);
    next.splice(next.indexOf(targetId), 0, sourceId);
    setOrder(next);
    reorderBlocks(next);
  }

  return (
    <div className="flex flex-col" data-branch-id={branchId}>
      {order.map((id, index) => {
        const block = byId.get(id);
        if (!block) return null;
        return (
          <div
            key={id}
            draggable
            onDragStart={() => {
              dragId.current = id;
            }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => handleDrop(id)}
            className={`flex items-center gap-3 px-1 py-1.5 h-9 border-b border-surface-container last:border-0 group ${
              block.type === "mock" ? "bg-primary-tint/20" : "hover:bg-surface-container-low"
            }`}
          >
            <span className="material-symbols-outlined text-[16px] text-on-surface-variant cursor-grab shrink-0">
              drag_indicator
            </span>
            <span className="text-[11px] font-label text-on-surface-variant w-5 text-right shrink-0">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span
              className={`text-[10px] font-label px-1.5 py-0.5 rounded tracking-wide shrink-0 ${TYPE_STYLE[block.type]}`}
            >
              {TYPE_TAG[block.type]}
            </span>
            <input
              defaultValue={block.label ?? ""}
              placeholder="Block label"
              onBlur={(e) => {
                if (e.target.value !== (block.label ?? "")) updateBlockLabel(block.id, e.target.value);
              }}
              className="flex-1 bg-transparent border-0 border-b border-transparent focus:border-primary text-sm font-body text-on-surface focus:outline-none min-w-0"
            />
            <div className="flex items-center gap-1 shrink-0 bg-surface-container rounded border border-surface-variant px-1">
              <button
                onClick={() => adjustBlockDuration(block.id, -5)}
                className="text-on-surface-variant hover:text-on-surface"
              >
                <span className="material-symbols-outlined text-[14px]">remove</span>
              </button>
              <span className="text-[11px] font-label text-on-surface-variant w-12 text-center">
                {block.duration_min} MIN
              </span>
              <button
                onClick={() => adjustBlockDuration(block.id, 5)}
                className="text-on-surface-variant hover:text-on-surface"
              >
                <span className="material-symbols-outlined text-[14px]">add</span>
              </button>
            </div>
            <span className="text-[11px] font-label text-on-surface-variant w-20 text-right shrink-0">
              {block.type === "mock" && block.topic_ids.length === totalTopics
                ? "ALL TOPICS"
                : `${block.topic_ids.length} TOPIC${block.topic_ids.length === 1 ? "" : "S"}`}
            </span>
            <button
              onClick={() => deleteBlock(block.id)}
              className="opacity-0 group-hover:opacity-100 text-on-surface-variant hover:text-danger transition-opacity shrink-0"
            >
              <span className="material-symbols-outlined text-[16px]">delete</span>
            </button>
          </div>
        );
      })}
    </div>
  );
}
