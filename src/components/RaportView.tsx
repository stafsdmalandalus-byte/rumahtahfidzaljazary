import { useMemo, useState, type FormEvent } from 'react';
import {
  Award,
  Download,
  FileSignature,
  FileText,
  Loader2,
  Pencil,
  Printer,
  Search,
  X,
} from 'lucide-react';
import { PROGRAM_TAHFIZH_OPTIONS } from '../data/quranSurah';
import type {
  LembagaSignatures,
  PresensiSantri,
  RaportMeta,
  Santri,
  SetoranHafalan,
  UserRole,
} from '../types/rtaj';
import { downloadCsv, inferProgramFromText, isSameProgram } from '../utils/format';
import { RaportAkhirTahunModal } from './RaportAkhirTahunModal';
import { StatusTag } from './StatusTag';

interface RaportViewProps {
  role: UserRole;
  santriList: Santri[];
  hafalanList: SetoranHafalan[];
  presensiList: PresensiSantri[];
  raportList: RaportMeta[];
  halaqohList: string[];
  signatures?: LembagaSignatures;
  activeChild?: Santri;
  onSaveRaportMeta?: (meta: RaportMeta) => Promise<void>;
  onOpenSignatureSettings?: () => void;
}

function buildDefaultRaportMeta(
  santri: Santri,
  santriHafalan: SetoranHafalan[],
): RaportMeta {
  const program =
    santri.program || inferProgramFromText(santri.program, santri.kelas, santri.halaqoh);
  const isIdad = program.toLowerCase().includes('idad') || program.toLowerCase().includes("i'dad");

  let jumlahCapaian = '-';
  if (isIdad) {
    const latestJilid = santriHafalan.find((h) => h.jilid)?.jilid;
    jumlahCapaian = latestJilid || (santriHafalan.length > 0 ? "Iqro' 6" : "Iqro' 1");
  } else {
    const distinctJuz = new Set(santriHafalan.map((h) => h.juz).filter((j) => j > 0));
    jumlahCapaian = distinctJuz.size > 0 ? `${distinctJuz.size} Juz` : '0 Juz';
  }

  return {
    idSantri: santri.idSantri,
    tahunPelajaranHijri: '1446 - 1447',
    tahunPelajaranMasehi: '2025 - 2026',
    programLabel: program,
    jumlahCapaian,
    keputusan: 'Lulus',
    kedisiplinan: 'B',
    catatan: isIdad
      ? "Tingkatkanlah terus kemampuan dan semangat dalam belajar Al Qur'an (mengaji) serta mintalah pertolongan kepada Allah agar dipermudah dalam belajar, diberikan keistiqomahan & keberkahan."
      : "Tingkatkanlah semangat dan kesungguhan dalam belajar & menghafal Al-Qur'an. Senantiasa mohonlah pertolongan kepada Allah Ta'ala agar diberikan kemudahan dalam belajar, keistiqamahan, serta keberkahan dalam ilmu yang dipelajari. Barakallahu fiikum.",
    tanggalHijri: '07 Muharram 1448 H',
    tanggalMasehi: '19 Juni 2026 M',
    ketuaNama: 'Taufik Hasan Amri, B.A',
    musyrifNama: santri.musyrif || 'Musyrif Halaqoh',
  };
}

function computeAbsensiJpl(
  santri: Santri,
  presensiList: PresensiSantri[],
  meta?: RaportMeta,
) {
  const items = presensiList.filter((p) =>
    p.idSantri
      ? p.idSantri === santri.idSantri
      : p.namaSantri.trim().toLowerCase() === santri.namaSantri.trim().toLowerCase(),
  );
  const autoSakit = items
    .filter((p) => p.status === 'Sakit')
    .reduce((acc, p) => acc + (p.jpl || 1), 0);
  const autoIzin = items
    .filter((p) => p.status === 'Izin')
    .reduce((acc, p) => acc + (p.jpl || 1), 0);
  const autoAlpa = items
    .filter((p) => p.status === 'Alpa')
    .reduce((acc, p) => acc + (p.jpl || 1), 0);
  const hadirCount = items.filter((p) => p.status === 'Hadir').length;

  return {
    hadirCount,
    totalPertemuan: items.length,
    sakitJpl: typeof meta?.sakitJplOverride === 'number' ? meta.sakitJplOverride : autoSakit,
    izinJpl: typeof meta?.izinJplOverride === 'number' ? meta.izinJplOverride : autoIzin,
    alpaJpl: typeof meta?.alpaJplOverride === 'number' ? meta.alpaJplOverride : autoAlpa,
  };
}

function getSantriRaportItems(santri: Santri, hafalanList: SetoranHafalan[], programLabel: string) {
  const allForSantri = hafalanList.filter((h) =>
    h.idSantri
      ? h.idSantri === santri.idSantri
      : h.namaSantri.trim().toLowerCase() === santri.namaSantri.trim().toLowerCase(),
  );

  const isIdad =
    programLabel.toLowerCase().includes('idad') || programLabel.toLowerCase().includes("i'dad");

  if (isIdad) {
    const idadOnly = allForSantri.filter(
      (h) => h.jenisSetoran === "I'dad Tahfizh" || Boolean(h.jilid),
    );
    return idadOnly.length > 0 ? idadOnly : allForSantri;
  }

  const ujianOnly = allForSantri.filter((h) => h.jenisSetoran === 'Ujian');
  if (ujianOnly.length > 0) return ujianOnly;

  const nonIdad = allForSantri.filter((h) => h.jenisSetoran !== "I'dad Tahfizh");
  return nonIdad.length > 0 ? nonIdad : allForSantri;
}

export function RaportView({
  role,
  santriList,
  hafalanList,
  presensiList,
  raportList,
  halaqohList,
  signatures,
  activeChild,
  onSaveRaportMeta,
  onOpenSignatureSettings,
}: RaportViewProps) {
  const [search, setSearch] = useState('');
  const [halaqohFilter, setHalaqohFilter] = useState('Semua');
  const [programFilter, setProgramFilter] = useState('Semua');
  const [previewSantri, setPreviewSantri] = useState<Santri | null>(null);
  const [editingSantri, setEditingSantri] = useState<Santri | null>(null);
  const [editForm, setEditForm] = useState<RaportMeta | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const metaBySantriId = useMemo(() => {
    const map = new Map<string, RaportMeta>();
    raportList.forEach((m) => map.set(m.idSantri, m));
    return map;
  }, [raportList]);

  const targetSantriList = useMemo(() => {
    if (role === 'Wali_Santri') {
      return activeChild ? [activeChild] : [];
    }
    const q = search.trim().toLowerCase();
    return santriList.filter((s) => {
      const prog = s.program || inferProgramFromText(s.program, s.kelas, s.halaqoh);
      if (halaqohFilter !== 'Semua' && s.halaqoh !== halaqohFilter) return false;
      if (programFilter !== 'Semua' && !isSameProgram(prog, programFilter)) return false;
      if (
        q &&
        !`${s.namaSantri} ${s.halaqoh} ${s.musyrif} ${prog}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [role, activeChild, santriList, search, halaqohFilter, programFilter]);

  const rows = useMemo(() => {
    return targetSantriList.map((santri) => {
      const allHafalan = hafalanList.filter((h) =>
        h.idSantri
          ? h.idSantri === santri.idSantri
          : h.namaSantri.trim().toLowerCase() === santri.namaSantri.trim().toLowerCase(),
      );
      const savedMeta = metaBySantriId.get(santri.idSantri);
      const meta = savedMeta ?? buildDefaultRaportMeta(santri, allHafalan);
      const absensi = computeAbsensiJpl(santri, presensiList, savedMeta);
      const raportItems = getSantriRaportItems(santri, hafalanList, meta.programLabel);
      return { santri, meta, absensi, raportItems, hasCustomMeta: Boolean(savedMeta) };
    });
  }, [targetSantriList, hafalanList, presensiList, metaBySantriId]);

  const canEdit = role === 'Admin' || role === 'Pengajar';

  const openEdit = (santri: Santri, currentMeta: RaportMeta) => {
    setEditingSantri(santri);
    setEditForm({ ...currentMeta });
    setError(null);
    setFeedback(null);
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editForm || !onSaveRaportMeta) return;
    setSaving(true);
    setError(null);
    try {
      await onSaveRaportMeta(editForm);
      setFeedback(`Pengaturan rapor ${editingSantri?.namaSantri ?? ''} berhasil disimpan.`);
      setEditingSantri(null);
      setEditForm(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data rapor.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      `rtaj-rekap-raport-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'ID Santri',
        'Nama Santri',
        'Program',
        'Halaqoh',
        'Musyrif',
        'Jumlah Capaian',
        'Baris Nilai',
        'Keputusan',
        'Kedisiplinan',
        'Sakit (JPL)',
        'Izin (JPL)',
        'Alpa (JPL)',
      ],
      rows.map((r) => [
        r.santri.idSantri,
        r.santri.namaSantri,
        r.meta.programLabel,
        r.santri.halaqoh,
        r.meta.musyrifNama,
        r.meta.jumlahCapaian,
        r.raportItems.length,
        r.meta.keputusan,
        r.meta.kedisiplinan,
        r.absensi.sakitJpl,
        r.absensi.izinJpl,
        r.absensi.alpaJpl,
      ]),
    );
  };

  const previewRow = useMemo(() => {
    if (!previewSantri) return null;
    return rows.find((r) => r.santri.idSantri === previewSantri.idSantri) ?? null;
  }, [previewSantri, rows]);

  if (role === 'Wali_Santri') {
    const childRow = rows[0];
    if (!activeChild || !childRow) {
      return (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
          Data rapor ananda belum tersedia.
        </div>
      );
    }

    const isIdad =
      childRow.meta.programLabel.toLowerCase().includes('idad') ||
      childRow.meta.programLabel.toLowerCase().includes("i'dad");

    return (
      <div className="space-y-6">
        <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
            <div>
              <p className="text-xs font-medium text-emerald-700">
                Rapor Akhir Tahun · {childRow.meta.tahunPelajaranHijri} H /{' '}
                {childRow.meta.tahunPelajaranMasehi} M
              </p>
              <h2 className="font-display text-lg font-semibold text-slate-900 mt-0.5">
                {childRow.santri.namaSantri}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Program {childRow.meta.programLabel} · {childRow.santri.halaqoh} · Musyrif{' '}
                {childRow.meta.musyrifNama}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPreviewSantri(childRow.santri)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-medium whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>Buka &amp; Cetak Rapor Resmi (PDF)</span>
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <p className="text-xs text-slate-500">
                {isIdad ? 'Jumlah Bacaan' : 'Jumlah Hafalan'}
              </p>
              <p className="mt-1.5 font-display text-lg font-semibold text-slate-900">
                {childRow.meta.jumlahCapaian}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <p className="text-xs text-slate-500">Status Penetapan</p>
              <div className="mt-2">
                <StatusTag status={childRow.meta.keputusan} />
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <p className="text-xs text-slate-500">Kedisiplinan</p>
              <p className="mt-1.5 font-mono text-lg font-semibold text-emerald-700">
                {childRow.meta.kedisiplinan}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <p className="text-xs text-slate-500">Absensi (JPL)</p>
              <p className="mt-1.5 font-mono text-xs sm:text-sm font-semibold text-slate-800 tabular-nums">
                S: {childRow.absensi.sakitJpl} · I: {childRow.absensi.izinJpl} · A:{' '}
                {childRow.absensi.alpaJpl}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-xs text-slate-700 leading-relaxed">
            <p className="font-semibold text-emerald-900 mb-1">Catatan Musyrif / Lembaga:</p>
            <p>{childRow.meta.catatan}</p>
          </div>
        </section>

        {previewRow && (
          <RaportAkhirTahunModal
            santri={previewRow.santri}
            meta={previewRow.meta}
            items={previewRow.raportItems}
            sakitJpl={previewRow.absensi.sakitJpl}
            izinJpl={previewRow.absensi.izinJpl}
            alpaJpl={previewRow.absensi.alpaJpl}
            signatures={signatures}
            onClose={() => setPreviewSantri(null)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
          {feedback}
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-emerald-700">
            Evaluasi Akhir Tahun Pembelajaran RTAJ
          </p>
          <h2 className="font-display text-lg font-semibold text-slate-900 mt-0.5">
            Rekap &amp; Cetak Rapor Akhir Tahun Santri
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Terintegrasi otomatis dengan data setoran (I&apos;dad &amp; Tahfizh Reguler) serta rekap
            absensi JPL santri.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenSignatureSettings && (
            <button
              type="button"
              onClick={onOpenSignatureSettings}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs font-medium text-emerald-900 whitespace-nowrap cursor-pointer"
            >
              <FileSignature className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Atur TTD &amp; Stempel</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export Rekap Rapor CSV</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="relative flex-1 min-w-0">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama santri, musyrif, atau program..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-700"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={programFilter}
            onChange={(e) => setProgramFilter(e.target.value)}
            aria-label="Filter Program Rapor"
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 bg-white focus:outline-none focus:border-emerald-700"
          >
            <option value="Semua">Semua Program</option>
            {PROGRAM_TAHFIZH_OPTIONS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          {role === 'Admin' && (
            <select
              value={halaqohFilter}
              onChange={(e) => setHalaqohFilter(e.target.value)}
              aria-label="Filter Halaqoh Rapor"
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 bg-white focus:outline-none focus:border-emerald-700"
            >
              <option value="Semua">Semua Halaqoh</option>
              {halaqohList.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Table */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {rows.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            Tidak ada data santri yang cocok dengan filter rapor.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500 bg-slate-50/80">
                  <th className="py-3 px-4">Santri &amp; Halaqoh</th>
                  <th className="py-3 px-4">Template Program</th>
                  <th className="py-3 px-4">Capaian</th>
                  <th className="py-3 px-4">Absensi (JPL)</th>
                  <th className="py-3 px-4">Penetapan</th>
                  <th className="py-3 px-4 text-right">Aksi Rapor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {rows.map(({ santri, meta, absensi, raportItems }) => (
                  <tr key={santri.idSantri} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{santri.namaSantri}</p>
                      <p className="text-xs text-slate-500">
                        {santri.halaqoh} · {meta.musyrifNama}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-xs font-medium text-slate-800">{meta.programLabel}</p>
                      <p className="text-[11px] font-mono tabular-nums text-slate-400">
                        {raportItems.length} baris materi
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800">
                        <Award className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                        <span>{meta.jumlahCapaian}</span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Disiplin: <strong>{meta.kedisiplinan}</strong>
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      S: {absensi.sakitJpl} · I: {absensi.izinJpl} · A: {absensi.alpaJpl}
                    </td>
                    <td className="py-3 px-4">
                      <StatusTag status={meta.keputusan} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {canEdit && onSaveRaportMeta && (
                          <button
                            type="button"
                            onClick={() => openEdit(santri, meta)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Atur Rapor</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setPreviewSantri(santri)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Cetak Rapor</span>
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

      {/* Edit Raport Modal */}
      {editingSantri && editForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl overflow-hidden shadow-xl flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Pengaturan Rapor Akhir Tahun
                </h3>
                <p className="text-xs text-slate-500">{editingSantri.namaSantri}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingSantri(null)}
                aria-label="Tutup modal edit rapor"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-6 space-y-4 overflow-y-auto">
              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Program / Template Rapor
                  </label>
                  <select
                    value={editForm.programLabel}
                    onChange={(e) =>
                      setEditForm((prev) =>
                        prev ? { ...prev, programLabel: e.target.value } : prev,
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-emerald-700"
                  >
                    {PROGRAM_TAHFIZH_OPTIONS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Jumlah Hafalan / Bacaan
                  </label>
                  <input
                    type="text"
                    value={editForm.jumlahCapaian}
                    onChange={(e) =>
                      setEditForm((prev) =>
                        prev ? { ...prev, jumlahCapaian: e.target.value } : prev,
                      )
                    }
                    placeholder="Contoh: 2 Juz atau Iqro' 6"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Tahun Pelajaran Hijriah
                  </label>
                  <input
                    type="text"
                    value={editForm.tahunPelajaranHijri}
                    onChange={(e) =>
                      setEditForm((prev) =>
                        prev ? { ...prev, tahunPelajaranHijri: e.target.value } : prev,
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Tahun Pelajaran Masehi
                  </label>
                  <input
                    type="text"
                    value={editForm.tahunPelajaranMasehi}
                    onChange={(e) =>
                      setEditForm((prev) =>
                        prev ? { ...prev, tahunPelajaranMasehi: e.target.value } : prev,
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Keputusan Penetapan
                  </label>
                  <select
                    value={editForm.keputusan}
                    onChange={(e) =>
                      setEditForm((prev) =>
                        prev ? { ...prev, keputusan: e.target.value } : prev,
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-emerald-700"
                  >
                    <option value="Lulus">Lulus</option>
                    <option value="Lulus Bersyarat">Lulus Bersyarat</option>
                    <option value="Mengulang">Mengulang</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Nilai Kedisiplinan
                  </label>
                  <select
                    value={editForm.kedisiplinan}
                    onChange={(e) =>
                      setEditForm((prev) =>
                        prev ? { ...prev, kedisiplinan: e.target.value } : prev,
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-emerald-700"
                  >
                    <option value="A">A (Sangat Baik)</option>
                    <option value="B">B (Baik)</option>
                    <option value="C">C (Cukup)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Tanggal Hijriah Rapor
                  </label>
                  <input
                    type="text"
                    value={editForm.tanggalHijri}
                    onChange={(e) =>
                      setEditForm((prev) =>
                        prev ? { ...prev, tanggalHijri: e.target.value } : prev,
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Tanggal Masehi Rapor
                  </label>
                  <input
                    type="text"
                    value={editForm.tanggalMasehi}
                    onChange={(e) =>
                      setEditForm((prev) =>
                        prev ? { ...prev, tanggalMasehi: e.target.value } : prev,
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Nama Ketua RTAJ
                  </label>
                  <input
                    type="text"
                    value={editForm.ketuaNama}
                    onChange={(e) =>
                      setEditForm((prev) =>
                        prev ? { ...prev, ketuaNama: e.target.value } : prev,
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Nama Musyrif Halqoh
                  </label>
                  <input
                    type="text"
                    value={editForm.musyrifNama}
                    onChange={(e) =>
                      setEditForm((prev) =>
                        prev ? { ...prev, musyrifNama: e.target.value } : prev,
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-700"
                  />
                </div>
              </div>

              {/* Absensi Override Optional */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
                <p className="text-xs font-medium text-slate-700">
                  Penyesuaian Absensi JPL Manual (kosongkan untuk hitung otomatis dari Presensi)
                </p>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Sakit (JPL)</label>
                    <input
                      type="number"
                      min={0}
                      placeholder="Auto"
                      value={editForm.sakitJplOverride ?? ''}
                      onChange={(e) =>
                        setEditForm((prev) =>
                          prev
                            ? {
                                ...prev,
                                sakitJplOverride:
                                  e.target.value === '' ? undefined : Number(e.target.value),
                              }
                            : prev,
                        )
                      }
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-mono tabular-nums focus:outline-none focus:border-emerald-700"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Izin (JPL)</label>
                    <input
                      type="number"
                      min={0}
                      placeholder="Auto"
                      value={editForm.izinJplOverride ?? ''}
                      onChange={(e) =>
                        setEditForm((prev) =>
                          prev
                            ? {
                                ...prev,
                                izinJplOverride:
                                  e.target.value === '' ? undefined : Number(e.target.value),
                              }
                            : prev,
                        )
                      }
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-mono tabular-nums focus:outline-none focus:border-emerald-700"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Alpa (JPL)</label>
                    <input
                      type="number"
                      min={0}
                      placeholder="Auto"
                      value={editForm.alpaJplOverride ?? ''}
                      onChange={(e) =>
                        setEditForm((prev) =>
                          prev
                            ? {
                                ...prev,
                                alpaJplOverride:
                                  e.target.value === '' ? undefined : Number(e.target.value),
                              }
                            : prev,
                        )
                      }
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-mono tabular-nums focus:outline-none focus:border-emerald-700"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Catatan Rapor
                </label>
                <textarea
                  rows={3}
                  value={editForm.catatan}
                  onChange={(e) =>
                    setEditForm((prev) =>
                      prev ? { ...prev, catatan: e.target.value } : prev,
                    )
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingSantri(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium disabled:opacity-60 cursor-pointer"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Simpan Rapor</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {previewRow && (
        <RaportAkhirTahunModal
          santri={previewRow.santri}
          meta={previewRow.meta}
          items={previewRow.raportItems}
          sakitJpl={previewRow.absensi.sakitJpl}
          izinJpl={previewRow.absensi.izinJpl}
          alpaJpl={previewRow.absensi.alpaJpl}
          signatures={signatures}
          onClose={() => setPreviewSantri(null)}
        />
      )}
    </div>
  );
}
