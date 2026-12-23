import { useState } from 'react';
import { AuthProvider, useAuth } from './lib/auth';
import { Alert, Button, Field } from './components/ui';
import { Dashboard } from './pages/Dashboard';
import { Families } from './pages/Families';
import { Residents } from './pages/Residents';
import { Letters } from './pages/Letters';
import { Admins } from './pages/Admins';
import type { FamilyFilter, ResidentFilter } from './lib/types';

type Tab = 'beranda' | 'keluarga' | 'warga' | 'surat' | 'admin';

const TABS: { id: Tab; label: string; title: string; sub: string }[] = [
  { id: 'beranda', label: 'Beranda', title: 'Beranda', sub: 'Ringkasan data keluarga, warga, dan surat pengantar RT 02 / RW 01.' },
  { id: 'keluarga', label: 'Keluarga', title: 'Daftar Keluarga (KK)', sub: 'Kelola data Kartu Keluarga, alamat, dan anggota keluarga.' },
  { id: 'warga', label: 'Warga', title: 'Data Warga', sub: 'Kelola data individu warga yang terhubung dengan Kartu Keluarga.' },
  { id: 'surat', label: 'Surat', title: 'Surat Pengantar & Riwayat', sub: 'Buat surat pengantar warga dan lihat riwayat surat yang pernah diterbitkan.' },
  { id: 'admin', label: 'Admin', title: 'Kelola Admin', sub: 'Tambah dan lihat akun admin yang bisa masuk ke aplikasi.' },
];

function Login() {
  const { signIn } = useAuth();
  const [nik, setNik] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{16}$/.test(nik.trim())) return setError('NIK harus 16 digit angka.');
    if (!birthDate) return setError('Tanggal lahir wajib diisi.');
    setBusy(true);
    setError(null);
    const res = await signIn(nik.trim(), birthDate);
    setBusy(false);
    if (res.error) setError(res.error);
  }

  return (
    <div className="login-wrap">
      <div className="login-logo">🏘️</div>
      <div className="login-title">Tetangga</div>
      <div className="login-sub">Portal Administrasi Lingkungan RT 02 / RW 01</div>
      <form className="card login-card" onSubmit={submit}>
        <h2 style={{ fontSize: 18, margin: '0 0 4px' }}>Masuk Administrator</h2>
        <div className="muted" style={{ marginBottom: 14 }}>
          Gunakan NIK dan tanggal lahir yang terdaftar sebagai admin.
        </div>
        <Alert message={error} />
        <Field
          label="NIK (16 digit)"
          value={nik}
          onChange={(v) => setNik(v.replace(/\D/g, '').slice(0, 16))}
          placeholder="16 digit NIK"
          inputMode="numeric"
          maxLength={16}
        />
        <Field label="Tanggal Lahir" value={birthDate} onChange={setBirthDate} type="date" />
        <Button type="submit" disabled={busy}>
          {busy ? 'Memproses...' : 'Masuk ke Dashboard'}
        </Button>
      </form>
    </div>
  );
}

function Shell() {
  const { session, displayName, loading, signOut } = useAuth();
  const [tab, setTab] = useState<Tab>('beranda');
  const [presetFamily, setPresetFamily] = useState<string | null>(null);
  const [residentFilter, setResidentFilter] = useState<ResidentFilter | null>(null);
  const [familyFilter, setFamilyFilter] = useState<FamilyFilter | null>(null);

  if (loading) return <div className="loading">Memuat...</div>;
  if (!session) return <Login />;

  const active = TABS.find((t) => t.id === tab)!;

  return (
    <div className="page">
      <header className="header">
        <div className="container header-inner">
          <div className="grow">
            <div className="header-top">
              <span className="brand">🏘️ Tetangga</span>
              <h1>{active.title}</h1>
            </div>
            <div className="sub">{active.sub}</div>
          </div>
          <div className="user-box">
            <div className="name">{displayName || session.user.email || 'Admin'}</div>
            <button className="btn-logout" onClick={signOut}>
              Keluar
            </button>
          </div>
        </div>
      </header>
      <nav className="tabs">
        <div className="container tabs-inner">
          {TABS.map((t) => (
            <button
              key={t.id}
              className={`tab ${t.id === tab ? 'active' : ''}`}
              onClick={() => {
                if (t.id === 'warga') setResidentFilter(null);
                if (t.id === 'keluarga') setFamilyFilter(null);
                setTab(t.id);
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
      </nav>
      <main className="container" style={{ paddingBottom: 40 }}>
        {tab === 'beranda' && (
          <Dashboard
            onGoToLetters={() => setTab('surat')}
            onGoToResidents={(filter) => {
              setResidentFilter(filter ?? null);
              setTab('warga');
            }}
            onGoToFamilies={(filter) => {
              setFamilyFilter(filter ?? null);
              setTab('keluarga');
            }}
          />
        )}
        {tab === 'keluarga' && (
          <Families
            presetFilter={familyFilter}
            onClearPreset={() => setFamilyFilter(null)}
            onAddMember={(familyId) => {
              setPresetFamily(familyId);
              setTab('warga');
            }}
          />
        )}
        {tab === 'warga' && (
          <Residents
            presetFamily={presetFamily}
            onConsumed={() => setPresetFamily(null)}
            presetFilter={residentFilter}
            onClearPreset={() => setResidentFilter(null)}
          />
        )}
        {tab === 'surat' && <Letters />}
        {tab === 'admin' && <Admins />}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  );
}
