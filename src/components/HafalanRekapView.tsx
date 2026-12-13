import { useMemo, useState, type FormEvent } from 'react';
import { Download, FileText, Loader2, MessageCircle, Pencil, Search, Trash2, X } from 'lucide-react';
import { IQRO_JILID_OPTIONS, QURAN_SURAH_LIST } from '../data/quranSurah';
import type { JenisSetoran, PredikatHafalan, SetoranHafalan } from '../types/rtaj';
import { buildHafalanWaUrl, downloadCsv, formatTanggalId } from '../utils/format';
import { LaporanTahfidzModal } from './LaporanTahfidzModal';
import { StatusTag } from './StatusTag';

interface HafalanRekapViewProps {
  hafalanList: SetoranHafalan[];
  halaqohList: string[];
  showHalaqohFilter?: boolean;
  onUpdateHafalan?: (payload: {
    idSetoran: string;
    tanggal: string;
    idSantri: string;
    namaSantri: string;
    halaqoh: string;
    musyrif: string;
    jenisSetoran: JenisSetoran;
    juz: number;
    namaSurat: string;
    suratAkhir?: string;
    ayatDari: number;
    ayatSampai: number;
    halaman: string;
    program?: string;
    jilid?: string;
    halamanAwal?: number;
    halamanAkhir?: number;
    nilai?: string | number;
    keterangan?: string;
    predikat: PredikatHafalan;
    catatanMusyrif: string;
  }) => Promise<void>;
  onDeleteHafalan?: (idSetoran: string) => Promise<void>;
  onMarkWaSent?: (idSetoran: string) => Promise<void>;
}

const PREDIKAT_FILTER_OPTIONS: Array<'Semua' | PredikatHafalan> = [
  'Semua',
  'Mumtaz',
  'Jayyid Jiddan',
  'Jayyid',
  'Maqbul',
  'Mengulang',
];

const PREDIKAT_EDIT_OPTIONS: PredikatHafalan[] = [
  'Mumtaz',
  'Jayyid Jiddan',
  'Jayyid',
  'Maqbul',
  'Mengulang',
];

export function HafalanRekapView({
  hafalanList,
  halaqohList,
  showHalaqohFilter = true,
  onUpdateHafalan,
  onDeleteHafalan,
  onMarkWaSent,
}: HafalanRekapViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterHalaqoh, setFilterHalaqoh] = useState('Semua');
  const [filterJenis, setFilterJenis] = useState<'Semua' | JenisSetoran>('Semua');
  const [filterPredikat, setFilterPredikat] = useState<'Semua' | PredikatHafalan>('Semua');
  const [reportConfig, setReportConfig] = useState<{
    subtitle?: string;
    items: SetoranHafalan[];
  } | null>(null);

  const [editTarget, setEditTarget] = useState<SetoranHafalan | null>(null);
  const [editForm, setEditForm] = useState({
    tanggal: '',
    jenisSetoran: 'Ziyadah' as JenisSetoran,
    juz: 30,
    namaSurat: "An-Naba'",
    suratAkhir: "An-Naba'",
    ayatDari: '1',
    ayatSampai: '10',
    halaman: '',
    jilid: IQRO_JILID_OPTIONS[1],
    nilai: '',
    keterangan: 'Disetorkan',
    predikat: 'Mumtaz' as PredikatHafalan,
    catatanMusyrif: '',
  });
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<SetoranHafalan | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return hafalanList.filter((item) => {
      if (showHalaqohFilter && filterHalaqoh !== 'Semua' && item.halaqoh !== filterHalaqoh) {
        return false;
      }
      if (filterJenis !== 'Semua' && item.jenisSetoran !== filterJenis) return false;
      if (filterPredikat !== 'Semua' && item.predikat !== filterPredikat) return false;
      if (!q) return true;
      return (
        item.namaSantri.toLowerCase().includes(q) ||
        item.namaSurat.toLowerCase().includes(q) ||
        (item.jilid ?? '').toLowerCase().includes(q) ||
        item.musyrif.toLowerCase().includes(q) ||
        item.halaqoh.toLowerCase().includes(q)
      );
    });
  }, [hafalanList, searchQuery, filterHalaqoh, filterJenis, filterPredikat, showHalaqohFilter]);

  const openEdit = (item: SetoranHafalan) => {
    setEditTarget(item);
    setEditForm({
      tanggal: item.tanggal ? item.tanggal.slice(0, 10) : new Date().toISOString().slice(0, 10),
      jenisSetoran: item.jenisSetoran,
      juz: item.juz,
      namaSurat: item.namaSurat,
      suratAkhir: item.suratAkhir || item.namaSurat,
      ayatDari: String(item.halamanAwal ?? item.ayatDari),
      ayatSampai: String(item.halamanAkhir ?? item.ayatSampai),
      halaman: item.halaman === '-' ? '' : item.halaman,
      jilid: item.jilid || item.namaSurat || IQRO_JILID_OPTIONS[1],
      nilai: item.nilai !== undefined ? String(item.nilai) : '',
      keterangan: item.keterangan || 'Disetorkan',
      predikat: item.predikat,
      catatanMusyrif: item.catatanMusyrif || '',
    });
    setEditError(null);
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editTarget || !onUpdateHafalan) return;
    const isIdad = editForm.jenisSetoran === "I'dad Tahfizh";
    const dari = Number(editForm.ayatDari);
    const sampai = Number(editForm.ayatSampai);
    const sameSurah = !editForm.suratAkhir || editForm.suratAkhir === editForm.namaSurat;
    if (!Number.isFinite(dari) || !Number.isFinite(sampai) || dari < 1 || ((isIdad || sameSurah) && sampai < dari)) {
      setEditError(isIdad ? 'Rentang halaman Iqro tidak valid.' : 'Rentang ayat tidak valid.');
      return;
    }
    setEditSaving(true);
    setEditError(null);
    try {
      await onUpdateHafalan({
        idSetoran: editTarget.idSetoran,
        tanggal: editForm.tanggal,
        idSantri: editTarget.idSantri,
        namaSantri: editTarget.namaSantri,
        halaqoh: editTarget.halaqoh,
        musyrif: editTarget.musyrif,
        jenisSetoran: editForm.jenisSetoran,
        juz: isIdad ? 0 : editForm.juz,
        namaSurat: isIdad ? editForm.jilid : editForm.namaSurat,
        suratAkhir: isIdad ? editForm.jilid : editForm.suratAkhir || editForm.namaSurat,
        ayatDari: dari,
        ayatSampai: sampai,
        halaman: isIdad ? `${dari}-${sampai}` : editForm.halaman.trim() || '-',
        program: isIdad ? "I'dad Tahfizh" : editTarget.program,
        jilid: isIdad ? editForm.jilid : undefined,
        halamanAwal: isIdad ? dari : undefined,
        halamanAkhir: isIdad ? sampai : undefined,
        nilai: editForm.nilai.trim() || undefined,
        keterangan: editForm.keterangan.trim() || 'Disetorkan',
        predikat: editForm.predikat,
        catatanMusyrif: editForm.catatanMusyrif.trim(),
      });
      setEditTarget(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Gagal memperbarui setoran hafalan.');
    } finally {
      setEditSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !onDeleteHafalan) return;
    setDeleting(true);
    setListError(null);
    try {
      await onDeleteHafalan(deleteTarget.idSetoran);
      setDeleteTarget(null);
    } catch (err) {
      setListError(err instanceof Error ? err.message : 'Gagal menghapus setoran hafalan.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      'rtaj-rekap-hafalan.csv',
      ['ID Setoran', 'Tanggal', 'Santri', 'Halaqoh', 'Musyrif', 'Jenis', 'Juz', 'Surat / Jilid', 'Awal', 'Akhir', 'Halaman', 'Nilai', 'Predikat', 'Keterangan', 'Catatan Musyrif'],
      filtered.map((h) => [
        h.idSetoran,
        h.tanggal,
        h.namaSantri,
        h.halaqoh,
        h.musyrif,
        h.jenisSetoran,
        h.juz,
        h.jilid || h.namaSurat,
        h.halamanAwal ?? h.ayatDari,
        h.halamanAkhir ?? h.ayatSampai,
        h.halaman,
        h.nilai ?? '',
        h.predikat,
        h.keterangan ?? '',
        h.catatanMusyrif,
      ]),
    );
  };

  return (
    <div className="space-y-5">
      {listError && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between gap-2">
          <span>{listError}</span>
          <button
            type="button"
            onClick={() => setListError(null)}
            className="text-rose-700 hover:text-rose-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
            {(['Semua', 'Ziyadah', 'Murajaah', "I'dad Tahfizh", 'Ujian'] as const).map((j) => (
              <button
                key={j}
                type="button"
                onClick={() => setFilterJenis(j)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  filterJenis === j ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {j}
              </button>
            ))}
          </div>

          {showHalaqohFilter && (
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
            aria-label="Filter Predikat"
            value={filterPredikat}
            onChange={(e) => setFilterPredikat(e.target.value as 'Semua' | PredikatHafalan)}
            className="px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:border-emerald-700"
          >
            {PREDIKAT_FILTER_OPTIONS.map((p) => (
              <option key={p} value={p}>
                {p === 'Semua' ? 'Semua Predikat' : p}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-56">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari santri, surat, musyrif..."
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-700"
            />
          </div>

          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
            <span>CSV</span>
          </button>

          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() =>
              setReportConfig({
                subtitle:
                  filterHalaqoh !== 'Semua' ? `Filter Halaqoh: ${filterHalaqoh}` : undefined,
                items: filtered,
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-700 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 text-emerald-900 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Laporan Tahfidz</span>
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Belum ada catatan setoran hafalan yang sesuai filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500 bg-slate-50/80">
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Santri</th>
                  <th className="py-3 px-4">Jenis</th>
                  <th className="py-3 px-4">Juz &amp; Surat</th>
                  <th className="py-3 px-4">Ayat / Hal</th>
                  <th className="py-3 px-4">Predikat</th>
                  <th className="py-3 px-4">Catatan Musyrif</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((item) => {
                  const waHref =
                    item.waLink ||
                    buildHafalanWaUrl({
                      noWa: item.noWaWali,
                      namaSantri: item.namaSantri,
                      halaqoh: item.halaqoh,
                      jenisSetoran: item.jenisSetoran,
                      juz: item.juz,
                      namaSurat: item.namaSurat,
                      ayatDari: item.ayatDari,
                      ayatSampai: item.ayatSampai,
                      halaman: item.halaman,
                      predikat: item.predikat,
                      catatanMusyrif: item.catatanMusyrif,
                      musyrif: item.musyrif,
                    });

                  return (
                    <tr key={item.idSetoran} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {formatTanggalId(item.tanggal)}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900">{item.namaSantri}</p>
                        <p className="text-xs text-slate-500">
                          {item.halaqoh} · {item.musyrif}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-slate-700 whitespace-nowrap">
                        {item.jenisSetoran}
                      </td>
                      <td className="py-3 px-4">
                        {item.jenisSetoran === "I'dad Tahfizh" ? (
                          <>
                            <p className="font-medium text-slate-900">{item.jilid || item.namaSurat}</p>
                            <p className="text-xs text-slate-500">Program I&apos;dad Tahfizh</p>
                          </>
                        ) : (
                          <>
                            <p className="font-medium text-slate-900">
                              QS. {item.namaSurat}
                              {item.suratAkhir && item.suratAkhir !== item.namaSurat
                                ? ` – ${item.suratAkhir}`
                                : ''}
                            </p>
                            <p className="text-xs font-mono tabular-nums text-slate-500">
                              Juz {item.juz}
                            </p>
                          </>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {item.jenisSetoran === "I'dad Tahfizh"
                          ? `Hal ${item.halamanAwal ?? item.ayatDari}–${item.halamanAkhir ?? item.ayatSampai}`
                          : `Ayat ${item.ayatDari}–${item.ayatSampai}${
                              item.halaman && item.halaman !== '-' ? ` · Hal ${item.halaman}` : ''
                            }`}
                      </td>
                      <td className="py-3 px-4">
                        <StatusTag status={item.predikat} />
                        {item.nilai !== undefined && item.nilai !== '' && (
                          <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                            Nilai: {item.nilai}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 max-w-[200px]">
                        {item.catatanMusyrif || '-'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setReportConfig({
                                subtitle: `Ananda ${item.namaSantri} · ${item.halaqoh}`,
                                items: [item],
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium whitespace-nowrap cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                            <span>Kartu</span>
                          </button>

                          {onMarkWaSent && (
                            <a
                              href={waHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => onMarkWaSent(item.idSetoran)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-green-600 hover:bg-green-700 text-white text-xs font-medium whitespace-nowrap"
                            >
                              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{item.waSent ? 'Ulang WA' : 'WA'}</span>
                            </a>
                          )}

                          {onUpdateHafalan && (
                            <button
                              type="button"
                              onClick={() => openEdit(item)}
                              aria-label={`Edit setoran ${item.namaSantri}`}
                              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {onDeleteHafalan && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(item)}
                              aria-label={`Hapus setoran ${item.namaSantri}`}
                              className="p-1.5 rounded-lg border border-slate-200 hover:bg-rose-50 hover:border-rose-200 text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {reportConfig && (
        <LaporanTahfidzModal
          subtitle={reportConfig.subtitle}
          items={reportConfig.items}
          onClose={() => setReportConfig(null)}
          onMarkWaSent={onMarkWaSent}
        />
      )}

      {/* Edit Setoran Hafalan Modal */}
      {editTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Edit Setoran Hafalan
                </h3>
                <p className="text-xs text-slate-500">
                  {editTarget.namaSantri} · {editTarget.halaqoh}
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
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal</label>
                  <input
                    type="date"
                    required
                    value={editForm.tanggal}
                    onChange={(e) => setEditForm((p) => ({ ...p, tanggal: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl font-mono focus:outline-none focus:border-emerald-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Jenis Setoran
                  </label>
                    <select
                    value={editForm.jenisSetoran}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, jenisSetoran: e.target.value as JenisSetoran }))
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-emerald-700"
                  >
                    <option value="Ziyadah">Ziyadah</option>
                    <option value="Murajaah">Murajaah</option>
                    <option value="I'dad Tahfizh">I&apos;dad Tahfizh</option>
                    <option value="Ujian">Ujian / Tasmi&apos;</option>
                  </select>
                </div>
              </div>

              {editForm.jenisSetoran === "I'dad Tahfizh" ? (
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-6">
                    <label className="block text-xs font-medium text-slate-700 mb-1">Jilid</label>
                    <select
                      value={editForm.jilid}
                      onChange={(e) => setEditForm((p) => ({ ...p, jilid: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-emerald-700"
                    >
                      {IQRO_JILID_OPTIONS.map((j) => (
                        <option key={j} value={j}>
                          {j}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-medium text-slate-700 mb-1">Hal. Awal</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={editForm.ayatDari}
                      onChange={(e) => setEditForm((p) => ({ ...p, ayatDari: e.target.value }))}
                      className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-xl font-mono focus:outline-none focus:border-emerald-700"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-medium text-slate-700 mb-1">Hal. Akhir</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={editForm.ayatSampai}
                      onChange={(e) => setEditForm((p) => ({ ...p, ayatSampai: e.target.value }))}
                      className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-xl font-mono focus:outline-none focus:border-emerald-700"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-medium text-slate-700 mb-1">Juz</label>
                    <select
                      value={editForm.juz}
                      onChange={(e) => setEditForm((p) => ({ ...p, juz: Number(e.target.value) }))}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl font-mono focus:outline-none focus:border-emerald-700"
                    >
                      {Array.from({ length: 30 }, (_, i) => i + 1).map((n) => (
                        <option key={n} value={n}>
                          Juz {n}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-5">
                    <label className="block text-xs font-medium text-slate-700 mb-1">Surat</label>
                    <select
                      value={editForm.namaSurat}
                      onChange={(e) =>
                        setEditForm((p) => ({
                          ...p,
                          namaSurat: e.target.value,
                          suratAkhir: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-emerald-700"
                    >
                      {!QURAN_SURAH_LIST.some((s) => s.nama === editForm.namaSurat) && (
                        <option value={editForm.namaSurat}>{editForm.namaSurat}</option>
                      )}
                      {QURAN_SURAH_LIST.map((s) => (
                        <option key={s.nomor} value={s.nama}>
                          {s.nomor}. {s.nama}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">Dari</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={editForm.ayatDari}
                      onChange={(e) => setEditForm((p) => ({ ...p, ayatDari: e.target.value }))}
                      className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-xl font-mono focus:outline-none focus:border-emerald-700"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">Sampai</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={editForm.ayatSampai}
                      onChange={(e) => setEditForm((p) => ({ ...p, ayatSampai: e.target.value }))}
                      className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-xl font-mono focus:outline-none focus:border-emerald-700"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nilai ({editForm.jenisSetoran === "I'dad Tahfizh" ? 'A/B' : '0-100'})
                  </label>
                  <input
                    type="text"
                    value={editForm.nilai}
                    onChange={(e) => setEditForm((p) => ({ ...p, nilai: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl font-mono focus:outline-none focus:border-emerald-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Keterangan
                  </label>
                  <input
                    type="text"
                    value={editForm.keterangan}
                    onChange={(e) => setEditForm((p) => ({ ...p, keterangan: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-emerald-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Predikat</label>
                  <select
                    value={editForm.predikat}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, predikat: e.target.value as PredikatHafalan }))
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-emerald-700"
                  >
                    {PREDIKAT_EDIT_OPTIONS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan Musyrif
                </label>
                <textarea
                  rows={2}
                  value={editForm.catatanMusyrif}
                  onChange={(e) => setEditForm((p) => ({ ...p, catatanMusyrif: e.target.value }))}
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

      {/* Delete Setoran Hafalan Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-xl">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Hapus Setoran Hafalan?
            </h3>
            <p className="text-sm text-slate-600">
              Catatan setoran <strong>{deleteTarget.namaSantri}</strong> (QS.{' '}
              {deleteTarget.namaSurat} ayat {deleteTarget.ayatDari}–{deleteTarget.ayatSampai}) akan
              dihapus.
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
