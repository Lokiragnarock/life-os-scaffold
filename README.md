# Life OS Scaffold

Five personal productivity apps, packaged as starting points. Each folder is a separate project with its own dependencies and README. No personal data is included: every app starts empty.

## Index

| Bundle | What it does | Stack | Needs |
| --- | --- | --- | --- |
| [homebase](homebase/README.md) | Home page for tasks, week and month grids, and projects | Next.js, Drizzle, Postgres | A Postgres database |
| [origin-body](origin-body/README.md) | Grid-style training journal: cover, habit grid, exercises | Next.js, Tailwind, Zustand | Nothing |
| [solo-leveling](solo-leveling/README.md) | Quest board with XP, ranks and skill trees | TypeScript, Vite | Nothing; database optional for sync |
| [academic-command-center](academic-command-center/README.md) | Study planner: subjects, exam timeline, timed study blocks, error log | Next.js, Supabase | A Supabase project |
| [twelve-week-tracker](twelve-week-tracker/README.md) | One-page tracker for a twelve-week goal | Plain HTML | Nothing |

## Start

```bash
cd origin-body    # or any other bundle except twelve-week-tracker
npm install
npm run dev
```

Homebase and Academic Command Center need a database first; see their READMEs. Twelve-Week Tracker has no install: open its `index.html`.

## How they connect

Homebase can show Solo Leveling as a tab (`NEXT_PUBLIC_SL_URL`), and both can share one database, so finishing a project phase in Homebase completes the matching side quest in Solo Leveling. The other three stand alone.
