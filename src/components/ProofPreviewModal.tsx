import { useState } from 'react';
import {
  Check,
  ExternalLink,
  FileText,
  ImageOff,
  Loader2,
  MessageCircle,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { KonfirmasiInfaq } from '../types/rtaj';
import { formatRupiah, formatTanggalId } from '../utils/format';
import { KwitansiModal } from './KwitansiModal';
import { StatusTag } from './StatusTag';

interface ProofPreviewModalProps {
  item: KonfirmasiInfaq;
  onClose: () => void;
  onVerify: (idKonfirmasi: string, decision: 'Approved' | 'Rejected', catatanAdmin: string) => Promise<{
    waLink?: string;
    message?: string;
  }>;
  onMarkWaSent: (idKonfirmasi: string) => Promise<void>;
}

export function ProofPreviewModal({
  item,
  onClose,
  onVerify,
  onMarkWaSent,
}: ProofPreviewModalProps) {
  const [zoom, setZoom] = useState(1);
  const [catatanAdmin, setCatatanAdmin] = useState(item.catatanAdmin || '');
  const [submitting, setSubmitting] = useState<'Approved' | 'Rejected' | null>(null);
  const [imgError, setImgError] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [approvedWaLink, setApprovedWaLink] = useState<string>(item.waLink || '');
  const [doneStatus, setDoneStatus] = useState<'Approved' | 'Rejected' | null>(null);
  const [waClicked, setWaClicked] = useState(item.waSent);
  const [kwitansiOpen, setKwitansiOpen] = useState(false);

  const displayImage = item.previewImageUrl || item.buktiUrl;

  const handleAction = async (decision: 'Approved' | 'Rejected') => {
    setErrorMsg(null);
    if (decision === 'Rejected' && !catatanAdmin.trim()) {
      setErrorMsg('Mohon tuliskan catatan alasan penolakan untuk Wali Santri.');
      return;
    }
    setSubmitting(decision);
    try {
      const res = await onVerify(item.idKonfirmasi, decision, catatanAdmin.trim());
      setDoneStatus(decision);
      if (res.waLink) {
        setApprovedWaLink(res.waLink);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses verifikasi.');
    } finally {
      setSubmitting(null);
    }
  };

  const handleWaClick = async () => {
    setWaClicked(true);
    try {
      await onMarkWaSent(item.idKonfirmasi);
    } catch {
      // Keep link opened even if markWaSent fails silently
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-bukti-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden shadow-xl">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2
              id="modal-bukti-title"
              className="font-display text-base sm:text-lg font-semibold text-slate-900 truncate"
            >
              Pemeriksaan Bukti Transfer Infaq
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              ID <span className="font-mono">{item.idKonfirmasi}</span>
              <span aria-hidden="true"> · </span>
              <span>{formatTanggalId(item.tanggalSubmit)}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto grid md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-slate-200">
          {/* Left: Image Preview with Zoom & Open Original */}
          <div className="md:col-span-7 bg-slate-50 p-4 sm:p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-1">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
                  disabled={zoom <= 1}
                  aria-label="Perkecil gambar"
                  className="p-1.5 rounded text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="px-2 text-xs font-mono tabular-nums text-slate-700">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
                  disabled={zoom >= 2.5}
                  aria-label="Perbesar gambar"
                  className="p-1.5 rounded text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                {zoom !== 1 && (
                  <button
                    type="button"
                    onClick={() => setZoom(1)}
                    className="px-2 py-1 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>

              {item.buktiUrl && (
                <a
                  href={item.buktiUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-xs font-medium text-slate-700 whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Buka Tab Baru</span>
                </a>
              )}
            </div>

            <div className="flex-1 min-h-[280px] max-h-[440px] rounded-xl border border-slate-200 bg-white overflow-auto flex items-center justify-center p-3">
              {displayImage && !imgError ? (
                <img
                  src={displayImage}
                  alt={`Bukti transfer infaq ${item.namaSantri}`}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  style={{
                    transform: `scale(${zoom})`,
                    transformOrigin: 'center center',
                  }}
                  className="max-h-full max-w-full object-contain transition-transform duration-150 rounded"
                />
              ) : (
                <div className="text-center p-6 max-w-xs space-y-2">
                  <ImageOff className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
                  <p className="text-sm font-medium text-slate-700">
                    Pratinjau gambar tidak tersedia
                  </p>
                  <p className="text-xs text-slate-500">
                    {item.buktiUrl
                      ? 'Silakan buka file bukti asli melalui tombol "Buka Tab Baru" di atas.'
                      : 'Tidak ada tautan gambar yang dilampirkan.'}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Right: Details & Admin Action */}
          <div className="md:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <span className="text-xs font-medium text-slate-500">Status Saat Ini</span>
                <StatusTag status={doneStatus ?? item.status} />
              </div>

              <dl className="space-y-3 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Santri</dt>
                  <dd className="font-medium text-slate-900 text-right">{item.namaSantri}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Halaqoh</dt>
                  <dd className="text-slate-700 text-right">{item.halaqoh || '-'}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Wali Santri</dt>
                  <dd className="text-slate-700 text-right">
                    {item.namaWali} {item.noWa ? `(${item.noWa})` : ''}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Bulan Infaq</dt>
                  <dd className="font-medium text-slate-900 text-right">{item.bulanInfaq}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Metode Transfer</dt>
                  <dd className="text-slate-700 text-right">{item.metodeTransfer}</dd>
                </div>
                <div className="flex justify-between gap-4 pt-2 border-t border-slate-100">
                  <dt className="text-slate-600 font-medium">Nominal Transfer</dt>
                  <dd className="font-mono font-semibold text-base text-emerald-700 tabular-nums text-right">
                    {formatRupiah(item.nominal)}
                  </dd>
                </div>
              </dl>

              {item.catatanWali && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                  <span className="block font-medium text-slate-500 mb-0.5">Catatan Wali</span>
                  {item.catatanWali}
                </div>
              )}

              <div>
                <label
                  htmlFor="catatan-admin-verifikasi"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Catatan Admin (wajib diisi jika menolak)
                </label>
                <textarea
                  id="catatan-admin-verifikasi"
                  rows={3}
                  value={catatanAdmin}
                  onChange={(e) => setCatatanAdmin(e.target.value)}
                  disabled={Boolean(doneStatus)}
                  placeholder="Contoh: Mutasi terverifikasi masuk rekening BSI"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700 disabled:bg-slate-50"
                />
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  {errorMsg}
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              {(doneStatus === 'Approved' || item.status === 'Approved') && (
                <button
                  type="button"
                  onClick={() => setKwitansiOpen(true)}
                  className="w-full py-2.5 px-4 rounded-xl border border-emerald-700 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs sm:text-sm font-medium transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Lihat &amp; Cetak Kwitansi</span>
                </button>
              )}

              {approvedWaLink && (doneStatus === 'Approved' || item.status === 'Approved') && (
                <a
                  href={approvedWaLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleWaClick}
                  className="w-full py-2.5 px-4 rounded-xl bg-green-600 hover:bg-green-700 text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {waClicked ? 'Kirim Ulang Kwitansi via WhatsApp' : 'Kirim Kwitansi via WhatsApp'}
                  </span>
                </a>
              )}

              {!doneStatus && item.status === 'Pending' && (
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={submitting !== null}
                    onClick={() => handleAction('Rejected')}
                    className="py-2.5 px-3 rounded-xl border border-rose-300 bg-white hover:bg-rose-50 text-rose-700 text-xs sm:text-sm font-medium transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  >
                    {submitting === 'Rejected' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <X className="w-4 h-4" />
                    )}
                    <span>Tolak (Reject)</span>
                  </button>
                  <button
                    type="button"
                    disabled={submitting !== null}
                    onClick={() => handleAction('Approved')}
                    className="py-2.5 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-medium transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  >
                    {submitting === 'Approved' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Check className="w-4 h-4" />
                    )}
                    <span>Setujui (Approve)</span>
                  </button>
                </div>
              )}

              {(doneStatus || item.status !== 'Pending') && (
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-2 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium cursor-pointer"
                >
                  Tutup Jendela
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {kwitansiOpen && (
        <KwitansiModal
          data={{
            nomor: item.idKonfirmasi,
            tanggal: item.verifiedAt || item.tanggalSubmit,
            namaSantri: item.namaSantri,
            halaqoh: item.halaqoh,
            namaWali: item.namaWali,
            bulanInfaq: item.bulanInfaq,
            metode: item.metodeTransfer,
            nominal: item.nominal,
            keterangan: catatanAdmin || item.catatanWali,
            status: 'LUNAS / TERVERIFIKASI',
            waLink: approvedWaLink,
            waSent: waClicked,
          }}
          onClose={() => setKwitansiOpen(false)}
          onMarkWaSent={handleWaClick}
        />
      )}
    </div>
  );
}
