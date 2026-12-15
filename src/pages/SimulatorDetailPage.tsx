import { ArrowLeft, ArrowRight, Clock, Info, Volume2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import {
  ALL_QUESTION_MODULE_IDS,
  getAssessmentById,
  loadAssessmentById,
  loadPassages,
  loadQuestionsForModules,
} from '@/src/content/contentRegistry';
import { useApp } from '@/src/context/AppContext';
import { useTheme } from '@/src/theme';

function attemptStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    in_progress: 'Sedang berlangsung',
    completed: 'Selesai',
    submitted: 'Terkirim',
    expired: 'Kedaluwarsa',
    abandoned: 'Ditinggalkan',
  };
  return labels[status] ?? status;
}

export default function SimulatorDetailPage() {
  const { simulationId = '' } = useParams();
  const { services, revision } = useApp();
  void revision;
  const { labels } = useTheme();

  // Simulations now draw questions from several modules (MOD-003 grammar,
  // MOD-005 reading/listening, MOD-006 JLPT), while the attempt loader only
  // loads the assessment's own module (MOD-006) and AttemptService refuses
  // to start with unresolved questions. Preload every question module and
  // the passages here so "Mulai Simulasi" can resolve all questionIds.
  const [questionsReady, setQuestionsReady] = useState(false);
  const [strictTimer, setStrictTimer] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void Promise.allSettled([
      loadQuestionsForModules([...ALL_QUESTION_MODULE_IDS]),
      loadPassages(),
      loadAssessmentById(simulationId),
    ]).then(() => {
      if (!cancelled) setQuestionsReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [simulationId]);

  const sim = getAssessmentById(simulationId);
  if (!sim && !questionsReady) {
    return (
      <div className="theme-card p-8 text-center text-sm text-[var(--color-muted)]">
        Memuat simulasi...
      </div>
    );
  }
  if (!sim || sim.assessmentType !== 'simulation') {
    return (
      <div className="theme-card p-6 space-y-3">
        <h1 className="text-xl font-semibold text-[var(--color-text)] theme-display">
          Simulasi tidak ditemukan
        </h1>
        <Link to="/simulator" className="text-sm text-[var(--color-primary)] hover:underline">
          ← Kembali ke {labels.navSimulator}
        </Link>
      </div>
    );
  }

  const attempts = services.attempts.getAttemptsForAssessment(sim.contentKey);
  const inProg = attempts.find((a) => a.status === 'in_progress');
  const latestFinalAttempt = attempts.find(
    (a) =>
      (a.status === 'submitted' || a.status === 'expired') &&
      a.sectionScores !== null &&
      sim.sections.length > 0,
  );

  return (
    <div className="space-y-4 sm:space-y-6 max-w-3xl">
      <Link
        to="/simulator"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Kembali ke Daftar {labels.navSimulator}
      </Link>

      <header className="theme-card p-3.5 sm:p-6 space-y-3 sm:space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4">
          <div className="space-y-1 min-w-0">
            <h1 className="text-lg sm:text-2xl font-bold text-[var(--color-text)] theme-display">
              {sim.title}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--color-text-secondary)]">{sim.instructions}</p>
          </div>
          {questionsReady ? (
            <Link
              to={`/assessments/${sim.contentKey}/attempt${strictTimer ? '?strict=1' : ''}`}
              state={{ from: `/simulator/${sim.contentKey}` }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 theme-btn-primary text-sm font-medium whitespace-nowrap shrink-0"
            >
              {inProg ? 'Lanjutkan Simulasi' : 'Mulai Simulasi'}
              <ArrowRight className="w-4 h-4" />
            </Link>
          ) : (
            <button
              type="button"
              disabled
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 theme-btn-secondary text-sm font-medium whitespace-nowrap shrink-0 opacity-60"
            >
              Memuat soal…
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--color-text-secondary)] tabular-nums pt-2 border-t theme-divider">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-[var(--color-primary)]" />
            Batas waktu: {sim.suggestedMinutes ?? 50} menit
          </span>
          <span>Total: {sim.questionIds.length} soal</span>
        </div>

        <label className="flex items-center gap-2.5 text-xs sm:text-sm text-[var(--color-text-secondary)] cursor-pointer pt-3 border-t theme-divider">
          <input
            type="checkbox"
            data-testid="strict-timer-toggle"
            checked={strictTimer}
            onChange={(e) => setStrictTimer(e.target.checked)}
            className="accent-[var(--color-primary)]"
          />
          <span>
            Mode timer ketat per bagian — waktu tiap bagian dihitung mundur dan bagian terkunci
            saat habis (seperti ujian sungguhan).
          </span>
        </label>

        {sim.disclaimer && (
          <div className="p-3 theme-banner-warning text-xs flex items-start gap-2">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{sim.disclaimer}</span>
          </div>
        )}
        <div className="p-3 theme-card-subtle text-xs text-[var(--color-text-secondary)] flex items-center gap-2">
          <Volume2 className="w-4 h-4 text-[var(--color-primary)] shrink-0" />
          <span>
            Latihan menyimak diputar lewat audio rekaman; bila file gagal dimuat, otomatis
            beralih ke Text-to-Speech bawaan browser (disertai opsi tampilkan naskah).
          </span>
        </div>
      </header>

      <section className="theme-card p-4 sm:p-6 space-y-3">
        <h2 className="text-base font-semibold text-[var(--color-text)] theme-display">
          Struktur 4 Bagian
        </h2>
        <div className="theme-divide">
          {sim.sections.map((sec) => (
            <div
              key={sec.contentKey}
              className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-3"
            >
              <div className="min-w-0">
                <div className="text-sm font-medium text-[var(--color-text)]">
                  Bagian {sec.position}: {sec.title}
                </div>
              </div>
              <div className="text-xs text-[var(--color-muted)] tabular-nums whitespace-nowrap">
                {sec.questionIds?.length ?? 0} soal · ±{sec.suggestedMinutes ?? 10} menit
              </div>
            </div>
          ))}
        </div>
      </section>

      {attempts.length > 0 && (
        <section className="theme-card p-4 sm:p-6 space-y-3">
          <h2 className="text-base font-semibold text-[var(--color-text)] theme-display">
            Riwayat Pengerjaan
          </h2>
          <div className="theme-divide">
            {attempts.map((a) => (
              <Link
                key={a.id}
                to={`/attempts/${a.id}`}
                state={{ from: `/simulator/${sim.contentKey}` }}
                className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-3 text-sm text-[var(--color-text)] hover:text-[var(--color-primary)]"
              >
                <div>
                  <div className="font-medium capitalize">{attemptStatusLabel(a.status)}</div>
                  <div className="text-xs text-[var(--color-muted)] tabular-nums">
                    {new Date(a.startedAt).toLocaleString('id-ID')}
                  </div>
                  {latestFinalAttempt && a.id === latestFinalAttempt.id && (
                    <div
                      data-testid="attempt-section-summary"
                      className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-[var(--color-text-secondary)] tabular-nums"
                    >
                      {sim.sections.map((sec) => (
                        <span key={sec.contentKey}>
                          {sec.title}:{' '}
                          {Math.round(latestFinalAttempt.sectionScores?.[sec.contentKey] ?? 0)}%
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="font-semibold tabular-nums">
                  {a.scorePercent !== null ? `${Math.round(a.scorePercent)}%` : 'Sedang berjalan →'}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
