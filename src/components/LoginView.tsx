import { useState, type FormEvent } from 'react';
import {
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import {
  getSavedAccountHints,
  removeSavedAccountHint,
  type SavedAccountHint,
} from '../services/gasApi';
import { RtajEmblem } from './RtajEmblem';

interface LoginViewProps {
  onLogin: (username: string, password: string, remember?: boolean) => Promise<void>;
  isLoading: boolean;
  errorMessage: string | null;
}

export function LoginView({ onLogin, isLoading, errorMessage }: LoginViewProps) {
  const [savedAccounts, setSavedAccounts] = useState<SavedAccountHint[]>(() =>
    getSavedAccountHints(),
  );
  const [loginMode, setLoginMode] = useState<'staff' | 'wali'>(() =>
    savedAccounts[0]?.role === 'Wali_Santri' ? 'wali' : 'staff',
  );
  const [username, setUsername] = useState(() => savedAccounts[0]?.username ?? '');
  const [password, setPassword] = useState(() => savedAccounts[0]?.password ?? '');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [imgError, setImgError] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) return;
    await onLogin(username.trim(), password.trim(), rememberMe);
  };

  const handleQuickLogin = async (acc: SavedAccountHint) => {
    setLoginMode(acc.role === 'Wali_Santri' ? 'wali' : 'staff');
    setUsername(acc.username);
    setPassword(acc.password);
    await onLogin(acc.username, acc.password, rememberMe);
  };

  const handleRemoveHint = (targetUsername: string) => {
    const next = removeSavedAccountHint(targetUsername);
    setSavedAccounts(next);
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#F7F9F8]">
      {/* Left Architectural Hero Panel */}
      <div className="relative hidden lg:flex lg:col-span-6 bg-[#053B2E] overflow-hidden items-stretch">
        {!imgError ? (
          <img
            src="/assets/rtaj-gedung.jpg"
            alt="Gedung Rumah Tahfizh Al Jazary, Jl. Pulo Asem Utara IX No. 1, Rawamangun, Jakarta Timur"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="absolute inset-0 w-full h-full object-cover object-[center_32%]"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#064E3B] via-[#053B2E] to-[#022C22]" />
        )}

        <div className="absolute inset-0 bg-gradient-to-b from-[#022C22]/80 via-[#053B2E]/15 to-[#022C22]/95" />
        <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-[#022C22] via-[#022C22]/75 to-transparent" />

        <div className="relative z-10 flex flex-col justify-between p-12 text-white w-full">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-white p-1 shadow-xs flex items-center justify-center shrink-0">
              <RtajEmblem className="w-10 h-10" />
            </div>
            <div>
              <p className="font-display text-lg font-semibold tracking-tight text-white">
                Rumah Tahfizh Al Jazary
              </p>
              <p className="text-xs text-emerald-100/90">
                Jl. Pulo Asem Utara IX No. 1 · Rawamangun, Jakarta Timur
              </p>
            </div>
          </div>

          <div className="max-w-lg space-y-4">
            <h1 className="font-display text-3xl xl:text-4xl font-semibold leading-tight tracking-tight text-balance text-white">
              Amanah dalam pengelolaan infaq, terukur dalam menjaga hafalan Al-Qur&apos;an.
            </h1>
            <p className="text-sm leading-relaxed text-emerald-50/90 max-w-md">
              Terhubung langsung dengan sistem pencatatan Rumah Tahfizh Al Jazary untuk Admin,
              Musyrif Halaqoh, dan Wali Santri secara real-time.
            </p>
            <div className="pt-4 border-t border-white/15 flex items-center gap-4 text-xs text-emerald-100/85">
              <span>Admin Keuangan</span>
              <span aria-hidden="true">·</span>
              <span>Musyrif Halaqoh</span>
              <span aria-hidden="true">·</span>
              <span>Wali Santri</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right Login Workspace */}
      <div className="lg:col-span-6 flex flex-col justify-center px-6 py-8 sm:px-12 lg:px-16">
        <div className="w-full max-w-md mx-auto">
          {/* Mobile Architectural Brand Card */}
          <div className="lg:hidden mb-6 relative h-44 sm:h-48 rounded-2xl overflow-hidden border border-slate-200 bg-[#053B2E]">
            {!imgError ? (
              <img
                src="/assets/rtaj-gedung.jpg"
                alt="Gedung Rumah Tahfizh Al Jazary, Rawamangun"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="absolute inset-0 w-full h-full object-cover object-[center_34%]"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-[#064E3B] via-[#053B2E] to-[#022C22]" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#022C22]/95 via-[#022C22]/45 to-transparent" />
            <div className="relative z-10 h-full flex items-end p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white p-1 flex items-center justify-center shrink-0">
                  <RtajEmblem className="w-8 h-8" />
                </div>
                <div>
                  <h1 className="font-display text-base font-semibold text-white leading-tight">
                    Rumah Tahfizh Al Jazary
                  </h1>
                  <p className="text-[11px] text-emerald-100/90">
                    Rawamangun, Jakarta Timur · Portal Infaq &amp; Hafalan
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mb-6">
            <h2 className="font-display text-2xl font-semibold text-slate-900 tracking-tight">
              Masuk ke Portal RTAJ
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Cukup login sekali — sesi akan tersimpan otomatis di perangkat ini.
            </p>
          </div>

          {/* Disarankan / Akun Tersimpan 1-Klik */}
          {savedAccounts.length > 0 && (
            <div className="mb-5 bg-emerald-50/80 border border-emerald-200 rounded-2xl p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
                <UserCheck className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                <span>Akun Disarankan (Masuk 1-Klik)</span>
              </div>
              <div className="space-y-1.5">
                {savedAccounts.map((acc) => (
                  <div
                    key={acc.username}
                    className="flex items-center justify-between gap-2 bg-white border border-emerald-200/80 rounded-xl px-3 py-2"
                  >
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => handleQuickLogin(acc)}
                      className="flex-1 text-left cursor-pointer disabled:opacity-50"
                    >
                      <p className="text-xs font-semibold text-slate-900">{acc.nama}</p>
                      <p className="text-[11px] text-slate-500 font-mono">
                        {acc.username} · {acc.role.replace('_', ' ')}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveHint(acc.username)}
                      aria-label={`Hapus saran akun ${acc.nama}`}
                      className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Role Mode Selector */}
          <div
            role="tablist"
            aria-label="Jenis Akun"
            className="grid grid-cols-2 gap-1 p-1 bg-slate-200/70 rounded-xl mb-6"
          >
            <button
              type="button"
              role="tab"
              aria-selected={loginMode === 'staff'}
              onClick={() => setLoginMode('staff')}
              className={`py-2 px-3 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                loginMode === 'staff'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Admin &amp; Pengajar
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={loginMode === 'wali'}
              onClick={() => setLoginMode('wali')}
              className={`py-2 px-3 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                loginMode === 'wali'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Wali Santri
            </button>
          </div>

          {/* Login Form Card */}
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 space-y-5"
          >
            {errorMessage && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 leading-relaxed"
              >
                {errorMessage}
              </div>
            )}

            <div>
              <label
                htmlFor="rtaj-username"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                {loginMode === 'wali' ? 'Nomor WhatsApp Wali' : 'Username / Nomor WhatsApp'}
              </label>
              <div className="relative">
                <User
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="rtaj-username"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={loginMode === 'wali' ? 'Contoh: 081234567890' : 'Masukkan username atau No. WA'}
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700 transition-colors"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="rtaj-password"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                {loginMode === 'wali' ? 'Tanggal Lahir Santri (DDMMYYYY)' : 'Password'}
              </label>
              <div className="relative">
                {loginMode === 'wali' ? (
                  <KeyRound
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                ) : (
                  <Lock
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                )}
                <input
                  id="rtaj-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    loginMode === 'wali' ? 'Format DDMMYYYY, contoh: 15082014' : 'Masukkan password akun'
                  }
                  className="w-full pl-10 pr-10 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700 transition-colors font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {loginMode === 'wali' && (
                <p className="mt-1.5 text-xs text-slate-500">
                  Gunakan 8 digit tanggal lahir salah satu ananda tanpa spasi atau tanda hubung.
                </p>
              )}
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
              />
              <span>Tetap masuk di perangkat ini (langsung buka dashboard)</span>
            </label>

            <button
              type="submit"
              disabled={isLoading || !username.trim() || !password.trim()}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Memverifikasi Akun...</span>
                </>
              ) : (
                <span>Masuk ke Dashboard</span>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
