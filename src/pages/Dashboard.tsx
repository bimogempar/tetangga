import { useEffect, useState } from 'react';
import { Badge, Button, Card, Empty, Loading } from '../components/ui';
import { supabase } from '../lib/supabase';
import { formatDate, generationOf } from '../lib/format';
import {
  GENDER_LABELS,
  LETTER_STATUS_LABELS,
  MARITAL_LABELS,
  type FamilyFilter,
  type LetterStatus,
  type ResidentFilter,
} from '../lib/types';

interface RecentLetter {
  id: string;
  letter_type: string;
  status: LetterStatus;
  created_at: string;
  residents: { full_name: string } | null;
}

interface StatResident {
  gender: 'L' | 'P' | null;
  marital_status: string | null;
  birth_date: string | null;
}

interface StatFamily {
  dawis_id: string | null;
}

interface StatDawis {
  id: string;
  name: string;
}

interface ChartRow {
  key: string;
  label: string;
  count: number;
  hover?: string;
}

const PALETTE = ['#1565c0', '#17a2b8', '#d97706', '#2e7d32', '#c62828', '#7c3aed', '#64748b', '#94a3b8'];

const GENERATION_INFO: Record<string, { range: string; minBirth: number; maxBirth: number | null }> = {
  'Gen Alpha': { range: 'lahir 2013+', minBirth: 2013, maxBirth: null },
  'Gen Z': { range: 'lahir 1997–2012', minBirth: 1997, maxBirth: 2012 },
  Milenial: { range: 'lahir 1981–1996', minBirth: 1981, maxBirth: 1996 },
  'Gen X': { range: 'lahir 1965–1980', minBirth: 1965, maxBirth: 1980 },
  'Baby Boomer': { range: 'lahir 1946–1964', minBirth: 1946, maxBirth: 1964 },
  'Pre-Boomer': { range: 'lahir sebelum 1946', minBirth: 0, maxBirth: 1945 },
  'Belum diisi': { range: 'tanggal lahir belum diisi', minBirth: 0, maxBirth: null },
};

function generationAge(label: string) {
  const info = GENERATION_INFO[label];
  if (!info || label === 'Belum diisi') return '-';
  const year = new Date().getFullYear();
  const maxBirth = info.maxBirth === null ? year : info.maxBirth;
  const youngest = Math.max(0, year - maxBirth);
  const oldest = year - info.minBirth;
  if (label === 'Pre-Boomer') return `${youngest}+ tahun`;
  return `${youngest}–${oldest} tahun`;
}

function countBy<T>(items: T[], keys: string[], pick: (item: T) => string) {
  const map = new Map<string, number>();
  keys.forEach((k) => map.set(k, 0));
  items.forEach((item) => {
    const key = pick(item);
    map.set(key, (map.get(key) ?? 0) + 1);
  });
  return Array.from(map.entries()).map(([key, count]) => ({ key, count }));
}

export function Dashboard({
  onGoToLetters,
  onGoToResidents,
  onGoToFamilies,
}: {
  onGoToLetters: () => void;
  onGoToResidents: (filter?: ResidentFilter) => void;
  onGoToFamilies: (filter?: FamilyFilter) => void;
}) {
  const [stats, setStats] = useState({ families: 0, residents: 0, letters: 0 });
  const [recent, setRecent] = useState<RecentLetter[]>([]);
  const [residents, setResidents] = useState<StatResident[]>([]);
  const [families, setFamilies] = useState<StatFamily[]>([]);
  const [dawisList, setDawisList] = useState<StatDawis[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      supabase.from('families').select('*', { count: 'exact', head: true }),
      supabase.from('residents').select('*', { count: 'exact', head: true }),
      supabase.from('letters').select('*', { count: 'exact', head: true }),
      supabase
        .from('letters')
        .select('id, letter_type, status, created_at, residents(full_name)')
        .order('created_at', { ascending: false })
        .limit(5),
      supabase.from('residents').select('gender, marital_status, birth_date'),
      supabase.from('families').select('dawis_id'),
      supabase.from('dawis').select('id, name').order('name'),
    ]).then(([f, r, l, recentRes, resData, famData, dawisData]) => {
      setStats({ families: f.count ?? 0, residents: r.count ?? 0, letters: l.count ?? 0 });
      setRecent((recentRes.data as unknown as RecentLetter[]) ?? []);
      setResidents((resData.data as StatResident[]) ?? []);
      setFamilies((famData.data as StatFamily[]) ?? []);
      setDawisList((dawisData.data as StatDawis[]) ?? []);
      setLoading(false);
    });
  }, []);

  if (loading) return <Loading />;

  const genderStats: ChartRow[] = countBy(residents, ['L', 'P', 'none'], (r) => r.gender ?? 'none').map((d) => ({
    ...d,
    label: d.key === 'none' ? 'Belum diisi' : GENDER_LABELS[d.key] ?? d.key,
  }));
  const maritalStats: ChartRow[] = countBy(
    residents,
    [...Object.keys(MARITAL_LABELS), 'none'],
    (r) => r.marital_status ?? 'none'
  ).map((d) => ({ ...d, label: MARITAL_LABELS[d.key] ?? 'Belum diisi' }));
  const generationStats: ChartRow[] = countBy(
    residents,
    ['Gen Alpha', 'Gen Z', 'Milenial', 'Gen X', 'Baby Boomer', 'Pre-Boomer', 'Belum diisi'],
    (r) => generationOf(r.birth_date)
  ).map((g) => ({
    ...g,
    label: g.key,
    hover: `${g.key}: ${GENERATION_INFO[g.key]?.range ?? ''} · usia ${generationAge(g.key)} · ${g.count} warga`,
  }));
  const dawisStats: ChartRow[] = countBy(
    families,
    [...dawisList.map((d) => d.id), 'none'],
    (f) => f.dawis_id ?? 'none'
  ).map((d) => ({
    ...d,
    label: d.key === 'none' ? 'Belum ditentukan' : dawisList.find((x) => x.id === d.key)?.name ?? 'Dawis',
  }));

  return (
    <>
      <div className="stats">
        <Card onClick={() => onGoToFamilies()}>
          <div className="stat-label">Total Keluarga</div>
          <div className="stat-value">{stats.families}</div>
          <div className="stat-note">Kartu Keluarga terdaftar</div>
        </Card>
        <Card onClick={() => onGoToResidents()}>
          <div className="stat-label">Total Warga</div>
          <div className="stat-value">{stats.residents}</div>
          <div className="stat-note">Warga terdaftar</div>
        </Card>
        <Card onClick={onGoToLetters}>
          <div className="stat-label">Surat Tercatat</div>
          <div className="stat-value">{stats.letters}</div>
          <div className="stat-note">Riwayat surat pengantar</div>
        </Card>
      </div>

      <div className="stats-2">
        <Card>
          <h3 className="section-title" style={{ marginTop: 0 }}>
            Statistik Gender
          </h3>
          <div className="chart-hint">Klik item untuk lihat daftar warga</div>
          <DonutChart
            rows={genderStats}
            total={residents.length}
            centerLabel="warga"
            onSelect={(key) => onGoToResidents({ gender: key as 'L' | 'P' | 'none' })}
          />
        </Card>
        <Card>
          <h3 className="section-title" style={{ marginTop: 0 }}>
            Status Perkawinan
          </h3>
          <div className="chart-hint">Klik item untuk lihat daftar warga</div>
          <ProgressList
            rows={maritalStats}
            total={residents.length}
            onSelect={(key) => onGoToResidents({ marital: key })}
          />
        </Card>
        <Card>
          <h3 className="section-title" style={{ marginTop: 0 }}>
            Generasi
          </h3>
          <div className="chart-hint">Klik kolom untuk lihat daftar warga</div>
          <ColumnChart
            rows={generationStats}
            onSelect={(key) => onGoToResidents({ generation: key === 'none' ? 'Belum diisi' : key })}
          />
        </Card>
        <Card>
          <h3 className="section-title" style={{ marginTop: 0 }}>
            Kelompok Dawis
          </h3>
          <div className="chart-hint">Klik kartu untuk lihat daftar keluarga</div>
          <Tiles
            rows={dawisStats}
            total={families.length}
            unit="KK"
            onSelect={(key) => onGoToFamilies({ dawis: key })}
          />
        </Card>
      </div>

      <Card>
        <div className="row" style={{ marginBottom: 8 }}>
          <h3 className="section-title grow" style={{ margin: 0 }}>
            Aktivitas Administrasi Terbaru
          </h3>
          <Button variant="secondary" small onClick={onGoToLetters}>
            Lihat Surat
          </Button>
        </div>
        {recent.length === 0 ? (
          <Empty text="Belum ada surat yang dibuat." />
        ) : (
          recent.map((item) => (
            <div key={item.id} className="row divider-row">
              <div className="grow">
                <div style={{ fontWeight: 600 }}>{item.residents?.full_name ?? '-'}</div>
                <div className="muted">
                  {item.letter_type} · {formatDate(item.created_at)}
                </div>
              </div>
              <Badge label={LETTER_STATUS_LABELS[item.status] ?? item.status} tone={item.status === 'draft' ? 'warning' : 'success'} />
            </div>
          ))
        )}
      </Card>
    </>
  );
}

function DonutChart({
  rows,
  total,
  centerLabel,
  onSelect,
}: {
  rows: ChartRow[];
  total: number;
  centerLabel: string;
  onSelect: (key: string) => void;
}) {
  const size = 132;
  const stroke = 22;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;
  const colored = rows.map((row, i) => ({ ...row, color: PALETTE[i % PALETTE.length] }));
  return (
    <div className="donut-wrap">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e6edf5" strokeWidth={stroke} />
        {colored
          .filter((row) => row.count > 0)
          .map((row) => {
            const dash = total > 0 ? (row.count / total) * c : 0;
            const seg = (
              <circle
                key={row.key}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={row.color}
                strokeWidth={stroke}
                strokeDasharray={`${dash} ${c - dash}`}
                strokeDashoffset={-offset}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
                style={{ cursor: 'pointer' }}
                onClick={() => onSelect(row.key)}
              >
                <title>{row.label}</title>
              </circle>
            );
            offset += dash;
            return seg;
          })}
        <text x={size / 2} y={size / 2 - 2} textAnchor="middle" fontSize="22" fontWeight="800" fill="#0a2540">
          {total}
        </text>
        <text x={size / 2} y={size / 2 + 15} textAnchor="middle" fontSize="11" fill="#4b5563">
          {centerLabel}
        </text>
      </svg>
      <div className="donut-legend">
        {colored.map((row) => (
          <button key={row.key} type="button" className="legend-row" onClick={() => onSelect(row.key)}>
            <span className="legend-dot" style={{ background: row.color }} />
            <span className="legend-label">{row.label}</span>
            <span className="legend-val">
              {row.count} <span className="muted">({total ? Math.round((row.count / total) * 100) : 0}%)</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function ProgressList({ rows, total, onSelect }: { rows: ChartRow[]; total: number; onSelect: (key: string) => void }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div>
      {rows.map((row, i) => (
        <button
          key={row.key}
          type="button"
          className="breakdown-row breakdown-btn"
          onClick={() => onSelect(row.key)}
          title={`Lihat warga dengan status ${row.label}`}
        >
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span>{row.label}</span>
            <span style={{ fontWeight: 700 }}>
              {row.count}
              <span className="muted" style={{ fontWeight: 400 }}>
                {' '}
                ({total ? Math.round((row.count / total) * 100) : 0}%)
              </span>
            </span>
          </div>
          <div className="bar">
            <div className="bar-fill" style={{ width: `${(row.count / max) * 100}%`, background: PALETTE[i % PALETTE.length] }} />
          </div>
        </button>
      ))}
    </div>
  );
}

function ColumnChart({ rows, onSelect }: { rows: ChartRow[]; onSelect: (key: string) => void }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="cols">
      {rows.map((row, i) => (
        <button
          key={row.key}
          type="button"
          className="col-item"
          data-tip={row.hover ?? row.label}
          aria-label={row.hover ?? row.label}
          onClick={() => onSelect(row.key)}
        >
          <div className="col-val">{row.count}</div>
          <div
            className="col-bar"
            style={{
              height: `${Math.max(row.count > 0 ? 4 : 0, (row.count / max) * 100)}%`,
              background: PALETTE[i % PALETTE.length],
            }}
          />
          <div className="col-label">{row.label}</div>
        </button>
      ))}
    </div>
  );
}

function Tiles({
  rows,
  total,
  unit,
  onSelect,
}: {
  rows: ChartRow[];
  total: number;
  unit: string;
  onSelect: (key: string) => void;
}) {
  return (
    <div className="tiles">
      {rows.map((row, i) => (
        <button
          key={row.key}
          type="button"
          className="tile"
          style={{ borderTop: `3px solid ${PALETTE[i % PALETTE.length]}` }}
          onClick={() => onSelect(row.key)}
        >
          <div className="tile-name">{row.label}</div>
          <div className="tile-val">{row.count}</div>
          <div className="tile-sub">
            {unit} · {total ? Math.round((row.count / total) * 100) : 0}%
          </div>
        </button>
      ))}
    </div>
  );
}
