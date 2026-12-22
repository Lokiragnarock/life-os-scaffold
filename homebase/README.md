# Homebase

A one-user home page: today's tasks, the week as an hour grid, a month grid, side quests, and a page per project with phases, notes, a mind map and a sketch canvas. Optional tabs for maths, Solo Leveling and a local Claude Code view.

Next.js 16, Drizzle, Postgres (Neon).

## Run

```bash
npm install
cp .env.example .env.local   # set DATABASE_URL and DATABASE_URL_UNPOOLED
npm run db:migrate
npm run db:seed              # optional sample projects
npm run dev
```

Other scripts: `npm test`, `npm run vault:sync` (markdown cards in `cards/` to the database and back), `npm run brief` (status summary in the terminal).

## Map

| Path | What it is |
| --- | --- |
| `src/components/home` | Execution and Overview views, `WeekGrid`, `MonthGrid`, side quests |
| `src/components/tasks` | Task list, subtasks, margin note |
| `src/components/project` | Project page: phases, notes, mind map, sketch |
| `src/components/shell` | Tab bar |
| `src/components/math`, `jarvis` | Optional tabs, off by default |
| `src/lib` | Data reads, dates, calendar, quest windows, auth |
| `src/db`, `drizzle` | Schema and migrations |
| `docs/SPEC.md`, `docs/CARDS.md` | Design spec and card format |

Every optional feature is an env var, listed in `.env.example`. Production needs `HOMEBASE_PASSWORD`.

The maths diagnostic ships with empty sections. Add your own questions to `src/data/math/diagnostic.json`, using the `MathQuestion` type in `src/lib/math.ts`.
