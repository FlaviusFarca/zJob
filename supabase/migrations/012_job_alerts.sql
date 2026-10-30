-- ==============================================================================
-- 012_job_alerts.sql
-- Adaugare tabela si politici pentru abonamentele de joburi
-- ==============================================================================

-- ────────────────────────────────────────────────────────────
-- 1. TABELA JOB_ALERTS
-- ────────────────────────────────────────────────────────────
drop table if exists public.job_alerts cascade;

create table public.job_alerts (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles(id) on delete cascade,
  keyword           text,               -- Cautare text (ex: "React", "Frontend")
  country           text,               -- Tara
  city              text,               -- Oras
  is_remote         boolean,            -- Daca e remote
  experience_level  text,               -- Nivel experienta (ex: 'mid')
  created_at        timestamptz not null default now()
);

-- ────────────────────────────────────────────────────────────
-- 2. RLS POLICIES
-- ────────────────────────────────────────────────────────────
alter table public.job_alerts enable row level security;

create policy "Users can read own job alerts"
  on public.job_alerts for select
  using (auth.uid() = user_id);

create policy "Users can insert own job alerts"
  on public.job_alerts for insert
  with check (auth.uid() = user_id);

create policy "Users can update own job alerts"
  on public.job_alerts for update
  using (auth.uid() = user_id);

create policy "Users can delete own job alerts"
  on public.job_alerts for delete
  using (auth.uid() = user_id);
