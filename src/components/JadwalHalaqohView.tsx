import { useMemo, useState, type FormEvent } from 'react';
import {
  CalendarClock,
  Check,
  Copy,
  Loader2,
  MessageCircle,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { PROGRAM_TAHFIZH_OPTIONS } from '../data/quranSurah';
import type { JadwalHalaqoh, Santri, StatusJadwal } from '../types/rtaj';
import {
  buildJadwalBroadcastText,
  buildWaUrlWithMessage,
  inferProgramFromText,
  isSameProgram,
} from '../utils/format';
import { StatusTag } from './StatusTag';

interface JadwalHalaqohViewProps {
  jadwalList: JadwalHalaqoh[];
  halaqohList: string[];
  santriList?: Santri[];
  canEdit: boolean;
  activeChild?: Santri;
  onSaveJadwal: (jadwal: JadwalHalaqoh) => Promise<void>;
  onDeleteJadwal: (idJadwal: string) => Promise<void>;
  onResetDefault: () => Promise<void>;
}

const EMPTY_JADWAL: JadwalHalaqoh = {
  idJadwal: '',
  program: 'Tahfizh Reguler',
  halaqoh: 'Semua Halaqoh Reguler',
  musyrif: '',
  hari: "Senin, Rabu & Jum'at",
  jamMulai: '16:15',
  jamSelesai: 'Maghrib',
  status: 'Aktif',
  catatanPerubahan: '',
};

export function JadwalHalaqohView({
  jadwalList,
  halaqohList,
  santriList = [],
  canEdit,
  activeChild,
  onSaveJadwal,
  onDeleteJadwal,
  onResetDefault,
}: JadwalHalaqohViewProps) {
  const [filterProgram, setFilterProgram] = useState('Semua');
  const [modalOpen, setModalOpen] = useState(false);
  const [formData, setFormData] = useState<JadwalHalaqoh>(EMPTY_JADWAL);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<JadwalHalaqoh | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [broadcastTarget, setBroadcastTarget] = useState<JadwalHalaqoh | null>(null);
  const [broadcastText, setBroadcastText] = useState('');
  const [broadcastScopeAll, setBroadcastScopeAll] = useState(false);
  const [copiedBroadcast, setCopiedBroadcast] = useState(false);

  const openBroadcast = (item: JadwalHalaqoh) => {
    setBroadcastTarget(item);
    setBroadcastText(buildJadwalBroadcastText(item));
    setBroadcastScopeAll(false);
    setCopiedBroadcast(false);
  };

  const broadcastRecipients = useMemo(() => {
    if (!broadcastTarget) return [];
    const active = santriList.filter(
      (s) =>
        s.statusAktif.trim().toLowerCase() !== 'non-aktif' &&
        s.statusAktif.trim().toLowerCase() !== 'nonaktif',
    );
    if (broadcastScopeAll) return active;

    const targetHal = broadcastTarget.halaqoh.trim().toLowerCase();
    const matched = active.filter((s) => {
      const sHal = s.halaqoh.trim().toLowerCase();
      const sProg =
        s.program || inferProgramFromText(s.program, s.kelas, s.halaqoh);
      if (targetHal && !targetHal.startsWith('semua') && sHal === targetHal) {
        return true;
      }
      return isSameProgram(sProg, broadcastTarget.program);
    });
    return matched.length > 0 ? matched : active;
  }, [broadcastTarget, broadcastScopeAll, santriList]);

  const handleCopyBroadcast = async () => {
    try {
      await navigator.clipboard.writeText(broadcastText);
      setCopiedBroadcast(true);
      window.setTimeout(() => setCopiedBroadcast(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const childProgram = activeChild
    ? activeChild.program || inferProgramFromText('', activeChild.kelas, activeChild.halaqoh)
    : '';

  const filtered = useMemo(() => {
    return jadwalList.filter((j) => {
      if (filterProgram !== 'Semua' && !isSameProgram(j.program, filterProgram)) return false;
      return true;
    });
  }, [jadwalList, filterProgram]);

  const openCreate = () => {
    setFormData({ ...EMPTY_JADWAL });
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEdit = (j: JadwalHalaqoh) => {
    setFormData({ ...j });
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      await onSaveJadwal(formData);
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan jadwal.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setResetting(true);
    try {
      await onResetDefault();
    } finally {
      setResetting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteJadwal(deleteTarget.idJadwal);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <CalendarClock className="w-4 h-4 text-emerald-700" aria-hidden="true" />
          <span className="text-sm font-semibold text-slate-900">
            Jadwal KBM &amp; Halaqoh Dinamis
          </span>
          <select
            aria-label="Filter Program"
            value={filterProgram}
            onChange={(e) => setFilterProgram(e.target.value)}
            className="px-3 py-1.5 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:border-emerald-700"
          >
            <option value="Semua">Semua Program</option>
            {PROGRAM_TAHFIZH_OPTIONS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={resetting}
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
            >
              {resetting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RotateCcw className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              )}
              <span>Muat Jadwal Standar RTAJ</span>
            </button>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-medium cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Tambah / Ubah Jadwal</span>
            </button>
          </div>
        )}
      </div>

      {/* Info banner for Wali Santri showing active child's matching program */}
      {activeChild && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-xs sm:text-sm text-emerald-950">
          Jadwal utama untuk Ananda <strong>{activeChild.namaSantri}</strong> ({activeChild.halaqoh} ·{' '}
          <strong>{childProgram}</strong>) disorot pada kartu di bawah. Setiap perubahan jadwal sewaktu-waktu oleh Musyrif atau Admin langsung terlihat di halaman ini.
        </div>
      )}

      {/* Schedule Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filtered.map((item) => {
          const isChildMatch =
            Boolean(activeChild) &&
            (item.halaqoh.toLowerCase() === activeChild?.halaqoh.toLowerCase() ||
              item.program === childProgram);

          return (
            <article
              key={item.idJadwal}
              className={`bg-white rounded-2xl p-5 space-y-4 border ${
                isChildMatch ? 'border-emerald-500 ring-1 ring-emerald-500/20' : 'border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-emerald-800">{item.program}</p>
                  <h3 className="font-display text-base font-semibold text-slate-900 mt-0.5 truncate">
                    {item.halaqoh}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">Musyrif: {item.musyrif || '-'}</p>
                </div>
                <StatusTag status={item.status} />
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-[11px] text-slate-500">Hari KBM</p>
                  <p className="font-medium text-slate-900 mt-0.5">{item.hari}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Waktu</p>
                  <p className="font-mono font-medium text-slate-900 tabular-nums mt-0.5">
                    {item.jamMulai} – {item.jamSelesai}
                  </p>
                </div>
              </div>

              {item.catatanPerubahan && (
                <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200/70 rounded-xl px-3 py-2">
                  {item.catatanPerubahan}
                </p>
              )}

              {canEdit && (
                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => openBroadcast(item)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                      item.status !== 'Aktif'
                        ? 'bg-green-600 hover:bg-green-700 text-white'
                        : 'border border-green-200 bg-green-50 hover:bg-green-100 text-green-800'
                    }`}
                  >
                    <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Broadcast WA Wali</span>
                  </button>

                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                      <span>Ubah Jadwal</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-rose-50 hover:border-rose-200 text-xs font-medium text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Add / Edit Schedule Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {formData.idJadwal ? 'Perbarui Jadwal Halaqoh' : 'Tambah Jadwal Halaqoh'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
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
                  <label className="block text-xs font-medium text-slate-700 mb-1">Program</label>
                  <select
                    value={formData.program}
                    onChange={(e) => setFormData((p) => ({ ...p, program: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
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
                    value={formData.status}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, status: e.target.value as StatusJadwal }))
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Perubahan Jadwal">Perubahan Jadwal</option>
                    <option value="Libur">Libur</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Halaqoh / Kelompok
                  </label>
                  <input
                    type="text"
                    required
                    list="rtaj-halaqoh-suggestions"
                    value={formData.halaqoh}
                    onChange={(e) => setFormData((p) => ({ ...p, halaqoh: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                  />
                  <datalist id="rtaj-halaqoh-suggestions">
                    {halaqohList.map((h) => (
                      <option key={h} value={h} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Musyrif</label>
                  <input
                    type="text"
                    required
                    value={formData.musyrif}
                    onChange={(e) => setFormData((p) => ({ ...p, musyrif: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Hari KBM (bisa diubah kapan saja)
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.hari}
                    onChange={(e) => setFormData((p) => ({ ...p, hari: e.target.value }))}
                    placeholder="Contoh: Senin, Rabu & Jum'at (atau Sabtu Pengganti)"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Jam Mulai</label>
                  <input
                    type="text"
                    required
                    value={formData.jamMulai}
                    onChange={(e) => setFormData((p) => ({ ...p, jamMulai: e.target.value }))}
                    placeholder="16:00"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Jam Selesai</label>
                  <input
                    type="text"
                    required
                    value={formData.jamSelesai}
                    onChange={(e) => setFormData((p) => ({ ...p, jamSelesai: e.target.value }))}
                    placeholder="17:30 / Maghrib"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl font-mono"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Keterangan / Catatan Perubahan Jadwal
                  </label>
                  <input
                    type="text"
                    value={formData.catatanPerubahan ?? ''}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, catatanPerubahan: e.target.value }))
                    }
                    placeholder="Contoh: Hari Kamis digeser ke Sabtu pagi pukul 08:30"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Simpan Jadwal</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-xl">
            <h3 className="font-display text-base font-semibold text-slate-900">Hapus Jadwal?</h3>
            <p className="text-sm text-slate-600">
              Jadwal <strong>{deleteTarget.halaqoh}</strong> ({deleteTarget.program}) akan dihapus.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Hapus</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Broadcast Jadwal ke WA Wali Modal */}
      {broadcastTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl overflow-hidden shadow-xl flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Broadcast Perubahan Jadwal via WhatsApp
                </h3>
                <p className="text-xs text-slate-500">
                  {broadcastTarget.program} · {broadcastTarget.halaqoh} ({broadcastTarget.status})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBroadcastTarget(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-medium text-slate-700">
                    Teks Pengumuman (bisa diedit sebelum dikirim)
                  </label>
                  <button
                    type="button"
                    onClick={handleCopyBroadcast}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 cursor-pointer"
                  >
                    {copiedBroadcast ? (
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedBroadcast ? 'Tersalin!' : 'Salin untuk Grup WA'}</span>
                  </button>
                </div>
                <textarea
                  rows={6}
                  value={broadcastText}
                  onChange={(e) => setBroadcastText(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-700 leading-relaxed"
                />
              </div>

              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-800">
                    Kirim Langsung ke Wali Santri ({broadcastRecipients.length} santri)
                  </p>
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={broadcastScopeAll}
                      onChange={(e) => setBroadcastScopeAll(e.target.checked)}
                      className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
                    />
                    <span>Tampilkan semua santri aktif</span>
                  </label>
                </div>

                {broadcastRecipients.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center border border-slate-200 rounded-xl">
                    Belum ada data wali santri pada kelompok ini. Gunakan tombol &ldquo;Salin untuk Grup WA&rdquo; di atas.
                  </p>
                ) : (
                  <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-56 overflow-y-auto">
                    {broadcastRecipients.map((s) => (
                      <div
                        key={s.idSantri}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50/70"
                      >
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-medium text-slate-900 truncate">
                            {s.namaSantri}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            Wali: {s.namaWali || '-'} · {s.noWaWali || 'No WA belum diisi'}
                          </p>
                        </div>
                        <a
                          href={buildWaUrlWithMessage(s.noWaWali, broadcastText)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-xs font-medium whitespace-nowrap shrink-0"
                        >
                          <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Kirim WA</span>
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
