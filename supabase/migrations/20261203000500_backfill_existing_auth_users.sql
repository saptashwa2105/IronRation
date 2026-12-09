-- ============================================================================
-- Migration 005: Non-Destructive Backfill for Existing auth.users
-- Creates missing profiles strictly from genuine auth.users records/metadata.
-- Unknown metrics/goals/rank/xp remain NULL; onboarding_completed = FALSE.
-- Never overwrites existing profiles and never copies guest/demo data.
-- ============================================================================

INSERT INTO public.profiles (
  id,
  full_name,
  email,
  mobile_no,
  location,
  height_cm,
  current_weight_kg,
  target_weight_kg,
  goal_directive,
  rank_tier,
  xp,
  streak_days,
  onboarding_completed
)
SELECT
  u.id,
  pg_catalog.left(
    NULLIF(pg_catalog.btrim(COALESCE(
      u.raw_user_meta_data->>'full_name',
      u.raw_user_meta_data->>'name',
      ''
    )), ''),
    120
  ),
  NULLIF(pg_catalog.btrim(u.email), ''),
  pg_catalog.left(
    NULLIF(pg_catalog.btrim(COALESCE(
      u.raw_user_meta_data->>'mobile_no',
      u.phone,
      ''
    )), ''),
    32
  ),
  pg_catalog.left(
    NULLIF(pg_catalog.btrim(COALESCE(
      u.raw_user_meta_data->>'location',
      ''
    )), ''),
    160
  ),
  CASE
    WHEN pg_catalog.btrim(COALESCE(u.raw_user_meta_data->>'height_cm', '')) ~ '^[0-9]{1,3}(\.[0-9]{1,2})?$'
     AND (pg_catalog.btrim(u.raw_user_meta_data->>'height_cm'))::NUMERIC BETWEEN 100 AND 250
      THEN (pg_catalog.btrim(u.raw_user_meta_data->>'height_cm'))::NUMERIC(5, 2)
    ELSE NULL
  END,
  CASE
    WHEN pg_catalog.btrim(COALESCE(u.raw_user_meta_data->>'current_weight_kg', '')) ~ '^[0-9]{1,3}(\.[0-9]{1,2})?$'
     AND (pg_catalog.btrim(u.raw_user_meta_data->>'current_weight_kg'))::NUMERIC BETWEEN 30 AND 300
      THEN (pg_catalog.btrim(u.raw_user_meta_data->>'current_weight_kg'))::NUMERIC(5, 2)
    ELSE NULL
  END,
  CASE
    WHEN pg_catalog.btrim(COALESCE(u.raw_user_meta_data->>'target_weight_kg', '')) ~ '^[0-9]{1,3}(\.[0-9]{1,2})?$'
     AND (pg_catalog.btrim(u.raw_user_meta_data->>'target_weight_kg'))::NUMERIC BETWEEN 30 AND 300
      THEN (pg_catalog.btrim(u.raw_user_meta_data->>'target_weight_kg'))::NUMERIC(5, 2)
    ELSE NULL
  END,
  CASE
    WHEN pg_catalog.upper(pg_catalog.btrim(COALESCE(u.raw_user_meta_data->>'goal_directive', ''))) IN ('LEAN_CUT', 'MASS_BULK')
      THEN pg_catalog.upper(pg_catalog.btrim(u.raw_user_meta_data->>'goal_directive'))
    ELSE NULL
  END,
  NULL,
  NULL,
  NULL,
  (
    pg_catalog.btrim(COALESCE(u.raw_user_meta_data->>'height_cm', '')) ~ '^[0-9]{1,3}(\.[0-9]{1,2})?$'
    AND (pg_catalog.btrim(u.raw_user_meta_data->>'height_cm'))::NUMERIC BETWEEN 100 AND 250
    AND pg_catalog.btrim(COALESCE(u.raw_user_meta_data->>'current_weight_kg', '')) ~ '^[0-9]{1,3}(\.[0-9]{1,2})?$'
    AND (pg_catalog.btrim(u.raw_user_meta_data->>'current_weight_kg'))::NUMERIC BETWEEN 30 AND 300
    AND pg_catalog.btrim(COALESCE(u.raw_user_meta_data->>'target_weight_kg', '')) ~ '^[0-9]{1,3}(\.[0-9]{1,2})?$'
    AND (pg_catalog.btrim(u.raw_user_meta_data->>'target_weight_kg'))::NUMERIC BETWEEN 30 AND 300
    AND pg_catalog.upper(pg_catalog.btrim(COALESCE(u.raw_user_meta_data->>'goal_directive', ''))) IN ('LEAN_CUT', 'MASS_BULK')
  )
FROM auth.users u
WHERE NOT EXISTS (
  SELECT 1 FROM public.profiles p WHERE p.id = u.id
)
ON CONFLICT (id) DO NOTHING;
