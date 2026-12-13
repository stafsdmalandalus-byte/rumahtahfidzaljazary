import { useMemo, useState } from 'react';
import { Calendar, Check, X } from 'lucide-react';
import { INFAQ_MONTH_NAMES, INFAQ_YEAR_OPTIONS } from '../data/quranSurah';

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export function parseBulanInfaqList(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(/[,;]+/)
    .map((s) => s.trim())
    .filter((s) => Boolean(s) && s !== '-');
}

export function sortBulanInfaqList(items: string[]): string[] {
  const monthIdxMap = new Map<string, number>(
    INFAQ_MONTH_NAMES.map((m, idx) => [m.toLowerCase(), idx]),
  );
  return [...items].sort((a, b) => {
    const yearMatchA = a.match(/\b(20\d{2})\b/);
    const yearMatchB = b.match(/\b(20\d{2})\b/);
    const yearA = yearMatchA ? Number(yearMatchA[1]) : 9999;
    const yearB = yearMatchB ? Number(yearMatchB[1]) : 9999;
    if (yearA !== yearB) return yearA - yearB;

    const monthWordA = a.replace(/\b20\d{2}\b/, '').trim().toLowerCase();
    const monthWordB = b.replace(/\b20\d{2}\b/, '').trim().toLowerCase();
    const mIdxA = monthIdxMap.get(monthWordA) ?? 99;
    const mIdxB = monthIdxMap.get(monthWordB) ?? 99;
    return mIdxA - mIdxB;
  });
}

export function getDefaultBulanInfaq(): string {
  const now = new Date();
  const year = Math.min(2027, Math.max(2024, now.getFullYear()));
  const month = INFAQ_MONTH_NAMES[now.getMonth()] ?? 'Januari';
  return `${month} ${year}`;
}

interface MultiBulanSelectorProps {
  id?: string;
  label?: string;
  value: string;
  onChange: (formattedValue: string, selectedList: string[]) => void;
  helperText?: string;
}

export function MultiBulanSelector({
  id,
  label = 'Bulan Infaq (Bisa Pilih Banyak Bulan & Tahun Lalu)',
  value,
  onChange,
  helperText,
}: MultiBulanSelectorProps) {
  const selectedList = useMemo(() => parseBulanInfaqList(value), [value]);

  const initialYear = useMemo(() => {
    const firstYear = selectedList[0]?.match(/\b(20\d{2})\b/)?.[1];
    if (firstYear && (INFAQ_YEAR_OPTIONS as readonly string[]).includes(firstYear)) {
      return firstYear;
    }
    const curr = String(new Date().getFullYear());
    return (INFAQ_YEAR_OPTIONS as readonly string[]).includes(curr) ? curr : '2026';
  }, [selectedList]);

  const [activeYear, setActiveYear] = useState<string>(initialYear);

  const selectedSet = useMemo(
    () => new Set(selectedList.map((item) => item.toLowerCase())),
    [selectedList],
  );

  const commitList = (next: string[]) => {
    const sorted = sortBulanInfaqList(next);
    onChange(sorted.join(', '), sorted);
  };

  const toggleMonth = (monthName: string) => {
    const labelStr = `${monthName} ${activeYear}`;
    const key = labelStr.toLowerCase();
    if (selectedSet.has(key)) {
      commitList(selectedList.filter((item) => item.toLowerCase() !== key));
    } else {
      commitList([...selectedList, labelStr]);
    }
  };

  const handleSelectFullYear = () => {
    const yearMonths = INFAQ_MONTH_NAMES.map((m) => `${m} ${activeYear}`);
    const yearKeys = new Set(yearMonths.map((x) => x.toLowerCase()));
    const allSelected = yearMonths.every((x) => selectedSet.has(x.toLowerCase()));
    if (allSelected) {
      commitList(selectedList.filter((item) => !yearKeys.has(item.toLowerCase())));
    } else {
      const merged = [...selectedList];
      yearMonths.forEach((ym) => {
        if (!selectedSet.has(ym.toLowerCase())) merged.push(ym);
      });
      commitList(merged);
    }
  };

  const handleSelectCurrentMonth = () => {
    const def = getDefaultBulanInfaq();
    const yr = def.match(/\b(20\d{2})\b/)?.[1];
    if (yr) setActiveYear(yr);
    if (!selectedSet.has(def.toLowerCase())) {
      commitList([...selectedList, def]);
    }
  };

  const allInActiveYearSelected = INFAQ_MONTH_NAMES.every((m) =>
    selectedSet.has(`${m} ${activeYear}`.toLowerCase()),
  );

  return (
    <div id={id} className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
          <Calendar className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
          <span>{label}</span>
        </label>
        <span className="text-[11px] font-mono tabular-nums font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
          {selectedList.length} bulan dipilih
        </span>
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
        {/* Year Tabs + Quick Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-lg">
            {INFAQ_YEAR_OPTIONS.map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setActiveYear(yr)}
                className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md transition-colors cursor-pointer ${
                  activeYear === yr
                    ? 'bg-white text-emerald-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleSelectCurrentMonth}
              className="px-2 py-1 text-[11px] font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 cursor-pointer"
            >
              + Bulan Ini
            </button>
            <button
              type="button"
              onClick={handleSelectFullYear}
              className="px-2 py-1 text-[11px] font-medium rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 cursor-pointer"
            >
              {allInActiveYearSelected ? `Batal ${activeYear}` : `12 Bln (${activeYear})`}
            </button>
            {selectedList.length > 0 && (
              <button
                type="button"
                onClick={() => commitList([])}
                className="px-2 py-1 text-[11px] font-medium rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* 12 Month Grid */}
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
          {INFAQ_MONTH_NAMES.map((mName, idx) => {
            const fullLabel = `${mName} ${activeYear}`;
            const active = selectedSet.has(fullLabel.toLowerCase());
            return (
              <button
                key={fullLabel}
                type="button"
                onClick={() => toggleMonth(mName)}
                aria-pressed={active}
                className={`py-1.5 px-1.5 rounded-lg border text-xs font-medium transition-colors flex items-center justify-center gap-1 cursor-pointer ${
                  active
                    ? 'bg-emerald-700 border-emerald-700 text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-400 hover:bg-emerald-50/40'
                }`}
              >
                {active && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                <span>{SHORT_MONTHS[idx]}</span>
              </button>
            );
          })}
        </div>

        {/* Selected Chips Across Years */}
        {selectedList.length > 0 ? (
          <div className="pt-1.5 border-t border-slate-200/80 flex flex-wrap gap-1.5">
            {selectedList.map((item) => (
              <span
                key={item}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-emerald-200 text-[11px] font-medium text-emerald-900"
              >
                <span>{item}</span>
                <button
                  type="button"
                  onClick={() =>
                    commitList(selectedList.filter((x) => x.toLowerCase() !== item.toLowerCase()))
                  }
                  aria-label={`Hapus ${item}`}
                  className="text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        ) : (
          <p className="text-[11px] text-amber-700">
            Pilih minimal 1 bulan infaq di atas (bisa pilih lintas tahun untuk rapel / bulan lama).
          </p>
        )}
      </div>

      {helperText && <p className="text-[11px] text-slate-500">{helperText}</p>}
    </div>
  );
}
