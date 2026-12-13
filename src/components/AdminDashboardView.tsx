import { ArrowDownRight, ArrowRight, ArrowUpRight, BookOpenCheck, Clock, Download, Users, Wallet } from 'lucide-react';
import type { PortalBundle } from '../types/rtaj';
import { downloadCsv, formatRupiah, formatTanggalId } from '../utils/format';
import { StatusTag } from './StatusTag';

interface AdminDashboardViewProps {
  data: PortalBundle;
  onNavigate: (menuId: string) => void;
}

export function AdminDashboardView({ data, onNavigate }: AdminDashboardViewProps) {
  const { summary, konfirmasiList, transaksiList, hafalanList, santriList, halaqohList } = data;
  const pendingItems = konfirmasiList.filter((k) => k.status === 'Pending');
  const recentTransaksi = transaksiList.slice(0, 6);
  const recentHafalan = hafalanList.slice(0, 6);

  const halaqohStats = halaqohList.map((h) => {
    const members = santriList.filter((s) => s.halaqoh === h);
    const logs = hafalanList.filter((l) => l.halaqoh === h);
    const musyrif = members.find((m) => m.musyrif && m.musyrif !== '-')?.musyrif || '-';
    return {
      halaqoh: h,
      musyrif,
      santriCount: members.length,
      setoranCount: logs.length,
    };
  });

  const handleExportKas = () => {
    downloadCsv(
      'rtaj-laporan-kas.csv',
      ['ID', 'Tanggal', 'Jenis', 'Kategori', 'Santri', 'Bulan', 'Metode', 'Nominal', 'Keterangan'],
      transaksiList.map((t) => [
        t.idTransaksi,
        t.tanggal,
        t.jenis,
        t.kategori,
        t.namaSantri || '',
        t.bulanInfaq || '',
        t.metode,
        t.nominal,
        t.keterangan,
      ]),
    );
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Saldo Kas RTAJ</span>
            <Wallet className="w-4 h-4 text-emerald-700" aria-hidden="true" />
          </div>
          <p className="mt-2.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatRupiah(summary.saldoAkhir)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">Akumulasi kas bersih lembaga</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Total Pemasukan</span>
            <ArrowUpRight className="w-4 h-4 text-emerald-700" aria-hidden="true" />
          </div>
          <p className="mt-2.5 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {formatRupiah(summary.totalPemasukan)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">Infaq bulanan &amp; donasi masuk</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Total Pengeluaran</span>
            <ArrowDownRight className="w-4 h-4 text-rose-600" aria-hidden="true" />
          </div>
          <p className="mt-2.5 font-mono text-2xl font-semibold text-rose-700 tabular-nums">
            {formatRupiah(summary.totalPengeluaran)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">Operasional &amp; sarana tahfizh</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Konfirmasi Pending</span>
              <Clock className="w-4 h-4 text-amber-600" aria-hidden="true" />
            </div>
            <p className="mt-2.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {pendingItems.length}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('admin-verifikasi')}
            className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer"
          >
            <span>Periksa Pembayaran</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Institutional Quick Overview Row */}
      <div className="bg-white border border-slate-200 rounded-2xl px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-6 text-sm text-slate-600">
          <span className="inline-flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-700" aria-hidden="true" />
            <span>
              Santri Terdaftar:{' '}
              <strong className="font-mono tabular-nums text-slate-900">{santriList.length}</strong>
            </span>
          </span>
          <span aria-hidden="true" className="text-slate-300">
            |
          </span>
          <span className="inline-flex items-center gap-2">
            <BookOpenCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
            <span>
              Total Setoran Hafalan:{' '}
              <strong className="font-mono tabular-nums text-slate-900">{hafalanList.length}</strong>
            </span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={transaksiList.length === 0}
            onClick={handleExportKas}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
            <span>Ekspor Kas CSV</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('admin-matriks')}
            className="px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
          >
            Matriks Tunggakan Infaq
          </button>
          <button
            type="button"
            onClick={() => onNavigate('admin-transaksi')}
            className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
          >
            Input Transaksi Kas
          </button>
          <button
            type="button"
            onClick={() => onNavigate('admin-santri')}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
          >
            Kelola Data Santri
          </button>
        </div>
      </div>

      {/* Two-Column Recent Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Recent Kas Transactions */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Mutasi Kas Terakhir
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('admin-transaksi')}
              className="text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap cursor-pointer"
            >
              Lihat Semua
            </button>
          </div>

          {recentTransaksi.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Belum ada transaksi kas yang tercatat.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 bg-slate-50/70">
                    <th className="py-2.5 px-4">Tanggal</th>
                    <th className="py-2.5 px-4">Uraian</th>
                    <th className="py-2.5 px-4">Jenis</th>
                    <th className="py-2.5 px-4 text-right">Nominal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {recentTransaksi.map((trx) => (
                    <tr key={trx.idTransaksi} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-4 text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {formatTanggalId(trx.tanggal)}
                      </td>
                      <td className="py-2.5 px-4 text-slate-800">
                        <p className="font-medium text-xs sm:text-sm truncate max-w-[220px]">
                          {trx.namaSantri ? `${trx.kategori} · ${trx.namaSantri}` : trx.kategori}
                        </p>
                        <p className="text-xs text-slate-500 truncate max-w-[220px]">
                          {trx.keterangan}
                        </p>
                      </td>
                      <td className="py-2.5 px-4">
                        <StatusTag status={trx.jenis} />
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-mono tabular-nums text-xs sm:text-sm font-medium whitespace-nowrap ${
                          trx.jenis === 'Pemasukan' ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {trx.jenis === 'Pemasukan' ? '+' : '-'}
                        {formatRupiah(trx.nominal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Recent Hafalan Activity */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Setoran Hafalan Terbaru
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('admin-hafalan')}
              className="text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap cursor-pointer"
            >
              Buka Rekap
            </button>
          </div>

          {recentHafalan.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Belum ada setoran hafalan yang tercatat.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentHafalan.map((item) => {
                const isIdad = item.jenisSetoran === "I'dad Tahfizh" || Boolean(item.jilid);
                return (
                  <div
                    key={item.idSetoran}
                    className="px-5 py-3.5 hover:bg-slate-50/60 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{item.namaSantri}</p>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {isIdad
                          ? `${item.jenisSetoran} · ${item.jilid || item.namaSurat} (Hal ${item.halamanAwal ?? item.ayatDari}–${item.halamanAkhir ?? item.ayatSampai})`
                          : `${item.jenisSetoran} · Juz ${item.juz} · QS. ${item.namaSurat} (${item.ayatDari}–${item.ayatSampai})`}
                      </p>
                    </div>
                  <div className="text-right shrink-0 space-y-0.5">
                    <StatusTag status={item.predikat} />
                    <p className="text-[11px] font-mono tabular-nums text-slate-400">
                      {formatTanggalId(item.tanggal)}
                    </p>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Halaqoh Distribution Summary */}
      {halaqohStats.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Ringkasan Halaqoh Tahfizh
            </h2>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {halaqohStats.length} Halaqoh
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500 bg-slate-50/70">
                  <th className="py-2.5 px-4">Nama Halaqoh</th>
                  <th className="py-2.5 px-4">Musyrif / Pengajar</th>
                  <th className="py-2.5 px-4 text-right">Jumlah Santri</th>
                  <th className="py-2.5 px-4 text-right">Total Setoran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {halaqohStats.map((row) => (
                  <tr key={row.halaqoh} className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-4 font-medium text-slate-900">{row.halaqoh}</td>
                    <td className="py-2.5 px-4 text-slate-600">{row.musyrif}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-800">
                      {row.santriCount}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700 font-medium">
                      {row.setoranCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
