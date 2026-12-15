import { Compass, MapPin, Shield, TrainFront } from 'lucide-react';
import { Link } from 'react-router';
import { useTheme } from '@/src/theme';
import type { ModuleProgressSummary } from '@/src/services';

interface ThemeCurriculumMapProps {
  moduleSummaries: ModuleProgressSummary[];
}

export function ThemeCurriculumMap({ moduleSummaries }: ThemeCurriculumMapProps) {
  const { themeId, labels } = useTheme();

  if (themeId === 'rpg') {
    return (
      <section className="theme-card rpg-ornate-panel p-3.5 sm:p-5 space-y-3 sm:space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-[var(--color-primary)]" aria-hidden="true" />
            <h2 className="text-xs sm:text-sm font-bold tracking-wide text-[var(--color-text)] theme-display">
              Peta Wilayah N5 (6 {labels.moduleSingular})
            </h2>
          </div>
          <span className="hidden sm:inline text-xs text-[var(--color-muted)]">
            Pilih {labels.moduleSingular} untuk menjelajah quest &amp; area
          </span>
        </div>

        <div className="flex gap-2.5 overflow-x-auto pb-1 sm:overflow-visible sm:pb-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-3">
          {moduleSummaries.map((ms, idx) => {
            const conquered = ms.totalLessons > 0 && ms.completedLessons === ms.totalLessons;
            return (
              <Link
                key={ms.module.contentKey}
                to={`/modules/${ms.module.contentKey}`}
                className="theme-card-interactive min-w-[180px] sm:min-w-0 p-3 sm:p-4 flex flex-col justify-between gap-2 sm:gap-3 relative shrink-0 sm:shrink"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-[var(--color-primary)]">
                      {labels.moduleSingular} 0{idx + 1}
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-[var(--color-text)] theme-display truncate">
                      {ms.module.title}
                    </div>
                  </div>
                  <Shield
                    className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
                      conquered ? 'text-[var(--color-success)]' : 'text-[var(--color-primary)] opacity-75'
                    }`}
                    aria-hidden="true"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] sm:text-xs text-[var(--color-text-secondary)] tabular-nums">
                    <span>
                      {ms.completedLessons}/{ms.totalLessons} {labels.lessonSingular}
                    </span>
                    <span className="font-semibold text-[var(--color-primary)]">
                      {ms.percentCompleted}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full theme-progress-track overflow-hidden">
                    <div
                      className="h-full theme-progress-fill transition-all"
                      style={{ width: `${ms.percentCompleted}%` }}
                    />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    );
  }

  if (themeId === 'travel') {
    return (
      <section className="theme-card p-3.5 sm:p-5 space-y-3 sm:space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrainFront className="w-4 h-4 text-[var(--color-accent)]" aria-hidden="true" />
            <h2 className="text-xs sm:text-base font-bold text-[var(--color-text)] theme-display">
              Rute Jalur Kereta N5 (6 {labels.moduleSingular})
            </h2>
          </div>
          <span className="hidden sm:inline text-xs text-[var(--color-muted)]">
            Klik stasiun untuk melihat pemberhentian &amp; destinasi
          </span>
        </div>

        <div className="flex gap-2.5 overflow-x-auto pb-1 sm:overflow-visible sm:pb-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-3">
          {moduleSummaries.map((ms, idx) => {
            const done = ms.totalLessons > 0 && ms.completedLessons === ms.totalLessons;
            return (
              <Link
                key={ms.module.contentKey}
                to={`/modules/${ms.module.contentKey}`}
                className="theme-card-interactive min-w-[185px] sm:min-w-0 p-3 sm:p-4 space-y-2 sm:space-y-3 flex flex-col justify-between shrink-0 sm:shrink"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full border-2 flex items-center justify-center text-[10px] sm:text-[11px] font-bold tabular-nums shrink-0 ${
                        done
                          ? 'bg-[var(--color-primary)] border-[var(--color-primary)] text-[var(--color-primary-contrast)]'
                          : ms.completedLessons > 0
                            ? 'border-[var(--color-accent)] text-[var(--color-accent)] bg-[var(--color-surface)]'
                            : 'border-[var(--color-border-strong)] text-[var(--color-muted)] bg-[var(--color-surface)]'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[10px] sm:text-[11px] font-medium text-[var(--color-muted)]">
                        {labels.moduleSingular} {ms.module.position}
                      </div>
                      <div className="text-xs sm:text-sm font-bold text-[var(--color-text)] theme-display truncate">
                        {ms.module.title}
                      </div>
                    </div>
                  </div>
                  <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[var(--color-accent)] shrink-0 opacity-80" aria-hidden="true" />
                </div>

                <div className="pt-1.5 sm:pt-2 travel-ticket-divider border-t border-[var(--color-border)] flex items-center justify-between text-[11px] sm:text-xs text-[var(--color-text-secondary)] tabular-nums">
                  <span>
                    {ms.completedLessons}/{ms.totalLessons} {labels.lessonSingular}
                  </span>
                  <span className="font-semibold text-[var(--color-primary)]">
                    {ms.percentCompleted}%
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    );
  }

  // Default Theme: horizontal compact strip on mobile, crisp 6-card grid on tablet/desktop
  return (
    <div className="flex gap-2 overflow-x-auto pb-1 sm:overflow-visible sm:pb-0 sm:grid sm:grid-cols-3 lg:grid-cols-6 sm:gap-3">
      {moduleSummaries.map((ms) => (
        <Link
          key={ms.module.contentKey}
          to={`/modules/${ms.module.contentKey}`}
          className="theme-card-interactive min-w-[148px] sm:min-w-0 p-2.5 sm:p-3.5 space-y-0.5 sm:space-y-1 shrink-0 sm:shrink"
        >
          <div className="text-[10px] sm:text-[11px] font-semibold text-[var(--color-primary)]">
            {labels.moduleSingular} {ms.module.position}
          </div>
          <div className="text-xs font-medium text-[var(--color-text)] truncate sm:whitespace-normal sm:line-clamp-2">
            {ms.module.title}
          </div>
          <div className="text-[11px] text-[var(--color-muted)] tabular-nums">
            {ms.completedLessons}/{ms.totalLessons} selesai
          </div>
        </Link>
      ))}
    </div>
  );
}

export function ThemeDashboardAccent() {
  const { themeId } = useTheme();

  if (themeId === 'travel') {
    return (
      <span
        aria-hidden="true"
        className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-[var(--color-accent)]/50 text-[var(--color-accent)] text-[11px] font-semibold tracking-wide shrink-0"
      >
        <span lang="ja">旅の記録</span>
        <span>·</span>
        <span>JLPT N5</span>
      </span>
    );
  }

  if (themeId === 'rpg') {
    return (
      <span
        aria-hidden="true"
        className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-[var(--color-primary)]/40 bg-[var(--color-surface-subtle)] text-[var(--color-primary)] text-[11px] font-semibold tracking-wider shrink-0"
      >
        <span lang="ja">冒険の書</span>
        <span>·</span>
        <span>N5</span>
      </span>
    );
  }

  return null;
}
