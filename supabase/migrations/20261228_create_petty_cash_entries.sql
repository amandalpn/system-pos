-- Migration: Create petty_cash_entries table for cross-browser Kas Keluar persistence
BEGIN;

CREATE TABLE IF NOT EXISTS public.petty_cash_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shift_id UUID NULL REFERENCES public.cash_shifts(id) ON DELETE SET NULL,
  category VARCHAR(40) NOT NULL CONSTRAINT chk_petty_cash_category CHECK (category IN ('Operasional', 'Kebersihan', 'Perlengkapan', 'Lainnya')),
  note TEXT NOT NULL,
  amount NUMERIC(12,2) NOT NULL CONSTRAINT chk_petty_cash_amount CHECK (amount > 0),
  operator_name VARCHAR(120) NOT NULL DEFAULT 'Kasir',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_petty_cash_entries_created_at ON public.petty_cash_entries (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_petty_cash_entries_shift_id ON public.petty_cash_entries (shift_id);

ALTER TABLE public.petty_cash_entries ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'petty_cash_entries'
      AND policyname = 'Staff can manage petty cash entries'
  ) THEN
    CREATE POLICY "Staff can manage petty cash entries"
      ON public.petty_cash_entries
      FOR ALL
      USING ((SELECT get_current_user_role()) IN ('Owner/Manager', 'Kasir/Front Desk'))
      WITH CHECK ((SELECT get_current_user_role()) IN ('Owner/Manager', 'Kasir/Front Desk'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'petty_cash_entries'
      AND policyname = 'Dev full access petty_cash_entries'
  ) THEN
    CREATE POLICY "Dev full access petty_cash_entries"
      ON public.petty_cash_entries
      FOR ALL
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;

COMMIT;

NOTIFY pgrst, 'reload schema';
