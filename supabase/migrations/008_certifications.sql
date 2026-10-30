-- ==============================================================================
-- Migration 008: Certifications JSONB Section
-- ==============================================================================

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS certifications jsonb default '[]'::jsonb;
