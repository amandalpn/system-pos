-- Migration: Create capster_tips table for cross-browser Tip Kapster persistence
BEGIN;

CREATE TABLE IF NOT EXISTS public.capster_tips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  capster_name VARCHAR(120) NOT NULL DEFAULT 'Kapster',
  transaction_id UUID NULL REFERENCES public.transactions(id) ON DELETE SET NULL,
  amount NUMERIC(12,2) NOT NULL CONSTRAINT chk_capster_tips_amount CHECK (amount > 0),
  note TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_capster_tips_created_at ON public.capster_tips (created_at DESC);

ALTER TABLE public.capster_tips ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'capster_tips'
      AND policyname = 'Staff can manage capster tips'
  ) THEN
    CREATE POLICY "Staff can manage capster tips"
      ON public.capster_tips
      FOR ALL
      USING ((SELECT get_current_user_role()) IN ('Owner/Manager', 'Kasir/Front Desk'))
      WITH CHECK ((SELECT get_current_user_role()) IN ('Owner/Manager', 'Kasir/Front Desk'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'capster_tips'
      AND policyname = 'Dev full access capster_tips'
  ) THEN
    CREATE POLICY "Dev full access capster_tips"
      ON public.capster_tips
      FOR ALL
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;

COMMIT;

NOTIFY pgrst, 'reload schema';
