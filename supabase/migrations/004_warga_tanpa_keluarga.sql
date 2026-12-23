-- Migration 004: warga boleh dilepas dari keluarga (tanpa KK)
ALTER TABLE residents ALTER COLUMN family_id DROP NOT NULL;
