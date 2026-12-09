-- ============================================================================
-- Migration 007 (Part 3): User-Owned Custom Exercises, RationAI Chat History,
-- Performance Indexes & Strict Per-User RLS Policies
-- ============================================================================

-- 1. USER CUSTOM EXERCISES (Personal Exercise Library Records)
CREATE TABLE IF NOT EXISTS public.user_custom_exercises (
    id UUID PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    client_id TEXT,
    name TEXT NOT NULL
      CHECK (pg_catalog.char_length(pg_catalog.btrim(name)) BETWEEN 1 AND 120),
    muscle_group TEXT NOT NULL
      CHECK (pg_catalog.char_length(pg_catalog.btrim(muscle_group)) BETWEEN 1 AND 64),
    environment TEXT NOT NULL DEFAULT 'gym'
      CHECK (environment IN ('gym', 'home')),
    equipment TEXT NOT NULL DEFAULT 'Custom',
    sets TEXT NOT NULL DEFAULT '3',
    reps TEXT NOT NULL DEFAULT '8-12',
    coaching_cue TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    CONSTRAINT unique_user_custom_exercise UNIQUE (user_id, name, muscle_group)
);

CREATE INDEX IF NOT EXISTS idx_user_custom_exercises_user_muscle
  ON public.user_custom_exercises (user_id, muscle_group);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_trigger t
    JOIN pg_catalog.pg_class c ON c.oid = t.tgrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'user_custom_exercises'
      AND t.tgname = 'trg_user_custom_exercises_set_updated_at'
      AND NOT t.tgisinternal
  ) THEN
    CREATE TRIGGER trg_user_custom_exercises_set_updated_at
      BEFORE UPDATE ON public.user_custom_exercises
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at();
  END IF;
END
$$;

-- 2. RATIONAI CHAT HISTORY (User-Isolated Persistent Conversation Turns)
CREATE TABLE IF NOT EXISTS public.rationai_chat_messages (
    id UUID PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    client_msg_id TEXT NOT NULL
      CHECK (pg_catalog.char_length(pg_catalog.btrim(client_msg_id)) BETWEEN 1 AND 120),
    role TEXT NOT NULL
      CHECK (role IN ('user', 'assistant')),
    content TEXT NOT NULL
      CHECK (pg_catalog.char_length(pg_catalog.btrim(content)) BETWEEN 1 AND 4000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    CONSTRAINT unique_user_rationai_msg UNIQUE (user_id, client_msg_id)
);

CREATE INDEX IF NOT EXISTS idx_rationai_chat_messages_user_created
  ON public.rationai_chat_messages (user_id, created_at ASC);

-- Supporting user_id lookup indexes for existing domain tables
CREATE INDEX IF NOT EXISTS idx_user_mess_menus_user_day
  ON public.user_mess_menus (user_id, day_of_week);

CREATE INDEX IF NOT EXISTS idx_user_inventory_user
  ON public.user_inventory (user_id);

CREATE INDEX IF NOT EXISTS idx_user_preferences_user_key
  ON public.user_preferences (user_id, preference_key);

-- 3. ROLE PRIVILEGES & ROW LEVEL SECURITY
REVOKE ALL ON TABLE
  public.user_custom_exercises,
  public.rationai_chat_messages
FROM PUBLIC, anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.user_custom_exercises,
  public.rationai_chat_messages
TO authenticated;

ALTER TABLE public.user_custom_exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rationai_chat_messages ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  -- user_custom_exercises RLS
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname = 'public' AND tablename = 'user_custom_exercises' AND policyname = 'user_custom_exercises_select_own') THEN
    CREATE POLICY "user_custom_exercises_select_own" ON public.user_custom_exercises
      FOR SELECT TO authenticated
      USING ((SELECT auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname = 'public' AND tablename = 'user_custom_exercises' AND policyname = 'user_custom_exercises_insert_own') THEN
    CREATE POLICY "user_custom_exercises_insert_own" ON public.user_custom_exercises
      FOR INSERT TO authenticated
      WITH CHECK ((SELECT auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname = 'public' AND tablename = 'user_custom_exercises' AND policyname = 'user_custom_exercises_update_own') THEN
    CREATE POLICY "user_custom_exercises_update_own" ON public.user_custom_exercises
      FOR UPDATE TO authenticated
      USING ((SELECT auth.uid()) = user_id)
      WITH CHECK ((SELECT auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname = 'public' AND tablename = 'user_custom_exercises' AND policyname = 'user_custom_exercises_delete_own') THEN
    CREATE POLICY "user_custom_exercises_delete_own" ON public.user_custom_exercises
      FOR DELETE TO authenticated
      USING ((SELECT auth.uid()) = user_id);
  END IF;

  -- rationai_chat_messages RLS
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname = 'public' AND tablename = 'rationai_chat_messages' AND policyname = 'rationai_chat_messages_select_own') THEN
    CREATE POLICY "rationai_chat_messages_select_own" ON public.rationai_chat_messages
      FOR SELECT TO authenticated
      USING ((SELECT auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname = 'public' AND tablename = 'rationai_chat_messages' AND policyname = 'rationai_chat_messages_insert_own') THEN
    CREATE POLICY "rationai_chat_messages_insert_own" ON public.rationai_chat_messages
      FOR INSERT TO authenticated
      WITH CHECK ((SELECT auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname = 'public' AND tablename = 'rationai_chat_messages' AND policyname = 'rationai_chat_messages_update_own') THEN
    CREATE POLICY "rationai_chat_messages_update_own" ON public.rationai_chat_messages
      FOR UPDATE TO authenticated
      USING ((SELECT auth.uid()) = user_id)
      WITH CHECK ((SELECT auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname = 'public' AND tablename = 'rationai_chat_messages' AND policyname = 'rationai_chat_messages_delete_own') THEN
    CREATE POLICY "rationai_chat_messages_delete_own" ON public.rationai_chat_messages
      FOR DELETE TO authenticated
      USING ((SELECT auth.uid()) = user_id);
  END IF;
END
$$;
