import { useMemo, useState, type FormEvent } from 'react';
import { Download, Eye, FileText, Loader2, MessageCircle, Pencil, Search, Trash2, X } from 'lucide-react';
import { BULAN_OPTIONS, METODE_TRANSFER_OPTIONS } from '../data/quranSurah';
import type { KonfirmasiInfaq, KonfirmasiStatus } from '../types/rtaj';
import { downloadCsv, formatRupiah, formatTanggalId } from '../utils/format';
import { KwitansiModal } from './KwitansiModal';
import { ProofPreviewModal } from './ProofPreviewModal';
import { StatusTag } from './StatusTag';

interface AdminVerifikasiViewProps {
  konfirmasiList: KonfirmasiInfaq[];
  onVerify: (
    idKonfirmasi: string,
    decision: 'Approved' | 'Rejected',
    catatanAdmin: string,
  ) => Promise<{ waLink?: string; message?: string }>;
  onUpdateKonfirmasi: (payload: {
    idKonfirmasi: string;
    bulanInfaq: string;
    metodeTransfer: string;
    nominal: number;
    status: KonfirmasiStatus;
    catatanAdmin: string;
  }) => Promise<void>;
  onDeleteKonfirmasi: (idKonfirmasi: string) => Promise<void>;
  onMarkWaSent: (idKonfirmasi: string) => Promise<void>;
}

export function AdminVerifikasiView({
  konfirmasiList,
  onVerify,
  onUpdateKonfirmasi,
  onDeleteKonfirmasi,
  onMarkWaSent,
}: AdminVerifikasiViewProps) {
  const [filterStatus, setFilterStatus] = useState<'Semua' | 'Pending' | 'Approved' | 'Rejected'>(
    'Pending',
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItem, setSelectedItem] = useState<KonfirmasiInfaq | null>(null);
  const [kwitansiItem, setKwitansiItem] = useState<KonfirmasiInfaq | null>(null);

  const [editTarget, setEditTarget] = useState<KonfirmasiInfaq | null>(null);
  const [editBulan, setEditBulan] = useState('');
  const [editMetode, setEditMetode] = useState('');
  const [editNominal, setEditNominal] = useState('');
  const [editStatus, setEditStatus] = useState<KonfirmasiStatus>('Pending');
  const [editCatatan, setEditCatatan] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<KonfirmasiInfaq | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const counts = useMemo(() => {
    return {
      Semua: konfirmasiList.length,
      Pending: konfirmasiList.filter((k) => k.status === 'Pending').length,
      Approved: konfirmasiList.filter((k) => k.status === 'Approved').length,
      Rejected: konfirmasiList.filter((k) => k.status === 'Rejected').length,
    };
  }, [konfirmasiList]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return konfirmasiList.filter((item) => {
      if (filterStatus !== 'Semua' && item.status !== filterStatus) return false;
      if (!q) return true;
      return (
        item.namaSantri.toLowerCase().includes(q) ||
        item.namaWali.toLowerCase().includes(q) ||
        item.bulanInfaq.toLowerCase().includes(q) ||
        item.idKonfirmasi.toLowerCase().includes(q)
      );
    });
  }, [konfirmasiList, filterStatus, searchQuery]);

  const openEdit = (item: KonfirmasiInfaq) => {
    setEditTarget(item);
    setEditBulan(item.bulanInfaq);
    setEditMetode(item.metodeTransfer);
    setEditNominal(String(item.nominal));
    setEditStatus(item.status);
    setEditCatatan(item.catatanAdmin || '');
    setEditError(null);
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    const nominalNum = Number(editNominal);
    if (!Number.isFinite(nominalNum) || nominalNum <= 0) {
      setEditError('Nominal harus lebih dari 0.');
      return;
    }
    setEditSaving(true);
    setEditError(null);
    try {
      await onUpdateKonfirmasi({
        idKonfirmasi: editTarget.idKonfirmasi,
        bulanInfaq: editBulan,
        metodeTransfer: editMetode,
        nominal: nominalNum,
        status: editStatus,
        catatanAdmin: editCatatan.trim(),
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
    setActionError(null);
    try {
      await onDeleteKonfirmasi(deleteTarget.idKonfirmasi);
      setDeleteTarget(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal menghapus konfirmasi.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      `rtaj-verifikasi-infaq-${filterStatus.toLowerCase()}.csv`,
      ['ID', 'Tanggal', 'Santri', 'Halaqoh', 'Wali', 'No WA', 'Bulan', 'Metode', 'Nominal', 'Status', 'Catatan Admin'],
      filtered.map((k) => [
        k.idKonfirmasi,
        k.tanggalSubmit,
        k.namaSantri,
        k.halaqoh,
        k.namaWali,
        k.noWa,
        k.bulanInfaq,
        k.metodeTransfer,
        k.nominal,
        k.status,
        k.catatanAdmin,
      ]),
    );
  };

  return (
    <div className="space-y-5">
      {actionError && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between gap-2">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-rose-700 hover:text-rose-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter & Search Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto">
          {(['Pending', 'Approved', 'Rejected', 'Semua'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setFilterStatus(status)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filterStatus === status
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {status}{' '}
              <span className="ml-1 font-mono tabular-nums text-slate-400">
                ({counts[status]})
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-64">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari santri, wali, bulan..."
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-emerald-700"
            />
          </div>

          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
            <span>Ekspor CSV</span>
          </button>
        </div>
      </div>

      {/* Confirmations Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-1.5">
            <p className="text-sm font-medium text-slate-700">
              Tidak ada konfirmasi pembayaran pada filter &ldquo;{filterStatus}&rdquo;.
            </p>
            <p className="text-xs text-slate-500">
              Konfirmasi transfer baru dari Wali Santri akan muncul otomatis di sini.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500 bg-slate-50/80">
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Santri &amp; Wali</th>
                  <th className="py-3 px-4">Bulan Infaq</th>
                  <th className="py-3 px-4">Metode</th>
                  <th className="py-3 px-4 text-right">Nominal</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((item) => (
                  <tr key={item.idKonfirmasi} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {formatTanggalId(item.tanggalSubmit)}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{item.namaSantri}</p>
                      <p className="text-xs text-slate-500">
                        {item.namaWali}
                        {item.halaqoh && item.halaqoh !== '-' ? ` · ${item.halaqoh}` : ''}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs sm:text-sm text-slate-700 whitespace-nowrap">
                      {item.bulanInfaq}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {item.metodeTransfer}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                      {formatRupiah(item.nominal)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusTag status={item.status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {item.status === 'Approved' && (
                          <button
                            type="button"
                            onClick={() => setKwitansiItem(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-medium whitespace-nowrap cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Kwitansi</span>
                          </button>
                        )}

                        {item.status === 'Approved' && item.waLink && (
                          <a
                            href={item.waLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => onMarkWaSent(item.idKonfirmasi)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-xs font-medium whitespace-nowrap transition-colors"
                          >
                            <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{item.waSent ? 'WA Terkirim' : 'Kirim WA'}</span>
                          </a>
                        )}

                        <button
                          type="button"
                          onClick={() => setSelectedItem(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700 whitespace-nowrap transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                          <span>Periksa Bukti</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          aria-label={`Edit konfirmasi ${item.namaSantri}`}
                          className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          aria-label={`Hapus konfirmasi ${item.namaSantri}`}
                          className="p-1.5 rounded-lg border border-slate-200 hover:bg-rose-50 hover:border-rose-200 text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedItem && (
        <ProofPreviewModal
          item={selectedItem}
          onClose={() => setSelectedItem(null)}
          onVerify={onVerify}
          onMarkWaSent={onMarkWaSent}
        />
      )}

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
            waLink: kwitansiItem.waLink,
            waSent: kwitansiItem.waSent,
          }}
          onClose={() => setKwitansiItem(null)}
          onMarkWaSent={() => onMarkWaSent(kwitansiItem.idKonfirmasi)}
        />
      )}

      {/* Edit Konfirmasi Modal */}
      {editTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Edit Konfirmasi Infaq
                </h3>
                <p className="text-xs text-slate-500">
                  {editTarget.namaSantri} · {editTarget.idKonfirmasi}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-6 space-y-4">
              {editError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  {editError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Bulan Infaq
                  </label>
                  <select
                    value={editBulan}
                    onChange={(e) => setEditBulan(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-emerald-700"
                  >
                    {!BULAN_OPTIONS.includes(editBulan) && editBulan && (
                      <option value={editBulan}>{editBulan}</option>
                    )}
                    {BULAN_OPTIONS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Metode Transfer
                  </label>
                  <select
                    value={editMetode}
                    onChange={(e) => setEditMetode(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-emerald-700"
                  >
                    {!METODE_TRANSFER_OPTIONS.includes(editMetode) && editMetode && (
                      <option value={editMetode}>{editMetode}</option>
                    )}
                    {METODE_TRANSFER_OPTIONS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as KonfirmasiStatus)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-emerald-700"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Approved">Approved</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan Admin
                </label>
                <textarea
                  rows={2}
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

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-xl">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Hapus Konfirmasi Infaq?
            </h3>
            <p className="text-sm text-slate-600">
              Data konfirmasi <strong>{deleteTarget.namaSantri}</strong> ({deleteTarget.bulanInfaq} ·{' '}
              {formatRupiah(deleteTarget.nominal)}) akan dihapus permanen.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Hapus</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
