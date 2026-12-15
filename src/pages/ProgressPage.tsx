import { Award, CheckCircle2, Flame, Lock, Sparkles, Stamp, Target } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import StudyStatsCard from '@/src/components/StudyStatsCard';
import { ACHIEVEMENT_DEFINITIONS } from '@/src/config/gamification';
import {
  ALL_QUESTION_MODULE_IDS,
  getAssessmentById,
  getLessonsByModule,
  kanaList,
  kanjiList,
  loadAllAssessments,
  loadAllDatasets,
  loadQuestionsForModules,
  questions as registryQuestions,
  vocabularyList,
} from '@/src/content/contentRegistry';
import { useApp } from '@/src/context/AppContext';
import { buildMasteryMap, pickWeakSkills } from '@/src/services/MasteryMap';
import { skillGroupLabel } from '@/src/components/displayLabels';
import { calculateStreak, getLocalDateString } from '@/src/services';
import { getTargetExamDate } from '@/src/services/GoalStorage';
import { useTheme } from '@/src/theme';

export default function ProgressPage() {
  const { settings, services, storage, revision } = useApp();
  void revision;
  const { themeId, labels } = useTheme();
  const [, setAssessmentsTick] = useState(0);
  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      loadAllAssessments(),
      loadAllDatasets(),
      loadQuestionsForModules([...ALL_QUESTION_MODULE_IDS]),
    ]).then(() => {
      if (!cancelled) setAssessmentsTick((t) => t + 1);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const nowUtc = new Date().toISOString();
  const progressList = services.progress.getAllProgress();
  const attempts = storage.getAttempts();
  const reviewLogs = storage.getReviewLogs();
  const xpEvents = services.xp.getEvents();
  const unlocked = services.achievements.getUnlocked();
  const unlockedMap = new Map(unlocked.map((a) => [a.achievementKey, a]));

  const global = services.progress.getGlobalSummary(settings.masteryThresholdPercent);
  const moduleSummaries = services.progress.getModuleSummaries(settings.masteryThresholdPercent);
  const totalXp = services.xp.getTotalXp();
  const todayXp = services.xp.getTodayXp(nowUtc, settings.timezone);
  const streak = calculateStreak(
    { xpEvents, reviewLogs, progress: progressList, attempts },
    nowUtc,
    settings.timezone
  );

  const submittedAttempts = attempts
    .filter((a) => a.status === 'submitted' || a.status === 'expired')
    .sort((a, b) => (b.submittedAt ?? b.startedAt).localeCompare(a.submittedAt ?? a.startedAt))
    .slice(0, 15);

  const progressMap = new Map(progressList.map((p) => [p.lessonId, p]));
  const dueCounts = services.review.getDueCounts(nowUtc, settings.timezone);

  const categoryByQuestionId = new Map(registryQuestions.map((q) => [q.contentKey, q.category]));
  const masteryMap = buildMasteryMap(
    storage.getResponses().map((r) => ({
      questionId: r.questionId,
      isCorrect: r.isCorrect,
      questionType: r.questionSnapshot.questionType,
    })),
    categoryByQuestionId
  );
  const weakSkillsMin3 = pickWeakSkills(masteryMap, { minAttempts: 3, limit: 3 });
  const weakSkills =
    weakSkillsMin3.length > 0
      ? weakSkillsMin3
      : pickWeakSkills(masteryMap, { minAttempts: 1, limit: 3 });

  const targetExamDate = getTargetExamDate();
  const targetCountdownText = ((): string | null => {
    if (!targetExamDate) return null;
    const parseDate = (value: string): number => {
      const [y, m, d] = value.split('-').map(Number);
      return Date.UTC(y, m - 1, d);
    };
    const todayLocal = getLocalDateString(nowUtc, settings.timezone);
    const daysRemaining = Math.round(
      (parseDate(targetExamDate) - parseDate(todayLocal)) / 86_400_000
    );
    if (daysRemaining > 0)
      return `${daysRemaining} hari lagi menuju ujian JLPT (${targetExamDate}).`;
    if (daysRemaining === 0) return `Hari ini! Ujian JLPT adalah hari ini (${targetExamDate}).`;
    return `Sudah lewat ${-daysRemaining} hari sejak tanggal target ujian (${targetExamDate}).`;
  })();

  const allReviewCards = services.review.getAllCards();
  const enrolledVocabularyIds = new Set(
    allReviewCards.filter((c) => c.targetType === 'vocabulary').map((c) => c.targetId)
  );
  const enrolledVocabularyCount = vocabularyList.filter((v) =>
    enrolledVocabularyIds.has(v.contentKey)
  ).length;
  const enrolledKanjiIds = new Set(
    allReviewCards.filter((c) => c.targetType === 'kanji').map((c) => c.targetId)
  );
  const enrolledKanjiCount = kanjiList.filter((k) => enrolledKanjiIds.has(k.contentKey)).length;
  const grammarModuleLessons = getLessonsByModule('MOD-003');
  const grammarCompletedCount = grammarModuleLessons.filter(
    (l) => progressMap.get(l.contentKey)?.completedAt
  ).length;
  const coveragePercent = (done: number, total: number): number =>
    total > 0 ? Math.round((done / total) * 100) : 0;
  const unenrolledCount =
    vocabularyList.length - enrolledVocabularyCount + (kanjiList.length - enrolledKanjiCount);
  const newCardRecommendation = Math.min(unenrolledCount, 10);

  // Coverage menulis dari ingatan. `services.writing` ditambahkan agent
  // paralel — akses defensif: bila belum ada / gagal, mastered jatuh ke 0.
  const singleKanaChars = kanaList
    .map((k) => k.kanaChar)
    .filter((char) => [...char].length === 1);
  const kanjiChars = kanjiList.map((k) => k.kanjiChar);
  const writingSummary = (chars: string[]): { total: number; mastered: number } => {
    try {
      const writing = (
        services as unknown as {
          writing?: { getSummaryForChars?: (chars: string[]) => { total: number; mastered: number } };
        }
      ).writing;
      const summary = writing?.getSummaryForChars?.(chars);
      if (summary && Number.isFinite(summary.total) && Number.isFinite(summary.mastered)) {
        return summary;
      }
    } catch {
      // fallback 0 di bawah
    }
    return { total: chars.length, mastered: 0 };
  };
  const writingKana = writingSummary(singleKanaChars);
  const writingKanji = writingSummary(kanjiChars);

  return (
    <div className="space-y-4 sm:space-y-7">
      <header className="space-y-0.5 sm:space-y-1">
        <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-[var(--color-text)] theme-display">
          {themeId === 'rpg'
            ? 'Catatan Petualangan & Koleksi'
            : themeId === 'travel'
              ? 'Koleksi Stempel & Catatan Perjalanan'
              : 'Laporan Progres & Pencapaian'}
        </h1>
        <p className="hidden sm:block text-sm text-[var(--color-text-secondary)]">
          Ringkasan penyelesaian kurikulum, penguasaan materi (ambang{' '}
          {settings.masteryThresholdPercent}%), poin, rentetan hari belajar, dan riwayat asesmen.
        </p>
        <p className="text-xs text-[var(--color-muted)]">
          Poin adalah skor belajar, rentetan adalah hari berturut-turut belajar, dan ambang adalah
          skor minimum ({settings.masteryThresholdPercent}%) agar pelajaran dianggap dikuasai.
        </p>
      </header>

      {/* Overview Stats */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <div className="min-w-0 theme-card p-3 sm:p-4 space-y-0.5 sm:space-y-1">
          <div className="text-[11px] sm:text-xs text-[var(--color-muted)]">{labels.lessonSingular} Selesai</div>
          <div className="text-lg sm:text-2xl font-bold tabular-nums text-[var(--color-text)]">
            {global.completedLessons} / {global.totalLessons}
          </div>
          <div className="text-[11px] sm:text-xs text-[var(--color-muted)] tabular-nums">
            {global.percentCompleted}%
          </div>
        </div>
        <div className="min-w-0 theme-card p-3 sm:p-4 space-y-0.5 sm:space-y-1">
          <div className="text-[11px] sm:text-xs text-[var(--color-muted)]">{labels.lessonSingular} Dikuasai</div>
          <div className="text-lg sm:text-2xl font-bold tabular-nums text-[var(--color-success)]">
            {global.masteredLessons}
          </div>
          <div className="text-[11px] sm:text-xs text-[var(--color-muted)] tabular-nums">
            Skor ≥ {settings.masteryThresholdPercent}%
          </div>
        </div>
        <div className="min-w-0 theme-card p-3 sm:p-4 space-y-0.5 sm:space-y-1">
          <div className="text-[11px] sm:text-xs text-[var(--color-muted)] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[var(--color-primary)] shrink-0" />
            <span>Total poin</span>
          </div>
          <div className="text-lg sm:text-2xl font-bold tabular-nums text-[var(--color-text)]">
            {totalXp}
          </div>
          <div className="text-[11px] sm:text-xs text-[var(--color-muted)] tabular-nums">
            Hari ini: +{todayXp} poin
          </div>
        </div>
        <div className="min-w-0 theme-card p-3 sm:p-4 space-y-0.5 sm:space-y-1">
          <div className="text-[11px] sm:text-xs text-[var(--color-muted)] flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-[var(--color-accent)] shrink-0" />
            <span>Rentetan Hari Belajar</span>
          </div>
          <div className="text-lg sm:text-2xl font-bold tabular-nums text-[var(--color-text)]">
            {streak.currentStreak} hari
          </div>
          <div className="text-[11px] sm:text-xs text-[var(--color-muted)] tabular-nums">
            Rekor: {streak.longestStreak} hari
          </div>
        </div>
      </section>

      <StudyStatsCard />

      {/* Target N5 */}
      <section className="theme-card p-4 sm:p-6 space-y-3 sm:space-y-4">
        <h2 className="text-base font-semibold text-[var(--color-text)] theme-display flex items-center gap-2">
          <Target className="w-4 h-4 text-[var(--color-primary)] shrink-0" aria-hidden="true" />
          Target N5
        </h2>

        {targetCountdownText ? (
          <p className="text-sm text-[var(--color-text-secondary)]">{targetCountdownText}</p>
        ) : (
          <p className="text-sm text-[var(--color-text-secondary)]">
            Belum ada tanggal target ujian.{' '}
            <Link
              to="/settings"
              className="font-medium text-[var(--color-primary)] hover:underline"
            >
              Tetapkan di Pengaturan →
            </Link>
          </p>
        )}

        <div className="space-y-2.5">
          {[
            {
              label: 'Kosakata yang sedang diulang',
              done: enrolledVocabularyCount,
              total: vocabularyList.length,
            },
            { label: 'Kanji yang sedang diulang', done: enrolledKanjiCount, total: kanjiList.length },
            {
              label: 'Tata Bahasa',
              done: grammarCompletedCount,
              total: grammarModuleLessons.length,
            },
          ].map((item) => (
            <div key={item.label} className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] sm:text-xs text-[var(--color-text-secondary)]">
                <span>{item.label}</span>
                <span className="font-medium text-[var(--color-text)] tabular-nums">
                  {item.done}/{item.total} ({coveragePercent(item.done, item.total)}%)
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full theme-progress-track overflow-hidden">
                <div
                  className="h-full theme-progress-fill transition-all"
                  style={{ width: `${coveragePercent(item.done, item.total)}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] tabular-nums">
          Menulis tanpa melihat contoh: kana {writingKana.mastered}/{writingKana.total} · kanji{' '}
          {writingKanji.mastered}/{writingKanji.total}
        </p>

        <div className="pt-3 border-t theme-divider space-y-1 text-sm">
          <p className="text-[var(--color-text-secondary)]">
            <Link
              to="/review"
              className="font-medium text-[var(--color-primary)] hover:underline"
            >
              {dueCounts.dueNow} kartu jatuh tempo
            </Link>{' '}
            untuk diulang hari ini.
          </p>
          <p className="text-[var(--color-text-secondary)]">
            {unenrolledCount > 0
              ? `Pelajari hingga ${newCardRecommendation} kartu baru (kosakata/kanji belum terdaftar) sebagai tambahan hari ini.`
              : 'Semua kosakata dan kanji di kamus sudah terdaftar di pengulangan.'}
          </p>
        </div>
      </section>

      {/* Mastery Map per kategori soal (dari riwayat jawaban) */}
      <section className="theme-card p-4 sm:p-6 space-y-3 sm:space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[var(--color-text)] theme-display">
            Peta Penguasaan per Materi
          </h2>
          {weakSkills.length > 0 && (
            <Link
              to="/weakness-drill"
              className="theme-btn-primary inline-flex items-center px-3 py-1.5 text-xs font-medium"
            >
              Latih Kelemahan Terbesar
            </Link>
          )}
        </div>
        {masteryMap.length === 0 ? (
          <p className="text-sm text-[var(--color-text-secondary)]">
            Belum ada data jawaban. Kerjakan latihan atau ujian dulu, lalu peta ini menunjukkan
            materi terlemahmu per pola/kategori.
          </p>
        ) : (
          masteryMap.map((group) => (
            <div key={group.group} className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="font-medium text-[var(--color-text)]">{skillGroupLabel(group.group)}</span>
                <span className="text-xs text-[var(--color-text-secondary)] tabular-nums">
                  {Math.round(group.accuracy * 100)}% · {group.correct}/{group.total} benar
                </span>
              </div>
              <div className="space-y-1">
                {group.skills.slice(0, 5).map((s) => (
                  <div key={`${group.group}-${s.skill}`} className="space-y-0.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs text-[var(--color-text-secondary)]">
                      <span className="min-w-0 truncate">{s.skill}</span>
                      <span className="tabular-nums shrink-0">
                        {Math.round(s.accuracy * 100)}% ({s.correct}/{s.total})
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full theme-progress-track overflow-hidden">
                      <div
                        className="h-full theme-progress-fill transition-all"
                        style={{ width: `${Math.round(s.accuracy * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
                {group.skills.length > 5 && (
                  <p className="text-[11px] text-[var(--color-muted)]">
                    …dan {group.skills.length - 5} keterampilan lain di kelompok ini.
                  </p>
                )}
              </div>
            </div>
          ))
        )}
      </section>

      {/* Module Breakdown */}
      <section className="theme-card p-3.5 sm:p-6 space-y-3 sm:space-y-4">
        <h2 className="text-sm sm:text-base font-semibold text-[var(--color-text)] theme-display">
          Progres Per {labels.moduleSingular}
        </h2>
        <div className="space-y-4">
          {moduleSummaries.map((m) => (
            <div key={m.module.contentKey} className="space-y-1.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 sm:gap-3 text-sm">
                <Link
                  to={`/modules/${m.module.contentKey}`}
                  className="font-medium text-[var(--color-text)] hover:text-[var(--color-primary)]"
                >
                  {labels.moduleSingular} {m.module.position} · {m.module.title}
                </Link>
                <span className="text-xs text-[var(--color-text-secondary)] tabular-nums shrink-0">
                  {m.completedLessons}/{m.totalLessons} selesai · {m.masteredLessons} dikuasai
                </span>
              </div>
              <div className="h-2 w-full rounded-full theme-progress-track overflow-hidden">
                <div
                  className="h-full theme-progress-fill"
                  style={{ width: `${m.percentCompleted}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 6 Achievements / Collectibles / Stamp Collection */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[var(--color-text)] theme-display flex items-center gap-2">
          {themeId === 'travel' ? (
            <Stamp className="w-4 h-4 text-[var(--color-accent)]" />
          ) : (
            <Award className="w-4 h-4 text-[var(--color-primary)]" />
          )}
          {labels.achievementsTitle} ({unlocked.length} / {ACHIEVEMENT_DEFINITIONS.length})
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {ACHIEVEMENT_DEFINITIONS.map((def) => {
            const earned = unlockedMap.get(def.key);
            return (
              <div
                key={def.key}
                className={`p-4 rounded-xl border space-y-2 ${
                  earned
                    ? 'theme-card border-[var(--color-primary)]'
                    : 'theme-card-subtle opacity-80'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-[var(--color-text)] theme-display">
                    {def.title}
                  </span>
                  {earned ? (
                    themeId === 'travel' ? (
                      <span
                        className="travel-eki-stamp w-7 h-7 flex items-center justify-center text-[11px] font-bold shrink-0"
                        title="Stempel Terkumpul"
                      >
                        済
                      </span>
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-[var(--color-success)] shrink-0" />
                    )
                  ) : (
                    <Lock className="w-4 h-4 text-[var(--color-muted)] shrink-0" />
                  )}
                </div>
                <p className="text-xs text-[var(--color-text-secondary)]">{def.description}</p>
                {earned && (
                  <p className="text-[11px] text-[var(--color-muted)] tabular-nums">
                    Terbuka: {new Date(earned.unlockedAt).toLocaleDateString('id-ID')}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Assessment History / Adventure Log / Travel Records */}
      <section className="theme-card p-4 sm:p-6 space-y-3">
        <h2 className="text-base font-semibold text-[var(--color-text)] theme-display">
          {labels.historyTitle}
        </h2>
        {submittedAttempts.length === 0 ? (
          <p className="text-sm text-[var(--color-muted)]">
            Belum ada evaluasi, latihan, atau simulasi yang dikirim.
          </p>
        ) : (
          <div className="theme-divide">
            {submittedAttempts.map((a) => {
              const assess = getAssessmentById(a.assessmentId);
              return (
                <Link
                  key={a.id}
                  to={`/attempts/${a.id}`}
                  state={{ from: '/progress' }}
                  className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-3 hover:text-[var(--color-primary)]"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--color-text)]">
                      {assess?.title ?? 'Penilaian'}
                    </div>
                    <div className="text-xs text-[var(--color-muted)] tabular-nums">
                      {new Date(a.submittedAt ?? a.startedAt).toLocaleString('id-ID')}
                    </div>
                  </div>
                  <div className="text-sm font-semibold tabular-nums text-[var(--color-primary)] shrink-0">
                    {Math.round(a.scorePercent ?? 0)}% ({a.correctCount ?? 0}/{a.scorableCount})
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
