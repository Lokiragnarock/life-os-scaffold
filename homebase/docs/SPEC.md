# Homebase spec (v1)

Personal home page for one user on a laptop, 1440x900. Extreme minimalism. This file is the contract every builder works against. If code and this file disagree, this file wins; if this file is wrong, say so instead of improvising.

Hard rules for all code, comments and UI copy:
- No em dashes anywhere. Use commas, colons or a middle dot ` · `.
- No emoji, no icon libraries, no illustrations, no shadows, no gradients.
- No fake status chrome (`STATUS // LIVE`, `SYS.01`, version tags, latency). Every label must be true and useful.
- Next.js 16 with breaking changes: read the matching guide in `node_modules/next/dist/docs/` before writing routing, caching, data fetching, server actions or proxy code. `next.config.ts` has `cacheComponents: true`.
- Light theme only for v1.

## 1. Design tokens

```
--bg          #F7F7F7   page
--surface     #FFFFFF   inputs, panels that need a surface
--ink         #111111   primary text, filled blocks
--muted       #888888   secondary text, labels
--faint       #C4C4C4   tertiary lines, deep mind-map links
--line        #E5E5E5   hairlines (1px)
--hover       #EFEEEB   hover fill, inactive tab
--neg         #E03E3E   overdue only, now-line
--ease-out    cubic-bezier(0.23, 1, 0.32, 1)
```

Fonts via `next/font/google`: **Hanken Grotesk** (400/500/600, `--font-hanken`) for all text, **JetBrains Mono** (400/500, `--font-jbmono`) for every number, date, time, count, label and navigation item.

Type scale: base 17px/26px. Page title 40px/44px 600 tracking -0.03em. Section title 22px 500. Small 14px. Mono label 11px uppercase tracking 0.08em `--muted`. Mono data 13px.

Layout: content max-width 1200px, side padding 48px, left aligned.

## 2. Motion (Emil Kowalski rules)

| Interaction | Rule |
| --- | --- |
| Tab switch | No animation, instant |
| Execution / Overview toggle | 150ms opacity crossfade; none when triggered by keyboard |
| Margin note, first hover | 250ms delay, then opacity 0 to 1 + translateX(-4px to 0), 150ms `--ease-out` |
| Margin note, moving to another row | Instant swap, no delay, no animation |
| Leaving the list | Note fades back to the default (top open task) after 300ms |
| Tick a task | Fill + strike instantly; row leaves after 600ms via opacity + height, 200ms |
| Expand subtasks by click | height + opacity 180ms `--ease-out`; by keyboard: no animation |
| Pressables | `:active { transform: scale(0.97) }`, transition transform 120ms ease-out |
| Row hover | `background-color 100ms ease`, only inside `@media (hover: hover) and (pointer: fine)` |
| Reduced motion | keep opacity fades, drop all translate/height animation |

Never `transition: all`. Never animate from `scale(0)`. UI animations stay under 300ms.

## 3. Shell (root layout)

A 36px Chrome-style tab bar at the top: `Home`, `AHH`, `Solo Leveling`, `Math`, mono 13px. Active tab merges into `--bg`; inactive tabs are flat `--hover` with `--muted` text. No logo, no avatar.
- `Home` renders the Next.js route children (Home page, project pages).
- `AHH` and `Solo Leveling` render full-bleed iframes below the bar. Each iframe mounts on first open and then stays mounted (hidden with the `hidden` attribute) so switching back keeps its state, like Chrome. URLs: `NEXT_PUBLIC_AHH_URL` (tab hidden when empty), `NEXT_PUBLIC_SL_URL` (tab, side quests and quest windows hidden when empty).
- `Math` is a native tab (no iframe), shown only when `NEXT_PUBLIC_HOMEBASE_MATH=1`. Same mounting rule as the iframes: mounts on first open, then stays mounted with `hidden`. See section 11.
- `Jarvis` is a native tab after `Math`, shown only when `NEXT_PUBLIC_HOMEBASE_JARVIS=1`, same mounting rule as `Math`. See section 12.
- Keys: `Alt+1` to `Alt+5` pick the visible tabs by position. Active tab remembered in sessionStorage.
- Far right of the bar, only while the Home tab is active and on `/`: the mode toggle `Execution / Overview` (mono 12px, active `--ink`, other `--muted`). Keys `E` and `O` (ignored while typing in an input). Mode remembered in localStorage (wrap in try/catch). Default Execution.

## 4. Home: Execution mode (default)

Above the fold, nothing but the list and its margin note.
- Top line: mono `WED 21 OCT · W43` in `--muted`. Below: `Today` 40px.
- Left column 640px: the task list. Each main task row: thin square checkbox (16px, 1px border, 2px radius), title 17px, right side mono `[2/5]` subtask count (only if it has subtasks) and due label (`YESTERDAY`, `TODAY`, `TOMORROW`, or `24 OCT`; overdue in `--neg`). Rows separated by 1px `--line`. Order: overdue first, then due ascending, undated last, then `sort`.
- Subtasks: indented 28px, 14px checkbox, 14px text. Collapsed by default except the first task that has open subtasks. Click the count or press `Enter` to expand. A ghost `+ subtask` line at the end of an expanded group.
- `+ add task` row at the bottom (`--muted`), opens an inline input. Enter saves, Esc cancels.
- Hovered row: NO fill change in Execution, NO padding change. Only a 2px `--ink` bar at the row's left edge (absolutely positioned so nothing shifts).
- Done tasks leave the list (see motion). A mono line `3 done today` at the end reveals them when clicked.
- Keys: `N` new task, `J/K` move focus, `Space` complete focused, `Enter` expand/collapse, `Esc` clear focus/pin.

**Margin note** (right column, starts 48px right of the list, max 380px). No box, no border, no background. Its top aligns with the top of the hovered (or focused) row. Content:
1. mono label `DO NOW`, then the task's `today` text in 22px `--ink`, max 2 lines.
2. mono label `CORE`, then the task's `core` text in 15px `--muted`.
3. one mono 12px `--muted` line: `Project name · P2 · 45 min` (skip missing parts).
- Default (nothing hovered): shows the top open task, aligned to its row.
- Click a row title area (not checkbox) to pin the note; pinned fields are editable inline (click text to edit, Enter/blur saves via server action). Empty fields show `--muted` placeholder `add the next step` / `add the core work`.

**Scroll down**: the week, as a real hour grid. Mon to Sun, 7 equal columns across the content width, hours 07 to 23 down the left in mono `--muted`. Top strip per day: task chips for tasks due that day (flat `--ink` block, white 12px text). Google Calendar events: outlined blocks (1px `--ink`, transparent). Quest windows: dashed 1px `--faint` outline, fill `rgba(17,17,17,0.04)`, mono 11px label `quest window`. Today's column header inverted (`--ink` background, white text). A 1px `--neg` now-line across today's column.

## 5. Home: Overview mode

Page scrolls. Same header line.
1. Above the fold, a 12-col grid. Left 5 cols: the same task list in compact form (15px rows, no margin note; hover gets the `--hover` fill). Right 7 cols, separated by a 1px `--line`: the current week as 7 day columns, each a vertical list (not an hour grid): day header (mono `MON` + date, today inverted), then events (outlined, mono time + title), task chips, quest windows (dashed style above with time range and duration like `14:00 to 16:30 · 2.5h`).
2. `Side quests`: one row of project cards (4 per row, wrap). Card: 1px `--line` border, `--surface` background, padding 16px. Name 20px 600. Phase bar: N equal segments, 6px tall, done = `--ink`, rest = `--line`. Mono `Phase 2/4 · name`. Next open task in `--muted` 14px, 2-line clamp. Footer right: mono `3 open`. Whole card links to `/p/[slug]`, `:active` scale 0.98. No status badges.
3. Month grid at the bottom: header `October 2026` (real date) with mono `prev / next`. 7 columns Mon to Sun, day numbers mono, out-of-month days at 40% opacity, a 3px `--ink` dot for days with events, a 4px `--neg` dot for days with overdue tasks, today in a 1px `--ink` circle. Clicking a day moves the week section to that week.

## 6. Project page `/p/[slug]`

Rendered inside the Home tab. Header: mono `← Home`, name 40px, goal line `for: ...` in `--muted`.
Split: left 5 cols, right 7 cols, 1px `--line` between.

Left column:
- `PHASES` (mono label). Numbered list `[1]` `[2]`... Done phases struck through in `--muted`. Current phase (first not done) in `--ink` 500 with its tasks expanded beneath (same task rows and subtask behaviour as the Home list, including add task, which creates the task in that phase and project). Other phases collapsed; clicking one expands it. A small mono `complete phase` action on the current phase.
- `RUNNING NOTES` (mono label): an input at the top (`add a note`, Enter saves), then entries newest first: mono `20 OCT 21:40` then text 15px.

Right column, a panel with two mono text tabs `Map` / `Sketch`, filling the viewport height below the header.
- **Map**: markmap (`markmap-lib` + `markmap-view`) rendering the project's `mindmap` markdown. Left to right tree, no boxes. Root 20px 600 `--ink`, depth 1 15px `--ink`, depth 2+ 13px `--muted`. Link colours by depth: `--ink`, then `--faint`. Override markmap's colourful palette. A mono `edit` toggle swaps the map for a plain monospace textarea of the markdown list; saving is debounced 800ms. Clicking a node while holding `T` (or via a small `→ task` action that appears on node click) creates a task with that text in the current phase.
- **Sketch**: Excalidraw (`@excalidraw/excalidraw`, client-only dynamic import, `ssr: false`), minimal UI (hide library, export and help where the API allows), light theme. Scene elements saved to the project's `sketch` debounced 1s.

## 7. Data model (Neon Postgres, Drizzle)

```
projects  id uuid pk, slug text unique not null, name text not null, goal text,
          sl_quest_id text unique (Solo Leveling CRAFT_QUESTS id), status text not null default 'active'
          ('active' | 'parked' | 'done'), sort int not null default 0, mindmap text not null default '',
          sketch jsonb, vault_path text, created_at, updated_at
phases    id uuid pk, project_id fk cascade, idx int not null, name text not null, sl_step_id text,
          done_at timestamptz, unique(project_id, idx)
tasks     (exists) + project_id fk set null, phase_id fk set null, est_min int, vault_ref text unique,
          updated_at timestamptz not null default now()
notes     id uuid pk, project_id fk cascade, body text not null, created_at timestamptz not null default now(),
          vault_synced boolean not null default false
sl_history id text pk ('default'), data jsonb not null (Solo Leveling History, player logs only),
          updated_at timestamptz not null default now()
math_log  id uuid pk, day date not null, source text not null, problem text not null,
          status text not null ('solved' | 'stuck'), minutes int not null default 0, note text,
          created_at timestamptz not null default now()
math_attempts id uuid pk, started_at timestamptz not null default now(), finished_at timestamptz,
          marks jsonb not null default '{}' ({ questionId: 'right' | 'wrong' | 'skip' }),
          scores jsonb ({ sectionId: { right, total } }, set on finish), weakest text (section id)
```

Solo Leveling reads and writes `sl_history` through its own Vercel function (`/api/history`, bearer `SL_SYNC_TOKEN`), last write wins on `updated_at`. Craft milestones are not stored there: `phases.done_at` is their source, overlaid on read, and a milestone logged in Solo Leveling completes its phase.

Server-only reads live in `src/lib/data.ts`; mutations are server actions in `src/app/actions.ts`. UI code imports only these, never `@/db` directly.

## 8. Calendar

Read-only Google Calendar via the calendar's secret iCal address (Google Calendar settings, "Secret address in iCal format"), env `GCAL_ICS_URL`. Server-side fetch, parsed with `node-ical`, recurring events expanded for the requested range, cached about 10 minutes. Timezone `Asia/Kolkata`. Missing env: return `[]`, and the week shows one quiet mono line `calendar not connected`.

Quest windows (`src/lib/quest-windows.ts`, pure function, unit-testable): per day, free gaps between 08:00 and 22:00 after adding a 30 minute buffer around each timed event, keep gaps of at least 45 minutes, return at most 3 per day, longest first, then sort by start.

## 9. Auth

One password. `src/proxy.ts` (Next 16 name for middleware; check the docs) redirects to `/login` unless cookie `hb_auth` equals an HMAC-SHA256 of a fixed string keyed by `HOMEBASE_PASSWORD`. `/login`: one password input, nothing else. If `HOMEBASE_PASSWORD` is unset in development, allow everything.

## 10. Vault

Cards live in the folder set by `VAULT_HOMEBASE_DIR` (default `cards/`). The vault is the master for thinking (goals, phases, mind map, notes); the app is the master for done state. `npm run vault:sync` (local script) pushes cards into Neon and writes done state and app-created tasks/notes back. Card format: see `docs/CARDS.md`.

## 11. Math tab

Native tab for the `mathematics` project. Content column as section 1 (max 1200px, padding 48px). Header: mono date line, `Mathematics` 40px, then three mono text tabs `Path / Diagnostic / Log` (active `--ink`, others `--muted`, instant switch, remembered in sessionStorage `hb:math`).

Data sources, no duplicates:
- Phases and their tasks: the `mathematics` project rows (`projects`, `phases`, `tasks`) synced from the vault card. If the project is missing, Path shows one mono line `mathematics project not synced`.
- Static config in the repo: `src/data/math/path.json` (books per phase, side branches, the `usedFor` line per phase or branch, null means no line) and `src/data/math/diagnostic.json` (sections and questions).
- Attempts and the log: `math_attempts`, `math_log` (section 7).

**Path.** A vertical list of the four phases, numbered `[1]` to `[4]`, same treatment as project phases: done struck through in `--muted`, current (first not done) in `--ink` 500. Each phase: books as plain links (15px), mono `Used for · ...` in `--muted` when set, and for the current phase: a phase bar (segments per phase task, done `--ink`, rest `--line`), mono `2/5 tasks`, `Now:` the next open task title, and `Last logged:` source and problem from the newest `math_log` row. Side branches below a mono label `SIDE BRANCHES`, each with books, its used-for line and mono `branches off after [1]`.

**Diagnostic.** Five sections in this order with target counts: algebra and functions 5, calculus 5, logic and proof 6, linear algebra 5, probability 4. Every question is transcribed from a free published source (MIT OCW 18.01, 18.06, 18.05, Hammack's Book of Proof) and carries `source`, `ref`, `url`, `solutionUrl`, `license`. None are written by AI. A section with fewer questions than its target shows mono `needs sourcing · 3/5`; an empty section is skipped in the test and excluded from scoring.
- Idle: last finished attempt (if any) as one row per section, mono `3/5`, the weakest section marked `start here` with a 2px `--ink` left bar. Button `Start diagnostic` (mono, 1px `--ink` border).
- Running: mono countdown `MM:SS` from 60:00 (from `started_at`, so a reload resumes), questions grouped by section, each with its text (17px, `white-space: pre-wrap`), mono source line with links `source` and `solution`, and three mono marks `right / wrong / skip`. Marking is self-assessed against the published solution and saved per click. `Finish` ends it; at 00:00 it finishes itself.
- Scoring: per section `right / questions in section`; weakest is the lowest ratio among sections with questions, ties go to the earlier section.

**Log.** An inline form row: date (default today IST), source (with a datalist of the books in `path.json`), problem, `solved / stuck` toggle, minutes, one-line note; Enter or `add` saves. Stats line above in mono: `streak 3 weeks · 12.5 h total · 4.0 h this week`. A week is Mon to Sun in IST; the streak counts consecutive weeks with at least one entry ending at this week, or at last week if this week has none yet. Entries below, newest first, latest 60: mono date, source, problem, status (`stuck` in `--muted`), minutes, note. A small mono `delete` on row hover.

## 12. Jarvis tab

Local only. A view of today's Claude Code work and a read-only chat with Claude Code, in the Jarvis voice, with a challenge mode that makes the user think before it answers (idea from Riddled, "thinks with you, not for you").

**Gate.** The tab shows only when `NEXT_PUBLIC_HOMEBASE_JARVIS=1`. Both Jarvis route handlers return 404 unless that flag is set AND `NODE_ENV !== "production"` AND `VERCEL` is unset. Vercel never sets the flag. Nothing here touches Neon.

**Layout.** Content column as section 1. Header: mono date line, `Jarvis` 40px. Below, the 12-col grid of section 5: left 5 cols `Today`, right 7 cols `Talk`, 1px `--line` between. Talk fills the viewport height below the header; its stream scrolls, its input stays at the bottom.

**Today** (`GET /api/jarvis/today`, server-only reader in `src/lib/jarvis.ts`, re-exported through `src/lib/data.ts` for any server component use).
- Source: Claude Code transcripts `~/.claude/projects/*/*.jsonl` whose mtime falls on today in IST. Session id is the file name. Folder is the `cwd` field of the first line that has one. Title is the last `custom-title` line's `customTitle`, else the last `summary` line's `summary`, else the first user message text that does not start with `<` (content may be a string or an array of blocks), one line, cut to 80 chars. Tool calls: count of `tool_use` content items in assistant lines. Last active: file mtime. Skip headless runs (first `entrypoint` is `sdk-cli`), which includes this tab's own chats. Read line by line, skip unparseable lines, cap at 40 newest files.
- Never list or read anything whose path contains a fragment listed in `JARVIS_DENY` (case-insensitive, both slash styles). Drop those sessions entirely.
- Rows, newest first: mono `10:42`, folder basename 15px, title in `--muted` 14px 1-line clamp, mono `38 tools` right. Mono label `SESSIONS` above, mono `12 sessions · 410 tools` total line.
- Below, mono label `COMMITS`: for each distinct session folder that is a git repo, the last commit (`git -C <dir> log -1 --format=%cI%x09%s` via `execFile`, 3s timeout): mono time, repo basename, subject. Only commits made today.
- A mono `refresh` link next to the header line refetches. Fetch on first mount of the tab.
- Empty: one mono line `no Claude Code sessions today`.

**Talk** (`POST /api/jarvis/chat`, body `{ message, sessionId?, cwd, challenge }`, streams NDJSON back).
- Runs the Claude Code CLI headless: `<bin> -p <message> --output-format stream-json --verbose --tools Read Grep Glob --append-system-prompt <prompt> --model <model>` (`JARVIS_MODEL` if set, else `sonnet`) plus `--resume <sessionId>` when given, spawned with `cwd`. No shell (`spawn` with an args array). `<bin>` is `JARVIS_CLAUDE_BIN` if set, else the newest `claude.exe` under `%LOCALAPPDATA%\Claude-Data\*\claude-code\*\*\`. Not found: the stream sends one error event and the UI shows mono `claude CLI not found, set JARVIS_CLAUDE_BIN`.
- `cwd` must be one of: the homebase folder (default), or a folder from today's sessions. Anything else is rejected with 400. The deny list above applies.
- The appended prompt is: the contents of `JARVIS_VOICE_FILE` (optional), then the output of `npm run brief` (cached 5 minutes), then the challenge block when `challenge` is true. Challenge block: "Challenge mode. Think with the user, not for them. Before giving any answer, ask what they think and why. Ask one question at a time. Point out the weakest assumption in what they say. Give your own answer only after they have committed to one, and then compare the two plainly."
- The route reads the CLI's stream-json lines and forwards: `{type:"session", id}` from the init line, `{type:"text", text}` for assistant text blocks, `{type:"tool", name, target}` for tool_use blocks (target = file path or pattern), `{type:"done"}` from the result line, `{type:"error", message}`. Client abort (request signal) kills the child process.
- UI: a mono control line above the stream: folder `<select>` (basenames), `challenge on / off` (active `--ink`, other `--muted`, default on, remembered in localStorage `hb:jarvis:challenge`, try/catch), `new chat`. Messages: mono label `YOU` or `JARVIS` (11px, `--muted`), then text 17px `white-space: pre-wrap`; tool events as one mono 12px `--faint` line `read src/lib/data.ts`. While running: mono `thinking` and a mono `stop` link. Input: textarea 17px on `--surface`, 1px `--line`, Enter sends, Shift+Enter newline, disabled while running.
- The session id lives in sessionStorage `hb:jarvis:session` so a reload resumes the conversation; `new chat` clears it. Changing the folder starts a new chat. The stream itself is not persisted; after a reload the stream starts empty with mono `resumed session` until the next reply.
- Cut from v1: voice, file edits, any write tool, Bash, storing chats, more than one chat at a time.
