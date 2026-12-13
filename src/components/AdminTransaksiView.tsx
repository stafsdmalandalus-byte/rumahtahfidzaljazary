import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Download, FileText, Loader2, MessageCircle, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { METODE_TRANSFER_OPTIONS } from '../data/quranSurah';
import type { JenisKas, Santri, TransaksiKas } from '../types/rtaj';
import { downloadCsv, formatRupiah, formatTanggalId } from '../utils/format';
import { KwitansiModal, type KwitansiData } from './KwitansiModal';
import {
  getDefaultBulanInfaq,
  MultiBulanSelector,
  parseBulanInfaqList,
} from './MultiBulanSelector';
import { StatusTag } from './StatusTag';

interface AdminTransaksiViewProps {
  santriList: Santri[];
  transaksiList: TransaksiKas[];
  prefillData?: {
    idSantri: string;
    months: string[];
    key: number;
  };
  onSubmitTransaksi: (payload: {
    tanggal: string;
    jenis: JenisKas;
    kategori: string;
    idSantri?: string;
    namaSantri?: string;
    bulanInfaq?: string;
    nominal: number;
    metode: string;
    keterangan: string;
  }) => Promise<{ waLink?: string; idTransaksi?: string; message?: string }>;
  onUpdateTransaksi: (payload: {
    idTransaksi: string;
    tanggal: string;
    jenis: JenisKas;
    kategori: string;
    idSantri?: string;
    namaSantri?: string;
    bulanInfaq?: string;
    nominal: number;
    metode: string;
    keterangan: string;
  }) => Promise<void>;
  onDeleteTransaksi: (idTransaksi: string) => Promise<void>;
  onMarkWaSent: (idTransaksi: string) => Promise<void>;
}

const KATEGORI_PEMASUKAN = ['Infaq Bulanan Santri', 'Infaq / Donasi Umum', 'Pendaftaran Santri', 'Lainnya'];
const KATEGORI_PENGELUARAN = ['Kafalah Musyrif', 'Operasional Rumah Tahfizh', 'Sarana & Mushaf', 'Listrik & Air', 'Penyesuaian Kas Periode Lalu', 'Lainnya'];

export function AdminTransaksiView({
  santriList,
  transaksiList,
  prefillData,
  onSubmitTransaksi,
  onUpdateTransaksi,
  onDeleteTransaksi,
  onMarkWaSent,
}: AdminTransaksiViewProps) {
  const today = new Date().toISOString().slice(0, 10);
  const defaultBulan = getDefaultBulanInfaq();
  const [tanggal, setTanggal] = useState(today);
  const [jenis, setJenis] = useState<JenisKas>('Pemasukan');
  const [kategori, setKategori] = useState(KATEGORI_PEMASUKAN[0]);
  const [selectedSantriId, setSelectedSantriId] = useState('');
  const [bulanInfaq, setBulanInfaq] = useState(defaultBulan);
  const [nominal, setNominal] = useState('');
  const [metode, setMetode] = useState(METODE_TRANSFER_OPTIONS[0]);
  const [keterangan, setKeterangan] = useState('');
  const [isHistoricalNoSaldo, setIsHistoricalNoSaldo] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
    waLink?: string;
    idTransaksi?: string;
    kwitansi?: KwitansiData;
  } | null>(null);
  const [waClicked, setWaClicked] = useState(false);
  const [activeKwitansi, setActiveKwitansi] = useState<{
    data: KwitansiData;
    idTransaksi?: string;
  } | null>(null);

  const [filterJenis, setFilterJenis] = useState<'Semua' | JenisKas>('Semua');
  const [searchQuery, setSearchQuery] = useState('');

  // Edit & Delete state
  const [editTarget, setEditTarget] = useState<TransaksiKas | null>(null);
  const [editForm, setEditForm] = useState({
    tanggal: today,
    jenis: 'Pemasukan' as JenisKas,
    kategori: KATEGORI_PEMASUKAN[0],
    idSantri: '',
    bulanInfaq: defaultBulan,
    nominal: '',
    metode: METODE_TRANSFER_OPTIONS[0],
    keterangan: '',
  });
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<TransaksiKas | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  // Sync prefill when navigating from Matriks Tunggakan Infaq
  useEffect(() => {
    if (!prefillData) return;
    setJenis('Pemasukan');
    setKategori(KATEGORI_PEMASUKAN[0]);
    setSelectedSantriId(prefillData.idSantri);
    const months = prefillData.months.length > 0 ? prefillData.months : [defaultBulan];
    setBulanInfaq(months.join(', '));
    const santri = santriList.find((s) => s.idSantri === prefillData.idSantri);
    if (santri && santri.nominalInfaq > 0) {
      setNominal(String(santri.nominalInfaq * months.length));
    }
    setFeedback(null);
  }, [prefillData?.key]);

  const handleJenisChange = (newJenis: JenisKas) => {
    setJenis(newJenis);
    setKategori(newJenis === 'Pemasukan' ? KATEGORI_PEMASUKAN[0] : KATEGORI_PENGELUARAN[0]);
    if (newJenis === 'Pengeluaran') {
      setSelectedSantriId('');
      setIsHistoricalNoSaldo(false);
    }
  };

  const handleSantriSelect = (id: string) => {
    setSelectedSantriId(id);
    const santri = santriList.find((s) => s.idSantri === id);
    const monthCount = Math.max(1, parseBulanInfaqList(bulanInfaq).length);
    if (santri && santri.nominalInfaq > 0) {
      setNominal(String(santri.nominalInfaq * monthCount));
    }
  };

  const handleBulanInfaqChange = (formatted: string, months: string[]) => {
    setBulanInfaq(formatted);
    if (selectedSantriId) {
      const santri = santriList.find((s) => s.idSantri === selectedSantriId);
      if (santri && santri.nominalInfaq > 0 && months.length > 0) {
        setNominal(String(santri.nominalInfaq * months.length));
      }
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setWaClicked(false);

    const isInfaqBulanan = jenis === 'Pemasukan' && kategori.includes('Infaq Bulanan');
    const selectedMonths = parseBulanInfaqList(bulanInfaq);
    if (isInfaqBulanan && selectedMonths.length === 0) {
      setFeedback({ type: 'error', text: 'Pilih minimal 1 bulan infaq terlebih dahulu.' });
      return;
    }

    const nominalNum = Number(nominal);
    if (!Number.isFinite(nominalNum) || nominalNum <= 0) {
      setFeedback({ type: 'error', text: 'Nominal transaksi harus lebih dari 0.' });
      return;
    }

    const santri = santriList.find((s) => s.idSantri === selectedSantriId);
    const ketFinal =
      keterangan.trim() ||
      (santri
        ? `${isHistoricalNoSaldo ? '[Histori Periode Lalu] ' : ''}Pembayaran ${kategori} - ${santri.namaSantri} (${bulanInfaq})`
        : kategori);

    setIsSubmitting(true);
    try {
      const res = await onSubmitTransaksi({
        tanggal,
        jenis,
        kategori,
        idSantri: santri?.idSantri,
        namaSantri: santri?.namaSantri,
        bulanInfaq: jenis === 'Pemasukan' && kategori.includes('Infaq') ? bulanInfaq : undefined,
        nominal: nominalNum,
        metode,
        keterangan: ketFinal,
      });

      if (isInfaqBulanan && isHistoricalNoSaldo) {
        await onSubmitTransaksi({
          tanggal,
          jenis: 'Pengeluaran',
          kategori: 'Penyesuaian Kas Periode Lalu',
          idSantri: santri?.idSantri,
          namaSantri: santri?.namaSantri,
          nominal: nominalNum,
          metode,
          keterangan: `Penyeimbang histori infaq lama (sudah terpakai) - ${santri?.namaSantri || 'Santri'} (${bulanInfaq})`,
        });
      }

      setFeedback({
        type: 'success',
        text: isHistoricalNoSaldo
          ? `Histori infaq (${selectedMonths.length} bulan) & penyeimbang kas berhasil dicatat. Matriks lunas diperbarui tanpa mengubah saldo kas saat ini.`
          : res.message || 'Transaksi kas berhasil dicatat.',
        waLink: res.waLink,
        idTransaksi: res.idTransaksi,
        kwitansi:
          jenis === 'Pemasukan'
            ? {
                nomor: res.idTransaksi || `TRX-${Date.now()}`,
                tanggal,
                namaSantri: santri?.namaSantri || 'Donatur / Umum',
                halaqoh: santri?.halaqoh,
                namaWali: santri?.namaWali,
                bulanInfaq: kategori.includes('Infaq Bulanan') ? bulanInfaq : undefined,
                metode,
                nominal: nominalNum,
                keterangan: ketFinal,
                status: 'LUNAS / DITERIMA',
                waLink: res.waLink,
              }
            : undefined,
      });
      setNominal('');
      setKeterangan('');
      setIsHistoricalNoSaldo(false);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyimpan transaksi kas.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const openEditModal = (trx: TransaksiKas) => {
    setEditTarget(trx);
    setEditForm({
      tanggal: trx.tanggal ? trx.tanggal.slice(0, 10) : today,
      jenis: trx.jenis,
      kategori: trx.kategori,
      idSantri: trx.idSantri || '',
      bulanInfaq: trx.bulanInfaq || defaultBulan,
      nominal: String(trx.nominal),
      metode: trx.metode || METODE_TRANSFER_OPTIONS[0],
      keterangan: trx.keterangan || '',
    });
    setEditError(null);
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    if (
      editForm.jenis === 'Pemasukan' &&
      editForm.kategori.includes('Infaq Bulanan') &&
      parseBulanInfaqList(editForm.bulanInfaq).length === 0
    ) {
      setEditError('Pilih minimal 1 bulan infaq.');
      return;
    }
    const nominalNum = Number(editForm.nominal);
    if (!Number.isFinite(nominalNum) || nominalNum <= 0) {
      setEditError('Nominal transaksi harus lebih dari 0.');
      return;
    }
    const santri = santriList.find((s) => s.idSantri === editForm.idSantri);
    setEditSaving(true);
    setEditError(null);
    try {
      await onUpdateTransaksi({
        idTransaksi: editTarget.idTransaksi,
        tanggal: editForm.tanggal,
        jenis: editForm.jenis,
        kategori: editForm.kategori,
        idSantri: santri?.idSantri || editForm.idSantri || undefined,
        namaSantri: santri?.namaSantri || editTarget.namaSantri,
        bulanInfaq:
          editForm.jenis === 'Pemasukan' && editForm.kategori.includes('Infaq')
            ? editForm.bulanInfaq
            : undefined,
        nominal: nominalNum,
        metode: editForm.metode,
        keterangan: editForm.keterangan.trim(),
      });
      setEditTarget(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Gagal memperbarui transaksi kas.');
    } finally {
      setEditSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setListError(null);
    try {
      await onDeleteTransaksi(deleteTarget.idTransaksi);
      setDeleteTarget(null);
    } catch (err) {
      setListError(err instanceof Error ? err.message : 'Gagal menghapus transaksi kas.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const filteredTransaksi = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transaksiList.filter((item) => {
      if (filterJenis !== 'Semua' && item.jenis !== filterJenis) return false;
      if (!q) return true;
      return (
        item.kategori.toLowerCase().includes(q) ||
        item.keterangan.toLowerCase().includes(q) ||
        (item.namaSantri || '').toLowerCase().includes(q) ||
        (item.bulanInfaq || '').toLowerCase().includes(q) ||
        item.idTransaksi.toLowerCase().includes(q)
      );
    });
  }, [transaksiList, filterJenis, searchQuery]);

  const filteredSummary = useMemo(() => {
    let masuk = 0;
    let keluar = 0;
    filteredTransaksi.forEach((t) => {
      if (t.jenis === 'Pemasukan') masuk += t.nominal;
      else keluar += t.nominal;
    });
    return { masuk, keluar, net: masuk - keluar };
  }, [filteredTransaksi]);

  const handleExportCsv = () => {
    downloadCsv(
      `rtaj-mutasi-kas-${filterJenis.toLowerCase()}.csv`,
      ['ID Transaksi', 'Tanggal', 'Jenis', 'Kategori', 'Santri', 'Bulan', 'Metode', 'Nominal', 'Keterangan'],
      filteredTransaksi.map((t) => [
        t.idTransaksi,
        t.tanggal,
        t.jenis,
        t.kategori,
        t.namaSantri || '',
        t.bulanInfaq || '',
        t.metode,
        t.nominal,
        t.keterangan,
      ]),
    );
  };

  const kategoriOptions = jenis === 'Pemasukan' ? KATEGORI_PEMASUKAN : KATEGORI_PENGELUARAN;
  const editKategoriOptions =
    editForm.jenis === 'Pemasukan' ? KATEGORI_PEMASUKAN : KATEGORI_PENGELUARAN;

  const selectedSantriObj = santriList.find((s) => s.idSantri === selectedSantriId);
  const selectedMonthCount = parseBulanInfaqList(bulanInfaq).length;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Left: Input Transaksi Kas Form */}
      <section className="xl:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 h-fit">
        <h2 className="font-display text-base font-semibold text-slate-900">
          Catat Transaksi Kas Baru
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Input pemasukan infaq (single/rapel multi-bulan), histori infaq lama, atau pengeluaran lembaga.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Jenis Segmented Toggle */}
          <div>
            <span className="block text-xs font-medium text-slate-700 mb-1.5">
              Jenis Transaksi
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
              {(['Pemasukan', 'Pengeluaran'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleJenisChange(opt)}
                  className={`py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                    jenis === opt
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="kas-tanggal" className="block text-xs font-medium text-slate-700 mb-1.5">
                Tanggal
              </label>
              <input
                id="kas-tanggal"
                type="date"
                required
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:border-emerald-700 font-mono"
              />
            </div>

            <div>
              <label htmlFor="kas-kategori" className="block text-xs font-medium text-slate-700 mb-1.5">
                Kategori
              </label>
              <select
                id="kas-kategori"
                value={kategori}
                onChange={(e) => setKategori(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:border-emerald-700"
              >
                {kategoriOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {jenis === 'Pemasukan' && kategori.includes('Infaq Bulanan') && (
            <div className="space-y-4">
              <div>
                <label htmlFor="kas-santri" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Pilih Santri
                </label>
                <select
                  id="kas-santri"
                  value={selectedSantriId}
                  onChange={(e) => handleSantriSelect(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:border-emerald-700"
                >
                  <option value="">-- Pilih Santri --</option>
                  {santriList.map((s) => (
                    <option key={s.idSantri} value={s.idSantri}>
                      {s.namaSantri} ({s.halaqoh})
                    </option>
                  ))}
                </select>
              </div>

              <MultiBulanSelector
                id="kas-bulan"
                value={bulanInfaq}
                onChange={handleBulanInfaqChange}
                helperText={
                  selectedSantriObj && selectedSantriObj.nominalInfaq > 0 && selectedMonthCount > 0
                    ? `Otomatis terhitung ${selectedMonthCount} bln × ${formatRupiah(selectedSantriObj.nominalInfaq)} = ${formatRupiah(selectedSantriObj.nominalInfaq * selectedMonthCount)}`
                    : undefined
                }
              />

              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-amber-200 bg-amber-50/70 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isHistoricalNoSaldo}
                  onChange={(e) => setIsHistoricalNoSaldo(e.target.checked)}
                  className="mt-0.5 rounded border-amber-400 text-emerald-700 focus:ring-emerald-700"
                />
                <span className="text-xs text-amber-950 leading-relaxed">
                  <strong>Catat histori infaq yang sudah-sudah (saldo kas tetap):</strong> Matriks lunas santri tetap tercatat untuk bulan terpilih, sambil otomatis membuat penyeimbang pengeluaran periode lalu agar saldo kas aktif sekarang tidak bertambah ganda.
                </span>
              </label>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="kas-nominal" className="block text-xs font-medium text-slate-700 mb-1.5">
                Nominal Total (Rp)
              </label>
              <input
                id="kas-nominal"
                type="number"
                min={1000}
                step={500}
                required
                value={nominal}
                onChange={(e) => setNominal(e.target.value)}
                placeholder="150000"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:border-emerald-700 font-mono tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="kas-metode" className="block text-xs font-medium text-slate-700 mb-1.5">
                Metode Pembayaran
              </label>
              <select
                id="kas-metode"
                value={metode}
                onChange={(e) => setMetode(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:border-emerald-700"
              >
                {METODE_TRANSFER_OPTIONS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="kas-keterangan" className="block text-xs font-medium text-slate-700 mb-1.5">
              Keterangan / Catatan
            </label>
            <textarea
              id="kas-keterangan"
              rows={2}
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              placeholder="Contoh: Pembayaran rapel infaq melalui kantor RTAJ"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-700"
            />
          </div>

          {feedback && (
            <div
              className={`p-3.5 rounded-xl border text-xs space-y-2.5 ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              <p>{feedback.text}</p>
              <div className="flex flex-col sm:flex-row gap-2">
                {feedback.kwitansi && (
                  <button
                    type="button"
                    onClick={() =>
                      setActiveKwitansi({
                        data: feedback.kwitansi!,
                        idTransaksi: feedback.idTransaksi,
                      })
                    }
                    className="inline-flex items-center justify-center gap-1.5 flex-1 py-2 px-3 rounded-lg border border-emerald-700 bg-white hover:bg-emerald-100 text-emerald-900 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Lihat Kwitansi</span>
                  </button>
                )}
                {feedback.waLink && (
                  <a
                    href={feedback.waLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      setWaClicked(true);
                      if (feedback.idTransaksi) {
                        onMarkWaSent(feedback.idTransaksi).catch(() => {});
                      }
                    }}
                    className="inline-flex items-center justify-center gap-2 flex-1 py-2 px-3 rounded-lg bg-green-600 hover:bg-green-700 text-white text-xs font-medium transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      {waClicked ? 'Kirim Ulang Kwitansi WA' : 'Kirim Kwitansi via WhatsApp'}
                    </span>
                  </a>
                )}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Plus className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{isSubmitting ? 'Menyimpan Transaksi...' : 'Simpan Transaksi Kas'}</span>
          </button>
        </form>
      </section>

      {/* Right: Ledger History */}
      <section className="xl:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
        <div className="p-4 sm:p-5 border-b border-slate-200 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit">
              {(['Semua', 'Pemasukan', 'Pengeluaran'] as const).map((j) => (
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
                  placeholder="Cari uraian / santri..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-700"
                />
              </div>

              <button
                type="button"
                disabled={filteredTransaksi.length === 0}
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-medium text-slate-700 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                <span>CSV</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-600 pt-1">
            <span>
              Masuk:{' '}
              <strong className="font-mono tabular-nums text-emerald-700">
                {formatRupiah(filteredSummary.masuk)}
              </strong>
            </span>
            <span>
              Keluar:{' '}
              <strong className="font-mono tabular-nums text-rose-700">
                {formatRupiah(filteredSummary.keluar)}
              </strong>
            </span>
            <span>
              Selisih:{' '}
              <strong className="font-mono tabular-nums text-slate-900">
                {formatRupiah(filteredSummary.net)}
              </strong>
            </span>
          </div>

          {listError && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {listError}
            </div>
          )}
        </div>

        {filteredTransaksi.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Belum ada riwayat transaksi kas yang sesuai filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500 bg-slate-50/80">
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Kategori &amp; Keterangan</th>
                  <th className="py-3 px-4">Jenis</th>
                  <th className="py-3 px-4 text-right">Nominal</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredTransaksi.map((trx) => (
                  <tr key={trx.idTransaksi} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {formatTanggalId(trx.tanggal)}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900 text-xs sm:text-sm">
                        {trx.kategori}
                        {trx.namaSantri ? ` · ${trx.namaSantri}` : ''}
                      </p>
                      <p className="text-xs text-slate-500 truncate max-w-[230px]">
                        {trx.keterangan} · {trx.metode}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <StatusTag status={trx.jenis} />
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                        trx.jenis === 'Pemasukan' ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {trx.jenis === 'Pemasukan' ? '+' : '-'}
                      {formatRupiah(trx.nominal)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {trx.jenis === 'Pemasukan' && (
                          <button
                            type="button"
                            onClick={() =>
                              setActiveKwitansi({
                                idTransaksi: trx.idTransaksi,
                                data: {
                                  nomor: trx.idTransaksi,
                                  tanggal: trx.tanggal,
                                  namaSantri: trx.namaSantri || 'Donatur / Umum',
                                  bulanInfaq: trx.bulanInfaq,
                                  metode: trx.metode,
                                  nominal: trx.nominal,
                                  keterangan: trx.keterangan,
                                  status: 'LUNAS / DITERIMA',
                                  waLink: trx.waLink,
                                  waSent: trx.waSent,
                                },
                              })
                            }
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium whitespace-nowrap cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                            <span>Kwitansi</span>
                          </button>
                        )}
                        {trx.waLink && (
                          <a
                            href={trx.waLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => onMarkWaSent(trx.idTransaksi)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-green-600 hover:bg-green-700 text-white text-xs font-medium whitespace-nowrap"
                          >
                            <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{trx.waSent ? 'Terkirim' : 'WA'}</span>
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditModal(trx)}
                          aria-label={`Edit transaksi ${trx.idTransaksi}`}
                          className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(trx)}
                          aria-label={`Hapus transaksi ${trx.idTransaksi}`}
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

      {activeKwitansi && (
        <KwitansiModal
          data={activeKwitansi.data}
          onClose={() => setActiveKwitansi(null)}
          onMarkWaSent={
            activeKwitansi.idTransaksi
              ? () => onMarkWaSent(activeKwitansi.idTransaksi!)
              : undefined
          }
        />
      )}

      {/* Edit Transaksi Modal */}
      {editTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Edit Transaksi Kas
                </h3>
                <p className="text-xs font-mono text-slate-400">{editTarget.idTransaksi}</p>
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

              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
                {(['Pemasukan', 'Pengeluaran'] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() =>
                      setEditForm((p) => ({
                        ...p,
                        jenis: opt,
                        kategori:
                          opt === 'Pemasukan' ? KATEGORI_PEMASUKAN[0] : KATEGORI_PENGELUARAN[0],
                      }))
                    }
                    className={`py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                      editForm.jenis === opt
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>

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
                  <label className="block text-xs font-medium text-slate-700 mb-1">Kategori</label>
                  <select
                    value={editForm.kategori}
                    onChange={(e) => setEditForm((p) => ({ ...p, kategori: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-emerald-700"
                  >
                    {!editKategoriOptions.includes(editForm.kategori) && editForm.kategori && (
                      <option value={editForm.kategori}>{editForm.kategori}</option>
                    )}
                    {editKategoriOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {editForm.jenis === 'Pemasukan' && editForm.kategori.includes('Infaq Bulanan') && (
                <div className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Santri</label>
                    <select
                      value={editForm.idSantri}
                      onChange={(e) => setEditForm((p) => ({ ...p, idSantri: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-emerald-700"
                    >
                      <option value="">-- Pilih Santri --</option>
                      {santriList.map((s) => (
                        <option key={s.idSantri} value={s.idSantri}>
                          {s.namaSantri}
                        </option>
                      ))}
                    </select>
                  </div>

                  <MultiBulanSelector
                    value={editForm.bulanInfaq}
                    onChange={(formatted) => setEditForm((p) => ({ ...p, bulanInfaq: formatted }))}
                  />
                </div>
              )}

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
                    value={editForm.nominal}
                    onChange={(e) => setEditForm((p) => ({ ...p, nominal: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl font-mono tabular-nums focus:outline-none focus:border-emerald-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Metode</label>
                  <select
                    value={editForm.metode}
                    onChange={(e) => setEditForm((p) => ({ ...p, metode: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-emerald-700"
                  >
                    {!METODE_TRANSFER_OPTIONS.includes(editForm.metode) && editForm.metode && (
                      <option value={editForm.metode}>{editForm.metode}</option>
                    )}
                    {METODE_TRANSFER_OPTIONS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Keterangan</label>
                <textarea
                  rows={2}
                  value={editForm.keterangan}
                  onChange={(e) => setEditForm((p) => ({ ...p, keterangan: e.target.value }))}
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

      {/* Delete Transaksi Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-xl">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Hapus Transaksi Kas?
            </h3>
            <p className="text-sm text-slate-600">
              Transaksi <strong>{deleteTarget.kategori}</strong> sebesar{' '}
              <strong className="font-mono">{formatRupiah(deleteTarget.nominal)}</strong> akan
              dihapus permanen dari buku kas.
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
