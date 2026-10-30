-- ==============================================================================
-- Migration 009: Application Rejection Reason + Projects on Profiles
-- ==============================================================================

-- 1. Add rejection_reason to applications
ALTER TABLE public.applications
ADD COLUMN IF NOT EXISTS rejection_reason text;

-- 2. Add projects JSONB to profiles
-- Format: [{title, link, description, technologies}]
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS projects jsonb DEFAULT '[]'::jsonb;
