import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ExternalLink,
  FileText,
  Loader2,
  Pencil,
  RotateCcw,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { METODE_TRANSFER_OPTIONS } from '../data/quranSurah';
import type { KonfirmasiInfaq, Santri, UserSession } from '../types/rtaj';
import { fileToCompressedBase64, formatRupiah, formatTanggalId } from '../utils/format';
import { KwitansiModal } from './KwitansiModal';
import {
  getDefaultBulanInfaq,
  MultiBulanSelector,
  parseBulanInfaqList,
} from './MultiBulanSelector';
import { StatusTag } from './StatusTag';

interface WaliInfaqViewProps {
  user: UserSession;
  activeChild: Santri | undefined;
  konfirmasiList: KonfirmasiInfaq[];
  onSubmitKonfirmasi: (payload: {
    idSantri: string;
    namaSantri: string;
    noWa: string;
    bulanInfaq: string;
    metodeTransfer: string;
    nominal: number;
    catatanWali: string;
    imageBase64: string;
    mimeType: string;
    fileName: string;
  }) => Promise<{ message?: string }>;
  onUpdatePendingKonfirmasi: (payload: {
    idKonfirmasi: string;
    idSantri: string;
    namaSantri: string;
    bulanInfaq: string;
    metodeTransfer: string;
    nominal: number;
    catatanWali: string;
    imageBase64?: string;
    mimeType?: string;
    fileName?: string;
  }) => Promise<void>;
  onDeletePendingKonfirmasi: (idKonfirmasi: string) => Promise<void>;
}

export function WaliInfaqView({
  user,
  activeChild,
  konfirmasiList,
  onSubmitKonfirmasi,
  onUpdatePendingKonfirmasi,
  onDeletePendingKonfirmasi,
}: WaliInfaqViewProps) {
  const defaultBulan = getDefaultBulanInfaq();
  const [bulanInfaq, setBulanInfaq] = useState(defaultBulan);
  const [metodeTransfer, setMetodeTransfer] = useState(METODE_TRANSFER_OPTIONS[0]);
  const [nominal, setNominal] = useState(
    activeChild?.nominalInfaq ? String(activeChild.nominalInfaq) : '',
  );
  const [catatanWali, setCatatanWali] = useState('');

  const [imagePreview, setImagePreview] = useState<string>('');
  const [imageBase64, setImageBase64] = useState<string>('');
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [fileName, setFileName] = useState<string>('');

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [kwitansiItem, setKwitansiItem] = useState<KonfirmasiInfaq | null>(null);

  // Edit / Cancel Pending Modal
  const [editTarget, setEditTarget] = useState<KonfirmasiInfaq | null>(null);
  const [editBulan, setEditBulan] = useState('');
  const [editMetode, setEditMetode] = useState('');
  const [editNominal, setEditNominal] = useState('');
  const [editCatatan, setEditCatatan] = useState('');
  const [editBase64, setEditBase64] = useState('');
  const [editMime, setEditMime] = useState('');
  const [editFileName, setEditFileName] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<KonfirmasiInfaq | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  // Strictly scope history to activeChild
  const filteredKonfirmasi = useMemo(() => {
    if (!activeChild) return [];
    return konfirmasiList.filter((item) =>
      item.idSantri
        ? item.idSantri === activeChild.idSantri
        : item.namaSantri.trim().toLowerCase() === activeChild.namaSantri.trim().toLowerCase(),
    );
  }, [konfirmasiList, activeChild]);

  // Immediately sync form defaults whenever activeChild changes
  useEffect(() => {
    if (!activeChild) {
      setNominal('');
      return;
    }
    const count = Math.max(1, parseBulanInfaqList(bulanInfaq).length);
    setNominal(activeChild.nominalInfaq > 0 ? String(activeChild.nominalInfaq * count) : '');
    setCatatanWali('');
    setFeedback(null);
    setEditTarget(null);
    setDeleteTarget(null);
    setKwitansiItem(null);
  }, [activeChild?.idSantri, activeChild?.nominalInfaq]);

  const handleBulanChange = (formatted: string, months: string[]) => {
    setBulanInfaq(formatted);
    if (activeChild && activeChild.nominalInfaq > 0 && months.length > 0) {
      setNominal(String(activeChild.nominalInfaq * months.length));
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback(null);
    try {
      const compressed = await fileToCompressedBase64(file);
      setImagePreview(compressed.dataUrl);
      setImageBase64(compressed.base64);
      setMimeType(compressed.mimeType);
      setFileName(compressed.fileName);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal memproses file bukti transfer.',
      });
    }
  };

  const handleEditFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setEditError(null);
    try {
      const compressed = await fileToCompressedBase64(file);
      setEditBase64(compressed.base64);
      setEditMime(compressed.mimeType);
      setEditFileName(compressed.fileName);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Gagal memproses gambar.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!activeChild) {
      setFeedback({ type: 'error', text: 'Data anak tidak ditemukan.' });
      return;
    }
    if (parseBulanInfaqList(bulanInfaq).length === 0) {
      setFeedback({ type: 'error', text: 'Pilih minimal 1 bulan infaq terlebih dahulu.' });
      return;
    }
    const nominalNum = Number(nominal);
    if (!Number.isFinite(nominalNum) || nominalNum <= 0) {
      setFeedback({ type: 'error', text: 'Nominal transfer harus lebih dari 0.' });
      return;
    }
    if (!imageBase64) {
      setFeedback({ type: 'error', text: 'Silakan unggah foto bukti transfer terlebih dahulu.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await onSubmitKonfirmasi({
        idSantri: activeChild.idSantri,
        namaSantri: activeChild.namaSantri,
        noWa: activeChild.noWaWali || user.noWa || user.username,
        bulanInfaq,
        metodeTransfer,
        nominal: nominalNum,
        catatanWali: catatanWali.trim(),
        imageBase64,
        mimeType,
        fileName,
      });

      setFeedback({
        type: 'success',
        text:
          res.message ||
          'Konfirmasi pembayaran berhasil dikirim. Menunggu verifikasi Admin.',
      });
      setCatatanWali('');
      setImagePreview('');
      setImageBase64('');
      setFileName('');
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mengirim konfirmasi pembayaran.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openEditPending = (item: KonfirmasiInfaq) => {
    setEditTarget(item);
    setEditBulan(item.bulanInfaq);
    setEditMetode(item.metodeTransfer);
    setEditNominal(String(item.nominal));
    setEditCatatan(item.catatanWali || '');
    setEditBase64('');
    setEditMime('');
    setEditFileName('');
    setEditError(null);
  };

  const handleSaveEditPending = async (e: FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    if (parseBulanInfaqList(editBulan).length === 0) {
      setEditError('Pilih minimal 1 bulan infaq.');
      return;
    }
    const nominalNum = Number(editNominal);
    if (!Number.isFinite(nominalNum) || nominalNum <= 0) {
      setEditError('Nominal harus lebih dari 0.');
      return;
    }
    setEditSaving(true);
    setEditError(null);
    try {
      await onUpdatePendingKonfirmasi({
        idKonfirmasi: editTarget.idKonfirmasi,
        idSantri: editTarget.idSantri,
        namaSantri: editTarget.namaSantri,
        bulanInfaq: editBulan,
        metodeTransfer: editMetode,
        nominal: nominalNum,
        catatanWali: editCatatan.trim(),
        imageBase64: editBase64 || undefined,
        mimeType: editMime || undefined,
        fileName: editFileName || undefined,
      });
      setEditTarget(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Gagal memperbarui konfirmasi.');
    } finally {
      setEditSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setHistoryError(null);
    try {
      await onDeletePendingKonfirmasi(deleteTarget.idKonfirmasi);
      setDeleteTarget(null);
    } catch (err) {
      setHistoryError(err instanceof Error ? err.message : 'Gagal membatalkan konfirmasi.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleResendRejected = (item: KonfirmasiInfaq) => {
    if (item.bulanInfaq) setBulanInfaq(item.bulanInfaq);
    if (item.metodeTransfer) setMetodeTransfer(item.metodeTransfer);
    setNominal(String(item.nominal));
    setCatatanWali('Kirim ulang bukti transfer');
    setFeedback({
      type: 'success',
      text: `Form telah diisi ulang untuk ${item.namaSantri} (${item.bulanInfaq}). Silakan unggah foto bukti baru lalu kirim.`,
    });
  };

  const kelasLabel = activeChild?.kelas || activeChild?.halaqoh || '-';
  const selectedMonthCount = parseBulanInfaqList(bulanInfaq).length;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Left: Konfirmasi Infaq Form */}
      <section className="xl:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 h-fit">
        <h2 className="font-display text-base font-semibold text-slate-900">
          Kirim Bukti Transfer Infaq
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Dapat memilih lebih dari 1 bulan sekaligus untuk pembayaran rapel. Nominal menyesuaikan otomatis.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div>
                <span className="block text-[11px] text-slate-500">Nama Santri</span>
                <span className="font-semibold text-slate-900">
                  {activeChild?.namaSantri ?? '-'}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500">ID Santri</span>
                <span className="font-mono font-medium text-slate-800">
                  {activeChild?.idSantri ?? '-'}
                </span>
              </div>
            </div>
            <div className="text-xs pt-1 border-t border-emerald-200/70">
              <span className="text-[11px] text-slate-500">Kelas / Halaqoh: </span>
              <span className="font-medium text-emerald-900">
                {kelasLabel}
                {activeChild?.kelas && activeChild?.halaqoh && activeChild.kelas !== activeChild.halaqoh
                  ? ` · ${activeChild.halaqoh}`
                  : ''}
              </span>
            </div>
          </div>

          <MultiBulanSelector
            id="wali-bulan"
            value={bulanInfaq}
            onChange={handleBulanChange}
            helperText={
              activeChild && activeChild.nominalInfaq > 0 && selectedMonthCount > 0
                ? `${selectedMonthCount} bln × ${formatRupiah(activeChild.nominalInfaq)} = ${formatRupiah(activeChild.nominalInfaq * selectedMonthCount)}`
                : undefined
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="wali-metode" className="block text-xs font-medium text-slate-700 mb-1.5">
                Metode Transfer
              </label>
              <select
                id="wali-metode"
                value={metodeTransfer}
                onChange={(e) => setMetodeTransfer(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:border-emerald-700"
              >
                {METODE_TRANSFER_OPTIONS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="wali-nominal" className="block text-xs font-medium text-slate-700 mb-1.5">
                Nominal Transfer (Rp)
              </label>
              <input
                id="wali-nominal"
                type="number"
                min={1000}
                step={500}
                required
                value={nominal}
                onChange={(e) => setNominal(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl font-mono tabular-nums text-slate-900 focus:outline-none focus:border-emerald-700"
              />
            </div>
          </div>

          <div>
            <label htmlFor="wali-bukti-file" className="block text-xs font-medium text-slate-700 mb-1.5">
              Foto Bukti Transfer
            </label>
            <label
              htmlFor="wali-bukti-file"
              className="flex flex-col items-center justify-center gap-2 p-4 border border-dashed border-slate-300 rounded-xl bg-slate-50 hover:bg-slate-100/70 transition-colors cursor-pointer"
            >
              <input
                id="wali-bukti-file"
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="sr-only"
              />
              {imagePreview ? (
                <div className="w-full space-y-2 text-center">
                  <img
                    src={imagePreview}
                    alt="Pratinjau bukti transfer"
                    className="max-h-44 mx-auto rounded-lg border border-slate-200 object-contain"
                  />
                  <p className="text-xs text-emerald-700 font-medium truncate">
                    {fileName} · Klik untuk ganti foto
                  </p>
                </div>
              ) : (
                <>
                  <Upload className="w-5 h-5 text-emerald-700" aria-hidden="true" />
                  <span className="text-xs font-medium text-slate-700">
                    Pilih atau unggah foto struk / mutasi
                  </span>
                  <span className="text-[11px] text-slate-500">Format JPG / PNG</span>
                </>
              )}
            </label>
          </div>

          <div>
            <label htmlFor="wali-catatan" className="block text-xs font-medium text-slate-700 mb-1.5">
              Catatan Tambahan (opsional)
            </label>
            <input
              id="wali-catatan"
              type="text"
              value={catatanWali}
              onChange={(e) => setCatatanWali(e.target.value)}
              placeholder="Contoh: Transfer a.n. Ahmad Fauzan"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-700"
            />
          </div>

          {feedback && (
            <div
              className={`p-3.5 rounded-xl border text-xs ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !activeChild}
            className="w-full py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{submitting ? 'Mengirim Bukti...' : 'Kirim Konfirmasi Pembayaran'}</span>
          </button>
        </form>
      </section>

      {/* Right: Payment History */}
      <section className="xl:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden h-fit">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Riwayat Konfirmasi · {activeChild?.namaSantri ?? 'Ananda'}
          </h3>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {filteredKonfirmasi.length} data
          </span>
        </div>

        {historyError && (
          <div className="m-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
            {historyError}
          </div>
        )}

        {filteredKonfirmasi.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Belum ada riwayat konfirmasi pembayaran infaq untuk {activeChild?.namaSantri ?? 'ananda'}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500 bg-slate-50/80">
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Ananda &amp; Bulan</th>
                  <th className="py-3 px-4 text-right">Nominal</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Catatan Admin</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredKonfirmasi.map((item) => (
                  <tr key={item.idKonfirmasi} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {formatTanggalId(item.tanggalSubmit)}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{item.namaSantri}</p>
                      <p className="text-xs text-slate-500">
                        {item.bulanInfaq} · {item.metodeTransfer}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                      {formatRupiah(item.nominal)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusTag status={item.status} />
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-[160px]">
                      {item.catatanAdmin || '-'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {item.status === 'Approved' && (
                          <button
                            type="button"
                            onClick={() => setKwitansiItem(item)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs font-medium text-emerald-800 whitespace-nowrap cursor-pointer"
                          >
                            <FileText className="w-3 h-3" aria-hidden="true" />
                            <span>Kwitansi</span>
                          </button>
                        )}
                        {item.status === 'Rejected' && (
                          <button
                            type="button"
                            onClick={() => handleResendRejected(item)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-xs font-medium text-amber-800 whitespace-nowrap cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" aria-hidden="true" />
                            <span>Kirim Ulang</span>
                          </button>
                        )}
                        {item.status === 'Pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditPending(item)}
                              aria-label="Edit konfirmasi pending"
                              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(item)}
                              aria-label="Batalkan konfirmasi pending"
                              className="p-1.5 rounded-lg border border-slate-200 hover:bg-rose-50 hover:border-rose-200 text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </>
                        )}
                        {(item.buktiUrl || item.previewImageUrl) && (
                          <a
                            href={item.buktiUrl || item.previewImageUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap"
                          >
                            <span>Bukti</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {kwitansiItem && (
        <KwitansiModal
          data={{
            nomor: kwitansiItem.idKonfirmasi,
            tanggal: kwitansiItem.verifiedAt || kwitansiItem.tanggalSubmit,
            namaSantri: kwitansiItem.namaSantri,
            halaqoh: kwitansiItem.halaqoh,
            namaWali: kwitansiItem.namaWali,
            bulanInfaq: kwitansiItem.bulanInfaq,
            metode: kwitansiItem.metodeTransfer,
            nominal: kwitansiItem.nominal,
            keterangan: kwitansiItem.catatanAdmin || kwitansiItem.catatanWali,
            status: 'LUNAS / TERVERIFIKASI',
          }}
          onClose={() => setKwitansiItem(null)}
        />
      )}

      {/* Edit Pending Modal */}
      {editTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Ubah Konfirmasi Pending
              </h3>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEditPending} className="p-6 space-y-4">
              {editError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  {editError}
                </div>
              )}

              <MultiBulanSelector
                value={editBulan}
                onChange={(formatted, months) => {
                  setEditBulan(formatted);
                  if (activeChild && activeChild.nominalInfaq > 0 && months.length > 0) {
                    setEditNominal(String(activeChild.nominalInfaq * months.length));
                  }
                }}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Metode Transfer
                  </label>
                  <select
                    value={editMetode}
                    onChange={(e) => setEditMetode(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-emerald-700"
                  >
                    {METODE_TRANSFER_OPTIONS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nominal (Rp)
                  </label>
                  <input
                    type="number"
                    min={1000}
                    step={500}
                    required
                    value={editNominal}
                    onChange={(e) => setEditNominal(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl font-mono tabular-nums focus:outline-none focus:border-emerald-700"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Ganti Foto Bukti (opsional)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleEditFileChange}
                  className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-emerald-50 file:text-emerald-800 hover:file:bg-emerald-100"
                />
                {editFileName && (
                  <p className="text-[11px] text-emerald-700 mt-1">Dipilih: {editFileName}</p>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan Wali
                </label>
                <input
                  type="text"
                  value={editCatatan}
                  onChange={(e) => setEditCatatan(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-emerald-700"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={editSaving}
                  className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {editSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Simpan Perubahan</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Pending Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-xl">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Batalkan Konfirmasi Infaq?
            </h3>
            <p className="text-sm text-slate-600">
              Konfirmasi pending untuk <strong>{deleteTarget.namaSantri}</strong> (
              {deleteTarget.bulanInfaq}) akan dibatalkan dan dihapus.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Batalkan</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
