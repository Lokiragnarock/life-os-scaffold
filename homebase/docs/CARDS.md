# Card format

Cards live in the folder set by `VAULT_HOMEBASE_DIR` (default `cards/`). `npm run vault:sync` reads its `*.md` files into Neon and writes done state back. Goal cards are for thinking only in v1 (the app shows a project's goal as text).

Files starting with `_` (templates) are ignored by the sync.

## Goal card: `Goals/<Goal name>.md`

```markdown
---
type: goal
status: active          # active | parked | done
horizon: 2027-03        # month the goal should be met
---
# GMAT 96th percentile

Why: business school application
Done when: official score at or above the 96th percentile

## Startup lens
Smallest version worth shipping: ...

## Whiteboard
- option or open question

## Execution
Next ship: ... by 2026-11-01

## Projects
- [[GMAT Quant rebuild]]
```

## Project card: `Projects/<Project name>.md`

```markdown
---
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
	- [ ] Remainders drill ^t-d4e5f6
	- [x] LCM and HCF review ^t-g7h8i9

## Mind map
- Number properties
	- Divisibility
	- Remainders
- Data sufficiency
	- Rephrase first

## Running notes
- 2026-10-21 21:40: mock 3 showed DS is the leak, not PS
```

Rules the sync relies on:
- **Phases**: an ordered list, one line each, `N. [x] Name` (done) or `N. [ ] Name`. The number is the phase index.
- **Tasks**: checkbox lines. Subtasks are indented one tab under their parent (one level only). Inline fields in `[key:: value]` form, all optional: `phase` (index), `due` (YYYY-MM-DD), `est` (minutes), `core`, `today`. The trailing `^t-xxxxxx` block id is the task's identity; the sync adds one to any task that lacks it. Do not edit or reuse ids.
- **Mind map**: a plain nested list. The app draws it with the project name as root.
- **Running notes**: `- YYYY-MM-DD HH:MM: text` (time optional), newest first. Notes added in the app are inserted at the top on the next sync.
- Sections may be empty but keep their headings. Other headings are left untouched.

Direction of truth:
- Vault wins for: name, status, sort, goal, phases (names and done), task titles and fields, mind map, notes text.
- App wins for: task done state, tasks created in the app (written into the card with a new id), notes created in the app.
