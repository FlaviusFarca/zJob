-- Add explicit work arrangements and structured job details.
alter table public.jobs
  add column work_mode text not null default 'on-site',
  add column responsibilities text not null default '',
  add column requirements text not null default '',
  add column benefits text not null default '';

update public.jobs
set work_mode = case when is_remote then 'remote' else 'on-site' end;

alter table public.jobs
  add constraint jobs_work_mode_check
  check (work_mode in ('on-site', 'hybrid', 'remote'));

alter table public.jobs alter column country drop not null;

create index jobs_work_mode_location_idx
  on public.jobs (work_mode, country, city)
  where status = 'activ';
