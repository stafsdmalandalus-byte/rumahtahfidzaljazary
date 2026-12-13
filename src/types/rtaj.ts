export type UserRole = 'Admin' | 'Pengajar' | 'Wali_Santri';

export interface UserSession {
  idUser: string;
  username: string;
  nama: string;
  role: UserRole;
  noWa: string;
  halaqoh: string;
  passwordHint?: string;
  daftarAnak?: Santri[];
  activeSantriId?: string;
}

export type ProgramTahfizh =
  | "I'dad Tahfizh"
  | 'Tahfizh Reguler'
  | 'Tahfizh Pagi'
  | 'Tahfizh Malam';

export interface Santri {
  idSantri: string;
  namaSantri: string;
  halaqoh: string;
  musyrif: string;
  namaWali: string;
  noWaWali: string;
  tanggalLahir: string;
  nominalInfaq: number;
  statusAktif: string;
  kelas?: string;
  program?: string;
  catatan?: string;
}

export type KonfirmasiStatus = 'Pending' | 'Approved' | 'Rejected';

export interface KonfirmasiInfaq {
  idKonfirmasi: string;
  tanggalSubmit: string;
  idSantri: string;
  namaSantri: string;
  halaqoh: string;
  namaWali: string;
  noWa: string;
  bulanInfaq: string;
  metodeTransfer: string;
  nominal: number;
  catatanWali: string;
  buktiUrl: string;
  previewImageUrl: string;
  status: KonfirmasiStatus;
  catatanAdmin: string;
  waSent: boolean;
  waLink: string;
  verifiedAt?: string;
  verifiedBy?: string;
}

export type JenisKas = 'Pemasukan' | 'Pengeluaran';

export interface TransaksiKas {
  idTransaksi: string;
  tanggal: string;
  jenis: JenisKas;
  kategori: string;
  idSantri?: string;
  namaSantri?: string;
  bulanInfaq?: string;
  nominal: number;
  keterangan: string;
  metode: string;
  noWa?: string;
  waLink?: string;
  waSent?: boolean;
  petugas?: string;
}

export type JenisSetoran = 'Ziyadah' | 'Murajaah' | "I'dad Tahfizh" | 'Ujian';

export type PredikatHafalan =
  | 'Mumtaz'
  | 'Jayyid Jiddan'
  | 'Jayyid'
  | 'Maqbul'
  | 'Mengulang';

export interface SetoranHafalan {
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
  noWaWali?: string;
  waLink?: string;
  waSent?: boolean;
}

export type StatusPresensi = 'Hadir' | 'Sakit' | 'Izin' | 'Alpa';

export interface PresensiSantri {
  idPresensi: string;
  tanggal: string;
  idSantri: string;
  namaSantri: string;
  halaqoh: string;
  program?: string;
  musyrif: string;
  status: StatusPresensi;
  jpl: number;
  catatan?: string;
}

export type StatusJadwal = 'Aktif' | 'Perubahan Jadwal' | 'Libur';

export interface JadwalHalaqoh {
  idJadwal: string;
  program: string;
  halaqoh: string;
  musyrif: string;
  hari: string;
  jamMulai: string;
  jamSelesai: string;
  status: StatusJadwal;
  catatanPerubahan?: string;
  updatedAt?: string;
}

export interface RaportMeta {
  idSantri: string;
  tahunPelajaranHijri: string;
  tahunPelajaranMasehi: string;
  programLabel: string;
  jumlahCapaian: string;
  keputusan: string;
  kedisiplinan: string;
  catatan: string;
  tanggalHijri: string;
  tanggalMasehi: string;
  ketuaNama: string;
  musyrifNama: string;
  sakitJplOverride?: number;
  izinJplOverride?: number;
  alpaJplOverride?: number;
}

export interface LembagaSignatures {
  ketuaSignatureUrl?: string;
  stempelUrl?: string;
  keuanganSignatureUrl?: string;
  musyrifSignatures?: Record<string, string>;
  updatedAt?: string;
}

export interface TemplateWA {
  idTemplate: string;
  kode: string;
  nama: string;
  isi: string;
  keterangan?: string;
}

export interface KasSummary {
  saldoAkhir: number;
  totalPemasukan: number;
  totalPengeluaran: number;
  pemasukanBulanIni: number;
  pengeluaranBulanIni: number;
  pendingCount: number;
}

export interface PortalBundle {
  user: UserSession;
  summary: KasSummary;
  santriList: Santri[];
  childrenList: Santri[];
  konfirmasiList: KonfirmasiInfaq[];
  transaksiList: TransaksiKas[];
  hafalanList: SetoranHafalan[];
  presensiList: PresensiSantri[];
  jadwalList: JadwalHalaqoh[];
  raportList: RaportMeta[];
  signatures: LembagaSignatures;
  templates: TemplateWA[];
  halaqohList: string[];
  lastSyncedAt: string;
}

export interface GasResponse<T = Record<string, unknown>> {
  status: 'success' | 'error';
  message?: string;
  waLink?: string;
  idKonfirmasi?: string;
  idTransaksi?: string;
  idSetoran?: string;
  buktiUrl?: string;
  previewImageUrl?: string;
  data?: T;
  [key: string]: unknown;
}

export interface SyncRolesResult {
  totalPengajar: number;
  totalWali: number;
  addedCount: number;
  updatedCount: number;
  message?: string;
}
