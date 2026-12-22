# Solo Leveling

A training and study quest board. Log runs, walks, gym sessions, sleep and focus; the app turns them into daily quests, XP, levels and F to S ranks across eight skill trees. Ranks are earned at gates and never lost.

TypeScript and Vite, no UI framework. Data stays in localStorage unless you set up sync.

## Run

```bash
npm install
npm run dev        # opens /web/
npm test
```

## Map

| Path | What it is |
| --- | --- |
| `web/index.html`, `src/pages/board.ts` | Quest board: today's quests and the gym checklist |
| `web/wheel.html`, `src/pages/wheel.ts` | Skill wheel |
| `web/lab.html`, `src/pages/lab.ts` | Skill map |
| `web/stats.html`, `src/pages/stats.ts` | Lifetime stats |
| `src/system/plan.ts` | The dated plan and every gym session (push, pull, legs, core) |
| `src/system/ladders.ts` | Rank gates |
| `src/system/trees.ts` | Skill tree nodes |
| `src/system/store.ts`, `remote.ts`, `sync.ts` | Storage and sync |
| `src/data/seed.ts` | Your starting history, empty by default |
| `src/data/demo.ts` | Made-up history used by the tests |
| `api/history.ts` | Optional sync endpoint, shares a database with Homebase |

## Make it yours

The plan has fixed dates. Change `PLAN_START`, `BOSS_DATE` and `BOSS_KM` in `src/system/plan.ts` first: outside those dates the board has no quests. Then edit the exercises in `GYM`. The tests check the original dates, so update them too.

Sync uses the `sl_history`, `projects` and `phases` tables from Homebase's migrations.
