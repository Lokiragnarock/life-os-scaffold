"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { enabled } from "@/lib/env";
import { isTyping } from "./dom";
import { createStore } from "./store";

type Tab = "home" | "ahh" | "sl" | "math" | "jarvis";
export type Mode = "execution" | "overview";

// NEXT_PUBLIC_* must be read as literal property accesses so Next inlines them. A tab exists only when its URL is set.
const AHH_URL = enabled(process.env.NEXT_PUBLIC_AHH_URL) ? process.env.NEXT_PUBLIC_AHH_URL!.trim() : null;
const SL_URL = enabled(process.env.NEXT_PUBLIC_SL_URL) ? process.env.NEXT_PUBLIC_SL_URL!.trim() : null;

const MATH_ON = process.env.NEXT_PUBLIC_HOMEBASE_MATH === "1";
const JARVIS_ON = process.env.NEXT_PUBLIC_HOMEBASE_JARVIS === "1";

const TABS: { id: Tab; label: string }[] = [
  { id: "home", label: "Home" },
  ...(AHH_URL ? [{ id: "ahh" as const, label: "AHH" }] : []),
  ...(SL_URL ? [{ id: "sl" as const, label: "Solo Leveling" }] : []),
  ...(MATH_ON ? [{ id: "math" as const, label: "Math" }] : []),
  ...(JARVIS_ON ? [{ id: "jarvis" as const, label: "Jarvis" }] : []),
];
const hasTab = (t: Tab) => TABS.some((x) => x.id === t);

const tabStore = createStore<Tab>(
  "session",
  "hb:tab",
  "home",
  (v): v is Tab => v === "home" || v === "ahh" || v === "sl" || v === "math" || v === "jarvis",
);
const modeStore = createStore<Mode>(
  "local",
  "hb:mode",
  "execution",
  (v): v is Mode => v === "execution" || v === "overview",
);

const FADE_HALF_MS = 75;

type HomeModeValue = {
  mode: Mode;
  shown: Mode;
  fading: boolean;
  homeActive: boolean;
  setMode: (next: Mode, via: "key" | "click") => void;
  setOnRoot: (on: boolean) => void;
};

const ModeContext = createContext<HomeModeValue>({
  mode: "execution",
  shown: "execution",
  fading: false,
  homeActive: true,
  setMode: () => {},
  setOnRoot: () => {},
});

export function useHomeMode() {
  return useContext(ModeContext);
}

/** Rendered by the Home page so the shell shows the mode toggle without reading the URL. */
export function HomeModeHost() {
  const { setOnRoot } = useContext(ModeContext);
  useEffect(() => {
    setOnRoot(true);
    return () => setOnRoot(false);
  }, [setOnRoot]);
  return null;
}

export function Shell({
  children,
  slSyncToken,
  ahhSyncKey,
  math,
  jarvis,
}: {
  children: ReactNode;
  slSyncToken?: string;
  ahhSyncKey?: string;
  math?: ReactNode;
  jarvis?: ReactNode;
}) {
  const stored = useSyncExternalStore(tabStore.subscribe, tabStore.get, tabStore.getServer);
  const active: Tab = hasTab(stored) ? stored : "home";
  const mode = useSyncExternalStore(modeStore.subscribe, modeStore.get, modeStore.getServer);
  const [visited, setVisited] = useState<Tab[]>([]);
  const [held, setHeld] = useState<Mode | null>(null);
  const [fading, setFading] = useState(false);
  const fadeTimer = useRef(0);
  const homeRef = useRef<HTMLDivElement>(null);
  const homeScroll = useRef(0);

  const homeActive = active === "home";
  const [onRoot, setOnRoot] = useState(false);

  const select = useCallback((next: Tab) => {
    const prev = tabStore.get();
    if (prev === next) return;
    if (prev === "home" && homeRef.current) homeScroll.current = homeRef.current.scrollTop;
    setVisited((v) => (v.includes(prev) ? v : [...v, prev]));
    tabStore.set(next);
  }, []);

  const setMode = useCallback((next: Mode, via: "key" | "click") => {
    window.clearTimeout(fadeTimer.current);
    const prev = modeStore.get();
    if (next === prev) return;
    if (via === "key") {
      setHeld(null);
      setFading(false);
      modeStore.set(next);
      return;
    }
    setHeld(prev);
    setFading(true);
    modeStore.set(next);
    fadeTimer.current = window.setTimeout(() => {
      setHeld(null);
      setFading(false);
    }, FADE_HALF_MS);
  }, []);

  useEffect(() => {
    if (homeActive && homeRef.current) homeRef.current.scrollTop = homeScroll.current;
  }, [homeActive]);

  useEffect(() => () => window.clearTimeout(fadeTimer.current), []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        const idx = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5"].indexOf(e.code);
        if (idx >= 0 && idx < TABS.length) {
          e.preventDefault();
          select(TABS[idx].id);
        }
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
      if (!onRoot || active !== "home") return;
      const k = e.key.toLowerCase();
      if (k === "e") setMode("execution", "key");
      else if (k === "o") setMode("overview", "key");
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, onRoot, select, setMode]);

  const value = useMemo<HomeModeValue>(
    () => ({ mode, shown: held ?? mode, fading, homeActive, setMode, setOnRoot }),
    [mode, held, fading, homeActive, setMode],
  );

  const mounted = (tab: Tab) => active === tab || visited.includes(tab);

  return (
    <ModeContext value={value}>
      <div className="flex h-dvh flex-col">
        <div className="flex h-9 shrink-0 bg-hover font-mono text-[13px]">
          <div role="tablist" aria-label="Workspaces" className="flex">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={active === t.id}
                aria-controls={`panel-${t.id}`}
                onClick={() => select(t.id)}
                className={`press tab h-9 px-4 ${
                  active === t.id ? "bg-bg text-ink" : "text-muted"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          {homeActive && onRoot ? (
            <div
              role="group"
              aria-label="Home mode"
              className="ml-auto flex items-center gap-1 pr-4 text-[12px]"
            >
              <ModeButton current={mode} value="execution" label="Execution" onPick={setMode} />
              <span aria-hidden className="text-faint">
                /
              </span>
              <ModeButton current={mode} value="overview" label="Overview" onPick={setMode} />
            </div>
          ) : null}
        </div>
        <div className="relative min-h-0 flex-1">
          <div
            ref={homeRef}
            role="tabpanel"
            id="panel-home"
            aria-labelledby="tab-home"
            hidden={!homeActive}
            className="absolute inset-0 overflow-y-auto"
          >
            {children}
          </div>
          {AHH_URL ? (
            <EmbedPanel
              tab="ahh"
              url={ahhSyncKey ? `${AHH_URL}?sync=${encodeURIComponent(ahhSyncKey)}` : AHH_URL}
              title="AHH"
              active={active}
              show={mounted("ahh")}
            />
          ) : null}
          {SL_URL ? (
            <EmbedPanel
              tab="sl"
              url={slSyncToken ? `${SL_URL}#sync=${encodeURIComponent(slSyncToken)}` : SL_URL}
              title="Solo Leveling"
              active={active}
              show={mounted("sl")}
            />
          ) : null}
          {MATH_ON && math && mounted("math") ? (
            <div
              role="tabpanel"
              id="panel-math"
              aria-labelledby="tab-math"
              hidden={active !== "math"}
              className="absolute inset-0 overflow-y-auto"
            >
              {math}
            </div>
          ) : null}
          {JARVIS_ON && jarvis && mounted("jarvis") ? (
            <div
              role="tabpanel"
              id="panel-jarvis"
              aria-labelledby="tab-jarvis"
              hidden={active !== "jarvis"}
              className="absolute inset-0"
            >
              {jarvis}
            </div>
          ) : null}
        </div>
      </div>
    </ModeContext>
  );
}

function ModeButton({
  current,
  value,
  label,
  onPick,
}: {
  current: Mode;
  value: Mode;
  label: string;
  onPick: (m: Mode, via: "key" | "click") => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={current === value}
      onClick={() => onPick(value, "click")}
      className={`press px-1 ${current === value ? "text-ink" : "text-muted"}`}
    >
      {label}
    </button>
  );
}

function EmbedPanel({
  tab,
  url,
  title,
  active,
  show,
}: {
  tab: Tab;
  url: string;
  title: string;
  active: Tab;
  show: boolean;
}) {
  if (!show) return null;
  return (
    <div
      role="tabpanel"
      id={`panel-${tab}`}
      aria-labelledby={`tab-${tab}`}
      hidden={active !== tab}
      className="absolute inset-0"
    >
      <iframe src={url} title={title} className="h-full w-full border-0 bg-surface" />
    </div>
  );
}
