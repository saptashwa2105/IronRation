-- ============================================================================
-- IRONRATION CANONICAL SCHEMA REFERENCE (SUPABASE)
-- Authoritative version-controlled migrations live in supabase/migrations/.
-- Never fabricate default personal metrics (height, weight, goal) for new users.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;

-- 1. PROFILES (1:1 with auth.users.id, NULL unknown personal metrics)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT
      CHECK (full_name IS NULL OR pg_catalog.char_length(pg_catalog.btrim(full_name)) BETWEEN 1 AND 120),
    email TEXT,
    avatar_url TEXT
      CHECK (avatar_url IS NULL OR pg_catalog.char_length(pg_catalog.btrim(avatar_url)) <= 2048),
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
    activity_level TEXT
      CHECK (activity_level IS NULL OR activity_level IN ('sedentary', 'light', 'moderate', 'active', 'athlete')),
    dietary_preference TEXT
      CHECK (dietary_preference IS NULL OR dietary_preference IN ('all', 'pure_veg')),
    rank_tier TEXT,
    xp INTEGER CHECK (xp IS NULL OR xp >= 0),
    streak_days INTEGER CHECK (streak_days IS NULL OR streak_days >= 0),
    onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now()
);

-- 2. USER MESS MENUS (7x4 Weekly Matrix)
CREATE TABLE IF NOT EXISTS public.user_mess_menus (
    id UUID PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    day_of_week TEXT NOT NULL CHECK (day_of_week IN ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday')),
    meal_slot TEXT NOT NULL CHECK (meal_slot IN ('Breakfast', 'Lunch', 'Snacks', 'Dinner')),
    food_items JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (pg_catalog.jsonb_typeof(food_items) = 'array'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    CONSTRAINT unique_user_day_meal UNIQUE (user_id, day_of_week, meal_slot)
);

-- 3. USER INVENTORY (Dorm Locker Stash)
CREATE TABLE IF NOT EXISTS public.user_inventory (
    id UUID PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    item_id TEXT NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(item_id)) > 0),
    item_name TEXT NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(item_name)) > 0),
    category TEXT NOT NULL DEFAULT 'Dorm Stash',
    is_in_stock BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    CONSTRAINT unique_user_inventory_item UNIQUE (user_id, item_id)
);

-- 4. WEIGHT LOGS (One entry per user per calendar day, metric kg)
CREATE TABLE IF NOT EXISTS public.weight_logs (
    id UUID PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    log_date DATE NOT NULL DEFAULT CURRENT_DATE,
    scale_weight_kg NUMERIC(5, 2) NOT NULL CHECK (scale_weight_kg BETWEEN 30 AND 300),
    ema_weight_kg NUMERIC(5, 2) CHECK (ema_weight_kg IS NULL OR ema_weight_kg BETWEEN 30 AND 300),
    body_fat_pct NUMERIC(4, 1) CHECK (body_fat_pct IS NULL OR body_fat_pct BETWEEN 2 AND 70),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    CONSTRAINT unique_user_weight_log_date UNIQUE (user_id, log_date)
);

-- 5. USER PREFERENCES (Custom Workout Routine, Workout Preferences, Theme, Dietary Filter, Notifications)
CREATE TABLE IF NOT EXISTS public.user_preferences (
    id UUID PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    preference_key TEXT NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(preference_key)) BETWEEN 1 AND 64),
    preference_value JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    CONSTRAINT unique_user_preference_key UNIQUE (user_id, preference_key)
);

-- 6. USER CUSTOM EXERCISES (Personal Exercise Library)
CREATE TABLE IF NOT EXISTS public.user_custom_exercises (
    id UUID PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    client_id TEXT,
    name TEXT NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(name)) BETWEEN 1 AND 120),
    muscle_group TEXT NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(muscle_group)) BETWEEN 1 AND 64),
    environment TEXT NOT NULL DEFAULT 'gym' CHECK (environment IN ('gym', 'home')),
    equipment TEXT NOT NULL DEFAULT 'Custom',
    sets TEXT NOT NULL DEFAULT '3',
    reps TEXT NOT NULL DEFAULT '8-12',
    coaching_cue TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    CONSTRAINT unique_user_custom_exercise UNIQUE (user_id, name, muscle_group)
);

-- 7. RATIONAI CHAT MESSAGES (User-Isolated Chat History)
CREATE TABLE IF NOT EXISTS public.rationai_chat_messages (
    id UUID PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    client_msg_id TEXT NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(client_msg_id)) BETWEEN 1 AND 120),
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
    content TEXT NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(content)) BETWEEN 1 AND 4000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    CONSTRAINT unique_user_rationai_msg UNIQUE (user_id, client_msg_id)
);
