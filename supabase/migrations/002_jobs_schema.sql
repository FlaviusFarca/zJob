-- ══════════════════════════════════════════════════════════════
-- Migration 002: Jobs and Applications
-- ══════════════════════════════════════════════════════════════

create table public.jobs (
  id                uuid primary key default gen_random_uuid(),
  company_id        uuid not null references public.companies(id) on delete cascade,
  title             text not null,
  description       text not null,
  country           text not null,
  city              text,
  is_remote         boolean not null default false,
  experience_level  text not null default 'entry' check (experience_level in ('fara experienta', 'entry', 'mid', 'senior', 'executiv')),
  job_type          text not null default 'full-time' check (job_type in ('full-time', 'part-time', 'contract', 'internship')),
  status            text not null default 'activ' check (status in ('activ', 'inchis', 'suspendat')),
  created_at        timestamptz not null default now()
);

alter table public.jobs enable row level security;

-- Admin can see all jobs
create policy "Admin can read all jobs"
  on public.jobs for select
  using ( public.is_admin() );

-- Admin can update all jobs
create policy "Admin can update all jobs"
  on public.jobs for update
  using ( public.is_admin() );

-- Everyone can see active jobs
create policy "Anyone can read active jobs"
  on public.jobs for select
  using (status = 'activ');

-- Employers can read their own jobs
create policy "Employers can read own jobs"
  on public.jobs for select
  using (
    exists (
      select 1 from public.companies c
      where c.id = company_id and c.owner_id = auth.uid()
    )
  );

-- Employers can insert jobs
create policy "Employers can insert jobs"
  on public.jobs for insert
  with check (
    exists (
      select 1 from public.companies c
      where c.id = company_id and c.owner_id = auth.uid() and c.status = 'verified'
    )
  );

-- Employers can update their own jobs
create policy "Employers can update own jobs"
  on public.jobs for update
  using (
    exists (
      select 1 from public.companies c
      where c.id = company_id and c.owner_id = auth.uid()
    )
  );


-- ────────────────────────────────────────────────────────────
-- APPLICATIONS
-- ────────────────────────────────────────────────────────────

create table public.applications (
  id            uuid primary key default gen_random_uuid(),
  job_id        uuid not null references public.jobs(id) on delete cascade,
  candidate_id  uuid not null references public.profiles(id) on delete cascade,
  status        text not null default 'noua' check (status in ('noua', 'vizualizata', 'acceptata', 'respinsa')),
  cover_letter  text,
  created_at    timestamptz not null default now(),
  unique(job_id, candidate_id)
);

alter table public.applications enable row level security;

-- Admin can see all applications
create policy "Admin can read all applications"
  on public.applications for select
  using ( public.is_admin() );

-- Candidate can see own applications
create policy "Candidate can read own applications"
  on public.applications for select
  using (candidate_id = auth.uid());

-- Candidate can insert application
create policy "Candidate can insert applications"
  on public.applications for insert
  with check (
    candidate_id = auth.uid()
    and exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.role = 'candidat'
    )
    and exists (
      select 1 from public.jobs j where j.id = job_id and j.status = 'activ'
    )
  );

-- Employers can see applications for their jobs
create policy "Employers can read applications for own jobs"
  on public.applications for select
  using (
    exists (
      select 1 from public.jobs j
      join public.companies c on c.id = j.company_id
      where j.id = public.applications.job_id and c.owner_id = auth.uid()
    )
  );

-- Employers can update applications for their jobs (change status)
create policy "Employers can update applications for own jobs"
  on public.applications for update
  using (
    exists (
      select 1 from public.jobs j
      join public.companies c on c.id = j.company_id
      where j.id = public.applications.job_id and c.owner_id = auth.uid()
    )
  );

-- GRANTS
grant select, insert, update on public.jobs to authenticated;
grant select on public.jobs to anon;
grant insert, select, update, delete on public.jobs to service_role;

grant select, insert, update on public.applications to authenticated;
grant insert, select, update, delete on public.applications to service_role;
