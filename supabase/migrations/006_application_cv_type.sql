-- ==============================================================================
-- Migration 006: Add cv_type to applications
-- ==============================================================================

ALTER TABLE public.applications
ADD COLUMN IF NOT EXISTS cv_type text not null default 'both' check (cv_type in ('pdf', 'digital', 'both'));
