import { useMemo, useState } from 'react';
import { FileText, Search } from 'lucide-react';
import type { JenisSetoran, PredikatHafalan, Santri, SetoranHafalan } from '../types/rtaj';
import { formatTanggalId } from '../utils/format';
import { HafalanProgressTracker } from './HafalanProgressTracker';
import { LaporanTahfidzModal } from './LaporanTahfidzModal';
import { StatusTag } from './StatusTag';

interface WaliHafalanViewProps {
  activeChild: Santri | undefined;
  hafalanList: SetoranHafalan[];
}

const PREDIKAT_OPTIONS: Array<'Semua' | PredikatHafalan> = [
  'Semua',
  'Mumtaz',
  'Jayyid Jiddan',
  'Jayyid',
  'Maqbul',
  'Mengulang',
];

export function WaliHafalanView({ activeChild, hafalanList }: WaliHafalanViewProps) {
  const [filterJenis, setFilterJenis] = useState<'Semua' | JenisSetoran>('Semua');
  const [filterPredikat, setFilterPredikat] = useState<'Semua' | PredikatHafalan>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [reportItems, setReportItems] = useState<SetoranHafalan[] | null>(null);

  const filtered = useMemo(() => {
    if (!activeChild) return [];
    const q = searchQuery.trim().toLowerCase();
    return hafalanList.filter((item) => {
      const matchesChild = item.idSantri
        ? item.idSantri === activeChild.idSantri
        : item.namaSantri.trim().toLowerCase() === activeChild.namaSantri.trim().toLowerCase();
      if (!matchesChild) return false;
      if (filterJenis !== 'Semua' && item.jenisSetoran !== filterJenis) return false;
      if (filterPredikat !== 'Semua' && item.predikat !== filterPredikat) return false;
      if (!q) return true;
      return (
        item.namaSurat.toLowerCase().includes(q) ||
        item.catatanMusyrif.toLowerCase().includes(q) ||
        item.namaSantri.toLowerCase().includes(q)
      );
    });
  }, [hafalanList, activeChild, filterJenis, filterPredikat, searchQuery]);

  return (
    <div className="space-y-5">
      {/* Visual 30-Juz / Iqro' Progress Tracker */}
      <HafalanProgressTracker santri={activeChild} hafalanList={hafalanList} />

      {/* Filter Controls */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="text-sm font-medium text-slate-800 pr-2">
            Pantauan Setoran: <span className="text-emerald-800 font-semibold">{activeChild?.namaSantri ?? 'Ananda'}</span>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit">
            {(['Semua', 'Ziyadah', 'Murajaah', "I'dad Tahfizh", 'Ujian'] as const).map((j) => (
              <button
                key={j}
                type="button"
                onClick={() => setFilterJenis(j)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  filterJenis === j ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {j}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter Predikat"
            value={filterPredikat}
            onChange={(e) => setFilterPredikat(e.target.value as 'Semua' | PredikatHafalan)}
            className="px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:border-emerald-700"
          >
            {PREDIKAT_OPTIONS.map((p) => (
              <option key={p} value={p}>
                {p === 'Semua' ? 'Semua Predikat' : p}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-52">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari surat / jilid / catatan..."
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-700"
            />
          </div>

          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => setReportItems(filtered)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-700 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 text-emerald-900 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Cetak Laporan Tahfidz</span>
          </button>
        </div>
      </div>

      {/* Real-time Hafalan Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Belum ada catatan setoran hafalan untuk {activeChild?.namaSantri ?? 'ananda'}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500 bg-slate-50/80">
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Ananda</th>
                  <th className="py-3 px-4">Jenis</th>
                  <th className="py-3 px-4">Materi</th>
                  <th className="py-3 px-4">Ayat / Hal</th>
                  <th className="py-3 px-4">Predikat</th>
                  <th className="py-3 px-4">Catatan Musyrif</th>
                  <th className="py-3 px-4 text-right">Laporan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((item) => {
                  const isIdad = item.jenisSetoran === "I'dad Tahfizh";
                  return (
                  <tr key={item.idSetoran} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {formatTanggalId(item.tanggal)}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{item.namaSantri}</p>
                      <p className="text-xs text-slate-500">
                        {item.halaqoh} · {item.musyrif}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-700 whitespace-nowrap">
                      {item.jenisSetoran}
                    </td>
                    <td className="py-3 px-4">
                      {isIdad ? (
                        <>
                          <p className="font-medium text-slate-900">{item.jilid || item.namaSurat}</p>
                          <p className="text-xs text-slate-500">Program I&apos;dad Tahfizh</p>
                        </>
                      ) : (
                        <>
                          <p className="font-medium text-slate-900">QS. {item.namaSurat}</p>
                          <p className="text-xs font-mono tabular-nums text-slate-500">Juz {item.juz}</p>
                        </>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {isIdad
                        ? `Hal ${item.halamanAwal ?? item.ayatDari}–${item.halamanAkhir ?? item.ayatSampai}`
                        : `Ayat ${item.ayatDari}–${item.ayatSampai}${
                            item.halaman && item.halaman !== '-' ? ` · Hal ${item.halaman}` : ''
                          }`}
                    </td>
                    <td className="py-3 px-4">
                      <StatusTag status={item.predikat} />
                      {item.nilai !== undefined && item.nilai !== '' && (
                        <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                          Nilai: {item.nilai}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-[240px]">
                      {item.catatanMusyrif || '-'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setReportItems([item])}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium whitespace-nowrap cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                        <span>Kartu</span>
                      </button>
                    </td>
                  </tr>
                );})}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {reportItems && (
        <LaporanTahfidzModal
          subtitle={
            reportItems.length === 1
              ? `Ananda ${reportItems[0].namaSantri} · ${reportItems[0].halaqoh}`
              : `Ananda ${activeChild?.namaSantri ?? ''} · ${activeChild?.kelas || activeChild?.halaqoh || ''}`
          }
          items={reportItems}
          onClose={() => setReportItems(null)}
        />
      )}
    </div>
  );
}
