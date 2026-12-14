export type LevelCode = 'L0' | 'L1' | 'L2' | 'L3';

export type LessonArea =
  | 'writing_system'
  | 'vocabulary'
  | 'grammar'
  | 'kanji'
  | 'reading'
  | 'listening'
  | 'jlpt_preparation';

export type QuestionType =
  | 'multiple_choice'
  | 'true_false'
  | 'matching'
  | 'flashcard'
  | 'typing_answer'
  | 'fill_in_blank'
  | 'sentence_arrangement'
  | 'reading_comprehension'
  | 'listening_comprehension'
  | 'character_recognition'
  | 'vocabulary_recall'
  | 'reading';

export type AssessmentType =
  | 'lesson_practice'
  | 'lesson_evaluation'
  | 'module_exam'
  | 'practice_set'
  | 'simulation';

export type LessonBlockType =
  | 'objectives'
  | 'main_material'
  | 'explanation'
  | 'examples'
  | 'important_notes'
  | 'common_mistakes'
  | 'conjugation_table'
  | 'practice_set_links'
  | 'summary';

export interface LessonBlock {
  blockType: LessonBlockType;
  title: string;
  payload: unknown;
}

export interface LessonContentLink {
  targetType: 'kana' | 'vocabulary' | 'kanji' | 'grammar';
  targetId: string;
}

export interface ContentModule {
  contentKey: string;
  title: string;
  description: string | null;
  position: number;
  status: 'published';
  contentHash: string;
}

export interface ContentUnit {
  contentKey: string;
  moduleId: string;
  title: string;
  position: number;
  status: 'published';
  contentHash: string;
}

export interface Lesson {
  contentKey: string;
  unitId: string;
  area: LessonArea;
  title: string;
  description: string;
  sequence: number;
  levelCode: LevelCode;
  pathPosition: number;
  hasEvaluation: boolean;
  status: 'published';
  contentHash: string;
  blocks: LessonBlock[];
  contentLinks: LessonContentLink[];
  prerequisites: string[];
  sources: string[];
}

export interface VocabularyEntry {
  contentKey: string;
  word: string;
  kanjiForm: string | null;
  kana: string;
  romaji: string;
  meaningId: string;
  posCode: string;
  posLabel: string;
  verbGroup: '1' | '2' | '3' | null;
  category: string;
  levelCode: 'L1' | 'L2' | 'L3';
  exampleJp: string;
  exampleReading: string;
  exampleRomaji: string;
  exampleTranslationId: string;
  usageNote: string | null;
  reviewNote: string | null;
  searchText: string;
  status: 'published';
  contentHash: string;
  /** Pitch-accent nucleus index (0 = heiban); absent until a verified dataset is bundled. */
  pitchAccent?: number | null;
}

export interface KanjiExampleWord {
  word: string;
  reading: string;
  romaji: string;
  meaningId: string;
}

export interface KanjiExampleSentence {
  japanese: string;
  reading: string;
  romaji: string;
  translationId: string;
}

export interface KanjiEntry {
  contentKey: string;
  kanjiChar: string;
  meaningId: string;
  onyomi: string[];
  kunyomi: string[];
  onyomiRomaji: string[];
  kunyomiRomaji: string[];
  strokeCount: number;
  exampleWords: KanjiExampleWord[];
  exampleSentence: KanjiExampleSentence;
  usageNote: string | null;
  groupName: string;
  levelCode: string;
  reviewNote: string | null;
  searchText: string;
  status: 'published';
  contentHash: string;
}

export interface KanaCharacter {
  contentKey: string;
  kanaChar: string;
  script: 'hiragana' | 'katakana';
  romaji: string;
  groupType: 'basic' | 'dakuten' | 'handakuten' | 'yoon' | 'extended';
  rowKey: string;
  strokeCount: number | null;
  exampleWord: string | null;
  exampleRomaji: string | null;
  exampleMeaningId: string | null;
  notes: string | null;
  reviewNote: string | null;
  status: 'published';
  contentHash: string;
}

export interface GrammarPattern {
  contentKey: string;
  name: string;
  structure: string;
  functionText: string;
  levelCode: 'L1' | 'L2' | 'L3';
  explanation: string;
  usageText: string;
  notes: string | null;
  commonMistakes: string[];
  focusParticle: string | null;
  status: 'published';
  contentHash: string;
}

export interface GrammarExample {
  contentKey: string;
  grammarPatternId: string;
  position: number;
  exampleType: string;
  japanese: string;
  reading: string;
  romaji: string;
  translationId: string;
}

export interface Question {
  contentKey: string;
  lessonId: string | null;
  assessmentSectionId: string | null;
  passageId: string | null;
  questionType: QuestionType;
  prompt: string;
  options: unknown | null;
  context: unknown | null;
  difficulty: 'easy' | 'medium' | 'hard';
  category: string;
  isScorable: boolean;
  romajiIsContent: boolean;
  status: 'published' | 'review';
  contentHash: string;
  correctAnswer: unknown;
  acceptedAnswers: unknown[] | null;
  acceptedOrders: unknown[][] | null;
  explanation: string;
}

export interface AssessmentSection {
  contentKey: string;
  assessmentId: string;
  title: string;
  position: number;
  suggestedMinutes: number | null;
  questionIds?: string[];
}

export interface Assessment {
  contentKey: string;
  assessmentType: AssessmentType;
  lessonId: string | null;
  moduleId: string | null;
  title: string;
  instructions: string | null;
  disclaimer: string | null;
  scoringNote: string | null;
  suggestedPassingRatio: number | null;
  suggestedMinutes: number | null;
  difficulty: string | null;
  status: 'published';
  contentHash: string;
  sections: AssessmentSection[];
  questionIds: string[];
}

export interface PassageLine {
  speaker: string | null;
  japanese: string;
  reading: string;
  romaji: string;
  translationId: string;
}

export interface PassageVocabulary {
  word: string;
  reading: string;
  meaningId: string;
}

export interface Passage {
  contentKey: string;
  lessonId: string;
  kind: 'reading' | 'listening';
  passageType: string;
  title: string;
  levelCode: string;
  position: number;
  lines: PassageLine[];
  vocabulary: PassageVocabulary[];
  audioStatus: 'none' | 'script_only' | 'available';
  audioPath: string | null;
  ttsScript: unknown | null;
  status: 'published';
  contentHash: string;
}

export interface ContentSource {
  contentKey: string;
  title: string;
  usage: string;
  verificationStatus: 'unverified' | 'verified';
}

export interface ContentManifest {
  version: string;
  generatedAt: string;
  manifestHash: string;
  counts: {
    modules: number;
    units: number;
    lessons: number;
    lessonBlocks: number;
    lessonPrerequisites: number;
    vocabulary: number;
    kanji: number;
    kana: number;
    grammarPatterns: number;
    grammarExamples: number;
    questions: number;
    scorableQuestions: number;
    flashcardQuestions: number;
    romajiContentQuestions: number;
    readingPassages: number;
    listeningScripts: number;
    assessments: number;
    sources: number;
  };
  fileHashes: Record<string, string>;
}
