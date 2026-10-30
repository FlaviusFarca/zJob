-- ══════════════════════════════════════════════════════════════
-- Migration 003: Candidate Features (CV and Saved Jobs)
-- ══════════════════════════════════════════════════════════════

-- 1. Add cv_url to profiles table
alter table public.profiles
add column cv_url text;

-- 2. Create saved_jobs table
create table public.saved_jobs (
  id            uuid primary key default gen_random_uuid(),
  job_id        uuid not null references public.jobs(id) on delete cascade,
  candidate_id  uuid not null references public.profiles(id) on delete cascade,
  created_at    timestamptz not null default now(),
  unique(job_id, candidate_id)
);

alter table public.saved_jobs enable row level security;

-- Candidate can read own saved jobs
create policy "Candidate can read own saved jobs"
  on public.saved_jobs for select
  using (candidate_id = auth.uid());

-- Candidate can insert own saved jobs
create policy "Candidate can insert own saved jobs"
  on public.saved_jobs for insert
  with check (
    candidate_id = auth.uid()
    and exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.role = 'candidat'
    )
  );

-- Candidate can delete own saved jobs
create policy "Candidate can delete own saved jobs"
  on public.saved_jobs for delete
  using (candidate_id = auth.uid());

-- Admin can read all saved jobs
create policy "Admin can read all saved jobs"
  on public.saved_jobs for select
  using ( public.is_admin() );

-- Grants for saved_jobs
grant select, insert, delete on public.saved_jobs to authenticated;
grant select, insert, update, delete on public.saved_jobs to service_role;

-- 3. Storage bucket for CVs
insert into storage.buckets (id, name, public) 
values ('cvs', 'cvs', false)
on conflict (id) do nothing;

-- Storage policies for 'cvs' bucket
-- Candidate can insert their own CV
create policy "Candidate can upload their own CV"
  on storage.objects for insert
  with check (
    bucket_id = 'cvs' 
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Candidate can update their own CV
create policy "Candidate can update their own CV"
  on storage.objects for update
  using (
    bucket_id = 'cvs' 
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Candidate can read their own CV
create policy "Candidate can read their own CV"
  on storage.objects for select
  using (
    bucket_id = 'cvs' 
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Employer can read a CV if the candidate applied to their job
create policy "Employer can read applicant CV"
  on storage.objects for select
  using (
    bucket_id = 'cvs' 
    and auth.role() = 'authenticated'
    and exists (
      select 1 from public.applications a
      join public.jobs j on j.id = a.job_id
      join public.companies c on c.id = j.company_id
      where c.owner_id = auth.uid()
      and (storage.foldername(name))[1] = a.candidate_id::text
    )
  );

-- Admin can read all CVs
create policy "Admin can read all CVs"
  on storage.objects for select
  using (
    bucket_id = 'cvs' 
    and exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'admin'
    )
  );
