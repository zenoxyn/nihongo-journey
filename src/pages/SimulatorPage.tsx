import { AlertCircle, ArrowRight, Clock, FileCheck2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { loadAssessmentFile, simulations } from '@/src/content/contentRegistry';
import { useApp } from '@/src/context/AppContext';
import { useTheme } from '@/src/theme';

export default function SimulatorPage() {
  const { services, revision } = useApp();
  void revision;
  const { labels } = useTheme();
  const [, setLoadedTick] = useState(0);
  useEffect(() => {
    let cancelled = false;
    void loadAssessmentFile('simulations').then(() => {
      if (!cancelled) setLoadedTick((t) => t + 1);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-4 sm:space-y-6">
      <header className="space-y-1">
        <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-[var(--color-text)] theme-display">
          {labels.simulatorTitle}
        </h1>
        <p className="text-xs sm:text-sm text-[var(--color-text-secondary)]">
          <span className="sm:hidden">3 paket simulasi N5 berwaktu (4 bagian termasuk menyimak).</span>
          <span className="hidden sm:inline">
            3 paket simulasi berwaktu dengan 4 bagian terstruktur: Aksara &amp; Kosakata, Tata Bahasa,
            Membaca, dan Menyimak (audio rekaman + naskah).
          </span>
        </p>
      </header>

      {/* Required Non-Official Disclaimer (BR-019) */}
      <div className="p-3 sm:p-4 theme-banner-warning text-xs sm:text-sm flex items-start gap-2.5 sm:gap-3">
        <AlertCircle className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 mt-0.5" />
        <div className="space-y-0.5 sm:space-y-1">
          <div className="font-semibold">Pernyataan Penting</div>
          <p className="leading-relaxed">
            <span className="sm:hidden">
              Latihan orisinal berformat mirip JLPT N5 (bukan soal resmi JLPT). Audio menyimak memakai rekaman audio.
            </span>
            <span className="hidden sm:inline">
              Simulasi ini adalah latihan orisinal berformat mirip JLPT N5, bukan soal resmi JLPT dan
              tidak memprediksi kelulusan resmi. Bagian 聴解 (Menyimak) diputar dari rekaman audio
              dan dilengkapi opsi naskah.
            </span>
          </p>
        </div>
      </div>

      {/* 3 Simulations */}
      <div className="grid md:grid-cols-3 gap-3 sm:gap-4">
        {simulations.map((sim) => {
          const attempts = services.attempts.getAttemptsForAssessment(sim.contentKey);
          const best = attempts
            .filter((a) => a.scorePercent !== null)
            .reduce<number | null>(
              (max, a) => (max === null || (a.scorePercent ?? 0) > max ? a.scorePercent : max),
              null
            );
          const inProg = attempts.find((a) => a.status === 'in_progress');

          return (
            <div key={sim.contentKey} className="theme-card p-3.5 sm:p-5 flex flex-col justify-between gap-3 sm:gap-4">
              <div className="space-y-1.5 sm:space-y-2">
                <div className="flex items-center justify-between text-xs text-[var(--color-muted)]">
                  <span className="font-semibold text-[var(--color-primary)]">
                    {sim.contentKey}
                  </span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock className="w-3.5 h-3.5" />
                    {sim.suggestedMinutes ?? 50} menit
                  </span>
                </div>
                <h2 className="text-base sm:text-lg font-bold text-[var(--color-text)] theme-display">
                  {sim.title}
                </h2>
                <p className="text-xs text-[var(--color-text-secondary)] tabular-nums">
                  {sim.sections.length} bagian · {sim.questionIds.length} soal total
                </p>
                {best !== null && (
                  <p className="text-xs font-medium text-[var(--color-success)] tabular-nums">
                    Skor terbaik: {Math.round(best)}%
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <Link
                  to={`/simulator/${sim.contentKey}`}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 theme-btn-secondary text-xs font-medium"
                >
                  <FileCheck2 className="w-3.5 h-3.5" />
                  Detail &amp; Riwayat
                </Link>
                <Link
                  to={`/assessments/${sim.contentKey}/attempt`}
                  state={{ from: '/simulator' }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 theme-btn-primary text-xs font-medium"
                >
                  {inProg ? 'Lanjutkan Simulasi' : 'Mulai Simulasi'}
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
