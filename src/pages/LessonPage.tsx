import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookMarked,
  CheckCircle2,
  ClipboardCheck,
  Layers,
  PlusCircle,
  Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { levelLabel } from '@/src/components/displayLabels';
import { LessonBlocksRenderer } from '@/src/components/LessonBlocksRenderer';
import { storageErrorMessage } from '@/src/services/storageErrorToast';
import { LessonStatusText } from '@/src/components/StatusText';
import {
  getFlashcardQuestionsForLesson,
  getGrammarById,
  getKanaById,
  getKanjiById,
  getLessonAssessments,
  getLessonById,
  getModuleForLesson,
  getNextLessonById,
  getSourceById,
  loadAssessmentsForLesson,
  loadKana,
  loadLessonById,
  loadKanji,
  loadQuestionsForLesson,
  loadVocabulary,
  getUnitById,
  getVocabularyById,
} from '@/src/content/contentRegistry';
import { useApp } from '@/src/context/AppContext';
import { checkPrerequisites, getLessonDisplayState } from '@/src/services';
import { useTheme } from '@/src/theme';

export default function LessonPage() {
  const { lessonId = '' } = useParams();
  const location = useLocation();
  const encodedFrom = encodeURIComponent(location.pathname);
  const { settings, services, bumpRevision, revision, showToast } = useApp();
  void revision;
  const { labels } = useTheme();
  const [relatedMaterialOpen, setRelatedMaterialOpen] = useState(false);
  const [sourcesOpen, setSourcesOpen] = useState(false);

  const lesson = getLessonById(lessonId);

  useEffect(() => {
    if (!lesson) return;
    try {
      services.progress.openLesson(lesson.contentKey, new Date().toISOString());
    } catch (err) {
      showToast(storageErrorMessage(err), 'error');
      return;
    }
    bumpRevision();
  }, [lesson, services, showToast, bumpRevision]);

  // Questions are lazy-loaded per module now; preload this lesson's module
  // so the flashcard count below is correct on a cold load. Assessments
  // (practice/evaluation buttons) are lazy too — load them alongside.
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      loadQuestionsForLesson(lessonId),
      loadAssessmentsForLesson(lessonId),
      loadVocabulary(),
      loadKanji(),
      loadKana(),
      loadLessonById(lessonId),
    ])
      .then(() => {
        if (!cancelled) bumpRevision();
      })
      .catch(() => {
        // Count simply stays hidden if the chunk fails to load.
      });
    return () => {
      cancelled = true;
    };
  }, [lessonId, bumpRevision]);

  if (!lesson) {
    return (
      <div className="theme-card p-6 space-y-3">
        <h1 className="text-xl font-semibold theme-display">
          {labels.lessonSingular} tidak ditemukan
        </h1>
        <Link to="/path" className="text-sm text-[var(--color-primary)] hover:underline">
          ← Kembali ke {labels.curriculumSingular}
        </Link>
      </div>
    );
  }

  if (!lesson.blocks) {
    return (
      <div className="theme-card p-8 text-center text-sm text-[var(--color-muted)]">
        Memuat pelajaran...
      </div>
    );
  }

  const unit = getUnitById(lesson.unitId);
  const mod = getModuleForLesson(lesson);
  const progressList = services.progress.getAllProgress();
  const progressMap = new Map(progressList.map((p) => [p.lessonId, p]));
  const progress = progressMap.get(lesson.contentKey);
  const state = getLessonDisplayState(progress, settings.masteryThresholdPercent);
  const prereq = checkPrerequisites(lesson, progressMap);
  const { practice, evaluation } = getLessonAssessments(lesson.contentKey);
  const flashcards = getFlashcardQuestionsForLesson(lesson.contentKey);
  const nextLesson = getNextLessonById(lesson.contentKey);
  const isCompleted = Boolean(progress?.completedAt);

  // Sticky primary CTA state (locked status table, plan §4.4.2).
  let ctaKind: 'complete' | 'primary' | 'next' | 'status' | null = null;
  let ctaLabel = '';
  let ctaSublabel = '';
  let ctaHref = '';
  const bestEvaluationPercent = progress?.bestEvaluationPercent;
  if (!progress?.contentCompletedAt) {
    ctaKind = 'complete';
    ctaLabel = 'Selesai dibaca';
    ctaSublabel = 'Tandai materi selesai';
  } else if (isCompleted && nextLesson) {
    ctaKind = 'next';
    ctaLabel = `Lanjut: ${nextLesson.title}`;
    ctaHref = `/lessons/${nextLesson.contentKey}`;
  } else if (isCompleted && !nextLesson) {
    ctaKind = 'next';
    ctaLabel = 'Buka Simulasi N5';
    ctaHref = '/simulator';
  } else if (
    progress?.contentCompletedAt &&
    lesson.hasEvaluation &&
    evaluation &&
    !progress?.evaluationSubmittedAt &&
    !isCompleted
  ) {
    ctaKind = 'primary';
    ctaLabel = 'Kerjakan evaluasi';
    ctaSublabel = `${evaluation.questionIds.length} soal · lulus ≥ ${settings.masteryThresholdPercent}%`;
    ctaHref = `/lessons/${lesson.contentKey}/evaluation`;
  } else if (
    progress?.contentCompletedAt &&
    lesson.hasEvaluation &&
    evaluation &&
    progress?.evaluationSubmittedAt &&
    !isCompleted
  ) {
    ctaKind = 'primary';
    ctaLabel = 'Coba lagi evaluasi';
    ctaSublabel =
      bestEvaluationPercent !== null && bestEvaluationPercent !== undefined
        ? `Skor terbaik ${Math.round(bestEvaluationPercent)}%`
        : '';
    ctaHref = `/lessons/${lesson.contentKey}/evaluation`;
  } else if (progress?.contentCompletedAt && !lesson.hasEvaluation && !isCompleted) {
    if (nextLesson) {
      ctaKind = 'next';
      ctaLabel = `Lanjut: ${nextLesson.title}`;
      ctaHref = `/lessons/${nextLesson.contentKey}`;
    } else {
      ctaKind = 'status';
      ctaLabel = 'Pelajaran selesai';
    }
  }

  // Grammar links are reviewable too (WS2): they enroll as 'grammar' cards.
  const reviewableLinks = lesson.contentLinks;

  const handleCompleteContent = () => {
    const now = new Date().toISOString();
    let res: ReturnType<typeof services.progress.markContentCompleted>;
    try {
      res = services.progress.markContentCompleted(lesson.contentKey, now);
      if (reviewableLinks.length > 0) {
        services.review.enrollFromLesson(lesson.contentKey, now);
      }
    } catch (err) {
      showToast(storageErrorMessage(err), 'error');
      return;
    }
    bumpRevision();
    if (res.newlyCompleted) {
      showToast(`Pelajaran selesai! +${res.xpAwarded} poin`, 'success');
    } else if (lesson.hasEvaluation && !progress?.evaluationSubmittedAt) {
      showToast('Materi ditandai selesai. Kirim evaluasi untuk menyelesaikan pelajaran ini.', 'info');
    } else {
      showToast('Status materi diperbarui.', 'success');
    }
  };

  const handleEnrollAllReview = () => {
    const now = new Date().toISOString();
    let added: number;
    try {
      added = services.review.enrollFromLesson(lesson.contentKey, now);
    } catch (err) {
      showToast(storageErrorMessage(err), 'error');
      return;
    }
    bumpRevision();
    if (added > 0) {
      showToast(`${added} item baru ditambahkan ke antrean pengulangan.`, 'success');
    } else {
      showToast('Semua item pada pelajaran ini sudah terdaftar di pengulangan.', 'info');
    }
  };

  return (
    <div className={`space-y-4 sm:space-y-6${ctaKind ? ' pb-36 lg:pb-24' : ''}`}>
      {/* Breadcrumb */}
      <nav
        className="flex items-center gap-1.5 text-xs text-[var(--color-muted)] min-w-0 overflow-hidden"
        aria-label="Breadcrumb"
      >
        <Link
          to="/path"
          className="inline-flex items-center gap-1 hover:text-[var(--color-primary)] whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {labels.curriculumSingular}
        </Link>
        {mod && (
          <>
            <span className="hidden sm:inline shrink-0">/</span>
            <Link
              to={`/modules/${mod.contentKey}`}
              className="hidden sm:inline hover:text-[var(--color-primary)] truncate"
            >
              {mod.title}
            </Link>
          </>
        )}
        {unit && (
          <>
            <span className="hidden sm:inline shrink-0">/</span>
            <span className="hidden sm:inline truncate">{unit.title}</span>
          </>
        )}
      </nav>

      {/* Header */}
      <header className="theme-card p-3.5 sm:p-6 space-y-2.5 sm:space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2 sm:gap-3">
          <div className="space-y-1 min-w-0">
            <div className="hidden sm:block text-[11px] sm:text-xs font-medium text-[var(--color-muted)] tabular-nums">
              {labels.lessonSingular} #{lesson.pathPosition} · Level {levelLabel(lesson.levelCode)}
            </div>
            <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-[var(--color-text)] theme-display leading-snug">
              {lesson.title}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] leading-relaxed line-clamp-2 sm:line-clamp-none">
              {lesson.description}
            </p>
          </div>
          <LessonStatusText state={state} />
        </div>

        {/* Advisory prerequisite banner */}
        {!prereq.met && (
          <div className="p-2.5 sm:p-3.5 theme-banner-warning text-[11px] sm:text-xs flex flex-wrap items-center gap-1.5 sm:gap-2">
            <AlertCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span>
              Sebaiknya selesaikan dulu:{' '}
              {prereq.missingIds.map((id, i) => (
                <span key={id}>
                  {i > 0 && ', '}
                  <Link to={`/lessons/${id}`} className="font-semibold underline">
                    {getLessonById(id)?.title ?? id}
                  </Link>
                </span>
              ))}
            </span>
          </div>
        )}

        {/* Completion Progress Checklist */}
        <div className="pt-2.5 sm:pt-3 border-t theme-divider flex flex-wrap items-center justify-between gap-2.5 sm:gap-4 text-[11px] sm:text-xs text-[var(--color-text-secondary)]">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2
                className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
                  progress?.contentCompletedAt
                    ? 'text-[var(--color-success)]'
                    : 'text-[var(--color-muted)] opacity-50'
                }`}
              />
              Materi dibaca
            </span>
            {lesson.hasEvaluation ? (
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2
                  className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
                    progress?.evaluationSubmittedAt
                      ? 'text-[var(--color-success)]'
                      : 'text-[var(--color-muted)] opacity-50'
                  }`}
                />
                Evaluasi dikirim
                {progress?.bestEvaluationPercent !== null &&
                  progress?.bestEvaluationPercent !== undefined && (
                    <span className="font-semibold text-[var(--color-text)] tabular-nums">
                      ({Math.round(progress.bestEvaluationPercent)}%)
                    </span>
                  )}
              </span>
            ) : (
              <span className="text-[var(--color-muted)]">
                Materi panduan
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Sticky Primary CTA */}
      {ctaKind && (
        <div className="theme-card p-3 sm:p-4 flex items-center justify-between gap-3 sticky bottom-16 lg:bottom-4 z-30 shadow-sm">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[var(--color-text)] truncate">
              {ctaLabel}
            </div>
            {ctaSublabel && (
              <div className="text-xs text-[var(--color-muted)] truncate">{ctaSublabel}</div>
            )}
          </div>
          {ctaKind === 'complete' && (
            <button
              type="button"
              onClick={handleCompleteContent}
              data-testid="complete-content-btn"
              className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2 theme-btn-primary text-xs sm:text-sm font-medium whitespace-nowrap shrink-0"
            >
              <span className="block truncate max-w-[42vw] sm:max-w-[20rem]">{ctaLabel}</span>
            </button>
          )}
          {ctaKind === 'primary' && (
            <Link
              to={ctaHref}
              data-testid="lesson-primary-cta"
              className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2 theme-btn-primary text-xs sm:text-sm font-medium whitespace-nowrap shrink-0"
            >
              <span className="block truncate max-w-[42vw] sm:max-w-[20rem]">{ctaLabel}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </Link>
          )}
          {ctaKind === 'next' && (
            <Link
              to={ctaHref}
              data-testid="lesson-next-btn"
              className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2 theme-btn-primary text-xs sm:text-sm font-medium whitespace-nowrap shrink-0"
            >
              <span className="block truncate max-w-[42vw] sm:max-w-[20rem]">{ctaLabel}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </Link>
          )}
          {ctaKind === 'status' && (
            <div className="text-xs sm:text-sm font-medium text-[var(--color-success)] whitespace-nowrap shrink-0">
              Pelajaran selesai
            </div>
          )}
        </div>
      )}

      {/* Main Content Blocks */}
      <LessonBlocksRenderer blocks={lesson.blocks} />

      {/* Linked Content & SRS Enrollment */}
      {lesson.contentLinks.length > 0 && (
        <section className="theme-card p-3.5 sm:p-6 space-y-3 sm:space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
            <h2 className="text-sm sm:text-base font-semibold text-[var(--color-text)] theme-display flex items-center gap-2">
              <BookMarked className="w-4 h-4 text-[var(--color-primary)]" />
              Materi Terkait &amp; Kartu {labels.navReview}
            </h2>
            <button
              type="button"
              onClick={() => setRelatedMaterialOpen((open) => !open)}
              aria-expanded={relatedMaterialOpen}
              aria-controls="lesson-related-content"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 theme-btn-secondary text-xs font-medium text-[var(--color-primary)] whitespace-nowrap"
            >
              {relatedMaterialOpen
                ? 'Sembunyikan'
                : `Lihat materi terkait (${lesson.contentLinks.length} item)`}
            </button>
          </div>

          {relatedMaterialOpen && (
            <div id="lesson-related-content" className="space-y-3 sm:space-y-4">
              {reviewableLinks.length > 0 && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleEnrollAllReview}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 theme-btn-secondary text-xs font-medium text-[var(--color-primary)]"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    Tambahkan semua ke Pengulangan
                  </button>
                </div>
              )}

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {lesson.contentLinks.map((lnk) => {
                  let label = lnk.targetId;
                  let sub = '';
                  let href = '/dictionary';
                  let traceHref: string | null = null;
                  if (lnk.targetType === 'kana') {
                    const k = getKanaById(lnk.targetId);
                    if (k) {
                      label = k.kanaChar;
                      sub = `${k.script} · ${k.romaji}`;
                    }
                    href = `/kana?script=${k?.script ?? 'hiragana'}&char=${encodeURIComponent(lnk.targetId)}&from=${encodedFrom}`;
                    traceHref = `${href}&trace=1`;
                  } else if (lnk.targetType === 'vocabulary') {
                    const v = getVocabularyById(lnk.targetId);
                    if (v) {
                      label = v.word;
                      sub = v.meaningId;
                    }
                    href = `/vocabulary/${lnk.targetId}`;
                  } else if (lnk.targetType === 'kanji') {
                    const kj = getKanjiById(lnk.targetId);
                    if (kj) {
                      label = kj.kanjiChar;
                      sub = kj.meaningId;
                    }
                    href = `/kanji/${lnk.targetId}?from=${encodedFrom}`;
                    traceHref = `/kanji/${lnk.targetId}?trace=1&from=${encodedFrom}`;
                  } else if (lnk.targetType === 'grammar') {
                    const g = getGrammarById(lnk.targetId);
                    if (g) {
                      label = g.name;
                      sub = g.structure;
                    }
                    href = `/grammar/${lnk.targetId}`;
                  }

                  return (
                    <div
                      key={`${lnk.targetType}:${lnk.targetId}`}
                      className="p-3 theme-card-interactive flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div lang="ja" className="text-base font-medium text-[var(--color-text)] truncate">
                          {label}
                        </div>
                        <div className="text-xs text-[var(--color-muted)] truncate">{sub}</div>
                      </div>
                      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                        {traceHref && (
                          <Link
                            to={traceHref}
                            className="text-xs font-medium text-[var(--color-primary)] hover:underline whitespace-nowrap"
                          >
                            Latihan menulis
                          </Link>
                        )}
                        <Link
                          to={href}
                          className="text-xs text-[var(--color-primary)] shrink-0 whitespace-nowrap"
                        >
                          Detail →
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Action Bar: Flashcards, Practice, Evaluation */}
      <section className="theme-card p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-semibold text-[var(--color-text)] theme-display">
          Aktivitas Latihan &amp; {labels.assessmentSingular}
        </h2>
        <div className="grid sm:grid-cols-3 gap-3">
          {flashcards.length > 0 && (
            <Link
              to={`/lessons/${lesson.contentKey}/flashcards`}
              className="p-4 theme-card-interactive space-y-1"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-primary)]">
                <Layers className="w-4 h-4" />
                Kartu Belajar
              </div>
              <p className="text-xs text-[var(--color-text-secondary)] tabular-nums">
                {flashcards.length} kartu belajar cepat
              </p>
            </Link>
          )}

          {practice && (
            <Link
              to={`/lessons/${lesson.contentKey}/practice`}
              className="p-4 theme-card-interactive space-y-1"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-primary)]">
                <Sparkles className="w-4 h-4" />
                Latihan Interaktif
              </div>
              <p className="text-xs text-[var(--color-text-secondary)]">
                Umpan balik instan tiap soal ({practice.questionIds.length} item)
              </p>
            </Link>
          )}

          {evaluation && (
            <Link
              to={`/lessons/${lesson.contentKey}/evaluation`}
              className="p-4 theme-btn-primary rounded-xl space-y-1 block"
            >
              <div className="flex items-center gap-2 text-sm font-semibold">
                <ClipboardCheck className="w-4 h-4" />
                {labels.assessmentSingular} {labels.lessonSingular}
              </div>
              <p className="text-xs opacity-85 tabular-nums">
                {evaluation.questionIds.length} soal · Ambang penguasaan{' '}
                {settings.masteryThresholdPercent}%
              </p>
            </Link>
          )}
        </div>
      </section>

      {/* Sources Attribution */}
      {lesson.sources.length > 0 && (
        <footer className="text-xs text-[var(--color-muted)] px-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className="font-medium text-[var(--color-text-secondary)]">
              Sumber Acuan Materi:
            </div>
            <button
              type="button"
              onClick={() => setSourcesOpen((open) => !open)}
              aria-expanded={sourcesOpen}
              aria-controls="lesson-sources-content"
              className="font-medium text-[var(--color-primary)] hover:underline whitespace-nowrap"
            >
              {sourcesOpen ? 'Sembunyikan' : 'Lihat sumber'}
            </button>
          </div>
          {sourcesOpen && (
            <ul id="lesson-sources-content" className="space-y-0.5">
              {lesson.sources.map((srcId) => {
                const s = getSourceById(srcId);
                if (!s) return null;
                return (
                  <li key={srcId}>
                    {s.title} — {s.usage} ({s.verificationStatus})
                  </li>
                );
              })}
            </ul>
          )}
        </footer>
      )}
    </div>
  );
}
