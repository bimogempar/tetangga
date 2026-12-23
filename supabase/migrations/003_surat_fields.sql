-- Migration 003: field data warga untuk template surat + checklist keperluan surat

ALTER TABLE residents ADD COLUMN religion VARCHAR(50);
ALTER TABLE residents ADD COLUMN occupation VARCHAR(100);
ALTER TABLE residents ADD COLUMN birthplace VARCHAR(100);

ALTER TABLE letters ADD COLUMN purposes TEXT[];
ALTER TABLE letters ADD COLUMN purpose_other TEXT;
