import { MessageCircle, Printer, X } from 'lucide-react';
import type { SetoranHafalan } from '../types/rtaj';
import { buildHafalanWaUrl, formatTanggalId } from '../utils/format';
import { RTAJ_LOGO_SRC } from './RtajEmblem';
import { StatusTag } from './StatusTag';

interface LaporanTahfidzModalProps {
  title?: string;
  subtitle?: string;
  items: SetoranHafalan[];
  onClose: () => void;
  onMarkWaSent?: (idSetoran: string) => Promise<void>;
}

export function LaporanTahfidzModal({
  title = 'Laporan Mutabaah Hafalan Al-Qur\'an',
  subtitle,
  items,
  onClose,
  onMarkWaSent,
}: LaporanTahfidzModalProps) {
  const totalZiyadah = items.filter((i) => i.jenisSetoran === 'Ziyadah').length;
  const totalMurajaah = items.filter((i) => i.jenisSetoran === 'Murajaah').length;
  const singleItem = items.length === 1 ? items[0] : null;
  const todayStr = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const singleWaHref = singleItem
    ? singleItem.waLink ||
      buildHafalanWaUrl({
        noWa: singleItem.noWaWali,
        namaSantri: singleItem.namaSantri,
        halaqoh: singleItem.halaqoh,
        jenisSetoran: singleItem.jenisSetoran,
        juz: singleItem.juz,
        namaSurat: singleItem.namaSurat,
        suratAkhir: singleItem.suratAkhir,
        ayatDari: singleItem.ayatDari,
        ayatSampai: singleItem.ayatSampai,
        halaman: singleItem.halaman,
        jilid: singleItem.jilid,
        halamanAwal: singleItem.halamanAwal,
        halamanAkhir: singleItem.halamanAkhir,
        nilai: singleItem.nilai,
        predikat: singleItem.predikat,
        catatanMusyrif: singleItem.catatanMusyrif,
        musyrif: singleItem.musyrif,
      })
    : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="laporan-tahfidz-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl overflow-hidden shadow-xl flex flex-col max-h-[92vh]">
        {/* Top Modal Bar */}
        <div className="px-6 py-3.5 border-b border-slate-200 flex items-center justify-between no-print">
          <h2
            id="laporan-tahfidz-title"
            className="font-display text-sm font-semibold text-slate-900"
          >
            Pratinjau Laporan Tahfidz RTAJ
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup laporan tahfidz"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Printable Laporan Document */}
        <div id="rtaj-print-area" className="p-6 sm:p-8 overflow-y-auto bg-white space-y-6">
          {/* Kop Lembaga */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b-2 border-emerald-800">
            <div className="flex items-center gap-4">
              <img
                src={RTAJ_LOGO_SRC}
                alt="Logo Rumah Tahfizh Al Jazary"
                className="w-16 h-16 object-contain shrink-0"
              />
              <div>
                <p className="font-display text-lg sm:text-xl font-bold text-slate-900 leading-tight">
                  Rumah Tahfizh Al Jazary
                </p>
                <p className="text-xs font-medium text-emerald-800">{title}</p>
                {subtitle && <p className="text-xs text-slate-600 mt-0.5">{subtitle}</p>}
              </div>
            </div>

            <div className="sm:text-right text-xs text-slate-500 shrink-0 space-y-0.5">
              <p>Tanggal Cetak: {todayStr}</p>
              <p className="font-mono tabular-nums text-slate-700">
                Total: {items.length} setoran ({totalZiyadah} Ziyadah · {totalMurajaah} Murajaah)
              </p>
            </div>
          </div>

          {/* Table */}
          {items.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              Tidak ada data setoran hafalan untuk ditampilkan pada laporan ini.
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-600 bg-slate-50">
                    <th className="py-2.5 px-3">Tanggal</th>
                    <th className="py-2.5 px-3">Santri &amp; Halaqoh</th>
                    <th className="py-2.5 px-3">Jenis</th>
                    <th className="py-2.5 px-3">Materi / Jilid</th>
                    <th className="py-2.5 px-3">Ayat / Hal</th>
                    <th className="py-2.5 px-3">Predikat</th>
                    <th className="py-2.5 px-3">Catatan Musyrif</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  {items.map((item) => {
                    const isIdad =
                      item.jenisSetoran === "I'dad Tahfizh" || Boolean(item.jilid);
                    const hasCrossSurah =
                      Boolean(item.suratAkhir) && item.suratAkhir !== item.namaSurat;
                    return (
                      <tr key={item.idSetoran}>
                        <td className="py-2.5 px-3 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {formatTanggalId(item.tanggal)}
                        </td>
                        <td className="py-2.5 px-3">
                          <p className="font-medium text-slate-900">{item.namaSantri}</p>
                          <p className="text-[11px] text-slate-500">
                            {item.halaqoh} · {item.musyrif}
                          </p>
                        </td>
                        <td className="py-2.5 px-3 text-xs font-medium text-slate-700 whitespace-nowrap">
                          {item.jenisSetoran}
                        </td>
                        <td className="py-2.5 px-3">
                          {isIdad ? (
                            <>
                              <p className="font-medium text-slate-900">
                                {item.jilid || item.namaSurat || 'IQRO'}
                              </p>
                              <p className="text-[11px] text-slate-500">I&apos;dad Tahfizh</p>
                            </>
                          ) : (
                            <>
                              <p className="font-medium text-slate-900">
                                {hasCrossSurah
                                  ? `QS. ${item.namaSurat} – ${item.suratAkhir}`
                                  : `QS. ${item.namaSurat}`}
                              </p>
                              <p className="text-[11px] font-mono tabular-nums text-slate-500">
                                Juz {item.juz}
                              </p>
                            </>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-xs font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {isIdad ? (
                            <>
                              Hal {item.halamanAwal ?? item.ayatDari}–
                              {item.halamanAkhir ?? item.ayatSampai}
                            </>
                          ) : (
                            <>
                              {item.ayatDari}–{item.ayatSampai}
                              {item.halaman && item.halaman !== '-' ? ` · Hal ${item.halaman}` : ''}
                            </>
                          )}
                          {item.nilai !== undefined && item.nilai !== '' && (
                            <span className="block text-[11px] text-emerald-700">
                              Nilai: {item.nilai}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <StatusTag status={item.predikat} />
                        </td>
                        <td className="py-2.5 px-3 text-xs text-slate-600 max-w-[200px]">
                          {item.catatanMusyrif || '-'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Footer Signature */}
          <div className="pt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-xs text-slate-500">
            <p className="max-w-md leading-relaxed">
              Semoga Allah Subhanahu wa Ta&apos;ala senantiasa menjaga hafalan Al-Qur&apos;an dan
              memberkahi langkah ananda.
            </p>
            <div className="sm:text-right shrink-0">
              <p className="font-medium text-slate-700">Koordinator Tahfizh RTAJ</p>
              <p className="text-[11px] text-slate-400 mt-5">Rumah Tahfizh Al Jazary</p>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-end gap-2.5 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-medium text-slate-800 whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Cetak / Simpan PDF</span>
          </button>

          {singleItem && singleWaHref && (
            <a
              href={singleWaHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                if (onMarkWaSent) onMarkWaSent(singleItem.idSetoran).catch(() => {});
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-medium whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Kirim Laporan ke WA Wali</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
