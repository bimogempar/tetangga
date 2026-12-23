import { useEffect, useMemo, useState } from 'react';
import { Alert, Badge, Button, Card, Chips, Empty, Field, Loading, Modal, SearchSelect } from '../components/ui';
import { supabase } from '../lib/supabase';
import { errorMessage, formatDate, generationOf, isDigits16, maskId } from '../lib/format';
import { GENDER_LABELS, MARITAL_LABELS, type Resident, type ResidentFilter } from '../lib/types';

interface FamilyLite {
  id: string;
  kk_number: string | null;
  address: string;
  residents: { full_name: string; is_head_of_family: boolean }[];
}

const emptyResident = {
  full_name: '',
  nik: '',
  birth_date: '',
  birthplace: '',
  gender: '',
  religion: '',
  occupation: '',
  marital_status: 'belum_menikah',
  relationship_to_head: '',
  is_head_of_family: 'tidak',
  family_id: '',
};

export function Residents({
  presetFamily,
  onConsumed,
  presetFilter,
  onClearPreset,
}: {
  presetFamily: string | null;
  onConsumed: () => void;
  presetFilter?: ResidentFilter | null;
  onClearPreset?: () => void;
}) {
  const [residents, setResidents] = useState<Resident[]>([]);
  const [families, setFamilies] = useState<FamilyLite[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('semua');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Resident | null>(null);
  const [form, setForm] = useState(emptyResident);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function load() {
    const [res, fam] = await Promise.all([
      supabase.from('residents').select('*, families(id, kk_number, address)').order('full_name', { ascending: true }),
      supabase.from('families').select('id, kk_number, address, residents(full_name, is_head_of_family)').order('created_at', { ascending: false }),
    ]);
    if (res.error) console.warn(res.error.message);
    if (fam.error) console.warn(fam.error.message);
    setResidents((res.data as unknown as Resident[]) ?? []);
    setFamilies((fam.data as unknown as FamilyLite[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (presetFamily && !loading) {
      setEditing(null);
      setForm({ ...emptyResident, family_id: presetFamily });
      setFormError(null);
      setFormOpen(true);
      onConsumed();
    }
  }, [presetFamily, loading]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return residents.filter((r) => {
      const okQuery = !q || r.full_name.toLowerCase().includes(q) || (r.nik ?? '').includes(q);
      const okFilter =
        filter === 'semua' ||
        (filter === 'kepala' && r.is_head_of_family) ||
        (filter === 'anggota' && !r.is_head_of_family);
      const okPreset =
        !presetFilter ||
        ((!presetFilter.gender || (presetFilter.gender === 'none' ? !r.gender : r.gender === presetFilter.gender)) &&
          (!presetFilter.marital ||
            (presetFilter.marital === 'none' ? !r.marital_status : r.marital_status === presetFilter.marital)) &&
          (!presetFilter.generation || generationOf(r.birth_date) === presetFilter.generation));
      return okQuery && okFilter && okPreset;
    });
  }, [residents, query, filter, presetFilter]);

  const presetLabel = useMemo(() => {
    if (!presetFilter) return '';
    const parts: string[] = [];
    if (presetFilter.gender) {
      parts.push(presetFilter.gender === 'none' ? 'Gender: Belum diisi' : `Gender: ${GENDER_LABELS[presetFilter.gender]}`);
    }
    if (presetFilter.marital) {
      parts.push(
        presetFilter.marital === 'none'
          ? 'Status perkawinan: Belum diisi'
          : `Status perkawinan: ${MARITAL_LABELS[presetFilter.marital] ?? presetFilter.marital}`
      );
    }
    if (presetFilter.generation) {
      parts.push(
        presetFilter.generation === 'Belum diisi'
          ? 'Generasi: Tanggal lahir belum diisi'
          : `Generasi: ${presetFilter.generation}`
      );
    }
    return parts.join(' · ');
  }, [presetFilter]);

  function openAdd() {
    setEditing(null);
    setForm(emptyResident);
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(r: Resident) {
    setEditing(r);
    setForm({
      full_name: r.full_name,
      nik: r.nik ?? '',
      birth_date: r.birth_date ?? '',
      birthplace: r.birthplace ?? '',
      gender: r.gender ?? '',
      religion: r.religion ?? '',
      occupation: r.occupation ?? '',
      marital_status: r.marital_status ?? 'belum_menikah',
      relationship_to_head: r.relationship_to_head ?? '',
      is_head_of_family: r.is_head_of_family ? 'ya' : 'tidak',
      family_id: r.family_id ?? '',
    });
    setFormError(null);
    setFormOpen(true);
  }

  async function save() {
    if (!form.full_name.trim()) return setFormError('Nama lengkap wajib diisi.');
    if (form.nik.trim() && !isDigits16(form.nik.trim())) return setFormError('NIK harus 16 digit angka.');
    if (!form.family_id && form.is_head_of_family === 'ya') return setFormError('Kepala keluarga harus terdaftar dalam keluarga.');
    setSaving(true);
    setFormError(null);
    const payload = {
      full_name: form.full_name.trim(),
      nik: form.nik.trim() || null,
      birth_date: form.birth_date || null,
      birthplace: form.birthplace.trim() || null,
      gender: form.gender || null,
      religion: form.religion.trim() || null,
      occupation: form.occupation.trim() || null,
      marital_status: form.marital_status || null,
      relationship_to_head: form.relationship_to_head.trim() || null,
      is_head_of_family: form.is_head_of_family === 'ya',
      family_id: form.family_id || null,
    };
    const { error } = editing
      ? await supabase.from('residents').update(payload).eq('id', editing.id)
      : await supabase.from('residents').insert(payload);
    setSaving(false);
    if (error) return setFormError(errorMessage(error, 'Gagal menyimpan data warga.'));
    setFormOpen(false);
    await load();
  }

  async function removeResident() {
    if (!editing) return;
    if (!window.confirm(`Hapus data warga ${editing.full_name}? Riwayat surat warga ini juga akan ikut terhapus.`)) return;
    const { error } = await supabase.from('residents').delete().eq('id', editing.id);
    if (error) return setFormError(errorMessage(error, 'Gagal menghapus data warga.'));
    setFormOpen(false);
    await load();
  }

  const familyOptions = families.map((f) => {
    const head = f.residents.find((m) => m.is_head_of_family) ?? f.residents[0];
    return { label: `${head?.full_name ?? 'KK'} · ${f.kk_number ? maskId(f.kk_number) : 'KK belum diisi'}`, value: f.id };
  });

  return (
    <>
      {presetFilter ? (
        <div className="filter-banner">
          <span>
            Filter dari beranda: <strong>{presetLabel}</strong> · {filtered.length} warga
          </span>
          <Button variant="secondary" small onClick={onClearPreset}>
            Hapus filter
          </Button>
        </div>
      ) : null}
      <Field label="Cari warga" value={query} onChange={setQuery} placeholder="Cari nama lengkap atau NIK" />
      <div className="toolbar">
        <div className="grow">
          <Chips
            options={[
              { label: 'Semua', value: 'semua' },
              { label: 'Kepala Keluarga', value: 'kepala' },
              { label: 'Anggota', value: 'anggota' },
            ]}
            value={filter}
            onChange={setFilter}
          />
        </div>
        <div style={{ marginBottom: 12 }}>
          <Button onClick={openAdd}>+ Tambah Warga</Button>
        </div>
      </div>

      {loading ? (
        <Loading />
      ) : filtered.length === 0 ? (
        <Card>
          <Empty text={query || filter !== 'semua' || presetFilter ? 'Warga tidak ditemukan.' : 'Belum ada data warga.'} />
        </Card>
      ) : (
        filtered.map((r) => (
          <Card key={r.id} onClick={() => openEdit(r)}>
            <div className="row-top">
              <div className="grow">
                <h3 className="name">{r.full_name}</h3>
                <div className="muted">
                  NIK {maskId(r.nik)} · {formatDate(r.birth_date)}
                  {r.gender ? ` · ${GENDER_LABELS[r.gender]}` : ''}
                </div>
                <div className="muted">
                  {r.families
                    ? `${r.families.address} · KK ${r.families.kk_number ? maskId(r.families.kk_number) : 'belum diisi'}`
                    : 'Belum terdaftar dalam keluarga'}
                </div>
                <div className="muted">
                  {r.relationship_to_head ?? '-'} · {r.marital_status ? MARITAL_LABELS[r.marital_status] ?? r.marital_status : '-'}
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                {r.is_head_of_family ? <Badge label="Kepala Keluarga" tone="success" /> : null}
                <span className="link">Detail</span>
              </div>
            </div>
          </Card>
        ))
      )}

      <Modal open={formOpen} title={editing ? 'Edit Data Warga' : 'Tambah Warga'} onClose={() => setFormOpen(false)}>
        <Alert message={formError} />
        <Field label="Nama Lengkap" value={form.full_name} onChange={(v) => setForm({ ...form, full_name: v })} placeholder="Nama sesuai KTP" />
        <Field
          label="NIK (16 digit, opsional)"
          value={form.nik}
          onChange={(v) => setForm({ ...form, nik: v.replace(/\D/g, '').slice(0, 16) })}
          placeholder="16 digit NIK"
          inputMode="numeric"
          maxLength={16}
        />
        <Field
          label="Tanggal Lahir"
          value={form.birth_date}
          onChange={(v) => setForm({ ...form, birth_date: v })}
          type="date"
        />
        <Field
          label="Tempat Lahir"
          value={form.birthplace}
          onChange={(v) => setForm({ ...form, birthplace: v })}
          placeholder="Contoh: Magetan"
        />
        <span className="label">Jenis Kelamin</span>
        <Chips
          options={Object.entries(GENDER_LABELS).map(([value, label]) => ({ value, label }))}
          value={form.gender}
          onChange={(v) => setForm({ ...form, gender: v })}
        />
        <Field label="Agama" value={form.religion} onChange={(v) => setForm({ ...form, religion: v })} placeholder="Contoh: Islam" />
        <Field label="Pekerjaan" value={form.occupation} onChange={(v) => setForm({ ...form, occupation: v })} placeholder="Contoh: Mahasiswa / Karyawan Swasta" />
        <span className="label">Status Perkawinan</span>
        <Chips
          options={Object.entries(MARITAL_LABELS).map(([value, label]) => ({ value, label }))}
          value={form.marital_status}
          onChange={(v) => setForm({ ...form, marital_status: v })}
        />
        {familyOptions.length === 0 ? (
          <>
            <span className="label">Keluarga (KK) — opsional</span>
            <div className="muted" style={{ marginBottom: 12 }}>
              Belum ada data keluarga. Warga akan disimpan tanpa keluarga.
            </div>
          </>
        ) : (
          <>
            <SearchSelect
              label="Keluarga (KK) — opsional"
              options={familyOptions}
              value={form.family_id}
              onChange={(v) => setForm({ ...form, family_id: v })}
              placeholder="Pilih keluarga / cari nama kepala keluarga atau KK"
            />
            {form.family_id ? (
              <div style={{ margin: '-6px 0 12px' }}>
                <Button
                  variant="secondary"
                  small
                  onClick={() => setForm({ ...form, family_id: '', is_head_of_family: 'tidak' })}
                >
                  Lepas dari Keluarga
                </Button>
              </div>
            ) : (
              <div className="muted" style={{ marginBottom: 4 }}>
                Warga tidak terdaftar dalam keluarga mana pun.
              </div>
            )}
          </>
        )}
        <Field
          label="Hubungan dengan Kepala Keluarga (opsional)"
          value={form.relationship_to_head}
          onChange={(v) => setForm({ ...form, relationship_to_head: v })}
          placeholder="Contoh: Istri, Anak, Kepala Keluarga"
        />
        <span className="label">Kepala Keluarga?</span>
        <Chips
          options={[
            { label: 'Ya', value: 'ya' },
            { label: 'Tidak', value: 'tidak' },
          ]}
          value={form.is_head_of_family}
          onChange={(v) => setForm({ ...form, is_head_of_family: v })}
        />
        <div className="modal-actions" style={{ justifyContent: 'space-between' }}>
          {editing ? (
            <Button variant="danger" onClick={removeResident}>
              Hapus Warga
            </Button>
          ) : (
            <span />
          )}
          <div className="row">
            <Button variant="ghost" onClick={() => setFormOpen(false)}>
              Batal
            </Button>
            <Button onClick={save} disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
