import modulesJson from '../data/curriculum/modules.json';
import pathJson from '../data/curriculum/path.json';
import unitsJson from '../data/curriculum/units.json';
import exm01Json from '../data/datasets/examinations/exm-module-01.json';
import exm02Json from '../data/datasets/examinations/exm-module-02.json';
import exm03Json from '../data/datasets/examinations/exm-module-03.json';
import exm04Json from '../data/datasets/examinations/exm-module-04.json';
import exm05Json from '../data/datasets/examinations/exm-module-05.json';
import lessonPracticeEvalJson from '../data/datasets/examinations/lesson-practice-eval.json';
import practiceSetsJson from '../data/datasets/examinations/practice-sets.json';
import simulationsJson from '../data/datasets/examinations/simulations-n5.json';
import grammarExamplesJson from '../data/datasets/grammar/grammar-examples.json';
import grammarPatternsJson from '../data/datasets/grammar/grammar-patterns.json';
import kanjiJson from '../data/datasets/kanji/kanji.json';
import vocabularyJson from '../data/datasets/vocabulary/vocabulary.json';
import hiraganaJson from '../data/datasets/writing-system/hiragana.json';
import katakanaJson from '../data/datasets/writing-system/katakana.json';
import { ALL_LESSONS } from '../data/lessons-index';
import manifestJson from '../data/manifest.json';
import sourceListJson from '../data/references/source-list.json';
import type {
  Assessment,
  ContentManifest,
  ContentModule,
  ContentSource,
  ContentUnit,
  GrammarExample,
  GrammarPattern,
  KanaCharacter,
  KanjiEntry,
  Lesson,
  Passage,
  Question,
  VocabularyEntry,
} from '@/src/types/content';

export const contentManifest = manifestJson as ContentManifest;
export const contentModules = modulesJson as unknown as ContentModule[];
export const contentUnits = unitsJson as unknown as ContentUnit[];
export const globalLessonPath = pathJson as unknown as string[];
export const lessons = ALL_LESSONS;

export const hiraganaList = hiraganaJson as unknown as KanaCharacter[];
export const katakanaList = katakanaJson as unknown as KanaCharacter[];
export const kanaList: KanaCharacter[] = [...hiraganaList, ...katakanaList];

export const vocabularyList = vocabularyJson as unknown as VocabularyEntry[];
export const kanjiList = kanjiJson as unknown as KanjiEntry[];
export const grammarPatterns = grammarPatternsJson as unknown as GrammarPattern[];
export const grammarExamples = grammarExamplesJson as unknown as GrammarExample[];

// Questions & passages are lazy-loaded per module (see loaders below) so
// they stay out of the main bundle chunk. These arrays are mutated in place
// by the loaders; importers holding the reference see newly registered items.
export const readingPassages: Passage[] = [];
export const listeningScripts: Passage[] = [];
export const passages: Passage[] = [];

export const questions: Question[] = [];

export const moduleExams: Assessment[] = [
  ...(exm01Json as unknown as Assessment[]),
  ...(exm02Json as unknown as Assessment[]),
  ...(exm03Json as unknown as Assessment[]),
  ...(exm04Json as unknown as Assessment[]),
  ...(exm05Json as unknown as Assessment[]),
];
export const practiceSets = practiceSetsJson as unknown as Assessment[];
export const simulations = simulationsJson as unknown as Assessment[];
export const lessonPracticeEval = lessonPracticeEvalJson as unknown as Assessment[];
export const assessments: Assessment[] = [
  ...moduleExams,
  ...practiceSets,
  ...simulations,
  ...lessonPracticeEval,
];

export const contentSources = sourceListJson as unknown as ContentSource[];

const moduleByIdMap = new Map(contentModules.map((m) => [m.contentKey, m]));
const unitByIdMap = new Map(contentUnits.map((u) => [u.contentKey, u]));
const lessonByIdMap = new Map(lessons.map((l) => [l.contentKey, l]));
const vocabByIdMap = new Map(vocabularyList.map((v) => [v.contentKey, v]));
const kanjiByIdMap = new Map(kanjiList.map((k) => [k.contentKey, k]));
const kanaByIdMap = new Map(kanaList.map((k) => [k.contentKey, k]));
const grammarByIdMap = new Map(grammarPatterns.map((g) => [g.contentKey, g]));
const passageByIdMap = new Map<string, Passage>();
const questionByIdMap = new Map<string, Question>();
const assessmentByIdMap = new Map(assessments.map((a) => [a.contentKey, a]));
const sourceByIdMap = new Map(contentSources.map((s) => [s.contentKey, s]));

// ---------------------------------------------------------------------------
// Lazy question/passage loading
//
// Question datasets (questions-module-0N.json) and passage datasets
// (reading-passages.json / listening-scripts.json) are intentionally NOT
// statically imported: Vite emits each literal dynamic import() below as a
// separate lazy chunk. Assessments and lesson bodies remain eager.
//
// Registration is in-place and idempotent: an item whose contentKey is
// already registered is skipped, so concurrent/duplicate loads never
// duplicate entries in the exported arrays.
// ---------------------------------------------------------------------------

export const ALL_QUESTION_MODULE_IDS = [
  'MOD-001',
  'MOD-002',
  'MOD-003',
  'MOD-004',
  'MOD-005',
  'MOD-006',
] as const;

type JsonImportOptions = { with: { type: 'json' } };

/**
 * Import a JSON dataset as a list.
 *
 * Dual-environment import: Vite/tsx happily import JSON without an import
 * attribute, but native Node ESM requires `{ with: { type: 'json' } }`
 * (ERR_IMPORT_ATTRIBUTE_MISSING). Try the plain form first (the Vite build
 * path), then retry with the JSON import attribute (native Node path).
 */
async function importJsonList<T>(
  load: (options?: JsonImportOptions) => Promise<unknown>
): Promise<T[]> {
  const attempts: Array<JsonImportOptions | undefined> = [
    undefined,
    { with: { type: 'json' } },
  ];
  let lastError: unknown = null;
  for (const options of attempts) {
    try {
      const mod = await load(options);
      const list = (mod as { default?: unknown } | null)?.default ?? mod;
      return Array.isArray(list) ? (list as T[]) : [];
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error('Gagal memuat file data soal.');
}

function registerQuestion(question: Question): void {
  if (!question?.contentKey || questionByIdMap.has(question.contentKey)) return;
  questionByIdMap.set(question.contentKey, question);
  questions.push(question);
}

function registerPassage(passage: Passage, bucket: 'reading' | 'listening'): void {
  if (!passage?.contentKey || passageByIdMap.has(passage.contentKey)) return;
  passageByIdMap.set(passage.contentKey, passage);
  passages.push(passage);
  if (bucket === 'reading') readingPassages.push(passage);
  else listeningScripts.push(passage);
}

function importQuestionModuleJson(
  moduleId: string,
  options?: JsonImportOptions
): Promise<unknown> {
  switch (moduleId) {
    case 'MOD-001':
      return import('../data/datasets/questions/questions-module-01.json', options as never);
    case 'MOD-002':
      return import('../data/datasets/questions/questions-module-02.json', options as never);
    case 'MOD-003':
      return import('../data/datasets/questions/questions-module-03.json', options as never);
    case 'MOD-004':
      return import('../data/datasets/questions/questions-module-04.json', options as never);
    case 'MOD-005':
      return import('../data/datasets/questions/questions-module-05.json', options as never);
    case 'MOD-006':
      return import('../data/datasets/questions/questions-module-06.json', options as never);
    default:
      return Promise.resolve([]);
  }
}

function importPassagesJson(
  bucket: 'reading' | 'listening',
  options?: JsonImportOptions
): Promise<unknown> {
  return bucket === 'reading'
    ? import('../data/datasets/questions/reading-passages.json', options as never)
    : import('../data/datasets/questions/listening-scripts.json', options as never);
}

const questionModuleLoadPromises = new Map<string, Promise<void>>();

function loadQuestionsForModule(moduleId: string): Promise<void> {
  const existing = questionModuleLoadPromises.get(moduleId);
  if (existing) return existing;

  const promise = (async () => {
    const list = await importJsonList<Question>((options) =>
      importQuestionModuleJson(moduleId, options)
    );
    for (const question of list) registerQuestion(question);
  })();
  questionModuleLoadPromises.set(moduleId, promise);
  // Evict a failed load so a later call can retry instead of caching the error.
  promise.catch(() => {
    if (questionModuleLoadPromises.get(moduleId) === promise) {
      questionModuleLoadPromises.delete(moduleId);
    }
  });
  return promise;
}

/** Idempotently load question datasets for the given modules (concurrent-safe). */
export function loadQuestionsForModules(moduleIds: string[]): Promise<void> {
  const unique = Array.from(new Set(moduleIds.filter(Boolean)));
  return Promise.all(unique.map((id) => loadQuestionsForModule(id))).then(() => undefined);
}

let passagesLoadPromise: Promise<void> | null = null;

/** Idempotently load reading passages + listening scripts (concurrent-safe). */
export function loadPassages(): Promise<void> {
  if (passagesLoadPromise) return passagesLoadPromise;

  const promise = (async () => {
    const [reading, listening] = await Promise.all([
      importJsonList<Passage>((options) => importPassagesJson('reading', options)),
      importJsonList<Passage>((options) => importPassagesJson('listening', options)),
    ]);
    for (const passage of reading) registerPassage(passage, 'reading');
    for (const passage of listening) registerPassage(passage, 'listening');
  })();
  passagesLoadPromise = promise;
  promise.catch(() => {
    if (passagesLoadPromise === promise) passagesLoadPromise = null;
  });
  return promise;
}

function resolveAssessmentModuleIds(
  assessment: Pick<Assessment, 'assessmentType' | 'moduleId' | 'lessonId'>
): string[] {
  // Simulations draw questions across modules (their moduleId is only the
  // nominal home module), so they always need every question dataset.
  if (assessment.assessmentType === 'simulation') return [...ALL_QUESTION_MODULE_IDS];
  if (assessment.moduleId) return [assessment.moduleId];
  if (assessment.lessonId) {
    const lesson = getLessonById(assessment.lessonId);
    const mod = lesson ? getModuleForLesson(lesson) : undefined;
    if (mod) return [mod.contentKey];
  }
  // No module/lesson anchor (e.g. a simulation or a mixed practice set
  // without moduleId): its questions may span any module, so load them all.
  return [...ALL_QUESTION_MODULE_IDS];
}

/**
 * Load every question dataset an assessment needs, plus passages when any
 * of its questions references a passage. Callers must await this before
 * AttemptService.startOrResume (which resolves questions synchronously).
 */
export async function loadQuestionsForAssessment(assessment: Assessment): Promise<void> {
  await loadQuestionsForModules(resolveAssessmentModuleIds(assessment));
  const needsPassages = assessment.questionIds.some(
    (id) => getQuestionById(id)?.passageId
  );
  if (needsPassages) await loadPassages();
}

/** Load the question dataset for a lesson's module (e.g. its flashcards). */
export async function loadQuestionsForLesson(lessonId: string): Promise<void> {
  const lesson = getLessonById(lessonId);
  if (!lesson) return;
  const mod = getModuleForLesson(lesson);
  if (mod) await loadQuestionsForModules([mod.contentKey]);
}

export function getModuleById(id: string): ContentModule | undefined {
  return moduleByIdMap.get(id);
}

export function getUnitById(id: string): ContentUnit | undefined {
  return unitByIdMap.get(id);
}

export function getLessonById(id: string): Lesson | undefined {
  return lessonByIdMap.get(id);
}

export function getVocabularyById(id: string): VocabularyEntry | undefined {
  return vocabByIdMap.get(id);
}

export function getKanjiById(id: string): KanjiEntry | undefined {
  return kanjiByIdMap.get(id);
}

export function getKanaById(id: string): KanaCharacter | undefined {
  return kanaByIdMap.get(id);
}

export function getGrammarById(id: string): GrammarPattern | undefined {
  return grammarByIdMap.get(id);
}

export function getPassageById(id: string): Passage | undefined {
  return passageByIdMap.get(id);
}

export function getQuestionById(id: string): Question | undefined {
  return questionByIdMap.get(id);
}

export function getAssessmentById(id: string): Assessment | undefined {
  return assessmentByIdMap.get(id);
}

export function getSourceById(id: string): ContentSource | undefined {
  return sourceByIdMap.get(id);
}

export function getUnitsByModule(moduleId: string): ContentUnit[] {
  return contentUnits
    .filter((u) => u.moduleId === moduleId)
    .sort((a, b) => a.position - b.position);
}

export function getLessonsByUnit(unitId: string): Lesson[] {
  return lessons
    .filter((l) => l.unitId === unitId)
    .sort((a, b) => a.sequence - b.sequence);
}

export function getLessonsByModule(moduleId: string): Lesson[] {
  const unitIds = new Set(getUnitsByModule(moduleId).map((u) => u.contentKey));
  return lessons
    .filter((l) => unitIds.has(l.unitId))
    .sort((a, b) => a.pathPosition - b.pathPosition);
}

export function getModuleForLesson(lesson: Lesson): ContentModule | undefined {
  const unit = getUnitById(lesson.unitId);
  return unit ? getModuleById(unit.moduleId) : undefined;
}

export function getExamplesByGrammar(grammarPatternId: string): GrammarExample[] {
  return grammarExamples
    .filter((e) => e.grammarPatternId === grammarPatternId)
    .sort((a, b) => a.position - b.position);
}

export function getLessonAssessments(lessonId: string): {
  practice?: Assessment;
  evaluation?: Assessment;
} {
  return {
    practice: getAssessmentById(`PRAC-${lessonId}`),
    evaluation: getAssessmentById(`EVAL-${lessonId}`),
  };
}

export function getExamsByModule(moduleId: string): Assessment[] {
  return moduleExams.filter((a) => a.moduleId === moduleId);
}

export function getFlashcardQuestionsForLesson(lessonId: string): Question[] {
  const prac = getAssessmentById(`PRAC-${lessonId}`);
  if (!prac) return [];
  return prac.questionIds
    .map((id) => getQuestionById(id))
    .filter((q): q is Question => Boolean(q && q.questionType === 'flashcard'));
}

const orderedLessonsByPath = [...lessons].sort((a, b) => a.pathPosition - b.pathPosition);

export function getNextLessonById(lessonId: string): Lesson | null {
  const idx = orderedLessonsByPath.findIndex((l) => l.contentKey === lessonId);
  if (idx === -1 || idx + 1 >= orderedLessonsByPath.length) return null;
  return orderedLessonsByPath[idx + 1];
}
