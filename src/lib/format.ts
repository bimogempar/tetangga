const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function maskId(value: string | null | undefined) {
  if (!value) return '-';
  if (value.length <= 8) return value;
  return `${value.slice(0, 6)}${'•'.repeat(value.length - 10)}${value.slice(-4)}`;
}

export function formatDate(value: string | null | undefined) {
  if (!value) return '-';
  const d = new Date(value);
  if (isNaN(d.getTime())) return value;
  return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatDateDash(value: string | null | undefined) {
  if (!value) return '-';
  const d = new Date(value);
  if (isNaN(d.getTime())) return value;
  return `${String(d.getDate()).padStart(2, '0')} - ${String(d.getMonth() + 1).padStart(2, '0')} - ${d.getFullYear()}`;
}

export function generationOf(birthDate: string | null | undefined) {
  if (!birthDate) return 'Belum diisi';
  const year = Number(birthDate.slice(0, 4));
  if (year >= 2013) return 'Gen Alpha';
  if (year >= 1997) return 'Gen Z';
  if (year >= 1981) return 'Milenial';
  if (year >= 1965) return 'Gen X';
  if (year >= 1946) return 'Baby Boomer';
  return 'Pre-Boomer';
}

export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function isDigits16(value: string) {
  return /^\d{16}$/.test(value);
}

export function errorMessage(error: { code?: string; message?: string } | null | undefined, fallback: string) {
  if (!error) return fallback;
  if (error.code === '23505') {
    const msg = error.message || '';
    if (msg.includes('nik')) return 'NIK sudah terdaftar.';
    if (msg.includes('kk_number')) return 'Nomor KK sudah terdaftar.';
    if (msg.includes('idx_single_head_of_family')) return 'Keluarga ini sudah memiliki kepala keluarga.';
    return 'Data duplikat: sudah terdaftar.';
  }
  return error.message || fallback;
}
