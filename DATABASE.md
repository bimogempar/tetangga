# Tetangga — Database Design

**Project:** Tetangga  
**Document:** Database Design  
**Version:** 1.0.0  
**Status:** Draft — rancangan awal untuk direview sebelum dibuat menjadi SQL DDL  
**Database:** Supabase PostgreSQL

---

## 1. Purpose

Dokumen ini mendefinisikan struktur database awal Tetangga sebagai acuan sebelum pembuatan SQL DDL dan implementasi frontend.

Prinsip desain:

- Gunakan UUID sebagai primary key internal.
- Pisahkan data keluarga dari data individu warga.
- Hubungkan anggota keluarga melalui `family_id`.
- Simpan riwayat surat sebagai satu record untuk setiap surat.
- Gunakan Supabase Auth untuk autentikasi; jangan membuat sistem penyimpanan password sendiri.
- Lindungi data pribadi menggunakan PostgreSQL constraints dan Supabase Row Level Security (RLS).

## 2. Initial Schema Scope

Tabel yang masuk rancangan awal:

| Table       | Purpose                                                  |
| ----------- | -------------------------------------------------------- |
| `profiles`  | Profil aplikasi yang terhubung dengan akun Supabase Auth |
| `families`  | Data keluarga dan nomor KK                               |
| `residents` | Data individu warga                                      |
| `letters`   | Riwayat surat yang dibuat                                |

Tabel yang ditunda:

- `letter_templates`: format template akan ditentukan setelah contoh surat aktual tersedia.
- `patrol_schedules`: jadwal jaga pos kamling.
- `patrol_attendances`: pencatatan kehadiran jaga.
- Tabel organisasi/roles: detail pengurus RT/RW dan Karang Taruna belum dirancang pada tahap ini.

## 3. Entity Relationship Diagram

```mermaid
erDiagram
    AUTH_USERS ||--o| PROFILES : authenticates
    RESIDENTS ||--o| PROFILES : linked_to
    FAMILIES ||--o{ RESIDENTS : contains
    RESIDENTS ||--o{ LETTERS : subject_of
    PROFILES ||--o{ LETTERS : creates

    PROFILES {
        uuid id PK
        uuid resident_id FK
        text display_name
        timestamptz created_at
        timestamptz updated_at
    }

    FAMILIES {
        uuid id PK
        varchar kk_number UK
        text address
        text notes
        timestamptz created_at
        timestamptz updated_at
    }

    RESIDENTS {
        uuid id PK
        uuid family_id FK
        varchar nik UK
        varchar full_name
        date birth_date
        varchar marital_status
        varchar relationship_to_head
        boolean is_head_of_family
        timestamptz created_at
        timestamptz updated_at
    }

    LETTERS {
        uuid id PK
        uuid resident_id FK
        uuid created_by FK
        varchar letter_number
        varchar letter_type
        text purpose
        varchar destination
        varchar status
        date issued_at
        text document_path
        timestamptz created_at
        timestamptz updated_at
    }
```

`AUTH_USERS` pada diagram adalah tabel internal milik Supabase Auth (`auth.users`), bukan tabel yang dibuat atau dikelola langsung oleh aplikasi.

## 4. Table Definitions

### 4.1 `profiles`

Menyimpan profil aplikasi yang terkait dengan akun autentikasi Supabase.

| Column         | PostgreSQL Type | Constraints                               | Description                      |
| -------------- | --------------- | ----------------------------------------- | -------------------------------- |
| `id`           | `uuid`          | PK, FK → `auth.users.id`                  | ID akun Supabase Auth            |
| `resident_id`  | `uuid`          | FK → `residents.id`, UNIQUE, NULL allowed | Warga yang terhubung dengan akun |
| `display_name` | `text`          | NULL allowed                              | Nama tampilan akun               |
| `created_at`   | `timestamptz`   | NOT NULL                                  | Waktu record dibuat              |
| `updated_at`   | `timestamptz`   | NOT NULL                                  | Waktu record diperbarui          |

**Notes:**

- `profiles.id` mengikuti ID dari Supabase Auth.
- Password dan credential autentikasi tidak disimpan di tabel ini.
- `resident_id` dibuat nullable agar akun administrator dapat dibuat terlebih dahulu sebelum seluruh data warga dimasukkan.
- Satu warga maksimal terhubung ke satu profile pada model awal.
- Belum ada kolom `role` karena desain role dan permission ditunda.
- Ketua RT dapat dihubungkan ke record warga jika data dirinya juga tercatat sebagai warga.

### 4.2 `families`

Menyimpan data satu keluarga berdasarkan nomor Kartu Keluarga.

| Column       | PostgreSQL Type | Constraints      | Description             |
| ------------ | --------------- | ---------------- | ----------------------- |
| `id`         | `uuid`          | PK               | ID internal keluarga    |
| `kk_number`  | `varchar(16)`   | NOT NULL, UNIQUE | Nomor Kartu Keluarga    |
| `address`    | `text`          | NOT NULL         | Alamat keluarga         |
| `notes`      | `text`          | NULL allowed     | Catatan tambahan        |
| `created_at` | `timestamptz`   | NOT NULL         | Waktu record dibuat     |
| `updated_at` | `timestamptz`   | NOT NULL         | Waktu record diperbarui |

**Rules:**

- Satu record `families` merepresentasikan satu keluarga/KK.
- `kk_number` disimpan sebagai string, bukan angka, agar format dan leading zero tetap terjaga.
- Nomor KK harus terdiri dari 16 digit. Validasi format akan diterapkan pada database dan/atau aplikasi.
- Alamat utama anggota keluarga mengikuti alamat pada tabel `families`.

### 4.3 `residents`

Menyimpan data individu warga. Setiap warga terhubung ke satu keluarga aktif pada model awal.

| Column                 | PostgreSQL Type | Constraints                  | Description                                                            |
| ---------------------- | --------------- | ---------------------------- | ---------------------------------------------------------------------- |
| `id`                   | `uuid`          | PK                           | ID internal warga                                                      |
| `family_id`            | `uuid`          | NOT NULL, FK → `families.id` | Keluarga tempat warga terdaftar                                        |
| `nik`                  | `varchar(16)`   | NOT NULL, UNIQUE             | Nomor Induk Kependudukan                                               |
| `full_name`            | `varchar(150)`  | NOT NULL                     | Nama lengkap                                                           |
| `birth_date`           | `date`          | NULL allowed                 | Tanggal lahir                                                          |
| `marital_status`       | `varchar(30)`   | NULL allowed                 | Status perkawinan                                                      |
| `relationship_to_head` | `varchar(50)`   | NULL allowed                 | Hubungan dengan kepala keluarga, misalnya kepala keluarga, istri, anak |
| `is_head_of_family`    | `boolean`       | NOT NULL, default `false`    | Penanda kepala keluarga                                                |
| `created_at`           | `timestamptz`   | NOT NULL                     | Waktu record dibuat                                                    |
| `updated_at`           | `timestamptz`   | NOT NULL                     | Waktu record diperbarui                                                |

**Rules:**

- NIK disimpan sebagai string, bukan angka.
- NIK harus unik dan terdiri dari 16 digit.
- `family_id` wajib diisi.
- `is_head_of_family` digunakan untuk menandai kepala keluarga.
- Maksimal satu warga aktif ditandai sebagai kepala keluarga untuk satu keluarga. Aturan ini dapat ditegakkan menggunakan partial unique index.
- `relationship_to_head` bersifat opsional dan membantu menjelaskan relasi anggota keluarga.
- Alamat warga ditampilkan dari `families.address` pada model awal, sehingga alamat tidak perlu diduplikasi di setiap record warga.

**Initial marital status values:**

- `belum_menikah`
- `menikah`
- `cerai_hidup`
- `cerai_mati`

Nilai dapat disesuaikan jika istilah yang digunakan pada data Excel atau administrasi setempat berbeda.

### 4.4 `letters`

Menyimpan satu record untuk setiap surat yang dibuat oleh administrator.

| Column          | PostgreSQL Type | Constraints                      | Description                                     |
| --------------- | --------------- | -------------------------------- | ----------------------------------------------- |
| `id`            | `uuid`          | PK                               | ID internal surat                               |
| `resident_id`   | `uuid`          | NOT NULL, FK → `residents.id`    | Warga yang menjadi subjek surat                 |
| `created_by`    | `uuid`          | NULL allowed, FK → `profiles.id` | Akun pembuat surat                              |
| `letter_number` | `varchar(100)`  | NULL allowed                     | Nomor surat                                     |
| `letter_type`   | `varchar(100)`  | NOT NULL                         | Jenis surat                                     |
| `purpose`       | `text`          | NOT NULL                         | Keperluan surat                                 |
| `destination`   | `varchar(150)`  | NULL allowed                     | Tujuan surat, misalnya kelurahan atau kecamatan |
| `status`        | `varchar(20)`   | NOT NULL, default `draft`        | Status surat                                    |
| `issued_at`     | `date`          | NULL allowed                     | Tanggal surat diterbitkan                       |
| `document_path` | `text`          | NULL allowed                     | Lokasi file dokumen jika disimpan               |
| `created_at`    | `timestamptz`   | NOT NULL                         | Waktu record dibuat                             |
| `updated_at`    | `timestamptz`   | NOT NULL                         | Waktu record diperbarui                         |

**Initial status values:**

- `draft`: surat masih disiapkan.
- `issued`: surat sudah diperiksa dan diterbitkan.
- `printed`: surat sudah dicetak.

**Rules:**

- Satu surat memiliki satu record.
- Surat terkait dengan satu warga melalui `resident_id`.
- `created_by` mencatat akun yang membuat surat. Kolom boleh NULL pada proses import atau data historis, tetapi aplikasi sebaiknya mengisinya untuk surat baru.
- `letter_number` boleh NULL selama format penomoran belum disepakati.
- File PDF tidak wajib disimpan pada tahap awal; dokumen dapat dihasilkan untuk preview/print. Jika disimpan, gunakan Supabase Storage dan simpan path-nya di `document_path`.
- Jangan menghapus data warga yang masih menjadi referensi surat. Gunakan mekanisme arsip/nonaktif pada tahap implementasi jika diperlukan.

## 5. Relationships and Cardinality

| Relationship              | Cardinality        | Explanation                                    |
| ------------------------- | ------------------ | ---------------------------------------------- |
| `families` → `residents`  | One-to-Many        | Satu keluarga memiliki banyak anggota          |
| `residents` → `profiles`  | One-to-Zero-or-One | Satu warga dapat memiliki maksimal satu akun   |
| `auth.users` → `profiles` | One-to-Zero-or-One | Satu akun Auth memiliki maksimal satu profile  |
| `residents` → `letters`   | One-to-Many        | Satu warga dapat menjadi subjek beberapa surat |
| `profiles` → `letters`    | One-to-Many        | Satu akun dapat membuat beberapa surat         |

## 6. Indexes and Constraints

Index/constraint yang direkomendasikan:

- Primary key pada seluruh tabel.
- Unique constraint pada `families.kk_number`.
- Unique constraint pada `residents.nik`.
- Unique constraint pada `profiles.resident_id` (NULL diperbolehkan).
- Index pada `residents.family_id`.
- Index pada `letters.resident_id`.
- Index pada `letters.created_by`.
- Index pada `letters.created_at`.
- Partial unique index pada `residents.family_id` untuk memastikan maksimal satu kepala keluarga per keluarga.

Validasi digit NIK dan nomor KK sebaiknya menggunakan `CHECK` constraint, selain validasi di frontend.

## 7. Authentication and Authorization Notes

### 7.1 Supabase Auth

Autentikasi menggunakan Supabase Auth. Tabel `profiles` hanya menyimpan informasi profil dan relasi akun.

Ketua RT membayangkan login menggunakan NIK. Namun, Supabase Auth tidak menyediakan username NIK sebagai metode login native. Pilihan implementasi perlu diputuskan sebelum fitur login dibuat, misalnya:

- Menggunakan email/nomor telepon sebagai credential Auth, sementara NIK digunakan untuk pencarian atau identifikasi akun; atau
- Membuat alur login khusus melalui backend/Edge Function yang memetakan NIK ke credential Auth secara aman.

Jangan menggunakan NIK sebagai password dan jangan menyimpan password dalam bentuk plaintext atau hash buatan sendiri di tabel aplikasi.

### 7.2 Row Level Security (RLS)

RLS harus diaktifkan pada seluruh tabel yang diakses melalui Supabase client.

Arah kebijakan:

- Akses administratif hanya untuk akun yang telah diotorisasi.
- Portal warga nantinya hanya dapat membaca data pribadi dan data keluarga yang diizinkan.
- Warga tidak dapat mengubah data kependudukan sendiri.
- Data surat hanya dapat diakses oleh administrator pada tahap awal, kecuali kebijakan lain ditetapkan kemudian.
- Jangan pernah menaruh `service_role` key di aplikasi frontend.

**Important:** RLS policy final belum ditulis dalam dokumen ini karena model role dan permission memang ditunda. Jangan membuka akses tabel ke `anon` atau seluruh pengguna hanya agar frontend dapat berjalan.

## 8. Data Privacy

Data yang tergolong sensitif pada aplikasi ini:

- NIK.
- Nomor KK.
- Tanggal lahir.
- Alamat tempat tinggal.
- Riwayat administrasi surat.

Ketentuan:

- Batasi akses berdasarkan kebutuhan.
- Hindari menampilkan NIK dan nomor KK lengkap di dashboard atau daftar umum.
- Jangan memasukkan data warga asli ke repository Git.
- Gunakan data dummy/anonim untuk development dan testing.
- Pastikan backup dan akses project Supabase dikelola secara terbatas.

## 9. Data Import from Excel

Ketua RT telah memiliki data awal dalam Excel. Import akan dirancang setelah struktur kolom file diperiksa.

Rencana proses:

1. Periksa header dan format data Excel.
2. Cocokkan data keluarga berdasarkan nomor KK.
3. Validasi NIK dan nomor KK sebagai 16 digit.
4. Deteksi duplikasi NIK dan nomor KK.
5. Tampilkan hasil validasi sebelum data dimasukkan.
6. Import keluarga terlebih dahulu.
7. Import warga dengan menghubungkan `family_id`.
8. Buat ringkasan jumlah data berhasil dan gagal diimport.

Jangan langsung mengasumsikan nama kolom Excel sebelum file aktual diperiksa.

## 10. Future Schema Extensions

Fitur yang sudah dibicarakan tetapi belum termasuk schema awal:

### Pos Kamling

- `patrol_schedules`: jadwal jaga, tanggal, waktu, dan informasi jadwal.
- `patrol_attendances`: warga yang ditugaskan dan status kehadirannya.

### Letter Templates

- `letter_templates`: template dan konfigurasi jenis surat setelah contoh surat aktual tersedia.

### Organizational Structure

- Struktur pengurus RT/RW.
- Keanggotaan Karang Taruna.
- Role dan permission yang lebih terperinci.

Tabel-tabel tersebut akan dirancang sebagai perubahan schema/migration terpisah ketika kebutuhannya sudah jelas.

## 11. Open Decisions

Sebelum DDL final dibuat, konfirmasi hal-hal berikut:

1. Apakah nomor KK dan NIK selalu tersedia serta valid 16 digit pada data Excel.
2. Apakah data warga yang pindah akan diarsipkan, dan apakah perlu menyimpan riwayat perpindahan KK.
3. Apakah satu keluarga dapat memiliki lebih dari satu alamat atau alamat domisili berbeda.
4. Apakah nomor surat harus unik secara global atau mengikuti periode/tahun.
5. Apakah surat yang sudah diterbitkan boleh diedit, atau harus dibuat pembatalan dan surat pengganti.
6. Mekanisme autentikasi NIK yang aman.
7. Kebijakan RLS dan permission setelah role ditentukan.

## 12. Implementation Notes

Dokumen ini adalah rancangan struktur, bukan SQL yang sudah dieksekusi.

Setelah review:

1. Finalisasi field dan aturan bisnis.
2. Buat `supabase/migrations/001_initial_schema.sql`.
3. Jalankan SQL pada Supabase SQL Editor atau melalui Supabase CLI.
4. Verifikasi tabel, constraint, index, dan relasi.
5. Tambahkan RLS policies sebelum aplikasi frontend mengakses data.
6. Simpan migration di repository agar perubahan schema dapat dilacak.

---

**End of Database Design — Draft 1.0.0**
