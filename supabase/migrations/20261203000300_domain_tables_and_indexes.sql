-- ============================================================================
-- Migration 003: User-Owned Domain Tables, Constraints, Triggers & Indexes
-- Fixed metric units (kg / cm). One weight_log per user per calendar day.
-- ============================================================================

-- 1. USER MESS MENUS (7x4 Weekly Matrix)
CREATE TABLE IF NOT EXISTS public.user_mess_menus (
    id UUID PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    day_of_week TEXT NOT NULL
      CHECK (day_of_week IN ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday')),
    meal_slot TEXT NOT NULL
      CHECK (meal_slot IN ('Breakfast', 'Lunch', 'Snacks', 'Dinner')),
    food_items JSONB NOT NULL DEFAULT '[]'::jsonb
      CHECK (pg_catalog.jsonb_typeof(food_items) = 'array'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    CONSTRAINT unique_user_day_meal UNIQUE (user_id, day_of_week, meal_slot)
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_trigger t
    JOIN pg_catalog.pg_class c ON c.oid = t.tgrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'user_mess_menus'
      AND t.tgname = 'trg_user_mess_menus_set_updated_at'
      AND NOT t.tgisinternal
  ) THEN
    CREATE TRIGGER trg_user_mess_menus_set_updated_at
      BEFORE UPDATE ON public.user_mess_menus
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;

-- 2. USER INVENTORY (Dorm Locker Stash)
CREATE TABLE IF NOT EXISTS public.user_inventory (
    id UUID PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    item_id TEXT NOT NULL
      CHECK (pg_catalog.char_length(pg_catalog.btrim(item_id)) > 0),
    item_name TEXT NOT NULL
      CHECK (pg_catalog.char_length(pg_catalog.btrim(item_name)) > 0),
    category TEXT NOT NULL DEFAULT 'Dorm Stash',
    is_in_stock BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    CONSTRAINT unique_user_inventory_item UNIQUE (user_id, item_id)
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_trigger t
    JOIN pg_catalog.pg_class c ON c.oid = t.tgrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'user_inventory'
      AND t.tgname = 'trg_user_inventory_set_updated_at'
      AND NOT t.tgisinternal
  ) THEN
    CREATE TRIGGER trg_user_inventory_set_updated_at
      BEFORE UPDATE ON public.user_inventory
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;

-- 3. WEIGHT LOGS (One entry per user per calendar day, metric kg)
CREATE TABLE IF NOT EXISTS public.weight_logs (
    id UUID PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    log_date DATE NOT NULL DEFAULT CURRENT_DATE,
    scale_weight_kg NUMERIC(5, 2) NOT NULL
      CHECK (scale_weight_kg BETWEEN 30 AND 300),
    ema_weight_kg NUMERIC(5, 2)
      CHECK (ema_weight_kg IS NULL OR ema_weight_kg BETWEEN 30 AND 300),
    body_fat_pct NUMERIC(4, 1)
      CHECK (body_fat_pct IS NULL OR body_fat_pct BETWEEN 2 AND 70),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    CONSTRAINT unique_user_weight_log_date UNIQUE (user_id, log_date)
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_trigger t
    JOIN pg_catalog.pg_class c ON c.oid = t.tgrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'weight_logs'
      AND t.tgname = 'trg_weight_logs_set_updated_at'
      AND NOT t.tgisinternal
  ) THEN
    CREATE TRIGGER trg_weight_logs_set_updated_at
      BEFORE UPDATE ON public.weight_logs
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_weight_logs_user_date_desc
  ON public.weight_logs (user_id, log_date DESC);

-- 4. USER PREFERENCES (Custom Workout Routine, Theme, Dietary Filter, Notifications)
CREATE TABLE IF NOT EXISTS public.user_preferences (
    id UUID PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    preference_key TEXT NOT NULL
      CHECK (pg_catalog.char_length(pg_catalog.btrim(preference_key)) BETWEEN 1 AND 64),
    preference_value JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    CONSTRAINT unique_user_preference_key UNIQUE (user_id, preference_key)
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_trigger t
    JOIN pg_catalog.pg_class c ON c.oid = t.tgrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'user_preferences'
      AND t.tgname = 'trg_user_preferences_set_updated_at'
      AND NOT t.tgisinternal
  ) THEN
    CREATE TRIGGER trg_user_preferences_set_updated_at
      BEFORE UPDATE ON public.user_preferences
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;
