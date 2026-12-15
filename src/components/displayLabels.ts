// Human-readable display labels for internal codes/enums.
// Pages must render these instead of raw content codes (MOD-001, L1, easy, ...).
// URLs and stored IDs keep using the raw codes; only visible text changes.

const LEVEL_LABELS: Record<string, string> = {
  L1: 'Dasar',
  L2: 'Menengah',
  L3: 'Lanjutan',
};

export function levelLabel(code: string): string {
  return LEVEL_LABELS[code] ?? code;
}

const DIFFICULTY_LABELS: Record<string, string> = {
  easy: 'Mudah',
  medium: 'Sedang',
  hard: 'Sulit',
};

export function difficultyLabel(difficulty: string): string {
  return DIFFICULTY_LABELS[difficulty] ?? difficulty;
}

const ASSESSMENT_TYPE_LABELS: Record<string, string> = {
  lesson_practice: 'Latihan Pelajaran',
  lesson_evaluation: 'Evaluasi Pelajaran',
  module_exam: 'Evaluasi Modul',
  practice_set: 'Set Latihan',
  simulation: 'Simulasi N5',
};

export function assessmentTypeLabel(type: string): string {
  return ASSESSMENT_TYPE_LABELS[type] ?? type;
}

const SKILL_GROUP_LABELS: Record<string, string> = {
  Grammar: 'Tata Bahasa',
  Listening: 'Mendengarkan',
  Reading: 'Membaca',
};

export function skillGroupLabel(group: string): string {
  return SKILL_GROUP_LABELS[group] ?? group;
}

/** Replace legacy internal codes in previously saved personal-vocab notes at render time. */
export function sanitizeLegacyNoteText(text: string): string {
  return text
    .replace(/Lesson\s+LES-[A-Z]+-\d+/g, 'Pelajaran')
    .replace(/Grammar\s+GRA-\d+/g, 'Tata Bahasa');
}
