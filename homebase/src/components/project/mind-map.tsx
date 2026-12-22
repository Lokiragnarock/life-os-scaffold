"use client";

import { useEffect, useRef, useState } from "react";
import type { Markmap } from "markmap-view";

type Pick = { text: string; x: number; y: number };
type Pure = { content: string; children: Pure[] };

const STYLE = [
  "font-size:20px;line-height:26px;font-weight:600;color:#111111",
  "font-size:15px;line-height:22px;font-weight:400;color:#111111",
  "font-size:13px;line-height:18px;font-weight:400;color:#888888",
];

function style(node: Pure, depth: number) {
  node.content = `<span style="${STYLE[Math.min(depth, 2)]}">${node.content}</span>`;
  for (const c of node.children) style(c, depth + 1);
}

function typing(t: EventTarget | null) {
  return t instanceof HTMLElement && /^(INPUT|TEXTAREA)$/.test(t.tagName);
}

export function MindMap({
  markdown,
  visible,
  onTask,
}: {
  markdown: string;
  visible: boolean;
  onTask: (text: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const mm = useRef<Markmap | null>(null);
  const tHeld = useRef(false);
  const [pick, setPick] = useState<Pick | null>(null);
  const [hint, setHint] = useState<{ x: number; y: number } | null>(null);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    let dead = false;
    const el = svg.current;
    const wrap = box.current;
    if (!el || !wrap) return;

    const place = (rootOnly: boolean) => {
      if (!rootOnly) return setHint(null);
      const r = el
        .querySelector('g.markmap-node[data-depth="0"] foreignObject')
        ?.getBoundingClientRect();
      const b = wrap.getBoundingClientRect();
      if (!r) return setHint(null);
      setHint({ x: r.right - b.left + 14, y: r.top - b.top + r.height / 2 - 9 });
    };

    let rootOnly = false;
    (async () => {
      const [{ Markmap }, { Transformer }] = await Promise.all([
        import("markmap-view"),
        import("markmap-lib"),
      ]);
      if (dead) return;
      const { root } = new Transformer().transform(markdown);
      rootOnly = root.children.length === 0;
      style(root as Pure, 0);
      mm.current?.destroy();
      el.replaceChildren();
      const map = Markmap.create(
        el,
        {
          duration: 0,
          autoFit: false,
          maxWidth: 280,
          paddingX: 8,
          spacingHorizontal: 72,
          spacingVertical: 8,
          nodeMinHeight: 20,
          fitRatio: 0.92,
          maxInitialScale: 1,
          initialExpandLevel: -1,
          color: (n) => (n.state.depth <= 1 ? "#111111" : "#C4C4C4"),
          lineWidth: (n) => (n.state.depth <= 1 ? 1.5 : 1),
        },
        root,
      );
      mm.current = map;
      await map.fit();
      if (!dead) place(rootOnly);
    })();

    const ro = new ResizeObserver(() => {
      const { width, height } = wrap.getBoundingClientRect();
      if (!width || !height || !mm.current) return;
      setPick(null);
      mm.current.fit().then(() => !dead && place(rootOnly));
    });
    ro.observe(wrap);

    return () => {
      dead = true;
      ro.disconnect();
      mm.current?.destroy();
      mm.current = null;
    };
  }, [markdown]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "t" && !typing(e.target)) tHeld.current = true;
      if (e.key === "Escape") setPick(null);
    };
    const up = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "t") tHeld.current = false;
    };
    const blur = () => (tHeld.current = false);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, []);

  const flash = () => {
    setSent(true);
    setTimeout(() => setSent(false), 1200);
  };

  const onClick = (e: React.MouseEvent) => {
    const t = e.target as Element;
    const g = t.closest("g.markmap-node");
    if (!g || t.closest("circle")) return setPick(null);
    const fo = g.querySelector("foreignObject");
    const text = fo?.textContent?.trim();
    if (!fo || !text) return setPick(null);
    if (tHeld.current) {
      onTask(text);
      flash();
      return setPick(null);
    }
    const r = fo.getBoundingClientRect();
    const b = box.current!.getBoundingClientRect();
    setSent(false);
    setPick({ text, x: r.right - b.left + 10, y: r.top - b.top + r.height / 2 - 9 });
  };

  return (
    <div
      ref={box}
      className="hb-map relative h-full w-full"
      hidden={!visible}
    >
      <svg ref={svg} onClick={onClick} aria-label="Mind map" role="img" />
      {hint && (
        <p
          className="pointer-events-none absolute font-mono text-[12px] leading-[18px] text-muted"
          style={{ left: hint.x, top: hint.y }}
        >
          edit to start mapping
        </p>
      )}
      {pick && (
        <button
          type="button"
          onClick={() => {
            onTask(pick.text);
            setPick(null);
            flash();
          }}
          className="hb-press absolute rounded-[2px] bg-surface px-1.5 font-mono text-[12px] leading-[18px] text-ink outline outline-1 outline-line hover:outline-ink"
          style={{ left: pick.x, top: pick.y }}
        >
          → task
        </button>
      )}
      {sent && (
        <p className="absolute right-0 bottom-0 font-mono text-[12px] leading-4 text-muted">
          task added
        </p>
      )}
    </div>
  );
}
