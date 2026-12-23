import { useEffect, useMemo, useState } from 'react';
import { Alert, Badge, Button, Card, Chips, Empty, Field, Loading, Modal, SearchSelect } from '../components/ui';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { errorMessage, formatDate, formatDateDash, maskId, todayISO } from '../lib/format';
import { GENDER_LABELS, LETTER_PURPOSES, LETTER_STATUS_LABELS, LETTER_TYPES, type Letter } from '../lib/types';

interface ResidentOption {
  id: string;
  full_name: string;
  nik: string | null;
  birth_date: string | null;
  birthplace: string | null;
  gender: 'L' | 'P' | null;
  religion: string | null;
  occupation: string | null;
  families: { id: string; kk_number: string | null; address: string } | null;
}

interface LetterView extends Letter {
  residents: {
    full_name: string;
    nik: string | null;
    birth_date: string | null;
    birthplace: string | null;
    gender: 'L' | 'P' | null;
    religion: string | null;
    occupation: string | null;
    families: { address: string; kk_number: string | null } | null;
  } | null;
}

const RESIDENT_JOIN = '*, families(address, kk_number)';

export function Letters() {
  const { session, displayName } = useAuth();
  const [residents, setResidents] = useState<ResidentOption[]>([]);
  const [letters, setLetters] = useState<LetterView[]>([]);
  const [loading, setLoading] = useState(true);
  const [residentId, setResidentId] = useState('');
  const [letterType, setLetterType] = useState(LETTER_TYPES[0]);
  const [purposes, setPurposes] = useState<string[]>([]);
  const [purposeOther, setPurposeOther] = useState('');
  const [letterNumber, setLetterNumber] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<LetterView | null>(null);

  async function load() {
    const [res, letRes] = await Promise.all([
      supabase
        .from('residents')
        .select('*, families(id, kk_number, address)')
        .order('full_name', { ascending: true }),
      supabase.from('letters').select(`*, residents(${RESIDENT_JOIN})`).order('created_at', { ascending: false }),
    ]);
    if (res.error) setFormError(`Gagal memuat data warga: ${res.error.message}`);
    if (letRes.error) console.warn(letRes.error.message);
    setResidents((res.data as unknown as ResidentOption[]) ?? []);
    setLetters((letRes.data as unknown as LetterView[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  const selectedResident = useMemo(() => residents.find((r) => r.id === residentId) ?? null, [residents, residentId]);

  const residentOptions = useMemo(
    () =>
      residents.map((r) => ({
        value: r.id,
        label: r.full_name,
        sub: `NIK ${maskId(r.nik)} · ${r.families?.address ?? 'alamat belum ada'}`,
      })),
    [residents]
  );

  function togglePurpose(p: string) {
    setPurposes((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  }

  async function save() {
    if (!residentId) return setFormError('Pilih warga yang membutuhkan surat.');
    if (purposes.length === 0) return setFormError('Pilih minimal satu keperluan surat.');
    if (purposes.includes('Lainnya') && !purposeOther.trim()) return setFormError('Tuliskan keterangan untuk keperluan "Lainnya".');
    setSaving(true);
    setFormError(null);
    setNotice(null);

    const year = new Date().getFullYear();
    const countThisYear = letters.filter((l) => (l.issued_at ?? l.created_at).startsWith(String(year))).length;
    const number = letterNumber.trim() || `${String(countThisYear + 1).padStart(2, '0')}/RT.02-RW.01/SKWN/${year}`;
    const purposeText =
      purposes.filter((p) => p !== 'Lainnya').join(', ') +
      (purposes.includes('Lainnya') ? `${purposes.length > 1 ? ', ' : ''}Lainnya: ${purposeOther.trim()}` : '');

    const payload = {
      resident_id: residentId,
      created_by: session?.user.id ?? null,
      letter_type: letterType,
      purpose: purposeText,
      purposes,
      purpose_other: purposes.includes('Lainnya') ? purposeOther.trim() : null,
      destination: null,
      letter_number: number,
      status: 'issued',
      issued_at: todayISO(),
    };
    const { data, error } = await supabase
      .from('letters')
      .insert(payload)
      .select(`*, residents(${RESIDENT_JOIN})`)
      .single();
    setSaving(false);
    if (error) return setFormError(errorMessage(error, 'Gagal menyimpan surat.'));
    setNotice('Surat berhasil dibuat dan disimpan ke riwayat.');
    setPurposes([]);
    setPurposeOther('');
    setLetterNumber('');
    setResidentId('');
    await load();
    setPreview(data as unknown as LetterView);
  }

  async function markPrinted(letter: LetterView) {
    if (letter.status === 'printed') return;
    const { error } = await supabase.from('letters').update({ status: 'printed' }).eq('id', letter.id);
    if (error) return;
    const updated = { ...letter, status: 'printed' as const };
    setPreview(updated);
    setLetters((prev) => prev.map((l) => (l.id === letter.id ? updated : l)));
  }

  async function removeLetter(letter: LetterView) {
    if (!window.confirm(`Hapus surat ${letter.letter_type} atas nama ${letter.residents?.full_name ?? '-'}?`)) return;
    const { error } = await supabase.from('letters').delete().eq('id', letter.id);
    if (error) return setFormError(errorMessage(error, 'Gagal menghapus surat.'));
    setPreview(null);
    await load();
  }

  function print(letter: LetterView) {
    const win = window.open('', '_blank');
    if (!win) return;
    const origin = window.location.origin;
    const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);
    const r = letter.residents;
    const chosen = letter.purposes ?? [];
    const fallbackPurpose = chosen.length === 0 && letter.purpose ? `<p style="margin:6px 0 0">Keperluan: ${esc(letter.purpose)}</p>` : '';
    const rubric = (i: number) => `
      <tr>
        <td style="width:14px;vertical-align:top">${chosen.includes(LETTER_PURPOSES[i]) ? '√' : ''}</td>
        <td style="width:18px;vertical-align:top">${i + 1}.</td>
        <td style="vertical-align:top;padding-right:14px">${esc(LETTER_PURPOSES[i])}${LETTER_PURPOSES[i] === 'Lainnya' && letter.purpose_other ? ` (${esc(letter.purpose_other)})` : ''}</td>
      </tr>`;
    const half = 10;
    const body = `
      <div style="font-family:Arial,Helvetica,sans-serif;max-width:800px;margin:24px auto;color:#000;font-size:13px;line-height:1.5">
        <table style="width:100%;border-collapse:collapse">
          <tr>
            <td style="width:78px;vertical-align:middle"><img src="${origin}/logo-magetan.jpg" style="width:68px;height:auto" /></td>
            <td style="text-align:center;vertical-align:middle">
              <div style="font-size:17px;font-weight:bold">KELURAHAN SUKOWINANGUN KEC / KAB MAGETAN</div>
              <div style="font-size:17px;font-weight:bold;margin-top:4px">RT.02 RW.01</div>
            </td>
            <td style="width:78px"></td>
          </tr>
        </table>
        <div style="border-top:3px solid #000;border-bottom:1px solid #000;height:3px;margin:6px 0 18px"></div>
        <div style="text-align:center">
          <div style="font-size:19px;font-weight:bold;text-decoration:underline;letter-spacing:1px">SURAT PENGANTAR</div>
          <div style="margin-top:4px">Nomor : ${esc(letter.letter_number ?? '-')}</div>
        </div>
        <p style="margin:18px 0 8px">Yang bertanda tangan kami Ketua RT.02 / RW.01 Kel. Sukowinangun Kec / Kab Magetan Menerangkan bahwa :</p>
        <table style="border-collapse:collapse;margin-left:12px">
          <tr><td style="padding:1px 10px 1px 0;vertical-align:top">Nama</td><td style="padding:1px 0;vertical-align:top">: <strong>${esc(r?.full_name ?? '-')}</strong></td></tr>
          <tr><td style="padding:1px 10px 1px 0;vertical-align:top">Tempat tgl lahir</td><td style="padding:1px 0;vertical-align:top">: ${esc(r?.birthplace ?? '-')}, ${esc(formatDateDash(r?.birth_date))}</td></tr>
          <tr><td style="padding:1px 10px 1px 0;vertical-align:top">Jenis kelamin</td><td style="padding:1px 0;vertical-align:top">: ${esc(r?.gender ? GENDER_LABELS[r.gender] : '-')}</td></tr>
          <tr><td style="padding:1px 10px 1px 0;vertical-align:top">NIK</td><td style="padding:1px 0;vertical-align:top">: ${esc(r?.nik ?? '-')} / ${esc(r?.families?.kk_number ?? '-')}</td></tr>
          <tr><td style="padding:1px 10px 1px 0;vertical-align:top">Agama</td><td style="padding:1px 0;vertical-align:top">: ${esc(r?.religion ?? '-')}</td></tr>
          <tr><td style="padding:1px 10px 1px 0;vertical-align:top">Pekerjaan</td><td style="padding:1px 0;vertical-align:top">: ${esc(r?.occupation ?? '-')}</td></tr>
          <tr><td style="padding:1px 10px 1px 0;vertical-align:top">Alamat</td><td style="padding:1px 0;vertical-align:top">: ${esc(r?.families?.address ?? '-')}</td></tr>
        </table>
        <p style="margin:14px 0 4px">Bahwa yang namanya tersebut diatas benar-benar warga RT.02 – RW.01 Kelurahan Sukowinangun Kec / Kab Magetan, selanjutnya mempunyai keperluan untuk mengurus :</p>
        <table style="border-collapse:collapse;margin-left:12px">
          <tr>
            <td style="vertical-align:top;padding-right:24px"><table style="border-collapse:collapse">${Array.from({ length: half }, (_, i) => rubric(i)).join('')}</table></td>
            <td style="vertical-align:top"><table style="border-collapse:collapse">${Array.from({ length: half }, (_, i) => rubric(i + half)).join('')}</table></td>
          </tr>
        </table>
        ${fallbackPurpose}
        <p style="margin:14px 0 0">Demikian harap menjadikan maklum dan atas kerjasamanya disampaikan terima kasih</p>
        <div style="margin-top:28px;width:260px;margin-left:auto;text-align:center">
          <div>Sukowinangun : ${esc(formatDateDash(letter.issued_at ?? letter.created_at))}</div>
          <div>Ketua RT.02 / RW.01</div>
          <img src="${origin}/ttd-ketua.png" style="height:74px;margin:4px 0" />
          <div style="font-weight:bold;text-decoration:underline">${esc(displayName || 'TRI WIJOSO SUDIRO')}</div>
        </div>
      </div>`;
    win.document.write(`<html><head><title>Surat Pengantar - ${esc(r?.full_name ?? '')}</title></head><body>${body}</body></html>`);
    win.document.close();
    win.focus();
    win.print();
    markPrinted(letter);
  }

  return (
    <>
      <div className="grid-2">
        <Card>
          <h3 className="section-title" style={{ marginTop: 0 }}>
            Buat Surat Pengantar Baru
          </h3>
          <Alert message={formError} />
          <Alert message={notice} tone="success" />

          <SearchSelect
            label="1. Pilih Warga"
            options={residentOptions}
            value={residentId}
            onChange={setResidentId}
            placeholder="Ketik nama atau NIK warga..."
          />
          {selectedResident ? (
            <div className="muted" style={{ color: 'var(--primary)', marginTop: -6, marginBottom: 12 }}>
              Terpilih: {selectedResident.full_name} — {selectedResident.families?.address ?? 'alamat belum ada'}
            </div>
          ) : null}

          <span className="label">2. Jenis Surat</span>
          <Chips
            options={LETTER_TYPES.map((t) => ({ label: t.replace('Surat ', ''), value: t }))}
            value={letterType}
            onChange={setLetterType}
          />

          <span className="label">3. Keperluan untuk Mengurus (pilih satu atau lebih)</span>
          <div className="check-grid">
            {LETTER_PURPOSES.map((p, i) => {
              const active = purposes.includes(p);
              return (
                <button key={p} type="button" className={`check-item ${active ? 'active' : ''}`} onClick={() => togglePurpose(p)}>
                  <span className="check-box">{active ? '√' : ''}</span>
                  <span>
                    {i + 1}. {p}
                  </span>
                </button>
              );
            })}
          </div>
          {purposes.includes('Lainnya') ? (
            <Field
              label="Keterangan Lainnya"
              value={purposeOther}
              onChange={setPurposeOther}
              placeholder="Contoh: Ket Beda Nama"
            />
          ) : null}

          <Field
            label="Nomor Surat (opsional, otomatis jika kosong)"
            value={letterNumber}
            onChange={setLetterNumber}
            placeholder="Contoh: 07/RT.02-RW.01/SKWN/2026"
          />
          <Button onClick={save} disabled={saving}>
            {saving ? 'Menyimpan...' : 'Simpan & Terbitkan'}
          </Button>
        </Card>

        <Card>
          <h3 className="section-title" style={{ marginTop: 0 }}>
            Pratinjau Dokumen
          </h3>
          {selectedResident ? (
            <LetterDoc
              residentName={selectedResident.full_name}
              residentNik={selectedResident.nik}
              kkNumber={selectedResident.families?.kk_number ?? null}
              birthplace={selectedResident.birthplace}
              birthDate={selectedResident.birth_date}
              gender={selectedResident.gender}
              religion={selectedResident.religion}
              occupation={selectedResident.occupation}
              address={selectedResident.families?.address ?? '-'}
              letterNumber={letterNumber.trim() || '(Nomor otomatis)'}
              purposes={purposes}
              purposeOther={purposeOther}
              purposeFallback=""
              date={todayISO()}
              signer={displayName || 'TRI WIJOSO SUDIRO'}
            />
          ) : (
            <Empty text="Pilih warga untuk melihat pratinjau surat." />
          )}
        </Card>
      </div>

      <h3 className="section-title">Riwayat Surat Diterbitkan</h3>
      {loading ? (
        <Loading />
      ) : letters.length === 0 ? (
        <Card>
          <Empty text="Belum ada surat yang diterbitkan." />
        </Card>
      ) : (
        letters.map((l) => (
          <Card key={l.id}>
            <div className="row-top">
              <div className="grow">
                <div style={{ fontWeight: 700, fontSize: 15 }}>{l.residents?.full_name ?? '-'}</div>
                <div className="muted">
                  {l.letter_type} · {l.letter_number ?? 'Tanpa nomor'}
                </div>
                <div className="muted">Diterbitkan {formatDate(l.issued_at ?? l.created_at)}</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
                <Badge label={LETTER_STATUS_LABELS[l.status] ?? l.status} tone={l.status === 'draft' ? 'warning' : 'success'} />
                <Button variant="secondary" small onClick={() => setPreview(l)}>
                  Lihat / Cetak
                </Button>
              </div>
            </div>
          </Card>
        ))
      )}

      <Modal open={!!preview} title="Surat Pengantar" onClose={() => setPreview(null)}>
        {preview ? (
          <>
            <LetterDoc
              residentName={preview.residents?.full_name ?? '-'}
              residentNik={preview.residents?.nik ?? null}
              kkNumber={preview.residents?.families?.kk_number ?? null}
              birthplace={preview.residents?.birthplace ?? null}
              birthDate={preview.residents?.birth_date ?? null}
              gender={preview.residents?.gender ?? null}
              religion={preview.residents?.religion ?? null}
              occupation={preview.residents?.occupation ?? null}
              address={preview.residents?.families?.address ?? '-'}
              letterNumber={preview.letter_number ?? '-'}
              purposes={preview.purposes ?? []}
              purposeOther={preview.purpose_other ?? ''}
              purposeFallback={preview.purposes && preview.purposes.length > 0 ? '' : preview.purpose}
              date={preview.issued_at ?? preview.created_at}
              signer={displayName || 'TRI WIJOSO SUDIRO'}
            />
            <div className="row" style={{ marginTop: 12, justifyContent: 'space-between' }}>
              <Button variant="danger" onClick={() => removeLetter(preview)}>
                Hapus Surat
              </Button>
              <Button onClick={() => print(preview)}>{preview.status === 'printed' ? 'Cetak Ulang' : 'Cetak Surat'}</Button>
            </div>
          </>
        ) : null}
      </Modal>
    </>
  );
}

function LetterDoc(props: {
  residentName: string;
  residentNik: string | null;
  kkNumber: string | null;
  birthplace: string | null;
  birthDate: string | null;
  gender: 'L' | 'P' | null;
  religion: string | null;
  occupation: string | null;
  address: string;
  letterNumber: string;
  purposes: string[];
  purposeOther: string;
  purposeFallback: string;
  date: string;
  signer: string;
}) {
  const left = LETTER_PURPOSES.slice(0, 10);
  const right = LETTER_PURPOSES.slice(10);
  const renderItem = (p: string, i: number) => (
    <div key={p} className="doc-check-item">
      <span className="doc-check-box">{props.purposes.includes(p) ? '√' : ''}</span>
      <span>
        {i + 1}. {p}
        {p === 'Lainnya' && props.purposeOther ? ` (${props.purposeOther})` : ''}
      </span>
    </div>
  );
  return (
    <div className="letter-doc">
      <div className="kop">
        <img src="/logo-magetan.jpg" alt="Logo Magetan" className="kop-logo" />
        <div className="kop-text">
          <div className="kop-line1">KELURAHAN SUKOWINANGUN KEC / KAB MAGETAN</div>
          <div className="kop-line2">RT.02 RW.01</div>
        </div>
        <div className="kop-spacer" />
      </div>
      <div className="kop-border" />
      <div className="doc-title">SURAT PENGANTAR</div>
      <div className="doc-center">Nomor : {props.letterNumber}</div>

      <p className="doc-p">Yang bertanda tangan kami Ketua RT.02 / RW.01 Kel. Sukowinangun Kec / Kab Magetan Menerangkan bahwa :</p>
      <div className="doc-fields">
        <span>Nama</span>
        <span>
          : <strong>{props.residentName}</strong>
        </span>
        <span>Tempat tgl lahir</span>
        <span>
          : {props.birthplace ?? '-'}, {formatDateDash(props.birthDate)}
        </span>
        <span>Jenis kelamin</span>
        <span>: {props.gender ? GENDER_LABELS[props.gender] : '-'}</span>
        <span>NIK</span>
        <span>
          : {props.residentNik ?? '-'} / {props.kkNumber ?? '-'}
        </span>
        <span>Agama</span>
        <span>: {props.religion ?? '-'}</span>
        <span>Pekerjaan</span>
        <span>: {props.occupation ?? '-'}</span>
        <span>Alamat</span>
        <span>: {props.address}</span>
      </div>

      <p className="doc-p">
        Bahwa yang namanya tersebut diatas benar-benar warga RT.02 – RW.01 Kelurahan Sukowinangun Kec / Kab Magetan, selanjutnya mempunyai keperluan untuk mengurus :
      </p>
      <div className="doc-checks">
        <div>{left.map((p, i) => renderItem(p, i))}</div>
        <div>{right.map((p, i) => renderItem(p, i + 10))}</div>
      </div>
      {props.purposeFallback && props.purposes.length === 0 ? <p className="doc-p">Keperluan: {props.purposeFallback}</p> : null}

      <p className="doc-p">Demikian harap menjadikan maklum dan atas kerjasamanya disampaikan terima kasih</p>
      <div className="sign">
        <div>Sukowinangun : {formatDateDash(props.date)}</div>
        <div>Ketua RT.02 / RW.01</div>
        <img src="/ttd-ketua.png" alt="Tanda tangan Ketua RT" className="sign-img" />
        <div className="signer">{props.signer}</div>
      </div>
    </div>
  );
}
