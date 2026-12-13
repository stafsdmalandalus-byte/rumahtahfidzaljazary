import { useMemo, useState } from 'react';
import { CalendarCheck2, Download } from 'lucide-react';
import type { PresensiSantri, Santri, StatusPresensi } from '../types/rtaj';
import { downloadCsv, formatTanggalId } from '../utils/format';
import { StatusTag } from './StatusTag';

interface WaliPresensiViewProps {
  activeChild: Santri | undefined;
  presensiList: PresensiSantri[];
}

export function WaliPresensiView({ activeChild, presensiList }: WaliPresensiViewProps) {
  const [filterStatus, setFilterStatus] = useState<'Semua' | StatusPresensi>('Semua');

  const childPresensi = useMemo(() => {
    if (!activeChild) return [];
    return presensiList.filter((p) =>
      p.idSantri
        ? p.idSantri === activeChild.idSantri
        : p.namaSantri.trim().toLowerCase() === activeChild.namaSantri.trim().toLowerCase(),
    );
  }, [presensiList, activeChild]);

  const stats = useMemo(() => {
    const hadir = childPresensi.filter((p) => p.status === 'Hadir').length;
    const sakitJpl = childPresensi.filter((p) => p.status === 'Sakit').reduce((a, b) => a + (b.jpl || 1), 0);
    const izinJpl = childPresensi.filter((p) => p.status === 'Izin').reduce((a, b) => a + (b.jpl || 1), 0);
    const alpaJpl = childPresensi.filter((p) => p.status === 'Alpa').reduce((a, b) => a + (b.jpl || 1), 0);
    const pct = childPresensi.length > 0 ? Math.round((hadir / childPresensi.length) * 100) : 0;
    return { hadir, sakitJpl, izinJpl, alpaJpl, total: childPresensi.length, pct };
  }, [childPresensi]);

  const filtered = useMemo(() => {
    if (filterStatus === 'Semua') return childPresensi;
    return childPresensi.filter((p) => p.status === filterStatus);
  }, [childPresensi, filterStatus]);

  const handleExport = () => {
    if (!activeChild) return;
    downloadCsv(
      `rtaj-presensi-${activeChild.namaSantri.toLowerCase().replace(/\s+/g, '-')}.csv`,
      ['Tanggal', 'Ananda', 'Halaqoh', 'Status', 'JPL', 'Catatan Musyrif'],
      filtered.map((p) => [
        p.tanggal,
        p.namaSantri,
        p.halaqoh,
        p.status,
        p.jpl || 1,
        p.catatan ?? '',
      ]),
    );
  };

  if (!activeChild) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
        Data santri tidak ditemukan.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500">Kehadiran Ananda</p>
          <p className="font-mono text-2xl font-semibold text-emerald-700 tabular-nums mt-1">
            {stats.pct}%
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">{stats.total} pertemuan</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500">Total Hadir</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1">
            {stats.hadir}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Sesi pertemuan</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500">Sakit</p>
          <p className="font-mono text-2xl font-semibold text-amber-700 tabular-nums mt-1">
            {stats.sakitJpl} <span className="text-xs font-normal">JPL</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500">Izin</p>
          <p className="font-mono text-2xl font-semibold text-amber-700 tabular-nums mt-1">
            {stats.izinJpl} <span className="text-xs font-normal">JPL</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500">Alpa</p>
          <p className="font-mono text-2xl font-semibold text-rose-700 tabular-nums mt-1">
            {stats.alpaJpl} <span className="text-xs font-normal">JPL</span>
          </p>
        </div>
      </div>

      {/* Filter & History Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CalendarCheck2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Riwayat Presensi · {activeChild.namaSantri}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
              {(['Semua', 'Hadir', 'Sakit', 'Izin', 'Alpa'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilterStatus(st)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                    filterStatus === st
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-medium text-slate-700 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              <span>Ekspor CSV</span>
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Belum ada data presensi tercatat untuk {activeChild.namaSantri}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500 bg-slate-50/80">
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Halaqoh &amp; Musyrif</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">JPL</th>
                  <th className="py-3 px-4">Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((item) => (
                  <tr key={item.idPresensi} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {formatTanggalId(item.tanggal)}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{item.halaqoh}</p>
                      <p className="text-xs text-slate-500">Musyrif {item.musyrif}</p>
                    </td>
                    <td className="py-3 px-4">
                      <StatusTag status={item.status} />
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {item.jpl || 1} JPL
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{item.catatan || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
