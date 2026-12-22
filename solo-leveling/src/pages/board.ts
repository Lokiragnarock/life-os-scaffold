import { allotGym, cancelGym, canAllot, canCancel, dayOfMonth, dayProgress, dowName, fmtKm, GYM_PER_WEEK, gymFor, planWeek, PLAN_WEEKS, setDistance, setFocus, setGym, setRest, setSleep, setTest, taskProgress, weekFor, weekGym } from "../system";
import type { DayQuest, History, Task } from "../system";
import { $, asOfDate, esc, store, sysline } from "./common";

const asOf = asOfDate();
let h: History = store.load();
const week = weekFor(asOf);
let WEEK: DayQuest[] = planWeek(week, h);
let sel = Math.max(0, WEEK.findIndex(d => d.date >= asOf));

const fmt = (n: number) => fmtKm(n);

function label(day: DayQuest, t: Task): string {
  const p = taskProgress(h, day.date, t);
  switch (t.kind) {
    case "run": case "walk": return `[${fmt(p.now)} / ${fmt(t.target)}km]`;
    case "sleep": return `[${p.logged ? fmt(p.now) : 0} / ${fmt(t.target)}h]`;
    case "focus": return `[${p.now} / ${t.target}min]`;
    case "test": return `[${p.logged ? p.now : "—"} / ${t.target}]`;
    default: return `[${p.now} / ${p.of}]`;
  }
}

function render() {
  WEEK = planWeek(week, h);
  const day = WEEK[sel];
  $("sysline").innerHTML = sysline(h, asOf, [`Week <b class="num">${week}</b> of ${PLAN_WEEKS}`]);
  $("days").innerHTML = WEEK.map((d, i) => `
    <button type="button" class="day${d.rest ? " rest" : ""}${d.boss ? " boss" : ""}${dayProgress(h, d).complete ? " done" : ""}" data-i="${i}" aria-pressed="${i === sel}">
      ${dowName(d.date)}<b class="num">${dayOfMonth(d.date)}</b><i aria-hidden="true"></i></button>`).join("");
  const used = weekGym(h, week).length;
  const gymNote = week === PLAN_WEEKS ? "" : `<span class="sub">Gym ${used}/${GYM_PER_WEEK}</span>`;
  const gymBtn = week === PLAN_WEEKS ? ""
    : canCancel(h, day.date) ? `<button class="btn" type="button" data-cancel>Cancel session</button>`
    : gymFor(h, day.date) ? ""
    : day.date <= asOf && canAllot(h, day.date) ? `<button class="btn primary" type="button" data-work>Work out</button>`
    : used >= GYM_PER_WEEK ? `<span class="sub">${GYM_PER_WEEK}/${GYM_PER_WEEK} sessions this week</span>` : "";
  $("gym").innerHTML = gymBtn ? `${gymNote}${gymBtn}` : gymNote;
  const dp = dayProgress(h, day);
  $("questCard").innerHTML = `<span><span class="name">${esc(day.title)}</span><span class="sub">${day.tasks.length} Tasks</span></span><span class="count num">[${dp.done} / ${dp.of}]</span>`;
  const row = (t: Task) => `<button type="button" class="panel${taskProgress(h, day.date, t).done ? " is-done" : ""}" data-task="${t.id}">
      <span><span class="name">${esc(t.name)}</span><span class="sub">${esc(t.sub)}</span></span>
      <span class="count num">${label(day, t)}</span></button>`;
  const done = (t: Task) => taskProgress(h, day.date, t).done;
  $("plan").innerHTML = day.tasks.filter(t => !done(t)).map(row).join("");
  $("completed").innerHTML = day.tasks.filter(done).map(row).join("");
}

const CHECK = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
const dlg = $<HTMLDialogElement>("dlg");
const X = `<button class="x" type="button" aria-label="Close" data-close>&times;</button>`;

function openQuestInfo() {
  const day = WEEK[sel];
  const items = day.tasks.map(t => {
    const done = taskProgress(h, day.date, t).done;
    return `<li><span>${esc(t.name)}<span class="sub">${esc(t.sub)}</span></span><span class="num">${label(day, t)}</span><span class="box${done ? " on" : ""}" aria-label="${done ? "done" : "not done"}">${done ? CHECK : ""}</span></li>`;
  }).join("");
  $("dlgBody").innerHTML = `${X}
    <div class="dlg-title"><span class="i" aria-hidden="true">i</span><span id="dlgTitle">Quest Info</span></div>
    <p class="announce">[Daily Quest: <b>${esc(day.title)}</b> has arrived.]</p>
    <div class="goal">Goal</div>
    <ul class="goal-list">${items}</ul>`;
  dlg.showModal();
}

/** Every tick goes through the engine into History, then everything re-derives from it. */
function commit(next: History) {
  h = next;
  store.save(h);
  render();
}

const num = (v: string) => { const n = Number(v); return v.trim() === "" || !Number.isFinite(n) || n < 0 ? null : n; };

function openTask(id: string) {
  const day = WEEK[sel], date = day.date;
  const t = day.tasks.find(x => x.id === id)!;
  const p = taskProgress(h, date, t);
  let body = "";
  switch (t.kind) {
    case "run": case "walk": {
      const manual = h.activities.find(a => a.date === date && a.type === t.kind && a.source === "manual");
      body = `<div class="field-row">
          <div class="field"><label for="kmIn">km</label><input id="kmIn" type="number" inputmode="decimal" min="0" step="0.01" value="${p.now ? fmt(p.now) : ""}" placeholder="0"></div>
          <div class="field"><label for="minIn">min</label><input id="minIn" type="number" inputmode="numeric" min="0" step="1" value="${manual?.sec ? Math.round(manual.sec / 60) : ""}" placeholder="—"></div>
        </div>
        <div class="row-btns"><button class="btn" type="button" data-save>Save</button><button class="btn primary" type="button" data-full>Complete ${fmt(t.target)} km</button></div>`;
      break;
    }
    case "sleep":
      body = `<div class="field"><label for="numIn">h</label><input id="numIn" type="number" inputmode="decimal" min="0" max="24" step="0.25" value="${p.logged ? p.now : ""}" placeholder="0"></div>
        <div class="row-btns"><button class="btn" type="button" data-save>Save</button><button class="btn primary" type="button" data-full>Complete ${fmt(t.target)} h</button></div>`;
      break;
    case "focus":
      body = `<div class="field"><label for="numIn">min</label><input id="numIn" type="number" inputmode="numeric" min="0" step="5" value="${p.logged ? p.now : ""}" placeholder="0"></div>
        <div class="row-btns"><button class="btn" type="button" data-save>Save</button><button class="btn primary" type="button" data-full>Complete ${t.target} min</button></div>`;
      break;
    case "test":
      body = `<div class="field"><label for="numIn">reps</label><input id="numIn" type="number" inputmode="numeric" min="0" step="1" value="${p.logged ? p.now : ""}" placeholder="0"></div>
        <div class="row-btns"><button class="btn primary" type="button" data-save>Save</button></div>`;
      break;
    case "gym": {
      const ticked = new Set(h.gym.find(g => g.date === date && g.session === t.session)?.exercises ?? []);
      body = `<div class="check-list">${t.items!.map((it, i) => `<label for="ex${i}"><input id="ex${i}" type="checkbox" data-ex="${i}" ${ticked.has(it) ? "checked" : ""}><span>${esc(it)}</span></label>`).join("")}</div>`;
      break;
    }
    case "rest":
      body = `<div class="row-btns"><button class="btn primary" type="button" data-toggle>${p.done ? "Undo" : "Rest taken"}</button></div>`;
      break;
  }
  $("dlgBody").innerHTML = `${X}
    <div class="dlg-title"><span id="dlgTitle">${esc(t.name)}</span></div>
    <p class="announce">${esc(t.sub)} · <b class="num">${label(day, t)}</b></p>
    ${body}`;

  const b = $("dlgBody"), val = (sel: string) => (b.querySelector<HTMLInputElement>(sel)?.value ?? "");
  const done = (next: History) => { commit(next); dlg.close(); };
  b.querySelector("[data-save]")?.addEventListener("click", () => {
    if (t.kind === "run" || t.kind === "walk") {
      const min = num(val("#minIn"));
      done(setDistance(h, date, t.kind, num(val("#kmIn")) ?? 0, min ? min * 60 : undefined));
    } else if (t.kind === "sleep") done(setSleep(h, date, num(val("#numIn"))));
    else if (t.kind === "focus") { const m = num(val("#numIn")); done(setFocus(h, date, m === null ? null : Math.round(m))); }
    else if (t.kind === "test") { const r = num(val("#numIn")); done(setTest(h, date, t.test!, r === null ? null : Math.round(r))); }
  });
  b.querySelector("[data-full]")?.addEventListener("click", () => {
    if (t.kind === "run" || t.kind === "walk") {
      const min = num(val("#minIn"));
      done(setDistance(h, date, t.kind, Math.max(t.target, num(val("#kmIn")) ?? 0), min ? min * 60 : undefined));
    } else if (t.kind === "sleep") done(setSleep(h, date, t.target));
    else if (t.kind === "focus") done(setFocus(h, date, Math.max(t.target, num(val("#numIn")) ?? 0)));
  });
  b.querySelector("[data-toggle]")?.addEventListener("click", () => done(setRest(h, date, !p.done)));
  b.querySelectorAll<HTMLInputElement>("[data-ex]").forEach(cb => cb.addEventListener("change", () => {
    const ex = [...b.querySelectorAll<HTMLInputElement>("[data-ex]:checked")].map(x => t.items![Number(x.dataset.ex)]);
    commit(setGym(h, date, t.session!, ex, t.items!.length));
    b.querySelector(".announce b")!.textContent = label(day, t);
  }));
  dlg.showModal();
}

$("days").addEventListener("click", e => {
  const b = (e.target as Element).closest<HTMLElement>("[data-i]");
  if (b) { sel = Number(b.dataset.i); render(); }
});
$("questCard").addEventListener("click", openQuestInfo);
document.addEventListener("click", e => {
  const target = e.target as Element;
  const task = target.closest<HTMLElement>("[data-task]");
  if (task) openTask(task.dataset.task!);
  if (target.closest("[data-work]")) commit(allotGym(h, WEEK[sel].date));
  if (target.closest("[data-cancel]")) commit(cancelGym(h, WEEK[sel].date));
  if (target.closest("[data-close]")) dlg.close();
});
dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
addEventListener("storage", () => { h = store.load(); render(); });

render();
