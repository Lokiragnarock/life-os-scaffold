import { buildTrees, levelFor, playerRank, totalXp, TREE_IDS } from "../system";
import type { History, Tree, TreeId, TreeNode } from "../system";
import { $, asOfDate, esc, reduceMotion, store } from "./common";

const asOf = asOfDate();
let h: History = store.load();
let TREES: Tree[] = buildTrees(h, asOf);

// ---------- Iconography ----------
// 24x24 line icons, drawn with currentColor. One glyph per tree, plus gate and boss marks.
const ICON: Record<string, string> = {
  speed: `<polyline points="7,4 15,12 7,20"/><polyline points="13,4 21,12 13,20"/><line x1="2" x2="7" y1="12" y2="12"/>`,
  endurance: `<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/><polyline points="7,12 10,12 11,9 13,15 14,12 17,12"/>`,
  walking: `<polygon points="5,2 19,2 14,12 19,22 5,22 10,12"/><line x1="10" x2="14" y1="8" y2="8"/><line x1="8" x2="16" y1="16" y2="16"/><circle cx="12" cy="12" r="1"/>`,
  strength: `<path d="M4 14L8 10L14 10L20 6L18 12L21 16L15 16L13 20L9 16L4 18Z"/><line x1="8" x2="5" y1="10" y2="5"/><line x1="14" x2="13" y1="10" y2="4"/><circle cx="11" cy="13" r="1"/>`,
  recovery: `<path d="M4 12C4 8 8 6 12 12C16 18 20 16 20 12C20 8 16 6 12 12C8 18 4 16 4 12Z"/><circle cx="7" cy="10" r="1"/><circle cx="17" cy="14" r="1"/>`,
  gmat: `<ellipse cx="12" cy="12" rx="9" ry="5" transform="rotate(-30 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="5" transform="rotate(30 12 12)"/><circle cx="12" cy="12" r="2"/>`,
  focus: `<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><polygon points="12,5 14,10 19,12 14,14 12,19 10,14 5,12 10,10"/>`,
  craft: `<path d="M12 2L15 8L12 14L9 8Z"/><line x1="12" x2="12" y1="14" y2="22"/><line x1="9" x2="15" y1="18" y2="18"/><circle cx="12" cy="10" r="1"/>`,
  gate: `<path d="M12 2L4 5V11C4 16.5 7.5 21 12 22C16.5 21 20 16.5 20 11V5L12 2Z"/><line x1="12" x2="12" y1="7" y2="17"/><line x1="8" x2="16" y1="11" y2="11"/>`,
  gateBroken: `<path d="M12 2L4 5V11C4 16.5 7.5 21 12 22C16.5 21 20 16.5 20 11V5L12 2Z"/><polyline points="12,2 10,8 13,11 10,15 12,22"/>`,
  boss: `<path d="M5 19L5 13L8 10L10 12L12 7L14 12L16 10L19 13L19 19Z"/><path d="M7 6L12 2L17 6"/><circle cx="12" cy="14" r="1.5" fill="currentColor"/><line x1="4" x2="20" y1="21" y2="21"/><line x1="12" x2="12" y1="16" y2="21"/>`,
  lock: `<rect x="5" y="11" width="14" height="9" rx="1.500"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>`,
  check: `<path d="m5 12.500 4.500 4.500L19 7"/>`,
};
const TREE_COLOR: Record<TreeId, string> = {
  speed: "#7BD0FF", endurance: "#6EE7B7", walking: "#FCD34D", strength: "#FF9B6B",
  recovery: "#A78BFA", gmat: "#F0ABFC", focus: "#67E8F9", craft: "#C4F1A4",
};
const BOSS = "#FF8FA3";
const glyph = (name: string, cx: number, cy: number, size: number, color: string) =>
  `<g transform="translate(${cx - size / 2} ${cy - size / 2}) scale(${size / 24})" color="${color}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[name]}</g>`;

// ---------- Layout ----------
const HUB_R = 230, STEP = 104, LANE = 78, BRANCH = 360 / TREE_IDS.length;
const angle = (i: number) => (-90 + i * BRANCH) * Math.PI / 180;
function place(i: number, n: TreeNode): [number, number] {
  const a = angle(i), ux = Math.cos(a), uy = Math.sin(a), d = HUB_R + n.t * STEP;
  // Lanes fan out with distance and stop widening, so neighbouring branches do not tangle near the hub.
  const off = n.l * Math.min(LANE, d * 0.15);
  return [ux * d - uy * off, uy * d + ux * off];
}
interface Placed { key: string; tree: number; node: TreeNode; x: number; y: number }
let placed: Placed[] = [];
let bounds = { x0: 0, y0: 0, x1: 0, y1: 0 };
let treeBounds: { x0: number; y0: number; x1: number; y1: number }[] = [];

function layout() {
  placed = TREES.flatMap((t, i) => t.nodes.map(n => { const [x, y] = place(i, n); return { key: `${i}:${n.id}`, tree: i, node: n, x, y }; }));
  const box = (ps: { x: number; y: number }[], pad: number) => ({
    x0: Math.min(...ps.map(p => p.x)) - pad, y0: Math.min(...ps.map(p => p.y)) - pad,
    x1: Math.max(...ps.map(p => p.x)) + pad, y1: Math.max(...ps.map(p => p.y)) + pad,
  });
  treeBounds = TREES.map((_, i) => box([{ x: 0, y: 0 }, ...placed.filter(p => p.tree === i && p.node.t <= 7)], 130));
  bounds = box(placed.concat([{ key: "", tree: 0, node: placed[0].node, x: 0, y: 0 }]), 230);
}

// ---------- Rendering ----------
const stage = $("stage") as unknown as SVGSVGElement;
const world = $("world") as unknown as SVGGElement;
const isDone = (st: string) => st === "done" || st === "broken";
const NODE_R = { node: 21, gate: 25, boss: 30 } as const;
const STATE_TXT = { done: "Cleared", now: "In progress", lock: "Locked", need: "Needs data", broken: "Broken through" };
let selected = "";
/** The tree lit up on the map. -1 shows the overview, where only the frontier is labelled. */
let focusTree = -1;
function setFocus(i: number) {
  focusTree = i;
  stage.classList.toggle("focus", i >= 0);
  document.querySelectorAll<SVGGElement>(".tg").forEach(g => g.classList.toggle("on", Number(g.dataset.tree) === i));
  setChip(i);
  paintMini();
}

function render() {
  layout();
  const byKey = new Map(placed.map(p => [p.key, p]));

  // Tier rings and branch spokes: the map's coordinate system.
  const maxT = Math.max(...TREES.flatMap(t => t.nodes.map(n => n.t)));
  let rings = "";
  for (let t = 0; t <= maxT + 1; t += 4) rings += `<circle r="${HUB_R + t * STEP}" fill="none" stroke="rgba(195,172,255,${t === 0 ? .22 : .09})" stroke-dasharray="${t === 0 ? "none" : "3 9"}" stroke-width="1.500"/>`;
  TREES.forEach((t, i) => {
    const a = angle(i), far = HUB_R + (Math.max(...t.nodes.map(n => n.t)) + 1) * STEP;
    rings += `<line x1="${Math.cos(a) * HUB_R}" y1="${Math.sin(a) * HUB_R}" x2="${Math.cos(a) * far}" y2="${Math.sin(a) * far}" stroke="${TREE_COLOR[t.id]}" stroke-opacity=".10" stroke-width="26"/>`;
  });
  $("rings").innerHTML = rings;

  // Edges
  let edges = "";
  TREES.forEach((t, i) => {
    const c = TREE_COLOR[t.id], a = angle(i);
    let te = "";
    t.nodes.filter(n => n.t === 0).forEach(n => {
      const p = byKey.get(`${i}:${n.id}`)!;
      te += `<line x1="${Math.cos(a) * 46}" y1="${Math.sin(a) * 46}" x2="${p.x}" y2="${p.y}" stroke="${c}" stroke-opacity=".55" vector-effect="non-scaling-stroke" stroke-width="2"/>`;
    });
    t.edges.forEach(([from, to]) => {
      const A = byKey.get(`${i}:${from}`)!, B = byKey.get(`${i}:${to}`)!;
      const lit = isDone(A.node.state) && isDone(B.node.state);
      const active = isDone(A.node.state) && (B.node.state === "now" || B.node.state === "need");
      const l = (extra: string) => `<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" ${extra}/>`;
      if (lit) te += l(`stroke="${c}" vector-effect="non-scaling-stroke" stroke-width="7" stroke-opacity=".30" filter="url(#glow)"`) + l(`stroke="${c}" vector-effect="non-scaling-stroke" stroke-width="2.500"`);
      else if (active) te += l(`stroke="${c}" vector-effect="non-scaling-stroke" stroke-width="2" stroke-dasharray="7 6" stroke-opacity=".85"`);
      else te += l(`stroke="#3A2F5E" vector-effect="non-scaling-stroke" stroke-width="1.600" stroke-dasharray="2 6"`);
    });
    edges += `<g class="tg" data-tree="${i}">${te}</g>`;
  });
  $("edges").innerHTML = edges;

  // Hub
  const lv = levelFor(totalXp(h));
  let nodes = `<g class="hub ns"><circle class="spin" r="58" fill="none" stroke="#C3ACFF" stroke-opacity=".35" stroke-dasharray="4 8"/><circle r="46" fill="#160C30" stroke="#C3ACFF" stroke-width="2" filter="url(#glow)"/>
    <text y="12" text-anchor="middle" fill="#EFE9FF" font-family="Cinzel, Georgia, serif" font-weight="700" font-size="34">${esc(playerRank(h))}</text>
    <text y="76" text-anchor="middle" fill="#A99CCB" font-family="JetBrains Mono, monospace" font-size="12" letter-spacing="2">LV ${lv.level}</text></g>`;

  // Region labels at the tip of each branch
  TREES.forEach((t, i) => {
    const a = angle(i), maxTier = Math.max(...t.nodes.map(n => n.t)), d = HUB_R + (maxTier + 2.2) * STEP;
    const x = Math.cos(a) * d, y = Math.sin(a) * d, c = TREE_COLOR[t.id];
    nodes += `<g class="tg rl" data-tree="${i}" pointer-events="none"><g transform="translate(${x} ${y})"><g class="ns"><text x="0" y="0" text-anchor="middle" fill="${c}" font-family="Cinzel, Georgia, serif" font-weight="700" font-size="34" letter-spacing="3" style="text-shadow:0 0 16px ${c}">${esc(t.name.toUpperCase())}</text>
      <text x="0" y="26" text-anchor="middle" fill="#A99CCB" font-family="JetBrains Mono, monospace" font-size="14" letter-spacing="2">RANK ${t.rank}${t.progress.pct === null ? "" : ` · ${t.progress.pct}%`}</text></g></g></g>`;
  });

  // Nodes
  TREES.forEach((_, i) => { nodes += `<g class="tg" data-tree="${i}">${placed.filter(p => p.tree === i).map(nodeSvg).join("")}</g>`; });
  $("nodes").innerHTML = nodes;
  paintMini();
  syncPicked();
  document.querySelectorAll<SVGGElement>(".tg").forEach(g => g.classList.toggle("on", Number(g.dataset.tree) === focusTree));
  if (selected && byKey.has(selected)) showCard(byKey.get(selected)!); else $("card").hidden = true;
}

function nodeSvg(p: Placed): string {
  const { node: n, tree } = p, t = TREES[tree];
  const c = n.kind === "boss" ? BOSS : TREE_COLOR[t.id], r = NODE_R[n.kind];
  const lock = n.state === "lock", broken = n.state === "broken", done = n.state === "done" || broken, now = n.state === "now", need = n.state === "need";
  const stroke = lock ? "#3A2F5E" : c, iconCol = lock ? "#5B4F82" : done ? "#fff" : c;
  const fill = done ? `<circle r="${r - 3}" fill="${c}" fill-opacity=".28"/>` : "";
  const name = n.kind === "node" ? t.id : broken && n.kind === "gate" ? "gateBroken" : n.kind;
  let s = `<g class="node" data-key="${p.key}" transform="translate(${p.x} ${p.y})" tabindex="0" role="button" aria-label="${esc(n.label)}${n.sub ? ", " + esc(n.sub) : ""}, ${STATE_TXT[n.state]}"><g class="ns">`;
  if (now) s += `<circle class="pulse" r="${r + 5}" fill="none" stroke="${c}" stroke-width="2"/>`;
  if (n.kind !== "node") s += `<circle class="spin" r="${r + 7}" fill="none" stroke="${lock ? "#3A2F5E" : c}" stroke-opacity=".7" stroke-dasharray="3 6"/>`;
  if (!lock) s += `<circle r="${r + 5}" fill="none" stroke="${c}" stroke-opacity=".3" stroke-dasharray="2 4"/><g stroke="${c}" stroke-width="1.8" stroke-linecap="round">${[0, 90, 180, 270].map(d => `<line y1="${-(r + 3)}" y2="${-(r + 8)}" transform="rotate(${d})"/>`).join("")}</g>`;
  s += `<circle class="disc" r="${r}" fill="#130B26" stroke="${stroke}" stroke-width="2.200" ${need ? 'stroke-dasharray="4 4"' : ""} ${done ? 'filter="url(#glow)"' : ""} ${lock ? 'opacity=".75"' : ""}/>${fill}`;
  s += glyph(name, 0, 0, n.kind === "node" ? 20 : 24, iconCol);
  if (broken && name !== "gateBroken") s += `<polyline class="crack" points="${r * .1},${-r} ${-r * .2},${-r * .3} ${r * .15},${r * .05} ${-r * .15},${r * .5} ${r * .1},${r}" fill="none" stroke="#12081F" stroke-width="2.4" stroke-linejoin="round"/>`;
  if (n.kind !== "node") s += `<g transform="translate(0 ${r + 1})"><rect x="-17" y="-8" width="34" height="16" rx="8" fill="${lock ? "#1A1233" : c}" ${lock ? 'stroke="#3A2F5E"' : ""}/><text y="4" text-anchor="middle" fill="${lock ? "#8E82B5" : "#12081F"}" font-family="JetBrains Mono, monospace" font-weight="600" font-size="10.500">${esc(n.label.charAt(0))}</text></g>`;
  if (lock) s += `<g class="lockb" transform="translate(${r * .72} ${-r * .72})"><circle r="9" fill="#1A1233" stroke="#3A2F5E"/>${glyph("lock", 0, 0, 11, "#8E82B5")}</g>`;
  else if (done) s += `<g transform="translate(${r * .72} ${-r * .72})"><circle r="9" fill="${c}"/>${glyph(broken ? "gateBroken" : "check", 0, 0, 12, "#12081F")}</g>`;
  const ly = r + (n.kind === "node" ? 22 : 34), key = now || need || n.kind === "boss" ? " a" : "";
  s += `<text class="lbl${key}" y="${ly}" text-anchor="middle" fill="${lock ? "#A99CCB" : "#EFE9FF"}" font-family="Mulish, sans-serif" font-weight="700" font-size="14">${esc(n.label)}</text>`;
  if (n.sub) s += `<text class="lbl sub" y="${ly + 17}" text-anchor="middle" fill="${n.kind === "boss" ? BOSS : "#8E82B5"}" font-family="Mulish, sans-serif" font-size="12">${esc(n.sub)}</text>`;
  return s + `</g></g>`;
}

// ---------- Minimap ----------
const miniSvg = $("miniSvg") as unknown as SVGSVGElement;
function paintMini() {
  const w = bounds.x1 - bounds.x0, hh = bounds.y1 - bounds.y0;
  miniSvg.setAttribute("viewBox", `${bounds.x0} ${bounds.y0} ${w} ${hh}`);
  let e = "", d = "";
  TREES.forEach((t, i) => {
    const byId = new Map(placed.filter(p => p.tree === i).map(p => [p.node.id, p]));
    t.edges.forEach(([a, b]) => {
      const A = byId.get(a)!, B = byId.get(b)!, lit = isDone(A.node.state) && isDone(B.node.state);
      e += `<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" stroke="${lit ? TREE_COLOR[t.id] : "#4A3D72"}" stroke-width="10" opacity="${(lit ? .8 : .5) * (focusTree < 0 || focusTree === i ? 1 : .25)}"/>`;
    });
  });
  placed.forEach(p => {
    const c = p.node.kind === "boss" ? BOSS : TREE_COLOR[TREES[p.tree].id], lock = p.node.state === "lock";
    d += `<circle cx="${p.x}" cy="${p.y}" r="${p.node.kind === "node" ? 15 : 22}" fill="${lock ? "#4A3D72" : c}" opacity="${(lock ? .6 : 1) * (focusTree < 0 || focusTree === p.tree ? 1 : .25)}"/>`;
  });
  d += `<circle r="34" fill="#C3ACFF"/>`;
  $("miniEdges").innerHTML = e;
  $("miniNodes").innerHTML = d;
  paintFrustum();
}
function paintFrustum() {
  const W = stage.clientWidth, H = stage.clientHeight, f = $("frustum");
  f.setAttribute("x", String(-view.x / view.k)); f.setAttribute("y", String(-view.y / view.k));
  f.setAttribute("width", String(W / view.k)); f.setAttribute("height", String(H / view.k));
}
function miniToWorld(e: PointerEvent): [number, number] {
  const pt = miniSvg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
  const m = miniSvg.getScreenCTM()!.inverse(), q = pt.matrixTransform(m);
  return [q.x, q.y];
}
let miniDrag = false;
$("mini").addEventListener("pointerdown", e => { miniDrag = true; $("mini").setPointerCapture(e.pointerId); centerOn(...miniToWorld(e)); });
$("mini").addEventListener("pointermove", e => { if (miniDrag) centerOn(...miniToWorld(e)); });
$("mini").addEventListener("pointerup", () => { miniDrag = false; });
$("mini").addEventListener("pointercancel", () => { miniDrag = false; });

// ---------- View ----------
const view = { x: 0, y: 0, k: 1 };
const K_MIN = .1, K_MAX = 4;
const clampK = (k: number) => Math.min(K_MAX, Math.max(K_MIN, k));
function clampPan() {
  const W = stage.clientWidth, H = stage.clientHeight;
  const cx = (W / 2 - view.x) / view.k, cy = (H / 2 - view.y) / view.k;
  const nx = Math.min(bounds.x1, Math.max(bounds.x0, cx)), ny = Math.min(bounds.y1, Math.max(bounds.y0, cy));
  view.x = W / 2 - nx * view.k; view.y = H / 2 - ny * view.k;
}
function apply() {
  clampPan();
  world.setAttribute("transform", `translate(${view.x} ${view.y}) scale(${view.k})`);
  const pt = `translate(${view.x} ${view.y}) scale(${view.k})`;
  $("dots").setAttribute("patternTransform", pt); $("dots5").setAttribute("patternTransform", pt);
  // Nodes hold their on-screen size (shrinking slightly) once zoomed in, so the gaps between them keep growing.
  world.style.setProperty("--f", String(view.k <= 1 ? 1 : view.k ** -1.1));
  const dim = view.k < .3 ? "0" : "1";
  $("grid").setAttribute("opacity", dim); $("grid5").setAttribute("opacity", dim);
  stage.classList.toggle("far", view.k < .45); stage.classList.toggle("near", view.k >= 1);
  $("hZ").textContent = `${Math.round(view.k * 100)}%`;
  paintFrustum();
}
function zoomAt(sx: number, sy: number, nk: number) {
  nk = clampK(nk);
  const wx = (sx - view.x) / view.k, wy = (sy - view.y) / view.k;
  view.k = nk; view.x = sx - wx * nk; view.y = sy - wy * nk;
  apply();
}
const centerOn = (wx: number, wy: number) => { view.x = stage.clientWidth / 2 - wx * view.k; view.y = stage.clientHeight / 2 - wy * view.k; apply(); };

const cubic = (x1: number, y1: number, x2: number, y2: number) => {
  const bx = (t: number) => 3 * x1 * t * (1 - t) ** 2 + 3 * x2 * t * t * (1 - t) + t ** 3;
  const by = (t: number) => 3 * y1 * t * (1 - t) ** 2 + 3 * y2 * t * t * (1 - t) + t ** 3;
  return (x: number) => { let lo = 0, hi = 1, t = x; for (let i = 0; i < 24; i++) { t = (lo + hi) / 2; if (bx(t) < x) lo = t; else hi = t; } return by(t); };
};
const EASE = cubic(0.77, 0, 0.175, 1);
let anim = 0;
/** Fly to a world rectangle. Reduced motion jumps instead of gliding. */
function flyTo(r: { x0: number; y0: number; x1: number; y1: number }, maxK = 1.2) {
  const W = stage.clientWidth, H = stage.clientHeight;
  const k = clampK(Math.min(W / (r.x1 - r.x0), H / (r.y1 - r.y0), maxK));
  const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
  const to = { k, x: W / 2 - cx * k, y: H / 2 - cy * k }, from = { ...view };
  cancelAnimationFrame(anim);
  if (reduceMotion) { Object.assign(view, to); apply(); return; }
  const t0 = performance.now(), dur = 550;
  const f = (now: number) => {
    const p = Math.min(1, (now - t0) / dur), e = EASE(p);
    // Interpolate the view centre in world space so a zoom change does not swing the path.
    const kk = from.k * (to.k / from.k) ** e;
    const fx = (W / 2 - from.x) / from.k, fy = (H / 2 - from.y) / from.k;
    const wx = fx + (cx - fx) * e, wy = fy + (cy - fy) * e;
    view.k = kk; view.x = W / 2 - wx * kk; view.y = H / 2 - wy * kk;
    apply();
    if (p < 1) anim = requestAnimationFrame(f);
  };
  anim = requestAnimationFrame(f);
}

// ---------- Input ----------
const ptrs = new Map<number, { x: number; y: number }>();
let pan: { x: number; y: number; vx: number; vy: number } | null = null, pinch: { d: number; k: number } | null = null, moved = false;
stage.addEventListener("pointerdown", e => {
  cancelAnimationFrame(anim);
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 1) { pan = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y }; moved = false; }
  else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), k: view.k }; pan = null; moved = true; }
});
stage.addEventListener("pointermove", e => {
  const p = ptrs.get(e.pointerId); if (!p) return;
  p.x = e.clientX; p.y = e.clientY;
  const r = stage.getBoundingClientRect(), wx = (e.clientX - r.left - view.x) / view.k, wy = (e.clientY - r.top - view.y) / view.k;
  $("hX").textContent = String(Math.round(wx)); $("hY").textContent = String(Math.round(wy));
  if (pinch && ptrs.size >= 2) {
    const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    zoomAt((a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top, pinch.k * d / pinch.d);
    return;
  }
  if (!pan) return;
  const dx = e.clientX - pan.x, dy = e.clientY - pan.y;
  if (!moved && Math.abs(dx) + Math.abs(dy) > 5) { moved = true; stage.setPointerCapture(e.pointerId); stage.classList.add("panning"); }
  if (!moved) return;
  view.x = pan.vx + dx; view.y = pan.vy + dy; apply();
});
function up(e: PointerEvent) {
  ptrs.delete(e.pointerId);
  if (ptrs.size < 2) pinch = null;
  if (ptrs.size === 0) { pan = null; stage.classList.remove("panning"); }
  if (stage.hasPointerCapture(e.pointerId)) stage.releasePointerCapture(e.pointerId);
}
stage.addEventListener("pointerup", up);
stage.addEventListener("pointercancel", up);
stage.addEventListener("wheel", e => {
  e.preventDefault();
  const r = stage.getBoundingClientRect();
  zoomAt(e.clientX - r.left, e.clientY - r.top, view.k * Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0015)));
}, { passive: false });
stage.addEventListener("click", e => {
  if (moved) { moved = false; return; }
  const g = (e.target as Element).closest<SVGGElement>(".node");
  if (g) pick(g.dataset.key!); else if (selected) { selected = ""; syncPicked(); $("card").hidden = true; }
});
stage.addEventListener("keydown", e => {
  if (e.key !== "Enter" && e.key !== " ") return;
  const g = (e.target as Element).closest<SVGGElement>(".node");
  if (g) { e.preventDefault(); pick(g.dataset.key!); }
});
addEventListener("keydown", e => { if (e.key === "Escape") { selected = ""; syncPicked(); $("card").hidden = true; setFocus(-1); } });
addEventListener("resize", apply);

$("zIn").addEventListener("click", () => zoomAt(stage.clientWidth / 2, stage.clientHeight / 2, view.k * 1.3));
$("zOut").addEventListener("click", () => zoomAt(stage.clientWidth / 2, stage.clientHeight / 2, view.k / 1.3));
$("bFit").addEventListener("click", () => { setFocus(-1); flyTo({ x0: bounds.x0, y0: bounds.y0, x1: bounds.x1, y1: bounds.y1 }); });
$("bHub").addEventListener("click", () => { setFocus(-1); flyTo({ x0: -420, y0: -420, x1: 420, y1: 420 }); });
$("bMini").addEventListener("click", () => {
  const b = $("bMini"), on = b.getAttribute("aria-pressed") !== "true";
  b.setAttribute("aria-pressed", String(on)); $("mini").hidden = !on;
});

// ---------- Tree chips and card ----------
function chips() {
  $("chips").innerHTML = TREES.map((t, i) => `<button type="button" class="chip-tree" data-i="${i}" aria-pressed="false" style="--c:${TREE_COLOR[t.id]}"><svg viewBox="0 0 24 24" fill="none" color="${TREE_COLOR[t.id]}" stroke="${TREE_COLOR[t.id]}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[t.id]}</svg>${esc(t.short)}<b>${t.rank}</b></button>`).join("");
}
function setChip(i: number) {
  $("chips").querySelectorAll<HTMLElement>(".chip-tree").forEach((b, k) => b.setAttribute("aria-pressed", String(k === i)));
}
$("chips").addEventListener("click", e => {
  const b = (e.target as Element).closest<HTMLElement>(".chip-tree"); if (!b) return;
  const i = Number(b.dataset.i);
  if (i === focusTree) { setFocus(-1); flyTo({ x0: -520, y0: -520, x1: 520, y1: 520 }); return; }
  setFocus(i); flyTo(treeBounds[i]);
});

function syncPicked() {
  $("nodes").querySelectorAll<SVGGElement>(".node").forEach(g => g.classList.toggle("picked", g.dataset.key === selected));
}
function pick(key: string) {
  selected = key; syncPicked();
  const p = placed.find(x => x.key === key);
  if (p) { showCard(p); if (focusTree !== p.tree) setFocus(p.tree); }
}
function showCard(p: Placed) {
  const t = TREES[p.tree], n = p.node, byId = new Map(t.nodes.map(x => [x.id, x]));
  const c = n.kind === "boss" ? BOSS : TREE_COLOR[t.id];
  const req = t.edges.filter(e => e[1] === n.id).map(e => byId.get(e[0])!.label);
  const unl = t.edges.filter(e => e[0] === n.id).map(e => byId.get(e[1])!.label);
  const kind = n.kind === "boss" ? "Boss" : n.kind === "gate" ? "Rank gate" : STATE_TXT[n.state];
  const card = $("card");
  card.style.setProperty("--c", c);
  card.innerHTML = `
    <div class="head"><span class="ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[n.kind === "node" ? t.id : n.kind]}</svg></span>
      <span class="tag">${esc(t.short)}</span><span class="tag muted">${kind}</span>
      <button class="x" type="button" aria-label="Close">&times;</button></div>
    <h2>${esc(n.label)}</h2>
    <p>${n.sub ? esc(n.sub) + " · " : ""}${STATE_TXT[n.state]}</p>
    ${req.length ? `<p>Requires <b>${req.map(esc).join("</b>, <b>")}</b></p>` : ""}
    ${unl.length ? `<p>Unlocks <b>${unl.map(esc).join("</b>, <b>")}</b></p>` : ""}`;
  card.hidden = false;
  card.querySelector(".x")!.addEventListener("click", () => { selected = ""; syncPicked(); card.hidden = true; });
}

/** Logs made on the quest board in another tab show up here straight away. */
addEventListener("storage", () => { h = store.load(); TREES = buildTrees(h, asOf); render(); });

chips();
render();
apply();
flyTo({ x0: -520, y0: -520, x1: 520, y1: 520 });
