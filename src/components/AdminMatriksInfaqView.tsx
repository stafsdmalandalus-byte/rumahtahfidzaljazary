import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Clock,
  Download,
  MessageCircle,
  Search,
  Users,
} from 'lucide-react';
import type {
  KonfirmasiInfaq,
  Santri,
  TemplateWA,
  TransaksiKas,
} from '../types/rtaj';
import {
  buildReminderInfaqWaUrl,
  downloadCsv,
  formatRupiah,
} from '../utils/format';

import { INFAQ_YEAR_OPTIONS } from '../data/quranSurah';

interface AdminMatriksInfaqViewProps {
  santriList: Santri[];
  konfirmasiList: KonfirmasiInfaq[];
  transaksiList: TransaksiKas[];
  halaqohList: string[];
  templates?: TemplateWA[];
  onQuickInputKas?: (prefill?: { idSantri: string; months: string[] }) => void;
}

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

type CellStatus = 'Lunas' | 'Pending' | 'Belum';

function matchMonthLabel(rawBulan: string | undefined, monthName: string, year: string): boolean {
  if (!rawBulan) return false;
  const m = monthName.toLowerCase();
  const y = year.toLowerCase();
  const tokens = rawBulan
    .split(/[,;]+/)
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);

  return tokens.some((token) => token.includes(m) && (token.includes(y) || !/\b20\d{2}\b/.test(token)));
}

function matchSantri(
  target: Santri,
  idSantri?: string,
  namaSantri?: string,
): boolean {
  if (idSantri && target.idSantri) {
    return idSantri === target.idSantri;
  }
  if (namaSantri) {
    return namaSantri.trim().toLowerCase() === target.namaSantri.trim().toLowerCase();
  }
  return false;
}

export function AdminMatriksInfaqView({
  santriList,
  konfirmasiList,
  transaksiList,
  halaqohList,
  templates = [],
  onQuickInputKas,
}: AdminMatriksInfaqViewProps) {
  const now = new Date();
  const currYearStr = String(now.getFullYear());
  const defaultYear = (INFAQ_YEAR_OPTIONS as readonly string[]).includes(currYearStr)
    ? currYearStr
    : '2026';
  const defaultFocusIdx = now.getMonth();

  const [selectedYear, setSelectedYear] = useState(defaultYear);
  const [focusMonthIdx, setFocusMonthIdx] = useState<number>(defaultFocusIdx);
  const [search, setSearch] = useState('');
  const [halaqohFilter, setHalaqohFilter] = useState('Semua');
  const [statusFilter, setStatusFilter] = useState<'Semua' | CellStatus>('Semua');

  const activeSantri = useMemo(
    () =>
      santriList.filter(
        (s) => s.statusAktif.trim().toLowerCase() !== 'non-aktif' &&
               s.statusAktif.trim().toLowerCase() !== 'nonaktif',
      ),
    [santriList],
  );

  const reminderTemplate = useMemo(
    () =>
      templates.find(
        (t) =>
          t.kode.toLowerCase().includes('tagih') ||
          t.kode.toLowerCase().includes('ingat') ||
          t.kode.toLowerCase().includes('reminder'),
      )?.isi,
    [templates],
  );

  const matrixRows = useMemo(() => {
    return activeSantri.map((santri) => {
      const statuses: CellStatus[] = MONTH_NAMES.map((mName) => {
        const hasKasLunas = transaksiList.some(
          (t) =>
            t.jenis === 'Pemasukan' &&
            matchSantri(santri, t.idSantri, t.namaSantri) &&
            matchMonthLabel(t.bulanInfaq, mName, selectedYear),
        );
        if (hasKasLunas) return 'Lunas';

        const matchingKonf = konfirmasiList.filter(
          (k) =>
            matchSantri(santri, k.idSantri, k.namaSantri) &&
            matchMonthLabel(k.bulanInfaq, mName, selectedYear),
        );
        if (matchingKonf.some((k) => k.status === 'Approved')) return 'Lunas';
        if (matchingKonf.some((k) => k.status === 'Pending')) return 'Pending';
        return 'Belum';
      });

      const focusStatus = statuses[focusMonthIdx] ?? 'Belum';
      const unpaidUpToFocus = MONTH_NAMES.slice(0, focusMonthIdx + 1)
        .filter((_, idx) => statuses[idx] === 'Belum')
        .map((m) => `${m} ${selectedYear}`);

      const focusLabel = `${MONTH_NAMES[focusMonthIdx]} ${selectedYear}`;
      const reminderMonths =
        unpaidUpToFocus.length > 0 ? unpaidUpToFocus.slice(-3) : [focusLabel];

      const waUrl = buildReminderInfaqWaUrl({
        noWa: santri.noWaWali,
        namaWali: santri.namaWali,
        namaSantri: santri.namaSantri,
        bulanList: reminderMonths,
        nominal: santri.nominalInfaq * Math.max(1, reminderMonths.length),
        customTemplate: reminderTemplate,
      });

      return {
        santri,
        statuses,
        focusStatus,
        lunasCount: statuses.filter((s) => s === 'Lunas').length,
        unpaidUpToFocus,
        waUrl,
      };
    });
  }, [
    activeSantri,
    transaksiList,
    konfirmasiList,
    selectedYear,
    focusMonthIdx,
    reminderTemplate,
  ]);

  const stats = useMemo(() => {
    const lunas = matrixRows.filter((r) => r.focusStatus === 'Lunas').length;
    const pending = matrixRows.filter((r) => r.focusStatus === 'Pending').length;
    const belumRows = matrixRows.filter((r) => r.focusStatus === 'Belum');
    const totalNominalBelum = belumRows.reduce(
      (acc, r) => acc + (r.santri.nominalInfaq || 0),
      0,
    );
    return {
      total: matrixRows.length,
      lunas,
      pending,
      belum: belumRows.length,
      totalNominalBelum,
    };
  }, [matrixRows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return matrixRows.filter((row) => {
      if (halaqohFilter !== 'Semua' && row.santri.halaqoh !== halaqohFilter) return false;
      if (statusFilter !== 'Semua' && row.focusStatus !== statusFilter) return false;
      if (
        q &&
        !`${row.santri.namaSantri} ${row.santri.namaWali} ${row.santri.halaqoh}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [matrixRows, halaqohFilter, statusFilter, search]);

  const handleExportCsv = () => {
    downloadCsv(
      `rtaj-matriks-infaq-${selectedYear}.csv`,
      [
        'ID Santri',
        'Nama Santri',
        'Halaqoh',
        'Wali',
        'No WA',
        'Nominal/Bln',
        ...MONTH_NAMES.map((m) => `${m} ${selectedYear}`),
        'Total Lunas',
      ],
      filteredRows.map((r) => [
        r.santri.idSantri,
        r.santri.namaSantri,
        r.santri.halaqoh,
        r.santri.namaWali,
        r.santri.noWaWali,
        r.santri.nominalInfaq,
        ...r.statuses,
        r.lunasCount,
      ]),
    );
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Santri Aktif</span>
            <Users className="w-4 h-4 text-emerald-700" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {stats.total}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Bulan Fokus: {MONTH_NAMES[focusMonthIdx]} {selectedYear}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Sudah Lunas</span>
            <Check className="w-4 h-4 text-emerald-700" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {stats.lunas}
          </p>
          <p className="mt-1 text-xs text-slate-500">Terverifikasi / Masuk Kas</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Pending Verifikasi</span>
            <Clock className="w-4 h-4 text-amber-600" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-amber-700 tabular-nums">
            {stats.pending}
          </p>
          <p className="mt-1 text-xs text-slate-500">Menunggu cek bukti transfer</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Belum Bayar</span>
            <AlertCircle className="w-4 h-4 text-rose-600" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-rose-700 tabular-nums">
            {stats.belum}
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-slate-500">
            Potensi: {formatRupiah(stats.totalNominalBelum)}
          </p>
        </div>
      </div>

      {/* Filters & Controls */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Tahun Matriks"
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800 focus:outline-none focus:border-emerald-700"
            >
              {INFAQ_YEAR_OPTIONS.map((yr) => (
                <option key={yr} value={yr}>
                  Tahun {yr}
                </option>
              ))}
            </select>

            <select
              aria-label="Bulan Fokus Penagihan"
              value={focusMonthIdx}
              onChange={(e) => setFocusMonthIdx(Number(e.target.value))}
              className="px-3 py-2 text-xs sm:text-sm bg-emerald-50 border border-emerald-200 rounded-xl font-medium text-emerald-900 focus:outline-none focus:border-emerald-700"
            >
              {MONTH_NAMES.map((m, idx) => (
                <option key={m} value={idx}>
                  Fokus: {m} {selectedYear}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter Halaqoh"
              value={halaqohFilter}
              onChange={(e) => setHalaqohFilter(e.target.value)}
              className="px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:border-emerald-700"
            >
              <option value="Semua">Semua Halaqoh</option>
              {halaqohList.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
              {(['Semua', 'Belum', 'Pending', 'Lunas'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    statusFilter === st
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st === 'Belum' ? 'Belum Bayar' : st}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:w-52">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari santri / wali..."
                className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-700"
              />
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              <span>Export CSV</span>
            </button>

            {onQuickInputKas && (
              <button
                type="button"
                onClick={() => onQuickInputKas()}
                className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
              >
                Input Pembayaran
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 pt-1">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-4 rounded bg-emerald-100 text-emerald-800 inline-flex items-center justify-center font-bold">
              ✓
            </span>
            Lunas (Approved / Kas)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-4 rounded bg-amber-100 text-amber-800 inline-flex items-center justify-center font-bold">
              ⏳
            </span>
            Pending Verifikasi
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-4 rounded bg-rose-50 text-rose-500 border border-rose-200 inline-flex items-center justify-center font-bold">
              –
            </span>
            Belum Ada Pembayaran
          </span>
        </div>
      </div>

      {/* 12-Month Matrix Table */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {filteredRows.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Tidak ada santri yang sesuai dengan filter matriks infaq.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-600 bg-slate-50">
                  <th className="py-3 px-4 sticky left-0 bg-slate-50 z-10 min-w-[190px] border-r border-slate-200">
                    Santri &amp; Infaq/Bln
                  </th>
                  {SHORT_MONTHS.map((m, idx) => (
                    <th
                      key={m}
                      className={`py-3 px-2 text-center min-w-[44px] ${
                        idx === focusMonthIdx ? 'bg-emerald-100/70 text-emerald-950' : ''
                      }`}
                    >
                      {m}
                    </th>
                  ))}
                  <th className="py-3 px-3 text-center whitespace-nowrap">Lunas</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Pengingat WA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {filteredRows.map((row) => (
                  <tr key={row.santri.idSantri} className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-4 sticky left-0 bg-white z-10 border-r border-slate-100">
                      <p className="font-medium text-slate-900 truncate max-w-[180px]">
                        {row.santri.namaSantri}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate max-w-[180px]">
                        {row.santri.halaqoh} ·{' '}
                        <span className="font-mono tabular-nums">
                          {formatRupiah(row.santri.nominalInfaq)}
                        </span>
                      </p>
                    </td>

                    {row.statuses.map((st, idx) => {
                      const title = `${row.santri.namaSantri} · ${MONTH_NAMES[idx]} ${selectedYear}: ${st}`;
                      return (
                        <td
                          key={MONTH_NAMES[idx]}
                          title={title}
                          className={`py-2 px-1.5 text-center ${
                            idx === focusMonthIdx ? 'bg-emerald-50/50' : ''
                          }`}
                        >
                          {st === 'Lunas' ? (
                            <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-emerald-100 text-emerald-800 text-xs font-bold">
                              ✓
                            </span>
                          ) : st === 'Pending' ? (
                            <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-amber-100 text-amber-800 text-[11px] font-bold">
                              ⏳
                            </span>
                          ) : onQuickInputKas ? (
                            <button
                              type="button"
                              onClick={() =>
                                onQuickInputKas({
                                  idSantri: row.santri.idSantri,
                                  months: [`${MONTH_NAMES[idx]} ${selectedYear}`],
                                })
                              }
                              title={`Klik untuk catat lunas ${MONTH_NAMES[idx]} ${selectedYear}`}
                              className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-rose-50 hover:bg-emerald-50 text-rose-500 hover:text-emerald-700 border border-rose-200/80 hover:border-emerald-300 text-xs transition-colors cursor-pointer"
                            >
                              –
                            </button>
                          ) : (
                            <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-rose-50 text-rose-500 border border-rose-200/80 text-xs">
                              –
                            </span>
                          )}
                        </td>
                      );
                    })}

                    <td className="py-2.5 px-3 text-center font-mono text-xs tabular-nums font-semibold text-slate-700 whitespace-nowrap">
                      {row.lunasCount}/12
                    </td>

                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      {row.focusStatus === 'Lunas' ? (
                        <span className="text-[11px] font-medium text-emerald-700">
                          Bulan ini lunas
                        </span>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          {onQuickInputKas && row.unpaidUpToFocus.length > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                onQuickInputKas({
                                  idSantri: row.santri.idSantri,
                                  months: row.unpaidUpToFocus,
                                })
                              }
                              title={`Catat sekaligus ${row.unpaidUpToFocus.length} bulan belum bayar`}
                              className="px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-medium cursor-pointer"
                            >
                              Catat ({row.unpaidUpToFocus.length})
                            </button>
                          )}
                          <a
                            href={row.waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-xs font-medium"
                          >
                            <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>
                              Ingatkan{' '}
                              {row.unpaidUpToFocus.length > 1
                                ? `(${row.unpaidUpToFocus.length} bln)`
                                : ''}
                            </span>
                          </a>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
