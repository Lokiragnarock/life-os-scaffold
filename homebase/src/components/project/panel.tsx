"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { setMindmap } from "@/app/actions";
import { MindMap } from "./mind-map";

const SketchCanvas = dynamic(() => import("./sketch-canvas"), {
  ssr: false,
  loading: () => null,
});

type Tab = "map" | "sketch";

function withRoot(md: string, name: string) {
  const first = md.split("\n").find((l) => l.trim() !== "");
  if (first && /^#\s+\S/.test(first)) return md;
  return `# ${name}\n${md.replace(/^\n+/, "")}`;
}

export function Panel({
  projectId,
  name,
  mindmap,
  sketch,
  onTask,
}: {
  projectId: string;
  name: string;
  mindmap: string;
  sketch: unknown;
  onTask: (text: string) => void;
}) {
  const [tab, setTab] = useState<Tab>("map");
  const [sketchSeen, setSketchSeen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [md, setMd] = useState(() => withRoot(mindmap, name));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef<string | null>(null);

  const flush = useRef(() => {});
  useEffect(() => {
    flush.current = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      const v = dirty.current;
      dirty.current = null;
      if (v !== null) setMindmap(projectId, v).catch((e) => console.error(e));
    };
    const f = () => flush.current();
    window.addEventListener("pagehide", f);
    return () => {
      window.removeEventListener("pagehide", f);
      f();
    };
  }, [projectId]);

  const change = (v: string) => {
    setMd(v);
    dirty.current = withRoot(v, name);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => flush.current(), 800);
  };

  const pick = (t: Tab) => {
    setTab(t);
    if (t === "sketch") setSketchSeen(true);
  };

  const tabCls = (on: boolean) =>
    `hb-press font-mono text-[13px] leading-5 ${on ? "text-ink" : "text-muted hover:text-ink"}`;

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-9 shrink-0 items-center justify-between">
        <div role="tablist" aria-label="Project view" className="flex gap-5">
          <button
            type="button"
            role="tab"
            id="tab-map"
            aria-selected={tab === "map"}
            aria-controls="panel-map"
            onClick={() => pick("map")}
            className={tabCls(tab === "map")}
          >
            Map
          </button>
          <button
            type="button"
            role="tab"
            id="tab-sketch"
            aria-selected={tab === "sketch"}
            aria-controls="panel-sketch"
            onClick={() => pick("sketch")}
            className={tabCls(tab === "sketch")}
          >
            Sketch
          </button>
        </div>
        {tab === "map" && (
          <button
            type="button"
            aria-pressed={editing}
            onClick={() => {
              if (editing) flush.current();
              setEditing((e) => !e);
            }}
            className="hb-press font-mono text-[12px] leading-5 text-muted hover:text-ink"
          >
            {editing ? "done" : "edit"}
          </button>
        )}
      </div>
      <div className="relative min-h-0 flex-1">
        <div
          role="tabpanel"
          id="panel-map"
          aria-labelledby="tab-map"
          hidden={tab !== "map"}
          className="absolute inset-0"
        >
          {editing ? (
            <textarea
              value={md}
              onChange={(e) => change(e.target.value)}
              spellCheck={false}
              aria-label="Mind map markdown"
              autoFocus
              className="h-full w-full resize-none rounded-[2px] border border-line bg-surface p-4 font-mono text-[13px] leading-5 text-ink outline-none focus:border-ink"
            />
          ) : (
            <MindMap
              markdown={withRoot(md, name)}
              visible={tab === "map"}
              onTask={onTask}
            />
          )}
        </div>
        <div
          role="tabpanel"
          id="panel-sketch"
          aria-labelledby="tab-sketch"
          hidden={tab !== "sketch"}
          className="absolute inset-0 overflow-hidden rounded-[2px] border border-line bg-surface"
        >
          {sketchSeen && <SketchCanvas projectId={projectId} initial={sketch} />}
        </div>
      </div>
    </div>
  );
}
