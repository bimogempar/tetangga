import { useEffect, useMemo, useState } from 'react';
import { Alert, Badge, Button, Card, Chips, Empty, Field, Loading, Modal, SearchSelect } from '../components/ui';
import { supabase } from '../lib/supabase';
import { errorMessage, formatDate, isDigits16, maskId } from '../lib/format';
import { GENDER_LABELS, MARITAL_LABELS, type Dawis, type Family, type FamilyFilter } from '../lib/types';

interface Member {
  id: string;
  full_name: string;
  nik: string | null;
  birth_date: string | null;
  gender: 'L' | 'P' | null;
  marital_status: string | null;
  relationship_to_head: string | null;
  is_head_of_family: boolean;
}

interface FamilyWithMembers extends Family {
  residents: Member[];
}

interface ResidentLite {
  id: string;
  full_name: string;
  nik: string | null;
  family_id: string | null;
}

const emptyForm = { kk_number: '', address: '', notes: '', dawis_id: '' };

export function Families({
  onAddMember,
  presetFilter,
  onClearPreset,
}: {
  onAddMember: (familyId: string) => void;
  presetFilter?: FamilyFilter | null;
  onClearPreset?: () => void;
}) {
  const [families, setFamilies] = useState<FamilyWithMembers[]>([]);
  const [dawisList, setDawisList] = useState<Dawis[]>([]);
  const [allResidents, setAllResidents] = useState<ResidentLite[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [detailId, setDetailId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<FamilyWithMembers | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function load() {
    const [fam, dawis, res] = await Promise.all([
      supabase
        .from('families')
        .select('*, dawis(name, leader_name), residents(id, full_name, nik, birth_date, gender, marital_status, relationship_to_head, is_head_of_family)')
        .order('created_at', { ascending: false }),
      supabase.from('dawis').select('id, name, leader_name').order('name'),
      supabase.from('residents').select('id, full_name, nik, family_id').order('full_name'),
    ]);
    if (fam.error) console.warn(fam.error.message);
    if (dawis.error) console.warn(dawis.error.message);
    if (res.error) console.warn(res.error.message);
    setFamilies((fam.data as unknown as FamilyWithMembers[]) ?? []);
    setDawisList((dawis.data as Dawis[]) ?? []);
    setAllResidents((res.data as ResidentLite[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  const detail = useMemo(() => families.find((f) => f.id === detailId) ?? null, [families, detailId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return families.filter((f) => {
      const okDawis =
        !presetFilter?.dawis ||
        (presetFilter.dawis === 'none' ? !f.dawis_id : f.dawis_id === presetFilter.dawis);
      if (!okDawis) return false;
      if (!q) return true;
      const head = f.residents.find((m) => m.is_head_of_family) ?? f.residents[0];
      return (f.kk_number ?? '').includes(q) || (head?.full_name.toLowerCase().includes(q) ?? false);
    });
  }, [families, query, presetFilter]);

  const presetLabel = presetFilter?.dawis
    ? presetFilter.dawis === 'none'
      ? 'Dawis: Belum ditentukan'
      : `Dawis: ${dawisList.find((d) => d.id === presetFilter.dawis)?.name ?? 'Dawis'}`
    : '';

  function openAdd() {
    setEditing(null);
    setForm({ ...emptyForm, dawis_id: dawisList[0]?.id ?? '' });
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(f: FamilyWithMembers) {
    setEditing(f);
    setForm({ kk_number: f.kk_number ?? '', address: f.address, notes: f.notes ?? '', dawis_id: f.dawis_id ?? '' });
    setFormError(null);
    setFormOpen(true);
  }

  async function save() {
    const kk = form.kk_number.trim();
    if (kk && !isDigits16(kk)) return setFormError('Nomor KK harus 16 digit angka.');
    if (!form.address.trim()) return setFormError('Alamat wajib diisi.');
    setSaving(true);
    setFormError(null);
    const payload = {
      kk_number: kk || null,
      address: form.address.trim(),
      notes: form.notes.trim() || null,
      dawis_id: form.dawis_id || null,
    };
    const { error } = editing
      ? await supabase.from('families').update(payload).eq('id', editing.id)
      : await supabase.from('families').insert(payload);
    setSaving(false);
    if (error) return setFormError(errorMessage(error, 'Gagal menyimpan data keluarga.'));
    setFormOpen(false);
    await load();
  }

  async function removeFamily(f: FamilyWithMembers) {
    const count = f.residents.length;
    if (!window.confirm(`Hapus keluarga ${f.residents.find((m) => m.is_head_of_family)?.full_name ?? ''}? ${count} anggota keluarga dan riwayat surat mereka akan ikut terhapus.`)) return;
    const { error } = await supabase.from('families').delete().eq('id', f.id);
    if (error) return setNotice(errorMessage(error, 'Gagal menghapus keluarga.'));
    setDetailId(null);
    setNotice(null);
    await load();
  }

  async function addExistingMember(residentId: string) {
    if (!detail) return;
    const { error } = await supabase.from('residents').update({ family_id: detail.id }).eq('id', residentId);
    if (error) return setNotice(errorMessage(error, 'Gagal memindahkan warga.'));
    setNotice(null);
    await load();
  }

  async function removeMember(m: Member) {
    if (!detail) return;
    const confirmText = m.is_head_of_family
      ? `Keluarkan ${m.full_name} (Kepala Keluarga) dari keluarga ini? Warga tetap tersimpan di Data Warga tanpa keluarga, dan keluarga ini tidak punya kepala keluarga sampai diisi lagi.`
      : `Keluarkan ${m.full_name} dari keluarga ini? Warga tetap tersimpan di Data Warga tanpa keluarga.`;
    if (!window.confirm(confirmText)) return;
    const { error } = await supabase
      .from('residents')
      .update({ family_id: null, is_head_of_family: false })
      .eq('id', m.id);
    if (error) return setNotice(errorMessage(error, 'Gagal mengeluarkan warga dari keluarga.'));
    setNotice(null);
    await load();
  }

  const head = detail ? detail.residents.find((m) => m.is_head_of_family) ?? detail.residents[0] : null;
  const memberOptions = detail
    ? allResidents
        .filter((r) => r.family_id !== detail.id)
        .map((r) => ({ value: r.id, label: r.full_name, sub: `NIK ${maskId(r.nik)}` }))
    : [];

  return (
    <>
      <Alert message={notice} />
      {presetFilter?.dawis ? (
        <div className="filter-banner">
          <span>
            Filter dari beranda: <strong>{presetLabel}</strong> · {filtered.length} keluarga
          </span>
          <Button variant="secondary" small onClick={onClearPreset}>
            Hapus filter
          </Button>
        </div>
      ) : null}
      <div className="toolbar">
        <Field label="Cari keluarga" value={query} onChange={(v) => setQuery(v)} placeholder="Cari nomor KK atau nama kepala keluarga" />
        <Button onClick={openAdd}>+ Tambah Keluarga</Button>
      </div>

      {loading ? (
        <Loading />
      ) : filtered.length === 0 ? (
        <Card>
          <Empty text={query || presetFilter?.dawis ? 'Keluarga tidak ditemukan.' : 'Belum ada data keluarga.'} />
        </Card>
      ) : (
        filtered.map((f) => {
          const h = f.residents.find((m) => m.is_head_of_family) ?? f.residents[0];
          return (
            <Card key={f.id} onClick={() => { setNotice(null); setDetailId(f.id); }}>
              <div className="row-top">
                <div className="grow">
                  <h3 className="name">{h?.full_name ?? 'Belum ada kepala keluarga'}</h3>
                  <div className="muted">
                    KK {f.kk_number ? maskId(f.kk_number) : 'belum diisi'} · {f.residents.length} anggota
                  </div>
                  {f.dawis ? (
                    <div className="muted">
                      {f.dawis.name}
                      {f.dawis.leader_name ? ` · Ketua: ${f.dawis.leader_name}` : ''}
                    </div>
                  ) : null}
                </div>
                <Badge label="Detail" />
              </div>
              <div className="muted" style={{ marginTop: 8, fontSize: 13 }}>
                {f.address}
              </div>
            </Card>
          );
        })
      )}

      <Modal open={!!detail} title="Detail Keluarga" onClose={() => setDetailId(null)}>
        {detail ? (
          <>
            <h3 className="name">{head?.full_name ?? 'Belum ada kepala keluarga'}</h3>
            <div className="muted">KK {detail.kk_number ?? 'belum diisi'}</div>
            {detail.dawis ? <div className="muted">{detail.dawis.name} · Ketua: {detail.dawis.leader_name ?? '-'}</div> : null}
            <div className="muted" style={{ marginTop: 8, fontSize: 13 }}>
              {detail.address}
            </div>
            {detail.notes ? <div className="muted">Catatan: {detail.notes}</div> : null}
            <div className="row wrap" style={{ margin: '12px 0' }}>
              <Button variant="secondary" small onClick={() => openEdit(detail)}>
                Edit Keluarga
              </Button>
              <Button variant="secondary" small onClick={() => { const id = detail.id; setDetailId(null); onAddMember(id); }}>
                + Daftarkan Warga Baru
              </Button>
              <Button variant="danger" small onClick={() => removeFamily(detail)}>
                Hapus Keluarga
              </Button>
            </div>
            <div className="section-title">Tambah Anggota dari Data Warga</div>
            <SearchSelect
              label="Cari warga yang sudah terdaftar"
              options={memberOptions}
              value=""
              onChange={addExistingMember}
              placeholder="Ketik nama atau NIK warga..."
            />
            <div className="section-title">Anggota Keluarga ({detail.residents.length})</div>
            {detail.residents.length === 0 ? (
              <Empty text="Belum ada anggota." />
            ) : (
              detail.residents.map((m) => (
                <div key={m.id} className="row divider-row">
                  <div className="grow">
                    <div style={{ fontWeight: 600 }}>{m.full_name}</div>
                    <div className="muted">
                      NIK {maskId(m.nik)} · {formatDate(m.birth_date)}
                      {m.gender ? ` · ${GENDER_LABELS[m.gender]}` : ''}
                    </div>
                    <div className="muted">
                      {m.relationship_to_head ?? '-'} · {m.marital_status ? MARITAL_LABELS[m.marital_status] ?? m.marital_status : '-'}
                    </div>
                    <div style={{ marginTop: 6 }}>
                      <Button variant="secondary" small onClick={() => removeMember(m)}>
                        Keluarkan dari Keluarga
                      </Button>
                    </div>
                  </div>
                  {m.is_head_of_family ? <Badge label="Kepala Keluarga" tone="success" /> : null}
                </div>
              ))
            )}
          </>
        ) : null}
      </Modal>

      <Modal open={formOpen} title={editing ? 'Edit Keluarga' : 'Tambah Keluarga'} onClose={() => setFormOpen(false)}>
        <Alert message={formError} />
        <Field
          label="Nomor KK (16 digit, opsional)"
          value={form.kk_number}
          onChange={(v) => setForm({ ...form, kk_number: v.replace(/\D/g, '').slice(0, 16) })}
          placeholder="Contoh: 3273012345678901"
          inputMode="numeric"
          maxLength={16}
        />
        <Field
          label="Alamat Lengkap"
          value={form.address}
          onChange={(v) => setForm({ ...form, address: v })}
          placeholder="Contoh: Jl. Melati No. 14, RT 02 / RW 01"
          multiline
        />
        <span className="label">Dawis (Dasawisma)</span>
        {dawisList.length === 0 ? (
          <div className="muted" style={{ marginBottom: 12 }}>
            Belum ada data dawis. Jalankan migration 002 lalu seed dawis.
          </div>
        ) : (
          <Chips
            options={[{ label: 'Belum ditentukan', value: '' }, ...dawisList.map((d) => ({ label: d.name, value: d.id }))]}
            value={form.dawis_id}
            onChange={(v) => setForm({ ...form, dawis_id: v })}
          />
        )}
        <Field label="Catatan (opsional)" value={form.notes} onChange={(v) => setForm({ ...form, notes: v })} placeholder="Catatan tambahan" />
        <div className="modal-actions">
          <Button variant="ghost" onClick={() => setFormOpen(false)}>
            Batal
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? 'Menyimpan...' : 'Simpan'}
          </Button>
        </div>
      </Modal>
    </>
  );
}
