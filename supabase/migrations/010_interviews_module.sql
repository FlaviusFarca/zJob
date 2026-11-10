-- ══════════════════════════════════════════════════════════════
-- Migration 010: Interviews Module
-- ══════════════════════════════════════════════════════════════

-- 1. Create interviews table
create table public.interviews (
  id              uuid primary key default gen_random_uuid(),
  application_id  uuid not null references public.applications(id) on delete cascade,
  employer_id     uuid not null references public.profiles(id) on delete cascade,
  candidate_id    uuid not null references public.profiles(id) on delete cascade,
  scheduled_at    timestamptz not null,
  meeting_link    text,
  message         text,
  status          text not null default 'propus' check (status in ('propus', 'acceptat', 'respins', 'anulat')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- Index for faster queries
create index idx_interviews_application on public.interviews(application_id);
create index idx_interviews_employer on public.interviews(employer_id);
create index idx_interviews_candidate on public.interviews(candidate_id);

alter table public.interviews enable row level security;

-- 2. RLS Policies

-- Employers can read their own interviews
create policy "Employers can read own interviews"
  on public.interviews for select
  using (employer_id = auth.uid());

-- Employers can insert interviews
create policy "Employers can insert interviews"
  on public.interviews for insert
  with check (employer_id = auth.uid());

-- Employers can update their own interviews (e.g. to cancel)
create policy "Employers can update own interviews"
  on public.interviews for update
  using (employer_id = auth.uid());

-- Candidates can read their own interviews
create policy "Candidates can read own interviews"
  on public.interviews for select
  using (candidate_id = auth.uid());

-- Candidates can update their own interviews (e.g. to accept/reject)
create policy "Candidates can update own interviews"
  on public.interviews for update
  using (candidate_id = auth.uid());

-- Admin can read all interviews
create policy "Admin can read all interviews"
  on public.interviews for select
  using ( public.is_admin() );

-- 3. Notification Triggers

-- Trigger on INSERT (Interview Proposed)
create or replace function public.notify_candidate_on_interview_proposal()
returns trigger as $$
begin
  insert into public.notifications (user_id, title, message, link)
  values (
    NEW.candidate_id,
    'Interviu Propus 🗓️',
    'Un angajator a propus un interviu pentru data de ' || to_char(NEW.scheduled_at at time zone 'UTC', 'DD/MM/YYYY HH24:MI') || '.',
    '/applications'
  );
  return NEW;
end;
$$ language plpgsql security definer;

create trigger trigger_notify_interview_insert
  after insert on public.interviews
  for each row
  execute function public.notify_candidate_on_interview_proposal();

-- Trigger on UPDATE (Interview Accepted/Rejected)
create or replace function public.notify_employer_on_interview_response()
returns trigger as $$
begin
  if NEW.status IS DISTINCT FROM OLD.status and NEW.status in ('acceptat', 'respins') then
    insert into public.notifications (user_id, title, message, link)
    values (
      NEW.employer_id,
      'Răspuns Interviu 📬',
      'Candidatul a ' || NEW.status || ' propunerea de interviu.',
      '/dashboard/jobs'
    );
  end if;
  return NEW;
end;
$$ language plpgsql security definer;

create trigger trigger_notify_interview_update
  after update on public.interviews
  for each row
  execute function public.notify_employer_on_interview_response();
