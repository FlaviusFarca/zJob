-- ==============================================================================
-- 014_candidate_experience.sql
-- Saved Jobs, Application Timeline, Profil Public, Realtime
-- ==============================================================================



-- ────────────────────────────────────────────────────────────
-- 2. PROFIL PUBLIC (USERNAME)
-- ────────────────────────────────────────────────────────────
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS username text UNIQUE;

-- Permitem oricui (public) să citească profilul dacă are un username (este public)
-- Tabela de profiles are deja politici. Adaugam una noua pt profil public:
CREATE POLICY "Public profiles are visible to everyone"
  ON public.profiles FOR SELECT
  USING (username IS NOT NULL);

-- Utilizatorii își pot updata username-ul
-- (Acest lucru este deja acoperit de politica 'Users can update own profile')

-- ────────────────────────────────────────────────────────────
-- 3. APPLICATION TIMELINE
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.application_timeline (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  status text not null,
  created_at timestamptz not null default now()
);

ALTER TABLE public.application_timeline ENABLE ROW LEVEL SECURITY;

-- Candidatul si Angajatorul pot citi istoricul
CREATE POLICY "Users can read timeline for their applications"
  ON public.application_timeline FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.applications a
      LEFT JOIN public.jobs j ON a.job_id = j.id
      LEFT JOIN public.companies c ON j.company_id = c.id
      WHERE a.id = application_id
      AND (a.candidate_id = auth.uid() OR c.owner_id = auth.uid())
    )
  );

-- Trigger-ul care inserează automat în timeline
CREATE OR REPLACE FUNCTION public.trigger_insert_application_timeline()
RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status) THEN
    INSERT INTO public.application_timeline (application_id, status)
    VALUES (NEW.id, NEW.status);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_application_timeline ON public.applications;
CREATE TRIGGER trg_application_timeline
  AFTER INSERT OR UPDATE OF status ON public.applications
  FOR EACH ROW
  EXECUTE FUNCTION public.trigger_insert_application_timeline();

-- ────────────────────────────────────────────────────────────
-- 4. SUPABASE REALTIME
-- ────────────────────────────────────────────────────────────
-- Adaugam tabelele la publicatia de realtime (daca nu exista)
DO $$
BEGIN
  -- Tabele care trebuie sa trimita evenimente in timp real clientului
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.applications;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.interviews;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  END IF;
EXCEPTION WHEN duplicate_object THEN
  -- Ignoram eroarea daca tabelele sunt deja in publicatie
  NULL;
END $$;
