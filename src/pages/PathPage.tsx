import { AlertCircle, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { levelLabel } from '@/src/components/displayLabels';
import { LessonStatusText } from '@/src/components/StatusText';
import { ThemeCurriculumMap } from '@/src/components/ThemeVisuals';
import {
  contentModules,
  getModuleForLesson,
  lessons,
} from '@/src/content/contentRegistry';
import { useApp } from '@/src/context/AppContext';
import { checkPrerequisites, getLessonDisplayState } from '@/src/services';
import { useTheme } from '@/src/theme';

export default function PathPage() {
  const { settings, services, revision } = useApp();
  void revision;
  const { labels } = useTheme();

  const [selectedModule, setSelectedModule] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');

  const progressList = services.progress.getAllProgress();
  const progressMap = useMemo(
    () => new Map(progressList.map((p) => [p.lessonId, p])),
    [progressList]
  );

  const moduleSummaries = services.progress.getModuleSummaries(settings.masteryThresholdPercent);

  const filteredLessons = useMemo(() => {
    const q = search.trim().toLowerCase();
    return lessons.filter((les) => {
      const mod = getModuleForLesson(les);
      if (selectedModule !== 'ALL' && mod?.contentKey !== selectedModule) return false;
      const st = getLessonDisplayState(
        progressMap.get(les.contentKey),
        settings.masteryThresholdPercent
      );
      if (statusFilter !== 'ALL' && st !== statusFilter) return false;
      if (q) {
        return (
          les.title.toLowerCase().includes(q) ||
          les.contentKey.toLowerCase().includes(q) ||
          les.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [selectedModule, statusFilter, search, progressMap, settings.masteryThresholdPercent]);

  return (
    <div className="space-y-4 sm:space-y-6">
      <header className="space-y-1">
        <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-[var(--color-text)] theme-display">
          {labels.curriculumTitle}
        </h1>
        <p className="text-xs sm:text-sm text-[var(--color-text-secondary)]">
          Rekomendasi urutan dari Nol hingga JLPT N5 — semua {lessons.length}{' '}
          {labels.lessonSingular.toLowerCase()} bebas dibuka kapan saja.
        </p>
      </header>

      {/* Theme-aware Curriculum / World Map / Railway Route */}
      <ThemeCurriculumMap moduleSummaries={moduleSummaries} />

      {/* Filters */}
      <div className="theme-card p-2.5 sm:p-4 grid grid-cols-2 sm:flex sm:flex-row gap-2 sm:gap-3">
        <div className="relative col-span-2 sm:flex-1">
          <Search className="w-4 h-4 text-[var(--color-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Cari judul atau kode ${labels.lessonSingular.toLowerCase()}...`}
            className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm theme-input"
          />
        </div>
        <select
          aria-label={`Filter ${labels.moduleSingular}`}
          value={selectedModule}
          onChange={(e) => setSelectedModule(e.target.value)}
          className="w-full sm:w-auto px-2.5 sm:px-3 py-2 text-xs sm:text-sm theme-input"
        >
          <option value="ALL">Semua {labels.moduleSingular} (6)</option>
          {contentModules.map((m) => (
            <option key={m.contentKey} value={m.contentKey}>
              {m.position}. {m.title}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-full sm:w-auto px-2.5 sm:px-3 py-2 text-xs sm:text-sm theme-input"
        >
          <option value="ALL">Semua Status</option>
          <option value="not_started">Belum dimulai</option>
          <option value="in_progress">Sedang dipelajari</option>
          <option value="completed">Selesai</option>
          <option value="mastered">Dikuasai</option>
        </select>
      </div>

      {/* Linear Curriculum List */}
      <div className="theme-card theme-divide overflow-hidden">
        {filteredLessons.length === 0 ? (
          <div className="p-6 sm:p-8 text-center text-sm text-[var(--color-muted)]">
            Tidak ada {labels.lessonSingular.toLowerCase()} yang sesuai filter.
          </div>
        ) : (
          filteredLessons.map((les) => {
            const prog = progressMap.get(les.contentKey);
            const st = getLessonDisplayState(prog, settings.masteryThresholdPercent);
            const prereq = checkPrerequisites(les, progressMap);
            const mod = getModuleForLesson(les);

            return (
              <Link
                key={les.contentKey}
                to={`/lessons/${les.contentKey}`}
                className="px-3.5 py-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-3 hover:bg-[var(--color-surface-subtle)] transition-colors"
              >
                <div className="min-w-0 space-y-0.5 sm:space-y-1">
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] sm:text-xs text-[var(--color-muted)]">
                    <span className="font-semibold text-[var(--color-primary)] tabular-nums">
                      #{les.pathPosition}
                    </span>
                    {mod && (
                      <>
                        <span className="hidden sm:inline">·</span>
                        <span className="hidden sm:inline">{mod.title}</span>
                      </>
                    )}
                    <span className="hidden sm:inline">·</span>
                    <span className="hidden sm:inline">{levelLabel(les.levelCode)}</span>
                  </div>
                  <div className="text-sm font-medium text-[var(--color-text)] leading-snug">
                    {les.title}
                  </div>
                  {!prereq.met && st === 'not_started' && (
                    <div className="inline-flex items-center gap-1 text-[11px] text-[var(--color-warning)]">
                      <AlertCircle className="w-3 h-3 shrink-0" />
                      <span>
                        Prasyarat:{' '}
                        {prereq.missingIds
                          .map((id) => lessons.find((l) => l.contentKey === id)?.title ?? id)
                          .join(', ')}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {prog?.bestEvaluationPercent !== null &&
                    prog?.bestEvaluationPercent !== undefined && (
                      <span className="text-[11px] sm:text-xs font-medium text-[var(--color-text-secondary)] tabular-nums">
                        Skor: {Math.round(prog.bestEvaluationPercent)}%
                      </span>
                    )}
                  <LessonStatusText state={st} />
                </div>
              </Link>
            );
          })
        )}
      </div>
    </div>
  );
}
