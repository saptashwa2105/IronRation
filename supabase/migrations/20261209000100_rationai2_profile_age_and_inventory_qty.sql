-- ============================================================================
-- Migration 008 (RationAI 2.0): Additive Non-Destructive Columns
-- Adds optional `age` to public.profiles and optional `quantity` to
-- public.user_inventory without touching or overwriting existing records.
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS age INTEGER;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.profiles'::regclass
      AND conname = 'profiles_age_chk'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_age_chk
      CHECK (age IS NULL OR age BETWEEN 13 AND 100);
  END IF;
END
$$;

ALTER TABLE public.user_inventory
  ADD COLUMN IF NOT EXISTS quantity INTEGER;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.user_inventory'::regclass
      AND conname = 'user_inventory_quantity_chk'
  ) THEN
    ALTER TABLE public.user_inventory
      ADD CONSTRAINT user_inventory_quantity_chk
      CHECK (quantity IS NULL OR quantity >= 0);
  END IF;
END
$$;
