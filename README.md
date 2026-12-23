# Tetangga

Aplikasi administrasi lingkungan RT 02 / RW 01 — React + Vite + TypeScript + Supabase. Web responsif (mobile friendly), siap deploy ke Vercel.

## Setup

1. Buat project Supabase (free tier).
2. Buka SQL Editor, jalankan berurutan: `supabase/migrations/001_initial_schema.sql`, `supabase/migrations/002_feedback.sql`, `supabase/migrations/003_surat_fields.sql`, `supabase/migrations/004_warga_tanpa_keluarga.sql`, `supabase/migrations/005_kelola_admin.sql`, lalu `supabase/seed.sql` (data dari Excel DAWIS 1–3; opsional kalau mau mulai kosong).
3. Jalankan `supabase/admin_setup.sql` untuk membuat akun admin TRI WIJOSO SUDIRO (login: NIK `3520062505570002` + tanggal lahir `1957-05-25`). Akun Auth memakai email sintetis `<NIK>@tetangga.local` dengan password = tanggal lahir (YYYY-MM-DD). `profiles.display_name` dipakai sebagai penanda tangan surat.
4. Salin `.env.example` menjadi `.env`, isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY` (Project Settings → API, nama lama: anon key). Jangan pernah pakai `service_role` / secret key di frontend.
5. `npm install` lalu `npm run dev`, buka `http://localhost:5173`.

## Deploy ke Vercel (free)

1. Push repo ke GitHub.
2. Import project di Vercel. `vercel.json` sudah mengatur build `npm run build`, output `dist`.
3. Tambahkan environment variables `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY` di Vercel → Settings → Environment Variables.
4. Deploy.

## Fitur

- Login admin via Supabase Auth (email + password).
- Dashboard: total keluarga, warga, surat, aktivitas terbaru.
- Keluarga: daftar, cari (KK / nama kepala keluarga), tambah, edit, detail anggota.
- Warga: daftar, cari (nama / NIK), filter kepala keluarga, tambah, edit.
- Surat pengantar: pilih warga, jenis surat, keperluan, tujuan, nomor surat opsional, pratinjau, cetak (browser print), riwayat.

## Catatan keamanan

RLS aktif. Tahap ini belum ada tabel role: semua akun `authenticated` dianggap admin RT, dan tidak ada policy DELETE. Buat akun Auth hanya untuk pengurus RT.
