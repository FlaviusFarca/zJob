-- ==============================================================================
-- Migration 005: Candidate Extended Profile, Notifications, Messages
-- ==============================================================================

-- ────────────────────────────────────────────────────────────
-- 1. ALTER PROFILES
-- ────────────────────────────────────────────────────────────
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS about_me text,
ADD COLUMN IF NOT EXISTS skills text[] default '{}',
ADD COLUMN IF NOT EXISTS experience_level text check (experience_level in ('fara experienta', 'entry', 'mid', 'senior', 'executiv')),
ADD COLUMN IF NOT EXISTS avatar_url text;

-- ────────────────────────────────────────────────────────────
-- 2. ALTER JOBS
-- ────────────────────────────────────────────────────────────
ALTER TABLE public.jobs
ADD COLUMN IF NOT EXISTS salary_min numeric,
ADD COLUMN IF NOT EXISTS salary_max numeric;

-- ────────────────────────────────────────────────────────────
-- 3. NOTIFICATIONS TABLE
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  title       text not null,
  message     text not null,
  is_read     boolean not null default false,
  link        text,
  created_at  timestamptz not null default now()
);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own notifications"
  ON public.notifications FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Users can update own notifications"
  ON public.notifications FOR UPDATE
  USING (user_id = auth.uid());

-- Trigger to notify candidate when application status changes
CREATE OR REPLACE FUNCTION public.notify_candidate_on_status_change()
RETURNS trigger AS $$
BEGIN
  -- Daca statusul s-a schimbat, dar nu la inserare, ci la update
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.notifications (user_id, title, message, link)
    VALUES (
      NEW.candidate_id,
      'Status aplicație actualizat',
      'Aplicația ta a fost marcată ca: ' || NEW.status,
      '/applications'
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trigger_notify_candidate ON public.applications;
CREATE TRIGGER trigger_notify_candidate
  AFTER UPDATE ON public.applications
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_candidate_on_status_change();


-- ────────────────────────────────────────────────────────────
-- 4. MESSAGES TABLE
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.messages (
  id              uuid primary key default gen_random_uuid(),
  application_id  uuid not null references public.applications(id) on delete cascade,
  sender_id       uuid not null references public.profiles(id) on delete cascade,
  receiver_id     uuid not null references public.profiles(id) on delete cascade,
  content         text not null,
  is_read         boolean not null default false,
  created_at      timestamptz not null default now()
);

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- Users can read messages if they are the sender or the receiver
CREATE POLICY "Users can read their messages"
  ON public.messages FOR SELECT
  USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

-- Users can insert messages if they are the sender
CREATE POLICY "Users can send messages"
  ON public.messages FOR INSERT
  WITH CHECK (auth.uid() = sender_id);

-- Users can update message (to mark as read) if they are the receiver
CREATE POLICY "Users can mark messages as read"
  ON public.messages FOR UPDATE
  USING (auth.uid() = receiver_id);
