-- ══════════════════════════════════════════════════════════════
-- Migration 001: Full schema — profiles, companies, documents
-- ══════════════════════════════════════════════════════════════

-- ────────────────────────────────────────────────────────────
-- 1. PROFILES
-- ────────────────────────────────────────────────────────────

create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  first_name  text,
  last_name   text,
  role        text not null default 'candidat'
              check (role in ('candidat', 'angajator', 'admin')),
  created_at  timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Users can read their own profile
create policy "Users can read own profile"
  on public.profiles for select
  using (auth.uid() = id);

-- Users can update their own profile
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

create or replace function public.is_admin()
returns boolean
language sql security definer stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Admin can read all profiles
create policy "Admin can read all profiles"
  on public.profiles for select
  using ( public.is_admin() );

-- ────────────────────────────────────────────────────────────
-- 2. COMPANIES
-- ────────────────────────────────────────────────────────────

create table public.companies (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid not null references public.profiles(id) on delete cascade,
  cui               text unique not null,
  name              text not null,
  address           text,
  status            text not null default 'pending'
                    check (status in ('pending', 'verified', 'rejected', 'suspended')),
  rejection_reason  text,
  verified_by       uuid references public.profiles(id),
  created_at        timestamptz not null default now(),
  verified_at       timestamptz,
  auto_approve_at   timestamptz not null default (now() + interval '5 days')
);

alter table public.companies enable row level security;

-- Owner can read their own companies
create policy "Owner can read own companies"
  on public.companies for select
  using (owner_id = auth.uid());

-- Owner can insert (create new company claim)
create policy "Owner can insert companies"
  on public.companies for insert
  with check (owner_id = auth.uid());

-- Admin can read all companies
create policy "Admin can read all companies"
  on public.companies for select
  using ( public.is_admin() );

-- Admin can update all companies
create policy "Admin can update all companies"
  on public.companies for update
  using ( public.is_admin() );

-- ────────────────────────────────────────────────────────────
-- 3. COMPANY DOCUMENTS
-- ────────────────────────────────────────────────────────────

create table public.company_documents (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null references public.companies(id) on delete cascade,
  file_url    text not null,
  file_name   text not null,
  doc_type    text not null default 'altul'
              check (doc_type in ('certificat_inregistrare', 'certificat_constatator', 'imputernicire', 'altul')),
  uploaded_at timestamptz not null default now()
);

alter table public.company_documents enable row level security;

-- Owner of parent company can read documents
create policy "Owner can read own company documents"
  on public.company_documents for select
  using (
    exists (
      select 1 from public.companies c
      where c.id = company_id and c.owner_id = auth.uid()
    )
  );

-- Owner of parent company can insert documents
create policy "Owner can insert own company documents"
  on public.company_documents for insert
  with check (
    exists (
      select 1 from public.companies c
      where c.id = company_id and c.owner_id = auth.uid()
    )
  );

-- Admin can read all documents
create policy "Admin can read all company documents"
  on public.company_documents for select
  using ( public.is_admin() );

-- ────────────────────────────────────────────────────────────
-- 4. TRIGGER: auto-create profile on signup
-- ────────────────────────────────────────────────────────────

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
as $$
begin
  insert into public.profiles (id, first_name, last_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'first_name', ''),
    coalesce(new.raw_user_meta_data->>'last_name',  ''),
    case
      when new.raw_user_meta_data->>'role' in ('candidat', 'angajator')
        then new.raw_user_meta_data->>'role'
      else 'candidat'
    end
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ────────────────────────────────────────────────────────────
-- 5. RPC FUNCTIONS
-- ────────────────────────────────────────────────────────────

-- 5a. Check if a CUI is already taken
create or replace function public.is_cui_taken(p_cui text)
returns boolean
language sql security definer stable
as $$
  select exists (
    select 1 from public.companies
    where cui = p_cui
  );
$$;

-- 5b. Auto-approve overdue companies
create or replace function public.auto_approve_overdue()
returns void
language plpgsql security definer
as $$
begin
  update public.companies
  set    status      = 'verified',
         verified_at = now()
  where  status = 'pending'
    and  now() >= auto_approve_at;
end;
$$;

-- 5c. Get pending verifications for admin panel
create or replace function public.get_pending_verifications()
returns table (
  company_id        uuid,
  company_name      text,
  cui               text,
  company_status    text,
  company_address   text,
  rejection_reason  text,
  created_at        timestamptz,
  auto_approve_at   timestamptz,
  verified_at       timestamptz,
  owner_id          uuid,
  owner_first_name  text,
  owner_last_name   text,
  owner_email       text,
  doc_count         bigint
)
language sql security definer stable
as $$
  select
    c.id              as company_id,
    c.name            as company_name,
    c.cui,
    c.status          as company_status,
    c.address         as company_address,
    c.rejection_reason,
    c.created_at,
    c.auto_approve_at,
    c.verified_at,
    p.id              as owner_id,
    p.first_name      as owner_first_name,
    p.last_name       as owner_last_name,
    u.email           as owner_email,
    coalesce(d.doc_count, 0) as doc_count
  from public.companies c
  join public.profiles  p on p.id = c.owner_id
  join auth.users       u on u.id = c.owner_id
  left join lateral (
    select count(*) as doc_count
    from public.company_documents cd
    where cd.company_id = c.id
  ) d on true
  where c.status = 'pending'
  order by
    case when now() >= c.auto_approve_at then 0 else 1 end,
    c.created_at asc;
$$;

-- ────────────────────────────────────────────────────────────
-- 6. STORAGE BUCKET: company-docs
-- ────────────────────────────────────────────────────────────

insert into storage.buckets (id, name, public)
values ('company-docs', 'company-docs', false)
on conflict (id) do nothing;

-- Authenticated users can upload to their own path: company-docs/{user_id}/*
create policy "Authenticated users can upload own docs"
  on storage.objects for insert
  with check (
    bucket_id = 'company-docs'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Users can read their own uploads
create policy "Users can read own docs"
  on storage.objects for select
  using (
    bucket_id = 'company-docs'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Admin can read all documents in the bucket
create policy "Admin can read all docs"
  on storage.objects for select
  using (
    bucket_id = 'company-docs'
    and public.is_admin()
  );

-- ────────────────────────────────────────────────────────────
-- 7. GRANTS
-- ────────────────────────────────────────────────────────────

-- Profiles
grant select, update on public.profiles to authenticated;
grant select on public.profiles to anon;
grant insert, select, update, delete on public.profiles to service_role;

-- Companies
grant select, insert on public.companies to authenticated;
grant select, insert, update, delete on public.companies to service_role;

-- Company documents
grant select, insert on public.company_documents to authenticated;
grant select, insert, update, delete on public.company_documents to service_role;

-- RPC functions
grant execute on function public.is_cui_taken(text) to anon, authenticated;
grant execute on function public.auto_approve_overdue() to service_role;
grant execute on function public.get_pending_verifications() to authenticated;
