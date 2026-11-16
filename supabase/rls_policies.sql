-- ============================================
-- Supabase Row Level Security Policies for zJob
-- Run these in Supabase SQL Editor
-- ============================================

-- 1. Enable RLS on critical tables
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_alerts ENABLE ROW LEVEL SECURITY;

-- ============================================
-- JOBS TABLE POLICIES
-- ============================================

-- Public read access for active jobs
DROP POLICY IF EXISTS "Active jobs are public" ON public.jobs;
CREATE POLICY "Active jobs are public"
  ON public.jobs
  FOR SELECT
  USING (status = 'activ');

-- Employers can read their own jobs (including inactive)
DROP POLICY IF EXISTS "Employers can read own jobs" ON public.jobs;
CREATE POLICY "Employers can read own jobs"
  ON public.jobs
  FOR SELECT
  USING (auth.uid() = employer_id);

-- Employers can create jobs
DROP POLICY IF EXISTS "Employers can create jobs" ON public.jobs;
CREATE POLICY "Employers can create jobs"
  ON public.jobs
  FOR INSERT
  WITH CHECK (auth.uid() = employer_id);

-- Employers can update their own jobs
DROP POLICY IF EXISTS "Employers can update own jobs" ON public.jjobs;
CREATE POLICY "Employers can update own jobs"
  ON public.jobs
  FOR UPDATE
  USING (auth.uid() = employer_id)
  WITH CHECK (auth.uid() = employer_id);

-- Employers can delete their own jobs
DROP POLICY IF EXISTS "Employers can delete own jobs" ON public.jobs;
CREATE POLICY "Employers can delete own jobs"
  ON public.jobs
  FOR DELETE
  USING (auth.uid() = employer_id);

-- ============================================
-- COMPANIES TABLE POLICIES
-- ============================================

DROP POLICY IF EXISTS "Companies are public for approved" ON public.companies;
CREATE POLICY "Companies are public for approved"
  ON public.companies
  FOR SELECT
  USING (status = 'approved');

DROP POLICY IF EXISTS "Employers can read own companies" ON public.companies;
CREATE POLICY "Employers can read own companies"
  ON public.companies
  FOR SELECT
  USING (auth.uid() = owner_id);

DROP POLICY IF EXISTS "Employers can create companies" ON public.companies;
CREATE POLICY "Employers can create companies"
  ON public.companies
  FOR INSERT
  WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS "Employers can update own companies" ON public.companies;
CREATE POLICY "Employers can update own companies"
  ON public.companies
  FOR UPDATE
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

-- ============================================
-- APPLICATIONS TABLE POLICIES
-- ============================================

-- Candidates can read their own applications
DROP POLICY IF EXISTS "Candidates read own applications" ON public.applications;
CREATE POLICY "Candidates read own applications"
  ON public.applications
  FOR SELECT
  USING (auth.uid() = candidate_id);

-- Employers can read applications for their jobs
DROP POLICY IF EXISTS "Employers read applications for own jobs" ON public.applications;
CREATE POLICY "Employers read applications for own jobs"
  ON public.applications
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.jobs j
      WHERE j.id = public.applications.job_id
      AND j.employer_id = auth.uid()
    )
  );

-- Candidates can apply (insert)
DROP POLICY IF EXISTS "Candidates can apply" ON public.applications;
CREATE POLICY "Candidates can apply"
  ON public.applications
  FOR INSERT
  WITH CHECK (auth.uid() = candidate_id);

-- Employers can update application status
DROP POLICY IF EXISTS "Employers update application status" ON public.applications;
CREATE POLICY "Employers update application status"
  ON public.applications
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.jobs j
      WHERE j.id = public.applications.job_id
      AND j.employer_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.jobs j
      WHERE j.id = public.applications.job_id
      AND j.employer_id = auth.uid()
    )
  );

-- ============================================
-- MESSAGES TABLE POLICIES
-- ============================================

DROP POLICY IF EXISTS "Private message access" ON public.messages;
CREATE POLICY "Private message access"
  ON public.messages
  FOR SELECT
  USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

DROP POLICY IF EXISTS "Send messages as authenticated sender" ON public.messages;
CREATE POLICY "Send messages as authenticated sender"
  ON public.messages
  FOR INSERT
  WITH CHECK (auth.uid() = sender_id);

-- ============================================
-- SAVED JOBS TABLE POLICIES
-- ============================================

DROP POLICY IF EXISTS "Users manage own saved jobs" ON public.saved_jobs;
CREATE POLICY "Users manage own saved jobs"
  ON public.saved_jobs
  FOR ALL
  USING (auth.uid() = candidate_id)
  WITH CHECK (auth.uid() = candidate_id);

-- ============================================
-- PROFILES TABLE POLICIES
-- ============================================

DROP POLICY IF EXISTS "Users read own profile" ON public.profiles;
CREATE POLICY "Users read own profile"
  ON public.profiles
  FOR SELECT
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile"
  ON public.profiles
  FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Employers can read candidate profiles for their job applications
DROP POLICY IF EXISTS "Employers read applicant profiles" ON public.profiles;
CREATE POLICY "Employers read applicant profiles"
  ON public.profiles
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.applications a
      JOIN public.jobs j ON j.id = a.job_id
      WHERE a.candidate_id = public.profiles.id
      AND j.employer_id = auth.uid()
    )
  );

-- ============================================
-- JOB ALERTS TABLE POLICIES
-- ============================================

DROP POLICY IF EXISTS "Users manage own job alerts" ON public.job_alerts;
CREATE POLICY "Users manage own job alerts"
  ON public.job_alerts
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ============================================
-- PUBLIC PROFILE ACCESS (via RPC)
-- ============================================

-- The public profile is accessed via the get_public_profile RPC function
-- which enforces is_public = true and excludes sensitive fields
-- No direct table access for anonymous users

-- ============================================
-- STORAGE BUCKETS POLICIES (if using Supabase Storage)
-- ============================================

-- Resumes/CVs bucket - private per user
-- CREATE POLICY "Users manage own CVs" ON storage.objects
-- FOR ALL USING (bucket_id = 'cvs' AND auth.uid()::text = (storage.foldername(name))[1])

-- Company logos - public read, owner write
-- CREATE POLICY "Logos public read" ON storage.objects
-- FOR SELECT USING (bucket_id = 'logos');
-- CREATE POLICY "Employers manage own logos" ON storage.objects
-- FOR ALL USING (bucket_id = 'logos' AND auth.uid()::text = (storage.foldername(name))[1]);

-- ============================================
-- GRANTS
-- ============================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.jobs TO anon;
GRANT SELECT ON public.companies TO anon;
GRANT EXECUTE ON FUNCTION public.get_public_profile(text) TO anon;
GRANT ALL ON public.jobs TO authenticated;
GRANT ALL ON public.companies TO authenticated;
GRANT ALL ON public.applications TO authenticated;
GRANT ALL ON public.messages TO authenticated;
GRANT ALL ON public.saved_jobs TO authenticated;
GRANT ALL ON public.profiles TO authenticated;
GRANT ALL ON public.job_alerts TO authenticated;
GRANT ALL ON public.job_alerts TO service_role;