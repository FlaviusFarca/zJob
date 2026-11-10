-- ==============================================================================
-- 013_email_notifications.sql
-- Infrastructura de email (pg_net) si Triggere pentru interviuri/aplicatii
-- ==============================================================================

-- 1. Activam extensia pg_net (trebuie rulat ca superuser)
CREATE EXTENSION IF NOT EXISTS "pg_net" WITH SCHEMA extensions;

-- 2. Tabela de loguri pentru emailuri (foarte utila pt debugging)
CREATE TABLE public.email_logs (
    id          uuid primary key default gen_random_uuid(),
    to_email    text not null,
    subject     text not null,
    status      text not null,
    created_at  timestamptz not null default now()
);

-- 3. Funcția nucleu care face POST request către API-ul Resend
CREATE OR REPLACE FUNCTION public.send_email_via_resend(p_to text, p_subject text, p_html text)
RETURNS void AS $$
DECLARE
  v_api_key text;
  v_request_id bigint;
BEGIN
  -- Extragem cheia API setata in Supabase prin SQL:
  -- ALTER DATABASE postgres SET "app.settings.resend_api_key" TO 're_...';
  v_api_key := current_setting('app.settings.resend_api_key', true);
  
  -- Daca nu e configurata cheia, nu trimitem request-ul real, doar logam
  IF v_api_key IS NULL OR v_api_key = '' THEN
    INSERT INTO public.email_logs(to_email, subject, status) 
    VALUES (p_to, p_subject, 'skipped_no_api_key');
    RETURN;
  END IF;

  -- Trimitem prin pg_net folosind API-ul de test (onboarding@resend.dev trimite doar spre adresa proprie)
  SELECT net.http_post(
      url:='https://api.resend.com/emails',
      headers:=jsonb_build_object(
          'Authorization', 'Bearer ' || v_api_key,
          'Content-Type', 'application/json'
      ),
      body:=jsonb_build_object(
          'from', 'zJob Notificari <onboarding@resend.dev>',
          'to', jsonb_build_array(p_to),
          'subject', p_subject,
          'html', p_html
      )
  ) INTO v_request_id;

  INSERT INTO public.email_logs(to_email, subject, status) 
  VALUES (p_to, p_subject, 'sent_request_' || COALESCE(v_request_id::text, 'error'));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ────────────────────────────────────────────────────────────
-- 4. TRIGGER: Trimite Email cand un Candidat este chemat la Interviu
-- ────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.trigger_email_on_interview_proposal()
RETURNS trigger AS $$
DECLARE
  v_candidate_email text;
  v_candidate_name text;
BEGIN
  IF NEW.status = 'propus' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'propus') THEN
    -- Aflam emailul si numele candidatului
    SELECT u.email, p.first_name 
    INTO v_candidate_email, v_candidate_name
    FROM auth.users u
    JOIN public.profiles p ON u.id = p.id
    WHERE u.id = NEW.candidate_id;

    IF v_candidate_email IS NOT NULL THEN
      PERFORM public.send_email_via_resend(
        v_candidate_email,
        '🗓️ Ai fost chemat la interviu!',
        '<p>Salut ' || v_candidate_name || ',</p><p>Tocmai ai primit o propunere de interviu. Intra pe platforma zJob pentru a confirma sau a renegocia ora!</p>'
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_email_interview_propus ON public.interviews;
CREATE TRIGGER trg_email_interview_propus
  AFTER INSERT OR UPDATE ON public.interviews
  FOR EACH ROW
  EXECUTE FUNCTION public.trigger_email_on_interview_proposal();


-- ────────────────────────────────────────────────────────────
-- 5. TRIGGER: Trimite Email cand statusul Aplicatiei se schimba (Acceptata/Respinsa)
-- ────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.trigger_email_on_application_status()
RETURNS trigger AS $$
DECLARE
  v_candidate_email text;
  v_candidate_name text;
  v_company_name text;
BEGIN
  IF NEW.status IN ('acceptata', 'respinsa') AND OLD.status IS DISTINCT FROM NEW.status THEN
    
    SELECT u.email, p.first_name, c.name
    INTO v_candidate_email, v_candidate_name, v_company_name
    FROM auth.users u
    JOIN public.profiles p ON u.id = p.id
    JOIN public.jobs j ON j.id = NEW.job_id
    JOIN public.companies c ON c.id = j.company_id
    WHERE u.id = NEW.candidate_id;

    IF v_candidate_email IS NOT NULL THEN
      IF NEW.status = 'acceptata' THEN
        PERFORM public.send_email_via_resend(
          v_candidate_email,
          '🎉 Aplicatia ta a fost Acceptata!',
          '<p>Buna vestire, ' || v_candidate_name || '! Firma ' || v_company_name || ' ti-a acceptat aplicatia. Poti acum discuta pe chat cu angajatorul.</p>'
        );
      ELSE
        PERFORM public.send_email_via_resend(
          v_candidate_email,
          '📉 Update privind aplicatia ta',
          '<p>Salut ' || v_candidate_name || ', firma ' || v_company_name || ' a luat o decizie diferita. Acceseaza platforma pentru a vedea feedback-ul.</p>'
        );
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_email_application_update ON public.applications;
CREATE TRIGGER trg_email_application_update
  AFTER UPDATE ON public.applications
  FOR EACH ROW
  EXECUTE FUNCTION public.trigger_email_on_application_status();
