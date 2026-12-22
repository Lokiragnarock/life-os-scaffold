"use client";

import { useMemo, useState, useTransition } from "react";
import type { Principle } from "@/lib/types";
import type { PacketSubjectData } from "@/lib/data";
import { addPrinciple, togglePrinciple } from "./actions";

function buildPacket(data: PacketSubjectData, principles: Principle[]): string {
  const activePrinciples = principles.filter((p) => p.active);
  const lines = [
    `# ${data.subject.code} — ${data.subject.name}`,
    "",
    "## Current Branch",
    data.branch
      ? `CIA ${data.branch.cia_number}${data.branch.exam_date ? ` · Exam ${data.branch.exam_date}` : ""}`
      : "No active branch",
    "",
    "## Covered Topics",
    data.coveredTopics.length ? data.coveredTopics.map((t) => `- ${t}`).join("\n") : "- None yet",
    "",
    "## Pending Topics",
    data.pendingTopics.length ? data.pendingTopics.map((t) => `- ${t}`).join("\n") : "- None",
    "",
    "## Worksheet Locations",
    data.worksheets.length
      ? data.worksheets.map((w) => `- ${w.label}: ${w.location}`).join("\n")
      : "- None registered",
    "",
    "## Operating Principles",
    activePrinciples.length ? activePrinciples.map((p, i) => `${i + 1}. ${p.body}`).join("\n") : "- None set",
    "",
    "## Audit History",
    data.auditEntries.length
      ? data.auditEntries
          .map((e) => `- ${new Date(e.created_at).toLocaleDateString()}: ${e.failure_points}`)
          .join("\n")
      : "No audit history yet.",
  ];
  return lines.join("\n");
}

function ToggleSwitch({ checked, onChange }: { checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`w-9 h-5 rounded-full relative transition-colors shrink-0 ${
        checked ? "bg-primary" : "bg-surface-dim"
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-surface-container-lowest shadow transition-transform ${
          checked ? "translate-x-4" : "translate-x-0"
        }`}
      />
    </button>
  );
}

export function PacketsView({
  subjects,
  principles,
}: {
  subjects: PacketSubjectData[];
  principles: Principle[];
}) {
  const [selectedId, setSelectedId] = useState(subjects[0]?.subject.id ?? null);
  const [copied, setCopied] = useState(false);
  const [, startTransition] = useTransition();

  const selected = subjects.find((s) => s.subject.id === selectedId) ?? subjects[0] ?? null;
  const packet = useMemo(() => (selected ? buildPacket(selected, principles) : ""), [selected, principles]);
  const tokenEstimate = Math.max(1, Math.round(packet.length / 4));

  if (subjects.length === 0) {
    return <p className="text-sm font-body text-on-surface-variant">Run Term-Zero setup first — no subjects yet.</p>;
  }

  async function handleCopy() {
    await navigator.clipboard.writeText(packet);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex gap-2 flex-wrap">
        {subjects.map((s) => (
          <button
            key={s.subject.id}
            onClick={() => setSelectedId(s.subject.id)}
            className={`px-4 py-1.5 rounded-full text-xs font-label uppercase ${
              s.subject.id === selected?.subject.id
                ? "bg-primary-tint text-primary"
                : "bg-surface-container text-on-surface-variant hover:bg-surface-container-high"
            }`}
          >
            {s.subject.code}
          </button>
        ))}
      </div>

      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <div className="flex-1 w-full bg-surface-container-lowest border border-surface-variant rounded-lg flex flex-col overflow-hidden">
          <div className="px-5 py-3 border-b border-surface-variant flex justify-between items-center">
            <span className="text-xs font-label text-on-surface-variant uppercase tracking-wider">
              Packet preview
            </span>
            <span className="flex items-center gap-2 text-xs font-label text-primary">
              <span className="w-2 h-2 rounded-full bg-primary" /> Live
            </span>
          </div>
          <div className="p-5 bg-surface min-h-[400px] max-h-[500px] overflow-y-auto">
            <pre className="font-mono text-[13px] text-on-surface-variant whitespace-pre-wrap leading-relaxed">
              {packet}
            </pre>
          </div>
          <div className="px-5 py-4 border-t border-surface-variant flex items-center justify-between">
            <span className="text-xs font-label text-on-surface-variant uppercase tracking-widest opacity-70">
              ~{tokenEstimate} tokens · updated just now
            </span>
            <button
              onClick={handleCopy}
              className="bg-primary text-on-primary font-label text-sm py-2 px-5 rounded hover:opacity-90 transition-colors flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[16px]">content_copy</span>
              {copied ? "Copied" : "Copy packet"}
            </button>
          </div>
        </div>

        <div className="w-full lg:w-[320px] flex flex-col gap-6">
          <div className="bg-surface-container-lowest border border-surface-variant rounded-lg flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-surface-variant">
              <span className="text-xs font-label text-on-surface-variant uppercase tracking-wider">
                Operating principles
              </span>
            </div>
            <div className="flex flex-col">
              {principles.map((p) => (
                <div
                  key={p.id}
                  className={`px-4 py-3 border-b border-surface-container flex items-center justify-between gap-3 ${
                    p.active ? "" : "opacity-50 bg-surface-container-low"
                  }`}
                >
                  <span
                    className={`text-sm font-label flex-1 leading-snug ${
                      p.active ? "text-on-surface" : "text-on-surface-variant line-through"
                    }`}
                  >
                    {p.body}
                  </span>
                  <ToggleSwitch
                    checked={p.active}
                    onChange={(v) =>
                      startTransition(() => {
                        togglePrinciple(p.id, v);
                      })
                    }
                  />
                </div>
              ))}
              <form
                action={async (formData) => {
                  await addPrinciple(formData);
                }}
                className="px-4 py-3 flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-on-surface-variant text-[18px]">add</span>
                <input
                  name="body"
                  placeholder="Add principle..."
                  className="w-full bg-transparent border-none p-0 text-sm font-label text-on-surface placeholder:text-on-surface-variant focus:outline-none"
                />
              </form>
            </div>
          </div>

          <div className="border border-dashed border-surface-variant rounded-lg p-4 bg-surface-container-low flex items-start gap-3">
            <span className="material-symbols-outlined text-on-surface-variant opacity-60 mt-0.5 text-[18px]">
              auto_awesome
            </span>
            <p className="text-sm font-body text-on-surface-variant opacity-80 leading-relaxed">
              Audit ledger arrives in the next phase. Entries will appear in packets automatically.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
