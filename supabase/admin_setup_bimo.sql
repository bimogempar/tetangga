-- Jadikan BIMO GEMPAR BUONO (NIK 3520062406990001, lahir 1999-06-24) admin.
-- Login di aplikasi: NIK 3520062406990001 + tanggal lahir 24 Juni 1999.
-- Akun Auth dibuat dengan email sintetis 3520062406990001@tetangga.local, password = tanggal lahir (YYYY-MM-DD).
-- Jalankan setelah migration 001, 002, dan seed.sql (sama seperti admin_setup.sql).

DO $$
DECLARE
  v_nik text := '3520062406990001';
  v_birth date := '1999-06-24';
  v_name text := 'BIMO GEMPAR BUONO';
  v_email text := v_nik || '@tetangga.local';
  v_uid uuid;
  v_resident uuid;
BEGIN
  SELECT id INTO v_resident FROM public.residents WHERE nik = v_nik LIMIT 1;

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

  UPDATE public.profiles
  SET display_name = v_name, resident_id = v_resident, is_admin = true, updated_at = now()
  WHERE id = v_uid;

  IF NOT FOUND THEN
    INSERT INTO public.profiles (id, display_name, resident_id, is_admin)
    VALUES (v_uid, v_name, v_resident, true)
    ON CONFLICT (id) DO UPDATE SET display_name = EXCLUDED.display_name, resident_id = EXCLUDED.resident_id, is_admin = true;
  END IF;
END $$;
