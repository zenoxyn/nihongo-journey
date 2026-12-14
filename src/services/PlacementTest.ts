/**
 * Tes Penempatan (F3) — logika murni seleksi soal & penilaian.
 *
 * Tes memakai 40 soal stratifikasi per modul (MOD-001..MOD-005):
 * 3 easy + 3 medium + 2 hard dari pool soal choice-type milik modul
 * (module ditentukan dari lessonId soal). Ambang "bisa dilewati" per modul
 * adalah 75% — modul di bawahnya adalah rekomendasi titik mulai.
 * Modul persiapan ujian (MOD-006) tidak dites; bila semua modul lolos,
 * rekomendasinya adalah MOD-006 (simulasi).
 *
 * Stratifikasi difficulty bersifat best-effort: bila pool sebuah modul tidak
 * memiliki cukup soal choice medium/hard, kuota tier yang kosong di-backfill
 * dari tier lain milik modul yang sama sampai 8 soal (atau habis). Dalam
 * praktiknya pool MOD-001 hanya berisi soal easy, jadi sesi MOD-001
 * terisi dari backfill easy tersebut, bukan 3/3/2 yang ketat.
 */

export const PLACEMENT_MODULE_IDS = ['MOD-001', 'MOD-002', 'MOD-003', 'MOD-004', 'MOD-005'] as const;

export const PLACEMENT_SKIP_THRESHOLD_PERCENT = 75;

const PLACEMENT_TYPES = new Set([
  'multiple_choice',
  'fill_in_blank',
  'character_recognition',
  'vocabulary_recall',
  'reading',
  'reading_comprehension',
  'listening_comprehension',
  'true_false',
]);

const PER_MODULE_PLAN = { easy: 3, medium: 3, hard: 2 } as const;

export interface PlacementQuestionLike {
  contentKey: string;
  questionType: string;
  difficulty: string;
  lessonId: string | null;
}

export interface PlacementSlotQuestion<Q> {
  moduleId: string;
  question: Q;
}

function defaultShuffle<T>(arr: readonly T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = out[i]!;
    out[i] = out[j]!;
    out[j] = tmp;
  }
  return out;
}

/**
 * Bangun urutan soal placement dari pool registry. `moduleOfLesson`
 * memetakan lessonId → moduleId (null bila tidak diketahui).
 */
export function buildPlacementSession<Q extends PlacementQuestionLike>(
  pool: readonly Q[],
  moduleOfLesson: (lessonId: string) => string | null,
  shuffle: <U>(arr: readonly U[]) => U[] = defaultShuffle
): Array<PlacementSlotQuestion<Q>> {
  const eligible = pool.filter(
    (q) =>
      q.lessonId !== null &&
      PLACEMENT_TYPES.has(q.questionType) &&
      (PLACEMENT_MODULE_IDS as readonly string[]).includes(moduleOfLesson(q.lessonId) ?? '')
  );

  const result: Array<PlacementSlotQuestion<Q>> = [];
  for (const moduleId of PLACEMENT_MODULE_IDS) {
    const inModule = eligible.filter((q) => moduleOfLesson(q.lessonId!) === moduleId);
    const picked: Q[] = [];
    const used = new Set<string>();
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      const group = shuffle(inModule.filter((q) => q.difficulty === difficulty));
      for (const q of group) {
        if (picked.filter((p) => p.difficulty === difficulty).length >= PER_MODULE_PLAN[difficulty]) break;
        if (!used.has(q.contentKey)) {
          picked.push(q);
          used.add(q.contentKey);
        }
      }
    }
    if (picked.length < 8) {
      const rest = shuffle(inModule.filter((q) => !used.has(q.contentKey)));
      for (const q of rest) {
        if (picked.length >= 8) break;
        picked.push(q);
        used.add(q.contentKey);
      }
    }
    for (const q of shuffle(picked)) result.push({ moduleId, question: q });
  }
  return result;
}

export interface PlacementModuleResult {
  moduleId: string;
  total: number;
  correct: number;
  percent: number;
  eligibleToSkip: boolean;
}

export interface PlacementOutcome {
  results: PlacementModuleResult[];
  recommendedModuleId: string;
  allPassed: boolean;
}

/**
 * Nilai jawaban placement per modul (urutan hasil mengikuti
 * PLACEMENT_MODULE_IDS). Rekomendasi = modul pertama di bawah ambang;
 * semua lolos → 'MOD-006'.
 */
export function scorePlacement(
  answers: readonly { moduleId: string; correct: boolean }[]
): PlacementOutcome {
  const results: PlacementModuleResult[] = PLACEMENT_MODULE_IDS.map((moduleId) => {
    const own = answers.filter((a) => a.moduleId === moduleId);
    const correct = own.filter((a) => a.correct).length;
    const percent = own.length > 0 ? Math.round((correct / own.length) * 100) : 0;
    return {
      moduleId,
      total: own.length,
      correct,
      percent,
      eligibleToSkip: own.length >= 4 && percent >= PLACEMENT_SKIP_THRESHOLD_PERCENT,
    };
  });
  const firstBelow = results.find((r) => !r.eligibleToSkip);
  return {
    results,
    recommendedModuleId: firstBelow ? firstBelow.moduleId : 'MOD-006',
    allPassed: !firstBelow,
  };
}
