import { z } from 'zod';

export const LevelCodeSchema = z.enum(['L0', 'L1', 'L2', 'L3']);

export const LessonAreaSchema = z.enum([
  'writing_system',
  'vocabulary',
  'grammar',
  'kanji',
  'reading',
  'listening',
  'jlpt_preparation',
]);

export const QuestionTypeSchema = z.enum([
  'multiple_choice',
  'true_false',
  'matching',
  'flashcard',
  'typing_answer',
  'fill_in_blank',
  'sentence_arrangement',
  'reading_comprehension',
  'listening_comprehension',
  'character_recognition',
  'vocabulary_recall',
  'reading',
]);

export const AssessmentTypeSchema = z.enum([
  'lesson_practice',
  'lesson_evaluation',
  'module_exam',
  'practice_set',
  'simulation',
]);

export const LessonBlockTypeSchema = z.enum([
  'objectives',
  'main_material',
  'explanation',
  'examples',
  'important_notes',
  'common_mistakes',
  'conjugation_table',
  'practice_set_links',
  'summary',
]);

export const LessonBlockSchema = z.object({
  blockType: LessonBlockTypeSchema,
  title: z.string().min(1),
  payload: z.unknown(),
});

export const LessonContentLinkSchema = z.object({
  targetType: z.enum(['kana', 'vocabulary', 'kanji', 'grammar']),
  targetId: z.string().min(1),
});

export const ContentModuleSchema = z.object({
  contentKey: z.string().min(1),
  title: z.string().min(1),
  description: z.string().nullable(),
  position: z.number().int().positive(),
  status: z.literal('published'),
  contentHash: z.string().min(1),
});

export const ContentUnitSchema = z.object({
  contentKey: z.string().min(1),
  moduleId: z.string().min(1),
  title: z.string().min(1),
  position: z.number().int().positive(),
  status: z.literal('published'),
  contentHash: z.string().min(1),
});

export const LessonSchema = z.object({
  contentKey: z.string().min(1),
  unitId: z.string().min(1),
  area: LessonAreaSchema,
  title: z.string().min(1),
  description: z.string().min(1),
  sequence: z.number().int().positive(),
  levelCode: LevelCodeSchema,
  pathPosition: z.number().int().positive(),
  hasEvaluation: z.boolean(),
  status: z.literal('published'),
  contentHash: z.string().min(1),
  blocks: z.array(LessonBlockSchema).min(1),
  contentLinks: z.array(LessonContentLinkSchema),
  prerequisites: z.array(z.string()),
  sources: z.array(z.string()),
});

export const VocabularyEntrySchema = z.object({
  contentKey: z.string().min(1),
  word: z.string().min(1),
  kanjiForm: z.string().nullable(),
  kana: z.string().min(1),
  romaji: z.string().min(1),
  meaningId: z.string().min(1),
  posCode: z.string().min(1),
  posLabel: z.string().min(1),
  verbGroup: z.enum(['1', '2', '3']).nullable(),
  category: z.string().min(1),
  levelCode: z.enum(['L1', 'L2', 'L3']),
  exampleJp: z.string().min(1),
  exampleReading: z.string().min(1),
  exampleRomaji: z.string().min(1),
  exampleTranslationId: z.string().min(1),
  usageNote: z.string().nullable(),
  reviewNote: z.string().nullable(),
  searchText: z.string().min(1),
  status: z.literal('published'),
  contentHash: z.string().min(1),
  // Pitch-accent nucleus index (0 = heiban). Optional: no verified-license
  // accent dataset is bundled yet (waiver D-01), so entries omit it.
  pitchAccent: z.number().int().min(0).nullable().optional(),
});

export const KanjiEntrySchema = z.object({
  contentKey: z.string().min(1),
  kanjiChar: z.string().min(1),
  meaningId: z.string().min(1),
  onyomi: z.array(z.string()),
  kunyomi: z.array(z.string()),
  onyomiRomaji: z.array(z.string()),
  kunyomiRomaji: z.array(z.string()),
  strokeCount: z.number().int().positive(),
  exampleWords: z.array(
    z.object({
      word: z.string().min(1),
      reading: z.string().min(1),
      romaji: z.string().min(1),
      meaningId: z.string().min(1),
    })
  ),
  exampleSentence: z.object({
    japanese: z.string().min(1),
    reading: z.string().min(1),
    romaji: z.string().min(1),
    translationId: z.string().min(1),
  }),
  usageNote: z.string().nullable(),
  groupName: z.string().min(1),
  levelCode: z.string().min(1),
  reviewNote: z.string().nullable(),
  searchText: z.string().min(1),
  status: z.literal('published'),
  contentHash: z.string().min(1),
});

export const KanaCharacterSchema = z.object({
  contentKey: z.string().min(1),
  kanaChar: z.string().min(1),
  script: z.enum(['hiragana', 'katakana']),
  romaji: z.string().min(1),
  groupType: z.enum(['basic', 'dakuten', 'handakuten', 'yoon', 'extended']),
  rowKey: z.string().min(1),
  strokeCount: z.number().int().positive().nullable(),
  exampleWord: z.string().nullable(),
  exampleRomaji: z.string().nullable(),
  exampleMeaningId: z.string().nullable(),
  notes: z.string().nullable(),
  reviewNote: z.string().nullable(),
  status: z.literal('published'),
  contentHash: z.string().min(1),
});

export const GrammarPatternSchema = z.object({
  contentKey: z.string().min(1),
  name: z.string().min(1),
  structure: z.string().min(1),
  functionText: z.string().min(1),
  levelCode: z.enum(['L1', 'L2', 'L3']),
  explanation: z.string().min(1),
  usageText: z.string().min(1),
  notes: z.string().nullable(),
  commonMistakes: z.array(z.string()),
  focusParticle: z.string().nullable(),
  status: z.literal('published'),
  contentHash: z.string().min(1),
});

export const GrammarExampleSchema = z.object({
  contentKey: z.string().min(1),
  grammarPatternId: z.string().min(1),
  position: z.number().int().positive(),
  exampleType: z.string().min(1),
  japanese: z.string().min(1),
  reading: z.string().min(1),
  romaji: z.string().min(1),
  translationId: z.string().min(1),
});

export const QuestionSchema = z.object({
  contentKey: z.string().min(1),
  lessonId: z.string().nullable(),
  assessmentSectionId: z.string().nullable(),
  passageId: z.string().nullable(),
  questionType: QuestionTypeSchema,
  prompt: z.string().min(1),
  options: z.unknown().nullable(),
  context: z.unknown().nullable(),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  category: z.string().min(1),
  isScorable: z.boolean(),
  romajiIsContent: z.boolean(),
  status: z.enum(['published', 'review']),
  contentHash: z.string().min(1),
  correctAnswer: z.unknown(),
  acceptedAnswers: z.array(z.unknown()).nullable(),
  acceptedOrders: z.array(z.array(z.unknown())).nullable(),
  explanation: z.string().min(1),
});

export const AssessmentSectionSchema = z.object({
  contentKey: z.string().min(1),
  assessmentId: z.string().min(1),
  title: z.string().min(1),
  position: z.number().int().positive(),
  suggestedMinutes: z.number().int().positive().nullable(),
  questionIds: z.array(z.string()).optional(),
});

export const AssessmentSchema = z.object({
  contentKey: z.string().min(1),
  assessmentType: AssessmentTypeSchema,
  lessonId: z.string().nullable(),
  moduleId: z.string().nullable(),
  title: z.string().min(1),
  instructions: z.string().nullable(),
  disclaimer: z.string().nullable(),
  scoringNote: z.string().nullable(),
  suggestedPassingRatio: z.number().nullable(),
  suggestedMinutes: z.number().int().positive().nullable(),
  difficulty: z.string().nullable(),
  status: z.literal('published'),
  contentHash: z.string().min(1),
  sections: z.array(AssessmentSectionSchema),
  questionIds: z.array(z.string()),
});

export const PassageSchema = z.object({
  contentKey: z.string().min(1),
  lessonId: z.string().min(1),
  kind: z.enum(['reading', 'listening']),
  passageType: z.string().min(1),
  title: z.string().min(1),
  levelCode: z.string().min(1),
  position: z.number().int().positive(),
  lines: z.array(
    z.object({
      speaker: z.string().nullable(),
      japanese: z.string().min(1),
      reading: z.string().min(1),
      romaji: z.string().min(1),
      translationId: z.string().min(1),
    })
  ),
  vocabulary: z.array(
    z.object({
      word: z.string().min(1),
      reading: z.string().min(1),
      meaningId: z.string().min(1),
    })
  ),
  audioStatus: z.enum(['none', 'script_only', 'available']),
  audioPath: z.string().nullable(),
  ttsScript: z.unknown().nullable(),
  status: z.literal('published'),
  contentHash: z.string().min(1),
});

export const ContentSourceSchema = z.object({
  contentKey: z.string().min(1),
  title: z.string().min(1),
  usage: z.string().min(1),
  verificationStatus: z.enum(['unverified', 'verified']),
});
