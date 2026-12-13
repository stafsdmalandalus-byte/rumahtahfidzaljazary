import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  FileSignature,
  Link2,
  Loader2,
  MessageCircle,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { GAS_EXTENSION_SCRIPT } from '../data/gasExtensionSnippet';
import { DEFAULT_GAS_URL, getGasUrl } from '../services/gasApi';
import type { LembagaSignatures, TemplateWA } from '../types/rtaj';
import { fileToSignaturePngDataUrl } from '../utils/format';

interface AdminTemplateWaViewProps {
  templates: TemplateWA[];
  signatures: LembagaSignatures;
  halaqohList?: string[];
  musyrifList?: string[];
  onSaveTemplates: (templates: TemplateWA[]) => Promise<void>;
  onSaveSignatures: (signatures: LembagaSignatures) => Promise<void>;
}

const DEFAULT_TEMPLATES: TemplateWA[] = [
  {
    idTemplate: 'kwitansi_infaq',
    kode: 'kwitansi_infaq',
    nama: 'Kwitansi Pembayaran Infaq (Approved)',
    isi: "Assalamu'alaikum warahmatullahi wabarakatuh Bapak/Ibu {nama_wali}.\nAlhamdulillah pembayaran infaq Ananda {nama_santri} untuk bulan {bulan} sebesar {nominal} telah kami terima dan verifikasi.\nJazakumullahu khairan katsiran.",
    keterangan: 'Placeholder: {nama_wali}, {nama_santri}, {bulan}, {nominal}, {tanggal}',
  },
  {
    idTemplate: 'pengingat_infaq',
    kode: 'pengingat_infaq',
    nama: 'Pengingat Tunggakan Infaq Bulanan',
    isi: "Assalamu'alaikum warahmatullahi wabarakatuh Bapak/Ibu {nama_wali}.\nMengingatkan dengan penuh hormat kewajiban infaq bulanan Ananda {nama_santri} untuk periode {bulan} sebesar {nominal}. Apabila sudah transfer, mohon unggah bukti melalui Portal Wali Santri RTAJ.\nJazakumullahu khairan katsiran.",
    keterangan: 'Placeholder: {nama_wali}, {nama_santri}, {bulan}, {nominal}',
  },
  {
    idTemplate: 'penolakan_infaq',
    kode: 'penolakan_infaq',
    nama: 'Notifikasi Penolakan Bukti Transfer',
    isi: "Assalamu'alaikum Bapak/Ibu {nama_wali}.\nMohon maaf konfirmasi infaq Ananda {nama_santri} bulan {bulan} belum dapat kami setujui dengan catatan: {catatan_admin}. Silakan kirim ulang bukti transfer melalui portal RTAJ.",
    keterangan: 'Placeholder: {nama_wali}, {nama_santri}, {bulan}, {catatan_admin}',
  },
  {
    idTemplate: 'laporan_hafalan',
    kode: 'laporan_hafalan',
    nama: 'Laporan Setoran Hafalan Harian',
    isi: "Assalamu'alaikum Bapak/Ibu Wali Ananda {nama_santri}.\nLaporan setoran {jenis_setoran}: Juz {juz}, QS. {surat} ayat {ayat_dari}-{ayat_sampai}, Predikat: {predikat}.\nCatatan Musyrif: {catatan_musyrif}.",
    keterangan:
      'Placeholder: {nama_santri}, {jenis_setoran}, {juz}, {surat}, {ayat_dari}, {ayat_sampai}, {predikat}, {catatan_musyrif}',
  },
];

function renderSamplePreview(templateText: string): string {
  return templateText
    .replace(/\{nama_wali\}/gi, 'Bapak Ahmad')
    .replace(/\{nama_santri\}/gi, 'Muhammad Zayd')
    .replace(/\{bulan\}/gi, 'Desember 2026')
    .replace(/\{nominal\}/gi, 'Rp150.000')
    .replace(/\{tanggal\}/gi, '12 Des 2026')
    .replace(/\{catatan_admin\}/gi, 'Foto struk terpotong, mohon unggah ulang')
    .replace(/\{jenis_setoran\}/gi, 'Ziyadah')
    .replace(/\{juz\}/gi, '30')
    .replace(/\{surat\}/gi, "An-Naba'")
    .replace(/\{ayat_dari\}/gi, '1')
    .replace(/\{ayat_sampai\}/gi, '15')
    .replace(/\{predikat\}/gi, 'Mumtaz')
    .replace(/\{catatan_musyrif\}/gi, 'Bacaan tartil dan makhraj sangat baik');
}

export function AdminTemplateWaView({
  templates,
  signatures,
  musyrifList = [],
  onSaveTemplates,
  onSaveSignatures,
}: AdminTemplateWaViewProps) {
  const [activeTab, setActiveTab] = useState<'wa' | 'ttd' | 'gas'>('wa');

  // Tab 1: Templates
  const [items, setItems] = useState<TemplateWA[]>(
    templates.length > 0 ? templates : DEFAULT_TEMPLATES,
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );
  const [previewId, setPreviewId] = useState<string | null>(null);

  // Tab 2: Signatures
  const [sigDraft, setSigDraft] = useState<LembagaSignatures>(signatures ?? {});
  const [selectedMusyrif, setSelectedMusyrif] = useState<string>(
    musyrifList[0] ?? 'Taufik Hasan Amri, B.A',
  );
  const [savingSig, setSavingSig] = useState(false);
  const [sigFeedback, setSigFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Tab 3: GAS endpoint & snippet state
  const [copiedGas, setCopiedGas] = useState(false);
  const [endpointUrl, setEndpointUrl] = useState(() => getGasUrl());
  const [endpointSaved, setEndpointSaved] = useState(false);

  useEffect(() => {
    if (templates.length > 0) {
      setItems(templates);
    }
  }, [templates]);

  useEffect(() => {
    setSigDraft(signatures ?? {});
  }, [signatures]);

  const handleFieldChange = (
    idTemplate: string,
    field: 'nama' | 'kode' | 'isi',
    val: string,
  ) => {
    setItems((prev) => prev.map((t) => (t.idTemplate === idTemplate ? { ...t, [field]: val } : t)));
  };

  const handleAddTemplate = () => {
    const newId = `custom_${Date.now()}`;
    setItems((prev) => [
      ...prev,
      {
        idTemplate: newId,
        kode: newId,
        nama: 'Template Pesan Baru',
        isi: "Assalamu'alaikum Bapak/Ibu {nama_wali}, informasi mengenai Ananda {nama_santri}: ",
        keterangan: 'Placeholder tersedia: {nama_wali}, {nama_santri}, {bulan}, {nominal}',
      },
    ]);
  };

  const handleRemoveTemplate = (idTemplate: string) => {
    setItems((prev) => prev.filter((t) => t.idTemplate !== idTemplate));
  };

  const handleResetDefault = () => {
    setItems(DEFAULT_TEMPLATES);
  };

  const handleSubmitTemplates = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await onSaveTemplates(items);
      setFeedback({ type: 'success', text: 'Pengaturan template WhatsApp berhasil disimpan.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyimpan template WhatsApp.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleUploadSignature = async (
    target: 'ketuaSignatureUrl' | 'stempelUrl' | 'keuanganSignatureUrl' | 'musyrif',
    e: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToSignaturePngDataUrl(file);
      if (target === 'musyrif') {
        const key = selectedMusyrif.trim();
        if (!key) return;
        setSigDraft((prev) => ({
          ...prev,
          musyrifSignatures: {
            ...(prev.musyrifSignatures ?? {}),
            [key]: dataUrl,
          },
        }));
      } else {
        setSigDraft((prev) => ({ ...prev, [target]: dataUrl }));
      }
      setSigFeedback(null);
    } catch (err) {
      setSigFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal memproses gambar tanda tangan.',
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveSignatures = async () => {
    setSavingSig(true);
    setSigFeedback(null);
    try {
      await onSaveSignatures(sigDraft);
      setSigFeedback({
        type: 'success',
        text: 'Tanda tangan digital & stempel resmi RTAJ berhasil disimpan untuk cetak Rapor & Kwitansi.',
      });
    } catch (err) {
      setSigFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyimpan tanda tangan digital.',
      });
    } finally {
      setSavingSig(false);
    }
  };

  const handleCopyGas = async () => {
    try {
      await navigator.clipboard.writeText(GAS_EXTENSION_SCRIPT);
      setCopiedGas(true);
      window.setTimeout(() => setCopiedGas(false), 2500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownloadGas = () => {
    const blob = new Blob([GAS_EXTENSION_SCRIPT], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Code.gs';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleSaveEndpoint = () => {
    const trimmed = endpointUrl.trim() || DEFAULT_GAS_URL;
    try {
      localStorage.setItem('rtaj_gas_url', trimmed);
      setEndpointUrl(trimmed);
      setEndpointSaved(true);
      window.setTimeout(() => setEndpointSaved(false), 2500);
    } catch {
      // Ignore storage failure
    }
  };

  const handleResetEndpoint = () => {
    setEndpointUrl(DEFAULT_GAS_URL);
    try {
      localStorage.removeItem('rtaj_gas_url');
      setEndpointSaved(true);
      window.setTimeout(() => setEndpointSaved(false), 2500);
    } catch {
      // Ignore storage failure
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      {/* Sub-Navigation Tabs */}
      <div className="bg-white border border-slate-200 rounded-2xl p-2 flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setActiveTab('wa')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
            activeTab === 'wa'
              ? 'bg-emerald-700 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <MessageCircle className="w-4 h-4" aria-hidden="true" />
          <span>Template WhatsApp</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ttd')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
            activeTab === 'ttd'
              ? 'bg-emerald-700 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <FileSignature className="w-4 h-4" aria-hidden="true" />
          <span>Tanda Tangan &amp; Stempel Digital</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('gas')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
            activeTab === 'gas'
              ? 'bg-emerald-700 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Code2 className="w-4 h-4" aria-hidden="true" />
          <span>Konfigurasi Web App &amp; Code.gs</span>
        </button>
      </div>

      {/* TAB 1: TEMPLATE WA */}
      {activeTab === 'wa' && (
        <form onSubmit={handleSubmitTemplates} className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Template Pesan WhatsApp Otomatis
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Kelola format pesan kwitansi infaq, pengingat tunggakan, penolakan bukti, dan laporan setoran.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleResetDefault}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset Default</span>
              </button>
              <button
                type="button"
                onClick={handleAddTemplate}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-medium whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tambah Template</span>
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs sm:text-sm font-medium whitespace-nowrap cursor-pointer"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>{saving ? 'Menyimpan...' : 'Simpan Semua'}</span>
              </button>
            </div>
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

          <div className="space-y-4">
            {items.map((tpl) => {
              const isPreviewOpen = previewId === tpl.idTemplate;
              const sampleText = renderSamplePreview(tpl.isi);
              return (
                <div
                  key={tpl.idTemplate}
                  className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[200px]">
                      <input
                        type="text"
                        aria-label="Nama template"
                        value={tpl.nama}
                        onChange={(e) => handleFieldChange(tpl.idTemplate, 'nama', e.target.value)}
                        className="font-display text-sm font-semibold text-slate-900 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-emerald-700 focus:outline-none py-0.5 flex-1 min-w-[220px]"
                      />
                      <span className="text-[11px] font-mono text-slate-400">{tpl.kode}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewId(isPreviewOpen ? null : tpl.idTemplate)}
                        className="text-xs font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer"
                      >
                        {isPreviewOpen ? 'Tutup Pratinjau' : 'Pratinjau Pesan'}
                      </button>
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveTemplate(tpl.idTemplate)}
                          aria-label={`Hapus template ${tpl.nama}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <textarea
                    id={`tpl-${tpl.idTemplate}`}
                    rows={4}
                    value={tpl.isi}
                    onChange={(e) => handleFieldChange(tpl.idTemplate, 'isi', e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:bg-white focus:border-emerald-700 leading-relaxed"
                  />

                  {tpl.keterangan && <p className="text-xs text-slate-500">{tpl.keterangan}</p>}

                  {isPreviewOpen && (
                    <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-2.5">
                      <p className="text-[11px] font-semibold text-emerald-900">
                        Simulasi Tampilan WhatsApp
                      </p>
                      <p className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
                        {sampleText}
                      </p>
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(sampleText)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-xs font-medium"
                      >
                        <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Uji Buka di WhatsApp</span>
                      </a>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </form>
      )}

      {/* TAB 2: TANDA TANGAN & STEMPEL DIGITAL */}
      {activeTab === 'ttd' && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Tanda Tangan Digital &amp; Stempel Resmi RTAJ
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Unggah file PNG transparan (atau JPG) agar otomatis terpasang rapi di cetakan Rapor Akhir Tahun A4 dan Kwitansi Infaq.
              </p>
            </div>
            <button
              type="button"
              disabled={savingSig}
              onClick={handleSaveSignatures}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              {savingSig ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>{savingSig ? 'Menyimpan...' : 'Simpan TTD & Stempel'}</span>
            </button>
          </div>

          {sigFeedback && (
            <div
              className={`p-3.5 rounded-xl border text-xs ${
                sigFeedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {sigFeedback.text}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Ketua RTAJ */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-900">TTD Ketua Rumah Tahfizh</p>
                  <p className="text-xs text-slate-500">Tampil di bagian Mengetahui Rapor A4</p>
                </div>
                {sigDraft.ketuaSignatureUrl && (
                  <button
                    type="button"
                    onClick={() => setSigDraft((p) => ({ ...p, ketuaSignatureUrl: '' }))}
                    className="text-xs text-rose-600 hover:underline cursor-pointer"
                  >
                    Hapus
                  </button>
                )}
              </div>
              <div className="h-28 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center overflow-hidden p-2">
                {sigDraft.ketuaSignatureUrl ? (
                  <img
                    src={sigDraft.ketuaSignatureUrl}
                    alt="Tanda tangan Ketua RTAJ"
                    className="max-h-24 object-contain"
                  />
                ) : (
                  <span className="text-xs text-slate-400">Belum ada gambar TTD Ketua</span>
                )}
              </div>
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                <span>Pilih Gambar TTD Ketua</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleUploadSignature('ketuaSignatureUrl', e)}
                  className="sr-only"
                />
              </label>
            </div>

            {/* Stempel Resmi */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Stempel Resmi RTAJ</p>
                  <p className="text-xs text-slate-500">Tampil di Rapor &amp; Kwitansi Pembayaran</p>
                </div>
                {sigDraft.stempelUrl && (
                  <button
                    type="button"
                    onClick={() => setSigDraft((p) => ({ ...p, stempelUrl: '' }))}
                    className="text-xs text-rose-600 hover:underline cursor-pointer"
                  >
                    Hapus
                  </button>
                )}
              </div>
              <div className="h-28 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center overflow-hidden p-2">
                {sigDraft.stempelUrl ? (
                  <img
                    src={sigDraft.stempelUrl}
                    alt="Stempel Resmi RTAJ"
                    className="max-h-24 object-contain"
                  />
                ) : (
                  <span className="text-xs text-slate-400">Belum ada gambar Stempel</span>
                )}
              </div>
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                <span>Pilih Gambar Stempel</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleUploadSignature('stempelUrl', e)}
                  className="sr-only"
                />
              </label>
            </div>

            {/* Bagian Keuangan */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-900">TTD Bagian Keuangan</p>
                  <p className="text-xs text-slate-500">Tampil pada Kwitansi Pembayaran Infaq</p>
                </div>
                {sigDraft.keuanganSignatureUrl && (
                  <button
                    type="button"
                    onClick={() => setSigDraft((p) => ({ ...p, keuanganSignatureUrl: '' }))}
                    className="text-xs text-rose-600 hover:underline cursor-pointer"
                  >
                    Hapus
                  </button>
                )}
              </div>
              <div className="h-28 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center overflow-hidden p-2">
                {sigDraft.keuanganSignatureUrl ? (
                  <img
                    src={sigDraft.keuanganSignatureUrl}
                    alt="TTD Bagian Keuangan"
                    className="max-h-24 object-contain"
                  />
                ) : (
                  <span className="text-xs text-slate-400">Belum ada gambar TTD Keuangan</span>
                )}
              </div>
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                <span>Pilih Gambar TTD Keuangan</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleUploadSignature('keuanganSignatureUrl', e)}
                  className="sr-only"
                />
              </label>
            </div>

            {/* Musyrif Per Nama */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">TTD Musyrif Halqoh (Per Nama)</p>
                <p className="text-xs text-slate-500">
                  Pilih atau ketik nama musyrif sesuai di rapor santri
                </p>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  list="rtaj-musyrif-sig-list"
                  value={selectedMusyrif}
                  onChange={(e) => setSelectedMusyrif(e.target.value)}
                  placeholder="Nama Musyrif..."
                  className="flex-1 px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-700"
                />
                <datalist id="rtaj-musyrif-sig-list">
                  {musyrifList.map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
                {sigDraft.musyrifSignatures?.[selectedMusyrif.trim()] && (
                  <button
                    type="button"
                    onClick={() =>
                      setSigDraft((p) => {
                        const next = { ...(p.musyrifSignatures ?? {}) };
                        delete next[selectedMusyrif.trim()];
                        return { ...p, musyrifSignatures: next };
                      })
                    }
                    className="text-xs text-rose-600 hover:underline px-2 cursor-pointer"
                  >
                    Hapus
                  </button>
                )}
              </div>
              <div className="h-24 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center overflow-hidden p-2">
                {sigDraft.musyrifSignatures?.[selectedMusyrif.trim()] ? (
                  <img
                    src={sigDraft.musyrifSignatures[selectedMusyrif.trim()]}
                    alt={`TTD ${selectedMusyrif}`}
                    className="max-h-20 object-contain"
                  />
                ) : (
                  <span className="text-xs text-slate-400">
                    Belum ada TTD untuk {selectedMusyrif || 'musyrif ini'}
                  </span>
                )}
              </div>
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                <span>Unggah TTD {selectedMusyrif || 'Musyrif'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleUploadSignature('musyrif', e)}
                  className="sr-only"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: KONFIGURASI URL & SKRIP BACKEND GOOGLE APPS SCRIPT */}
      {activeTab === 'gas' && (
        <div className="space-y-5">
          {/* URL Web App GAS */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0 text-emerald-700">
                <Link2 className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Konfigurasi URL Web App Google Apps Script
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Hubungkan portal ke deployment Web App GAS Spreadsheet lembaga Anda.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="admin-gas-url-input" className="block text-xs font-medium text-slate-700">
                URL Deployment Google Apps Script
              </label>
              <input
                id="admin-gas-url-input"
                type="url"
                value={endpointUrl}
                onChange={(e) => setEndpointUrl(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:bg-white focus:border-emerald-700"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleResetEndpoint}
                className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset Default</span>
              </button>
              <button
                type="button"
                onClick={handleSaveEndpoint}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-xl bg-slate-900 text-white hover:bg-slate-800 cursor-pointer whitespace-nowrap"
              >
                {endpointSaved ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
                <span>{endpointSaved ? 'URL Tersimpan' : 'Simpan URL GAS'}</span>
              </button>
            </div>
          </div>

          {/* Code.gs Terpadu */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Kode Lengkap Google Apps Script (Code.gs Terpadu)
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Versi lengkap &amp; siap pakai: mencakup Login 3 Role, Infaq Multi-Bulan, Verifikasi + Drive, Kas, Setoran Hafalan &amp; I&apos;dad, Presensi, Jadwal Halaqoh, Rapor, serta TTD Digital.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleDownloadGas}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                  <span>Unduh Code.gs</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyGas}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
                >
                  {copiedGas ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedGas ? 'Kode Lengkap Tersalin!' : 'Salin Semua Code.gs'}</span>
                </button>
              </div>
            </div>

            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-xs text-emerald-950 space-y-1.5">
              <p className="font-semibold">Cara Pemasangan (100% Pengganti Code.gs Lama):</p>
              <ol className="list-decimal list-inside space-y-1">
                <li>
                  Buka editor Apps Script Spreadsheet Anda, pilih semua isi <code className="font-mono">Code.gs</code> lama lalu ganti seluruhnya dengan kode di bawah ini.
                </li>
                <li>
                  Klik <strong>Simpan (Ctrl+S)</strong>, lalu klik <strong>Deploy → Manage deployments → Edit (ikon pensil) → New version → Deploy</strong>.
                </li>
                <li>
                  <strong>Otomatisasi Sheet Users:</strong> Begitu <code className="font-mono">Code.gs</code> disimpan, input/edit santri dari aplikasi maupun langsung di tab <code className="font-mono">Santri</code> Google Sheets otomatis memunculkan &amp; memperbarui akun di sheet <code className="font-mono">Users</code> (lewat trigger <code className="font-mono">onEdit</code>). Opsional: jalankan fungsi <code className="font-mono">aktifkanAutoSyncTrigger</code> sekali di editor Apps Script jika ingin sinkronisasi saat sisip/hapus baris massal.
                </li>
                <li>
                  Semua sheet (<code className="font-mono">Santri</code>, <code className="font-mono">Users</code>, <code className="font-mono">Konfirmasi_Infaq</code>, <code className="font-mono">Transaksi_Kas</code>, <code className="font-mono">Setoran_Hafalan</code>, <code className="font-mono">Template_WA</code>, <code className="font-mono">Presensi</code>, <code className="font-mono">Jadwal_Halaqoh</code>, <code className="font-mono">Raport_Meta</code>, <code className="font-mono">Signatures</code>) &amp; folder Google Drive otomatis dibuat/disesuaikan dengan cache batch cepat.
                </li>
              </ol>
            </div>

            <pre className="p-4 rounded-xl bg-slate-950 text-emerald-100 text-[11.5px] font-mono overflow-x-auto max-h-[460px] leading-relaxed">
              <code>{GAS_EXTENSION_SCRIPT}</code>
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
