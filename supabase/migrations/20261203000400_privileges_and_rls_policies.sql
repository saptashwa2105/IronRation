-- ============================================================================
-- Migration 004: Role Privileges & Row Level Security (All 4 Operations)
-- Explicit SELECT, INSERT, UPDATE, DELETE for authenticated users only.
-- Anonymous/guest requests denied at both SQL privilege and RLS layers.
-- ============================================================================

REVOKE ALL ON TABLE
  public.profiles,
  public.user_mess_menus,
  public.user_inventory,
  public.weight_logs,
  public.user_preferences
FROM PUBLIC, anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.profiles,
  public.user_mess_menus,
  public.user_inventory,
  public.weight_logs,
  public.user_preferences
TO authenticated;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_mess_menus ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weight_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  -- 1. public.profiles (ownership: id)
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'profiles_select_own') THEN
    CREATE POLICY "profiles_select_own" ON public.profiles
      FOR SELECT TO authenticated
      USING ((SELECT auth.uid()) = id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'profiles_insert_own') THEN
    CREATE POLICY "profiles_insert_own" ON public.profiles
      FOR INSERT TO authenticated
      WITH CHECK ((SELECT auth.uid()) = id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'profiles_update_own') THEN
    CREATE POLICY "profiles_update_own" ON public.profiles
      FOR UPDATE TO authenticated
      USING ((SELECT auth.uid()) = id)
      WITH CHECK ((SELECT auth.uid()) = id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'profiles_delete_own') THEN
    CREATE POLICY "profiles_delete_own" ON public.profiles
      FOR DELETE TO authenticated
      USING ((SELECT auth.uid()) = id);
  END IF;

  -- 2. public.user_mess_menus (ownership: user_id)
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname = 'public' AND tablename = 'user_mess_menus' AND policyname = 'user_mess_menus_select_own') THEN
    CREATE POLICY "user_mess_menus_select_own" ON public.user_mess_menus
      FOR SELECT TO authenticated
      USING ((SELECT auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname = 'public' AND tablename = 'user_mess_menus' AND policyname = 'user_mess_menus_insert_own') THEN
    CREATE POLICY "user_mess_menus_insert_own" ON public.user_mess_menus
      FOR INSERT TO authenticated
      WITH CHECK ((SELECT auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname = 'public' AND tablename = 'user_mess_menus' AND policyname = 'user_mess_menus_update_own') THEN
    CREATE POLICY "user_mess_menus_update_own" ON public.user_mess_menus
      FOR UPDATE TO authenticated
      USING ((SELECT auth.uid()) = user_id)
      WITH CHECK ((SELECT auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname = 'public' AND tablename = 'user_mess_menus' AND policyname = 'user_mess_menus_delete_own') THEN
    CREATE POLICY "user_mess_menus_delete_own" ON public.user_mess_menus
      FOR DELETE TO authenticated
      USING ((SELECT auth.uid()) = user_id);
  END IF;

  -- 3. public.user_inventory (ownership: user_id)
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname = 'public' AND tablename = 'user_inventory' AND policyname = 'user_inventory_select_own') THEN
    CREATE POLICY "user_inventory_select_own" ON public.user_inventory
      FOR SELECT TO authenticated
      USING ((SELECT auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname = 'public' AND tablename = 'user_inventory' AND policyname = 'user_inventory_insert_own') THEN
    CREATE POLICY "user_inventory_insert_own" ON public.user_inventory
      FOR INSERT TO authenticated
      WITH CHECK ((SELECT auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname = 'public' AND tablename = 'user_inventory' AND policyname = 'user_inventory_update_own') THEN
    CREATE POLICY "user_inventory_update_own" ON public.user_inventory
      FOR UPDATE TO authenticated
      USING ((SELECT auth.uid()) = user_id)
      WITH CHECK ((SELECT auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname = 'public' AND tablename = 'user_inventory' AND policyname = 'user_inventory_delete_own') THEN
    CREATE POLICY "user_inventory_delete_own" ON public.user_inventory
      FOR DELETE TO authenticated
      USING ((SELECT auth.uid()) = user_id);
  END IF;

  -- 4. public.weight_logs (ownership: user_id)
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname = 'public' AND tablename = 'weight_logs' AND policyname = 'weight_logs_select_own') THEN
    CREATE POLICY "weight_logs_select_own" ON public.weight_logs
      FOR SELECT TO authenticated
      USING ((SELECT auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname = 'public' AND tablename = 'weight_logs' AND policyname = 'weight_logs_insert_own') THEN
    CREATE POLICY "weight_logs_insert_own" ON public.weight_logs
      FOR INSERT TO authenticated
      WITH CHECK ((SELECT auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname = 'public' AND tablename = 'weight_logs' AND policyname = 'weight_logs_update_own') THEN
    CREATE POLICY "weight_logs_update_own" ON public.weight_logs
      FOR UPDATE TO authenticated
      USING ((SELECT auth.uid()) = user_id)
      WITH CHECK ((SELECT auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname = 'public' AND tablename = 'weight_logs' AND policyname = 'weight_logs_delete_own') THEN
    CREATE POLICY "weight_logs_delete_own" ON public.weight_logs
      FOR DELETE TO authenticated
      USING ((SELECT auth.uid()) = user_id);
  END IF;

  -- 5. public.user_preferences (ownership: user_id)
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname = 'public' AND tablename = 'user_preferences' AND policyname = 'user_preferences_select_own') THEN
    CREATE POLICY "user_preferences_select_own" ON public.user_preferences
      FOR SELECT TO authenticated
      USING ((SELECT auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname = 'public' AND tablename = 'user_preferences' AND policyname = 'user_preferences_insert_own') THEN
    CREATE POLICY "user_preferences_insert_own" ON public.user_preferences
      FOR INSERT TO authenticated
      WITH CHECK ((SELECT auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname = 'public' AND tablename = 'user_preferences' AND policyname = 'user_preferences_update_own') THEN
    CREATE POLICY "user_preferences_update_own" ON public.user_preferences
      FOR UPDATE TO authenticated
      USING ((SELECT auth.uid()) = user_id)
      WITH CHECK ((SELECT auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname = 'public' AND tablename = 'user_preferences' AND policyname = 'user_preferences_delete_own') THEN
    CREATE POLICY "user_preferences_delete_own" ON public.user_preferences
      FOR DELETE TO authenticated
      USING ((SELECT auth.uid()) = user_id);
  END IF;
END
$$;
