-- ═══════════════════════════════════════════════════════════════
-- Migration 018: Company profile fields on profiles table
-- ═══════════════════════════════════════════════════════════════

-- 1. Add company-related columns to profiles
alter table public.profiles
  add column if not exists company_name text,
  add column if not exists company_website text,
  add column if not exists company_size text,
  add column if not exists company_industry text,
  add column if not exists company_location text,
  add column if not exists company_profile_complete boolean not null default false;

-- 2. Update trigger to save company fields from signup metadata
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, first_name, last_name, role,
                               company_name, company_website, company_size,
                               company_industry, company_location,
                               company_profile_complete)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'first_name', ''),
    coalesce(new.raw_user_meta_data->>'last_name', ''),
    case
      when new.raw_user_meta_data->>'role' in ('candidat', 'angajator')
        then new.raw_user_meta_data->>'role'
      else 'candidat'
    end,
    new.raw_user_meta_data->>'company_name',
    new.raw_user_meta_data->>'company_website',
    new.raw_user_meta_data->>'company_size',
    new.raw_user_meta_data->>'company_industry',
    new.raw_user_meta_data->>'company_location',
    case
      when new.raw_user_meta_data->>'role' = 'angajator' then false
      else true
    end
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

-- 3. Grant access to new columns
grant select, update on public.profiles to authenticated;
grant select on public.profiles to anon;
