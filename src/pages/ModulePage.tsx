import { ArrowLeft, FileCheck2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { LessonStatusText } from '@/src/components/StatusText';
import {
  getExamsByModule,
  getLessonsByUnit,
  getModuleById,
  getUnitsByModule,
  loadModuleExams,
} from '@/src/content/contentRegistry';
import { useApp } from '@/src/context/AppContext';
import { getLessonDisplayState } from '@/src/services';
import { useTheme } from '@/src/theme';

export default function ModulePage() {
  const { moduleId = '' } = useParams();
  const { settings, services, revision } = useApp();
  void revision;
  const { labels } = useTheme();

  const [, setExamsTick] = useState(0);
  useEffect(() => {
    let cancelled = false;
    void loadModuleExams(moduleId).then(() => {
      if (!cancelled) setExamsTick((t) => t + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [moduleId]);

  const module = getModuleById(moduleId);
  if (!module) {
    return (
      <div className="theme-card p-6 space-y-3">
        <h1 className="text-xl font-semibold theme-display">
          {labels.moduleSingular} tidak ditemukan
        </h1>
        <Link to="/path" className="text-sm text-[var(--color-primary)] hover:underline">
          ← Kembali ke {labels.curriculumSingular}
        </Link>
      </div>
    );
  }

  const units = getUnitsByModule(module.contentKey);
  const exams = getExamsByModule(module.contentKey);
  const progressMap = new Map(services.progress.getAllProgress().map((p) => [p.lessonId, p]));

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <Link
          to="/path"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Kembali ke {labels.curriculumSingular}
        </Link>
      </div>

      <header className="theme-card p-3.5 sm:p-6 space-y-1.5 sm:space-y-2">
        <div className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-[var(--color-primary)]">
          <span>{labels.moduleSingular}</span>
          <span className="hidden sm:inline"> · {module.contentKey}</span>
        </div>
        <h1 className="text-lg sm:text-2xl font-bold text-[var(--color-text)] theme-display leading-snug">
          {module.title}
        </h1>
        {module.description && (
          <p className="text-xs sm:text-sm text-[var(--color-text-secondary)]">{module.description}</p>
        )}
      </header>

      {/* Module Exams */}
      {exams.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-[var(--color-text)] theme-display">
            {labels.assessmentSingular} {labels.moduleSingular}
          </h2>
          <div className="grid sm:grid-cols-2 gap-3">
            {exams.map((ex) => (
              <Link
                key={ex.contentKey}
                to={`/assessments/${ex.contentKey}/attempt`}
                state={{ from: `/modules/${module.contentKey}` }}
                className="theme-card-interactive p-4 flex items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-[var(--color-primary)]">
                    {ex.contentKey}
                  </div>
                  <div className="font-medium text-sm text-[var(--color-text)]">{ex.title}</div>
                  <div className="text-xs text-[var(--color-muted)] tabular-nums">
                    {ex.questionIds.length} soal · ±{ex.suggestedMinutes ?? 15} menit
                  </div>
                </div>
                <FileCheck2 className="w-5 h-5 text-[var(--color-primary)] shrink-0" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Units & Lessons */}
      <section className="space-y-4">
        <h2 className="text-base font-semibold text-[var(--color-text)] theme-display">
          Daftar {labels.unitSingular} &amp; {labels.lessonSingular}
        </h2>
        {units.map((u) => {
          const unitLessons = getLessonsByUnit(u.contentKey);
          return (
            <div key={u.contentKey} className="theme-card overflow-hidden">
              <div className="px-4 sm:px-5 py-3.5 bg-[var(--color-surface-subtle)] border-b theme-divider flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="hidden sm:inline text-xs font-semibold text-[var(--color-primary)] mr-2">
                    {u.contentKey}
                  </span>
                  <span className="font-semibold text-sm text-[var(--color-text)]">{u.title}</span>
                </div>
                <span className="text-xs text-[var(--color-muted)] tabular-nums shrink-0">
                  {unitLessons.length} {labels.lessonSingular.toLowerCase()}
                </span>
              </div>
              <div className="theme-divide">
                {unitLessons.map((les) => {
                  const p = progressMap.get(les.contentKey);
                  const st = getLessonDisplayState(p, settings.masteryThresholdPercent);
                  return (
                    <Link
                      key={les.contentKey}
                      to={`/lessons/${les.contentKey}`}
                      className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-4 hover:bg-[var(--color-surface-subtle)] transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-xs text-[var(--color-muted)] tabular-nums">
                          <span>#{les.pathPosition}</span>
                          <span className="hidden sm:inline">
                            {' '}
                            · {les.contentKey} · Level {les.levelCode}
                          </span>
                        </div>
                        <div className="text-sm font-medium text-[var(--color-text)]">
                          {les.title}
                        </div>
                      </div>
                      <LessonStatusText state={st} />
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
