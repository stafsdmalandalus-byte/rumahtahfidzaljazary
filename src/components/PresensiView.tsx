import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckSquare,
  Download,
  Loader2,
  Pencil,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { PROGRAM_TAHFIZH_OPTIONS } from '../data/quranSurah';
import type { PresensiSantri, Santri, StatusPresensi, UserSession } from '../types/rtaj';
import { downloadCsv, formatTanggalId, inferProgramFromText, isSameProgram } from '../utils/format';
import { StatusTag } from './StatusTag';

interface PresensiViewProps {
  user: UserSession;
  santriList: Santri[];
  presensiList: PresensiSantri[];
  halaqohList: string[];
  allowInput: boolean;
  onSubmitBatch: (records: Array<Omit<PresensiSantri, 'idPresensi'>>) => Promise<void>;
  onUpdatePresensi: (record: PresensiSantri) => Promise<void>;
  onDeletePresensi: (idPresensi: string) => Promise<void>;
}

const STATUS_OPTIONS: StatusPresensi[] = ['Hadir', 'Sakit', 'Izin', 'Alpa'];

interface DraftRow {
  status: StatusPresensi;
  jpl: number;
  catatan: string;
}

export function PresensiView({
  user,
  santriList,
  presensiList,
  halaqohList,
  allowInput,
  onSubmitBatch,
  onUpdatePresensi,
  onDeletePresensi,
}: PresensiViewProps) {
  const [activeTab, setActiveTab] = useState<'input' | 'rekap'>(allowInput ? 'input' : 'rekap');
  const [tanggal, setTanggal] = useState(() => new Date().toISOString().slice(0, 10));
  const [defaultJpl, setDefaultJpl] = useState(1);
  const [filterHalaqoh, setFilterHalaqoh] = useState(() =>
    user.role === 'Pengajar' &&
    user.halaqoh &&
    user.halaqoh !== '-' &&
    !user.halaqoh.includes(',') &&
    halaqohList.includes(user.halaqoh)
      ? user.halaqoh
      : 'Semua',
  );
  const [filterProgram, setFilterProgram] = useState('Semua');
  const [searchQuery, setSearchQuery] = useState('');

  const [draftMap, setDraftMap] = useState<Record<string, DraftRow>>({});
  const [savingBatch, setSavingBatch] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Edit / Delete Modal
  const [editTarget, setEditTarget] = useState<PresensiSantri | null>(null);
  const [editStatus, setEditStatus] = useState<StatusPresensi>('Hadir');
  const [editJpl, setEditJpl] = useState(1);
  const [editCatatan, setEditCatatan] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PresensiSantri | null>(null);
  const [deleting, setDeleting] = useState(false);

  const activeSantri = useMemo(() => {
    return santriList.filter((s) => {
      if (s.statusAktif.toLowerCase() === 'nonaktif') return false;
      if (filterHalaqoh !== 'Semua' && s.halaqoh !== filterHalaqoh) return false;
      const prog = s.program || inferProgramFromText('', s.kelas, s.halaqoh);
      if (filterProgram !== 'Semua' && !isSameProgram(prog, filterProgram)) return false;
      return true;
    });
  }, [santriList, filterHalaqoh, filterProgram]);

  useEffect(() => {
    setDraftMap((prev) => {
      const next: Record<string, DraftRow> = {};
      activeSantri.forEach((s) => {
        const existingToday = presensiList.find(
          (p) => p.tanggal.slice(0, 10) === tanggal && p.idSantri === s.idSantri,
        );
        next[s.idSantri] = prev[s.idSantri] ?? {
          status: existingToday?.status ?? 'Hadir',
          jpl: existingToday?.jpl ?? defaultJpl,
          catatan: existingToday?.catatan ?? '',
        };
      });
      return next;
    });
  }, [activeSantri, tanggal, defaultJpl, presensiList]);

  const setAllStatus = (status: StatusPresensi) => {
    setDraftMap((prev) => {
      const next: Record<string, DraftRow> = {};
      activeSantri.forEach((s) => {
        next[s.idSantri] = {
          status,
          jpl: prev[s.idSantri]?.jpl ?? defaultJpl,
          catatan: prev[s.idSantri]?.catatan ?? '',
        };
      });
      return next;
    });
  };

  const handleSubmitBatch = async (e: FormEvent) => {
    e.preventDefault();
    if (activeSantri.length === 0) return;
    setSavingBatch(true);
    setFeedback(null);
    try {
      const records: Array<Omit<PresensiSantri, 'idPresensi'>> = activeSantri.map((s) => {
        const draft = draftMap[s.idSantri] ?? { status: 'Hadir', jpl: defaultJpl, catatan: '' };
        return {
          tanggal,
          idSantri: s.idSantri,
          namaSantri: s.namaSantri,
          halaqoh: s.halaqoh,
          program: s.program || inferProgramFromText('', s.kelas, s.halaqoh),
          musyrif: s.musyrif || user.nama,
          status: draft.status,
          jpl: draft.jpl || defaultJpl,
          catatan: draft.catatan.trim(),
        };
      });
      await onSubmitBatch(records);
      setFeedback({
        type: 'success',
        text: `Presensi ${records.length} santri untuk tanggal ${formatTanggalId(tanggal)} berhasil disimpan.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyimpan presensi.',
      });
    } finally {
      setSavingBatch(false);
    }
  };

  const rekapPerSantri = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeSantri
      .filter((s) => !q || s.namaSantri.toLowerCase().includes(q) || s.halaqoh.toLowerCase().includes(q))
      .map((s) => {
        const rows = presensiList.filter((p) =>
          p.idSantri
            ? p.idSantri === s.idSantri
            : p.namaSantri.toLowerCase() === s.namaSantri.toLowerCase(),
        );
        const hadir = rows.filter((r) => r.status === 'Hadir').length;
        const sakitJpl = rows.filter((r) => r.status === 'Sakit').reduce((a, b) => a + (b.jpl || 1), 0);
        const izinJpl = rows.filter((r) => r.status === 'Izin').reduce((a, b) => a + (b.jpl || 1), 0);
        const alpaJpl = rows.filter((r) => r.status === 'Alpa').reduce((a, b) => a + (b.jpl || 1), 0);
        const totalSesi = rows.length;
        const pct = totalSesi > 0 ? Math.round((hadir / totalSesi) * 100) : 0;
        return { santri: s, hadir, sakitJpl, izinJpl, alpaJpl, totalSesi, pct };
      });
  }, [activeSantri, presensiList, searchQuery]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return presensiList.filter((p) => {
      if (filterHalaqoh !== 'Semua' && p.halaqoh !== filterHalaqoh) return false;
      if (filterProgram !== 'Semua' && (p.program || 'Tahfizh Reguler') !== filterProgram) return false;
      if (!q) return true;
      return (
        p.namaSantri.toLowerCase().includes(q) ||
        p.halaqoh.toLowerCase().includes(q) ||
        (p.catatan ?? '').toLowerCase().includes(q)
      );
    });
  }, [presensiList, filterHalaqoh, filterProgram, searchQuery]);

  const handleExportCsv = () => {
    downloadCsv(
      'rtaj-rekap-presensi.csv',
      ['ID Santri', 'Nama Santri', 'Halaqoh', 'Hadir (Sesi)', 'Sakit (JPL)', 'Izin (JPL)', 'Alpa (JPL)', 'Kehadiran %'],
      rekapPerSantri.map((r) => [
        r.santri.idSantri,
        r.santri.namaSantri,
        r.santri.halaqoh,
        r.hadir,
        r.sakitJpl,
        r.izinJpl,
        r.alpaJpl,
        `${r.pct}%`,
      ]),
    );
  };

  const openEdit = (item: PresensiSantri) => {
    setEditTarget(item);
    setEditStatus(item.status);
    setEditJpl(item.jpl || 1);
    setEditCatatan(item.catatan || '');
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setEditSaving(true);
    try {
      await onUpdatePresensi({
        ...editTarget,
        status: editStatus,
        jpl: editJpl,
        catatan: editCatatan.trim(),
      });
      setEditTarget(null);
    } finally {
      setEditSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeletePresensi(deleteTarget.idPresensi);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {allowInput && (
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setActiveTab('input')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'input'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Input Presensi Harian
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('rekap')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'rekap'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Rekap &amp; Riwayat ({presensiList.length})
              </button>
            </div>
          )}

          {user.role === 'Admin' && (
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
          )}

          <select
            aria-label="Filter Program"
            value={filterProgram}
            onChange={(e) => setFilterProgram(e.target.value)}
            className="px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:border-emerald-700"
          >
            <option value="Semua">Semua Program</option>
            {PROGRAM_TAHFIZH_OPTIONS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-52">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama santri..."
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-700"
            />
          </div>

          <button
            type="button"
            disabled={rekapPerSantri.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
            <span>Ekspor Rekap</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-2xl border text-xs sm:text-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* TAB 1: INPUT PRESENSI HARIAN */}
      {activeTab === 'input' && allowInput && (
        <form
          onSubmit={handleSubmitBatch}
          className="bg-white border border-slate-200 rounded-2xl overflow-hidden"
        >
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label htmlFor="presensi-tanggal" className="block text-[11px] font-medium text-slate-500">
                  Tanggal Pertemuan
                </label>
                <input
                  id="presensi-tanggal"
                  type="date"
                  required
                  value={tanggal}
                  onChange={(e) => setTanggal(e.target.value)}
                  className="mt-0.5 px-3 py-1.5 text-xs sm:text-sm border border-slate-300 rounded-xl font-mono focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div>
                <label htmlFor="presensi-jpl" className="block text-[11px] font-medium text-slate-500">
                  Bobot Jam Pelajaran (JPL)
                </label>
                <input
                  id="presensi-jpl"
                  type="number"
                  min={1}
                  max={6}
                  value={defaultJpl}
                  onChange={(e) => setDefaultJpl(Number(e.target.value) || 1)}
                  className="mt-0.5 w-24 px-3 py-1.5 text-xs sm:text-sm border border-slate-300 rounded-xl font-mono tabular-nums focus:outline-none focus:border-emerald-700"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setAllStatus('Hadir')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 cursor-pointer"
              >
                <CheckSquare className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                <span>Tandai Semua Hadir</span>
              </button>

              <button
                type="submit"
                disabled={savingBatch || activeSantri.length === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs sm:text-sm font-medium cursor-pointer"
              >
                {savingBatch ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="w-4 h-4" aria-hidden="true" />
                )}
                <span>Simpan Presensi ({activeSantri.length} Santri)</span>
              </button>
            </div>
          </div>

          {activeSantri.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Tidak ada santri aktif pada filter halaqoh/program ini.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500 bg-slate-50/80">
                    <th className="py-3 px-4">Santri &amp; Program</th>
                    <th className="py-3 px-4">Kehadiran</th>
                    <th className="py-3 px-4 w-24">JPL</th>
                    <th className="py-3 px-4">Catatan Musyrif</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {activeSantri.map((s) => {
                    const draft = draftMap[s.idSantri] ?? {
                      status: 'Hadir' as StatusPresensi,
                      jpl: defaultJpl,
                      catatan: '',
                    };
                    return (
                      <tr key={s.idSantri} className="hover:bg-slate-50/60">
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900">{s.namaSantri}</p>
                          <p className="text-xs text-slate-500">
                            {s.halaqoh} · {s.program || inferProgramFromText('', s.kelas, s.halaqoh)}
                          </p>
                        </td>
                        <td className="py-3 px-4">
                          <div className="inline-flex flex-wrap gap-1 p-1 bg-slate-100 rounded-xl">
                            {STATUS_OPTIONS.map((st) => {
                              const active = draft.status === st;
                              const activeTone =
                                st === 'Hadir'
                                  ? 'bg-emerald-700 text-white'
                                  : st === 'Alpa'
                                    ? 'bg-rose-600 text-white'
                                    : 'bg-amber-500 text-white';
                              return (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() =>
                                    setDraftMap((prev) => ({
                                      ...prev,
                                      [s.idSantri]: { ...draft, status: st },
                                    }))
                                  }
                                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                                    active ? activeTone : 'text-slate-600 hover:bg-white'
                                  }`}
                                >
                                  {st}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="number"
                            min={1}
                            max={6}
                            value={draft.jpl}
                            onChange={(e) =>
                              setDraftMap((prev) => ({
                                ...prev,
                                [s.idSantri]: { ...draft, jpl: Number(e.target.value) || 1 },
                              }))
                            }
                            className="w-16 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg font-mono tabular-nums"
                          />
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="text"
                            value={draft.catatan}
                            onChange={(e) =>
                              setDraftMap((prev) => ({
                                ...prev,
                                [s.idSantri]: { ...draft, catatan: e.target.value },
                              }))
                            }
                            placeholder="Opsional (misal: izin acara keluarga)"
                            className="w-full min-w-[180px] px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </form>
      )}

      {/* TAB 2: REKAP & RIWAYAT PRESENSI */}
      {activeTab === 'rekap' && (
        <div className="space-y-6">
          {/* Summary Per Santri (feeds Raport Akhir Tahun ABSENSI JPL) */}
          <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Rekap Akumulasi Presensi Santri (Basis Rapor Akhir Tahun)
              </h3>
              <span className="text-xs text-slate-500">Satuan: Sesi &amp; Jam Pelajaran (JPL)</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500 bg-slate-50/80">
                    <th className="py-3 px-4">Santri</th>
                    <th className="py-3 px-4">Halaqoh &amp; Program</th>
                    <th className="py-3 px-4 text-right">Hadir</th>
                    <th className="py-3 px-4 text-right">Sakit (JPL)</th>
                    <th className="py-3 px-4 text-right">Izin (JPL)</th>
                    <th className="py-3 px-4 text-right">Alpa (JPL)</th>
                    <th className="py-3 px-4 text-right">% Hadir</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {rekapPerSantri.map((r) => (
                    <tr key={r.santri.idSantri} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4 font-medium text-slate-900">{r.santri.namaSantri}</td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {r.santri.halaqoh} · {r.santri.program || inferProgramFromText('', r.santri.kelas, r.santri.halaqoh)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                        {r.hadir}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700">
                        {r.sakitJpl} JPL
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700">
                        {r.izinJpl} JPL
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-rose-700">
                        {r.alpaJpl} JPL
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                        {r.pct}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Detailed Log */}
          <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Riwayat Log Presensi Harian ({filteredLogs.length})
              </h3>
            </div>
            {filteredLogs.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Belum ada log presensi yang tercatat.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500 bg-slate-50/80">
                      <th className="py-3 px-4">Tanggal</th>
                      <th className="py-3 px-4">Santri</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">JPL</th>
                      <th className="py-3 px-4">Catatan</th>
                      <th className="py-3 px-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredLogs.map((p) => (
                      <tr key={p.idPresensi} className="hover:bg-slate-50/60">
                        <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                          {formatTanggalId(p.tanggal)}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900">{p.namaSantri}</p>
                          <p className="text-xs text-slate-500">{p.halaqoh}</p>
                        </td>
                        <td className="py-3 px-4">
                          <StatusTag status={p.status} />
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                          {p.jpl || 1} JPL
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">{p.catatan || '-'}</td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEdit(p)}
                              aria-label="Edit presensi"
                              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(p)}
                              aria-label="Hapus presensi"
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
          </section>
        </div>
      )}

      {/* Edit Modal */}
      {editTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60" role="dialog" aria-modal="true">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Edit Presensi · {editTarget.namaSantri}
              </h3>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as StatusPresensi)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                >
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">JPL</label>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={editJpl}
                  onChange={(e) => setEditJpl(Number(e.target.value) || 1)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Catatan</label>
                <input
                  type="text"
                  value={editCatatan}
                  onChange={(e) => setEditCatatan(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={editSaving}
                  className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {editSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Simpan</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60" role="dialog" aria-modal="true">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-xl">
            <h3 className="font-display text-base font-semibold text-slate-900">Hapus Presensi?</h3>
            <p className="text-sm text-slate-600">
              Catatan presensi <strong>{deleteTarget.namaSantri}</strong> pada{' '}
              {formatTanggalId(deleteTarget.tanggal)} akan dihapus.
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
    </div>
  );
}
