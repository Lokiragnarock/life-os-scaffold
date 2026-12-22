-- Phase 2: pre-scheduled block queue + live execution
-- Derived status: pending (started_at is null), in-progress (started_at set,
-- completed_at null), done (completed_at set).

alter table public.test_blocks
  add column sort_order int not null default 0,
  add column started_at timestamptz,
  add column label text;

create index on public.test_blocks (branch_id, sort_order);
