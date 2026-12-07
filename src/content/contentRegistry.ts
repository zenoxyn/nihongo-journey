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
import listeningScriptsJson from '../data/datasets/questions/listening-scripts.json';
import qMod01Json from '../data/datasets/questions/questions-module-01.json';
import qMod02Json from '../data/datasets/questions/questions-module-02.json';
import qMod03Json from '../data/datasets/questions/questions-module-03.json';
import qMod04Json from '../data/datasets/questions/questions-module-04.json';
import qMod05Json from '../data/datasets/questions/questions-module-05.json';
import qMod06Json from '../data/datasets/questions/questions-module-06.json';
import readingPassagesJson from '../data/datasets/questions/reading-passages.json';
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

export const readingPassages = readingPassagesJson as unknown as Passage[];
export const listeningScripts = listeningScriptsJson as unknown as Passage[];
export const passages: Passage[] = [...readingPassages, ...listeningScripts];

export const questions: Question[] = [
  ...(qMod01Json as unknown as Question[]),
  ...(qMod02Json as unknown as Question[]),
  ...(qMod03Json as unknown as Question[]),
  ...(qMod04Json as unknown as Question[]),
  ...(qMod05Json as unknown as Question[]),
  ...(qMod06Json as unknown as Question[]),
];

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
const passageByIdMap = new Map(passages.map((p) => [p.contentKey, p]));
const questionByIdMap = new Map(questions.map((q) => [q.contentKey, q]));
const assessmentByIdMap = new Map(assessments.map((a) => [a.contentKey, a]));
const sourceByIdMap = new Map(contentSources.map((s) => [s.contentKey, s]));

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
