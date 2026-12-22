-- Academic Command Center — initial schema
-- Single-user app: every table carries user_id defaulting to auth.uid(),
-- and RLS restricts all access to the owning user.

-- ── Term-Zero static baseline ────────────────────────────────

create table public.subjects (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  code        text not null,
  name        text not null,
  created_at  timestamptz not null default now(),
  unique (user_id, code)
);

create table public.branches (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id  uuid not null references public.subjects (id) on delete cascade,
  cia_number  int  not null check (cia_number between 1 and 4),
  exam_date   date,
  status      text not null default 'pending' check (status in ('pending', 'active', 'done')),
  unique (subject_id, cia_number)
);

create table public.topics (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  branch_id   uuid not null references public.branches (id) on delete cascade,
  name        text not null,
  bar_count   int  not null default 1 check (bar_count > 0),
  sort_order  int  not null default 0,
  covered     boolean not null default false
);

create table public.worksheets (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  branch_id   uuid not null references public.branches (id) on delete cascade,
  label       text not null,
  location    text not null  -- URL or local path (NotebookLM doc, Drive file, ...)
);

-- ── Daily loop ───────────────────────────────────────────────

create table public.test_blocks (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id    uuid not null references public.subjects (id) on delete cascade,
  branch_id     uuid not null references public.branches (id) on delete cascade,
  type          text not null check (type in ('topic', 'section', 'mock')),
  duration_min  int  not null check (duration_min > 0),
  topic_ids     uuid[] not null default '{}',
  completed_at  timestamptz
);

-- ── v2: audit ledger + operating principles ──────────────────

create table public.audit_entries (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  test_block_id   uuid references public.test_blocks (id) on delete set null,
  subject_id      uuid not null references public.subjects (id) on delete cascade,
  failure_points  text not null,
  corrections     text,
  created_at      timestamptz not null default now()
);

create table public.principles (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body        text not null,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

-- ── Indexes ──────────────────────────────────────────────────

create index on public.branches (subject_id);
create index on public.topics (branch_id);
create index on public.worksheets (branch_id);
create index on public.test_blocks (subject_id, completed_at);
create index on public.audit_entries (subject_id, created_at desc);

-- ── Row Level Security ───────────────────────────────────────

do $$
declare t text;
begin
  foreach t in array array['subjects','branches','topics','worksheets','test_blocks','audit_entries','principles']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "owner_all" on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())',
      t
    );
  end loop;
end $$;
