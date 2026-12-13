import { Award, BookOpenCheck, CheckCircle2 } from 'lucide-react';
import { IQRO_JILID_OPTIONS } from '../data/quranSurah';
import type { Santri, SetoranHafalan } from '../types/rtaj';
import { inferProgramFromText } from '../utils/format';

interface HafalanProgressTrackerProps {
  santri: Santri | undefined;
  hafalanList: SetoranHafalan[];
  compact?: boolean;
}

const JUZ_DESCENDING = Array.from({ length: 30 }, (_, i) => 30 - i);

export function HafalanProgressTracker({
  santri,
  hafalanList,
  compact = false,
}: HafalanProgressTrackerProps) {
  if (!santri) return null;

  const childItems = hafalanList.filter((h) =>
    h.idSantri
      ? h.idSantri === santri.idSantri
      : h.namaSantri.trim().toLowerCase() === santri.namaSantri.trim().toLowerCase(),
  );

  const detectedProgram =
    santri.program || inferProgramFromText(santri.program, santri.kelas, santri.halaqoh);
  const hasIdadItems = childItems.some(
    (h) => h.jenisSetoran === "I'dad Tahfizh" || Boolean(h.jilid),
  );
  const hasQuranItems = childItems.some(
    (h) => h.jenisSetoran !== "I'dad Tahfizh" && h.juz >= 1 && h.juz <= 30,
  );
  const isIdadMode =
    (detectedProgram === "I'dad Tahfizh" && !hasQuranItems) ||
    (hasIdadItems && !hasQuranItems);

  if (isIdadMode) {
    const reachedStages = new Map<string, { maxHal: number; count: number; mumtaz: number }>();
    childItems.forEach((h) => {
      const stageKey = (h.jilid || h.namaSurat || '').trim().toUpperCase();
      const matched = IQRO_JILID_OPTIONS.find(
        (opt) => opt.toUpperCase() === stageKey || stageKey.includes(opt.toUpperCase()),
      );
      if (!matched) return;
      const prev = reachedStages.get(matched) ?? { maxHal: 0, count: 0, mumtaz: 0 };
      const halAkhir = Number(h.halamanAkhir ?? h.ayatSampai ?? 0);
      reachedStages.set(matched, {
        maxHal: Math.max(prev.maxHal, Number.isFinite(halAkhir) ? halAkhir : 0),
        count: prev.count + 1,
        mumtaz: prev.mumtaz + (h.predikat === 'Mumtaz' ? 1 : 0),
      });
    });

    let highestIdx = -1;
    IQRO_JILID_OPTIONS.forEach((opt, idx) => {
      if (reachedStages.has(opt)) highestIdx = idx;
    });
    const pct =
      highestIdx >= 0
        ? Math.round(((highestIdx + 1) / IQRO_JILID_OPTIONS.length) * 100)
        : 0;

    return (
      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-emerald-700">
              Pelacak Progres I&apos;dad Tahfizh · {santri.namaSantri}
            </p>
            <h3 className="font-display text-sm sm:text-base font-semibold text-slate-900 mt-0.5">
              Tahapan Bacaan Iqro&apos; 1 – 6 &amp; Tahsin Dasar
            </h3>
          </div>
          <div className="text-right">
            <p className="font-mono text-lg font-bold text-emerald-700 tabular-nums">{pct}%</p>
            <p className="text-[11px] text-slate-500">
              {highestIdx >= 0
                ? `Tahap aktif: ${IQRO_JILID_OPTIONS[highestIdx]}`
                : 'Belum ada setoran Iqro'}
            </p>
          </div>
        </div>

        <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full bg-emerald-600 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {IQRO_JILID_OPTIONS.map((stage, idx) => {
            const info = reachedStages.get(stage);
            const passed = highestIdx > idx;
            const current = highestIdx === idx;
            return (
              <div
                key={stage}
                className={`rounded-xl border p-3 text-center space-y-1 ${
                  current
                    ? 'border-emerald-600 bg-emerald-50/80'
                    : passed || info
                      ? 'border-emerald-200 bg-emerald-50/40'
                      : 'border-slate-200 bg-slate-50/50'
                }`}
              >
                <div className="flex items-center justify-center gap-1">
                  {(passed || info) && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  )}
                  <span className="text-xs font-semibold text-slate-900">{stage}</span>
                </div>
                <p className="text-[11px] font-mono tabular-nums text-slate-500">
                  {info
                    ? `Hal ${info.maxHal} (${info.count}x)`
                    : passed
                      ? 'Terlampaui'
                      : 'Belum'}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  // 30-Juz Tracker Mode
  const juzStats = new Map<
    number,
    { count: number; ujianCount: number; mumtazCount: number; latestSurat: string }
  >();

  childItems.forEach((h) => {
    if (h.juz < 1 || h.juz > 30) return;
    const prev = juzStats.get(h.juz) ?? {
      count: 0,
      ujianCount: 0,
      mumtazCount: 0,
      latestSurat: h.namaSurat,
    };
    juzStats.set(h.juz, {
      count: prev.count + 1,
      ujianCount: prev.ujianCount + (h.jenisSetoran === 'Ujian' ? 1 : 0),
      mumtazCount: prev.mumtazCount + (h.predikat === 'Mumtaz' ? 1 : 0),
      latestSurat: prev.latestSurat || h.namaSurat,
    });
  });

  const touchedJuzCount = juzStats.size;
  const testedJuzCount = Array.from(juzStats.values()).filter(
    (s) => s.ujianCount > 0 || s.mumtazCount > 0,
  ).length;
  const pct = Math.round((touchedJuzCount / 30) * 100);

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-emerald-700">
            Peta Capaian Al-Qur&apos;an 30 Juz · {santri.namaSantri}
          </p>
          <h3 className="font-display text-sm sm:text-base font-semibold text-slate-900 mt-0.5">
            Progres Hafalan per Juz ({detectedProgram})
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="inline-flex items-center gap-1.5 text-slate-600">
            <BookOpenCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
            <span>
              Aktif:{' '}
              <strong className="font-mono tabular-nums text-slate-900">
                {touchedJuzCount}/30 Juz
              </strong>
            </span>
          </div>
          <div className="inline-flex items-center gap-1.5 text-slate-600">
            <Award className="w-4 h-4 text-amber-600" aria-hidden="true" />
            <span>
              Diuji/Mumtaz:{' '}
              <strong className="font-mono tabular-nums text-emerald-700">
                {testedJuzCount} Juz
              </strong>
            </span>
          </div>
          <span className="font-mono font-bold text-emerald-700 tabular-nums text-sm">
            {pct}%
          </span>
        </div>
      </div>

      <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
        <div
          className="h-full bg-emerald-600 transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div
        className={`grid gap-1.5 ${
          compact
            ? 'grid-cols-6 sm:grid-cols-10 lg:grid-cols-15'
            : 'grid-cols-5 sm:grid-cols-10 lg:grid-cols-15'
        }`}
      >
        {JUZ_DESCENDING.map((juzNum) => {
          const info = juzStats.get(juzNum);
          const isTested = Boolean(info && (info.ujianCount > 0 || info.mumtazCount > 0));
          const isActive = Boolean(info && !isTested);

          return (
            <div
              key={juzNum}
              title={
                info
                  ? `Juz ${juzNum}: ${info.count} setoran (${info.latestSurat})`
                  : `Juz ${juzNum}: Belum ada setoran`
              }
              className={`rounded-lg border px-1.5 py-2 text-center transition-colors ${
                isTested
                  ? 'bg-emerald-700 border-emerald-800 text-white'
                  : isActive
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                    : 'bg-slate-50/70 border-slate-200 text-slate-400'
              }`}
            >
              <p className="font-mono text-xs font-semibold tabular-nums leading-none">
                {juzNum}
              </p>
              <p
                className={`text-[10px] font-mono tabular-nums mt-1 leading-none ${
                  isTested ? 'text-emerald-100' : isActive ? 'text-emerald-700' : 'text-slate-400'
                }`}
              >
                {info ? `${info.count}x` : '·'}
              </p>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-emerald-700 inline-block" />
          Diuji / Predikat Mumtaz
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-emerald-50 border border-emerald-400 inline-block" />
          Sedang Disetorkan (Ziyadah/Murajaah)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-slate-50 border border-slate-200 inline-block" />
          Belum Disetor (Urutan Juz 30 → 1)
        </span>
      </div>
    </section>
  );
}
