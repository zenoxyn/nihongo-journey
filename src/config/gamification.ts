export const XP_CONFIG = {
  LESSON_COMPLETED: 20,
  LESSON_MASTERED: 30,
  EVALUATION_FIRST: 10,
  ASSESSMENT_DAY: 5,
  SIMULATION_SUBMITTED: 25,
  REVIEW_RATED: 1,
  REVIEW_DAILY_CAP: 50,
} as const;

export interface AchievementDefinition {
  key: string;
  title: string;
  description: string;
}

export const HIRAGANA_LESSON_IDS = [
  'LES-WS-002',
  'LES-WS-003',
  'LES-WS-004',
  'LES-WS-005',
  'LES-WS-006',
  'LES-WS-007',
  'LES-WS-008',
  'LES-WS-009',
  'LES-WS-010',
  'LES-WS-011',
  'LES-WS-012',
  'LES-WS-013',
  'LES-WS-014',
  'LES-WS-015',
] as const;

export const ACHIEVEMENT_DEFINITIONS: AchievementDefinition[] = [
  {
    key: 'first_lesson',
    title: 'Langkah Pertama',
    description: 'Menyelesaikan 1 lesson pertama di jalur belajar.',
  },
  {
    key: 'first_mastery',
    title: 'Penguasaan Awal',
    description: 'Mencapai status mastered pada 1 lesson.',
  },
  {
    key: 'streak_7',
    title: 'Konsisten 7 Hari',
    description: 'Mencapai streak belajar 7 hari berturut-turut.',
  },
  {
    key: 'hiragana_complete',
    title: 'Kuasai Hiragana',
    description: 'Menyelesaikan seluruh lesson hiragana (LES-WS-002 s.d. LES-WS-015).',
  },
  {
    key: 'reviews_100',
    title: 'Penghafal Tekun',
    description: 'Menyelesaikan 100 kali review kartu SRS.',
  },
  {
    key: 'first_simulation',
    title: 'Siap Ujian',
    description: 'Menyelesaikan 1 simulasi format JLPT N5.',
  },
];
