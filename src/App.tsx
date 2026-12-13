import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AdminMatriksInfaqView } from './components/AdminMatriksInfaqView';
import { AdminSantriView } from './components/AdminSantriView';
import { AdminTemplateWaView } from './components/AdminTemplateWaView';
import { AdminTransaksiView } from './components/AdminTransaksiView';
import { AdminVerifikasiView } from './components/AdminVerifikasiView';
import { AppShell, type NavItem } from './components/AppShell';
import { HafalanRekapView } from './components/HafalanRekapView';
import { JadwalHalaqohView } from './components/JadwalHalaqohView';
import { LoginView } from './components/LoginView';
import { PengajarDashboardView } from './components/PengajarDashboardView';
import { PengajarInputHafalanView } from './components/PengajarInputHafalanView';
import { PresensiView } from './components/PresensiView';
import { RaportView } from './components/RaportView';
import { WaliChildSwitcher } from './components/WaliChildSwitcher';
import { WaliHafalanView } from './components/WaliHafalanView';
import { WaliInfaqView } from './components/WaliInfaqView';
import { WaliPresensiView } from './components/WaliPresensiView';
import { WaliRingkasanView } from './components/WaliRingkasanView';
import {
  clearPersistedSession,
  deleteJadwalHalaqoh,
  deleteKonfirmasiInfaq,
  deletePresensiRecord,
  deleteSantri,
  deleteSetoranHafalan,
  deleteTransaksiKas,
  loadPersistedSession,
  loginUser,
  markWaSent,
  resetDefaultJadwalKbm,
  saveJadwalHalaqoh,
  savePersistedSession,
  saveRaportMeta,
  saveSantri,
  saveSignatures,
  saveTemplateWA,
  submitKonfirmasiInfaq,
  submitPresensiBatch,
  submitSetoranHafalan,
  submitTransaksiKas,
  syncPortalData,
  syncRoles,
  updateKonfirmasiInfaq,
  updatePersistedBundleCache,
  updatePersistedUiState,
  updatePresensiRecord,
  updateSetoranHafalan,
  updateTransaksiKas,
  verifyKonfirmasiInfaq,
} from './services/gasApi';
import type {
  JadwalHalaqoh,
  KonfirmasiInfaq,
  LembagaSignatures,
  PortalBundle,
  PresensiSantri,
  RaportMeta,
  Santri,
  SetoranHafalan,
  TemplateWA,
  TransaksiKas,
  UserRole,
} from './types/rtaj';

const POLL_INTERVAL_MS = 120_000;

function recomputeBundleDerived(bundle: PortalBundle): PortalBundle {
  const isAdmin = bundle.user.role === 'Admin';
  const totalPemasukan = isAdmin
    ? bundle.transaksiList
        .filter((t) => t.jenis === 'Pemasukan')
        .reduce((acc, t) => acc + t.nominal, 0)
    : bundle.summary.totalPemasukan;
  const totalPengeluaran = isAdmin
    ? bundle.transaksiList
        .filter((t) => t.jenis === 'Pengeluaran')
        .reduce((acc, t) => acc + t.nominal, 0)
    : bundle.summary.totalPengeluaran;
  const pendingCount = bundle.konfirmasiList.filter((k) => k.status === 'Pending').length;
  const halaqohSet = new Set<string>();
  bundle.santriList.forEach((s) => {
    if (s.halaqoh && s.halaqoh !== '-') halaqohSet.add(s.halaqoh);
  });
  if (bundle.user.halaqoh && bundle.user.halaqoh !== '-') {
    halaqohSet.add(bundle.user.halaqoh);
  }
  return {
    ...bundle,
    summary: {
      ...bundle.summary,
      totalPemasukan,
      totalPengeluaran,
      saldoAkhir: totalPemasukan - totalPengeluaran,
      pemasukanBulanIni: totalPemasukan,
      pengeluaranBulanIni: totalPengeluaran,
      pendingCount,
    },
    halaqohList: Array.from(halaqohSet).sort(),
    lastSyncedAt: new Date().toISOString(),
  };
}

function getDefaultMenuForRole(role: UserRole): string {
  if (role === 'Admin') return 'admin-dashboard';
  if (role === 'Pengajar') return 'pengajar-dashboard';
  return 'wali-ringkasan';
}

export default function App() {
  const initialSession = useMemo(() => loadPersistedSession(), []);

  const [credentials, setCredentials] = useState<{ username: string; password: string } | null>(
    () => initialSession?.credentials ?? null,
  );
  const [portalData, setPortalData] = useState<PortalBundle | null>(
    () => initialSession?.bundle ?? null,
  );
  const [activeMenu, setActiveMenu] = useState<string>(
    () =>
      initialSession?.activeMenu ||
      (initialSession?.bundle ? getDefaultMenuForRole(initialSession.bundle.user.role) : 'admin-dashboard'),
  );
  const [preselectedSantriId, setPreselectedSantriId] = useState<string>('');
  const [selectedSantriId, setSelectedSantriId] = useState<string>(
    () =>
      initialSession?.selectedSantriId ||
      initialSession?.bundle?.user.activeSantriId ||
      initialSession?.bundle?.childrenList[0]?.idSantri ||
      '',
  );
  const [kasPrefill, setKasPrefill] = useState<
    { idSantri: string; months: string[]; key: number } | undefined
  >(undefined);

  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const didInitialBgSyncRef = useRef(false);
  const portalDataRef = useRef<PortalBundle | null>(portalData);
  portalDataRef.current = portalData;
  const pendingWritesRef = useRef(0);
  const writeGenRef = useRef(0);
  const bgRefreshTimerRef = useRef<number | null>(null);

  const handleLogin = async (username: string, password: string, remember = true) => {
    setLoginLoading(true);
    setLoginError(null);
    try {
      const { bundle } = await loginUser(username, password);
      const nextMenu = getDefaultMenuForRole(bundle.user.role);
      const initialAnak =
        bundle.user.daftarAnak && bundle.user.daftarAnak.length > 0
          ? bundle.user.daftarAnak
          : bundle.childrenList;
      const nextChildId = bundle.user.activeSantriId || initialAnak[0]?.idSantri || '';

      setCredentials({ username, password });
      setPortalData(bundle);
      setActiveMenu(nextMenu);
      setSelectedSantriId(nextChildId);
      savePersistedSession({
        credentials: { username, password },
        bundle,
        activeMenu: nextMenu,
        selectedSantriId: nextChildId,
        remember,
      });
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Gagal masuk ke portal RTAJ.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleRefresh = useCallback(async () => {
    const current = portalDataRef.current;
    if (!credentials || !current) return;
    const genAtStart = writeGenRef.current;
    setIsSyncing(true);
    setSyncNotice(null);
    try {
      const refreshed = await syncPortalData({
        username: credentials.username,
        password: credentials.password,
        role: current.user.role,
        currentUser: current.user,
      });
      // Abaikan respon lama jika ada mutasi baru yang masih berjalan / lebih baru
      if (pendingWritesRef.current > 0 || writeGenRef.current !== genAtStart) {
        return;
      }
      portalDataRef.current = refreshed;
      setPortalData(refreshed);
      updatePersistedBundleCache(refreshed);
      if (refreshed.user.role === 'Wali_Santri') {
        const anakList =
          refreshed.user.daftarAnak && refreshed.user.daftarAnak.length > 0
            ? refreshed.user.daftarAnak
            : refreshed.childrenList;
        setSelectedSantriId((prev) => {
          if (prev && anakList.some((c) => c.idSantri === prev)) return prev;
          return refreshed.user.activeSantriId || anakList[0]?.idSantri || '';
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sinkronisasi otomatis tertunda.';
      const lower = msg.toLowerCase();
      if (lower.includes('tidak cocok') || lower.includes('tidak sesuai') || lower.includes('login gagal')) {
        clearPersistedSession();
        setCredentials(null);
        setPortalData(null);
        setLoginError(msg);
      } else {
        setSyncNotice(msg);
      }
    } finally {
      setIsSyncing(false);
    }
  }, [credentials]);

  const scheduleBackgroundRefresh = useCallback(() => {
    if (bgRefreshTimerRef.current !== null) {
      window.clearTimeout(bgRefreshTimerRef.current);
    }
    bgRefreshTimerRef.current = window.setTimeout(() => {
      bgRefreshTimerRef.current = null;
      if (pendingWritesRef.current === 0) {
        void handleRefresh();
      }
    }, 1000);
  }, [handleRefresh]);

  const commitMutation = useCallback((updater: (prev: PortalBundle) => PortalBundle) => {
    writeGenRef.current += 1;
    setPortalData((prev) => {
      if (!prev) return prev;
      const next = recomputeBundleDerived(updater(prev));
      portalDataRef.current = next;
      updatePersistedBundleCache(next);
      return next;
    });
  }, []);

  const runOptimisticWrite = useCallback(
    (
      updater: (prev: PortalBundle) => PortalBundle,
      remoteFn: () => Promise<void>,
      errorFallback: string,
    ) => {
      const snapshot = portalDataRef.current;
      commitMutation(updater);
      setSyncNotice(null);
      pendingWritesRef.current += 1;
      void remoteFn()
        .then(() => {
          pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
          if (pendingWritesRef.current === 0) {
            scheduleBackgroundRefresh();
          }
        })
        .catch((err) => {
          pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
          if (snapshot) {
            portalDataRef.current = snapshot;
            setPortalData(snapshot);
            updatePersistedBundleCache(snapshot);
          }
          setSyncNotice(err instanceof Error ? err.message : errorFallback);
        });
    },
    [commitMutation, scheduleBackgroundRefresh],
  );

  // Silent background refresh once on mount if booted from instant local cache
  useEffect(() => {
    if (didInitialBgSyncRef.current) return;
    if (initialSession && credentials && portalData) {
      didInitialBgSyncRef.current = true;
      handleRefresh();
    }
  }, [initialSession, credentials, portalData, handleRefresh]);

  // Persist active tab & selected child across refreshes
  useEffect(() => {
    if (credentials) {
      updatePersistedUiState(activeMenu, selectedSantriId);
    }
  }, [credentials, activeMenu, selectedSantriId]);

  // Light visibility-aware polling (every 2 minutes when tab is active)
  useEffect(() => {
    if (!credentials || !portalData) return;
    const timer = window.setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) {
        handleRefresh();
      }
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [credentials, portalData, handleRefresh]);

  const handleLogout = () => {
    clearPersistedSession();
    setCredentials(null);
    setPortalData(null);
    setLoginError(null);
    setSyncNotice(null);
    setPreselectedSantriId('');
    setSelectedSantriId('');
    setKasPrefill(undefined);
  };

  // Scope Santri & Hafalan to Musyrif's Halaqoh(s) or musyrif name when role === 'Pengajar'
  const pengajarHalaqohList = useMemo(() => {
    if (!portalData || portalData.user.role !== 'Pengajar') return [];
    return portalData.user.halaqoh
      .split(/[,;]+/)
      .map((s) => s.trim().toLowerCase())
      .filter((s) => Boolean(s) && s !== '-');
  }, [portalData]);

  const halaqohSantri = useMemo(() => {
    if (!portalData) return [];
    if (portalData.user.role !== 'Pengajar') return portalData.santriList;
    if (pengajarHalaqohList.length === 0) return portalData.santriList;
    const musyrifName = portalData.user.nama.trim().toLowerCase();
    const matched = portalData.santriList.filter(
      (s) =>
        pengajarHalaqohList.includes(s.halaqoh.trim().toLowerCase()) ||
        (Boolean(musyrifName) && s.musyrif.trim().toLowerCase() === musyrifName),
    );
    return matched.length > 0 ? matched : portalData.santriList;
  }, [portalData, pengajarHalaqohList]);

  const halaqohHafalan = useMemo(() => {
    if (!portalData) return [];
    if (portalData.user.role !== 'Pengajar') return portalData.hafalanList;
    const allowedIds = new Set(halaqohSantri.map((s) => s.idSantri));
    if (pengajarHalaqohList.length === 0) return portalData.hafalanList;
    const musyrifName = portalData.user.nama.trim().toLowerCase();
    return portalData.hafalanList.filter(
      (h) =>
        pengajarHalaqohList.includes(h.halaqoh.trim().toLowerCase()) ||
        (Boolean(musyrifName) && h.musyrif.trim().toLowerCase() === musyrifName) ||
        allowedIds.has(h.idSantri),
    );
  }, [portalData, halaqohSantri, pengajarHalaqohList]);

  const halaqohPresensi = useMemo(() => {
    if (!portalData) return [];
    if (portalData.user.role !== 'Pengajar') return portalData.presensiList;
    const allowedIds = new Set(halaqohSantri.map((s) => s.idSantri));
    if (pengajarHalaqohList.length === 0) return portalData.presensiList;
    const musyrifName = portalData.user.nama.trim().toLowerCase();
    return portalData.presensiList.filter(
      (p) =>
        pengajarHalaqohList.includes(p.halaqoh.trim().toLowerCase()) ||
        (Boolean(musyrifName) && p.musyrif.trim().toLowerCase() === musyrifName) ||
        allowedIds.has(p.idSantri),
    );
  }, [portalData, halaqohSantri, pengajarHalaqohList]);

  const daftarAnak = useMemo(() => {
    if (!portalData || portalData.user.role !== 'Wali_Santri') return [];
    return portalData.user.daftarAnak && portalData.user.daftarAnak.length > 0
      ? portalData.user.daftarAnak
      : portalData.childrenList;
  }, [portalData]);

  const activeChild = useMemo(() => {
    if (daftarAnak.length === 0) return undefined;
    return daftarAnak.find((c) => c.idSantri === selectedSantriId) ?? daftarAnak[0];
  }, [daftarAnak, selectedSantriId]);

  const activeChildKonfirmasi = useMemo(() => {
    if (!portalData || !activeChild) return [];
    return portalData.konfirmasiList.filter((k) =>
      k.idSantri
        ? k.idSantri === activeChild.idSantri
        : k.namaSantri.trim().toLowerCase() === activeChild.namaSantri.trim().toLowerCase(),
    );
  }, [portalData, activeChild]);

  const activeChildHafalan = useMemo(() => {
    if (!portalData || !activeChild) return [];
    return portalData.hafalanList.filter((h) =>
      h.idSantri
        ? h.idSantri === activeChild.idSantri
        : h.namaSantri.trim().toLowerCase() === activeChild.namaSantri.trim().toLowerCase(),
    );
  }, [portalData, activeChild]);

  const activeChildPresensi = useMemo(() => {
    if (!portalData || !activeChild) return [];
    return portalData.presensiList.filter((p) =>
      p.idSantri
        ? p.idSantri === activeChild.idSantri
        : p.namaSantri.trim().toLowerCase() === activeChild.namaSantri.trim().toLowerCase(),
    );
  }, [portalData, activeChild]);

  const musyrifList = useMemo(() => {
    if (!portalData) return [];
    const set = new Set<string>();
    portalData.santriList.forEach((s) => {
      if (s.musyrif && s.musyrif !== '-') set.add(s.musyrif);
    });
    return Array.from(set).sort();
  }, [portalData]);

  const navItems: NavItem[] = useMemo(() => {
    if (!portalData) return [];
    const pendingCount = portalData.konfirmasiList.filter((k) => k.status === 'Pending').length;

    if (portalData.user.role === 'Admin') {
      return [
        { id: 'admin-dashboard', label: 'Dashboard Kas & Ringkasan' },
        {
          id: 'admin-verifikasi',
          label: 'Verifikasi Pembayaran Infaq',
          badgeCount: pendingCount,
        },
        { id: 'admin-matriks', label: 'Matriks Tunggakan Infaq' },
        { id: 'admin-transaksi', label: 'Input Transaksi Kas' },
        { id: 'admin-hafalan', label: 'Rekap Setoran Hafalan' },
        { id: 'admin-presensi', label: 'Rekap Presensi Santri' },
        { id: 'admin-jadwal', label: 'Jadwal Halaqoh & KBM' },
        { id: 'admin-raport', label: 'Rapor Akhir Tahun' },
        { id: 'admin-santri', label: 'Data Santri' },
        { id: 'admin-template', label: 'Pengaturan WA, TTD & GAS' },
      ];
    }

    if (portalData.user.role === 'Pengajar') {
      return [
        { id: 'pengajar-dashboard', label: 'Dashboard Halaqoh Saya' },
        { id: 'pengajar-input', label: 'Input Setoran Hafalan' },
        { id: 'pengajar-rekap', label: 'Rekap Hafalan Halaqoh' },
        { id: 'pengajar-presensi', label: 'Presensi Santri' },
        { id: 'pengajar-jadwal', label: 'Jadwal Halaqoh' },
        { id: 'pengajar-raport', label: 'Rapor Akhir Tahun' },
      ];
    }

    return [
      { id: 'wali-ringkasan', label: 'Ringkasan Anak Saya' },
      { id: 'wali-infaq', label: 'Riwayat & Kirim Bukti Infaq' },
      { id: 'wali-hafalan', label: 'Pantauan Setoran Hafalan' },
      { id: 'wali-presensi', label: 'Presensi Ananda' },
      { id: 'wali-jadwal', label: 'Jadwal Halaqoh' },
      { id: 'wali-raport', label: 'Rapor Akhir Tahun' },
    ];
  }, [portalData]);

  if (!portalData) {
    return (
      <LoginView
        onLogin={handleLogin}
        isLoading={loginLoading}
        errorMessage={loginError}
      />
    );
  }

  // Action handlers: Instant optimistic UI + 1-shot GAS sync tanpa blocking reload
  const handleVerifyKonfirmasi = async (
    idKonfirmasi: string,
    decision: 'Approved' | 'Rejected',
    catatanAdmin: string,
  ) => {
    pendingWritesRef.current += 1;
    try {
      const res = await verifyKonfirmasiInfaq({
        idKonfirmasi,
        decision,
        catatanAdmin,
        adminName: portalData.user.nama,
      });
      if (res.status !== 'success') {
        throw new Error(res.message || 'Gagal memverifikasi pembayaran.');
      }
      commitMutation((prev) => {
        const targetItem = prev.konfirmasiList.find((k) => k.idKonfirmasi === idKonfirmasi);
        const wasApproved = targetItem?.status === 'Approved';
        const nextKonf = prev.konfirmasiList.map((k) =>
          k.idKonfirmasi === idKonfirmasi
            ? { ...k, status: decision, catatanAdmin, waLink: res.waLink || k.waLink }
            : k,
        );
        let nextTrx = prev.transaksiList;
        if (decision === 'Approved' && !wasApproved && targetItem) {
          const newTrx: TransaksiKas = {
            idTransaksi: `TRX-${Date.now()}`,
            tanggal: new Date().toISOString().slice(0, 10),
            jenis: 'Pemasukan',
            kategori: 'Infaq Bulanan Santri',
            idSantri: targetItem.idSantri,
            namaSantri: targetItem.namaSantri,
            bulanInfaq: targetItem.bulanInfaq,
            nominal: targetItem.nominal,
            keterangan: `Verifikasi konfirmasi ${targetItem.idKonfirmasi}${targetItem.bulanInfaq ? ` (${targetItem.bulanInfaq})` : ''}`,
            metode: targetItem.metodeTransfer,
            noWa: targetItem.noWa,
            waLink: res.waLink || '',
            waSent: false,
            petugas: prev.user.nama,
          };
          nextTrx = [newTrx, ...prev.transaksiList];
        }
        return { ...prev, konfirmasiList: nextKonf, transaksiList: nextTrx };
      });
      scheduleBackgroundRefresh();
      return { waLink: res.waLink, message: res.message };
    } finally {
      pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
    }
  };

  const handleMarkWaSentKonfirmasi = async (idKonfirmasi: string) => {
    commitMutation((prev) => ({
      ...prev,
      konfirmasiList: prev.konfirmasiList.map((k) =>
        k.idKonfirmasi === idKonfirmasi ? { ...k, waSent: true } : k,
      ),
    }));
    void markWaSent({ idKonfirmasi, jenis: 'kwitansi' }).catch(() => {});
  };

  const handleMarkWaSentTransaksi = async (idTransaksi: string) => {
    commitMutation((prev) => ({
      ...prev,
      transaksiList: prev.transaksiList.map((t) =>
        t.idTransaksi === idTransaksi ? { ...t, waSent: true } : t,
      ),
    }));
    void markWaSent({ idTransaksi, jenis: 'kwitansi' }).catch(() => {});
  };

  const handleMarkWaSentHafalan = async (idSetoran: string) => {
    commitMutation((prev) => ({
      ...prev,
      hafalanList: prev.hafalanList.map((h) =>
        h.idSetoran === idSetoran ? { ...h, waSent: true } : h,
      ),
    }));
    void markWaSent({ idSetoran, jenis: 'hafalan' }).catch(() => {});
  };

  const handleSubmitTransaksi = async (
    payload: Parameters<typeof submitTransaksiKas>[0],
  ) => {
    pendingWritesRef.current += 1;
    try {
      const res = await submitTransaksiKas({ ...payload, petugas: portalData.user.nama });
      if (res.status !== 'success') {
        throw new Error(res.message || 'Gagal menyimpan transaksi kas.');
      }
      const newTrx: TransaksiKas = {
        idTransaksi: res.idTransaksi || `TRX-${Date.now()}`,
        tanggal: payload.tanggal,
        jenis: payload.jenis,
        kategori: payload.kategori,
        idSantri: payload.idSantri || '',
        namaSantri: payload.namaSantri || '',
        bulanInfaq: payload.bulanInfaq || '',
        nominal: payload.nominal,
        keterangan: payload.keterangan,
        metode: payload.metode,
        waLink: res.waLink || '',
        waSent: false,
        petugas: portalData.user.nama,
      };
      commitMutation((prev) => ({
        ...prev,
        transaksiList: [newTrx, ...prev.transaksiList],
      }));
      scheduleBackgroundRefresh();
      return {
        waLink: res.waLink,
        idTransaksi: newTrx.idTransaksi,
        message: res.message,
      };
    } finally {
      pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
    }
  };

  const handleSubmitHafalan = async (
    payload: Parameters<typeof submitSetoranHafalan>[0],
  ) => {
    pendingWritesRef.current += 1;
    try {
      const res = await submitSetoranHafalan(payload);
      if (res.status !== 'success') {
        throw new Error(res.message || 'Gagal menyimpan setoran hafalan.');
      }
      const newHafalan: SetoranHafalan = {
        idSetoran: res.idSetoran || `HFL-${Date.now()}`,
        tanggal: payload.tanggal,
        idSantri: payload.idSantri,
        namaSantri: payload.namaSantri,
        halaqoh: payload.halaqoh,
        musyrif: payload.musyrif,
        jenisSetoran: payload.jenisSetoran,
        juz: payload.juz,
        namaSurat: payload.namaSurat,
        suratAkhir: payload.suratAkhir || payload.namaSurat,
        ayatDari: payload.ayatDari,
        ayatSampai: payload.ayatSampai,
        halaman: payload.halaman,
        program: payload.program,
        jilid: payload.jilid,
        halamanAwal: payload.halamanAwal,
        halamanAkhir: payload.halamanAkhir,
        nilai: payload.nilai,
        keterangan: payload.keterangan,
        predikat: payload.predikat,
        catatanMusyrif: payload.catatanMusyrif,
        waLink: res.waLink || '',
        waSent: false,
      };
      commitMutation((prev) => ({
        ...prev,
        hafalanList: [newHafalan, ...prev.hafalanList],
      }));
      scheduleBackgroundRefresh();
      return {
        waLink: res.waLink,
        idSetoran: newHafalan.idSetoran,
        message: res.message,
      };
    } finally {
      pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
    }
  };

  const handleSaveSantri = async (mode: 'create' | 'update', santri: Santri) => {
    const finalSantri: Santri = {
      ...santri,
      idSantri: santri.idSantri || `STR-${Date.now()}`,
    };
    runOptimisticWrite(
      (prev) => ({
        ...prev,
        santriList:
          mode === 'update'
            ? prev.santriList.map((s) => (s.idSantri === finalSantri.idSantri ? finalSantri : s))
            : [finalSantri, ...prev.santriList],
      }),
      async () => {
        const res = await saveSantri({ mode, santri: finalSantri });
        if (res.status !== 'success') {
          throw new Error(res.message || 'Gagal menyimpan data santri.');
        }
      },
      'Gagal menyimpan data santri.',
    );
  };

  const handleDeleteSantri = async (idSantri: string) => {
    runOptimisticWrite(
      (prev) => ({
        ...prev,
        santriList: prev.santriList.filter((s) => s.idSantri !== idSantri),
      }),
      async () => {
        const res = await deleteSantri(idSantri);
        if (res.status !== 'success') {
          throw new Error(res.message || 'Gagal menghapus data santri.');
        }
      },
      'Gagal menghapus data santri.',
    );
  };

  const handleSyncRoles = async () => {
    const result = await syncRoles();
    scheduleBackgroundRefresh();
    return result;
  };

  const handleSaveTemplates = async (templates: TemplateWA[]) => {
    runOptimisticWrite(
      (prev) => ({ ...prev, templates }),
      async () => {
        const res = await saveTemplateWA({ templates });
        if (res.status !== 'success') {
          throw new Error(res.message || 'Gagal menyimpan template WA.');
        }
      },
      'Gagal menyimpan template WA.',
    );
  };

  const handleSubmitKonfirmasiWali = async (
    payload: Parameters<typeof submitKonfirmasiInfaq>[0],
  ) => {
    pendingWritesRef.current += 1;
    try {
      const res = await submitKonfirmasiInfaq(payload);
      if (res.status !== 'success') {
        throw new Error(res.message || 'Gagal mengirim konfirmasi pembayaran.');
      }
      const newKonf: KonfirmasiInfaq = {
        idKonfirmasi: (res as { idKonfirmasi?: string }).idKonfirmasi || `KNF-${Date.now()}`,
        tanggalSubmit: new Date().toISOString(),
        idSantri: payload.idSantri,
        namaSantri: payload.namaSantri,
        halaqoh: activeChild?.halaqoh || '-',
        namaWali: activeChild?.namaWali || portalData.user.nama,
        noWa: payload.noWa,
        bulanInfaq: payload.bulanInfaq,
        metodeTransfer: payload.metodeTransfer,
        nominal: payload.nominal,
        catatanWali: payload.catatanWali,
        buktiUrl: '',
        previewImageUrl: '',
        status: 'Pending',
        catatanAdmin: '',
        waSent: false,
        waLink: '',
      };
      commitMutation((prev) => ({
        ...prev,
        konfirmasiList: [newKonf, ...prev.konfirmasiList],
      }));
      scheduleBackgroundRefresh();
      return { message: res.message };
    } finally {
      pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
    }
  };

  const handleUpdateKonfirmasi = async (
    payload: Parameters<typeof updateKonfirmasiInfaq>[0],
  ) => {
    if (payload.imageBase64) {
      pendingWritesRef.current += 1;
      try {
        const res = await updateKonfirmasiInfaq(payload);
        if (res.status !== 'success') {
          throw new Error(res.message || 'Gagal memperbarui data konfirmasi.');
        }
        commitMutation((prev) => ({
          ...prev,
          konfirmasiList: prev.konfirmasiList.map((k) =>
            k.idKonfirmasi === payload.idKonfirmasi
              ? {
                  ...k,
                  bulanInfaq: payload.bulanInfaq,
                  metodeTransfer: payload.metodeTransfer,
                  nominal: payload.nominal,
                  status: payload.status,
                  catatanWali: payload.catatanWali ?? k.catatanWali,
                  catatanAdmin: payload.catatanAdmin ?? k.catatanAdmin,
                }
              : k,
          ),
        }));
        scheduleBackgroundRefresh();
        return;
      } finally {
        pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
      }
    }
    runOptimisticWrite(
      (prev) => ({
        ...prev,
        konfirmasiList: prev.konfirmasiList.map((k) =>
          k.idKonfirmasi === payload.idKonfirmasi
            ? {
                ...k,
                bulanInfaq: payload.bulanInfaq,
                metodeTransfer: payload.metodeTransfer,
                nominal: payload.nominal,
                status: payload.status,
                catatanWali: payload.catatanWali ?? k.catatanWali,
                catatanAdmin: payload.catatanAdmin ?? k.catatanAdmin,
              }
            : k,
        ),
      }),
      async () => {
        const res = await updateKonfirmasiInfaq(payload);
        if (res.status !== 'success') {
          throw new Error(res.message || 'Gagal memperbarui data konfirmasi.');
        }
      },
      'Gagal memperbarui data konfirmasi.',
    );
  };

  const handleDeleteKonfirmasi = async (idKonfirmasi: string) => {
    runOptimisticWrite(
      (prev) => ({
        ...prev,
        konfirmasiList: prev.konfirmasiList.filter((k) => k.idKonfirmasi !== idKonfirmasi),
      }),
      async () => {
        const res = await deleteKonfirmasiInfaq(idKonfirmasi);
        if (res.status !== 'success') {
          throw new Error(res.message || 'Gagal menghapus data konfirmasi.');
        }
      },
      'Gagal menghapus data konfirmasi.',
    );
  };

  const handleUpdateTransaksi = async (
    payload: Parameters<typeof updateTransaksiKas>[0],
  ) => {
    runOptimisticWrite(
      (prev) => ({
        ...prev,
        transaksiList: prev.transaksiList.map((t) =>
          t.idTransaksi === payload.idTransaksi
            ? {
                ...t,
                ...payload,
                petugas: prev.user.nama,
              }
            : t,
        ),
      }),
      async () => {
        const res = await updateTransaksiKas({ ...payload, petugas: portalData.user.nama });
        if (res.status !== 'success') {
          throw new Error(res.message || 'Gagal memperbarui transaksi kas.');
        }
      },
      'Gagal memperbarui transaksi kas.',
    );
  };

  const handleDeleteTransaksi = async (idTransaksi: string) => {
    runOptimisticWrite(
      (prev) => ({
        ...prev,
        transaksiList: prev.transaksiList.filter((t) => t.idTransaksi !== idTransaksi),
      }),
      async () => {
        const res = await deleteTransaksiKas(idTransaksi);
        if (res.status !== 'success') {
          throw new Error(res.message || 'Gagal menghapus transaksi kas.');
        }
      },
      'Gagal menghapus transaksi kas.',
    );
  };

  const handleUpdateHafalan = async (
    payload: Parameters<typeof updateSetoranHafalan>[0],
  ) => {
    runOptimisticWrite(
      (prev) => ({
        ...prev,
        hafalanList: prev.hafalanList.map((h) =>
          h.idSetoran === payload.idSetoran ? { ...h, ...payload } : h,
        ),
      }),
      async () => {
        const res = await updateSetoranHafalan(payload);
        if (res.status !== 'success') {
          throw new Error(res.message || 'Gagal memperbarui setoran hafalan.');
        }
      },
      'Gagal memperbarui setoran hafalan.',
    );
  };

  const handleDeleteHafalan = async (idSetoran: string) => {
    runOptimisticWrite(
      (prev) => ({
        ...prev,
        hafalanList: prev.hafalanList.filter((h) => h.idSetoran !== idSetoran),
      }),
      async () => {
        const res = await deleteSetoranHafalan(idSetoran);
        if (res.status !== 'success') {
          throw new Error(res.message || 'Gagal menghapus setoran hafalan.');
        }
      },
      'Gagal menghapus setoran hafalan.',
    );
  };

  const handleSubmitPresensiBatch = async (
    records: Array<Omit<PresensiSantri, 'idPresensi'>>,
  ) => {
    const optimisticRecords: PresensiSantri[] = records.map((r, i) => ({
      ...r,
      idPresensi: `PRS-${Date.now()}-${i + 1}`,
    }));
    runOptimisticWrite(
      (prev) => {
        const filtered = prev.presensiList.filter(
          (p) => !optimisticRecords.some((s) => s.tanggal === p.tanggal && s.idSantri === p.idSantri),
        );
        return { ...prev, presensiList: [...optimisticRecords, ...filtered] };
      },
      async () => {
        await submitPresensiBatch(records);
      },
      'Gagal menyimpan presensi santri.',
    );
  };

  const handleUpdatePresensi = async (record: PresensiSantri) => {
    runOptimisticWrite(
      (prev) => ({
        ...prev,
        presensiList: prev.presensiList.map((p) =>
          p.idPresensi === record.idPresensi ? record : p,
        ),
      }),
      async () => {
        await updatePresensiRecord(record);
      },
      'Gagal memperbarui presensi.',
    );
  };

  const handleDeletePresensi = async (idPresensi: string) => {
    runOptimisticWrite(
      (prev) => ({
        ...prev,
        presensiList: prev.presensiList.filter((p) => p.idPresensi !== idPresensi),
      }),
      async () => {
        await deletePresensiRecord(idPresensi);
      },
      'Gagal menghapus presensi.',
    );
  };

  const handleSaveJadwal = async (jadwal: JadwalHalaqoh) => {
    const currentJadwal = portalData.jadwalList;
    const item: JadwalHalaqoh = {
      ...jadwal,
      idJadwal: jadwal.idJadwal || `JDW-${Date.now()}`,
      updatedAt: new Date().toISOString(),
    };
    const exists = currentJadwal.some((j) => j.idJadwal === item.idJadwal);
    const optimisticList = exists
      ? currentJadwal.map((j) => (j.idJadwal === item.idJadwal ? item : j))
      : [item, ...currentJadwal];
    runOptimisticWrite(
      (prev) => ({ ...prev, jadwalList: optimisticList }),
      async () => {
        await saveJadwalHalaqoh(item, currentJadwal);
      },
      'Gagal menyimpan jadwal halaqoh.',
    );
  };

  const handleDeleteJadwal = async (idJadwal: string) => {
    const currentJadwal = portalData.jadwalList;
    runOptimisticWrite(
      (prev) => ({
        ...prev,
        jadwalList: prev.jadwalList.filter((j) => j.idJadwal !== idJadwal),
      }),
      async () => {
        await deleteJadwalHalaqoh(idJadwal, currentJadwal);
      },
      'Gagal menghapus jadwal halaqoh.',
    );
  };

  const handleResetJadwal = async () => {
    runOptimisticWrite(
      (prev) => prev,
      async () => {
        const { nextList } = await resetDefaultJadwalKbm();
        commitMutation((prev) => ({ ...prev, jadwalList: nextList }));
      },
      'Gagal mereset jadwal standar.',
    );
  };

  const handleSaveRaportMeta = async (meta: RaportMeta) => {
    const currentRaport = portalData.raportList;
    runOptimisticWrite(
      (prev) => {
        const exists = prev.raportList.some((r) => r.idSantri === meta.idSantri);
        return {
          ...prev,
          raportList: exists
            ? prev.raportList.map((r) => (r.idSantri === meta.idSantri ? meta : r))
            : [...prev.raportList, meta],
        };
      },
      async () => {
        await saveRaportMeta(meta, currentRaport);
      },
      'Gagal menyimpan konfigurasi rapor.',
    );
  };

  const handleSaveSignatures = async (signatures: LembagaSignatures) => {
    runOptimisticWrite(
      (prev) => ({ ...prev, signatures: { ...signatures, updatedAt: new Date().toISOString() } }),
      async () => {
        await saveSignatures(signatures);
      },
      'Gagal menyimpan tanda tangan digital.',
    );
  };

  const safeActiveMenu = navItems.some((n) => n.id === activeMenu)
    ? activeMenu
    : getDefaultMenuForRole(portalData.user.role);

  return (
    <AppShell
      user={portalData.user}
      navItems={navItems}
      activeMenu={safeActiveMenu}
      onSelectMenu={setActiveMenu}
      onRefresh={handleRefresh}
      isSyncing={isSyncing}
      lastSyncedAt={portalData.lastSyncedAt}
      onLogout={handleLogout}
      daftarAnak={daftarAnak}
      selectedSantriId={activeChild?.idSantri ?? selectedSantriId}
      onSelectSantriId={setSelectedSantriId}
    >
      {syncNotice && (
        <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          {syncNotice}
        </div>
      )}

      {portalData.user.role === 'Wali_Santri' && daftarAnak.length > 1 && (
        <WaliChildSwitcher
          daftarAnak={daftarAnak}
          selectedSantriId={activeChild?.idSantri ?? selectedSantriId}
          onSelectSantri={setSelectedSantriId}
        />
      )}

      {/* ADMIN ROUTES */}
      {portalData.user.role === 'Admin' && safeActiveMenu === 'admin-dashboard' && (
        <AdminDashboardView data={portalData} onNavigate={setActiveMenu} />
      )}
      {portalData.user.role === 'Admin' && safeActiveMenu === 'admin-verifikasi' && (
        <AdminVerifikasiView
          konfirmasiList={portalData.konfirmasiList}
          onVerify={handleVerifyKonfirmasi}
          onUpdateKonfirmasi={handleUpdateKonfirmasi}
          onDeleteKonfirmasi={handleDeleteKonfirmasi}
          onMarkWaSent={handleMarkWaSentKonfirmasi}
        />
      )}
      {portalData.user.role === 'Admin' && safeActiveMenu === 'admin-matriks' && (
        <AdminMatriksInfaqView
          santriList={portalData.santriList}
          konfirmasiList={portalData.konfirmasiList}
          transaksiList={portalData.transaksiList}
          halaqohList={portalData.halaqohList}
          templates={portalData.templates}
          onQuickInputKas={(prefill) => {
            if (prefill) {
              setKasPrefill({
                idSantri: prefill.idSantri,
                months: prefill.months,
                key: Date.now(),
              });
            } else {
              setKasPrefill(undefined);
            }
            setActiveMenu('admin-transaksi');
          }}
        />
      )}
      {portalData.user.role === 'Admin' && safeActiveMenu === 'admin-transaksi' && (
        <AdminTransaksiView
          santriList={portalData.santriList}
          transaksiList={portalData.transaksiList}
          prefillData={kasPrefill}
          onSubmitTransaksi={handleSubmitTransaksi}
          onUpdateTransaksi={handleUpdateTransaksi}
          onDeleteTransaksi={handleDeleteTransaksi}
          onMarkWaSent={handleMarkWaSentTransaksi}
        />
      )}
      {portalData.user.role === 'Admin' && safeActiveMenu === 'admin-hafalan' && (
        <HafalanRekapView
          hafalanList={portalData.hafalanList}
          halaqohList={portalData.halaqohList}
          showHalaqohFilter
          onUpdateHafalan={handleUpdateHafalan}
          onDeleteHafalan={handleDeleteHafalan}
        />
      )}
      {portalData.user.role === 'Admin' && safeActiveMenu === 'admin-presensi' && (
        <PresensiView
          user={portalData.user}
          santriList={portalData.santriList}
          presensiList={portalData.presensiList}
          halaqohList={portalData.halaqohList}
          allowInput
          onSubmitBatch={handleSubmitPresensiBatch}
          onUpdatePresensi={handleUpdatePresensi}
          onDeletePresensi={handleDeletePresensi}
        />
      )}
      {portalData.user.role === 'Admin' && safeActiveMenu === 'admin-jadwal' && (
        <JadwalHalaqohView
          jadwalList={portalData.jadwalList}
          halaqohList={portalData.halaqohList}
          santriList={portalData.santriList}
          canEdit
          onSaveJadwal={handleSaveJadwal}
          onDeleteJadwal={handleDeleteJadwal}
          onResetDefault={handleResetJadwal}
        />
      )}
      {portalData.user.role === 'Admin' && safeActiveMenu === 'admin-raport' && (
        <RaportView
          role="Admin"
          santriList={portalData.santriList}
          hafalanList={portalData.hafalanList}
          presensiList={portalData.presensiList}
          raportList={portalData.raportList}
          halaqohList={portalData.halaqohList}
          signatures={portalData.signatures}
          onSaveRaportMeta={handleSaveRaportMeta}
          onOpenSignatureSettings={() => setActiveMenu('admin-template')}
        />
      )}
      {portalData.user.role === 'Admin' && safeActiveMenu === 'admin-santri' && (
        <AdminSantriView
          santriList={portalData.santriList}
          konfirmasiList={portalData.konfirmasiList}
          hafalanList={portalData.hafalanList}
          halaqohList={portalData.halaqohList}
          onSaveSantri={handleSaveSantri}
          onDeleteSantri={handleDeleteSantri}
          onSyncRoles={handleSyncRoles}
        />
      )}
      {portalData.user.role === 'Admin' && safeActiveMenu === 'admin-template' && (
        <AdminTemplateWaView
          templates={portalData.templates}
          signatures={portalData.signatures}
          halaqohList={portalData.halaqohList}
          musyrifList={musyrifList}
          onSaveTemplates={handleSaveTemplates}
          onSaveSignatures={handleSaveSignatures}
        />
      )}

      {/* PENGAJAR (MUSYRIF) ROUTES */}
      {portalData.user.role === 'Pengajar' && safeActiveMenu === 'pengajar-dashboard' && (
        <PengajarDashboardView
          user={portalData.user}
          halaqohSantri={halaqohSantri}
          halaqohHafalan={halaqohHafalan}
          onNavigate={setActiveMenu}
          onQuickInputForSantri={(id) => {
            setPreselectedSantriId(id);
            setActiveMenu('pengajar-input');
          }}
        />
      )}
      {portalData.user.role === 'Pengajar' && safeActiveMenu === 'pengajar-input' && (
        <PengajarInputHafalanView
          user={portalData.user}
          halaqohSantri={halaqohSantri}
          preselectedSantriId={preselectedSantriId}
          recentHafalan={halaqohHafalan}
          onSubmitHafalan={handleSubmitHafalan}
          onMarkWaSent={handleMarkWaSentHafalan}
        />
      )}
      {portalData.user.role === 'Pengajar' && safeActiveMenu === 'pengajar-rekap' && (
        <HafalanRekapView
          hafalanList={halaqohHafalan}
          halaqohList={portalData.halaqohList}
          showHalaqohFilter={false}
          onUpdateHafalan={handleUpdateHafalan}
          onDeleteHafalan={handleDeleteHafalan}
          onMarkWaSent={handleMarkWaSentHafalan}
        />
      )}
      {portalData.user.role === 'Pengajar' && safeActiveMenu === 'pengajar-presensi' && (
        <PresensiView
          user={portalData.user}
          santriList={halaqohSantri}
          presensiList={halaqohPresensi}
          halaqohList={portalData.halaqohList}
          allowInput
          onSubmitBatch={handleSubmitPresensiBatch}
          onUpdatePresensi={handleUpdatePresensi}
          onDeletePresensi={handleDeletePresensi}
        />
      )}
      {portalData.user.role === 'Pengajar' && safeActiveMenu === 'pengajar-jadwal' && (
        <JadwalHalaqohView
          jadwalList={portalData.jadwalList}
          halaqohList={portalData.halaqohList}
          santriList={halaqohSantri}
          canEdit
          onSaveJadwal={handleSaveJadwal}
          onDeleteJadwal={handleDeleteJadwal}
          onResetDefault={handleResetJadwal}
        />
      )}
      {portalData.user.role === 'Pengajar' && safeActiveMenu === 'pengajar-raport' && (
        <RaportView
          role="Pengajar"
          santriList={halaqohSantri}
          hafalanList={halaqohHafalan}
          presensiList={halaqohPresensi}
          raportList={portalData.raportList}
          halaqohList={portalData.halaqohList}
          signatures={portalData.signatures}
          onSaveRaportMeta={handleSaveRaportMeta}
        />
      )}

      {/* WALI SANTRI ROUTES */}
      {portalData.user.role === 'Wali_Santri' && safeActiveMenu === 'wali-ringkasan' && (
        <WaliRingkasanView
          activeChild={activeChild}
          konfirmasiList={activeChildKonfirmasi}
          hafalanList={activeChildHafalan}
          presensiList={activeChildPresensi}
          onNavigate={setActiveMenu}
        />
      )}
      {portalData.user.role === 'Wali_Santri' && safeActiveMenu === 'wali-infaq' && (
        <WaliInfaqView
          user={portalData.user}
          activeChild={activeChild}
          konfirmasiList={activeChildKonfirmasi}
          onSubmitKonfirmasi={handleSubmitKonfirmasiWali}
          onUpdatePendingKonfirmasi={(p) =>
            handleUpdateKonfirmasi({ ...p, status: 'Pending' })
          }
          onDeletePendingKonfirmasi={handleDeleteKonfirmasi}
        />
      )}
      {portalData.user.role === 'Wali_Santri' && safeActiveMenu === 'wali-hafalan' && (
        <WaliHafalanView
          activeChild={activeChild}
          hafalanList={activeChildHafalan}
        />
      )}
      {portalData.user.role === 'Wali_Santri' && safeActiveMenu === 'wali-presensi' && (
        <WaliPresensiView
          activeChild={activeChild}
          presensiList={activeChildPresensi}
        />
      )}
      {portalData.user.role === 'Wali_Santri' && safeActiveMenu === 'wali-jadwal' && (
        <JadwalHalaqohView
          jadwalList={portalData.jadwalList}
          halaqohList={portalData.halaqohList}
          canEdit={false}
          activeChild={activeChild}
          onSaveJadwal={handleSaveJadwal}
          onDeleteJadwal={handleDeleteJadwal}
          onResetDefault={handleResetJadwal}
        />
      )}
      {portalData.user.role === 'Wali_Santri' && safeActiveMenu === 'wali-raport' && (
        <RaportView
          role="Wali_Santri"
          santriList={daftarAnak}
          hafalanList={activeChildHafalan}
          presensiList={activeChildPresensi}
          raportList={portalData.raportList}
          halaqohList={portalData.halaqohList}
          signatures={portalData.signatures}
          activeChild={activeChild}
        />
      )}
    </AppShell>
  );
}
