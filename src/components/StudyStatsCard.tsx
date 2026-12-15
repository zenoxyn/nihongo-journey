import { Activity } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '@/src/context/AppContext';
import { getLocalDateString } from '@/src/services';
import { buildDailySeries, summarizeDailySeries } from '@/src/services/StudyStatsService';

export default function StudyStatsCard() {
  const { settings, services, storage, revision } = useApp();
  void revision;
  const [statsRangeDays, setStatsRangeDays] = useState<7 | 28>(7);

  const nowUtc = new Date().toISOString();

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

  return (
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
          ? `Poin minggu ini: ${dailyTotals.xp}`
          : `Poin ${statsRangeDays} hari terakhir: ${dailyTotals.xp}`}{' '}
        · {dailyTotals.reviews} pengulangan · {dailyStudyMinutes} menit belajar
      </p>

      <div>
        <div
          className="flex items-end gap-1 h-32 sm:h-40 border-b theme-divider"
          role="img"
          aria-label={`Grafik poin harian ${statsRangeDays} hari terakhir, total ${dailyTotals.xp} poin`}
        >
          {dailySeries.map((point) => {
            const barPercent =
              maxDailyXp > 0
                ? Math.max(Math.round((point.xp / maxDailyXp) * 100), point.xp > 0 ? 4 : 0)
                : 0;
            const pointMinutes = Math.round(point.studyMs / 60_000);
            const pointLabel = `${point.dateLocal}: ${point.xp} poin · ${point.reviews} pengulangan · ${pointMinutes} menit`;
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
          Belum ada poin atau pengulangan pada periode ini — batang nol tetap ditampilkan.
        </p>
      )}
    </section>
  );
}
