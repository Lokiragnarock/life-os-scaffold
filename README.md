# Life OS Scaffold

Three personal productivity apps, packaged as starting points. Each folder is a separate project with its own dependencies and README. No personal data is included: every app starts empty.

## Index

| Bundle | What it does | Stack | Needs |
| --- | --- | --- | --- |
| [homebase](homebase/README.md) | Home page for tasks, week and month grids, and projects | Next.js, Drizzle, Postgres | A Postgres database |
| [origin-body](origin-body/README.md) | Grid-style training journal: cover, habit grid, exercises | Next.js, Tailwind, Zustand | Nothing |
| [solo-leveling](solo-leveling/README.md) | Quest board with XP, ranks and skill trees | TypeScript, Vite | Nothing; database optional for sync |

## Start

```bash
cd origin-body    # or solo-leveling, or homebase
npm install
npm run dev
```

Homebase needs its database set up first; see its README.

## How they connect

Homebase can show Solo Leveling as a tab (`NEXT_PUBLIC_SL_URL`), and both can share one database, so finishing a project phase in Homebase completes the matching side quest in Solo Leveling. Origin Body stands alone.
