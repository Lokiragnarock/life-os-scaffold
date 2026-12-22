import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildMindmap,
  ensureTaskIds,
  formatIst,
  insertAfterTaskBlock,
  insertLinesAtSectionEnd,
  insertLinesAtSectionTop,
  istToDate,
  parseCard,
  serialiseNoteLine,
  serialiseTaskLine,
  setCheckboxes,
} from "./vault-parse";

const CARD = `---
type: project
slug: gmat-quant          # url: /p/gmat-quant; never change once synced
status: active            # active | parked | done
sort: 1                   # order of cards on Home
goal: GMAT 96th percentile  # plain text, optional
sl_quest: whitepaper      # optional: Solo Leveling CRAFT_QUESTS id
---
# GMAT Quant rebuild

## Startup lens
Smallest version worth shipping: ...

## Whiteboard
- open question

## Execution
Next ship: ... by 2026-10-30

## Phases
1. [x] Diagnose
2. [ ] Rebuild weak topics
3. [ ] Timed sets
4. [ ] Mocks

## Tasks
- [ ] Number properties set [phase:: 2] [due:: 2026-10-24] [est:: 45] [core:: fix divisibility errors] [today:: 15 Qs, review every miss] ^t-a1b2c3
\t- [ ] Remainders drill ^t-d4e5f6
\t- [x] LCM and HCF review ^t-g7h8i9

## Mind map
- Number properties
\t- Divisibility
\t- Remainders
- Data sufficiency
\t- Rephrase first

## Running notes
- 2026-10-21 21:40: mock 3 showed DS is the leak, not PS
- 2026-10-20: no time on this one
`;

describe("parseCard", () => {
  const c = parseCard(CARD);

  it("reads frontmatter and strips comments", () => {
    assert.equal(c.frontmatter.type, "project");
    assert.equal(c.frontmatter.slug, "gmat-quant");
    assert.equal(c.frontmatter.status, "active");
    assert.equal(c.frontmatter.sort, "1");
    assert.equal(c.frontmatter.goal, "GMAT 96th percentile");
    assert.equal(c.frontmatter.sl_quest, "whitepaper");
    assert.equal(c.title, "GMAT Quant rebuild");
  });

  it("reads phases", () => {
    assert.deepEqual(
      c.phases.map((p) => [p.idx, p.name, p.done]),
      [
        [1, "Diagnose", true],
        [2, "Rebuild weak topics", false],
        [3, "Timed sets", false],
        [4, "Mocks", false],
      ],
    );
  });

  it("reads tasks, fields and subtasks", () => {
    assert.equal(c.tasks.length, 3);
    const [a, b, d] = c.tasks;
    assert.equal(a.title, "Number properties set");
    assert.equal(a.id, "t-a1b2c3");
    assert.equal(a.phase, 2);
    assert.equal(a.due, "2026-10-24");
    assert.equal(a.estMin, 45);
    assert.equal(a.core, "fix divisibility errors");
    assert.equal(a.today, "15 Qs, review every miss");
    assert.equal(a.parent, null);
    assert.equal(b.title, "Remainders drill");
    assert.equal(b.parent, 0);
    assert.equal(b.done, false);
    assert.equal(d.done, true);
    assert.equal(d.parent, 0);
  });

  it("reads the mind map and builds the stored form", () => {
    assert.ok(c.mindmapList.startsWith("- Number properties\n\t- Divisibility"));
    assert.ok(c.mindmapList.endsWith("\t- Rephrase first"));
    assert.equal(
      buildMindmap("GMAT Quant rebuild", c.mindmapList).split("\n")[0],
      "# GMAT Quant rebuild",
    );
    assert.equal(buildMindmap("X", ""), "# X");
  });

  it("reads notes with and without time", () => {
    assert.deepEqual(
      c.notes.map((n) => [n.date, n.time, n.body]),
      [
        ["2026-10-21", "21:40", "mock 3 showed DS is the leak, not PS"],
        ["2026-10-20", null, "no time on this one"],
      ],
    );
  });
});

describe("ensureTaskIds", () => {
  const src = `# T

## Tasks
- [ ] has id ^t-aaaaaa
- [ ] needs id [due:: 2026-11-01]
\t- [x] child needs id
- [ ] duplicate ^t-aaaaaa
`;

  it("assigns unique base36 ids and leaves other lines alone", () => {
    const used = new Set<string>();
    const { text, added } = ensureTaskIds(src, used);
    assert.equal(added, 3);
    const out = text.split("\n");
    assert.equal(out[3], "- [ ] has id ^t-aaaaaa");
    const ids = parseCard(text).tasks.map((t) => t.id!);
    assert.equal(new Set(ids).size, 4);
    for (const id of ids) assert.match(id, /^t-[a-z0-9]{6}$/);
    assert.match(out[4], /^- \[ \] needs id \[due:: 2026-11-01\] \^t-[a-z0-9]{6}$/);
    assert.match(out[5], /^\t- \[x\] child needs id \^t-[a-z0-9]{6}$/);
  });

  it("is a no-op when all tasks have ids, and avoids taken ids", () => {
    const ok = "## Tasks\n- [ ] a ^t-aaaaaa\n";
    assert.equal(ensureTaskIds(ok).text, ok);
    let n = 0;
    const rng = () => (n++ < 6 ? 0 : 1); // first candidate t-000000 is taken
    const { text } = ensureTaskIds("## Tasks\n- [ ] a\n", new Set(["t-000000"]), rng);
    assert.equal(parseCard(text).tasks[0].id, "t-111111");
  });
});

describe("serialising", () => {
  it("round-trips a task line", () => {
    const line = CARD.split("\n").find((l) => l.includes("Number properties set"))!;
    const p = parseCard(CARD).tasks[0];
    const out = serialiseTaskLine({
      done: p.done,
      title: p.title,
      phase: p.phase,
      due: p.due,
      estMin: p.estMin,
      core: p.core,
      today: p.today,
      id: p.id,
    });
    assert.equal(out, line);
  });

  it("checkbox edits touch only the target line", () => {
    const c = parseCard(CARD);
    const out = setCheckboxes(CARD, new Map([[c.tasks[1].line, true]]));
    const a = CARD.split("\n");
    const b = out.split("\n");
    const diff = a.map((l, i) => i).filter((i) => a[i] !== b[i]);
    assert.deepEqual(diff, [c.tasks[1].line]);
    assert.equal(b[c.tasks[1].line], "\t- [x] Remainders drill ^t-d4e5f6");
  });

  it("inserts tasks, subtasks and notes in the right places", () => {
    let t = insertLinesAtSectionEnd(CARD, "Tasks", ["- [ ] new ^t-zzzzzz"]);
    let lines = t.split("\n");
    const i = lines.indexOf("\t- [x] LCM and HCF review ^t-g7h8i9");
    assert.equal(lines[i + 1], "- [ ] new ^t-zzzzzz");
    assert.equal(lines[i + 2], "");

    t = insertAfterTaskBlock(CARD, "t-a1b2c3", ["\t- [ ] sub ^t-yyyyyy"]);
    lines = t.split("\n");
    assert.equal(lines[i + 1], "\t- [ ] sub ^t-yyyyyy");

    t = insertLinesAtSectionTop(CARD, "Running notes", ["- 2026-10-22 08:00: new"]);
    lines = t.split("\n");
    const h = lines.indexOf("## Running notes");
    assert.equal(lines[h + 1], "- 2026-10-22 08:00: new");
    assert.equal(parseCard(t).notes.length, 3);
  });

  it("fills empty sections of a bare card without disturbing the rest", () => {
    const bare = "# A\n\n## Tasks\n\n## Mind map\n\n## Running notes";
    const t = insertLinesAtSectionEnd(bare, "Tasks", ["- [ ] x ^t-aaaaaa"]);
    assert.equal(t, "# A\n\n## Tasks\n- [ ] x ^t-aaaaaa\n\n## Mind map\n\n## Running notes");
    const n = insertLinesAtSectionTop(bare, "Running notes", ["- 2026-10-22: n"]);
    assert.equal(n, bare + "\n- 2026-10-22: n");
  });

  it("formats notes and IST times", () => {
    assert.equal(serialiseNoteLine("2026-10-21", "21:40", "a  b"), "- 2026-10-21 21:40: a b");
    assert.equal(serialiseNoteLine("2026-10-21", null, "a"), "- 2026-10-21: a");
    const d = istToDate("2026-10-21", "21:40");
    assert.equal(d.toISOString(), "2026-10-21T16:10:00.000Z");
    assert.deepEqual(formatIst(d), { date: "2026-10-21", time: "21:40" });
  });
});

describe("CRLF", () => {
  const crlf = CARD.replace(/\n/g, "\r\n");

  it("parses the same and round-trips byte for byte", () => {
    const c = parseCard(crlf);
    assert.equal(c.eol, "\r\n");
    assert.equal(c.tasks.length, 3);
    assert.equal(c.tasks[0].title, "Number properties set");
    assert.equal(c.notes.length, 2);
    assert.equal(c.frontmatter.slug, "gmat-quant");
    assert.equal(c.lines.join("\r\n"), crlf);
  });

  it("edits keep CRLF", () => {
    const c = parseCard(crlf);
    const out = setCheckboxes(crlf, new Map([[c.tasks[1].line, true]]));
    assert.ok(!/[^\r]\n/.test(out));
    const ins = insertLinesAtSectionEnd(crlf, "Tasks", ["- [ ] n ^t-bbbbbb"]);
    assert.ok(!/[^\r]\n/.test(ins));
    const { text } = ensureTaskIds(crlf.replace(" ^t-d4e5f6", ""));
    assert.ok(!/[^\r]\n/.test(text));
  });
});
