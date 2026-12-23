-- Initial Schema for Tetangga App

-- 1. Create extension for UUID
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Create families table
CREATE TABLE families (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    kk_number VARCHAR(16) NOT NULL UNIQUE CHECK (kk_number ~ '^[0-9]{16}$'),
    address TEXT NOT NULL,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Create residents table
CREATE TABLE residents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
    nik VARCHAR(16) NOT NULL UNIQUE CHECK (nik ~ '^[0-9]{16}$'),
    full_name VARCHAR(150) NOT NULL,
    birth_date DATE,
    marital_status VARCHAR(30) CHECK (marital_status IN ('belum_menikah', 'menikah', 'cerai_hidup', 'cerai_mati')),
    relationship_to_head VARCHAR(50),
    is_head_of_family BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Create profiles table (linked to auth.users)
CREATE TABLE profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    resident_id UUID UNIQUE REFERENCES residents(id) ON DELETE SET NULL,
    display_name TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Create letters table
CREATE TABLE letters (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    resident_id UUID NOT NULL REFERENCES residents(id) ON DELETE CASCADE,
    created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    letter_number VARCHAR(100),
    letter_type VARCHAR(100) NOT NULL,
    purpose TEXT NOT NULL,
    destination VARCHAR(150),
    status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'issued', 'printed')),
    issued_at DATE,
    document_path TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Add partial unique index for head of family
-- Ensure only one head of family per family
CREATE UNIQUE INDEX idx_single_head_of_family ON residents (family_id) WHERE (is_head_of_family = true);

-- 7. Add indexes for performance
CREATE INDEX idx_residents_family_id ON residents(family_id);
CREATE INDEX idx_letters_resident_id ON letters(resident_id);
CREATE INDEX idx_letters_created_by ON letters(created_by);
CREATE INDEX idx_letters_created_at ON letters(created_at);

-- 8. Add update_at triggers
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_families_updated_at BEFORE UPDATE ON families FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER update_residents_updated_at BEFORE UPDATE ON residents FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER update_letters_updated_at BEFORE UPDATE ON letters FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- 9. Auto-create profile when a new Supabase Auth user is created
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, display_name)
    VALUES (NEW.id, NEW.raw_user_meta_data->>'display_name');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE PROCEDURE handle_new_user();

-- 10. Row Level Security (RLS)
ALTER TABLE families ENABLE ROW LEVEL SECURITY;
ALTER TABLE residents ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE letters ENABLE ROW LEVEL SECURITY;

-- Stage awal: belum ada tabel role. Semua akun authenticated dianggap administrator RT.
-- shortcut: siapa pun yang punya akun Auth bisa baca/tulis semua data, upgrade ke tabel roles/permission sebelum portal warga dibuka.
-- Tidak ada policy DELETE: data keluarga, warga, dan surat tidak bisa dihapus dari client.
CREATE POLICY "Authenticated admin can read families" ON families FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated admin can insert families" ON families FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated admin can update families" ON families FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated admin can read residents" ON residents FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated admin can insert residents" ON residents FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated admin can update residents" ON residents FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "User can read own profile" ON profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "User can update own profile" ON profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE POLICY "Authenticated admin can read letters" ON letters FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated admin can insert letters" ON letters FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid());
CREATE POLICY "Authenticated admin can update letters" ON letters FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
