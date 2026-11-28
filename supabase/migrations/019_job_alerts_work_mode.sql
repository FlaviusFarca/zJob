-- Add explicit work_mode preference ('on-site', 'hybrid', 'remote') to job_alerts
alter table public.job_alerts
  add column if not exists work_mode text
  check (work_mode in ('on-site', 'hybrid', 'remote'));

update public.job_alerts
set work_mode = 'remote'
where is_remote = true and work_mode is null;
