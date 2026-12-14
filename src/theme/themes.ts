export type AppThemeId = 'default' | 'rpg' | 'travel';
export type ThemeMode = 'light' | 'dark';

export const APP_THEME_IDS: readonly AppThemeId[] = ['default', 'rpg', 'travel'] as const;
export const THEME_MODES: readonly ThemeMode[] = ['light', 'dark'] as const;

export const THEME_STORAGE_KEY = 'nihongo-journey-theme';
export const THEME_MODE_STORAGE_KEY = 'nihongo-journey-theme-mode';

export interface ThemeConceptLabels {
  brandSubtitle: string;
  navDashboard: string;
  navCurriculum: string;
  navReview: string;
  navDictionary: string;
  navPractice: string;
  navSimulator: string;
  navProgress: string;
  navPersonalVocab: string;
  navSettings: string;
  dashboardEyebrow: string;
  curriculumTitle: string;
  curriculumSingular: string;
  moduleSingular: string;
  unitSingular: string;
  lessonSingular: string;
  practiceTitle: string;
  reviewTitle: string;
  assessmentSingular: string;
  simulatorTitle: string;
  achievementsTitle: string;
  historyTitle: string;
  personalVocabTitle: string;
  dictionaryTitle: string;
}

export interface ThemeDefinition {
  id: AppThemeId;
  name: string;
  tagline: string;
  description: string;
  swatches: [string, string, string, string];
  darkSwatches: [string, string, string, string];
  labels: ThemeConceptLabels;
}

/**
 * Shared menu & core learning labels remain consistent across all themes
 * so navigation stays familiar and unambiguous regardless of visual style.
 */
const BASE_MENU_LABELS = {
  navDashboard: 'Beranda',
  navCurriculum: 'Jalur Belajar',
  navReview: 'Review SRS',
  navDictionary: 'Kamus & Referensi',
  navPractice: 'Latihan',
  navSimulator: 'Simulasi N5',
  navProgress: 'Progres',
  navPersonalVocab: 'Kosakata Pribadi',
  navSettings: 'Pengaturan & Data',
  curriculumTitle: 'Jalur Belajar N5 (118 Lesson)',
  curriculumSingular: 'Jalur Belajar',
  moduleSingular: 'Modul',
  unitSingular: 'Unit',
  lessonSingular: 'Lesson',
  practiceTitle: 'Latihan Kategori & Evaluasi Modul',
  reviewTitle: 'Review Berkala (SRS)',
  assessmentSingular: 'Evaluasi',
  simulatorTitle: 'Simulator Ujian Format JLPT N5',
  achievementsTitle: 'Pencapaian',
  historyTitle: 'Riwayat Asesmen & Simulasi',
  personalVocabTitle: 'Kosakata Pribadi',
  dictionaryTitle: 'Kamus & Referensi N5',
};

export const THEME_DEFINITIONS: Record<AppThemeId, ThemeDefinition> = {
  default: {
    id: 'default',
    name: 'Washi Klasik',
    tagline: 'Kertas, Tinta, dan Fokus',
    description: 'Warm washi paper with indigo ink and vermillion accents.',
    swatches: ['#FBF7EF', '#FFFEF9', '#35398F', '#B7351A'],
    darkSwatches: ['#171410', '#211D18', '#A5ACEE', '#F0836B'],
    labels: {
      ...BASE_MENU_LABELS,
      brandSubtitle: 'Belajar Bahasa Jepang Mandiri',
      dashboardEyebrow: 'Dashboard Belajar N5',
    },
  },
  rpg: {
    id: 'rpg',
    name: 'RPG Adventure',
    tagline: 'Petualangan Nihongo N5',
    description: 'Turn your Japanese learning journey into an adventure.',
    swatches: ['#F5EEDB', '#FFFDF7', '#8C5E14', '#C74E38'],
    darkSwatches: ['#151D2D', '#202D42', '#D9AC55', '#C74E38'],
    labels: {
      ...BASE_MENU_LABELS,
      brandSubtitle: 'Chronicles of N5',
      dashboardEyebrow: 'Nihongo Adventure · N5 Realm',
    },
  },
  travel: {
    id: 'travel',
    name: 'Japanese Travel Journal',
    tagline: 'The Art of Getting Lost.',
    description: 'Explore Japanese through a beautifully crafted travel journal.',
    swatches: ['#F3EFE4', '#263D32', '#C74E38', '#D8CBB1'],
    darkSwatches: ['#141A17', '#1D2622', '#6FB38D', '#E06B53'],
    labels: {
      ...BASE_MENU_LABELS,
      brandSubtitle: 'The Art of Getting Lost.',
      dashboardEyebrow: 'Nihongo Journey — The Art of Getting Lost.',
    },
  },
};

export const THEME_LIST: ThemeDefinition[] = [
  THEME_DEFINITIONS.default,
  THEME_DEFINITIONS.rpg,
  THEME_DEFINITIONS.travel,
];

export function isValidAppThemeId(value: unknown): value is AppThemeId {
  return value === 'default' || value === 'rpg' || value === 'travel';
}

export function parseAppThemeId(raw: unknown): AppThemeId {
  if (typeof raw !== 'string') return 'default';
  const trimmed = raw.trim().toLowerCase();
  return isValidAppThemeId(trimmed) ? trimmed : 'default';
}

export function isValidThemeMode(value: unknown): value is ThemeMode {
  return value === 'light' || value === 'dark';
}

export function parseThemeMode(raw: unknown): ThemeMode {
  if (typeof raw !== 'string') return 'light';
  const trimmed = raw.trim().toLowerCase();
  return isValidThemeMode(trimmed) ? trimmed : 'light';
}
