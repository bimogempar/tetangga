-- Migration 002: dawis, gender, nullable NIK/KK for imported data, delete policies

-- Dawis (kelompok dasawisma)
CREATE TABLE dawis (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL UNIQUE,
    leader_name VARCHAR(150),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER update_dawis_updated_at BEFORE UPDATE ON dawis FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

ALTER TABLE families ADD COLUMN dawis_id UUID REFERENCES dawis(id) ON DELETE SET NULL;
CREATE INDEX idx_families_dawis_id ON families(dawis_id);

-- Gender warga: L = laki-laki, P = perempuan
ALTER TABLE residents ADD COLUMN gender VARCHAR(1) CHECK (gender IN ('L', 'P'));

-- Data Excel 2025 punya KK/NIK kosong/tidak valid; tetap diimpor dengan nilai NULL.
-- CHECK 16 digit tetap berlaku untuk nilai yang terisi.
ALTER TABLE families ALTER COLUMN kk_number DROP NOT NULL;
ALTER TABLE residents ALTER COLUMN nik DROP NOT NULL;

-- RLS untuk dawis
ALTER TABLE dawis ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated admin can read dawis" ON dawis FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated admin can insert dawis" ON dawis FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated admin can update dawis" ON dawis FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated admin can delete dawis" ON dawis FOR DELETE TO authenticated USING (true);

-- Policy DELETE untuk fitur hapus
CREATE POLICY "Authenticated admin can delete families" ON families FOR DELETE TO authenticated USING (true);
CREATE POLICY "Authenticated admin can delete residents" ON residents FOR DELETE TO authenticated USING (true);
CREATE POLICY "Authenticated admin can delete letters" ON letters FOR DELETE TO authenticated USING (true);
