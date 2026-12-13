import {
  ArrowRight,
  Award,
  BookOpenCheck,
  CalendarCheck2,
  CalendarClock,
  FileSpreadsheet,
  User,
} from 'lucide-react';
import type { KonfirmasiInfaq, PresensiSantri, Santri, SetoranHafalan } from '../types/rtaj';
import { formatRupiah, formatTanggalId } from '../utils/format';
import { StatusTag } from './StatusTag';

interface WaliRingkasanViewProps {
  activeChild: Santri | undefined;
  konfirmasiList: KonfirmasiInfaq[];
  hafalanList: SetoranHafalan[];
  presensiList?: PresensiSantri[];
  onNavigate: (menuId: string) => void;
}

export function WaliRingkasanView({
  activeChild,
  konfirmasiList,
  hafalanList,
  presensiList = [],
  onNavigate,
}: WaliRingkasanViewProps) {
  if (!activeChild) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
        Data santri untuk akun wali ini belum tersedia.
      </div>
    );
  }

  const childInfaq = konfirmasiList.filter((k) =>
    k.idSantri
      ? k.idSantri === activeChild.idSantri
      : k.namaSantri.trim().toLowerCase() === activeChild.namaSantri.trim().toLowerCase(),
  );
  const latestInfaq = childInfaq[0];
  const approvedInfaqCount = childInfaq.filter((k) => k.status === 'Approved').length;
  const pendingInfaqCount = childInfaq.filter((k) => k.status === 'Pending').length;

  const childHafalan = hafalanList.filter((h) =>
    h.idSantri
      ? h.idSantri === activeChild.idSantri
      : h.namaSantri.trim().toLowerCase() === activeChild.namaSantri.trim().toLowerCase(),
  );
  const latestHafalan = childHafalan[0];
  const childPresensi = presensiList.filter((p) =>
    p.idSantri
      ? p.idSantri === activeChild.idSantri
      : p.namaSantri.trim().toLowerCase() === activeChild.namaSantri.trim().toLowerCase(),
  );
  const hadirCount = childPresensi.filter((p) => p.status === 'Hadir').length;
  const sakitIzinCount = childPresensi.filter(
    (p) => p.status === 'Sakit' || p.status === 'Izin',
  ).length;
  const alpaCount = childPresensi.filter((p) => p.status === 'Alpa').length;
  const pctHadir =
    childPresensi.length > 0 ? Math.round((hadirCount / childPresensi.length) * 100) : 0;

  const kelasText = activeChild.kelas || activeChild.halaqoh || '-';
  const isLatestIdad =
    latestHafalan &&
    (latestHafalan.jenisSetoran === "I'dad Tahfizh" || Boolean(latestHafalan.jilid));

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-100">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
              <User className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-semibold text-slate-900 truncate">
                {activeChild.namaSantri}
              </h2>
              <p className="text-xs text-slate-500 truncate mt-0.5">
                ID <span className="font-mono">{activeChild.idSantri}</span> · Kelas {kelasText} ·{' '}
                {activeChild.halaqoh} · Musyrif {activeChild.musyrif}
              </p>
            </div>
          </div>
          <StatusTag status={activeChild.statusAktif} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Infaq Summary Card */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-500">Kewajiban Infaq Bulanan</p>
              <span className="text-[11px] font-mono tabular-nums text-slate-500">
                {approvedInfaqCount} Lunas · {pendingInfaqCount} Pending
              </span>
            </div>
            <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {formatRupiah(activeChild.nominalInfaq)}
            </p>
            {latestInfaq ? (
              <div className="pt-2 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-600">
                  Konfirmasi terakhir: <strong>{latestInfaq.bulanInfaq}</strong>
                </p>
                <StatusTag status={latestInfaq.status} />
              </div>
            ) : (
              <p className="text-xs text-slate-400 pt-1">Belum ada konfirmasi infaq</p>
            )}
          </div>

          {/* Latest Hafalan Summary Card */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-500">Setoran Terakhir</p>
              <span className="text-[11px] font-mono tabular-nums text-slate-500">
                Total {childHafalan.length} Setoran
              </span>
            </div>
            {latestHafalan ? (
              <>
                <p className="text-base font-semibold text-slate-900">
                  {isLatestIdad
                    ? `${latestHafalan.jilid || latestHafalan.namaSurat} (Hal ${latestHafalan.halamanAwal ?? latestHafalan.ayatDari}–${latestHafalan.halamanAkhir ?? latestHafalan.ayatSampai})`
                    : `QS. ${latestHafalan.namaSurat} (Ayat ${latestHafalan.ayatDari}–${latestHafalan.ayatSampai})`}
                </p>
                <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-slate-600">
                    {latestHafalan.jenisSetoran}
                    {!isLatestIdad ? ` · Juz ${latestHafalan.juz}` : ''} ·{' '}
                    {formatTanggalId(latestHafalan.tanggal)}
                  </p>
                  <StatusTag status={latestHafalan.predikat} />
                </div>
              </>
            ) : (
              <p className="text-xs text-slate-400 pt-2">Belum ada catatan setoran</p>
            )}
          </div>

          {/* Attendance Summary Card */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-500">Rekap Presensi Ananda</p>
              <span className="text-[11px] font-mono tabular-nums text-slate-500">
                {childPresensi.length} Pertemuan
              </span>
            </div>
            <p className="font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
              {pctHadir}% Hadir
            </p>
            <div className="pt-2 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 font-mono tabular-nums">
              <span>H: {hadirCount}</span>
              <span>S/I: {sakitIzinCount}</span>
              <span>A: {alpaCount}</span>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('wali-infaq')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Kirim Bukti Infaq {activeChild.namaSantri}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('wali-hafalan')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            <BookOpenCheck className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
            <span>Pantau Hafalan</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('wali-presensi')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            <CalendarCheck2 className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
            <span>Rekap Presensi</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('wali-jadwal')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            <CalendarClock className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
            <span>Jadwal Halaqoh</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('wali-raport')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            <Award className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
            <span>Rapor Akhir Tahun</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
