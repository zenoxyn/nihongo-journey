import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  Compass,
  Download,
  FileCheck2,
  Flame,
  RefreshCw,
  Shield,
  Sparkles,
  Stamp,
  Swords,
  Target,
  TrainFront,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { LessonStatusText } from '@/src/components/StatusText';
import { ThemeDashboardAccent } from '@/src/components/ThemeVisuals';
import {
  getLessonsByModule,
  kanaList,
  kanjiList,
  vocabularyList,
} from '@/src/content/contentRegistry';
import { useApp } from '@/src/context/AppContext';
import {
  calculateStreak,
  getLessonDisplayState,
  getLocalDateString,
  getRecommendedLessons,
} from '@/src/services';
import { getLastExportAt, getTargetExamDate, isBackupStale } from '@/src/services/GoalStorage';
import { buildDailySeries, summarizeDailySeries } from '@/src/services/StudyStatsService';
import { useTheme } from '@/src/theme';

export default function DashboardPage() {
  const { settings, services, storage, revision } = useApp();
  void revision;
  const { themeId, labels } = useTheme();
  const [statsRangeDays, setStatsRangeDays] = useState<7 | 28>(7);

  const nowUtc = new Date().toISOString();
  const progressList = services.progress.getAllProgress();
  const progressMap = new Map(progressList.map((p) => [p.lessonId, p]));
  const global = services.progress.getGlobalSummary(settings.masteryThresholdPercent);
  const moduleSummaries = services.progress.getModuleSummaries(settings.masteryThresholdPercent);
  const recommended = getRecommendedLessons(progressList, 3);
  const dueCounts = services.review.getDueCounts(nowUtc, settings.timezone);
  const totalXp = services.xp.getTotalXp();
  const todayXp = services.xp.getTodayXp(nowUtc, settings.timezone);
  const streak = calculateStreak(
    {
      xpEvents: services.xp.getEvents(),
      reviewLogs: storage.getReviewLogs(),
      progress: progressList,
      attempts: storage.getAttempts(),
    },
    nowUtc,
    settings.timezone
  );
  const recent = services.progress.getRecentActivity(5);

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
  const primaryLesson = recommended[0];
  const rpgLevel = Math.floor(totalXp / 100) + 1;

  // WS13: statistik harian (XP, review, menit belajar) per tanggal lokal timezone.
  const todayLocalDate = getLocalDateString(nowUtc, settings.timezone);
  const dailySeries = buildDailySeries(
    {
      xpEvents: services.xp.getEvents(),
      reviewLogs: storage.getReviewLogs(),
      responses: storage.getResponses(),
    },
    settings.timezone,
    todayLocalDate,
    statsRangeDays
  );
  const dailyTotals = summarizeDailySeries(dailySeries);
  const maxDailyXp = dailySeries.reduce((max, point) => Math.max(max, point.xp), 0);
  const dailyStudyMinutes = Math.round(dailyTotals.studyMs / 60_000);

  // WS14: pengingat backup bila belum pernah export atau sudah >30 hari.
  const lastExportAt = getLastExportAt();
  const backupStale = isBackupStale(lastExportAt, nowUtc);

  // Coverage menulis dari ingatan (WS11). `services.writing` ditambahkan agent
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

  const heroTitle = primaryLesson
    ? themeId === 'rpg'
      ? `Quest Berikutnya: ${primaryLesson.title}`
      : themeId === 'travel'
        ? `Tujuan Berikutnya: ${primaryLesson.title}`
        : `Lanjutkan: ${primaryLesson.title}`
    : 'Selamat, seluruh 118 lesson N5 telah diselesaikan!';

  const heroActionLabel = primaryLesson
    ? themeId === 'rpg'
      ? `Mulai Quest #${primaryLesson.pathPosition}`
      : themeId === 'travel'
        ? `Berangkat ke #${primaryLesson.pathPosition}`
        : `Buka Lesson #${primaryLesson.pathPosition}`
    : '';

  const quickLinks = [
    { to: '/kana', label: 'Hiragana & Katakana (220)', icon: BookOpen },
    { to: '/dictionary', label: `${labels.dictionaryTitle}`, icon: Compass },
    { to: '/practice', label: `${labels.navPractice}`, icon: themeId === 'rpg' ? Swords : RefreshCw },
    { to: '/simulator', label: `${labels.navSimulator} (3 Paket)`, icon: FileCheck2 },
  ];

  return (
    <div className="space-y-4 sm:space-y-7">
      {/* Hero / Next Recommended Action */}
      <section
        className={`theme-card p-3.5 sm:p-6 space-y-3 sm:space-y-4 ${
          themeId === 'rpg' ? 'rpg-ornate-panel' : ''
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3 sm:gap-4">
          <div className="space-y-1 min-w-0 flex-1 max-w-2xl">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <div className="flex items-center gap-1.5">
                {themeId === 'rpg' && (
                  <Shield className="w-3.5 h-3.5 text-[var(--color-primary)]" aria-hidden="true" />
                )}
                {themeId === 'travel' && (
                  <TrainFront className="w-3.5 h-3.5 text-[var(--color-accent)]" aria-hidden="true" />
                )}
                <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-[var(--color-primary)]">
                  {labels.dashboardEyebrow}
                </p>
              </div>
              <ThemeDashboardAccent />
            </div>
            <h1 className="text-lg sm:text-2xl lg:text-3xl font-bold tracking-tight text-[var(--color-text)] theme-display leading-snug">
              {heroTitle}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] line-clamp-2 sm:line-clamp-none">
              {primaryLesson
                ? primaryLesson.description
                : 'Anda dapat meninjau ulang materi mana saja, memperdalam review SRS, atau mencoba simulasi ujian.'}
            </p>
          </div>

          {primaryLesson && (
            <Link
              to={`/lessons/${primaryLesson.contentKey}`}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 theme-btn-primary text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 md:self-start"
            >
              <span>{heroActionLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          )}
        </div>

        {/* Global progress bar */}
        <div
          className={`pt-2.5 sm:pt-3 border-t theme-divider space-y-1.5 ${
            themeId === 'travel' ? 'travel-ticket-divider' : ''
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] sm:text-xs text-[var(--color-text-secondary)]">
            <span>
              {themeId === 'rpg'
                ? 'Progres Penjelajahan N5'
                : themeId === 'travel'
                  ? 'Jarak Tempuh Perjalanan N5'
                  : 'Progres Kurikulum N5'}
            </span>
            <span className="font-medium text-[var(--color-text)] tabular-nums">
              {global.completedLessons}/{global.totalLessons} ({global.percentCompleted}%) ·{' '}
              {global.masteredLessons} dikuasai
            </span>
          </div>
          <div className="h-1.5 sm:h-2 w-full rounded-full theme-progress-track overflow-hidden">
            <div
              className="h-full theme-progress-fill transition-all"
              style={{ width: `${global.percentCompleted}%` }}
            />
          </div>
        </div>
      </section>

      {/* WS14: pengingat backup (hanya bila belum pernah / >30 hari) */}
      {backupStale && (
        <section
          data-testid="backup-reminder"
          className="theme-card p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4 border-[var(--color-warning-border)] bg-[var(--color-warning-bg)]"
        >
          <AlertTriangle
            className="w-4 h-4 text-[var(--color-warning)] shrink-0"
            aria-hidden="true"
          />
          <p className="flex-1 text-xs sm:text-sm text-[var(--color-text-secondary)]">
            {lastExportAt
              ? 'Backup terakhir sudah lebih dari 30 hari — export dari Pengaturan sekarang agar data belajar aman.'
              : 'Backup terakhir belum tercatat — export dari Pengaturan agar data belajar aman.'}
          </p>
          <Link
            to="/settings"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 theme-btn-primary text-xs font-medium whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export dari Pengaturan
          </Link>
        </section>
      )}

      {/* 4 Compact Stat Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <div className="min-w-0 theme-card p-3 sm:p-4 space-y-0.5 sm:space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-[var(--color-muted)] leading-tight">
            <RefreshCw className="w-3.5 h-3.5 text-[var(--color-accent)] shrink-0" />
            <span>{labels.navReview}</span>
          </div>
          <div className="text-lg sm:text-2xl font-bold tabular-nums text-[var(--color-text)]">
            {dueCounts.dueNow}
          </div>
          <Link
            to="/review"
            className="text-[11px] sm:text-xs font-medium text-[var(--color-primary)] hover:underline inline-block"
          >
            {dueCounts.dueNow > 0 ? 'Mulai review →' : 'Lihat antrean →'}
          </Link>
        </div>

        <div className="min-w-0 theme-card p-3 sm:p-4 space-y-0.5 sm:space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-[var(--color-muted)] leading-tight">
            <Flame className="w-3.5 h-3.5 text-[var(--color-accent)] shrink-0" />
            <span>Streak</span>
          </div>
          <div className="text-lg sm:text-2xl font-bold tabular-nums text-[var(--color-text)]">
            {streak.currentStreak} hari
          </div>
          <div className="text-[11px] sm:text-xs text-[var(--color-muted)] tabular-nums">
            Rekor: {streak.longestStreak} hari
          </div>
        </div>

        <div className="min-w-0 theme-card p-3 sm:p-4 space-y-0.5 sm:space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-[var(--color-muted)] leading-tight">
            <Sparkles className="w-3.5 h-3.5 text-[var(--color-primary)] shrink-0" />
            <span>{themeId === 'rpg' ? `Lv. ${rpgLevel} · XP` : 'Total XP'}</span>
          </div>
          <div className="text-lg sm:text-2xl font-bold tabular-nums text-[var(--color-text)]">
            {totalXp} XP
          </div>
          <div className="text-[11px] sm:text-xs text-[var(--color-muted)] tabular-nums">
            Hari ini: +{todayXp} XP
          </div>
        </div>

        <div className="min-w-0 theme-card p-3 sm:p-4 space-y-0.5 sm:space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-[var(--color-muted)] leading-tight">
            {themeId === 'travel' ? (
              <Stamp className="w-3.5 h-3.5 text-[var(--color-success)] shrink-0" />
            ) : (
              <Award className="w-3.5 h-3.5 text-[var(--color-success)] shrink-0" />
            )}
            <span>Dikuasai</span>
          </div>
          <div className="text-lg sm:text-2xl font-bold tabular-nums text-[var(--color-text)]">
            {global.masteredLessons}
          </div>
          <div className="text-[11px] sm:text-xs text-[var(--color-muted)] tabular-nums">
            Ambang: {settings.masteryThresholdPercent}%
          </div>
        </div>
      </section>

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
              label: 'Kosakata terdaftar',
              done: enrolledVocabularyCount,
              total: vocabularyList.length,
            },
            { label: 'Kanji terdaftar', done: enrolledKanjiCount, total: kanjiList.length },
            {
              label: 'Grammar (MOD-003)',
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
          Menulis dari ingatan: kana {writingKana.mastered}/{writingKana.total} · kanji{' '}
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
            untuk direview hari ini.
          </p>
          <p className="text-[var(--color-text-secondary)]">
            {unenrolledCount > 0
              ? `Pelajari hingga ${newCardRecommendation} kartu baru (kosakata/kanji belum terdaftar) sebagai tambahan hari ini.`
              : 'Semua kosakata dan kanji di kamus sudah terdaftar di review.'}
          </p>
        </div>
      </section>

      {/* WS13: grafik statistik mingguan (div/CSS, tanpa library grafik) */}
      <section data-testid="study-stats-card" className="theme-card p-4 sm:p-6 space-y-3 sm:space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[var(--color-text)] theme-display flex items-center gap-2">
            <Activity className="w-4 h-4 text-[var(--color-primary)] shrink-0" aria-hidden="true" />
            Statistik Belajar
          </h2>
          <div
            role="group"
            aria-label="Rentang statistik"
            className="inline-flex items-center p-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] shrink-0"
          >
            {([7, 28] as const).map((days) => (
              <button
                key={days}
                type="button"
                data-testid={`study-stats-range-${days}`}
                aria-pressed={statsRangeDays === days}
                onClick={() => setStatsRangeDays(days)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  statsRangeDays === days
                    ? 'bg-[var(--color-primary)] text-[var(--color-primary-contrast)] shadow-xs'
                    : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text)]'
                }`}
              >
                {days} hari
              </button>
            ))}
          </div>
        </div>

        <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] tabular-nums">
          {statsRangeDays === 7
            ? `XP minggu ini: ${dailyTotals.xp}`
            : `XP ${statsRangeDays} hari terakhir: ${dailyTotals.xp}`}{' '}
          · {dailyTotals.reviews} review · {dailyStudyMinutes} menit belajar
        </p>

        <div>
          <div
            className="flex items-end gap-1 h-32 sm:h-40 border-b theme-divider"
            role="img"
            aria-label={`Grafik XP harian ${statsRangeDays} hari terakhir, total ${dailyTotals.xp} XP`}
          >
            {dailySeries.map((point) => {
              const barPercent =
                maxDailyXp > 0
                  ? Math.max(Math.round((point.xp / maxDailyXp) * 100), point.xp > 0 ? 4 : 0)
                  : 0;
              const pointMinutes = Math.round(point.studyMs / 60_000);
              const pointLabel = `${point.dateLocal}: ${point.xp} XP · ${point.reviews} review · ${pointMinutes} menit`;
              return (
                <div
                  key={point.dateLocal}
                  data-testid="study-stats-bar"
                  title={pointLabel}
                  aria-label={pointLabel}
                  className="flex-1 h-full flex items-end min-w-0"
                >
                  <div
                    className="w-full rounded-t-sm theme-progress-fill"
                    style={{
                      height: `${barPercent}%`,
                      minHeight: point.xp > 0 ? '4px' : '2px',
                      opacity: point.xp > 0 ? 1 : 0.35,
                    }}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex gap-1 mt-1.5" aria-hidden="true">
            {dailySeries.map((point) => (
              <div
                key={point.dateLocal}
                className="flex-1 min-w-0 text-center text-[10px] text-[var(--color-muted)] tabular-nums truncate"
              >
                {statsRangeDays === 7 ? point.dateLocal.slice(8) : point.dateLocal.slice(5)}
              </div>
            ))}
          </div>
        </div>

        {dailyTotals.xp === 0 && dailyTotals.reviews === 0 && (
          <p className="text-xs text-[var(--color-muted)]">
            Belum ada XP atau review pada periode ini — batang nol tetap ditampilkan.
          </p>
        )}
      </section>

      {/* Recommended Next Lessons + Quick Links */}
      <div className="grid lg:grid-cols-3 gap-4 sm:gap-6">
        <section className="lg:col-span-2 min-w-0 theme-card p-4 sm:p-6 space-y-3 sm:space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-[var(--color-text)] theme-display">
              {themeId === 'rpg'
                ? 'Quest Aktif Berikutnya'
                : themeId === 'travel'
                  ? 'Rekomendasi Destinasi Berikutnya'
                  : 'Rekomendasi Langkah Berikutnya'}
            </h2>
            <Link
              to="/path"
              className="text-xs font-medium text-[var(--color-primary)] hover:underline whitespace-nowrap shrink-0"
            >
              Semua 118 {labels.lessonSingular} →
            </Link>
          </div>
          <div className="theme-divide">
            {recommended.map((les) => {
              const st = getLessonDisplayState(
                progressMap.get(les.contentKey),
                settings.masteryThresholdPercent
              );
              return (
                <Link
                  key={les.contentKey}
                  to={`/lessons/${les.contentKey}`}
                  className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-3 group min-w-0"
                >
                  <div className="flex-1 min-w-0">
                    <div className="text-xs text-[var(--color-muted)] tabular-nums">
                      Urutan #{les.pathPosition} · {les.contentKey} · Level {les.levelCode}
                    </div>
                    <div className="font-medium text-[var(--color-text)] group-hover:text-[var(--color-primary)] leading-snug">
                      {les.title}
                    </div>
                  </div>
                  <div className="shrink-0">
                    <LessonStatusText state={st} />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="min-w-0 theme-card p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-semibold text-[var(--color-text)] theme-display">
            {themeId === 'rpg'
              ? 'Portal Cepat'
              : themeId === 'travel'
                ? 'Direktori Stasiun'
                : 'Akses Cepat'}
          </h2>
          <div className="space-y-2.5">
            {quickLinks.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="flex items-center justify-between gap-2 p-3 theme-card-interactive text-sm font-medium text-[var(--color-text)]"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 text-[var(--color-primary)] shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <ArrowRight className="w-4 h-4 text-[var(--color-muted)] shrink-0" />
                </Link>
              );
            })}
          </div>
        </section>
      </div>

      {/* 6 Modules Overview */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[var(--color-text)] theme-display">
          {themeId === 'rpg'
            ? '6 Region Pembelajaran N5'
            : themeId === 'travel'
              ? '6 Jalur Kereta N5'
              : '6 Modul Pembelajaran'}
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {moduleSummaries.map((m) => (
            <Link
              key={m.module.contentKey}
              to={`/modules/${m.module.contentKey}`}
              className="min-w-0 theme-card-interactive p-4 space-y-3"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--color-primary)] uppercase tracking-wider">
                  {m.module.contentKey}
                </span>
                <span className="text-xs text-[var(--color-muted)] tabular-nums">
                  {m.completedLessons}/{m.totalLessons} {labels.lessonSingular}
                </span>
              </div>
              <div>
                <h3 className="font-semibold text-[var(--color-text)] theme-display">
                  {m.module.title}
                </h3>
                <p className="text-xs text-[var(--color-text-secondary)] line-clamp-2 mt-1">
                  {m.module.description}
                </p>
              </div>
              <div className="h-1.5 w-full rounded-full theme-progress-track overflow-hidden">
                <div
                  className="h-full theme-progress-fill"
                  style={{ width: `${m.percentCompleted}%` }}
                />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Recent Activity */}
      {recent.length > 0 && (
        <section className="theme-card p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[var(--color-text)] theme-display">
              {themeId === 'rpg'
                ? 'Catatan Petualangan Terbaru'
                : themeId === 'travel'
                  ? 'Catatan Perjalanan Terbaru'
                  : 'Aktivitas Terbaru'}
            </h2>
            <Link
              to="/progress"
              className="text-xs font-medium text-[var(--color-primary)] hover:underline"
            >
              Laporan lengkap →
            </Link>
          </div>
          <div className="theme-divide">
            {recent.map((act) => (
              <Link
                key={act.id}
                to={act.href}
                state={{ from: '/' }}
                className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 sm:gap-3 text-sm hover:text-[var(--color-primary)]"
              >
                <span className="font-medium leading-snug">{act.title}</span>
                <span className="text-xs text-[var(--color-muted)] whitespace-nowrap shrink-0">
                  {act.subtitle}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
