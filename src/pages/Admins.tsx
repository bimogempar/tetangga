import { useEffect, useMemo, useState } from 'react';
import { Alert, Badge, Button, Card, Empty, Loading, SearchSelect } from '../components/ui';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { errorMessage, formatDate, maskId } from '../lib/format';

interface AdminProfile {
  id: string;
  display_name: string | null;
  resident_id: string | null;
  is_admin: boolean;
  created_at: string;
}

interface ResidentLite {
  id: string;
  full_name: string;
  nik: string | null;
  birth_date: string | null;
}

export function Admins() {
  const { session } = useAuth();
  const [admins, setAdmins] = useState<AdminProfile[]>([]);
  const [residents, setResidents] = useState<ResidentLite[]>([]);
  const [loading, setLoading] = useState(true);
  const [residentId, setResidentId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    const [prof, res] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, display_name, resident_id, is_admin, created_at')
        .eq('is_admin', true)
        .order('display_name'),
      supabase.from('residents').select('id, full_name, nik, birth_date').order('full_name'),
    ]);
    if (prof.error) setError(errorMessage(prof.error, 'Gagal memuat daftar admin. Pastikan migration 005 sudah dijalankan.'));
    if (res.error) console.warn(res.error.message);
    setAdmins((prof.data as AdminProfile[]) ?? []);
    setResidents((res.data as ResidentLite[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  const options = useMemo(
    () =>
      residents
        .filter((r) => r.nik && r.birth_date)
        .map((r) => ({
          value: r.id,
          label: r.full_name,
          sub: `NIK ${maskId(r.nik)} · lahir ${formatDate(r.birth_date)}`,
        })),
    [residents]
  );

  const selected = residents.find((r) => r.id === residentId) ?? null;
  const residentById = useMemo(() => new Map(residents.map((r) => [r.id, r])), [residents]);

  async function addAdmin() {
    if (!selected?.nik) return setError('Pilih warga yang punya NIK dan tanggal lahir.');
    setSaving(true);
    setError(null);
    setNotice(null);
    const { data, error: rpcError } = await supabase.rpc('create_admin', { p_nik: selected.nik });
    setSaving(false);
    if (rpcError) return setError(errorMessage(rpcError, 'Gagal menjadikan admin.'));
    setNotice(
      `${data ?? selected.full_name} sekarang terdaftar sebagai admin. Login pakai NIK ${selected.nik} dan tanggal lahir ${formatDate(selected.birth_date)}.`
    );
    setResidentId('');
    await load();
  }

  return (
    <>
      <Alert message={error} />
      <Alert message={notice} tone="success" />

      <Card>
        <h3 className="section-title" style={{ marginTop: 0 }}>
          Tambah Admin
        </h3>
        <div className="muted" style={{ marginBottom: 10 }}>
          Pilih warga yang sudah punya NIK dan tanggal lahir. Admin baru login memakai NIK + tanggal lahir warga tersebut.
        </div>
        <SearchSelect
          label="Pilih warga"
          options={options}
          value={residentId}
          onChange={setResidentId}
          placeholder="Ketik nama atau NIK warga..."
        />
        {selected ? (
          <div className="muted" style={{ color: 'var(--primary)', marginTop: -6, marginBottom: 12 }}>
            Terpilih: {selected.full_name} · NIK {selected.nik} · lahir {formatDate(selected.birth_date)}
          </div>
        ) : null}
        <Button onClick={addAdmin} disabled={saving || !selected}>
          {saving ? 'Memproses...' : 'Jadikan Admin'}
        </Button>
      </Card>

      <h3 className="section-title">Daftar Admin ({admins.length})</h3>
      {loading ? (
        <Loading />
      ) : admins.length === 0 ? (
        <Card>
          <Empty text="Belum ada admin." />
        </Card>
      ) : (
        <Card>
          {admins.map((p) => {
            const r = p.resident_id ? residentById.get(p.resident_id) : undefined;
            return (
              <div key={p.id} className="row divider-row">
                <div className="grow">
                  <div style={{ fontWeight: 700 }}>{p.display_name ?? 'Admin'}</div>
                  <div className="muted">
                    {r
                      ? `NIK ${maskId(r.nik)} · lahir ${formatDate(r.birth_date)}`
                      : 'Data warga belum terhubung'}
                  </div>
                </div>
                {p.id === session?.user.id ? <Badge label="Anda" tone="success" /> : null}
              </div>
            );
          })}
        </Card>
      )}
    </>
  );
}
