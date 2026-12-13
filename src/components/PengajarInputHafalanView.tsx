import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, FileText, Loader2, MessageCircle } from 'lucide-react';
import { IQRO_JILID_OPTIONS, QURAN_SURAH_LIST } from '../data/quranSurah';
import type {
  JenisSetoran,
  PredikatHafalan,
  Santri,
  SetoranHafalan,
  UserSession,
} from '../types/rtaj';
import { buildHafalanWaUrl, inferProgramFromText } from '../utils/format';
import { LaporanTahfidzModal } from './LaporanTahfidzModal';

interface PengajarInputHafalanViewProps {
  user: UserSession;
  halaqohSantri: Santri[];
  preselectedSantriId?: string;
  recentHafalan: SetoranHafalan[];
  onSubmitHafalan: (payload: {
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
  }) => Promise<{ waLink?: string; idSetoran?: string; message?: string }>;
  onMarkWaSent: (idSetoran: string) => Promise<void>;
}

const PREDIKAT_OPTIONS: PredikatHafalan[] = [
  'Mumtaz',
  'Jayyid Jiddan',
  'Jayyid',
  'Maqbul',
  'Mengulang',
];

const JENIS_SETORAN_OPTIONS: Array<{ value: JenisSetoran; label: string }> = [
  { value: 'Ziyadah', label: 'Ziyadah' },
  { value: 'Murajaah', label: 'Murajaah' },
  { value: "I'dad Tahfizh", label: "I'dad Tahfizh (Iqro')" },
  { value: 'Ujian', label: 'Ujian / Tasmi\'' },
];

export function PengajarInputHafalanView({
  user,
  halaqohSantri,
  preselectedSantriId,
  recentHafalan,
  onSubmitHafalan,
  onMarkWaSent,
}: PengajarInputHafalanViewProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [tanggal, setTanggal] = useState(today);
  const [selectedSantriId, setSelectedSantriId] = useState(
    preselectedSantriId || halaqohSantri[0]?.idSantri || '',
  );
  const [jenisSetoran, setJenisSetoran] = useState<JenisSetoran>('Ziyadah');

  // Reguler / Tahfizh fields
  const [juz, setJuz] = useState(30);
  const [namaSurat, setNamaSurat] = useState("An-Naba'");
  const [suratAkhir, setSuratAkhir] = useState("An-Naba'");
  const [ayatDari, setAyatDari] = useState('1');
  const [ayatSampai, setAyatSampai] = useState('10');
  const [halaman, setHalaman] = useState('582');

  // I'dad Tahfizh fields
  const [jilid, setJilid] = useState(IQRO_JILID_OPTIONS[1]);
  const [halamanAwal, setHalamanAwal] = useState('1');
  const [halamanAkhir, setHalamanAkhir] = useState('10');

  // Shared grading fields
  const [nilai, setNilai] = useState('95');
  const [keterangan, setKeterangan] = useState('Disetorkan');
  const [predikat, setPredikat] = useState<PredikatHafalan>('Mumtaz');
  const [catatanMusyrif, setCatatanMusyrif] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
    waHref?: string;
    idSetoran?: string;
    savedRecord?: SetoranHafalan;
  } | null>(null);
  const [waSentClicked, setWaSentClicked] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);

  useEffect(() => {
    if (preselectedSantriId) {
      setSelectedSantriId(preselectedSantriId);
    } else if (!selectedSantriId && halaqohSantri[0]) {
      setSelectedSantriId(halaqohSantri[0].idSantri);
    }
  }, [preselectedSantriId, halaqohSantri, selectedSantriId]);

  const selectedSantri = useMemo(
    () => halaqohSantri.find((s) => s.idSantri === selectedSantriId),
    [halaqohSantri, selectedSantriId],
  );

  // Auto-adapt default jenisSetoran if selected santri is in I'dad Tahfizh program
  useEffect(() => {
    if (!selectedSantri) return;
    const prog = inferProgramFromText(
      selectedSantri.program,
      selectedSantri.kelas,
      selectedSantri.halaqoh,
    );
    if (prog === "I'dad Tahfizh") {
      setJenisSetoran("I'dad Tahfizh");
      setNilai((prev) => (/^\d+$/.test(prev) ? 'A' : prev || 'A'));
      setKeterangan('Disetorkan');
    } else if (jenisSetoran === "I'dad Tahfizh") {
      setJenisSetoran('Ziyadah');
      setNilai((prev) => (/^[A-E]$/i.test(prev) ? '95' : prev || '95'));
    }
  }, [selectedSantri?.idSantri]);

  const isIdadMode = jenisSetoran === "I'dad Tahfizh";

  const selectedSurahInfo = useMemo(
    () => QURAN_SURAH_LIST.find((s) => s.nama.toLowerCase() === namaSurat.trim().toLowerCase()),
    [namaSurat],
  );

  const handleSurahChange = (newSurah: string) => {
    setNamaSurat(newSurah);
    setSuratAkhir(newSurah);
    const info = QURAN_SURAH_LIST.find((s) => s.nama === newSurah);
    if (info) {
      setJuz(info.juzMulai);
    }
  };

  const handleJenisChange = (nextJenis: JenisSetoran) => {
    setJenisSetoran(nextJenis);
    if (nextJenis === "I'dad Tahfizh") {
      setNilai('A');
      setKeterangan('Disetorkan');
    } else if (nextJenis === 'Ujian') {
      setNilai('95');
      setKeterangan('Diujikan');
    } else {
      setNilai('95');
      setKeterangan('Disetorkan');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setWaSentClicked(false);

    if (!selectedSantri) {
      setFeedback({ type: 'error', text: 'Silakan pilih santri terlebih dahulu.' });
      return;
    }

    const santriProgram =
      selectedSantri.program ||
      inferProgramFromText('', selectedSantri.kelas, selectedSantri.halaqoh);

    if (isIdadMode) {
      const halAwal = Number(halamanAwal);
      const halAkhir = Number(halamanAkhir);
      if (!Number.isFinite(halAwal) || !Number.isFinite(halAkhir) || halAwal < 1 || halAkhir < halAwal) {
        setFeedback({
          type: 'error',
          text: 'Rentang halaman Iqro tidak valid. Pastikan Halaman Akhir >= Halaman Awal.',
        });
        return;
      }

      setSubmitting(true);
      try {
        const res = await onSubmitHafalan({
          tanggal,
          idSantri: selectedSantri.idSantri,
          namaSantri: selectedSantri.namaSantri,
          halaqoh: selectedSantri.halaqoh || user.halaqoh,
          musyrif: user.nama,
          jenisSetoran,
          juz: 0,
          namaSurat: jilid,
          suratAkhir: jilid,
          ayatDari: halAwal,
          ayatSampai: halAkhir,
          halaman: `${halAwal}-${halAkhir}`,
          program: "I'dad Tahfizh",
          jilid,
          halamanAwal: halAwal,
          halamanAkhir: halAkhir,
          nilai: nilai.trim() || 'A',
          keterangan: keterangan.trim() || 'Disetorkan',
          predikat,
          catatanMusyrif: catatanMusyrif.trim(),
        });

        const waHref =
          res.waLink ||
          buildHafalanWaUrl({
            noWa: selectedSantri.noWaWali,
            namaSantri: selectedSantri.namaSantri,
            halaqoh: selectedSantri.halaqoh,
            jenisSetoran,
            juz: 0,
            namaSurat: jilid,
            ayatDari: halAwal,
            ayatSampai: halAkhir,
            jilid,
            halamanAwal: halAwal,
            halamanAkhir: halAkhir,
            nilai: nilai.trim(),
            predikat,
            catatanMusyrif: catatanMusyrif.trim(),
            musyrif: user.nama,
          });

        const savedRecord: SetoranHafalan = {
          idSetoran: res.idSetoran || `HFL-${Date.now()}`,
          tanggal,
          idSantri: selectedSantri.idSantri,
          namaSantri: selectedSantri.namaSantri,
          halaqoh: selectedSantri.halaqoh || user.halaqoh,
          musyrif: user.nama,
          jenisSetoran,
          juz: 0,
          namaSurat: jilid,
          suratAkhir: jilid,
          ayatDari: halAwal,
          ayatSampai: halAkhir,
          halaman: `${halAwal}-${halAkhir}`,
          program: "I'dad Tahfizh",
          jilid,
          halamanAwal: halAwal,
          halamanAkhir: halAkhir,
          nilai: nilai.trim() || 'A',
          keterangan: keterangan.trim() || 'Disetorkan',
          predikat,
          catatanMusyrif: catatanMusyrif.trim(),
          noWaWali: selectedSantri.noWaWali,
          waLink: waHref,
        };

        setFeedback({
          type: 'success',
          text:
            res.message ||
            `Setoran I'dad Tahfizh Ananda ${selectedSantri.namaSantri} berhasil disimpan.`,
          waHref,
          idSetoran: res.idSetoran,
          savedRecord,
        });
        setCatatanMusyrif('');
      } catch (err) {
        setFeedback({
          type: 'error',
          text: err instanceof Error ? err.message : 'Gagal menyimpan setoran.',
        });
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const dari = Number(ayatDari);
    const sampai = Number(ayatSampai);
    const isSameSurah = !suratAkhir || suratAkhir === namaSurat;
    if (!Number.isFinite(dari) || !Number.isFinite(sampai) || dari < 1 || (isSameSurah && sampai < dari)) {
      setFeedback({
        type: 'error',
        text: 'Rentang ayat tidak valid. Pastikan Ayat Sampai >= Ayat Dari.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await onSubmitHafalan({
        tanggal,
        idSantri: selectedSantri.idSantri,
        namaSantri: selectedSantri.namaSantri,
        halaqoh: selectedSantri.halaqoh || user.halaqoh,
        musyrif: user.nama,
        jenisSetoran,
        juz,
        namaSurat,
        suratAkhir: suratAkhir || namaSurat,
        ayatDari: dari,
        ayatSampai: sampai,
        halaman: halaman.trim() || '-',
        program: santriProgram,
        nilai: nilai.trim() || undefined,
        keterangan: keterangan.trim() || (jenisSetoran === 'Ujian' ? 'Diujikan' : 'Disetorkan'),
        predikat,
        catatanMusyrif: catatanMusyrif.trim(),
      });

      const waHref =
        res.waLink ||
        buildHafalanWaUrl({
          noWa: selectedSantri.noWaWali,
          namaSantri: selectedSantri.namaSantri,
          halaqoh: selectedSantri.halaqoh,
          jenisSetoran,
          juz,
          namaSurat,
          suratAkhir: suratAkhir || namaSurat,
          ayatDari: dari,
          ayatSampai: sampai,
          halaman: halaman.trim(),
          nilai: nilai.trim(),
          predikat,
          catatanMusyrif: catatanMusyrif.trim(),
          musyrif: user.nama,
        });

      const savedRecord: SetoranHafalan = {
        idSetoran: res.idSetoran || `HFL-${Date.now()}`,
        tanggal,
        idSantri: selectedSantri.idSantri,
        namaSantri: selectedSantri.namaSantri,
        halaqoh: selectedSantri.halaqoh || user.halaqoh,
        musyrif: user.nama,
        jenisSetoran,
        juz,
        namaSurat,
        suratAkhir: suratAkhir || namaSurat,
        ayatDari: dari,
        ayatSampai: sampai,
        halaman: halaman.trim() || '-',
        program: santriProgram,
        nilai: nilai.trim() || undefined,
        keterangan: keterangan.trim() || (jenisSetoran === 'Ujian' ? 'Diujikan' : 'Disetorkan'),
        predikat,
        catatanMusyrif: catatanMusyrif.trim(),
        noWaWali: selectedSantri.noWaWali,
        waLink: waHref,
      };

      setFeedback({
        type: 'success',
        text: res.message || `Setoran hafalan Ananda ${selectedSantri.namaSantri} berhasil disimpan.`,
        waHref,
        idSetoran: res.idSetoran,
        savedRecord,
      });
      setCatatanMusyrif('');
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyimpan setoran hafalan.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Left: Fast Hafalan & I'dad Input Form */}
      <section className="xl:col-span-7 bg-white border border-slate-200 rounded-2xl p-6">
        <h2 className="font-display text-base font-semibold text-slate-900">
          Form Input Setoran Hafalan &amp; I&apos;dad Tahfizh
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Menampilkan santri khusus halaqoh ampuan Anda ({user.halaqoh || 'Halaqoh Aktif'}).
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="hafalan-santri" className="block text-xs font-medium text-slate-700 mb-1.5">
                Nama Santri
              </label>
              <select
                id="hafalan-santri"
                required
                value={selectedSantriId}
                onChange={(e) => setSelectedSantriId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:border-emerald-700"
              >
                {halaqohSantri.length === 0 && (
                  <option value="">Tidak ada santri di halaqoh ini</option>
                )}
                {halaqohSantri.map((s) => (
                  <option key={s.idSantri} value={s.idSantri}>
                    {s.namaSantri} ({s.program || inferProgramFromText('', s.kelas, s.halaqoh)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="hafalan-tanggal" className="block text-xs font-medium text-slate-700 mb-1.5">
                Tanggal Setoran
              </label>
              <input
                id="hafalan-tanggal"
                type="date"
                required
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl font-mono text-slate-900 focus:outline-none focus:border-emerald-700"
              />
            </div>
          </div>

          {/* Jenis Setoran Segmented */}
          <div>
            <span className="block text-xs font-medium text-slate-700 mb-1.5">
              Program / Jenis Setoran
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 bg-slate-100 rounded-xl">
              {JENIS_SETORAN_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleJenisChange(opt.value)}
                  className={`py-2 px-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                    jenisSetoran === opt.value
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {isIdadMode ? (
            /* I'dad Tahfizh Fields (Iqro Jilid + Halaman Awal-Akhir) */
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
              <div className="sm:col-span-6">
                <label htmlFor="idad-jilid" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Jilid / Buku Bacaan
                </label>
                <select
                  id="idad-jilid"
                  value={jilid}
                  onChange={(e) => setJilid(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:border-emerald-700"
                >
                  {IQRO_JILID_OPTIONS.map((j) => (
                    <option key={j} value={j}>
                      {j}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="idad-hal-awal" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Halaman Awal
                </label>
                <input
                  id="idad-hal-awal"
                  type="number"
                  min={1}
                  required
                  value={halamanAwal}
                  onChange={(e) => setHalamanAwal(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl font-mono tabular-nums focus:outline-none focus:border-emerald-700"
                />
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="idad-hal-akhir" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Halaman Akhir
                </label>
                <input
                  id="idad-hal-akhir"
                  type="number"
                  min={1}
                  required
                  value={halamanAkhir}
                  onChange={(e) => setHalamanAkhir(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl font-mono tabular-nums focus:outline-none focus:border-emerald-700"
                />
              </div>
            </div>
          ) : (
            /* Reguler / Pagi / Malam / Ujian Fields */
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                <div className="sm:col-span-3">
                  <label htmlFor="hafalan-juz" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Juz (1–30)
                  </label>
                  <select
                    id="hafalan-juz"
                    value={juz}
                    onChange={(e) => setJuz(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl font-mono tabular-nums text-slate-900 focus:outline-none focus:border-emerald-700"
                  >
                    {Array.from({ length: 30 }, (_, i) => i + 1).map((num) => (
                      <option key={num} value={num}>
                        Juz {num}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-5">
                  <label htmlFor="hafalan-surat" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Awal Surat
                  </label>
                  <select
                    id="hafalan-surat"
                    value={namaSurat}
                    onChange={(e) => handleSurahChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:border-emerald-700"
                  >
                    {QURAN_SURAH_LIST.map((surah) => (
                      <option key={surah.nomor} value={surah.nama}>
                        {surah.nomor}. {surah.nama} ({surah.jumlahAyat} ayat)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="hafalan-dari" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Ayat Awal
                  </label>
                  <input
                    id="hafalan-dari"
                    type="number"
                    min={1}
                    max={selectedSurahInfo?.jumlahAyat ?? 286}
                    required
                    value={ayatDari}
                    onChange={(e) => setAyatDari(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl font-mono tabular-nums focus:outline-none focus:border-emerald-700"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="hafalan-sampai" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Ayat Akhir
                  </label>
                  <input
                    id="hafalan-sampai"
                    type="number"
                    min={1}
                    max={286}
                    required
                    value={ayatSampai}
                    onChange={(e) => setAyatSampai(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl font-mono tabular-nums focus:outline-none focus:border-emerald-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                <div className="sm:col-span-6">
                  <label htmlFor="hafalan-surat-akhir" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Akhir Surat (jika lintas surat)
                  </label>
                  <select
                    id="hafalan-surat-akhir"
                    value={suratAkhir}
                    onChange={(e) => setSuratAkhir(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:border-emerald-700"
                  >
                    {QURAN_SURAH_LIST.map((surah) => (
                      <option key={surah.nomor} value={surah.nama}>
                        {surah.nomor}. {surah.nama}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-6">
                  <label htmlFor="hafalan-halaman" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Halaman Mushaf
                  </label>
                  <input
                    id="hafalan-halaman"
                    type="text"
                    value={halaman}
                    onChange={(e) => setHalaman(e.target.value)}
                    placeholder="Contoh: 582 atau 582-583"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl font-mono focus:outline-none focus:border-emerald-700"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Nilai, Keterangan, and Predikat */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
            <div className="sm:col-span-3">
              <label htmlFor="hafalan-nilai" className="block text-xs font-medium text-slate-700 mb-1.5">
                Nilai ({isIdadMode ? 'A/B/C' : '0–100'})
              </label>
              <input
                id="hafalan-nilai"
                type="text"
                value={nilai}
                onChange={(e) => setNilai(e.target.value)}
                placeholder={isIdadMode ? 'A' : '95'}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl font-mono text-slate-900 focus:outline-none focus:border-emerald-700"
              />
            </div>

            <div className="sm:col-span-4">
              <label htmlFor="hafalan-keterangan" className="block text-xs font-medium text-slate-700 mb-1.5">
                Keterangan Rapor
              </label>
              <select
                id="hafalan-keterangan"
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:border-emerald-700"
              >
                <option value="Disetorkan">Disetorkan</option>
                <option value="Diujikan">Diujikan</option>
                <option value="Mengulang">Mengulang</option>
              </select>
            </div>

            <div className="sm:col-span-12">
              <span className="block text-xs font-medium text-slate-700 mb-1.5">Predikat Penilaian</span>
              <div className="flex flex-wrap gap-1.5">
                {PREDIKAT_OPTIONS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPredikat(p)}
                    className={`px-3 py-2 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap cursor-pointer ${
                      predikat === p
                        ? 'bg-emerald-700 border-emerald-700 text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="hafalan-catatan" className="block text-xs font-medium text-slate-700 mb-1.5">
              Catatan Musyrif
            </label>
            <textarea
              id="hafalan-catatan"
              rows={2}
              value={catatanMusyrif}
              onChange={(e) => setCatatanMusyrif(e.target.value)}
              placeholder={
                isIdadMode
                  ? "Contoh: Bacaan Iqro lancar, perhatikan makhroj huruf"
                  : "Contoh: Lancar, perhatikan panjang mad thabi'i pada ayat 14"
              }
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-700"
            />
          </div>

          {feedback && (
            <div
              className={`p-4 rounded-xl border text-xs space-y-3 ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              <p className="font-medium">{feedback.text}</p>
              <div className="flex flex-wrap gap-2">
                {feedback.savedRecord && (
                  <button
                    type="button"
                    onClick={() => setShowReportModal(true)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-emerald-700 bg-white hover:bg-emerald-100 text-emerald-900 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Kartu Laporan Tahfidz</span>
                  </button>
                )}
                {feedback.waHref && (
                  <a
                    href={feedback.waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      setWaSentClicked(true);
                      if (feedback.idSetoran) {
                        onMarkWaSent(feedback.idSetoran).catch(() => {});
                      }
                    }}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-medium transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      {waSentClicked
                        ? 'Kirim Ulang Laporan Hafalan ke WA Wali'
                        : 'Kirim Laporan Hafalan ke WA Wali'}
                    </span>
                  </a>
                )}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || halaqohSantri.length === 0}
            className="w-full py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Check className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{submitting ? 'Menyimpan Setoran...' : 'Simpan Setoran'}</span>
          </button>
        </form>
      </section>

      {/* Right: Latest Setoran Feed for Context */}
      <section className="xl:col-span-5 bg-white border border-slate-200 rounded-2xl overflow-hidden h-fit">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Riwayat Setoran Terbaru Halaqoh
          </h3>
        </div>
        {recentHafalan.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Belum ada setoran yang tercatat untuk halaqoh ini.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentHafalan.slice(0, 7).map((item) => {
              const itemIsIdad = item.jenisSetoran === "I'dad Tahfizh";
              return (
                <div key={item.idSetoran} className="px-5 py-3.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{item.namaSantri}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {itemIsIdad
                        ? `I'dad Tahfizh · ${item.jilid || item.namaSurat} (Hal. ${item.halamanAwal ?? item.ayatDari}–${item.halamanAkhir ?? item.ayatSampai})`
                        : `${item.jenisSetoran} · Juz ${item.juz} · QS. ${item.namaSurat} (${item.ayatDari}–${item.ayatSampai})`}
                    </p>
                    {item.catatanMusyrif && (
                      <p className="text-xs text-slate-600 mt-1 line-clamp-1">
                        {item.catatanMusyrif}
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-xs font-medium text-emerald-700 block">
                      {item.predikat}
                    </span>
                    {item.nilai !== undefined && item.nilai !== '' && (
                      <span className="text-[11px] font-mono text-slate-500">
                        Nilai: {item.nilai}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {showReportModal && feedback?.savedRecord && (
        <LaporanTahfidzModal
          subtitle={`Ananda ${feedback.savedRecord.namaSantri} · ${feedback.savedRecord.halaqoh}`}
          items={[feedback.savedRecord]}
          onClose={() => setShowReportModal(false)}
          onMarkWaSent={onMarkWaSent}
        />
      )}
    </div>
  );
}
