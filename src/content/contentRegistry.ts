import modulesJson from '../data/curriculum/modules.json';
import pathJson from '../data/curriculum/path.json';
import unitsJson from '../data/curriculum/units.json';
import lessonsMetaJson from '../data/lessons-meta.json';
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
// Lesson metadata (no blocks) is eager; full lesson bodies are loaded
// on demand via loadLessonById and replace the meta entry in place.
export const lessons: Lesson[] = lessonsMetaJson as unknown as Lesson[];

// Reference datasets (vocabulary/kanji/kana/grammar) are lazy-loaded (see
// loaders below) so they stay out of the main bundle chunk. Arrays are
// mutated in place; callers must await the relevant loader before the
// synchronous lookups/searches that read them.
export const hiraganaList: KanaCharacter[] = [];
export const katakanaList: KanaCharacter[] = [];
export const kanaList: KanaCharacter[] = [];

export const vocabularyList: VocabularyEntry[] = [];
export const kanjiList: KanjiEntry[] = [];
export const grammarPatterns: GrammarPattern[] = [];
export const grammarExamples: GrammarExample[] = [];

// Questions & passages are lazy-loaded per module (see loaders below) so
// they stay out of the main bundle chunk. These arrays are mutated in place
// by the loaders; importers holding the reference see newly registered items.
export const readingPassages: Passage[] = [];
export const listeningScripts: Passage[] = [];
export const passages: Passage[] = [];

export const questions: Question[] = [];

// Assessments are lazy-loaded per file (see loadAssessmentById below) so
// examination datasets stay out of the main bundle chunk. Arrays are
// mutated in place by the loaders, like questions/passages above.
export const moduleExams: Assessment[] = [];
export const practiceSets: Assessment[] = [];
export const simulations: Assessment[] = [];
export const lessonPracticeEval: Assessment[] = [];
export const assessments: Assessment[] = [];

export const contentSources = sourceListJson as unknown as ContentSource[];

const moduleByIdMap = new Map(contentModules.map((m) => [m.contentKey, m]));
const unitByIdMap = new Map(contentUnits.map((u) => [u.contentKey, u]));
const lessonByIdMap = new Map(lessons.map((l) => [l.contentKey, l]));
const vocabByIdMap = new Map<string, VocabularyEntry>();
const kanjiByIdMap = new Map<string, KanjiEntry>();
const kanaByIdMap = new Map<string, KanaCharacter>();
const grammarByIdMap = new Map<string, GrammarPattern>();
const passageByIdMap = new Map<string, Passage>();
const questionByIdMap = new Map<string, Question>();
const assessmentByIdMap = new Map<string, Assessment>();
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

// ---------------------------------------------------------------------------
// Lazy assessment loading (examination datasets, per file)
//
// lesson-practice-eval.json is the big one; module exams, practice sets and
// simulations are separate small files. Registration is in-place and
// idempotent like questions above. Callers must await the relevant loader
// before the synchronous getAssessmentById / service calls that need the
// assessment (AttemptPage preloads, list pages load their file on mount).
// ---------------------------------------------------------------------------

export type AssessmentFileKind =
  | 'lessonPracticeEval'
  | 'practiceSets'
  | 'simulations'
  | 'exm01'
  | 'exm02'
  | 'exm03'
  | 'exm04'
  | 'exm05';

function registerAssessment(assessment: Assessment): void {
  if (!assessment?.contentKey || assessmentByIdMap.has(assessment.contentKey)) return;
  assessmentByIdMap.set(assessment.contentKey, assessment);
  assessments.push(assessment);
  switch (assessment.assessmentType) {
    case 'module_exam':
      moduleExams.push(assessment);
      break;
    case 'practice_set':
      practiceSets.push(assessment);
      break;
    case 'simulation':
      simulations.push(assessment);
      break;
    default:
      lessonPracticeEval.push(assessment);
      break;
  }
}

function importAssessmentFileJson(
  kind: AssessmentFileKind,
  options?: JsonImportOptions,
): Promise<unknown> {
  switch (kind) {
    case 'lessonPracticeEval':
      return import('../data/datasets/examinations/lesson-practice-eval.json', options as never);
    case 'practiceSets':
      return import('../data/datasets/examinations/practice-sets.json', options as never);
    case 'simulations':
      return import('../data/datasets/examinations/simulations-n5.json', options as never);
    case 'exm01':
      return import('../data/datasets/examinations/exm-module-01.json', options as never);
    case 'exm02':
      return import('../data/datasets/examinations/exm-module-02.json', options as never);
    case 'exm03':
      return import('../data/datasets/examinations/exm-module-03.json', options as never);
    case 'exm04':
      return import('../data/datasets/examinations/exm-module-04.json', options as never);
    case 'exm05':
      return import('../data/datasets/examinations/exm-module-05.json', options as never);
    default:
      return Promise.resolve([]);
  }
}

const assessmentFileLoadPromises = new Map<AssessmentFileKind, Promise<void>>();

export function loadAssessmentFile(kind: AssessmentFileKind): Promise<void> {
  const existing = assessmentFileLoadPromises.get(kind);
  if (existing) return existing;
  const promise = (async () => {
    const list = await importJsonList<Assessment>((options) =>
      importAssessmentFileJson(kind, options),
    );
    for (const assessment of list) registerAssessment(assessment);
  })();
  assessmentFileLoadPromises.set(kind, promise);
  promise.catch(() => {
    if (assessmentFileLoadPromises.get(kind) === promise) {
      assessmentFileLoadPromises.delete(kind);
    }
  });
  return promise;
}

/** Load every examination dataset (history/list pages and test preloads). */
export async function loadAllAssessments(): Promise<void> {
  await Promise.all([
    loadAssessmentFile('lessonPracticeEval'),
    loadAssessmentFile('practiceSets'),
    loadAssessmentFile('simulations'),
    loadAssessmentFile('exm01'),
    loadAssessmentFile('exm02'),
    loadAssessmentFile('exm03'),
    loadAssessmentFile('exm04'),
    loadAssessmentFile('exm05'),
  ]);
}

/**
 * Load whichever file contains `id` (by key prefix) and return the
 * assessment, or undefined when no file has it.
 */
export async function loadAssessmentById(id: string): Promise<Assessment | undefined> {
  if (id.startsWith('PRAC-') || id.startsWith('EVAL-')) {
    await loadAssessmentFile('lessonPracticeEval');
  } else if (id.startsWith('PRC-')) {
    await loadAssessmentFile('practiceSets');
  } else if (id.startsWith('SIM-')) {
    await loadAssessmentFile('simulations');
  } else if (id.startsWith('EXM-')) {
    await Promise.all([
      loadAssessmentFile('exm01'),
      loadAssessmentFile('exm02'),
      loadAssessmentFile('exm03'),
      loadAssessmentFile('exm04'),
      loadAssessmentFile('exm05'),
    ]);
  } else {
    await loadAllAssessments();
  }
  return getAssessmentById(id);
}

/** Load the practice/evaluation assessments for a lesson. */
export async function loadAssessmentsForLesson(lessonId: string): Promise<void> {
  void lessonId;
  await loadAssessmentFile('lessonPracticeEval');
}

const EXM_KIND_BY_MODULE: Record<string, AssessmentFileKind> = {
  'MOD-001': 'exm01',
  'MOD-002': 'exm02',
  'MOD-003': 'exm03',
  'MOD-004': 'exm04',
  'MOD-005': 'exm05',
};

/** Load the module-exam dataset for a module (MOD-006 has none). */
export async function loadModuleExams(moduleId: string): Promise<void> {
  const kind = EXM_KIND_BY_MODULE[moduleId];
  if (kind) await loadAssessmentFile(kind);
}

// ---------------------------------------------------------------------------
// Lazy reference-dataset loading (vocabulary / kanji / kana / grammar)
// ---------------------------------------------------------------------------

function registerVocabulary(entry: VocabularyEntry): void {
  if (!entry?.contentKey || vocabByIdMap.has(entry.contentKey)) return;
  vocabByIdMap.set(entry.contentKey, entry);
  vocabularyList.push(entry);
}

function registerKanji(entry: KanjiEntry): void {
  if (!entry?.contentKey || kanjiByIdMap.has(entry.contentKey)) return;
  kanjiByIdMap.set(entry.contentKey, entry);
  kanjiList.push(entry);
}

function registerKana(entry: KanaCharacter, bucket: KanaCharacter[]): void {
  if (!entry?.contentKey || kanaByIdMap.has(entry.contentKey)) return;
  kanaByIdMap.set(entry.contentKey, entry);
  bucket.push(entry);
  kanaList.push(entry);
}

function registerGrammarPattern(entry: GrammarPattern): void {
  if (!entry?.contentKey || grammarByIdMap.has(entry.contentKey)) return;
  grammarByIdMap.set(entry.contentKey, entry);
  grammarPatterns.push(entry);
}

function registerGrammarExample(entry: GrammarExample): void {
  if (!entry?.contentKey || grammarExamples.some((g) => g.contentKey === entry.contentKey)) return;
  grammarExamples.push(entry);
}

type DatasetKind = 'vocabulary' | 'kanji' | 'hiragana' | 'katakana' | 'grammar';

function importDatasetJson(kind: DatasetKind, options?: JsonImportOptions): Promise<unknown> {
  switch (kind) {
    case 'vocabulary':
      return import('../data/datasets/vocabulary/vocabulary.json', options as never);
    case 'kanji':
      return import('../data/datasets/kanji/kanji.json', options as never);
    case 'hiragana':
      return import('../data/datasets/writing-system/hiragana.json', options as never);
    case 'katakana':
      return import('../data/datasets/writing-system/katakana.json', options as never);
    case 'grammar':
      return import('../data/datasets/grammar/grammar-patterns.json', options as never);
    default:
      return Promise.resolve([]);
  }
}

const datasetLoadPromises = new Map<DatasetKind, Promise<void>>();

function loadDatasetFile(kind: DatasetKind): Promise<void> {
  const existing = datasetLoadPromises.get(kind);
  if (existing) return existing;
  const promise = (async () => {
    const list = await importJsonList<never>((options) => importDatasetJson(kind, options));
    for (const entry of list as unknown[]) {
      if (kind === 'vocabulary') registerVocabulary(entry as VocabularyEntry);
      else if (kind === 'kanji') registerKanji(entry as KanjiEntry);
      else if (kind === 'hiragana') registerKana(entry as KanaCharacter, hiraganaList);
      else if (kind === 'katakana') registerKana(entry as KanaCharacter, katakanaList);
      else registerGrammarPattern(entry as GrammarPattern);
    }
    if (kind === 'grammar') {
      const examples = await importJsonList<GrammarExample>((options) =>
        import(
          '../data/datasets/grammar/grammar-examples.json',
          options as never
        ),
      );
      for (const example of examples) registerGrammarExample(example);
    }
  })();
  datasetLoadPromises.set(kind, promise);
  promise.catch(() => {
    if (datasetLoadPromises.get(kind) === promise) {
      datasetLoadPromises.delete(kind);
    }
  });
  return promise;
}

export function loadVocabulary(): Promise<void> {
  return loadDatasetFile('vocabulary');
}

export function loadKanji(): Promise<void> {
  return loadDatasetFile('kanji');
}

export function loadKana(): Promise<void> {
  return Promise.all([loadDatasetFile('hiragana'), loadDatasetFile('katakana')]).then(
    () => undefined,
  );
}

export function loadGrammar(): Promise<void> {
  return loadDatasetFile('grammar');
}

/** Load every reference dataset (review/progress pages, test preloads). */
export async function loadAllDatasets(): Promise<void> {
  await Promise.all([loadVocabulary(), loadKanji(), loadKana(), loadGrammar()]);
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

const lessonBodyLoadPromises = new Map<string, Promise<Lesson | undefined>>();

function importLessonJson(area: string, id: string): Promise<unknown> {
  switch (area) {
    case 'writing_system':
      return import(`../data/lessons/writing-system/${id}.json`);
    case 'vocabulary':
      return import(`../data/lessons/vocabulary/${id}.json`);
    case 'grammar':
      return import(`../data/lessons/grammar/${id}.json`);
    case 'kanji':
      return import(`../data/lessons/kanji/${id}.json`);
    case 'reading':
      return import(`../data/lessons/reading/${id}.json`);
    case 'listening':
      return import(`../data/lessons/listening/${id}.json`);
    case 'jlpt_preparation':
      return import(`../data/lessons/jlpt-preparation/${id}.json`);
    default:
      return Promise.resolve(null);
  }
}

/**
 * Load a lesson's full body (blocks) on demand and replace its metadata
 * entry in place. Returns the full lesson, or the metadata entry when the
 * body cannot be loaded (callers that need blocks should check `.blocks`).
 */
export async function loadLessonById(id: string): Promise<Lesson | undefined> {
  const meta = lessonByIdMap.get(id);
  if (!meta) return undefined;
  if (meta.blocks) return meta;
  const existing = lessonBodyLoadPromises.get(id);
  if (existing) return existing;
  const promise = (async () => {
    const mod = (await importLessonJson(meta.area, id)) as { default?: Lesson } | null;
    const full = mod?.default;
    if (!full) return meta;
    lessonByIdMap.set(id, full);
    const idx = lessons.findIndex((l) => l.contentKey === id);
    if (idx >= 0) lessons[idx] = full;
    return full;
  })();
  lessonBodyLoadPromises.set(id, promise);
  promise.catch(() => {
    if (lessonBodyLoadPromises.get(id) === promise) {
      lessonBodyLoadPromises.delete(id);
    }
  });
  return promise;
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
