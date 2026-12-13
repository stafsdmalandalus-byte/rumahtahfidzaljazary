import { DEFAULT_JADWAL_KBM } from '../data/quranSurah';
import type {
  GasResponse,
  JadwalHalaqoh,
  JenisKas,
  JenisSetoran,
  KasSummary,
  KonfirmasiInfaq,
  KonfirmasiStatus,
  LembagaSignatures,
  PortalBundle,
  PredikatHafalan,
  PresensiSantri,
  RaportMeta,
  Santri,
  SetoranHafalan,
  StatusJadwal,
  StatusPresensi,
  SyncRolesResult,
  TemplateWA,
  TransaksiKas,
  UserRole,
  UserSession,
} from '../types/rtaj';
import { extractDrivePreviewUrl, inferProgramFromText, parseNominal } from '../utils/format';

export const DEFAULT_GAS_URL =
  'https://script.google.com/macros/s/AKfycbxcz984Df_903fsBIOtMni4qhE10XD6IujhMQnsxevvKHAxIVrrr5EdbbUkAZJvyRRi/exec';

export function getGasUrl(): string {
  try {
    const custom = localStorage.getItem('rtaj_gas_url');
    if (custom && custom.startsWith('https://script.google.com/')) {
      return custom;
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_GAS_URL;
}

const SESSION_CREDS_KEY = 'rtaj_session_creds_v1';
const BUNDLE_CACHE_KEY = 'rtaj_bundle_cache_v1';
const UI_STATE_KEY = 'rtaj_ui_state_v1';
const SAVED_ACCOUNTS_KEY = 'rtaj_saved_accounts_v1';

export interface SavedAccountHint {
  username: string;
  password: string;
  nama: string;
  role: UserRole;
  lastUsedAt: string;
}

export interface PersistedSession {
  credentials: { username: string; password: string };
  bundle: PortalBundle;
  activeMenu?: string;
  selectedSantriId?: string;
  gasUrl?: string;
}

function leanBundleForCache(bundle: PortalBundle): PortalBundle {
  const leanMusyrif: Record<string, string> = {};
  if (bundle.signatures.musyrifSignatures) {
    for (const [k, v] of Object.entries(bundle.signatures.musyrifSignatures)) {
      if (v && v.length < 40000) {
        leanMusyrif[k] = v;
      }
    }
  }
  const leanSignatures: LembagaSignatures = {
    ...bundle.signatures,
    ketuaSignatureUrl:
      bundle.signatures.ketuaSignatureUrl && bundle.signatures.ketuaSignatureUrl.length < 40000
        ? bundle.signatures.ketuaSignatureUrl
        : undefined,
    stempelUrl:
      bundle.signatures.stempelUrl && bundle.signatures.stempelUrl.length < 40000
        ? bundle.signatures.stempelUrl
        : undefined,
    keuanganSignatureUrl:
      bundle.signatures.keuanganSignatureUrl && bundle.signatures.keuanganSignatureUrl.length < 40000
        ? bundle.signatures.keuanganSignatureUrl
        : undefined,
    musyrifSignatures: leanMusyrif,
  };
  return { ...bundle, signatures: leanSignatures };
}

export function savePersistedSession(params: {
  credentials: { username: string; password: string };
  bundle: PortalBundle;
  activeMenu?: string;
  selectedSantriId?: string;
  remember?: boolean;
}): void {
  try {
    if (params.remember !== false) {
      localStorage.setItem(
        SESSION_CREDS_KEY,
        JSON.stringify({ ...params.credentials, gasUrl: getGasUrl() }),
      );
      localStorage.setItem(BUNDLE_CACHE_KEY, JSON.stringify(leanBundleForCache(params.bundle)));
      localStorage.setItem(
        UI_STATE_KEY,
        JSON.stringify({
          activeMenu: params.activeMenu,
          selectedSantriId: params.selectedSantriId,
        }),
      );

      // Simpan daftar akun disarankan (hingga 4 akun terakhir)
      const prev = getSavedAccountHints();
      const nextEntry: SavedAccountHint = {
        username: params.credentials.username,
        password: params.credentials.password,
        nama: params.bundle.user.nama,
        role: params.bundle.user.role,
        lastUsedAt: new Date().toISOString(),
      };
      const filtered = prev.filter(
        (a) => a.username.toLowerCase() !== nextEntry.username.toLowerCase(),
      );
      localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify([nextEntry, ...filtered].slice(0, 4)));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function updatePersistedBundleCache(bundle: PortalBundle): void {
  try {
    if (!localStorage.getItem(SESSION_CREDS_KEY)) return;
    localStorage.setItem(BUNDLE_CACHE_KEY, JSON.stringify(leanBundleForCache(bundle)));
  } catch {
    // Ignore storage quota errors
  }
}

export function updatePersistedUiState(activeMenu: string, selectedSantriId: string): void {
  try {
    if (!localStorage.getItem(SESSION_CREDS_KEY)) return;
    localStorage.setItem(UI_STATE_KEY, JSON.stringify({ activeMenu, selectedSantriId }));
  } catch {
    // Ignore storage errors
  }
}

export function loadPersistedSession(): PersistedSession | null {
  try {
    const credsRaw = localStorage.getItem(SESSION_CREDS_KEY);
    const bundleRaw = localStorage.getItem(BUNDLE_CACHE_KEY);
    if (!credsRaw || !bundleRaw) return null;
    const credentials = JSON.parse(credsRaw) as {
      username?: string;
      password?: string;
      gasUrl?: string;
    };
    if (credentials.gasUrl && credentials.gasUrl !== getGasUrl()) {
      return null;
    }
    const bundle = JSON.parse(bundleRaw) as PortalBundle;
    if (!credentials?.username || !credentials?.password || !bundle?.user) return null;
    const uiRaw = localStorage.getItem(UI_STATE_KEY);
    const ui = uiRaw ? (JSON.parse(uiRaw) as { activeMenu?: string; selectedSantriId?: string }) : {};
    return {
      credentials: { username: credentials.username, password: credentials.password },
      bundle,
      activeMenu: ui.activeMenu,
      selectedSantriId: ui.selectedSantriId,
      gasUrl: credentials.gasUrl,
    };
  } catch {
    return null;
  }
}

export function clearPersistedSession(): void {
  try {
    localStorage.removeItem(SESSION_CREDS_KEY);
    localStorage.removeItem(BUNDLE_CACHE_KEY);
    localStorage.removeItem(UI_STATE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function getSavedAccountHints(): SavedAccountHint[] {
  try {
    const raw = localStorage.getItem(SAVED_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedAccountHint[]) : [];
  } catch {
    return [];
  }
}

export function removeSavedAccountHint(username: string): SavedAccountHint[] {
  try {
    const next = getSavedAccountHints().filter(
      (a) => a.username.toLowerCase() !== username.toLowerCase(),
    );
    localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}

type RawRecord = Record<string, unknown>;

function pick<T = string>(obj: RawRecord | undefined, keys: string[], fallback?: T): T {
  if (!obj) return fallback as T;
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '') {
      return obj[k] as T;
    }
  }
  // Case-insensitive & underscore-stripped fallback
  const lowered = new Map<string, unknown>();
  for (const [k, v] of Object.entries(obj)) {
    lowered.set(k.toLowerCase().replace(/[\s_-]/g, ''), v);
  }
  for (const k of keys) {
    const found = lowered.get(k.toLowerCase().replace(/[\s_-]/g, ''));
    if (found !== undefined && found !== null && found !== '') {
      return found as T;
    }
  }
  return fallback as T;
}

function toNum(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return fallback;
    if (/rp|idr|[.,]\d{3}\b/i.test(trimmed)) {
      return parseNominal(trimmed, fallback);
    }
    const cleaned = trimmed.replace(/[^\d.-]/g, '');
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

function normalizeDobClient(raw: unknown): string {
  const s = String(raw ?? '').trim().replace(/^'/, '');
  if (!s) return '';
  if (/^\d{7}$/.test(s)) return `0${s}`;
  return s;
}

function toBool(val: unknown): boolean {
  if (typeof val === 'boolean') return val;
  const s = String(val ?? '').trim().toLowerCase();
  return s === 'true' || s === 'ya' || s === 'yes' || s === '1' || s === 'terkirim' || s === 'sent';
}

function normalizeRole(rawRole: unknown): UserRole {
  const s = String(rawRole ?? '').trim().toLowerCase();
  if (s === 'admin' || s === 'administrator') return 'Admin';
  if (s === 'pengajar' || s === 'musyrif' || s === 'ustadz' || s === 'guru') return 'Pengajar';
  return 'Wali_Santri';
}

function normalizeSantri(raw: RawRecord, idx: number): Santri {
  const halaqoh = String(pick(raw, ['halaqoh', 'Halaqoh', 'kelompok', 'kelasHalaqoh'], '-')).trim() || '-';
  const kelas = String(pick(raw, ['kelas', 'Kelas', 'jenjang'], '')).trim();
  const explicitProgram = String(pick(raw, ['program', 'Program', 'programTahfizh'], '')).trim();
  const normalizedProgram = inferProgramFromText(explicitProgram, kelas, halaqoh);
  return {
    idSantri: String(pick(raw, ['idSantri', 'ID_Santri', 'id', 'kodeSantri'], `STR-${idx + 1}`)).trim(),
    namaSantri: String(pick(raw, ['namaSantri', 'Nama_Santri', 'nama', 'Nama'], 'Santri')).trim(),
    halaqoh,
    musyrif: String(pick(raw, ['musyrif', 'Musyrif', 'pengajar', 'Pengajar', 'ustadz'], '-')).trim() || '-',
    namaWali: String(pick(raw, ['namaWali', 'Nama_Wali', 'wali', 'Wali'], '-')).trim() || '-',
    noWaWali: String(pick(raw, ['noWaWali', 'No_WA', 'noWa', 'no_wa', 'waWali', 'telepon'], '')).trim().replace(/^'/, ''),
    tanggalLahir: normalizeDobClient(pick(raw, ['tanggalLahir', 'Tanggal_Lahir', 'tglLahir', 'dob'], '')),
    nominalInfaq: parseNominal(pick(raw, ['nominalInfaq', 'Nominal_Infaq', 'infaqBulanan', 'nominal', 'spp'], 0), 0),
    statusAktif: String(pick(raw, ['statusAktif', 'Status_Aktif', 'status', 'Status'], 'Aktif')).trim() || 'Aktif',
    kelas: kelas || normalizedProgram,
    program: explicitProgram && !/idad|pagi|malam|reguler/i.test(explicitProgram) ? explicitProgram : normalizedProgram,
    catatan: String(pick(raw, ['catatan', 'Catatan', 'keterangan'], '')).trim(),
  };
}

function normalizeKonfirmasiStatus(raw: unknown): KonfirmasiStatus {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === 'approved' || s === 'disetujui' || s === 'setuju' || s === 'lunas' || s === 'verified') {
    return 'Approved';
  }
  if (s === 'rejected' || s === 'ditolak' || s === 'tolak') {
    return 'Rejected';
  }
  return 'Pending';
}

function normalizeKonfirmasi(raw: RawRecord, idx: number): KonfirmasiInfaq {
  const buktiUrl = String(pick(raw, ['buktiUrl', 'Bukti_URL', 'urlBukti', 'linkBukti', 'fileUrl'], ''));
  const rawPreview = String(
    pick(raw, ['previewImageUrl', 'Preview_Image_URL', 'previewUrl', 'thumbnailUrl'], ''),
  );
  const previewImageUrl = rawPreview || extractDrivePreviewUrl(buktiUrl);

  return {
    idKonfirmasi: String(
      pick(raw, ['idKonfirmasi', 'ID_Konfirmasi', 'id', 'kodeKonfirmasi'], `KNF-${idx + 1}`),
    ),
    tanggalSubmit: String(
      pick(raw, ['tanggalSubmit', 'Tanggal_Submit', 'tanggal', 'Timestamp', 'createdAt'], ''),
    ),
    idSantri: String(pick(raw, ['idSantri', 'ID_Santri'], '')),
    namaSantri: String(pick(raw, ['namaSantri', 'Nama_Santri', 'santri'], '-')),
    halaqoh: String(pick(raw, ['halaqoh', 'Halaqoh'], '-')),
    namaWali: String(pick(raw, ['namaWali', 'Nama_Wali', 'wali'], '-')),
    noWa: String(pick(raw, ['noWa', 'No_WA', 'noWaWali', 'telepon'], '')),
    bulanInfaq: String(pick(raw, ['bulanInfaq', 'Bulan_Infaq', 'bulan', 'periode'], '-')),
    metodeTransfer: String(pick(raw, ['metodeTransfer', 'Metode_Transfer', 'metode', 'bank'], '-')),
    nominal: toNum(pick(raw, ['nominal', 'Nominal', 'jumlah', 'Jumlah'], 0)),
    catatanWali: String(pick(raw, ['catatanWali', 'Catatan_Wali', 'catatan', 'keterangan'], '')),
    buktiUrl,
    previewImageUrl,
    status: normalizeKonfirmasiStatus(pick(raw, ['status', 'Status', 'statusVerifikasi'], 'Pending')),
    catatanAdmin: String(pick(raw, ['catatanAdmin', 'Catatan_Admin', 'alasanTolak'], '')),
    waSent: toBool(pick(raw, ['waSent', 'WA_Sent', 'statusWa', 'kwitansiTerkirim'], false)),
    waLink: String(pick(raw, ['waLink', 'WA_Link', 'linkWa', 'kwitansiLink'], '')),
    verifiedAt: String(pick(raw, ['verifiedAt', 'Tanggal_Verifikasi'], '')),
    verifiedBy: String(pick(raw, ['verifiedBy', 'Admin_Verifikator'], '')),
  };
}

function normalizeDateYmd(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  if (/^\d{4}-\d{2}-\d{2}T/.test(s) && s.endsWith('Z')) {
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jakarta',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(d);
      if (/^\d{4}-\d{2}-\d{2}$/.test(parts)) return parts;
    }
  }
  return s;
}

function normalizeTransaksi(raw: RawRecord, idx: number): TransaksiKas {
  const jenisRaw = String(pick(raw, ['jenis', 'Jenis', 'tipe', 'Tipe'], 'Pemasukan')).toLowerCase();
  const jenis: JenisKas =
    jenisRaw.includes('keluar') || jenisRaw === 'expense' || jenisRaw === 'kredit'
      ? 'Pengeluaran'
      : 'Pemasukan';

  return {
    idTransaksi: String(pick(raw, ['idTransaksi', 'ID_Transaksi', 'id', 'kode'], `TRX-${idx + 1}`)),
    tanggal: normalizeDateYmd(pick(raw, ['tanggal', 'Tanggal', 'Timestamp', 'createdAt'], '')),
    jenis,
    kategori: String(pick(raw, ['kategori', 'Kategori', 'pos'], jenis === 'Pemasukan' ? 'Infaq Bulanan' : 'Operasional')),
    idSantri: String(pick(raw, ['idSantri', 'ID_Santri'], '')),
    namaSantri: String(pick(raw, ['namaSantri', 'Nama_Santri'], '')),
    bulanInfaq: String(pick(raw, ['bulanInfaq', 'Bulan_Infaq', 'bulan'], '')),
    nominal: toNum(pick(raw, ['nominal', 'Nominal', 'jumlah', 'Jumlah'], 0)),
    keterangan: String(pick(raw, ['keterangan', 'Keterangan', 'uraian', 'deskripsi'], '-')),
    metode: String(pick(raw, ['metode', 'Metode', 'metodeTransfer'], 'Tunai')),
    noWa: String(pick(raw, ['noWa', 'No_WA', 'noWaWali'], '')),
    waLink: String(pick(raw, ['waLink', 'WA_Link'], '')),
    waSent: toBool(pick(raw, ['waSent', 'WA_Sent'], false)),
    petugas: String(pick(raw, ['petugas', 'Petugas', 'admin'], '')),
  };
}

function normalizePredikat(raw: unknown): PredikatHafalan {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s.includes('mumtaz')) return 'Mumtaz';
  if (s.includes('jayyid jiddan')) return 'Jayyid Jiddan';
  if (s.includes('jayyid')) return 'Jayyid';
  if (s.includes('maqbul')) return 'Maqbul';
  if (s.includes('ulang')) return 'Mengulang';
  return 'Jayyid';
}

function normalizeHafalan(raw: RawRecord, idx: number): SetoranHafalan {
  const jenisRaw = String(pick(raw, ['jenisSetoran', 'Jenis_Setoran', 'jenis', 'tipe'], 'Ziyadah')).toLowerCase();
  let jenisSetoran: JenisSetoran = 'Ziyadah';
  if (jenisRaw.includes('muraja')) jenisSetoran = 'Murajaah';
  else if (jenisRaw.includes('idad') || jenisRaw.includes("i'dad") || jenisRaw.includes('iqro')) {
    jenisSetoran = "I'dad Tahfizh";
  } else if (jenisRaw.includes('ujian') || jenisRaw.includes('tasmi')) {
    jenisSetoran = 'Ujian';
  }

  const namaSurat = String(pick(raw, ['namaSurat', 'Nama_Surat', 'surat', 'Surat', 'jilid', 'Jilid'], '-'));
  const rawJilid = String(pick(raw, ['jilid', 'Jilid'], '')).trim();
  const cleanJilid = rawJilid && rawJilid !== '-' ? rawJilid : '';
  const jilid = cleanJilid || (jenisSetoran === "I'dad Tahfizh" ? namaSurat : '');
  const ayatDari = toNum(pick(raw, ['ayatDari', 'Ayat_Dari', 'dariAyat', 'halamanAwal', 'Halaman_Awal'], 1), 1);
  const ayatSampai = toNum(pick(raw, ['ayatSampai', 'Ayat_Sampai', 'sampaiAyat', 'halamanAkhir', 'Halaman_Akhir'], 1), 1);
  const nilaiRaw = pick(raw, ['nilai', 'Nilai', 'skor', 'Skor'], '');

  return {
    idSetoran: String(pick(raw, ['idSetoran', 'ID_Setoran', 'id'], `HFL-${idx + 1}`)).trim(),
    tanggal: normalizeDateYmd(pick(raw, ['tanggal', 'Tanggal', 'Timestamp', 'createdAt'], '')),
    idSantri: String(pick(raw, ['idSantri', 'ID_Santri'], '')).trim(),
    namaSantri: String(pick(raw, ['namaSantri', 'Nama_Santri', 'santri'], '-')).trim(),
    halaqoh: String(pick(raw, ['halaqoh', 'Halaqoh'], '-')).trim(),
    musyrif: String(pick(raw, ['musyrif', 'Musyrif', 'pengajar'], '-')).trim(),
    jenisSetoran,
    juz: toNum(pick(raw, ['juz', 'Juz'], 30), 30),
    namaSurat: namaSurat.trim(),
    suratAkhir: String(pick(raw, ['suratAkhir', 'Surat_Akhir', 'akhirSurat'], namaSurat)).trim(),
    ayatDari,
    ayatSampai,
    halaman: String(pick(raw, ['halaman', 'Halaman', 'hal'], '-')).trim(),
    program: (() => {
      const p = String(pick(raw, ['program', 'Program'], '')).trim();
      return p ? (/idad|pagi|malam|reguler/i.test(p) ? inferProgramFromText(p) : p) : '';
    })(),
    jilid,
    halamanAwal: toNum(pick(raw, ['halamanAwal', 'Halaman_Awal'], ayatDari), ayatDari),
    halamanAkhir: toNum(pick(raw, ['halamanAkhir', 'Halaman_Akhir'], ayatSampai), ayatSampai),
    nilai: nilaiRaw,
    keterangan: String(pick(raw, ['keterangan', 'Keterangan'], jenisSetoran === 'Ujian' ? 'Diujikan' : 'Disetorkan')).trim(),
    predikat: normalizePredikat(pick(raw, ['predikat', 'Predikat', 'nilaiPredikat'], 'Jayyid')),
    catatanMusyrif: String(pick(raw, ['catatanMusyrif', 'Catatan_Musyrif', 'catatan'], '')).trim(),
    noWaWali: String(pick(raw, ['noWaWali', 'No_WA', 'noWa'], '')).trim().replace(/^'/, ''),
    waLink: String(pick(raw, ['waLink', 'WA_Link'], '')).trim(),
    waSent: toBool(pick(raw, ['waSent', 'WA_Sent'], false)),
  };
}

function normalizeStatusPresensi(raw: unknown): StatusPresensi {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === 'sakit' || s === 's') return 'Sakit';
  if (s === 'izin' || s === 'i') return 'Izin';
  if (s === 'alpa' || s === 'alpha' || s === 'a' || s.includes('tanpa')) return 'Alpa';
  return 'Hadir';
}

function normalizePresensi(raw: RawRecord, idx: number): PresensiSantri {
  const rawProg = String(pick(raw, ['program', 'Program'], '')).trim();
  return {
    idPresensi: String(pick(raw, ['idPresensi', 'ID_Presensi', 'id'], `PRS-${idx + 1}`)).trim(),
    tanggal: normalizeDateYmd(pick(raw, ['tanggal', 'Tanggal', 'Timestamp'], '')),
    idSantri: String(pick(raw, ['idSantri', 'ID_Santri'], '')).trim(),
    namaSantri: String(pick(raw, ['namaSantri', 'Nama_Santri', 'santri'], '-')).trim(),
    halaqoh: String(pick(raw, ['halaqoh', 'Halaqoh'], '-')).trim(),
    program: rawProg ? (/idad|pagi|malam|reguler/i.test(rawProg) ? inferProgramFromText(rawProg) : rawProg) : '',
    musyrif: String(pick(raw, ['musyrif', 'Musyrif', 'pengajar'], '-')).trim(),
    status: normalizeStatusPresensi(pick(raw, ['status', 'Status', 'kehadiran'], 'Hadir')),
    jpl: toNum(pick(raw, ['jpl', 'JPL', 'jamPelajaran'], 1), 1),
    catatan: String(pick(raw, ['catatan', 'Catatan', 'keterangan'], '')).trim(),
  };
}

function normalizeStatusJadwal(raw: unknown): StatusJadwal {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s.includes('libur')) return 'Libur';
  if (s.includes('ubah') || s.includes('ganti') || s.includes('pindah')) return 'Perubahan Jadwal';
  return 'Aktif';
}

function normalizeJadwal(raw: RawRecord, idx: number): JadwalHalaqoh {
  return {
    idJadwal: String(pick(raw, ['idJadwal', 'ID_Jadwal', 'id'], `JDW-${idx + 1}`)),
    program: String(pick(raw, ['program', 'Program'], 'Tahfizh Reguler')),
    halaqoh: String(pick(raw, ['halaqoh', 'Halaqoh'], 'Semua Halaqoh')),
    musyrif: String(pick(raw, ['musyrif', 'Musyrif', 'pengajar'], '-')),
    hari: String(pick(raw, ['hari', 'Hari'], '-')),
    jamMulai: String(pick(raw, ['jamMulai', 'Jam_Mulai', 'mulai'], '')),
    jamSelesai: String(pick(raw, ['jamSelesai', 'Jam_Selesai', 'selesai'], '')),
    status: normalizeStatusJadwal(pick(raw, ['status', 'Status'], 'Aktif')),
    catatanPerubahan: String(pick(raw, ['catatanPerubahan', 'Catatan_Perubahan', 'catatan'], '')),
    updatedAt: String(pick(raw, ['updatedAt', 'Updated_At'], '')),
  };
}

function normalizeRaport(raw: RawRecord): RaportMeta {
  return {
    idSantri: String(pick(raw, ['idSantri', 'ID_Santri'], '')),
    tahunPelajaranHijri: String(pick(raw, ['tahunPelajaranHijri', 'Tahun_Hijri'], '1446 - 1447 H')),
    tahunPelajaranMasehi: String(pick(raw, ['tahunPelajaranMasehi', 'Tahun_Masehi'], '2025 - 2026 M')),
    programLabel: String(pick(raw, ['programLabel', 'Program'], '')),
    jumlahCapaian: String(pick(raw, ['jumlahCapaian', 'Jumlah_Capaian'], '')),
    keputusan: String(pick(raw, ['keputusan', 'Keputusan'], 'Lulus')),
    kedisiplinan: String(pick(raw, ['kedisiplinan', 'Kedisiplinan'], 'B')),
    catatan: String(pick(raw, ['catatan', 'Catatan'], '')),
    tanggalHijri: String(pick(raw, ['tanggalHijri', 'Tanggal_Hijri'], '07 Muharram 1448 H')),
    tanggalMasehi: String(pick(raw, ['tanggalMasehi', 'Tanggal_Masehi'], '19 Juni 2026 M')),
    ketuaNama: String(pick(raw, ['ketuaNama', 'Ketua'], 'Taufik Hasan Amri, B.A')),
    musyrifNama: String(pick(raw, ['musyrifNama', 'Musyrif'], '')),
    sakitJplOverride:
      raw.sakitJplOverride !== undefined && raw.sakitJplOverride !== '' && raw.sakitJplOverride !== null
        ? toNum(raw.sakitJplOverride)
        : undefined,
    izinJplOverride:
      raw.izinJplOverride !== undefined && raw.izinJplOverride !== '' && raw.izinJplOverride !== null
        ? toNum(raw.izinJplOverride)
        : undefined,
    alpaJplOverride:
      raw.alpaJplOverride !== undefined && raw.alpaJplOverride !== '' && raw.alpaJplOverride !== null
        ? toNum(raw.alpaJplOverride)
        : undefined,
  };
}

const LOCAL_PRESENSI_KEY = 'rtaj_local_presensi_v1';
const LOCAL_JADWAL_KEY = 'rtaj_local_jadwal_v1';
const LOCAL_RAPORT_KEY = 'rtaj_local_raport_v1';
const LOCAL_SIGNATURES_KEY = 'rtaj_local_signatures_v1';

function readLocalList<T>(key: string, fallback: T[]): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalList<T>(key: string, items: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

function readLocalObject<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as T)
      : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalObject<T>(key: string, obj: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(obj));
  } catch {
    // Ignore storage quota errors
  }
}

function normalizeTemplates(rawInput: unknown): TemplateWA[] {
  if (Array.isArray(rawInput)) {
    return rawInput.map((item, idx) => {
      const r = (item ?? {}) as RawRecord;
      return {
        idTemplate: String(pick(r, ['idTemplate', 'ID_Template', 'id', 'kode'], `TPL-${idx + 1}`)),
        kode: String(pick(r, ['kode', 'Kode', 'key', 'idTemplate'], `template_${idx + 1}`)),
        nama: String(pick(r, ['nama', 'Nama', 'judul', 'label'], `Template ${idx + 1}`)),
        isi: String(pick(r, ['isi', 'Isi', 'template', 'pesan', 'content'], '')),
        keterangan: String(pick(r, ['keterangan', 'Keterangan', 'variabel'], '')),
      };
    });
  }
  if (rawInput && typeof rawInput === 'object') {
    return Object.entries(rawInput as RawRecord).map(([key, value], idx) => ({
      idTemplate: key,
      kode: key,
      nama: key
        .replace(/([A-Z])/g, ' $1')
        .replace(/[_-]/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase())
        .trim(),
      isi: typeof value === 'string' ? value : JSON.stringify(value ?? ''),
      keterangan: `Variabel template untuk ${key}`,
    }));
  }
  return [];
}

export function normalizePortalBundle(res: RawRecord, fallbackUser?: UserSession): PortalBundle {
  const dataObj = (res.data && typeof res.data === 'object' ? res.data : res) as RawRecord;
  const userObj = (res.user && typeof res.user === 'object'
    ? res.user
    : dataObj.user && typeof dataObj.user === 'object'
      ? dataObj.user
      : dataObj) as RawRecord;

  const role = normalizeRole(pick(userObj, ['role', 'Role', 'hakAkses'], fallbackUser?.role ?? 'Wali_Santri'));

  const rawSantri =
    (pick(dataObj, ['santriList', 'santri', 'dataSantri', 'allSantri', 'siswa'], []) as unknown[]) || [];
  const rawUserDaftarAnak = pick(userObj, ['daftarAnak', 'childrenList', 'anakSaya'], null as unknown[] | null);
  const rawDataChildren =
    (pick(dataObj, ['daftarAnak', 'childrenList', 'children', 'anakSaya', 'anak', 'santriWali'], []) as unknown[]) || [];
  const rawChildren =
    Array.isArray(rawUserDaftarAnak) && rawUserDaftarAnak.length > 0 ? rawUserDaftarAnak : rawDataChildren;

  const rawKonfirmasi =
    (pick(dataObj, ['konfirmasiList', 'konfirmasi', 'konfirmasiInfaq', 'verifikasiInfaq', 'riwayatInfaq'], []) as unknown[]) || [];
  const rawTransaksi =
    (pick(dataObj, ['transaksiList', 'transaksi', 'transaksiKas', 'kas', 'riwayatKas'], []) as unknown[]) || [];
  const rawHafalan =
    (pick(dataObj, ['hafalanList', 'hafalan', 'setoranHafalan', 'setoran', 'rekapHafalan'], []) as unknown[]) || [];
  const rawTemplates = pick(dataObj, ['templates', 'templateWa', 'templateWA', 'waTemplates', 'pengaturanWa'], []);

  const santriList = Array.isArray(rawSantri) ? rawSantri.map((r, i) => normalizeSantri((r ?? {}) as RawRecord, i)) : [];
  const childrenListRaw = Array.isArray(rawChildren)
    ? rawChildren.map((r, i) => normalizeSantri((r ?? {}) as RawRecord, i))
    : [];
  const childrenList =
    childrenListRaw.length > 0
      ? childrenListRaw
      : role === 'Wali_Santri'
        ? santriList.length > 0
          ? santriList
          : fallbackUser?.daftarAnak ?? []
        : [];

  const rawActiveSantriId = String(
    pick(userObj, ['activeSantriId', 'Active_Santri_ID'], '') ||
      pick(dataObj, ['activeSantriId', 'Active_Santri_ID'], '') ||
      fallbackUser?.activeSantriId ||
      '',
  );
  const activeSantriId =
    rawActiveSantriId && childrenList.some((c) => c.idSantri === rawActiveSantriId)
      ? rawActiveSantriId
      : childrenList[0]?.idSantri ?? '';

  const user: UserSession = {
    idUser: String(pick(userObj, ['idUser', 'ID_User', 'id', 'username', 'noWa'], fallbackUser?.idUser ?? '')),
    username: String(pick(userObj, ['username', 'Username', 'noWa', 'No_WA'], fallbackUser?.username ?? '')),
    nama: String(pick(userObj, ['nama', 'Nama', 'namaLengkap', 'Nama_Wali', 'displayName'], fallbackUser?.nama ?? 'Pengguna RTAJ')),
    role,
    noWa: String(pick(userObj, ['noWa', 'No_WA', 'noWaWali', 'telepon'], fallbackUser?.noWa ?? '')),
    halaqoh: String(pick(userObj, ['halaqoh', 'Halaqoh', 'halaqohAmpuan'], fallbackUser?.halaqoh ?? '')),
    daftarAnak: childrenList,
    activeSantriId,
  };

  const konfirmasiList = Array.isArray(rawKonfirmasi)
    ? rawKonfirmasi.map((r, i) => normalizeKonfirmasi((r ?? {}) as RawRecord, i))
    : [];
  const transaksiList = Array.isArray(rawTransaksi)
    ? rawTransaksi.map((r, i) => normalizeTransaksi((r ?? {}) as RawRecord, i))
    : [];
  const hafalanList = Array.isArray(rawHafalan)
    ? rawHafalan.map((r, i) => normalizeHafalan((r ?? {}) as RawRecord, i))
    : [];
  const rawPresensi =
    (pick(dataObj, ['presensiList', 'presensi', 'absensi', 'rekapPresensi'], null) as unknown[] | null);
  const rawJadwal =
    (pick(dataObj, ['jadwalList', 'jadwal', 'jadwalHalaqoh', 'jadwalKbm'], null) as unknown[] | null);
  const rawRaport =
    (pick(dataObj, ['raportList', 'raport', 'raporList'], null) as unknown[] | null);

  const presensiList: PresensiSantri[] = Array.isArray(rawPresensi)
    ? rawPresensi.map((r, i) => normalizePresensi((r ?? {}) as RawRecord, i))
    : readLocalList<PresensiSantri>(LOCAL_PRESENSI_KEY, []);

  const jadwalFromServer = Array.isArray(rawJadwal)
    ? rawJadwal.map((r, i) => normalizeJadwal((r ?? {}) as RawRecord, i))
    : null;
  const jadwalList: JadwalHalaqoh[] =
    jadwalFromServer && jadwalFromServer.length > 0
      ? jadwalFromServer
      : readLocalList<JadwalHalaqoh>(LOCAL_JADWAL_KEY, DEFAULT_JADWAL_KBM);

  const raportList: RaportMeta[] = Array.isArray(rawRaport)
    ? rawRaport.map((r) => normalizeRaport((r ?? {}) as RawRecord))
    : readLocalList<RaportMeta>(LOCAL_RAPORT_KEY, []);

  const rawSignatures = pick(dataObj, ['signatures', 'tandaTangan', 'lembagaSignatures'], null as RawRecord | null);
  const localSignatures = readLocalObject<LembagaSignatures>(LOCAL_SIGNATURES_KEY, {});
  const signatures: LembagaSignatures =
    rawSignatures && typeof rawSignatures === 'object'
      ? {
          ketuaSignatureUrl: String(
            pick(rawSignatures, ['ketuaSignatureUrl', 'ttdKetua'], localSignatures.ketuaSignatureUrl ?? ''),
          ),
          stempelUrl: String(
            pick(rawSignatures, ['stempelUrl', 'stempel'], localSignatures.stempelUrl ?? ''),
          ),
          keuanganSignatureUrl: String(
            pick(rawSignatures, ['keuanganSignatureUrl', 'ttdKeuangan'], localSignatures.keuanganSignatureUrl ?? ''),
          ),
          musyrifSignatures:
            (rawSignatures.musyrifSignatures as Record<string, string>) ||
            localSignatures.musyrifSignatures ||
            {},
          updatedAt: String(pick(rawSignatures, ['updatedAt'], '')),
        }
      : localSignatures;

  const templates = normalizeTemplates(rawTemplates);

  const summaryRaw = (pick(dataObj, ['summary', 'ringkasan', 'ringkasanKas', 'kasSummary'], {}) || {}) as RawRecord;

  const totalPemasukanCalc = transaksiList
    .filter((t) => t.jenis === 'Pemasukan')
    .reduce((acc, t) => acc + t.nominal, 0);
  const totalPengeluaranCalc = transaksiList
    .filter((t) => t.jenis === 'Pengeluaran')
    .reduce((acc, t) => acc + t.nominal, 0);
  const pendingCalc = konfirmasiList.filter((k) => k.status === 'Pending').length;

  const totalPemasukan = toNum(pick(summaryRaw, ['totalPemasukan', 'pemasukan', 'totalMasuk'], totalPemasukanCalc));
  const totalPengeluaran = toNum(pick(summaryRaw, ['totalPengeluaran', 'pengeluaran', 'totalKeluar'], totalPengeluaranCalc));
  const saldoAkhir = toNum(
    pick(summaryRaw, ['saldoAkhir', 'saldo', 'saldoKas'], totalPemasukan - totalPengeluaran),
  );

  const summary: KasSummary = {
    saldoAkhir,
    totalPemasukan,
    totalPengeluaran,
    pemasukanBulanIni: toNum(pick(summaryRaw, ['pemasukanBulanIni', 'masukBulanIni'], totalPemasukan)),
    pengeluaranBulanIni: toNum(pick(summaryRaw, ['pengeluaranBulanIni', 'keluarBulanIni'], totalPengeluaran)),
    pendingCount: toNum(pick(summaryRaw, ['pendingCount', 'jumlahPending'], pendingCalc)),
  };

  const halaqohSet = new Set<string>();
  santriList.forEach((s) => {
    if (s.halaqoh && s.halaqoh !== '-') halaqohSet.add(s.halaqoh);
  });
  if (user.halaqoh && user.halaqoh !== '-') halaqohSet.add(user.halaqoh);

  return {
    user,
    summary,
    santriList,
    childrenList,
    konfirmasiList,
    transaksiList,
    hafalanList,
    presensiList,
    jadwalList,
    raportList,
    signatures,
    templates,
    halaqohList: Array.from(halaqohSet).sort(),
    lastSyncedAt: new Date().toISOString(),
  };
}

export async function postGas<T = RawRecord>(payload: Record<string, unknown>): Promise<GasResponse<T>> {
  const url = getGasUrl();
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(payload),
  });

  const text = await response.text();
  let json: GasResponse<T>;
  try {
    json = JSON.parse(text) as GasResponse<T>;
  } catch {
    throw new Error(`Respon server tidak valid (${response.status}).`);
  }
  return json;
}

function isUnknownActionError(res: GasResponse): boolean {
  const msg = String(res.message ?? '').toLowerCase();
  return res.status === 'error' && (msg.includes('tidak dikenali') || msg.includes('unknown action'));
}

async function postGasWithFallback(
  actions: string[],
  payload: Record<string, unknown>,
): Promise<GasResponse> {
  let lastRes: GasResponse = { status: 'error', message: 'Gagal menghubungi server.' };
  for (const action of actions) {
    const res = await postGas({ ...payload, action });
    if (!isUnknownActionError(res)) {
      return res;
    }
    lastRes = res;
  }
  return lastRes;
}

export async function loginUser(username: string, password: string): Promise<{
  bundle: PortalBundle;
  raw: GasResponse;
}> {
  const res = await postGas({
    action: 'login',
    username: username.trim(),
    password: password.trim(),
  });

  if (res.status !== 'success') {
    throw new Error(res.message || 'Login gagal. Periksa kembali Username/No. WA dan Password.');
  }

  const bundle = normalizePortalBundle(res as RawRecord, {
    idUser: username.trim(),
    username: username.trim(),
    nama: username.trim(),
    role: 'Wali_Santri',
    noWa: username.trim(),
    halaqoh: '',
  });

  return { bundle, raw: res };
}

export async function syncPortalData(credentials: {
  username: string;
  password: string;
  role: UserRole;
  currentUser?: UserSession;
}): Promise<PortalBundle> {
  const res = await postGasWithFallback(['login', 'getDashboardData'], {
    username: credentials.username,
    password: credentials.password,
    role: credentials.role,
  });

  if (res.status !== 'success') {
    throw new Error(res.message || 'Gagal menyinkronkan data dari server.');
  }

  return normalizePortalBundle(res as RawRecord, credentials.currentUser);
}

export async function submitKonfirmasiInfaq(params: {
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
}): Promise<GasResponse> {
  return postGas({
    action: 'submitKonfirmasiInfaq',
    idSantri: params.idSantri,
    namaSantri: params.namaSantri,
    noWa: params.noWa,
    bulanInfaq: params.bulanInfaq,
    metodeTransfer: params.metodeTransfer,
    nominal: params.nominal,
    catatanWali: params.catatanWali,
    buktiBase64: params.imageBase64,
    imageBase64: params.imageBase64,
    fileBase64: params.imageBase64,
    mimeType: params.mimeType,
    fileName: params.fileName,
  });
}

export async function verifyKonfirmasiInfaq(params: {
  idKonfirmasi: string;
  decision: 'Approved' | 'Rejected';
  catatanAdmin: string;
  adminName?: string;
}): Promise<GasResponse> {
  const actions =
    params.decision === 'Approved'
      ? ['verifyKonfirmasiInfaq', 'approveKonfirmasiInfaq', 'verifikasiKonfirmasiInfaq', 'prosesKonfirmasiInfaq']
      : ['verifyKonfirmasiInfaq', 'rejectKonfirmasiInfaq', 'verifikasiKonfirmasiInfaq', 'prosesKonfirmasiInfaq'];

  return postGasWithFallback(actions, {
    idKonfirmasi: params.idKonfirmasi,
    status: params.decision,
    keputusan: params.decision,
    decision: params.decision,
    catatanAdmin: params.catatanAdmin,
    adminName: params.adminName ?? 'Admin',
  });
}

export async function markWaSent(params: {
  idKonfirmasi?: string;
  idTransaksi?: string;
  idSetoran?: string;
  jenis?: 'kwitansi' | 'hafalan';
}): Promise<GasResponse> {
  return postGas({
    action: 'markWaSent',
    ...params,
  });
}

export async function submitTransaksiKas(params: {
  tanggal: string;
  jenis: JenisKas;
  kategori: string;
  idSantri?: string;
  namaSantri?: string;
  bulanInfaq?: string;
  nominal: number;
  metode: string;
  keterangan: string;
  petugas?: string;
}): Promise<GasResponse> {
  return postGasWithFallback(
    ['submitTransaksiKas', 'inputTransaksiKas', 'addTransaksiKas', 'submitPembayaranInfaq'],
    params,
  );
}

export async function submitSetoranHafalan(params: {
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
}): Promise<GasResponse> {
  return postGasWithFallback(
    ['submitSetoranHafalan', 'inputSetoranHafalan', 'addSetoranHafalan', 'submitHafalan'],
    params,
  );
}

export async function saveSantri(params: {
  mode: 'create' | 'update';
  santri: Santri;
}): Promise<GasResponse> {
  const actions =
    params.mode === 'create'
      ? ['crudSantri', 'submitSantri', 'saveSantri', 'addDataSantri', 'tambahDataSantri']
      : ['crudSantri', 'saveSantri', 'updateDataSantri', 'submitSantri', 'editDataSantri'];
  return postGasWithFallback(actions, {
    mode: params.mode,
    operation: params.mode,
    subAction: params.mode,
    ...params.santri,
  });
}

export async function deleteSantri(idSantri: string): Promise<GasResponse> {
  return postGasWithFallback(
    ['crudSantri', 'deleteDataSantri', 'hapusDataSantri', 'removeSantri'],
    {
      mode: 'delete',
      operation: 'delete',
      subAction: 'delete',
      idSantri,
    },
  );
}

export async function syncRoles(): Promise<SyncRolesResult> {
  const res = await postGas({
    action: 'syncRoles',
  });
  if (res.status !== 'success') {
    throw new Error(res.message || 'Gagal menyinkronkan akun role.');
  }
  const payload = (res.data && typeof res.data === 'object' ? res.data : res) as RawRecord;
  return {
    totalPengajar: toNum(pick(payload, ['totalPengajar', 'pengajarCount', 'jumlahPengajar'], 0)),
    totalWali: toNum(pick(payload, ['totalWali', 'waliCount', 'jumlahWali'], 0)),
    addedCount: toNum(pick(payload, ['addedCount', 'added', 'ditambahkan', 'totalAdded'], 0)),
    updatedCount: toNum(pick(payload, ['updatedCount', 'updated', 'diperbarui', 'totalUpdated'], 0)),
    message: res.message,
  };
}

export async function saveTemplateWA(params: {
  templates: TemplateWA[];
}): Promise<GasResponse> {
  return postGasWithFallback(
    ['saveTemplateWA', 'updateTemplateWA', 'saveWaTemplate', 'savePengaturanWA'],
    {
      templates: params.templates,
    },
  );
}

export async function updateKonfirmasiInfaq(params: {
  idKonfirmasi: string;
  idSantri?: string;
  namaSantri?: string;
  bulanInfaq: string;
  metodeTransfer: string;
  nominal: number;
  status: KonfirmasiStatus;
  catatanWali?: string;
  catatanAdmin?: string;
  imageBase64?: string;
  mimeType?: string;
  fileName?: string;
}): Promise<GasResponse> {
  return postGasWithFallback(
    ['updateKonfirmasiInfaq', 'editKonfirmasiInfaq', 'saveKonfirmasiInfaq'],
    {
      ...params,
      buktiBase64: params.imageBase64,
      fileBase64: params.imageBase64,
    },
  );
}

export async function deleteKonfirmasiInfaq(idKonfirmasi: string): Promise<GasResponse> {
  return postGasWithFallback(
    ['deleteKonfirmasiInfaq', 'hapusKonfirmasiInfaq', 'cancelKonfirmasiInfaq'],
    { idKonfirmasi },
  );
}

export async function updateTransaksiKas(params: {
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
  petugas?: string;
}): Promise<GasResponse> {
  return postGasWithFallback(
    ['updateTransaksiKas', 'editTransaksiKas', 'saveTransaksiKas'],
    params,
  );
}

export async function deleteTransaksiKas(idTransaksi: string): Promise<GasResponse> {
  return postGasWithFallback(
    ['deleteTransaksiKas', 'hapusTransaksiKas', 'removeTransaksiKas'],
    { idTransaksi },
  );
}

export async function updateSetoranHafalan(params: {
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
}): Promise<GasResponse> {
  return postGasWithFallback(
    ['updateSetoranHafalan', 'editSetoranHafalan', 'saveSetoranHafalan', 'updateHafalan'],
    params,
  );
}

export async function deleteSetoranHafalan(idSetoran: string): Promise<GasResponse> {
  return postGasWithFallback(
    ['deleteSetoranHafalan', 'hapusSetoranHafalan', 'deleteHafalan', 'hapusHafalan'],
    { idSetoran },
  );
}

export async function submitPresensiBatch(
  records: Array<Omit<PresensiSantri, 'idPresensi'>>,
): Promise<{ syncedToServer: boolean; savedRecords: PresensiSantri[] }> {
  const stamped: PresensiSantri[] = records.map((r, i) => ({
    ...r,
    idPresensi: `PRS-${Date.now()}-${i + 1}`,
  }));

  try {
    const res = await postGasWithFallback(
      ['submitPresensiBatch', 'submitPresensi', 'inputPresensi', 'savePresensi'],
      { records: stamped },
    );
    if (res.status === 'success') {
      return { syncedToServer: true, savedRecords: stamped };
    }
    if (!isUnknownActionError(res)) {
      throw new Error(res.message || 'Gagal menyimpan presensi santri.');
    }
  } catch (err) {
    if (err instanceof Error && !err.message.toLowerCase().includes('tidak dikenali')) {
      throw err;
    }
  }

  // Fallback local storage overlay when GAS backend hasn't added presensi action yet
  const existing = readLocalList<PresensiSantri>(LOCAL_PRESENSI_KEY, []);
  const filtered = existing.filter(
    (e) =>
      !stamped.some(
        (s) => s.tanggal === e.tanggal && s.idSantri === e.idSantri,
      ),
  );
  const next = [...stamped, ...filtered];
  writeLocalList(LOCAL_PRESENSI_KEY, next);
  return { syncedToServer: false, savedRecords: stamped };
}

export async function updatePresensiRecord(
  record: PresensiSantri,
): Promise<{ syncedToServer: boolean }> {
  const res = await postGasWithFallback(
    ['updatePresensi', 'editPresensi', 'savePresensi'],
    { ...record },
  );
  if (res.status === 'success') {
    return { syncedToServer: true };
  }
  if (!isUnknownActionError(res)) {
    throw new Error(res.message || 'Gagal memperbarui presensi.');
  }
  const existing = readLocalList<PresensiSantri>(LOCAL_PRESENSI_KEY, []);
  const next = existing.map((item) => (item.idPresensi === record.idPresensi ? record : item));
  writeLocalList(LOCAL_PRESENSI_KEY, next);
  return { syncedToServer: false };
}

export async function deletePresensiRecord(
  idPresensi: string,
): Promise<{ syncedToServer: boolean }> {
  const res = await postGasWithFallback(
    ['deletePresensi', 'hapusPresensi'],
    { idPresensi },
  );
  if (res.status === 'success') {
    return { syncedToServer: true };
  }
  if (!isUnknownActionError(res)) {
    throw new Error(res.message || 'Gagal menghapus presensi.');
  }
  const existing = readLocalList<PresensiSantri>(LOCAL_PRESENSI_KEY, []);
  writeLocalList(
    LOCAL_PRESENSI_KEY,
    existing.filter((item) => item.idPresensi !== idPresensi),
  );
  return { syncedToServer: false };
}

export async function saveJadwalHalaqoh(
  jadwal: JadwalHalaqoh,
  currentList: JadwalHalaqoh[],
): Promise<{ syncedToServer: boolean; nextList: JadwalHalaqoh[] }> {
  const item: JadwalHalaqoh = {
    ...jadwal,
    idJadwal: jadwal.idJadwal || `JDW-${Date.now()}`,
    updatedAt: new Date().toISOString(),
  };

  const exists = currentList.some((j) => j.idJadwal === item.idJadwal);
  const nextList = exists
    ? currentList.map((j) => (j.idJadwal === item.idJadwal ? item : j))
    : [item, ...currentList];

  const res = await postGasWithFallback(
    ['saveJadwalHalaqoh', 'saveJadwal', 'crudJadwal'],
    { ...item, jadwalList: nextList },
  );
  if (res.status === 'success') {
    return { syncedToServer: true, nextList };
  }
  if (!isUnknownActionError(res)) {
    throw new Error(res.message || 'Gagal menyimpan jadwal halaqoh.');
  }
  writeLocalList(LOCAL_JADWAL_KEY, nextList);
  return { syncedToServer: false, nextList };
}

export async function deleteJadwalHalaqoh(
  idJadwal: string,
  currentList: JadwalHalaqoh[],
): Promise<{ syncedToServer: boolean; nextList: JadwalHalaqoh[] }> {
  const nextList = currentList.filter((j) => j.idJadwal !== idJadwal);
  const res = await postGasWithFallback(
    ['deleteJadwalHalaqoh', 'deleteJadwal', 'crudJadwal'],
    { mode: 'delete', idJadwal },
  );
  if (res.status === 'success') {
    return { syncedToServer: true, nextList };
  }
  if (!isUnknownActionError(res)) {
    throw new Error(res.message || 'Gagal menghapus jadwal halaqoh.');
  }
  writeLocalList(LOCAL_JADWAL_KEY, nextList);
  return { syncedToServer: false, nextList };
}

export async function resetDefaultJadwalKbm(): Promise<{
  syncedToServer: boolean;
  nextList: JadwalHalaqoh[];
}> {
  const defaults: JadwalHalaqoh[] = DEFAULT_JADWAL_KBM.map((d) => ({
    ...d,
    updatedAt: new Date().toISOString(),
  }));
  const res = await postGasWithFallback(
    ['saveJadwalHalaqoh', 'saveJadwal'],
    { mode: 'reset', jadwalList: defaults },
  );
  if (res.status === 'success') {
    return { syncedToServer: true, nextList: defaults };
  }
  if (!isUnknownActionError(res)) {
    throw new Error(res.message || 'Gagal mereset jadwal standar.');
  }
  writeLocalList(LOCAL_JADWAL_KEY, defaults);
  return { syncedToServer: false, nextList: defaults };
}

export async function saveRaportMeta(
  meta: RaportMeta,
  currentList: RaportMeta[],
): Promise<{ syncedToServer: boolean; nextList: RaportMeta[] }> {
  const exists = currentList.some((r) => r.idSantri === meta.idSantri);
  const nextList = exists
    ? currentList.map((r) => (r.idSantri === meta.idSantri ? meta : r))
    : [...currentList, meta];

  const res = await postGasWithFallback(
    ['saveRaportMeta', 'saveRaport', 'updateRaport'],
    { ...meta },
  );
  if (res.status === 'success') {
    return { syncedToServer: true, nextList };
  }
  if (!isUnknownActionError(res)) {
    throw new Error(res.message || 'Gagal menyimpan konfigurasi rapor.');
  }
  writeLocalList(LOCAL_RAPORT_KEY, nextList);
  return { syncedToServer: false, nextList };
}

export async function saveSignatures(
  signatures: LembagaSignatures,
): Promise<{ syncedToServer: boolean; nextSignatures: LembagaSignatures }> {
  const stamped: LembagaSignatures = {
    ...signatures,
    updatedAt: new Date().toISOString(),
  };
  const res = await postGasWithFallback(
    ['saveSignatures', 'saveTandaTangan', 'savePengaturanLembaga'],
    { ...stamped },
  );
  if (res.status === 'success') {
    writeLocalObject(LOCAL_SIGNATURES_KEY, stamped);
    return { syncedToServer: true, nextSignatures: stamped };
  }
  if (!isUnknownActionError(res)) {
    throw new Error(res.message || 'Gagal menyimpan tanda tangan digital.');
  }
  writeLocalObject(LOCAL_SIGNATURES_KEY, stamped);
  return { syncedToServer: false, nextSignatures: stamped };
}


