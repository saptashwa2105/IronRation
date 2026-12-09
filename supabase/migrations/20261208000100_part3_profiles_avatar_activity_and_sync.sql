-- ============================================================================
-- Migration 006 (Part 3): Profile Avatar, Activity Level, Dietary Preference &
-- Safe Auth Metadata Sync Trigger (Google OAuth + Email/Password)
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS avatar_url TEXT,
  ADD COLUMN IF NOT EXISTS activity_level TEXT,
  ADD COLUMN IF NOT EXISTS dietary_preference TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.profiles'::regclass
      AND conname = 'profiles_avatar_url_length_chk'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_avatar_url_length_chk
      CHECK (avatar_url IS NULL OR pg_catalog.char_length(pg_catalog.btrim(avatar_url)) <= 2048);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.profiles'::regclass
      AND conname = 'profiles_activity_level_chk'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_activity_level_chk
      CHECK (activity_level IS NULL OR activity_level IN ('sedentary', 'light', 'moderate', 'active', 'athlete'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.profiles'::regclass
      AND conname = 'profiles_dietary_preference_chk'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_dietary_preference_chk
      CHECK (dietary_preference IS NULL OR dietary_preference IN ('all', 'pure_veg'));
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_profiles_email_lower
  ON public.profiles (pg_catalog.lower(email));

-- Update handle_new_user() to safely extract Google OAuth avatar_url/picture
-- while keeping all unprovided personal/fitness metrics strictly NULL.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_email TEXT;
  v_full_name TEXT;
  v_avatar_url TEXT;
  v_mobile TEXT;
  v_location TEXT;
  v_raw_height TEXT;
  v_raw_weight TEXT;
  v_raw_target TEXT;
  v_raw_goal TEXT;
  v_raw_activity TEXT;
  v_raw_dietary TEXT;
  v_height NUMERIC(5, 2);
  v_weight NUMERIC(5, 2);
  v_target NUMERIC(5, 2);
  v_goal TEXT;
  v_activity TEXT;
  v_dietary TEXT;
  v_onboarding_done BOOLEAN;
BEGIN
  v_email := NULLIF(pg_catalog.btrim(NEW.email), '');

  v_full_name := pg_catalog.left(
    NULLIF(pg_catalog.btrim(COALESCE(
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'name',
      ''
    )), ''),
    120
  );

  v_avatar_url := pg_catalog.left(
    NULLIF(pg_catalog.btrim(COALESCE(
      NEW.raw_user_meta_data->>'avatar_url',
      NEW.raw_user_meta_data->>'picture',
      ''
    )), ''),
    2048
  );

  v_mobile := pg_catalog.left(
    NULLIF(pg_catalog.btrim(COALESCE(
      NEW.raw_user_meta_data->>'mobile_no',
      NEW.phone,
      ''
    )), ''),
    32
  );

  v_location := pg_catalog.left(
    NULLIF(pg_catalog.btrim(COALESCE(
      NEW.raw_user_meta_data->>'location',
      ''
    )), ''),
    160
  );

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

  v_raw_activity := pg_catalog.lower(pg_catalog.btrim(COALESCE(NEW.raw_user_meta_data->>'activity_level', '')));
  IF v_raw_activity IN ('sedentary', 'light', 'moderate', 'active', 'athlete') THEN
    v_activity := v_raw_activity;
  END IF;

  v_raw_dietary := pg_catalog.lower(pg_catalog.btrim(COALESCE(NEW.raw_user_meta_data->>'dietary_preference', '')));
  IF v_raw_dietary IN ('all', 'pure_veg') THEN
    v_dietary := v_raw_dietary;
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
    avatar_url,
    mobile_no,
    location,
    height_cm,
    current_weight_kg,
    target_weight_kg,
    goal_directive,
    activity_level,
    dietary_preference,
    rank_tier,
    xp,
    streak_days,
    onboarding_completed
  )
  VALUES (
    NEW.id,
    v_full_name,
    v_email,
    v_avatar_url,
    v_mobile,
    v_location,
    v_height,
    v_weight,
    v_target,
    v_goal,
    v_activity,
    v_dietary,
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

-- Sync subsequent auth.users identity metadata updates (e.g. Google OAuth re-login)
-- WITHOUT overwriting existing user-customized profile fields.
CREATE OR REPLACE FUNCTION public.handle_auth_user_updated()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_email TEXT;
  v_full_name TEXT;
  v_avatar_url TEXT;
BEGIN
  v_email := NULLIF(pg_catalog.btrim(NEW.email), '');

  v_full_name := pg_catalog.left(
    NULLIF(pg_catalog.btrim(COALESCE(
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'name',
      ''
    )), ''),
    120
  );

  v_avatar_url := pg_catalog.left(
    NULLIF(pg_catalog.btrim(COALESCE(
      NEW.raw_user_meta_data->>'avatar_url',
      NEW.raw_user_meta_data->>'picture',
      ''
    )), ''),
    2048
  );

  INSERT INTO public.profiles (id, full_name, email, avatar_url, onboarding_completed)
  VALUES (NEW.id, v_full_name, v_email, v_avatar_url, FALSE)
  ON CONFLICT (id) DO UPDATE
    SET email = COALESCE(EXCLUDED.email, public.profiles.email),
        full_name = COALESCE(public.profiles.full_name, EXCLUDED.full_name),
        avatar_url = COALESCE(public.profiles.avatar_url, EXCLUDED.avatar_url),
        updated_at = pg_catalog.now();

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_auth_user_updated() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_trigger t
    JOIN pg_catalog.pg_class c ON c.oid = t.tgrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'auth'
      AND c.relname = 'users'
      AND t.tgname = 'on_auth_user_updated'
      AND NOT t.tgisinternal
  ) THEN
    CREATE TRIGGER on_auth_user_updated
      AFTER UPDATE OF email, raw_user_meta_data ON auth.users
      FOR EACH ROW
      EXECUTE FUNCTION public.handle_auth_user_updated();
  END IF;
END
$$;

-- Backfill avatar_url for any existing profiles missing an avatar when auth.users has one
UPDATE public.profiles p
SET avatar_url = pg_catalog.left(
  NULLIF(pg_catalog.btrim(COALESCE(
    u.raw_user_meta_data->>'avatar_url',
    u.raw_user_meta_data->>'picture',
    ''
  )), ''),
  2048
)
FROM auth.users u
WHERE p.id = u.id
  AND p.avatar_url IS NULL
  AND NULLIF(pg_catalog.btrim(COALESCE(
    u.raw_user_meta_data->>'avatar_url',
    u.raw_user_meta_data->>'picture',
    ''
  )), '') IS NOT NULL;
