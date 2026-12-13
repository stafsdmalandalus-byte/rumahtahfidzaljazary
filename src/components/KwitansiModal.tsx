import { CheckCircle2, MessageCircle, Printer, X } from 'lucide-react';
import type { LembagaSignatures } from '../types/rtaj';
import { formatRupiah, formatTanggalId } from '../utils/format';
import { RTAJ_LOGO_SRC } from './RtajEmblem';

export interface KwitansiData {
  nomor: string;
  tanggal: string;
  namaSantri: string;
  halaqoh?: string;
  namaWali?: string;
  bulanInfaq?: string;
  metode: string;
  nominal: number;
  keterangan?: string;
  status?: string;
  waLink?: string;
  waSent?: boolean;
}

interface KwitansiModalProps {
  data: KwitansiData;
  signatures?: LembagaSignatures;
  onClose: () => void;
  onMarkWaSent?: () => Promise<void>;
}

function readStoredSignatures(): LembagaSignatures {
  try {
    const raw = localStorage.getItem('rtaj_local_signatures_v1');
    return raw ? (JSON.parse(raw) as LembagaSignatures) : {};
  } catch {
    return {};
  }
}

export function KwitansiModal({ data, signatures, onClose, onMarkWaSent }: KwitansiModalProps) {
  const effectiveSig = signatures ?? readStoredSignatures();
  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kwitansi-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-xl overflow-hidden shadow-xl flex flex-col max-h-[92vh]">
        {/* Modal Top Controls */}
        <div className="px-6 py-3.5 border-b border-slate-200 flex items-center justify-between no-print">
          <h2 id="kwitansi-title" className="font-display text-sm font-semibold text-slate-900">
            Kwitansi Resmi Pembayaran Infaq
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kwitansi"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Printable Kwitansi Document */}
        <div id="rtaj-print-area" className="p-6 sm:p-8 overflow-y-auto bg-white space-y-6">
          {/* Kop Lembaga */}
          <div className="flex items-center justify-between gap-4 pb-5 border-b-2 border-emerald-800">
            <div className="flex items-center gap-3.5">
              <img
                src={RTAJ_LOGO_SRC}
                alt="Logo Rumah Tahfizh Al Jazary"
                className="w-16 h-16 object-contain shrink-0"
              />
              <div>
                <p className="font-display text-lg font-bold text-slate-900 leading-tight">
                  Rumah Tahfizh Al Jazary
                </p>
                <p className="text-xs font-medium text-emerald-800">
                  Lembaga Pendidikan &amp; Pembinaan Tahfizh Al-Qur&apos;an
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Kwitansi Pembayaran Infaq Santri
                </p>
              </div>
            </div>

            <div className="text-right shrink-0">
              <p className="text-[11px] font-medium text-slate-500">No. Kwitansi</p>
              <p className="font-mono text-xs font-semibold text-slate-900">{data.nomor}</p>
              <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-1">
                {formatTanggalId(data.tanggal)}
              </p>
            </div>
          </div>

          {/* Receipt Body */}
          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-3 gap-2 py-2 border-b border-slate-100">
              <span className="text-slate-500">Nama Santri</span>
              <span className="col-span-2 font-semibold text-slate-900">{data.namaSantri}</span>
            </div>
            {data.halaqoh && data.halaqoh !== '-' && (
              <div className="grid grid-cols-3 gap-2 py-2 border-b border-slate-100">
                <span className="text-slate-500">Halaqoh</span>
                <span className="col-span-2 text-slate-800">{data.halaqoh}</span>
              </div>
            )}
            {data.namaWali && data.namaWali !== '-' && (
              <div className="grid grid-cols-3 gap-2 py-2 border-b border-slate-100">
                <span className="text-slate-500">Wali Santri</span>
                <span className="col-span-2 text-slate-800">{data.namaWali}</span>
              </div>
            )}
            {data.bulanInfaq && data.bulanInfaq !== '-' && (
              <div className="grid grid-cols-3 gap-2 py-2 border-b border-slate-100">
                <span className="text-slate-500">Pembayaran Bulan</span>
                <span className="col-span-2 font-medium text-slate-900">{data.bulanInfaq}</span>
              </div>
            )}
            <div className="grid grid-cols-3 gap-2 py-2 border-b border-slate-100">
              <span className="text-slate-500">Metode Bayar</span>
              <span className="col-span-2 text-slate-800">{data.metode}</span>
            </div>
            {data.keterangan && data.keterangan !== '-' && (
              <div className="grid grid-cols-3 gap-2 py-2 border-b border-slate-100">
                <span className="text-slate-500">Keterangan</span>
                <span className="col-span-2 text-slate-700">{data.keterangan}</span>
              </div>
            )}
          </div>

          {/* Nominal Box */}
          <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-emerald-900">Jumlah Diterima</p>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 mt-1">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>{data.status || 'LUNAS / TERVERIFIKASI'}</span>
              </div>
            </div>
            <p className="font-mono text-xl sm:text-2xl font-bold text-emerald-800 tabular-nums">
              {formatRupiah(data.nominal)}
            </p>
          </div>

          {/* Signature / Footer */}
          <div className="pt-4 flex items-end justify-between gap-4 text-xs text-slate-500">
            <p className="max-w-xs leading-relaxed">
              Jazakumullahu khairan katsiran atas komitmen infaq pendidikan Al-Qur&apos;an di
              Rumah Tahfizh Al Jazary.
            </p>
            <div className="text-right shrink-0 flex flex-col items-end">
              <p className="font-medium text-slate-700">Bagian Keuangan RTAJ</p>
              {(effectiveSig.keuanganSignatureUrl || effectiveSig.stempelUrl) ? (
                <div className="h-14 flex items-center justify-end gap-2 my-1">
                  {effectiveSig.stempelUrl && (
                    <img
                      src={effectiveSig.stempelUrl}
                      alt="Stempel RTAJ"
                      className="h-12 object-contain opacity-80"
                    />
                  )}
                  {effectiveSig.keuanganSignatureUrl && (
                    <img
                      src={effectiveSig.keuanganSignatureUrl}
                      alt="Tanda Tangan Bagian Keuangan"
                      className="h-12 object-contain"
                    />
                  )}
                </div>
              ) : (
                <div className="h-5" />
              )}
              <p className="text-[11px] text-slate-400">Dokumen Sah Terverifikasi</p>
            </div>
          </div>
        </div>

        {/* Modal Action Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-end gap-2.5 no-print">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-medium text-slate-800 whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Cetak / Simpan PDF</span>
          </button>

          {data.waLink && (
            <a
              href={data.waLink}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                if (onMarkWaSent) onMarkWaSent().catch(() => {});
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-medium whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{data.waSent ? 'Kirim Ulang WA' : 'Kirim Kwitansi via WhatsApp'}</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
