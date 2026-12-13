import { useState } from 'react';
import { ArrowRight, BookOpenCheck, FileText, PlusCircle, Sparkles, Users } from 'lucide-react';
import type { Santri, SetoranHafalan, UserSession } from '../types/rtaj';
import { formatTanggalId } from '../utils/format';
import { HafalanProgressTracker } from './HafalanProgressTracker';
import { LaporanTahfidzModal } from './LaporanTahfidzModal';
import { StatusTag } from './StatusTag';

interface PengajarDashboardViewProps {
  user: UserSession;
  halaqohSantri: Santri[];
  halaqohHafalan: SetoranHafalan[];
  onNavigate: (menuId: string) => void;
  onQuickInputForSantri: (idSantri: string) => void;
}

export function PengajarDashboardView({
  user,
  halaqohSantri,
  halaqohHafalan,
  onNavigate,
  onQuickInputForSantri,
}: PengajarDashboardViewProps) {
  const [reportSantri, setReportSantri] = useState<Santri | null>(null);
  const [trackerSantriId, setTrackerSantriId] = useState<string>(
    halaqohSantri[0]?.idSantri ?? '',
  );

  const trackedSantri =
    halaqohSantri.find((s) => s.idSantri === trackerSantriId) ?? halaqohSantri[0];

  const totalZiyadah = halaqohHafalan.filter((h) => h.jenisSetoran === 'Ziyadah').length;
  const totalMurajaah = halaqohHafalan.filter((h) => h.jenisSetoran === 'Murajaah').length;
  const totalMumtaz = halaqohHafalan.filter((h) => h.predikat === 'Mumtaz').length;

  const latestBySantri = new Map<string, SetoranHafalan>();
  halaqohHafalan.forEach((h) => {
    if (!latestBySantri.has(h.idSantri)) {
      latestBySantri.set(h.idSantri, h);
    }
  });

  const reportItems = reportSantri
    ? halaqohHafalan.filter(
        (h) =>
          h.idSantri === reportSantri.idSantri ||
          h.namaSantri.toLowerCase() === reportSantri.namaSantri.toLowerCase(),
      )
    : [];

  return (
    <div className="space-y-6">
      {/* Halaqoh Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-emerald-700">
            Halaqoh Ampuan · {user.halaqoh || 'Semua Santri'}
          </p>
          <h2 className="font-display text-xl font-semibold text-slate-900 mt-1">
            Assalamu&apos;alaikum,{' '}
            {/^\s*(ustadz|ustadzah|ust\.?)\b/i.test(user.nama)
              ? user.nama
              : `Ustadz ${user.nama}`}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Catat setoran ziyadah, murajaah, atau I&apos;dad Tahfizh santri secara langsung setelah talaqqi.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('pengajar-input')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <PlusCircle className="w-4 h-4" aria-hidden="true" />
          <span>Input Setoran Hafalan</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Santri Halaqoh</span>
            <Users className="w-4 h-4 text-emerald-700" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {halaqohSantri.length}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Setoran Ziyadah</span>
            <BookOpenCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {totalZiyadah}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Setoran Murajaah</span>
            <BookOpenCheck className="w-4 h-4 text-teal-700" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {totalMurajaah}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Predikat Mumtaz</span>
            <Sparkles className="w-4 h-4 text-amber-600" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {totalMumtaz}
          </p>
        </div>
      </div>

      {/* Per-Santri Progress Tracker */}
      {halaqohSantri.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <label
              htmlFor="pengajar-tracker-santri"
              className="text-xs font-semibold text-slate-700"
            >
              Pantau Peta Juz / Tahap Iqro&apos; Santri:
            </label>
            <select
              id="pengajar-tracker-santri"
              value={trackedSantri?.idSantri ?? ''}
              onChange={(e) => setTrackerSantriId(e.target.value)}
              className="px-3 py-1.5 text-xs sm:text-sm bg-white border border-slate-200 rounded-xl font-medium text-slate-800 focus:outline-none focus:border-emerald-700"
            >
              {halaqohSantri.map((s) => (
                <option key={s.idSantri} value={s.idSantri}>
                  {s.namaSantri} ({s.program || s.halaqoh})
                </option>
              ))}
            </select>
          </div>
          <HafalanProgressTracker
            santri={trackedSantri}
            hafalanList={halaqohHafalan}
            compact
          />
        </div>
      )}

      {/* Santri Halaqoh Table */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Daftar Santri Halaqoh &amp; Capaian Terakhir
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('pengajar-rekap')}
            className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap cursor-pointer"
          >
            <span>Lihat Rekap Lengkap</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {halaqohSantri.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Belum ada santri yang terdaftar pada halaqoh Anda.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500 bg-slate-50/80">
                  <th className="py-3 px-4">Nama Santri</th>
                  <th className="py-3 px-4">Wali Santri</th>
                  <th className="py-3 px-4">Setoran Terakhir</th>
                  <th className="py-3 px-4">Predikat</th>
                  <th className="py-3 px-4 text-right">Aksi Cepat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {halaqohSantri.map((s) => {
                  const latest = latestBySantri.get(s.idSantri);
                  return (
                    <tr key={s.idSantri} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900">{s.namaSantri}</p>
                        <p className="text-xs text-slate-500">{s.halaqoh}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-slate-700 text-xs sm:text-sm">{s.namaWali}</p>
                        <p className="text-xs font-mono tabular-nums text-slate-400">{s.noWaWali}</p>
                      </td>
                      <td className="py-3 px-4">
                        {latest ? (
                          <div>
                            <p className="text-xs sm:text-sm font-medium text-slate-800">
                              {latest.jenisSetoran === "I'dad Tahfizh" || latest.jilid
                                ? `${latest.jenisSetoran} · ${latest.jilid || latest.namaSurat} (Hal ${latest.halamanAwal ?? latest.ayatDari}–${latest.halamanAkhir ?? latest.ayatSampai})`
                                : `${latest.jenisSetoran} · QS. ${latest.namaSurat} (${latest.ayatDari}–${latest.ayatSampai})`}
                            </p>
                            <p className="text-[11px] font-mono tabular-nums text-slate-400">
                              {latest.jenisSetoran === "I'dad Tahfizh" || latest.jilid
                                ? `Program I'dad · ${formatTanggalId(latest.tanggal)}`
                                : `Juz ${latest.juz} · ${formatTanggalId(latest.tanggal)}`}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Belum ada setoran</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {latest ? (
                          <StatusTag status={latest.predikat} />
                        ) : (
                          <span className="text-xs text-slate-400">-</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setReportSantri(s)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium whitespace-nowrap cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                            <span>Laporan</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onQuickInputForSantri(s.idSantri)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-medium whitespace-nowrap cursor-pointer"
                          >
                            <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Catat Setoran</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {reportSantri && (
        <LaporanTahfidzModal
          subtitle={`Ananda ${reportSantri.namaSantri} · ${reportSantri.halaqoh}`}
          items={reportItems}
          onClose={() => setReportSantri(null)}
        />
      )}
    </div>
  );
}
