-- Migration 005: role admin + fitur kelola admin dari aplikasi

-- 1. Tandai admin di profiles. Profil yang terhubung ke data warga (admin lama) dianggap admin.
-- Aman dijalankan ulang (idempotent).
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT false;
UPDATE profiles SET is_admin = true WHERE resident_id IS NOT NULL AND is_admin = false;

-- 2. Helper cek admin (SECURITY DEFINER supaya tidak kena RLS profiles)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_admin = true);
$$;

-- 3. RLS: hanya admin yang boleh baca/tulis data; user boleh baca profilnya sendiri
DROP POLICY IF EXISTS "Authenticated admin can read families" ON families;
DROP POLICY IF EXISTS "Authenticated admin can insert families" ON families;
DROP POLICY IF EXISTS "Authenticated admin can update families" ON families;
DROP POLICY IF EXISTS "Authenticated admin can delete families" ON families;
DROP POLICY IF EXISTS "Admin can read families" ON families;
DROP POLICY IF EXISTS "Admin can insert families" ON families;
DROP POLICY IF EXISTS "Admin can update families" ON families;
DROP POLICY IF EXISTS "Admin can delete families" ON families;
CREATE POLICY "Admin can read families" ON families FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "Admin can insert families" ON families FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "Admin can update families" ON families FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin can delete families" ON families FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Authenticated admin can read residents" ON residents;
DROP POLICY IF EXISTS "Authenticated admin can insert residents" ON residents;
DROP POLICY IF EXISTS "Authenticated admin can update residents" ON residents;
DROP POLICY IF EXISTS "Authenticated admin can delete residents" ON residents;
DROP POLICY IF EXISTS "Admin can read residents" ON residents;
DROP POLICY IF EXISTS "Admin can insert residents" ON residents;
DROP POLICY IF EXISTS "Admin can update residents" ON residents;
DROP POLICY IF EXISTS "Admin can delete residents" ON residents;
CREATE POLICY "Admin can read residents" ON residents FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "Admin can insert residents" ON residents FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "Admin can update residents" ON residents FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin can delete residents" ON residents FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Authenticated admin can read letters" ON letters;
DROP POLICY IF EXISTS "Authenticated admin can insert letters" ON letters;
DROP POLICY IF EXISTS "Authenticated admin can update letters" ON letters;
DROP POLICY IF EXISTS "Authenticated admin can delete letters" ON letters;
DROP POLICY IF EXISTS "Admin can read letters" ON letters;
DROP POLICY IF EXISTS "Admin can insert letters" ON letters;
DROP POLICY IF EXISTS "Admin can update letters" ON letters;
DROP POLICY IF EXISTS "Admin can delete letters" ON letters;
CREATE POLICY "Admin can read letters" ON letters FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "Admin can insert letters" ON letters FOR INSERT TO authenticated WITH CHECK (public.is_admin() AND created_by = auth.uid());
CREATE POLICY "Admin can update letters" ON letters FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin can delete letters" ON letters FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Authenticated admin can read dawis" ON dawis;
DROP POLICY IF EXISTS "Authenticated admin can insert dawis" ON dawis;
DROP POLICY IF EXISTS "Authenticated admin can update dawis" ON dawis;
DROP POLICY IF EXISTS "Authenticated admin can delete dawis" ON dawis;
DROP POLICY IF EXISTS "Admin can read dawis" ON dawis;
DROP POLICY IF EXISTS "Admin can insert dawis" ON dawis;
DROP POLICY IF EXISTS "Admin can update dawis" ON dawis;
DROP POLICY IF EXISTS "Admin can delete dawis" ON dawis;
CREATE POLICY "Admin can read dawis" ON dawis FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "Admin can insert dawis" ON dawis FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "Admin can update dawis" ON dawis FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin can delete dawis" ON dawis FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "User can read own profile" ON profiles;
CREATE POLICY "User can read own profile" ON profiles FOR SELECT TO authenticated USING (auth.uid() = id OR public.is_admin());

-- 4. RPC: cek apakah NIK terdaftar sebagai admin (untuk pesan error login)
CREATE OR REPLACE FUNCTION public.is_admin_nik(p_nik text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM auth.users u
    JOIN public.profiles p ON p.id = u.id
    WHERE u.email = p_nik || '@tetangga.local' AND p.is_admin = true
  );
$$;
GRANT EXECUTE ON FUNCTION public.is_admin_nik(text) TO anon, authenticated;

-- 5. RPC: jadikan warga (berdasarkan NIK) sebagai admin.
-- Password = tanggal lahir warga (YYYY-MM-DD), email sintetis NIK@tetangga.local.
CREATE OR REPLACE FUNCTION public.create_admin(p_nik text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions
AS $$
DECLARE
  v_resident public.residents%ROWTYPE;
  v_email text;
  v_uid uuid;
  v_name text;
  v_birth date;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Hanya admin yang bisa menambah admin.';
  END IF;

  SELECT * INTO v_resident FROM public.residents WHERE nik = p_nik LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NIK tidak ditemukan di data warga.';
  END IF;
  IF v_resident.birth_date IS NULL THEN
    RAISE EXCEPTION 'Tanggal lahir warga ini belum diisi. Lengkapi dulu di menu Warga.';
  END IF;

  v_email := p_nik || '@tetangga.local';
  v_name := v_resident.full_name;
  v_birth := v_resident.birth_date;

  SELECT id INTO v_uid FROM auth.users WHERE email = v_email;

  IF v_uid IS NULL THEN
    v_uid := gen_random_uuid();
    INSERT INTO auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) VALUES (
      '00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated',
      v_email, crypt(to_char(v_birth, 'YYYY-MM-DD'), gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}',
      jsonb_build_object('display_name', v_name),
      now(), now(), '', '', '', ''
    );

    INSERT INTO auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    VALUES (
      gen_random_uuid(), v_uid, v_uid,
      jsonb_build_object('sub', v_uid::text, 'email', v_email, 'email_verified', true),
      'email', now(), now(), now()
    );
  ELSE
    UPDATE auth.users
    SET encrypted_password = crypt(to_char(v_birth, 'YYYY-MM-DD'), gen_salt('bf')),
        email_confirmed_at = COALESCE(email_confirmed_at, now()),
        raw_user_meta_data = jsonb_build_object('display_name', v_name),
        updated_at = now()
    WHERE id = v_uid;
  END IF;

  INSERT INTO public.profiles (id, display_name, resident_id, is_admin)
  VALUES (v_uid, v_name, v_resident.id, true)
  ON CONFLICT (id) DO UPDATE
  SET display_name = EXCLUDED.display_name,
      resident_id = EXCLUDED.resident_id,
      is_admin = true,
      updated_at = now();

  RETURN v_name;
END;
$$;
REVOKE ALL ON FUNCTION public.create_admin(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_admin(text) TO authenticated;
