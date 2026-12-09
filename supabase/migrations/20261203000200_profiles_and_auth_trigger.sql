-- ============================================================================
-- Migration 002: public.profiles (No Fabricated Defaults) & Safe Signup Trigger
-- Unknown personal/fitness fields remain NULL until provided during onboarding.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT
      CHECK (full_name IS NULL OR pg_catalog.char_length(pg_catalog.btrim(full_name)) BETWEEN 1 AND 120),
    email TEXT,
    mobile_no TEXT
      CHECK (mobile_no IS NULL OR pg_catalog.char_length(pg_catalog.btrim(mobile_no)) <= 32),
    location TEXT
      CHECK (location IS NULL OR pg_catalog.char_length(pg_catalog.btrim(location)) <= 160),
    height_cm NUMERIC(5, 2)
      CHECK (height_cm IS NULL OR height_cm BETWEEN 100 AND 250),
    current_weight_kg NUMERIC(5, 2)
      CHECK (current_weight_kg IS NULL OR current_weight_kg BETWEEN 30 AND 300),
    target_weight_kg NUMERIC(5, 2)
      CHECK (target_weight_kg IS NULL OR target_weight_kg BETWEEN 30 AND 300),
    goal_directive TEXT
      CHECK (goal_directive IS NULL OR goal_directive IN ('LEAN_CUT', 'MASS_BULK')),
    rank_tier TEXT,
    xp INTEGER
      CHECK (xp IS NULL OR xp >= 0),
    streak_days INTEGER
      CHECK (streak_days IS NULL OR streak_days >= 0),
    onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now()
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_trigger t
    JOIN pg_catalog.pg_class c ON c.oid = t.tgrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'profiles'
      AND t.tgname = 'trg_profiles_set_updated_at'
      AND NOT t.tgisinternal
  ) THEN
    CREATE TRIGGER trg_profiles_set_updated_at
      BEFORE UPDATE ON public.profiles
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_email TEXT;
  v_full_name TEXT;
  v_mobile TEXT;
  v_location TEXT;
  v_raw_height TEXT;
  v_raw_weight TEXT;
  v_raw_target TEXT;
  v_raw_goal TEXT;
  v_height NUMERIC(5, 2);
  v_weight NUMERIC(5, 2);
  v_target NUMERIC(5, 2);
  v_goal TEXT;
  v_onboarding_done BOOLEAN;
BEGIN
  -- Genuine email / phone / name metadata only (no invented names or guest data)
  v_email := pg_catalog.nullif(pg_catalog.btrim(NEW.email), '');

  v_full_name := pg_catalog.left(
    pg_catalog.nullif(pg_catalog.btrim(COALESCE(
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'name',
      ''
    )), ''),
    120
  );

  v_mobile := pg_catalog.left(
    pg_catalog.nullif(pg_catalog.btrim(COALESCE(
      NEW.raw_user_meta_data->>'mobile_no',
      NEW.phone,
      ''
    )), ''),
    32
  );

  v_location := pg_catalog.left(
    pg_catalog.nullif(pg_catalog.btrim(COALESCE(
      NEW.raw_user_meta_data->>'location',
      ''
    )), ''),
    160
  );

  -- Optional fitness metadata: accept ONLY if syntactically numeric and in valid bounds
  v_raw_height := pg_catalog.btrim(COALESCE(NEW.raw_user_meta_data->>'height_cm', ''));
  IF v_raw_height ~ '^[0-9]{1,3}(\.[0-9]{1,2})?$' THEN
    IF v_raw_height::NUMERIC BETWEEN 100 AND 250 THEN
      v_height := v_raw_height::NUMERIC(5, 2);
    END IF;
  END IF;

  v_raw_weight := pg_catalog.btrim(COALESCE(NEW.raw_user_meta_data->>'current_weight_kg', ''));
  IF v_raw_weight ~ '^[0-9]{1,3}(\.[0-9]{1,2})?$' THEN
    IF v_raw_weight::NUMERIC BETWEEN 30 AND 300 THEN
      v_weight := v_raw_weight::NUMERIC(5, 2);
    END IF;
  END IF;

  v_raw_target := pg_catalog.btrim(COALESCE(NEW.raw_user_meta_data->>'target_weight_kg', ''));
  IF v_raw_target ~ '^[0-9]{1,3}(\.[0-9]{1,2})?$' THEN
    IF v_raw_target::NUMERIC BETWEEN 30 AND 300 THEN
      v_target := v_raw_target::NUMERIC(5, 2);
    END IF;
  END IF;

  v_raw_goal := pg_catalog.upper(pg_catalog.btrim(COALESCE(NEW.raw_user_meta_data->>'goal_directive', '')));
  IF v_raw_goal IN ('LEAN_CUT', 'MASS_BULK') THEN
    v_goal := v_raw_goal;
  END IF;

  v_onboarding_done := (
    v_height IS NOT NULL
    AND v_weight IS NOT NULL
    AND v_target IS NOT NULL
    AND v_goal IS NOT NULL
  );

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
  VALUES (
    NEW.id,
    v_full_name,
    v_email,
    v_mobile,
    v_location,
    v_height,
    v_weight,
    v_target,
    v_goal,
    NULL,
    NULL,
    NULL,
    v_onboarding_done
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- Inspect whether on_auth_user_created already exists before creating it
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_trigger t
    JOIN pg_catalog.pg_class c ON c.oid = t.tgrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'auth'
      AND c.relname = 'users'
      AND t.tgname = 'on_auth_user_created'
      AND NOT t.tgisinternal
  ) THEN
    CREATE TRIGGER on_auth_user_created
      AFTER INSERT ON auth.users
      FOR EACH ROW
      EXECUTE FUNCTION public.handle_new_user();
  END IF;
END
$$;
