import { AlertTriangle, ArrowRight, Download, Shield, TrainFront } from 'lucide-react';
import { Link } from 'react-router';
import { levelLabel } from '@/src/components/displayLabels';
import { PwaInstallBanner } from '@/src/components/PwaInstallBanner';
import { LessonStatusText } from '@/src/components/StatusText';
import { ThemeDashboardAccent } from '@/src/components/ThemeVisuals';
import { useApp } from '@/src/context/AppContext';
import {
  calculateStreak,
  computePacing,
  getLessonDisplayState,
  getLocalDateString,
  getRecommendedLessons,
  isBrandNewLearner,
} from '@/src/services';
import { getLastExportAt, getTargetExamDate, isBackupStale } from '@/src/services/GoalStorage';
import { useTheme } from '@/src/theme';

export default function DashboardPage() {
  const { settings, services, storage, revision } = useApp();
  void revision;
  const { themeId, labels } = useTheme();

  const nowUtc = new Date().toISOString();
  const progressList = services.progress.getAllProgress();
  const progressMap = new Map(progressList.map((p) => [p.lessonId, p]));
  const global = services.progress.getGlobalSummary(settings.masteryThresholdPercent);
  const moduleSummaries = services.progress.getModuleSummaries(settings.masteryThresholdPercent);
  const recommended = getRecommendedLessons(progressList, 3);
  const dueCounts = services.review.getDueCounts(nowUtc, settings.timezone);
  const totalXp = services.xp.getTotalXp();
  const attemptCount = storage.getAttempts().length;
  const modeBaru = isBrandNewLearner({
    progressCount: progressList.length,
    totalXp,
    attemptCount,
    reviewDueCount: dueCounts.dueNow,
  });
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
  const daysToTarget = ((): number | null => {
    if (!targetExamDate) return null;
    const parseDate = (value: string): number => {
      const [y, m, d] = value.split('-').map(Number);
      return Date.UTC(y, m - 1, d);
    };
    const todayLocal = getLocalDateString(nowUtc, settings.timezone);
    return Math.round((parseDate(targetExamDate) - parseDate(todayLocal)) / 86_400_000);
  })();
  const targetCountdownText = ((): string | null => {
    if (!targetExamDate || daysToTarget === null) return null;
    if (daysToTarget > 0)
      return `${daysToTarget} hari lagi menuju ujian JLPT (${targetExamDate}).`;
    if (daysToTarget === 0) return `Hari ini! Ujian JLPT adalah hari ini (${targetExamDate}).`;
    return `Sudah lewat ${-daysToTarget} hari sejak tanggal target ujian (${targetExamDate}).`;
  })();
  const pacing = computePacing({
    remainingLessons: global.totalLessons - global.completedLessons,
    daysLeft: daysToTarget,
    dueNow: dueCounts.dueNow,
  });

  const primaryLesson = recommended[0];

  // WS14: pengingat backup bila belum pernah export atau sudah >30 hari.
  const lastExportAt = getLastExportAt();
  const backupStale = isBackupStale(lastExportAt, nowUtc);
  const showBackupReminder =
    backupStale && (global.completedLessons > 0 || totalXp > 0 || attemptCount > 0);

  const metricParts = [
    ...(streak.currentStreak > 0 ? [`rentetan ${streak.currentStreak} hari belajar`] : []),
    ...(totalXp > 0 ? [`${totalXp} poin`] : []),
    ...(targetCountdownText ? [targetCountdownText] : []),
  ];

  const heroTitle = primaryLesson
    ? themeId === 'rpg'
      ? `Quest Berikutnya: ${primaryLesson.title}`
      : themeId === 'travel'
        ? `Tujuan Berikutnya: ${primaryLesson.title}`
        : `Lanjutkan: ${primaryLesson.title}`
    : `Selamat, seluruh ${global.totalLessons} pelajaran N5 telah diselesaikan!`;

  const heroActionLabel = primaryLesson
    ? themeId === 'rpg'
      ? `Mulai Quest #${primaryLesson.pathPosition}`
      : themeId === 'travel'
        ? `Berangkat ke #${primaryLesson.pathPosition}`
        : `Buka Pelajaran #${primaryLesson.pathPosition}`
    : '';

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
                : 'Anda dapat meninjau ulang materi mana saja, memperdalam pengulangan, atau mencoba simulasi ujian.'}
            </p>
            {modeBaru && targetCountdownText && (
              <p className="pt-1">
                <span className="inline-flex items-center px-2 py-0.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[11px] sm:text-xs text-[var(--color-text-secondary)]">
                  {targetCountdownText}
                </span>
              </p>
            )}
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
              {global.completedLessons}/{global.totalLessons} ({global.percentCompleted}%)
              {!modeBaru && <> · {global.masteredLessons} dikuasai</>}
            </span>
          </div>
          <div className="h-1.5 sm:h-2 w-full rounded-full theme-progress-track overflow-hidden">
            <div
              className="h-full theme-progress-fill transition-all"
              style={{ width: `${global.percentCompleted}%` }}
            />
          </div>
          {!modeBaru && metricParts.length > 0 && (
            <p className="text-[11px] sm:text-xs text-[var(--color-text-secondary)] tabular-nums">
              {metricParts.join(' · ')}
            </p>
          )}
        </div>
      </section>

      <PwaInstallBanner />

      {/* Tes penempatan untuk pembelajar baru (F3) */}
      {modeBaru && (
        <section
          data-testid="placement-promo"
          className="theme-card p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4"
        >
          <p className="flex-1 text-xs sm:text-sm text-[var(--color-text-secondary)]">
            <span className="font-medium text-[var(--color-text)]">Baru mulai belajar? </span>
            Ikuti Tes Penempatan 40 soal agar langsung mulai dari titik yang tepat — modul yang
            sudah kamu kuasai bisa dilewati.
          </p>
          <Link
            to="/placement"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 theme-btn-primary text-xs font-medium whitespace-nowrap shrink-0"
          >
            Mulai Tes →
          </Link>
        </section>
      )}

      {/* Ritme harian menuju tanggal ujian (F6 pacing planner) */}
      {!modeBaru && pacing && (
        <section
          data-testid="pacing-card"
          className="theme-card p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4"
        >
          <p className="flex-1 text-xs sm:text-sm text-[var(--color-text-secondary)] tabular-nums">
            <span className="font-medium text-[var(--color-text)]">Ritme menuju ujian: </span>
            {pacing.remainingLessons === 0
              ? 'semua pelajaran selesai — fokus pengulangan & simulasi sampai hari ujian.'
              : `±${pacing.lessonsPerDay} pelajaran/hari selama ${pacing.daysLeft} hari (${pacing.remainingLessons} pelajaran tersisa)`}
            {pacing.dueReviewsToday > 0 && (
              <>
                {' · '}
                <Link to="/review" className="font-medium text-[var(--color-primary)] hover:underline">
                  {pacing.dueReviewsToday} pengulangan jatuh tempo hari ini
                </Link>
              </>
            )}
            .
          </p>
          <Link
            to="/weakness-drill"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 theme-btn-secondary text-xs font-medium whitespace-nowrap shrink-0"
          >
            Latih Kelemahan →
          </Link>
        </section>
      )}

      {/* Kartu review jatuh tempo (hanya mode aktif, hanya bila ada yang jatuh tempo) */}
      {!modeBaru && dueCounts.dueNow > 0 && (
        <section className="theme-card p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4">
          <p className="flex-1 text-xs sm:text-sm text-[var(--color-text-secondary)] tabular-nums">
            {dueCounts.dueNow} kartu pengulangan jatuh tempo
          </p>
          <Link
            to="/review"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 theme-btn-primary text-xs font-medium whitespace-nowrap shrink-0"
          >
            Pengulangan →
          </Link>
        </section>
      )}

      {/* WS14: pengingat backup (hanya mode aktif, bila stale dan ada data) */}
      {!modeBaru && showBackupReminder && (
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

      {/* Recommended Next Lessons */}
      <section className="min-w-0 theme-card p-4 sm:p-6 space-y-3 sm:space-y-4">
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
            Semua {global.totalLessons} {labels.lessonSingular} →
          </Link>
        </div>
        <div className="theme-divide">
          {recommended.slice(0, 3).map((les) => {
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
                    <span>Urutan #{les.pathPosition}</span>
                    <span className="hidden sm:inline"> · Level {levelLabel(les.levelCode)}</span>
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

      {/* 6 Modules Overview — daftar baris kompak */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[var(--color-text)] theme-display">
          {themeId === 'rpg'
            ? '6 Region Pembelajaran N5'
            : themeId === 'travel'
              ? '6 Jalur Kereta N5'
              : '6 Modul Pembelajaran'}
        </h2>
        <div className="theme-card theme-divide overflow-hidden">
          {moduleSummaries.map((m) => (
            <Link
              key={m.module.contentKey}
              to={`/modules/${m.module.contentKey}`}
              className="px-4 py-3 block space-y-1.5 hover:bg-[var(--color-surface-subtle)] transition-colors"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="min-w-0">
                  <span className="text-[11px] font-semibold text-[var(--color-primary)] uppercase tracking-wider mr-2">
                    {labels.moduleSingular} {m.module.position}
                  </span>
                  <span className="text-sm font-medium text-[var(--color-text)]">{m.module.title}</span>
                </span>
                <span className="text-xs text-[var(--color-muted)] tabular-nums shrink-0">
                  {m.completedLessons}/{m.totalLessons} {labels.lessonSingular}
                </span>
              </div>
              <div className="h-1 w-full rounded-full theme-progress-track overflow-hidden">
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

      {/* Tautan detail progres (hanya mode aktif) */}
      {!modeBaru && (
        <p>
          <Link
            to="/progress"
            className="text-xs font-medium text-[var(--color-primary)] hover:underline"
          >
            Lihat detail progres &amp; statistik →
          </Link>
        </p>
      )}
    </div>
  );
}
