import { useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { PROGRAM_TAHFIZH_OPTIONS } from '../data/quranSurah';
import type { KonfirmasiInfaq, Santri, SetoranHafalan, SyncRolesResult } from '../types/rtaj';
import { downloadCsv, formatRupiah, formatTanggalId } from '../utils/format';
import { LaporanTahfidzModal } from './LaporanTahfidzModal';
import { StatusTag } from './StatusTag';

interface AdminSantriViewProps {
  santriList: Santri[];
  konfirmasiList: KonfirmasiInfaq[];
  hafalanList: SetoranHafalan[];
  halaqohList: string[];
  onSaveSantri: (mode: 'create' | 'update', santri: Santri) => Promise<void>;
  onDeleteSantri: (idSantri: string) => Promise<void>;
  onSyncRoles: () => Promise<SyncRolesResult>;
}

const EMPTY_SANTRI: Santri = {
  idSantri: '',
  namaSantri: '',
  halaqoh: '',
  musyrif: '',
  namaWali: '',
  noWaWali: '',
  tanggalLahir: '',
  nominalInfaq: 150000,
  statusAktif: 'Aktif',
  kelas: '',
  program: 'Tahfizh Reguler',
};

export function AdminSantriView({
  santriList,
  konfirmasiList,
  hafalanList,
  halaqohList,
  onSaveSantri,
  onDeleteSantri,
  onSyncRoles,
}: AdminSantriViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterHalaqoh, setFilterHalaqoh] = useState('Semua');
  const [filterStatus, setFilterStatus] = useState<'Semua' | 'Aktif' | 'Nonaktif'>('Semua');
  const [modalMode, setModalMode] = useState<'create' | 'update' | null>(null);
  const [formData, setFormData] = useState<Santri>(EMPTY_SANTRI);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Santri | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [syncingRoles, setSyncingRoles] = useState(false);
  const [syncResult, setSyncResult] = useState<SyncRolesResult | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [detailTarget, setDetailTarget] = useState<Santri | null>(null);
  const [reportTarget, setReportTarget] = useState<{
    santri: Santri;
    items: SetoranHafalan[];
  } | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return santriList.filter((s) => {
      if (filterHalaqoh !== 'Semua' && s.halaqoh !== filterHalaqoh) return false;
      if (filterStatus !== 'Semua' && s.statusAktif.toLowerCase() !== filterStatus.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      return (
        s.namaSantri.toLowerCase().includes(q) ||
        s.namaWali.toLowerCase().includes(q) ||
        s.noWaWali.toLowerCase().includes(q) ||
        s.halaqoh.toLowerCase().includes(q) ||
        s.musyrif.toLowerCase().includes(q) ||
        s.idSantri.toLowerCase().includes(q)
      );
    });
  }, [santriList, searchQuery, filterHalaqoh, filterStatus]);

  const openCreate = () => {
    setFormData(EMPTY_SANTRI);
    setErrorMsg(null);
    setModalMode('create');
  };

  const openEdit = (santri: Santri) => {
    setFormData({ ...santri });
    setErrorMsg(null);
    setModalMode('update');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!formData.namaSantri.trim()) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await onSaveSantri(modalMode ?? 'create', formData);
      setModalMode(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan data santri.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteSantri(deleteTarget.idSantri);
      setDeleteTarget(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus data santri.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleSyncRolesClick = async () => {
    setSyncingRoles(true);
    setSyncError(null);
    setSyncResult(null);
    try {
      const result = await onSyncRoles();
      setSyncResult(result);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Gagal menyinkronkan akun role.');
    } finally {
      setSyncingRoles(false);
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      'rtaj-data-santri.csv',
      ['ID Santri', 'Nama Santri', 'Halaqoh', 'Musyrif', 'Nama Wali', 'No WA Wali', 'Tanggal Lahir', 'Infaq Bulanan', 'Status'],
      filtered.map((s) => [
        s.idSantri,
        s.namaSantri,
        s.halaqoh,
        s.musyrif,
        s.namaWali,
        s.noWaWali,
        s.tanggalLahir,
        s.nominalInfaq,
        s.statusAktif,
      ]),
    );
  };

  const detailInfaq = useMemo(() => {
    if (!detailTarget) return [];
    return konfirmasiList.filter(
      (k) =>
        k.idSantri === detailTarget.idSantri ||
        k.namaSantri.toLowerCase() === detailTarget.namaSantri.toLowerCase(),
    );
  }, [detailTarget, konfirmasiList]);

  const detailHafalan = useMemo(() => {
    if (!detailTarget) return [];
    return hafalanList.filter(
      (h) =>
        h.idSantri === detailTarget.idSantri ||
        h.namaSantri.toLowerCase() === detailTarget.namaSantri.toLowerCase(),
    );
  }, [detailTarget, hafalanList]);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-60">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari santri, wali, No. WA..."
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-700"
            />
          </div>

          <select
            aria-label="Filter Halaqoh"
            value={filterHalaqoh}
            onChange={(e) => setFilterHalaqoh(e.target.value)}
            className="px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:border-emerald-700"
          >
            <option value="Semua">Semua Halaqoh</option>
            {halaqohList.map((h) => (
              <option key={h} value={h}>
                {h}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Status"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as 'Semua' | 'Aktif' | 'Nonaktif')}
            className="px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:border-emerald-700"
          >
            <option value="Semua">Semua Status</option>
            <option value="Aktif">Aktif</option>
            <option value="Nonaktif">Nonaktif</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-xs sm:text-sm font-medium whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
            <span>Ekspor CSV</span>
          </button>

          <button
            type="button"
            disabled={syncingRoles}
            onClick={handleSyncRolesClick}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-700 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-60 text-emerald-900 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-emerald-700 ${syncingRoles ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{syncingRoles ? 'Menyinkronkan...' : 'Sinkronkan Akun Role'}</span>
          </button>

          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Tambah Santri</span>
          </button>
        </div>
      </div>

      {/* Sync Roles Summary Notification */}
      {syncResult && (
        <div
          role="status"
          className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-start justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1.5">
              <p className="text-xs sm:text-sm font-semibold text-emerald-950">
                {syncResult.message || 'Sinkronisasi akun role Pengajar & Wali Santri selesai.'}
              </p>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-emerald-900 font-mono tabular-nums">
                <span>
                  Total Pengajar: <strong>{syncResult.totalPengajar}</strong>
                </span>
                <span>
                  Total Wali: <strong>{syncResult.totalWali}</strong>
                </span>
                <span>
                  Akun Ditambahkan: <strong>{syncResult.addedCount}</strong>
                </span>
                <span>
                  Akun Diperbarui: <strong>{syncResult.updatedCount}</strong>
                </span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSyncResult(null)}
            aria-label="Tutup notifikasi sinkronisasi"
            className="p-1 rounded-lg text-emerald-800 hover:bg-emerald-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {syncError && (
        <div
          role="alert"
          className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-center justify-between gap-3 text-xs sm:text-sm text-rose-800"
        >
          <span>{syncError}</span>
          <button
            type="button"
            onClick={() => setSyncError(null)}
            aria-label="Tutup pesan error"
            className="p-1 rounded-lg text-rose-700 hover:bg-rose-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-slate-700">Data santri tidak ditemukan.</p>
            <p className="text-xs text-slate-500">
              Sesuaikan kata kunci pencarian atau tambahkan data santri baru.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500 bg-slate-50/80">
                  <th className="py-3 px-4">ID &amp; Nama Santri</th>
                  <th className="py-3 px-4">Halaqoh &amp; Musyrif</th>
                  <th className="py-3 px-4">Wali &amp; No. WA</th>
                  <th className="py-3 px-4">Tgl Lahir</th>
                  <th className="py-3 px-4 text-right">Infaq Bulanan</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((s) => (
                  <tr key={s.idSantri} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{s.namaSantri}</p>
                      <p className="text-[11px] font-mono text-slate-400">{s.idSantri}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-slate-800">{s.halaqoh}</p>
                      <p className="text-xs text-slate-500">{s.musyrif}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-slate-800">{s.namaWali}</p>
                      <p className="text-xs font-mono tabular-nums text-slate-500">{s.noWaWali}</p>
                    </td>
                    <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {s.tanggalLahir || '-'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                      {formatRupiah(s.nominalInfaq)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusTag status={s.statusAktif} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailTarget(s)}
                          aria-label={`Detail ${s.namaSantri}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-medium text-slate-700 whitespace-nowrap cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                          <span>Detail</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(s)}
                          aria-label={`Edit ${s.namaSantri}`}
                          className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(s)}
                          aria-label={`Hapus ${s.namaSantri}`}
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

      {/* Detail Santri Modal */}
      {detailTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Profil &amp; Rekam Santri · {detailTarget.namaSantri}
                </h3>
                <p className="text-xs text-slate-500">
                  {detailTarget.idSantri} · {detailTarget.halaqoh} · Musyrif {detailTarget.musyrif}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-slate-100 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Wali Santri</p>
                  <p className="font-medium text-slate-900 mt-0.5">{detailTarget.namaWali}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">No. WhatsApp</p>
                  <p className="font-mono text-slate-800 mt-0.5">{detailTarget.noWaWali || '-'}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Tanggal Lahir</p>
                  <p className="font-mono text-slate-800 mt-0.5">{detailTarget.tanggalLahir || '-'}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Infaq Bulanan</p>
                  <p className="font-mono font-semibold text-emerald-700 mt-0.5">
                    {formatRupiah(detailTarget.nominalInfaq)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <h4 className="font-display text-xs font-semibold text-slate-700">
                    Riwayat Konfirmasi Infaq ({detailInfaq.length})
                  </h4>
                  {detailInfaq.length === 0 ? (
                    <p className="text-xs text-slate-400">Belum ada riwayat konfirmasi infaq.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                      {detailInfaq.slice(0, 5).map((k) => (
                        <div key={k.idKonfirmasi} className="p-3 flex items-center justify-between gap-2 text-xs">
                          <div>
                            <p className="font-medium text-slate-900">{k.bulanInfaq}</p>
                            <p className="text-slate-500 font-mono tabular-nums">
                              {formatRupiah(k.nominal)}
                            </p>
                          </div>
                          <StatusTag status={k.status} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-display text-xs font-semibold text-slate-700">
                      Setoran Hafalan Terbaru ({detailHafalan.length})
                    </h4>
                    {detailHafalan.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setReportTarget({ santri: detailTarget, items: detailHafalan })
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Cetak Laporan</span>
                      </button>
                    )}
                  </div>
                  {detailHafalan.length === 0 ? (
                    <p className="text-xs text-slate-400">Belum ada catatan setoran hafalan.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                      {detailHafalan.slice(0, 5).map((h) => (
                        <div key={h.idSetoran} className="p-3 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 truncate">
                              {h.jenisSetoran} · QS. {h.namaSurat} ({h.ayatDari}–{h.ayatSampai})
                            </p>
                            <p className="text-slate-500 font-mono tabular-nums">
                              {formatTanggalId(h.tanggal)} · Juz {h.juz}
                            </p>
                          </div>
                          <StatusTag status={h.predikat} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  const target = detailTarget;
                  setDetailTarget(null);
                  openEdit(target);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Edit Data Santri</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {reportTarget && (
        <LaporanTahfidzModal
          subtitle={`Ananda ${reportTarget.santri.namaSantri} · ${reportTarget.santri.halaqoh}`}
          items={reportTarget.items}
          onClose={() => setReportTarget(null)}
        />
      )}

      {/* Add / Edit Modal */}
      {modalMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {modalMode === 'create' ? 'Tambah Data Santri Baru' : 'Edit Data Santri'}
              </h3>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Lengkap Santri
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.namaSantri}
                    onChange={(e) => setFormData((p) => ({ ...p, namaSantri: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-emerald-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kelas (opsional)
                  </label>
                  <input
                    type="text"
                    value={formData.kelas ?? ''}
                    onChange={(e) => setFormData((p) => ({ ...p, kelas: e.target.value }))}
                    placeholder="Contoh: Kelas 4 SD / Pra-Tahfizh"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-emerald-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Halaqoh</label>
                  <input
                    type="text"
                    required
                    value={formData.halaqoh}
                    onChange={(e) => setFormData((p) => ({ ...p, halaqoh: e.target.value }))}
                    placeholder="Contoh: Halaqoh Abu Bakar"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-emerald-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Musyrif / Pengajar
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.musyrif}
                    onChange={(e) => setFormData((p) => ({ ...p, musyrif: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-emerald-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nama Wali</label>
                  <input
                    type="text"
                    required
                    value={formData.namaWali}
                    onChange={(e) => setFormData((p) => ({ ...p, namaWali: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-emerald-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    No. WhatsApp Wali
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.noWaWali}
                    onChange={(e) => setFormData((p) => ({ ...p, noWaWali: e.target.value }))}
                    placeholder="081234567890"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl font-mono focus:outline-none focus:border-emerald-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tanggal Lahir (DDMMYYYY)
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.tanggalLahir}
                    onChange={(e) => setFormData((p) => ({ ...p, tanggalLahir: e.target.value }))}
                    placeholder="15082014"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl font-mono focus:outline-none focus:border-emerald-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nominal Infaq Bulanan (Rp)
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    step={5000}
                    value={formData.nominalInfaq}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, nominalInfaq: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl font-mono tabular-nums focus:outline-none focus:border-emerald-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Program</label>
                  <select
                    value={formData.program ?? 'Tahfizh Reguler'}
                    onChange={(e) => setFormData((p) => ({ ...p, program: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-emerald-700"
                  >
                    {PROGRAM_TAHFIZH_OPTIONS.map((prog) => (
                      <option key={prog} value={prog}>
                        {prog}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={formData.statusAktif}
                    onChange={(e) => setFormData((p) => ({ ...p, statusAktif: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-emerald-700"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Nonaktif">Nonaktif</option>
                  </select>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Simpan Data Santri</span>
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
              Hapus Data Santri?
            </h3>
            <p className="text-sm text-slate-600">
              Data santri <strong>{deleteTarget.namaSantri}</strong> akan dihapus dari daftar aktif.
              Lanjutkan?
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
                onClick={confirmDelete}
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
