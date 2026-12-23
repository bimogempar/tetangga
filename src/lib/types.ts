export type MaritalStatus = 'belum_menikah' | 'menikah' | 'cerai_hidup' | 'cerai_mati';
export type LetterStatus = 'draft' | 'issued' | 'printed';
export type Gender = 'L' | 'P';

export interface Dawis {
  id: string;
  name: string;
  leader_name: string | null;
}

export interface Family {
  id: string;
  dawis_id: string | null;
  kk_number: string | null;
  address: string;
  notes: string | null;
  created_at: string;
  dawis?: { name: string; leader_name: string | null } | null;
}

export interface Resident {
  id: string;
  family_id: string | null;
  nik: string | null;
  full_name: string;
  birth_date: string | null;
  birthplace: string | null;
  gender: Gender | null;
  religion: string | null;
  occupation: string | null;
  marital_status: MaritalStatus | null;
  relationship_to_head: string | null;
  is_head_of_family: boolean;
  created_at: string;
  families?: { id: string; kk_number: string | null; address: string } | null;
}

export interface Letter {
  id: string;
  resident_id: string;
  created_by: string | null;
  letter_number: string | null;
  letter_type: string;
  purpose: string;
  purposes?: string[] | null;
  purpose_other?: string | null;
  destination: string | null;
  status: LetterStatus;
  issued_at: string | null;
  created_at: string;
  residents?: {
    full_name: string;
    nik: string | null;
    birth_date?: string | null;
    birthplace?: string | null;
    gender?: Gender | null;
    religion?: string | null;
    occupation?: string | null;
    families?: { address: string; kk_number?: string | null } | null;
  } | null;
}

export const LETTER_PURPOSES = [
  'KTP',
  'Kartu Keluarga',
  'Surat Nikah',
  'Surat Bepergian',
  'Kelahiran',
  'Kematian',
  'Ket Tidak Mampu untuk Sekolah',
  'Ket Tidak Mampu Berobat',
  'Beasiswa',
  'Pindah Tempat / Domisili',
  'Keterangan Belum Menikah',
  'SKCK',
  'Surat Tanda Bukti Diri',
  'Surat Ket Suami/Istri di Luar Kota',
  'Surat Ket Status Pekerjaan',
  'Surat Keterangan Usaha',
  'Surat Ket Masih Sekolah/Kuliah',
  'Surat Ket Ahli Waris',
  'Surat Keterangan Domisili',
  'Lainnya',
];

export interface ResidentFilter {
  gender?: 'L' | 'P' | 'none';
  marital?: string;
  generation?: string;
}

export interface FamilyFilter {
  dawis?: string;
}

export const GENDER_LABELS: Record<string, string> = {
  L: 'Laki-laki',
  P: 'Perempuan',
};

export const MARITAL_LABELS: Record<string, string> = {
  belum_menikah: 'Belum Menikah',
  menikah: 'Menikah',
  cerai_hidup: 'Cerai Hidup',
  cerai_mati: 'Cerai Mati',
};

export const LETTER_TYPES = [
  'Surat Pengantar KTP',
  'Surat Pengantar Administrasi Kelurahan/Kecamatan',
  'Surat Keterangan Domisili',
];

export const LETTER_STATUS_LABELS: Record<LetterStatus, string> = {
  draft: 'Draft',
  issued: 'Diterbitkan',
  printed: 'Dicetak',
};
