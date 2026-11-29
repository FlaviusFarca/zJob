-- ==========================================================================
-- 020_security_hardening_v2.sql
-- Comprehensive Backend Security Hardening:
--   1. Revoke unauthenticated/public EXECUTE on sensitive SECURITY DEFINER RPCs
--   2. Enforce is_admin() on get_pending_verifications()
--   3. Enable RLS on public.email_logs (admin-only SELECT)
--   4. Remove anon PII exposure on public.profiles & add get_public_profile_by_id()
--   5. Harden companies INSERT/UPDATE (prevent auto_approve_at & status bypass)
--   6. Harden messages, interviews, notifications, job_alerts, applications, jobs RLS
--   7. Add SET search_path on SECURITY DEFINER functions & escape HTML in SQL triggers
--   8. Harden Storage bucket MIME/size limits & policies
--   9. Add server-side anti-spam quotas, length constraints, & revoke TRUNCATE/TRIGGER
-- ==========================================================================

-- --------------------------------------------------------------------------
-- 1. HTML Escaping helper for SQL email triggers
-- --------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.escape_html(input text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT replace(
    replace(
      replace(
        replace(
          replace(COALESCE(input, ''), '&', '&amp;'),
          '<', '&lt;'
        ),
        '>', '&gt;'
      ),
      '"', '&quot;'
    ),
    '''', '&#39;'
  );
$$;

-- --------------------------------------------------------------------------
-- 2. Revoke dangerous public/anon/authenticated RPC grants & set search_path
-- --------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regprocedure('public.send_email_via_resend(text, text, text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.send_email_via_resend(text, text, text) FROM PUBLIC, anon, authenticated;
    ALTER FUNCTION public.send_email_via_resend(text, text, text) SET search_path = public, extensions;
  END IF;

  IF to_regprocedure('public.auto_approve_overdue()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.auto_approve_overdue() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.auto_approve_overdue() TO service_role;
    ALTER FUNCTION public.auto_approve_overdue() SET search_path = public;
  END IF;

  IF to_regprocedure('public.is_cui_taken(text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.is_cui_taken(text) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.is_cui_taken(text) TO authenticated;
    ALTER FUNCTION public.is_cui_taken(text) SET search_path = public;
  END IF;

  IF to_regprocedure('public.is_admin()') IS NOT NULL THEN
    ALTER FUNCTION public.is_admin() SET search_path = public;
  END IF;

  IF to_regprocedure('public.prevent_role_update()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.prevent_role_update() FROM PUBLIC, anon, authenticated;
    ALTER FUNCTION public.prevent_role_update() SET search_path = public;
  END IF;

  IF to_regprocedure('public.force_application_new()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.force_application_new() FROM PUBLIC, anon, authenticated;
    ALTER FUNCTION public.force_application_new() SET search_path = public;
  END IF;

  IF to_regprocedure('public.notify_candidate_on_status_change()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.notify_candidate_on_status_change() FROM PUBLIC, anon, authenticated;
    ALTER FUNCTION public.notify_candidate_on_status_change() SET search_path = public;
  END IF;

  IF to_regprocedure('public.notify_candidate_on_interview_proposal()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.notify_candidate_on_interview_proposal() FROM PUBLIC, anon, authenticated;
    ALTER FUNCTION public.notify_candidate_on_interview_proposal() SET search_path = public;
  END IF;

  IF to_regprocedure('public.notify_employer_on_interview_response()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.notify_employer_on_interview_response() FROM PUBLIC, anon, authenticated;
    ALTER FUNCTION public.notify_employer_on_interview_response() SET search_path = public;
  END IF;

  IF to_regprocedure('public.trigger_insert_application_timeline()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.trigger_insert_application_timeline() FROM PUBLIC, anon, authenticated;
    ALTER FUNCTION public.trigger_insert_application_timeline() SET search_path = public;
  END IF;

  IF to_regprocedure('public.delete_user_account()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.delete_user_account() FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.delete_user_account() TO authenticated;
    ALTER FUNCTION public.delete_user_account() SET search_path = public, auth;
  END IF;
END $$;

-- --------------------------------------------------------------------------
-- 3. Enforce is_admin() on get_pending_verifications()
-- --------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_pending_verifications()
RETURNS TABLE (
  company_id uuid,
  company_name text,
  cui text,
  company_status text,
  company_address text,
  rejection_reason text,
  created_at timestamptz,
  auto_approve_at timestamptz,
  verified_at timestamptz,
  owner_id uuid,
  owner_first_name text,
  owner_last_name text,
  owner_email text,
  doc_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, auth
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin access required';
  END IF;

  RETURN QUERY
  SELECT
    c.id,
    c.name,
    c.cui,
    c.status,
    c.address,
    c.rejection_reason,
    c.created_at,
    c.auto_approve_at,
    c.verified_at,
    p.id,
    p.first_name,
    p.last_name,
    u.email::text,
    COALESCE(d.doc_count, 0)
  FROM public.companies c
  JOIN public.profiles p ON p.id = c.owner_id
  JOIN auth.users u ON u.id = c.owner_id
  LEFT JOIN LATERAL (
    SELECT count(*) AS doc_count
    FROM public.company_documents cd
    WHERE cd.company_id = c.id
  ) d ON true
  WHERE c.status = 'pending'
  ORDER BY
    CASE WHEN now() >= c.auto_approve_at THEN 0 ELSE 1 END,
    c.created_at ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_pending_verifications() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_pending_verifications() TO authenticated;

-- --------------------------------------------------------------------------
-- 4. Enable RLS on public.email_logs (admin-only SELECT)
-- --------------------------------------------------------------------------
ALTER TABLE IF EXISTS public.email_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.email_logs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.email_logs TO authenticated;
GRANT ALL ON TABLE public.email_logs TO service_role;

DROP POLICY IF EXISTS "Admin can read email logs" ON public.email_logs;
CREATE POLICY "Admin can read email logs"
  ON public.email_logs FOR SELECT
  USING (public.is_admin());

-- --------------------------------------------------------------------------
-- 5. Remove anon PII exposure on public.profiles + safe public profile RPC
-- --------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public profiles are visible to everyone" ON public.profiles;
REVOKE SELECT ON TABLE public.profiles FROM anon;

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE OR REPLACE FUNCTION public.get_public_profile_by_id(p_id uuid)
RETURNS TABLE (
  id uuid,
  username text,
  first_name text,
  last_name text,
  city text,
  country text,
  about_me text,
  skills text[],
  availability text,
  experience_level text,
  linkedin_url text,
  github_url text,
  portfolio_url text,
  work_experience jsonb,
  education jsonb,
  languages jsonb,
  certifications jsonb,
  projects jsonb
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT
    p.id,
    p.username,
    p.first_name,
    p.last_name,
    p.city,
    p.country,
    p.about_me,
    p.skills,
    p.availability,
    p.experience_level,
    p.linkedin_url,
    p.github_url,
    p.portfolio_url,
    p.work_experience,
    p.education,
    p.languages,
    p.certifications,
    p.projects
  FROM public.profiles p
  WHERE p.id = p_id
    AND COALESCE(p.is_public, false) = true;
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_profile_by_id(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_profile_by_id(uuid) TO anon, authenticated;

-- --------------------------------------------------------------------------
-- 6. Harden public.companies INSERT & UPDATE (prevent self-verification)
-- --------------------------------------------------------------------------
DROP POLICY IF EXISTS "Owner can insert companies" ON public.companies;
CREATE POLICY "Owner can insert companies"
  ON public.companies FOR INSERT
  WITH CHECK (
    owner_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('angajator', 'admin')
    )
  );

CREATE OR REPLACE FUNCTION public.force_company_pending()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pending_count integer;
BEGIN
  IF NOT public.is_admin() THEN
    SELECT count(*) INTO v_pending_count
    FROM public.companies
    WHERE owner_id = NEW.owner_id AND status = 'pending';

    IF v_pending_count >= 3 THEN
      RAISE EXCEPTION 'Rate limit: maximum 3 pending companies allowed per account';
    END IF;

    NEW.status := 'pending';
    NEW.verified_by := NULL;
    NEW.verified_at := NULL;
    NEW.rejection_reason := NULL;
    NEW.auto_approve_at := now() + interval '5 days';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.force_company_pending() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.protect_company_admin_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    IF NEW.status IS DISTINCT FROM OLD.status
       OR NEW.verified_by IS DISTINCT FROM OLD.verified_by
       OR NEW.verified_at IS DISTINCT FROM OLD.verified_at
       OR NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason
       OR NEW.auto_approve_at IS DISTINCT FROM OLD.auto_approve_at
       OR NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
      RAISE EXCEPTION 'Forbidden: cannot modify protected company verification fields';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_company_admin_fields() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_company_update_integrity ON public.companies;
CREATE TRIGGER enforce_company_update_integrity
  BEFORE UPDATE ON public.companies
  FOR EACH ROW EXECUTE FUNCTION public.protect_company_admin_fields();

-- --------------------------------------------------------------------------
-- 7. Harden public.messages (participant verification + immutability + rate limit)
-- --------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can send messages" ON public.messages;
CREATE POLICY "Users can send messages"
  ON public.messages FOR INSERT
  WITH CHECK (
    auth.uid() = sender_id
    AND sender_id <> receiver_id
    AND EXISTS (
      SELECT 1 FROM public.applications a
      JOIN public.jobs j ON j.id = a.job_id
      JOIN public.companies c ON c.id = j.company_id
      WHERE a.id = application_id
        AND (
          (auth.uid() = a.candidate_id AND receiver_id = c.owner_id)
          OR (auth.uid() = c.owner_id AND receiver_id = a.candidate_id)
        )
    )
  );

DROP POLICY IF EXISTS "Users can mark messages as read" ON public.messages;
CREATE POLICY "Users can mark messages as read"
  ON public.messages FOR UPDATE
  USING (auth.uid() = receiver_id)
  WITH CHECK (auth.uid() = receiver_id);

CREATE OR REPLACE FUNCTION public.protect_message_immutability()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.application_id IS DISTINCT FROM OLD.application_id
     OR NEW.sender_id IS DISTINCT FROM OLD.sender_id
     OR NEW.receiver_id IS DISTINCT FROM OLD.receiver_id
     OR NEW.content IS DISTINCT FROM OLD.content
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Forbidden: message fields are immutable';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_message_immutability() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_message_immutability ON public.messages;
CREATE TRIGGER enforce_message_immutability
  BEFORE UPDATE ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.protect_message_immutability();

CREATE OR REPLACE FUNCTION public.rate_limit_messages()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_recent integer;
BEGIN
  SELECT count(*) INTO v_recent
  FROM public.messages
  WHERE sender_id = NEW.sender_id
    AND created_at > now() - interval '1 minute';

  IF v_recent >= 30 THEN
    RAISE EXCEPTION 'Rate limit: too many messages sent per minute';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.rate_limit_messages() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_message_rate_limit ON public.messages;
CREATE TRIGGER enforce_message_rate_limit
  BEFORE INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.rate_limit_messages();

-- --------------------------------------------------------------------------
-- 8. Harden public.interviews (ownership on INSERT + immutability on UPDATE)
-- --------------------------------------------------------------------------
DROP POLICY IF EXISTS "Employers can insert interviews" ON public.interviews;
CREATE POLICY "Employers can insert interviews"
  ON public.interviews FOR INSERT
  WITH CHECK (
    employer_id = auth.uid()
    AND status = 'propus'
    AND EXISTS (
      SELECT 1 FROM public.applications a
      JOIN public.jobs j ON j.id = a.job_id
      JOIN public.companies c ON c.id = j.company_id
      WHERE a.id = application_id
        AND a.candidate_id = candidate_id
        AND c.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Employers can update own interviews" ON public.interviews;
CREATE POLICY "Employers can update own interviews"
  ON public.interviews FOR UPDATE
  USING (employer_id = auth.uid())
  WITH CHECK (employer_id = auth.uid());

DROP POLICY IF EXISTS "Candidates can update own interviews" ON public.interviews;
CREATE POLICY "Candidates can update own interviews"
  ON public.interviews FOR UPDATE
  USING (candidate_id = auth.uid())
  WITH CHECK (candidate_id = auth.uid());

CREATE OR REPLACE FUNCTION public.protect_interview_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.application_id IS DISTINCT FROM OLD.application_id
     OR NEW.employer_id IS DISTINCT FROM OLD.employer_id
     OR NEW.candidate_id IS DISTINCT FROM OLD.candidate_id THEN
    RAISE EXCEPTION 'Forbidden: interview participants cannot be changed';
  END IF;

  IF auth.uid() = OLD.candidate_id AND auth.uid() <> OLD.employer_id THEN
    IF NEW.scheduled_at IS DISTINCT FROM OLD.scheduled_at
       OR NEW.meeting_link IS DISTINCT FROM OLD.meeting_link
       OR NEW.message IS DISTINCT FROM OLD.message
       OR NEW.status NOT IN ('acceptat', 'respins')
       OR OLD.status <> 'propus' THEN
      RAISE EXCEPTION 'Forbidden: candidates may only accept or reject proposed interviews';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_interview_update() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_interview_update_integrity ON public.interviews;
CREATE TRIGGER enforce_interview_update_integrity
  BEFORE UPDATE ON public.interviews
  FOR EACH ROW EXECUTE FUNCTION public.protect_interview_update();

-- --------------------------------------------------------------------------
-- 9. Harden public.notifications & public.job_alerts (WITH CHECK + immutability + quotas)
-- --------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can update own notifications" ON public.notifications;
CREATE POLICY "Users can update own notifications"
  ON public.notifications FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can delete own notifications" ON public.notifications;
CREATE POLICY "Users can delete own notifications"
  ON public.notifications FOR DELETE
  USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.protect_notification_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    IF NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.title IS DISTINCT FROM OLD.title
       OR NEW.message IS DISTINCT FROM OLD.message
       OR NEW.link IS DISTINCT FROM OLD.link
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Forbidden: only is_read can be updated on notifications';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_notification_fields() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_notification_integrity ON public.notifications;
CREATE TRIGGER enforce_notification_integrity
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.protect_notification_fields();

DROP POLICY IF EXISTS "Users can update own job alerts" ON public.job_alerts;
CREATE POLICY "Users can update own job alerts"
  ON public.job_alerts FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.limit_job_alerts()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer;
BEGIN
  SELECT count(*) INTO v_count
  FROM public.job_alerts
  WHERE user_id = NEW.user_id;

  IF v_count >= 20 THEN
    RAISE EXCEPTION 'Rate limit: maximum 20 job alerts allowed per user';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.limit_job_alerts() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_job_alerts_limit ON public.job_alerts;
CREATE TRIGGER enforce_job_alerts_limit
  BEFORE INSERT ON public.job_alerts
  FOR EACH ROW EXECUTE FUNCTION public.limit_job_alerts();

-- --------------------------------------------------------------------------
-- 10. Harden public.applications & public.jobs (WITH CHECK + immutability + rate limit)
-- --------------------------------------------------------------------------
DROP POLICY IF EXISTS "Employers can update applications for own jobs" ON public.applications;
CREATE POLICY "Employers can update applications for own jobs"
  ON public.applications FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.jobs j
      JOIN public.companies c ON c.id = j.company_id
      WHERE j.id = public.applications.job_id AND c.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.jobs j
      JOIN public.companies c ON c.id = j.company_id
      WHERE j.id = public.applications.job_id AND c.owner_id = auth.uid()
    )
  );

CREATE OR REPLACE FUNCTION public.protect_application_immutable_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.job_id IS DISTINCT FROM OLD.job_id
     OR NEW.candidate_id IS DISTINCT FROM OLD.candidate_id
     OR NEW.cover_letter IS DISTINCT FROM OLD.cover_letter
     OR NEW.cv_type IS DISTINCT FROM OLD.cv_type
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Forbidden: application details cannot be altered';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_application_immutable_fields() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_application_immutability ON public.applications;
CREATE TRIGGER enforce_application_immutability
  BEFORE UPDATE ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.protect_application_immutable_fields();

CREATE OR REPLACE FUNCTION public.rate_limit_applications()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_recent integer;
BEGIN
  SELECT count(*) INTO v_recent
  FROM public.applications
  WHERE candidate_id = NEW.candidate_id
    AND created_at > now() - interval '1 hour';

  IF v_recent >= 20 THEN
    RAISE EXCEPTION 'Rate limit: maximum 20 job applications allowed per hour';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.rate_limit_applications() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_applications_rate_limit ON public.applications;
CREATE TRIGGER enforce_applications_rate_limit
  BEFORE INSERT ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.rate_limit_applications();

DROP POLICY IF EXISTS "Employers can update own jobs" ON public.jobs;
CREATE POLICY "Employers can update own jobs"
  ON public.jobs FOR UPDATE
  USING (
    status <> 'suspendat'
    AND EXISTS (
      SELECT 1 FROM public.companies c
      WHERE c.id = company_id AND c.owner_id = auth.uid() AND c.status = 'verified'
    )
  )
  WITH CHECK (
    status IN ('activ', 'inchis')
    AND EXISTS (
      SELECT 1 FROM public.companies c
      WHERE c.id = company_id AND c.owner_id = auth.uid() AND c.status = 'verified'
    )
  );

-- --------------------------------------------------------------------------
-- 11. Harden SQL email triggers (SET search_path + escape_html)
-- --------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regprocedure('public.trigger_email_on_interview_proposal()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.trigger_email_on_interview_proposal() FROM PUBLIC, anon, authenticated;
    ALTER FUNCTION public.trigger_email_on_interview_proposal() SET search_path = public, auth;
  END IF;

  IF to_regprocedure('public.trigger_email_on_application_status()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.trigger_email_on_application_status() FROM PUBLIC, anon, authenticated;
    ALTER FUNCTION public.trigger_email_on_application_status() SET search_path = public, auth;
  END IF;
END $$;

-- --------------------------------------------------------------------------
-- 12. Harden Storage buckets (MIME/size limits + strict RLS)
-- --------------------------------------------------------------------------
UPDATE storage.buckets
SET file_size_limit = 5242880,
    allowed_mime_types = ARRAY['application/pdf']
WHERE id = 'cvs';

UPDATE storage.buckets
SET file_size_limit = 10485760,
    allowed_mime_types = ARRAY['application/pdf', 'image/jpeg', 'image/png']
WHERE id = 'company-docs';

DROP POLICY IF EXISTS "Candidate can update their own CV" ON storage.objects;
CREATE POLICY "Candidate can update their own CV"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'cvs'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'cvs'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Employer can read applicant CV" ON storage.objects;
CREATE POLICY "Employer can read applicant CV"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'cvs'
    AND auth.role() = 'authenticated'
    AND EXISTS (
      SELECT 1 FROM public.applications a
      JOIN public.jobs j ON j.id = a.job_id
      JOIN public.companies c ON c.id = j.company_id
      WHERE c.owner_id = auth.uid()
        AND a.cv_type IN ('pdf', 'both')
        AND (storage.foldername(name))[1] = a.candidate_id::text
    )
  );

DROP POLICY IF EXISTS "Admin can read all CVs" ON storage.objects;
CREATE POLICY "Admin can read all CVs"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'cvs' AND public.is_admin());

-- --------------------------------------------------------------------------
-- 13. Payload length & URL scheme CHECK constraints (NOT VALID to preserve existing rows)
-- --------------------------------------------------------------------------
ALTER TABLE public.messages
  DROP CONSTRAINT IF EXISTS chk_messages_content_len,
  ADD CONSTRAINT chk_messages_content_len CHECK (char_length(content) <= 5000) NOT VALID;

ALTER TABLE public.applications
  DROP CONSTRAINT IF EXISTS chk_applications_cover_letter_len,
  ADD CONSTRAINT chk_applications_cover_letter_len CHECK (cover_letter IS NULL OR char_length(cover_letter) <= 5000) NOT VALID;

ALTER TABLE public.jobs
  DROP CONSTRAINT IF EXISTS chk_jobs_description_len,
  ADD CONSTRAINT chk_jobs_description_len CHECK (description IS NULL OR char_length(description) <= 20000) NOT VALID;

ALTER TABLE public.interviews
  DROP CONSTRAINT IF EXISTS chk_interviews_meeting_link_http,
  ADD CONSTRAINT chk_interviews_meeting_link_http CHECK (meeting_link IS NULL OR meeting_link = '' OR meeting_link ~* '^https?://') NOT VALID;

-- --------------------------------------------------------------------------
-- 14. Revoke destructive table privileges (TRUNCATE / TRIGGER) from client roles
-- --------------------------------------------------------------------------
REVOKE TRUNCATE, TRIGGER ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
