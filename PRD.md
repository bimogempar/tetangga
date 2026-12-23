# Tetangga — Product Requirements Document (PRD)

**Project:** Tetangga  
**Document:** Product Requirements Document  
**Version:** 1.0.0  
**Status:** Draft — berdasarkan hasil diskusi awal  
**Primary language:** Bahasa Indonesia untuk UI/UX; English untuk nama teknis, kode, dan dokumentasi sistem.

---

## 1. Overview

Tetangga adalah aplikasi administrasi lingkungan untuk membantu pengelolaan data keluarga dan warga di lingkungan RT 02 / RW 01.

Aplikasi ini mengadopsi pendekatan sederhana seperti HRIS: data individu dikelola sebagai data warga, sementara hubungan antarwarga dikelompokkan berdasarkan Kartu Keluarga (KK).

Aplikasi direncanakan berbasis web responsif agar dapat digunakan melalui desktop maupun perangkat mobile. Backend dan database menggunakan Supabase.

## 2. Goals

1. Mendigitalisasi pencatatan data keluarga dan warga.
2. Memudahkan Ketua RT mengelola dan mencari data warga.
3. Menjadi sumber data yang terstruktur untuk kebutuhan administrasi RT.
4. Memudahkan pembuatan dan pencatatan surat pengantar.
5. Menjadi fondasi untuk pengembangan fitur kegiatan lingkungan, termasuk jadwal jaga pos kamling.

## 3. Target Users

### 3.1 Ketua RT / Administrator

Pengguna utama pada tahap awal. Ketua RT membutuhkan kemampuan untuk:

- Mengakses aplikasi melalui akun yang telah dibuatkan.
- Melihat ringkasan data warga dan keluarga.
- Menambah, melihat, memperbarui, dan menonaktifkan data keluarga maupun warga.
- Mencari warga berdasarkan nama, NIK, atau nomor KK.
- Membuat dan mencetak surat pengantar.
- Melihat riwayat surat yang pernah diterbitkan.

### 3.2 Warga

Warga direncanakan dapat memiliki akun untuk mengakses informasi yang berkaitan dengan dirinya dan keluarganya.

Batasan akses warga:

- Hanya melihat data pribadi dan informasi keluarga yang memang diizinkan.
- Tidak dapat mengubah data kependudukan.
- Tidak dapat membuat atau menerbitkan surat secara mandiri.
- Tidak dapat melihat data pribadi keluarga lain.

**Catatan:** Portal warga merupakan bagian dari arah produk, tetapi aktivasi akun warga dan detail hak aksesnya belum menjadi fokus implementasi awal. Detail role dan permission akan ditentukan dalam dokumen terpisah pada tahap berikutnya.

## 4. Scope

### 4.1 Initial Scope

Fokus implementasi awal:

- Fondasi project dan koneksi Supabase.
- Pengelolaan data keluarga.
- Pengelolaan data warga.
- Pencatatan dan pembuatan surat oleh Ketua RT.
- Dasar autentikasi untuk administrator.

### 4.2 Planned Scope — Later Phase

Fitur berikut tetap menjadi arah pengembangan, tetapi tidak wajib tersedia pada rilis awal:

- Portal warga dan akses akun masing-masing warga.
- Jadwal jaga pos kamling.
- Pencatatan kehadiran jaga pos kamling.
- Pengelolaan kegiatan atau keanggotaan Karang Taruna.
- Pengelolaan template surat yang lebih fleksibel.
- Laporan administrasi yang lebih lengkap.
- Dukungan beberapa RT/RW atau wilayah dalam satu instalasi.

### 4.3 Out of Scope for Initial Release

- Integrasi langsung dengan database Dukcapil atau sistem pemerintah.
- Perubahan data kependudukan secara mandiri oleh warga.
- Pengajuan surat secara self-service oleh warga.
- Pengelolaan kas, iuran, atau pembayaran.
- Aplikasi native Android/iOS terpisah.

## 5. Functional Requirements

### 5.1 Family Management

Administrator dapat:

- Melihat daftar keluarga.
- Menambahkan data keluarga.
- Memperbarui data keluarga.
- Melihat seluruh anggota keluarga.
- Mencari keluarga menggunakan nomor KK atau nama kepala keluarga.

Data keluarga minimal:

- Nomor KK.
- Alamat lengkap.
- Catatan tambahan (opsional).

Satu keluarga memiliki satu nomor KK dan dapat memiliki beberapa anggota keluarga.

### 5.2 Resident Management

Administrator dapat:

- Melihat daftar warga.
- Menambahkan data warga ke dalam keluarga.
- Memperbarui data warga.
- Melihat detail warga dan informasi keluarganya.
- Mencari warga berdasarkan nama atau NIK.

Data warga minimal:

- Nama lengkap.
- NIK.
- Tanggal lahir.
- Status perkawinan.
- Keluarga tempat warga terdaftar.
- Keterangan hubungan dengan kepala keluarga (opsional).
- Penanda kepala keluarga.

Alamat utama warga mengikuti alamat keluarga. Jika suatu saat dibutuhkan alamat domisili berbeda, field khusus dapat ditambahkan melalui perubahan schema.

### 5.3 Letter Management

Pada tahap awal, surat dibuat oleh Ketua RT, bukan oleh warga secara mandiri.

Alur dasar:

1. Administrator memilih warga yang membutuhkan surat.
2. Administrator memilih jenis surat.
3. Administrator mengisi keperluan atau tujuan surat.
4. Sistem menyiapkan dokumen berdasarkan data warga dan keluarga yang tersedia.
5. Administrator memeriksa dokumen.
6. Dokumen dicetak untuk ditandatangani Ketua RT dan diberi cap jika diperlukan.
7. Sistem menyimpan riwayat surat.

Jenis surat awal yang direncanakan:

- Surat Pengantar KTP.
- Surat Pengantar Administrasi Kelurahan/Kecamatan.
- Surat Keterangan Domisili.

Daftar jenis surat dan format final akan disesuaikan dengan contoh dokumen yang digunakan di lingkungan RT.

#### Draft isi surat pengantar

> Berikut surat pengantar yang diberikan oleh RT untuk keperluan [keperluan] ke [tujuan, misalnya kelurahan atau kecamatan].

Bagian akhir dokumen memuat tempat dan tanggal, nama Ketua RT, jabatan, serta ruang tanda tangan dan cap jika digunakan.

Template ini masih berupa boilerplate dan belum dianggap sebagai format surat resmi final.

### 5.4 Dashboard

Dashboard awal dapat menampilkan:

- Total keluarga.
- Total warga.
- Jumlah surat yang tercatat.
- Aktivitas administrasi terbaru.

Angka pada dashboard harus dihitung dari data yang tersimpan, bukan dimasukkan secara manual.

## 6. Non-Functional Requirements

### 6.1 Responsive Interface

Aplikasi harus dapat digunakan pada layar desktop, tablet, dan smartphone melalui browser.

### 6.2 Usability

- UI/UX menggunakan Bahasa Indonesia.
- Navigasi dibuat sederhana dan mudah dipahami pengguna non-teknis.
- Form memiliki label dan validasi yang jelas.
- Pesan sukses dan gagal menggunakan bahasa yang mudah dipahami.

### 6.3 Security and Privacy

Data NIK, nomor KK, tanggal lahir, dan alamat merupakan data pribadi yang harus dilindungi.

Persyaratan minimum:

- Gunakan Supabase Auth untuk autentikasi.
- Aktifkan Row Level Security (RLS) pada tabel yang terekspos melalui Supabase API.
- Akses administratif hanya diberikan kepada akun yang berwenang.
- Warga hanya boleh membaca data milik sendiri dan informasi keluarga yang memang diizinkan setelah portal warga diaktifkan.
- Jangan pernah menaruh Supabase `service_role` key di frontend.
- Jangan menyimpan password dalam tabel aplikasi.
- Hindari menampilkan NIK atau nomor KK lengkap pada halaman yang tidak memerlukannya.
- Perubahan data penting perlu dapat ditelusuri pada pengembangan berikutnya.

### 6.4 Data Integrity

- NIK harus unik untuk setiap warga.
- Nomor KK harus unik untuk setiap keluarga.
- Setiap warga harus terhubung ke satu keluarga pada model awal.
- Data yang masih direferensikan oleh riwayat surat tidak boleh dihapus sembarangan.
- Gunakan UUID sebagai primary key internal.

## 7. Technology Stack

| Layer            | Technology                        |
| ---------------- | --------------------------------- |
| Frontend         | React                             |
| Language         | TypeScript                        |
| Build Tool       | Vite                              |
| Styling          | Tailwind CSS                      |
| UI Components    | shadcn/ui                         |
| Backend Platform | Supabase                          |
| Database         | PostgreSQL                        |
| Authentication   | Supabase Auth                     |
| File Storage     | Supabase Storage, jika diperlukan |
| Deployment       | Ditentukan kemudian               |

## 8. Initial Data Model

Tabel inti yang direncanakan:

- `profiles`: profil akun aplikasi yang terhubung dengan Supabase Auth.
- `families`: data keluarga dan nomor KK.
- `residents`: data individu warga.
- `letters`: riwayat surat yang dibuat.

Detail field, tipe data, constraint, index, dan relasi dijelaskan di `DATABASE.md`.

Tabel untuk template surat dan jadwal pos kamling belum dimasukkan ke schema awal. Kebutuhannya akan ditinjau ketika modul terkait mulai dikerjakan.

## 9. Development Milestones

### Milestone 1 — Documentation and Database Foundation

- Finalisasi PRD.
- Finalisasi `DATABASE.md`.
- Review ERD dan aturan integritas data.
- Menyusun SQL DDL untuk Supabase.

### Milestone 2 — Project Setup and Authentication

- Inisialisasi React + Vite + TypeScript.
- Konfigurasi Supabase client.
- Menyiapkan autentikasi administrator.
- Menyiapkan proteksi halaman dan RLS.

### Milestone 3 — Family and Resident Management

- Daftar dan detail keluarga.
- Tambah dan edit keluarga.
- Daftar dan detail warga.
- Tambah dan edit warga.
- Pencarian warga dan keluarga.
- Evaluasi kebutuhan impor data dari Excel milik Ketua RT.

### Milestone 4 — Letter Management

- Form pembuatan surat.
- Pengisian data berdasarkan warga terpilih.
- Preview dan print dokumen.
- Penyimpanan riwayat surat.

### Milestone 5 — Future Enhancements

- Portal warga.
- Pos kamling.
- Karang Taruna.
- Laporan dan fitur administrasi tambahan.

## 10. Assumptions and Open Decisions

Hal-hal berikut belum dikunci dan perlu dikonfirmasi sebelum implementasi terkait:

1. Apakah data Excel yang sudah dimiliki Ketua RT akan menjadi sumber impor awal, dan bagaimana format kolomnya.
2. Apakah satu warga dapat berpindah KK atau memiliki riwayat keluarga. Model awal mengasumsikan satu keluarga aktif per warga.
3. Apakah warga yang pindah atau tidak lagi berdomisili akan diarsipkan, bukan dihapus.
4. Format nomor surat, aturan penomoran, dan format final surat yang digunakan RT.
5. Metode login administrator. NIK dapat menjadi identifier yang dikenali pengguna, tetapi Supabase Auth tidak menyediakan login NIK native; mekanisme autentikasinya perlu dirancang tanpa menyimpan password sendiri.
6. Detail role dan permission akan ditentukan kemudian.

---

**End of PRD — Draft 1.0.0**
