import { GraduationCap, Users } from 'lucide-react';
import type { Santri } from '../types/rtaj';

interface WaliChildSwitcherProps {
  daftarAnak: Santri[];
  selectedSantriId: string;
  onSelectSantri: (idSantri: string) => void;
}

export function WaliChildSwitcher({
  daftarAnak,
  selectedSantriId,
  onSelectSantri,
}: WaliChildSwitcherProps) {
  if (daftarAnak.length <= 1) return null;

  return (
    <section
      aria-label="Pilih Ananda Aktif"
      className="mb-6 bg-white border border-emerald-200 rounded-2xl p-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
          <Users className="w-4 h-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-900">
            Pilih Ananda ({daftarAnak.length} Terdaftar)
          </p>
          <p className="text-[11px] text-slate-500">
            Seluruh ringkasan, infaq, dan hafalan mengikuti ananda yang dipilih.
          </p>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Daftar Ananda"
        className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl"
      >
        {daftarAnak.map((anak) => {
          const isActive = anak.idSantri === selectedSantriId;
          const kelasLabel = anak.kelas || anak.halaqoh || '-';
          return (
            <button
              key={anak.idSantri}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectSantri(anak.idSantri)}
              className={`px-3.5 py-2 rounded-lg text-left transition-colors cursor-pointer flex items-center gap-2 ${
                isActive
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white/80 hover:text-slate-900'
              }`}
            >
              <GraduationCap
                className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-emerald-100' : 'text-emerald-700'}`}
                aria-hidden="true"
              />
              <span className="min-w-0">
                <span className="block text-xs font-semibold leading-tight whitespace-nowrap">
                  {anak.namaSantri}
                </span>
                <span
                  className={`block text-[10px] leading-tight whitespace-nowrap ${
                    isActive ? 'text-emerald-100' : 'text-slate-500'
                  }`}
                >
                  {kelasLabel}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
