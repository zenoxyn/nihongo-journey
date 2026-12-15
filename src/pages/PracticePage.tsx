import { ArrowRight, Layers } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import {
  contentModules,
  loadAssessmentFile,
  loadModuleExams,
  moduleExams,
  practiceSets,
} from '@/src/content/contentRegistry';
import { useTheme } from '@/src/theme';
import { difficultyLabel } from '@/src/components/displayLabels';

export default function PracticePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const moduleFilter = searchParams.get('modul') ?? 'ALL';
  const diffFilter = searchParams.get('kesulitan') ?? 'ALL';
  const { labels } = useTheme();
  const [loadedTick, setLoadedTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      loadAssessmentFile('practiceSets'),
      ...contentModules.map((m) => loadModuleExams(m.contentKey)),
    ]).then(() => {
      if (!cancelled) setLoadedTick((t) => t + 1);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const updateFilter = (key: 'modul' | 'kesulitan', val: string) => {
    const next = new URLSearchParams(searchParams);
    if (val === 'ALL') next.delete(key);
    else next.set(key, val);
    setSearchParams(next, { replace: true });
  };

  const originHref = `${location.pathname}${location.search}`;

  const filteredSets = useMemo(() => {
    return practiceSets.filter((ps) => {
      if (moduleFilter === 'CROSS' && ps.moduleId !== null) return false;
      if (moduleFilter !== 'ALL' && moduleFilter !== 'CROSS' && ps.moduleId !== moduleFilter) {
        return false;
      }
      if (diffFilter !== 'ALL' && ps.difficulty !== diffFilter) return false;
      return true;
    });
  }, [moduleFilter, diffFilter, loadedTick]);

  return (
    <div className="space-y-5 sm:space-y-8">
      <header className="space-y-0.5 sm:space-y-1">
        <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-[var(--color-text)] theme-display">
          {labels.practiceTitle}
        </h1>
        <p className="text-xs sm:text-sm text-[var(--color-text-secondary)]">
          21 set latihan terarah &amp; 16 {labels.assessmentSingular.toLowerCase()}{' '}
          {labels.moduleSingular.toLowerCase()}.
        </p>
      </header>

      {/* Runtime-generated drills (not stored practice sets) */}
      <section className="space-y-3">
        <Link
          to="/placement"
          className="theme-card-interactive p-3 sm:p-4 flex items-center justify-between gap-3"
        >
          <div className="space-y-0.5 sm:space-y-1 min-w-0">
            <div className="text-[11px] sm:text-xs font-semibold text-[var(--color-primary)]">
              Tes Penempatan
            </div>
            <div className="font-medium text-xs sm:text-sm text-[var(--color-text)] leading-snug">
              40 soal untuk menemukan titik mulainya — modul yang sudah dikuasai bisa ditandai selesai
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-[var(--color-primary)] font-medium text-xs sm:text-sm shrink-0">
            Mulai <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </Link>

        <Link
          to="/weakness-drill"
          className="theme-card-interactive p-3 sm:p-4 flex items-center justify-between gap-3"
        >
          <div className="space-y-0.5 sm:space-y-1 min-w-0">
            <div className="text-[11px] sm:text-xs font-semibold text-[var(--color-primary)]">
              Fokus Kelemahan
            </div>
            <div className="font-medium text-xs sm:text-sm text-[var(--color-text)] leading-snug">
              Soal adaptif dari kategori dengan akurasi terendahmu — 10 soal per sesi
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-[var(--color-primary)] font-medium text-xs sm:text-sm shrink-0">
            Mulai <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </Link>

        <Link
          to="/conjugation"
          className="theme-card-interactive p-3 sm:p-4 flex items-center justify-between gap-3"
        >
          <div className="space-y-0.5 sm:space-y-1 min-w-0">
            <div className="text-[11px] sm:text-xs font-semibold text-[var(--color-primary)]">
              Latihan Konjugasi Kata Kerja
            </div>
            <div className="font-medium text-xs sm:text-sm text-[var(--color-text)] leading-snug">
              Bentuk て・ない・た・たい・よう・potential dari kata kerja N5 — 10 soal per sesi
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-[var(--color-primary)] font-medium text-xs sm:text-sm shrink-0">
            Mulai <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </Link>
      </section>

      {/* Practice Sets Filter */}
      <section className="space-y-3 sm:space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
          <h2 className="text-sm sm:text-base font-semibold text-[var(--color-text)] theme-display">
            Set Latihan (21)
          </h2>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 w-full sm:w-auto">
            <select
              aria-label="Filter modul latihan"
              value={moduleFilter}
              onChange={(e) => updateFilter('modul', e.target.value)}
              className="w-full sm:w-auto px-2.5 sm:px-3 py-2 text-xs theme-input"
            >
              <option value="ALL">Semua {labels.moduleSingular}</option>
              <option value="CROSS">Campuran Lintas {labels.moduleSingular}</option>
              {contentModules
                .filter((m) => practiceSets.some((ps) => ps.moduleId === m.contentKey))
                .map((m) => (
                  <option key={m.contentKey} value={m.contentKey}>
                    {m.title}
                  </option>
                ))}
            </select>
            <select
              aria-label="Filter tingkat kesulitan"
              value={diffFilter}
              onChange={(e) => updateFilter('kesulitan', e.target.value)}
              className="w-full sm:w-auto px-2.5 sm:px-3 py-2 text-xs theme-input"
            >
              <option value="ALL">Semua Kesulitan</option>
              <option value="easy">Mudah</option>
              <option value="medium">Sedang</option>
              <option value="hard">Sulit</option>
            </select>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
          {filteredSets.map((ps) => (
            <Link
              key={ps.contentKey}
              to={`/assessments/${ps.contentKey}/attempt`}
              state={{ from: originHref }}
              className="theme-card-interactive p-3 sm:p-4 flex flex-col justify-between gap-2 sm:gap-3"
            >
              <div className="space-y-0.5 sm:space-y-1">
                <div className="text-[11px] sm:text-xs font-semibold text-[var(--color-primary)]">
                  Tingkat {difficultyLabel(ps.difficulty ?? 'medium')}
                </div>
                <div className="font-medium text-xs sm:text-sm text-[var(--color-text)] leading-snug">
                  {ps.title}
                </div>
              </div>
              <div className="flex items-center justify-between text-[11px] sm:text-xs text-[var(--color-muted)] tabular-nums">
                <span>{ps.questionIds.length} soal</span>
                <span className="inline-flex items-center gap-1 text-[var(--color-primary)] font-medium">
                  Mulai <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Module Exams */}
      <section className="space-y-3 sm:space-y-4">
        <h2 className="text-sm sm:text-base font-semibold text-[var(--color-text)] theme-display flex items-center gap-2">
          <Layers className="w-4 h-4 text-[var(--color-primary)]" />
          {labels.assessmentSingular} {labels.moduleSingular} (16)
        </h2>
        <div className="grid sm:grid-cols-2 gap-2.5 sm:gap-3">
          {moduleExams.map((ex) => (
            <Link
              key={ex.contentKey}
              to={`/assessments/${ex.contentKey}/attempt`}
              state={{ from: originHref }}
              className="theme-card-interactive p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-3"
            >
              <div className="space-y-0.5 min-w-0">
                <div className="text-[11px] sm:text-xs text-[var(--color-muted)]">
                  ±{ex.suggestedMinutes ?? 15} menit
                </div>
                <div className="font-medium text-xs sm:text-sm text-[var(--color-text)] leading-snug">
                  {ex.title}
                </div>
              </div>
              <span className="text-[11px] sm:text-xs font-medium text-[var(--color-primary)] shrink-0 tabular-nums">
                {ex.questionIds.length} soal →
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
