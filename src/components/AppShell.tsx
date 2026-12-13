import { useState, type ReactNode } from 'react';
import {
  Award,
  BookOpenCheck,
  CalendarCheck2,
  CalendarClock,
  CheckSquare,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  PlusCircle,
  RefreshCw,
  Table2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type { Santri, UserSession } from '../types/rtaj';
import { formatWaktuSync } from '../utils/format';
import { RtajEmblem } from './RtajEmblem';

export interface NavItem {
  id: string;
  label: string;
  badgeCount?: number;
}

interface AppShellProps {
  user: UserSession;
  navItems: NavItem[];
  activeMenu: string;
  onSelectMenu: (id: string) => void;
  onRefresh: () => void;
  isSyncing: boolean;
  lastSyncedAt: string;
  onLogout: () => void;
  daftarAnak?: Santri[];
  selectedSantriId?: string;
  onSelectSantriId?: (idSantri: string) => void;
  children: ReactNode;
}

function getNavIcon(id: string) {
  switch (id) {
    case 'admin-dashboard':
    case 'pengajar-dashboard':
    case 'wali-ringkasan':
      return LayoutDashboard;
    case 'admin-verifikasi':
      return CheckSquare;
    case 'admin-matriks':
      return Table2;
    case 'admin-transaksi':
      return Wallet;
    case 'admin-hafalan':
    case 'pengajar-rekap':
    case 'wali-hafalan':
      return BookOpenCheck;
    case 'admin-presensi':
    case 'pengajar-presensi':
    case 'wali-presensi':
      return CalendarCheck2;
    case 'admin-jadwal':
    case 'pengajar-jadwal':
    case 'wali-jadwal':
      return CalendarClock;
    case 'admin-raport':
    case 'pengajar-raport':
    case 'wali-raport':
      return Award;
    case 'admin-santri':
      return Users;
    case 'admin-template':
      return MessageSquareText;
    case 'pengajar-input':
      return PlusCircle;
    case 'wali-infaq':
      return FileSpreadsheet;
    default:
      return LayoutDashboard;
  }
}

function formatRoleLabel(role: UserSession['role']): string {
  if (role === 'Admin') return 'Admin Keuangan & Akademik';
  if (role === 'Pengajar') return 'Pengajar (Musyrif)';
  return 'Wali Santri';
}

export function AppShell({
  user,
  navItems,
  activeMenu,
  onSelectMenu,
  onRefresh,
  isSyncing,
  lastSyncedAt,
  onLogout,
  daftarAnak = [],
  selectedSantriId = '',
  onSelectSantriId,
  children,
}: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const activeItem = navItems.find((item) => item.id === activeMenu) ?? navItems[0];

  const handleNavClick = (id: string) => {
    onSelectMenu(id);
    setDrawerOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#053B2E] text-white select-none">
      {/* Brand Header */}
      <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-white p-1 flex items-center justify-center shrink-0">
            <RtajEmblem className="w-8 h-8" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-sm font-semibold text-white truncate">
              Al Jazary RTAJ
            </p>
            <p className="text-[11px] text-emerald-200/75 truncate">
              Manajemen Infaq &amp; Hafalan
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          aria-label="Tutup menu navigasi"
          className="lg:hidden p-1.5 rounded-lg text-emerald-100 hover:bg-white/10 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav aria-label="Menu Utama" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = getNavIcon(item.id);
          const isActive = item.id === activeMenu;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-left text-[13px] font-medium transition-colors cursor-pointer ${
                isActive
                  ? 'bg-emerald-700/90 text-white'
                  : 'text-emerald-100/80 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 shrink-0 opacity-90" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                <span className="px-2 py-0.5 text-[11px] font-mono font-semibold tabular-nums rounded-md bg-amber-400 text-slate-950 shrink-0">
                  {item.badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Account Footer */}
      <div className="p-4 border-t border-white/10 space-y-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-white truncate">{user.nama}</p>
          <p className="text-xs text-emerald-200/75 truncate">
            {formatRoleLabel(user.role)}
            {user.halaqoh && user.halaqoh !== '-' ? ` · ${user.halaqoh}` : ''}
          </p>
        </div>
        {user.role === 'Wali_Santri' && daftarAnak.length > 1 && onSelectSantriId && (
          <div className="space-y-1">
            <label
              htmlFor="sidebar-child-switcher"
              className="block text-[11px] font-medium text-emerald-200/80"
            >
              Ananda Aktif
            </label>
            <select
              id="sidebar-child-switcher"
              value={selectedSantriId}
              onChange={(e) => {
                onSelectSantriId(e.target.value);
                setDrawerOpen(false);
              }}
              className="w-full px-2.5 py-1.5 rounded-lg bg-emerald-950/70 border border-white/15 text-xs text-white focus:outline-none focus:border-emerald-400"
            >
              {daftarAnak.map((anak) => (
                <option key={anak.idSantri} value={anak.idSantri} className="text-slate-900 bg-white">
                  {anak.namaSantri} ({anak.kelas || anak.halaqoh})
                </option>
              ))}
            </select>
          </div>
        )}
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white transition-colors whitespace-nowrap cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Keluar Akun</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F9F8] flex">
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 z-30 border-r border-emerald-950/15">
        {sidebarContent}
      </aside>

      {/* Mobile Collapsible Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[82vw] h-full z-10 shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Workspace Header */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 -ml-1.5 rounded-lg text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-semibold text-slate-900 truncate">
                {activeItem?.label ?? 'Dashboard'}
              </h1>
              <p className="hidden sm:block text-xs text-slate-500 truncate">
                {formatRoleLabel(user.role)}
                <span aria-hidden="true"> · </span>
                <span className="font-mono tabular-nums">
                  Sinkron {formatWaktuSync(lastSyncedAt)}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onRefresh}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-emerald-700 ${isSyncing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{isSyncing ? 'Menyinkronkan...' : 'Refresh'}</span>
            </button>
          </div>
        </header>

        {/* Page Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1280px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
