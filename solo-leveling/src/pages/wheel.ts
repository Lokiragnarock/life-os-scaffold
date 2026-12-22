import { buildTrees, TREE_IDS } from "../system";
import type { History, Tree, TreeNode } from "../system";
import { $, asOfDate, esc, reduceMotion, store, sysline } from "./common";

const asOf = asOfDate();
let h: History = store.load();
let TREES: Tree[] = buildTrees(h, asOf);

// ---------- Geometry ----------
const NS = "http://www.w3.org/2000/svg";
const R_HUB = 30, R_RIM = 128, R_END = 158, R_KNOB = 182, KNOB = 20, R_LABEL = 218;
const START = 290, SX = 210, SY = 120, SXV = 190, SYV = 150;
const MAIN_VB = [-290, -250, 580, 500];
const stage = $("stage") as unknown as SVGSVGElement, box = $("box");

type Attrs = Record<string, string | number>;
function el(tag: string, attrs: Attrs, parent?: Element): SVGElement {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) n.setAttribute(k, String(attrs[k]));
  if (parent) parent.appendChild(n);
  return n;
}
const set = (n: Element, o: Attrs) => { for (const k in o) n.setAttribute(k, String(o[k])); };

// Rim
const rim = $("rim") as unknown as SVGGElement;
el("circle", { r: R_RIM, fill: "none", stroke: "rgba(123,85,232,.28)", "stroke-width": 18 }, rim);
el("circle", { r: R_RIM, fill: "none", stroke: "#C3ACFF", "stroke-width": 1.5, filter: "url(#glow)" }, rim);
el("circle", { r: R_RIM - 11, fill: "none", stroke: "rgba(195,172,255,.35)", "stroke-width": 1 }, rim);
el("circle", { r: R_RIM + 11, fill: "none", stroke: "rgba(195,172,255,.35)", "stroke-width": 1 }, rim);
const ticks = Array.from({ length: 24 }, () => el("line", { stroke: "rgba(230,219,255,.55)", "stroke-width": 1.2 }, rim));

// Spokes
const spokeLayer = $("spokes") as unknown as SVGGElement;
const spokes = TREE_IDS.map((_, i) => {
  const g = el("g", { class: "spoke", tabindex: 0, role: "button", "data-i": i }, spokeLayer);
  const track = el("line", { stroke: "#2A1B52", "stroke-width": 12, "stroke-linecap": "round" }, g);
  const fill = el("line", {}, g);
  const knob = el("circle", { class: "knob", r: KNOB, fill: "#2A1A55", stroke: "#C3ACFF", "stroke-width": 1.5 }, g);
  const letter = el("text", { "text-anchor": "middle", fill: "#EFE9FF", "font-family": "Cinzel, Georgia, serif", "font-weight": 700, "font-size": 18 }, g);
  const label = el("text", { fill: "#EFE9FF", "font-family": "Mulish, sans-serif", "font-weight": 700, "font-size": 14 }, g);
  const pct = el("text", { fill: "#A99CCB", "font-family": "Mulish, sans-serif", "font-size": 11 }, g);
  return { g, track, fill, knob, letter, label, pct };
});
el("circle", { r: R_HUB, fill: "#1E1240", stroke: "#C3ACFF", "stroke-width": 1.5 }, spokeLayer);
el("circle", { r: 7, fill: "#C3ACFF", filter: "url(#glow)" }, spokeLayer);

function paintSpokes() {
  spokes.forEach((sp, i) => {
    const t = TREES[i], p = t.progress.pct;
    sp.g.setAttribute("aria-label", `${t.name}, rank ${t.rank}. Open tree.`);
    set(sp.fill, p === null
      ? { stroke: "#A99CCB", "stroke-width": 2, "stroke-dasharray": "3 5", opacity: .7, filter: "none", "stroke-linecap": "butt" }
      : { stroke: "#D9CCFF", "stroke-width": 7, "stroke-dasharray": "none", "stroke-linecap": "round", filter: "url(#glow)", opacity: p ? 1 : 0 });
    sp.letter.textContent = t.rank;
    sp.label.textContent = t.short;
    sp.pct.textContent = p === null ? "needs data" : `${p}%`;
  });
}

let theta = 0; // wheel rotation in degrees
const baseAngle = (i: number) => -90 + i * (360 / TREE_IDS.length);
function layoutWheel() {
  ticks.forEach((tk, k) => {
    const a = (k * 15 + theta) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    set(tk, { x1: c * (R_RIM - 8), y1: s * (R_RIM - 8), x2: c * (R_RIM + 8), y2: s * (R_RIM + 8) });
  });
  spokes.forEach((sp, i) => {
    const p = TREES[i].progress.pct;
    const a = (baseAngle(i) + theta) * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a);
    set(sp.track, { x1: ux * R_HUB, y1: uy * R_HUB, x2: ux * R_END, y2: uy * R_END });
    const r = p === null ? R_END : R_HUB + (R_END - R_HUB) * p / 100;
    set(sp.fill, { x1: ux * R_HUB, y1: uy * R_HUB, x2: ux * r, y2: uy * r });
    set(sp.knob, { cx: ux * R_KNOB, cy: uy * R_KNOB });
    set(sp.letter, { x: ux * R_KNOB, y: uy * R_KNOB + 6.5 });
    const vert = Math.abs(ux) < .25;
    const anchor = vert ? "middle" : (ux > 0 ? "start" : "end");
    const lx = ux * R_LABEL, ly = uy * R_LABEL + (vert ? (uy > 0 ? 10 : -16) : 4);
    set(sp.label, { x: lx, y: ly, "text-anchor": anchor });
    set(sp.pct, { x: lx, y: ly + 16, "text-anchor": anchor });
  });
}

// ---------- Tree ----------
let zoom = 1;
let focusIdx = -1, orient: "h" | "v" = "h", vb = MAIN_VB.slice();
let bounds = { x0: 0, x1: 0, y0: 0, y1: 0 };
const treeG = $("tree") as unknown as SVGGElement;
const pos = (n: TreeNode): [number, number] => orient === "h" ? [START + n.t * SX, n.l * SY] : [n.l * SXV, START + n.t * SYV];
const knobPos = (): [number, number] => orient === "h" ? [R_KNOB, 0] : [0, R_KNOB];
const isDone = (st: string) => st === "done" || st === "broken";
const STYLE = {
  done: { fill: "#C3ACFF", stroke: "#E6DBFF" },
  now: { fill: "#2A1A55", stroke: "#C3ACFF" },
  lock: { fill: "#1A1233", stroke: "#4A3D72" },
  need: { fill: "#1A1233", stroke: "#A99CCB", dash: "3 3" },
  broken: { fill: "#C3ACFF", stroke: "#E6DBFF" },
} as const;

function buildTree(i: number) {
  treeG.replaceChildren();
  const t = TREES[i], byId = new Map(t.nodes.map(n => [n.id, n]));
  const eg = el("g", {}, treeG), ng = el("g", {}, treeG);
  // Roots link to the spoke handle
  const [kx, ky] = knobPos();
  t.nodes.filter(n => n.t === 0).forEach(n => {
    const [x, y] = pos(n);
    const d = Math.hypot(x - kx, y - ky), ox = kx + (x - kx) / d * KNOB, oy = ky + (y - ky) / d * KNOB;
    el("line", { x1: ox, y1: oy, x2: x, y2: y, stroke: "#C3ACFF", "stroke-width": 2, opacity: .9 }, eg);
  });
  t.edges.forEach(([a, b]) => {
    const A = byId.get(a)!, B = byId.get(b)!, [x1, y1] = pos(A), [x2, y2] = pos(B);
    const lit = isDone(A.state) && isDone(B.state);
    const active = isDone(A.state) && (B.state === "now" || B.state === "need");
    el("line", { x1, y1, x2, y2,
      stroke: lit ? "#C3ACFF" : active ? "#8E6CFF" : "#3A2F5E",
      "stroke-width": lit ? 2 : 1.6, "stroke-dasharray": active ? "5 4" : lit ? "none" : "2 4" }, eg);
  });
  t.nodes.forEach(n => {
    const [x, y] = pos(n), st = STYLE[n.state];
    const g = el("g", { class: "node", tabindex: 0, role: "button", "data-node": n.id, "aria-label": `${n.sub ? `${n.label}, ${n.sub}` : n.label}${n.state === "broken" ? ", Broken through" : ""}` }, ng);
    if (n.state === "now") el("circle", { class: "ring", cx: x, cy: y, r: 23, fill: "none", stroke: "#C3ACFF", "stroke-width": 1.4, opacity: .45 }, g);
    const stroke = n.kind === "boss" ? "#FF8FA3" : st.stroke;
    const fill = n.kind === "boss" && !isDone(n.state) ? "#3A1426" : st.fill;
    const r = n.kind === "boss" ? 24 : n.kind === "gate" ? 20 : 0;
    const shape = n.kind === "node"
      ? el("circle", { cx: x, cy: y, r: 15, fill, stroke, "stroke-width": 2 }, g)
      : el("path", { d: `M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z`, fill, stroke, "stroke-width": 1.8 }, g);
    shape.setAttribute("class", "shape");
    if ("dash" in st) shape.setAttribute("stroke-dasharray", st.dash);
    if (isDone(n.state)) shape.setAttribute("filter", "url(#glow)");
    if (n.state === "broken") {
      const k = n.kind === "node" ? 15 : n.kind === "boss" ? 24 : 20;
      el("polyline", { class: "crack", points: `${x + k * .1},${y - k} ${x - k * .25},${y - k * .3} ${x + k * .15},${y + k * .05} ${x - k * .15},${y + k * .5} ${x + k * .1},${y + k}`, fill: "none", stroke: "#12081F", "stroke-width": 2.4, "stroke-linejoin": "round" }, g);
    }
    el("text", { x, y: y + 42, "text-anchor": "middle", fill: n.state === "lock" ? "#A99CCB" : "#EFE9FF", "font-family": "Mulish, sans-serif", "font-weight": 700, "font-size": 14 }, g).textContent = n.label;
    el("text", { x, y: y + 59, "text-anchor": "middle", fill: n.kind === "boss" ? "#FF8FA3" : "#8E82B5", "font-family": "Mulish, sans-serif", "font-size": 12 }, g).textContent = n.sub;
  });
  // Pan bounds
  const xs = t.nodes.map(n => pos(n)[0]), ys = t.nodes.map(n => pos(n)[1]);
  bounds = { x0: Math.min(0, ...xs) - 120, x1: Math.max(...xs) + 140, y0: Math.min(0, ...ys) - 90, y1: Math.max(...ys) + 110 };
}

// ---------- View box ----------
const applyVB = (v: number[]) => stage.setAttribute("viewBox", v.map(n => n.toFixed(2)).join(" "));
const clampAxis = (v: number, lo: number, hi: number, size: number) =>
  hi - lo <= size ? (lo + hi) / 2 - size / 2 : Math.min(Math.max(v, lo), hi - size);
const clampVB = (v: number[]) => [clampAxis(v[0], bounds.x0, bounds.x1, v[2]), clampAxis(v[1], bounds.y0, bounds.y1, v[3]), v[2], v[3]];
/** Past an edge the view follows the finger with growing resistance instead of stopping dead. */
function frictionVB(v: number[]): number[] {
  const c = clampVB(v);
  const damp = (raw: number, lim: number) => { const d = raw - lim; return lim + Math.sign(d) * Math.sqrt(Math.abs(d)) * 6; };
  return [damp(v[0], c[0]), damp(v[1], c[1]), v[2], v[3]];
}
function focusVB() {
  const cw = box.clientWidth, ch = box.clientHeight, s = cw < 520 ? .82 : 1;
  const W = cw / s / zoom, H = ch / s / zoom;
  return clampVB(orient === "h" ? [20, -H / 2 + 10, W, H] : [-W / 2, 20, W, H]);
}

// ---------- Animation ----------
/** CSS cubic-bezier(x1, y1, x2, y2) as a function of progress. */
function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const bx = (t: number) => 3 * x1 * t * (1 - t) ** 2 + 3 * x2 * t * t * (1 - t) + t ** 3;
  const by = (t: number) => 3 * y1 * t * (1 - t) ** 2 + 3 * y2 * t * t * (1 - t) + t ** 3;
  return (x: number) => {
    let lo = 0, hi = 1, t = x;
    for (let k = 0; k < 24; k++) { t = (lo + hi) / 2; if (bx(t) < x) lo = t; else hi = t; }
    return by(t);
  };
}
const EASE_IN_OUT = cubicBezier(0.77, 0, 0.175, 1);
const EASE_OUT = cubicBezier(0.23, 1, 0.32, 1);
const ZOOM_IN_MS = 450, ZOOM_OUT_MS = 300, SNAP_MS = 200;

let anim = 0;
/** Reduced motion keeps opacity fades (CSS) but drops movement: the view jumps. */
function tween(dur: number, ease: (x: number) => number, step: (p: number) => void, done?: () => void) {
  cancelAnimationFrame(anim);
  if (reduceMotion || dur === 0) { step(1); done?.(); return; }
  const t0 = performance.now();
  const f = (now: number) => {
    const p = Math.min(1, (now - t0) / dur);
    step(ease(p));
    if (p < 1) anim = requestAnimationFrame(f); else done?.();
  };
  anim = requestAnimationFrame(f);
}
const shortest = (from: number, to: number) => from + ((((to - from) % 360) + 540) % 360 - 180);

function focus(i: number) {
  orient = box.clientWidth < 700 ? "v" : "h";
  focusIdx = i; zoom = 1;
  $("zoom").hidden = false;
  treeG.classList.remove("show");
  buildTree(i);
  spokes.forEach((sp, k) => { sp.g.classList.toggle("dim", k !== i); sp.g.classList.toggle("sel", k === i); });
  const th0 = theta, th1 = shortest(theta, (orient === "h" ? 0 : 90) - baseAngle(i));
  const v0 = vb.slice(), v1 = focusVB();
  stage.classList.add("focused");
  $("back").hidden = false;
  $("overview").hidden = true; $("detail").hidden = false;
  showTree(i);
  showNode(TREES[i].nodes.find(n => n.state === "now" || n.state === "need") ?? TREES[i].nodes[0]);
  tween(ZOOM_IN_MS, EASE_IN_OUT, p => { theta = th0 + (th1 - th0) * p; vb = v0.map((a, k) => a + (v1[k] - a) * p); layoutWheel(); applyVB(vb); },
    () => treeG.classList.add("show"));
}
function unfocus() {
  focusIdx = -1; zoom = 1;
  $("zoom").hidden = true;
  treeG.classList.remove("show");
  spokes.forEach(sp => sp.g.classList.remove("dim", "sel"));
  const th0 = theta, th1 = shortest(theta, 0), v0 = vb.slice();
  stage.classList.remove("focused"); stage.style.touchAction = "";
  $("back").hidden = true;
  $("overview").hidden = false; $("detail").hidden = true;
  tween(ZOOM_OUT_MS, EASE_OUT, p => { theta = th0 + (th1 - th0) * p; vb = v0.map((a, k) => a + (MAIN_VB[k] - a) * p); layoutWheel(); applyVB(vb); },
    () => treeG.replaceChildren());
}

// ---------- Panels ----------
function bar(t: Tree) {
  const p = t.progress;
  return `<div class="bar${p.pct === null ? " nodata" : ""}" role="progressbar" aria-label="${esc(t.name)} progress to next gate" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.pct ?? 0}"><i style="width:${p.pct ?? 0}%"></i>${p.mark ? `<span class="mark" style="left:${p.mark.pct}%" title="${esc(p.mark.label)}"></span>` : ""}</div>`;
}
const nextText = (t: Tree) => t.progress.next ? `${t.progress.next.rank} · ${t.progress.next.label}` : "—";
function renderOverview() {
  $("overview").innerHTML = TREES.map((t, i) => `
    <button type="button" class="panel row" data-open="${i}">
      <span class="rank">${t.rank}</span>
      <span class="row-top"><strong>${esc(t.name)}</strong><span class="num">${t.progress.pct === null ? "needs data" : `${t.progress.pct}% · ${esc(nextText(t))}`}</span></span>
      ${bar(t)}
    </button>`).join("");
}
function showTree(i: number) {
  const t = TREES[i], p = t.progress;
  const kv = [
    { label: "Start", value: p.from ?? "—" },
    { label: "Now", value: p.now ?? "—" },
    { label: "Next gate", value: nextText(t) },
    ...(p.mark ? [{ label: "Marker", value: p.mark.label }] : []),
    ...t.facts,
  ];
  $("treeCard").innerHTML = `
    <div class="d-head"><div><span class="chip muted">${esc(t.sub)}</span></div><span class="chip">Rank ${t.rank}</span></div>
    <h2>${esc(t.name)}</h2>
    ${bar(t)}
    <div class="kv">${kv.map(x => `<div><span>${esc(x.label)}</span><b class="num">${esc(x.value)}</b></div>`).join("")}</div>`;
}
const STATE_TXT = { done: "Cleared", now: "In progress", lock: "Locked", need: "Needs data", broken: "Broken through" };
function showNode(n: TreeNode) {
  const t = TREES[focusIdx], byId = new Map(t.nodes.map(x => [x.id, x]));
  const req = t.edges.filter(e => e[1] === n.id).map(e => byId.get(e[0])!.label);
  const unl = t.edges.filter(e => e[0] === n.id).map(e => byId.get(e[1])!.label);
  const kind = n.kind === "boss" ? `<span class="chip boss">Boss</span>` : n.kind === "gate" ? `<span class="chip">Rank gate</span>` : `<span class="chip muted">${STATE_TXT[n.state]}</span>`;
  const brokenChip = n.state === "broken" ? `<span class="chip broken">Broken through</span>` : "";
  $("nodeCard").innerHTML = `
    <div class="d-head">${kind}${brokenChip}</div>
    <h2>${esc(n.label)}</h2>
    <p>${n.sub ? esc(n.sub) + " · " : ""}${STATE_TXT[n.state]}</p>
    ${req.length ? `<p class="links">Requires <b>${req.map(esc).join("</b>, <b>")}</b></p>` : ""}
    ${unl.length ? `<p class="links">Unlocks <b>${unl.map(esc).join("</b>, <b>")}</b></p>` : ""}`;
  treeG.querySelectorAll<SVGGElement>(".node").forEach(g => g.classList.toggle("picked", g.dataset.node === n.id));
}
const nodeById = (id: string) => TREES[focusIdx].nodes.find(n => n.id === id)!;

// ---------- Input ----------
/** One pointer drives the pan; it keeps the capture even when it leaves the stage. */
let drag: { id: number; x: number; y: number; v: number[]; k: number } | null = null, moved = false;
stage.addEventListener("pointerdown", e => {
  if (focusIdx < 0 || drag) return;
  cancelAnimationFrame(anim);
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, v: vb.slice(), k: vb[2] / box.clientWidth };
  moved = false; stage.style.touchAction = "none";
});
stage.addEventListener("pointermove", e => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!moved && Math.abs(dx) + Math.abs(dy) > 5) { moved = true; stage.setPointerCapture(e.pointerId); }
  if (!moved) return;
  vb = frictionVB([drag.v[0] - dx * drag.k, drag.v[1] - dy * drag.k, vb[2], vb[3]]);
  applyVB(vb);
});
function endDrag(e: PointerEvent) {
  if (!drag || e.pointerId !== drag.id) return;
  drag = null;
  if (stage.hasPointerCapture(e.pointerId)) stage.releasePointerCapture(e.pointerId);
  const v0 = vb.slice(), v1 = clampVB(vb);
  if (v0.some((a, k) => Math.abs(a - v1[k]) > .5)) tween(SNAP_MS, EASE_OUT, p => { vb = v0.map((a, k) => a + (v1[k] - a) * p); applyVB(vb); });
}
stage.addEventListener("pointerup", endDrag);
stage.addEventListener("pointercancel", endDrag);
/** Zoom about the view centre, clamped to a readable range. */
function setZoom(z: number) {
  const nz = Math.min(2.2, Math.max(.35, z));
  if (focusIdx < 0 || nz === zoom) return;
  const cx = vb[0] + vb[2] / 2, cy = vb[1] + vb[3] / 2, k = zoom / nz;
  zoom = nz;
  const w = vb[2] * k, hh = vb[3] * k;
  vb = clampVB([cx - w / 2, cy - hh / 2, w, hh]);
  applyVB(vb);
}
$("zin").addEventListener("click", () => setZoom(zoom * 1.3));
$("zout").addEventListener("click", () => setZoom(zoom / 1.3));
stage.addEventListener("wheel", e => {
  if (focusIdx < 0) return;
  e.preventDefault();
  if (e.ctrlKey || e.metaKey) { setZoom(zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1)); return; }
  const d = e.deltaY + e.deltaX;
  vb = clampVB(orient === "h" ? [vb[0] + d, vb[1], vb[2], vb[3]] : [vb[0], vb[1] + d, vb[2], vb[3]]);
  applyVB(vb);
}, { passive: false });
stage.addEventListener("click", e => {
  if (moved) { moved = false; return; }
  const target = e.target as Element;
  const node = target.closest<SVGGElement>(".node");
  if (node && focusIdx >= 0) { showNode(nodeById(node.dataset.node!)); return; }
  const sp = target.closest<SVGGElement>(".spoke");
  if (sp && Number(sp.dataset.i) !== focusIdx) focus(Number(sp.dataset.i));
});
stage.addEventListener("keydown", e => {
  if (e.key !== "Enter" && e.key !== " ") return;
  const target = e.target as Element;
  const node = target.closest<SVGGElement>(".node"), sp = target.closest<SVGGElement>(".spoke");
  if (node && focusIdx >= 0) { e.preventDefault(); showNode(nodeById(node.dataset.node!)); }
  else if (sp) { e.preventDefault(); focus(Number(sp.dataset.i)); }
});
$("overview").addEventListener("click", e => {
  const b = (e.target as Element).closest<HTMLElement>("[data-open]");
  if (b) { box.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" }); focus(Number(b.dataset.open)); }
});
$("back").addEventListener("click", unfocus);
addEventListener("keydown", e => { if (e.key === "Escape" && focusIdx >= 0) unfocus(); });
let rz = 0;
addEventListener("resize", () => {
  clearTimeout(rz);
  rz = window.setTimeout(() => {
    if (focusIdx < 0) return;
    const o = box.clientWidth < 700 ? "v" : "h";
    if (o !== orient) { orient = o; buildTree(focusIdx); treeG.classList.add("show"); theta = (o === "h" ? 0 : 90) - baseAngle(focusIdx); layoutWheel(); }
    vb = focusVB(); applyVB(vb);
  }, 120);
});

// ---------- Render ----------
function render() {
  $("sysline").innerHTML = sysline(h, asOf);
  paintSpokes();
  layoutWheel();
  renderOverview();
  if (focusIdx >= 0) { buildTree(focusIdx); treeG.classList.add("show"); showTree(focusIdx); }
}

/** Logs made on the quest board in another tab show up here straight away. */
addEventListener("storage", () => { h = store.load(); TREES = buildTrees(h, asOf); render(); });

applyVB(vb);
render();
const hashIdx = TREE_IDS.findIndex(id => location.hash === `#${id}`);
if (hashIdx >= 0) requestAnimationFrame(() => focus(hashIdx));
