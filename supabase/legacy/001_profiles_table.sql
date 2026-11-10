-- ══════════════════════════════════════════════════════════════
-- Migration 001: profiles table + CUI uniqueness enforcement
-- ══════════════════════════════════════════════════════════════

-- 1. Profiles table — created automatically on signup via trigger
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  first_name  text,
  last_name   text,
  role        text not null default 'candidat' check (role in ('candidat', 'angajator')),
  company_cui text unique,          -- NULL for candidat; unique for angajator
  company_name text,
  company_address text,
  created_at  timestamptz not null default now()
);

-- RLS: each user sees only their own row
alter table public.profiles enable row level security;

create policy "Users can read own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- 2. Trigger: auto-create a profile row when a new user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
as $$
begin
  insert into public.profiles (
    id, first_name, last_name, role,
    company_cui, company_name, company_address
  ) values (
    new.id,
    coalesce(new.raw_user_meta_data->>'first_name', ''),
    coalesce(new.raw_user_meta_data->>'last_name', ''),
    case
      when new.raw_user_meta_data->>'role' in ('candidat', 'angajator')
        then new.raw_user_meta_data->>'role'
      else 'candidat'
    end,
    new.raw_user_meta_data->>'company_cui',
    new.raw_user_meta_data->>'company_name',
    new.raw_user_meta_data->>'company_address'
  );
  return new;
end;
$$;

-- Drop existing trigger if any, then create
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- 3. RPC function: check if a CUI is already taken (callable by anon/authenticated)
create or replace function public.is_cui_taken(p_cui text)
returns boolean
language sql security definer stable
as $$
  select exists (
    select 1 from public.profiles
    where company_cui = p_cui
  );
$$;

-- Grant execute to anon and authenticated so the frontend can call it
grant execute on function public.is_cui_taken(text) to anon, authenticated;
-- Grant the trigger function access to insert into profiles
grant insert on public.profiles to service_role;
