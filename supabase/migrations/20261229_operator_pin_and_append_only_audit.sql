-- =============================================================================
-- Progres 09: Ganti Kasir Cepat via PIN & Penguncian audit_logs (Append-Only)
-- =============================================================================

BEGIN;

-- 1. Tambah kolom pin_hash pada public.users (disimpan sebagai bcrypt hash)
ALTER TABLE public.users
ADD COLUMN IF NOT EXISTS pin_hash TEXT;

-- Backfill PIN default '123456' untuk akun aktif yang belum memiliki PIN
UPDATE public.users
SET pin_hash = extensions.crypt('123456', extensions.gen_salt('bf'))
WHERE pin_hash IS NULL AND is_active = true;

-- 2. RPC: Daftar operator aktif untuk layar Kunci / Ganti Kasir (tanpa field sensitif)
CREATE OR REPLACE FUNCTION public.list_active_operators()
RETURNS TABLE (
    id UUID,
    username VARCHAR,
    nama_lengkap VARCHAR,
    role VARCHAR,
    has_pin BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
    RETURN QUERY
    SELECT
        u.id,
        u.username,
        u.nama_lengkap,
        u.role,
        (u.pin_hash IS NOT NULL) AS has_pin
    FROM public.users u
    WHERE u.is_active = true
    ORDER BY
        CASE WHEN u.role = 'Kasir/Front Desk' THEN 1 ELSE 2 END,
        u.nama_lengkap ASC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.list_active_operators() TO anon, authenticated;

-- 3. RPC: Verifikasi 6 digit PIN operator di server
CREATE OR REPLACE FUNCTION public.verify_operator_pin(
    p_operator_id UUID,
    p_pin TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_user RECORD;
BEGIN
    IF p_pin IS NULL OR p_pin !~ '^\d{6}$' THEN
        RETURN jsonb_build_object('valid', false, 'message', 'PIN harus terdiri dari 6 digit angka.');
    END IF;

    SELECT id, username, nama_lengkap, role, is_active, pin_hash
    INTO v_user
    FROM public.users
    WHERE id = p_operator_id;

    IF NOT FOUND OR v_user.is_active IS NOT TRUE THEN
        RETURN jsonb_build_object('valid', false, 'message', 'Operator tidak ditemukan atau nonaktif.');
    END IF;

    IF v_user.pin_hash IS NULL THEN
        RETURN jsonb_build_object('valid', false, 'message', 'PIN operator belum diatur oleh Owner.');
    END IF;

    IF v_user.pin_hash <> extensions.crypt(p_pin, v_user.pin_hash) THEN
        RETURN jsonb_build_object('valid', false, 'message', 'PIN salah. Silakan coba lagi.');
    END IF;

    RETURN jsonb_build_object(
        'valid', true,
        'operator', jsonb_build_object(
            'id', v_user.id,
            'username', v_user.username,
            'nama_lengkap', v_user.nama_lengkap,
            'role', v_user.role
        )
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.verify_operator_pin(UUID, TEXT) TO anon, authenticated;

-- 4. RPC: Owner mengatur/mengubah 6 digit PIN operator
DROP FUNCTION IF EXISTS public.set_operator_pin(UUID, TEXT);
CREATE OR REPLACE FUNCTION public.set_operator_pin(
    p_operator_id UUID,
    p_new_pin TEXT,
    p_caller_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_is_owner BOOLEAN := false;
BEGIN
    IF auth.uid() IS NOT NULL THEN
        v_is_owner := (get_current_user_role() = 'Owner/Manager');
    ELSIF p_caller_id IS NOT NULL THEN
        SELECT EXISTS (
            SELECT 1 FROM public.users
            WHERE id = p_caller_id
              AND is_active = true
              AND role = 'Owner/Manager'
        ) INTO v_is_owner;
    END IF;

    IF NOT v_is_owner THEN
        RETURN jsonb_build_object('success', false, 'message', 'Hanya Owner/Manager aktif yang dapat mengatur PIN operator.');
    END IF;

    IF p_new_pin IS NULL OR p_new_pin !~ '^\d{6}$' THEN
        RETURN jsonb_build_object('success', false, 'message', 'PIN wajib 6 digit angka.');
    END IF;

    UPDATE public.users
    SET
        pin_hash = extensions.crypt(p_new_pin, extensions.gen_salt('bf')),
        updated_at = NOW()
    WHERE id = p_operator_id;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'message', 'Pengguna tidak ditemukan.');
    END IF;

    RETURN jsonb_build_object('success', true, 'message', 'PIN operator berhasil diperbarui.');
END;
$$;

GRANT EXECUTE ON FUNCTION public.set_operator_pin(UUID, TEXT, UUID) TO anon, authenticated;

-- 5. Kunci audit_logs menjadi append-only (hanya SELECT Owner & INSERT, blokir UPDATE/DELETE)
DROP POLICY IF EXISTS "Dev full access audit_logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Owner full control on audit_logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Owner select audit_logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Authenticated insert audit_logs" ON public.audit_logs;

CREATE POLICY "Owner select audit_logs"
ON public.audit_logs
FOR SELECT
TO authenticated
USING (get_current_user_role() = 'Owner/Manager');

CREATE POLICY "Authenticated insert audit_logs"
ON public.audit_logs
FOR INSERT
TO authenticated
WITH CHECK (true);

REVOKE UPDATE, DELETE ON public.audit_logs FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.fn_prevent_audit_log_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'audit_logs bersifat append-only dan tidak dapat diubah atau dihapus.';
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_audit_log_mutation ON public.audit_logs;
CREATE TRIGGER trg_prevent_audit_log_mutation
BEFORE UPDATE OR DELETE ON public.audit_logs
FOR EACH ROW
EXECUTE FUNCTION public.fn_prevent_audit_log_mutation();

COMMIT;
