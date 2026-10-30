-- ==============================================================================
-- Migration 007: CV JSONB Sections
-- ==============================================================================

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS education jsonb default '[]'::jsonb,
ADD COLUMN IF NOT EXISTS work_experience jsonb default '[]'::jsonb,
ADD COLUMN IF NOT EXISTS languages jsonb default '[]'::jsonb;
