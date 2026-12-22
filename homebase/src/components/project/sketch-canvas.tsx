"use client";

import { useEffect, useRef, useState } from "react";
import { Excalidraw } from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";
import type { ExcalidrawProps } from "@excalidraw/excalidraw/types";
import { setSketch } from "@/app/actions";

type Elements = Parameters<NonNullable<ExcalidrawProps["onChange"]>>[0];

const DEBOUNCE = 1000;

function signature(els: readonly { id: string; version: number }[]) {
  return els.map((e) => `${e.id}:${e.version}`).join("|");
}

export default function SketchCanvas({
  projectId,
  initial,
}: {
  projectId: string;
  initial: unknown;
}) {
  const [start] = useState(() => {
    const s = (initial ?? {}) as {
      elements?: unknown;
      appState?: { viewBackgroundColor?: unknown };
    };
    return {
      elements: (Array.isArray(s.elements) ? s.elements : []) as Elements,
      viewBackgroundColor:
        typeof s.appState?.viewBackgroundColor === "string"
          ? s.appState.viewBackgroundColor
          : "#ffffff",
    };
  });

  const last = useRef(signature(start.elements));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<unknown>(null);

  const flush = useRef(() => {});
  useEffect(() => {
    flush.current = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      const body = pending.current;
      pending.current = null;
      if (body) setSketch(projectId, body).catch((e) => console.error(e));
    };
    const f = () => flush.current();
    window.addEventListener("pagehide", f);
    return () => {
      window.removeEventListener("pagehide", f);
      f();
    };
  }, [projectId]);

  const onChange: NonNullable<ExcalidrawProps["onChange"]> = (els, app) => {
    const sig = signature(els);
    if (sig === last.current) return;
    last.current = sig;
    pending.current = {
      elements: els.filter((e) => !e.isDeleted),
      appState: { viewBackgroundColor: app.viewBackgroundColor },
    };
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => flush.current(), DEBOUNCE);
  };

  return (
    <div className="hb-sketch h-full w-full">
      <Excalidraw
        theme="light"
        initialData={{
          elements: start.elements,
          appState: { viewBackgroundColor: start.viewBackgroundColor },
          scrollToContent: start.elements.length > 0,
        }}
        onChange={onChange}
        UIOptions={{
          canvasActions: {
            export: false,
            loadScene: false,
            saveToActiveFile: false,
            saveAsImage: false,
            changeViewBackgroundColor: false,
            clearCanvas: false,
            toggleTheme: false,
          },
          tools: { image: false },
        }}
      />
    </div>
  );
}
