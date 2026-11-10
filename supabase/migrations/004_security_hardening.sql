-- ==============================================================================
-- 004_security_hardening.sql
-- Security patches for Privilege Escalation and Status Forging Vulnerabilities
-- ==============================================================================

-- ────────────────────────────────────────────────────────────
-- 1. PREVENT ROLE ESCALATION (profiles table)
-- ────────────────────────────────────────────────────────────
-- This trigger blocks standard users from updating their own 'role' column.

CREATE OR REPLACE FUNCTION public.prevent_role_update()
RETURNS trigger AS $$
BEGIN
  -- Daca rolul a fost modificat
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    -- Verificam daca utilizatorul care face modificarea este admin
    IF NOT public.is_admin() THEN
      RAISE EXCEPTION 'Securitate: Nu ai permisiunea de a modifica rolul contului.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Stergem trigger-ul daca exista, apoi il cream
DROP TRIGGER IF EXISTS enforce_role_integrity ON public.profiles;
CREATE TRIGGER enforce_role_integrity
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_role_update();


-- ────────────────────────────────────────────────────────────
-- 2. PREVENT STATUS FORGING FOR COMPANIES (companies table)
-- ────────────────────────────────────────────────────────────
-- This trigger forces any new company inserted by a non-admin to 'pending' status.

CREATE OR REPLACE FUNCTION public.force_company_pending()
RETURNS trigger AS $$
BEGIN
  -- Daca nu e admin, il obligam sa astepte verificarea
  IF NOT public.is_admin() THEN
    NEW.status = 'pending';
    NEW.verified_by = NULL;
    NEW.verified_at = NULL;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS enforce_company_pending ON public.companies;
CREATE TRIGGER enforce_company_pending
  BEFORE INSERT ON public.companies
  FOR EACH ROW
  EXECUTE FUNCTION public.force_company_pending();


-- ────────────────────────────────────────────────────────────
-- 3. PREVENT STATUS FORGING FOR APPLICATIONS (applications table)
-- ────────────────────────────────────────────────────────────
-- This trigger forces any new application to 'noua' status.

CREATE OR REPLACE FUNCTION public.force_application_new()
RETURNS trigger AS $$
BEGIN
  NEW.status = 'noua';
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS enforce_application_new ON public.applications;
CREATE TRIGGER enforce_application_new
  BEFORE INSERT ON public.applications
  FOR EACH ROW
  EXECUTE FUNCTION public.force_application_new();


-- ────────────────────────────────────────────────────────────
-- 4. PREVENT JOB HIJACKING (jobs table)
-- ────────────────────────────────────────────────────────────
-- Fixes the update policy to include a WITH CHECK clause so employers 
-- cannot transfer jobs to companies they don't own.

DROP POLICY IF EXISTS "Employers can update own jobs" ON public.jobs;

CREATE POLICY "Employers can update own jobs"
  ON public.jobs FOR UPDATE
  USING (
    exists (
      select 1 from public.companies c
      where c.id = company_id and c.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    exists (
      select 1 from public.companies c
      where c.id = company_id and c.owner_id = auth.uid()
    )
  );

-- Notificam ca securizarea a fost aplicata cu succes
DO $$
BEGIN
  RAISE NOTICE 'Security Patch 004 aplicat cu succes!';
END
$$;
