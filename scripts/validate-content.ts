import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import {
  AssessmentSchema,
  ContentModuleSchema,
  ContentSourceSchema,
  ContentUnitSchema,
  GrammarExampleSchema,
  GrammarPatternSchema,
  KanaCharacterSchema,
  KanjiEntrySchema,
  LessonSchema,
  PassageSchema,
  QuestionSchema,
  VocabularyEntrySchema,
} from '../src/schemas/content';
import type { ContentManifest, Question } from '../src/types/content';

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, 'src/data');
const EXPECTATIONS_PATH = path.join(ROOT, 'audit/build-expectations.json');

function sha256(input: unknown): string {
  const text = typeof input === 'string' ? input : JSON.stringify(input);
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

function readJson<T>(relPath: string): T {
  const full = path.join(DATA_DIR, relPath);
  if (!fs.existsSync(full)) {
    throw new Error(`Missing required data file: ${relPath}`);
  }
  return JSON.parse(fs.readFileSync(full, 'utf8')) as T;
}

function hasCjk(text: string): boolean {
  return /[\u4e00-\u9faf\u3400-\u4dbf]/.test(text);
}

function assertUniqueKeys(items: Array<{ contentKey: string }>, label: string): Set<string> {
  const set = new Set<string>();
  for (const item of items) {
    if (set.has(item.contentKey)) {
      throw new Error(`Duplicate contentKey in ${label}: ${item.contentKey}`);
    }
    set.add(item.contentKey);
  }
  return set;
}

// Passage texts are normalized by trimming each line's Japanese text and
// joining lines without separators. Reading passages and listening scripts
// are each checked separately for pairwise-unique normalized text.
function assertUniquePassageTexts(
  passages: Array<{ contentKey: string; lines: Array<{ japanese: string }> }>,
  label: string,
): void {
  const seen = new Map<string, string>();
  for (const p of passages) {
    const text = p.lines.map((l) => l.japanese.trim()).join('');
    const existing = seen.get(text);
    if (existing !== undefined) {
      throw new Error(`Duplicate passage text in ${label}: ${existing} and ${p.contentKey}`);
    }
    seen.set(text, p.contentKey);
  }
}

// contentHash is the sha256 of the JSON-serialized entry without the hash
// field itself. Recompute it so editing an entry without refreshing its
// hash fails validation instead of passing silently.
function assertContentHashes(
  items: Array<{ contentKey: string; contentHash?: string }>,
  label: string,
): void {
  for (const item of items) {
    if (typeof item.contentHash !== 'string') continue;
    const { contentHash, ...rest } = item;
    if (sha256(rest) !== contentHash) {
      throw new Error(`Stale contentHash in ${label}: ${item.contentKey}`);
    }
  }
}

function main() {
  const manifest = readJson<ContentManifest>('manifest.json');

  // 1. Verify file hashes & manifestHash
  const actualFileHashes: Record<string, string> = {};
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.json') && entry.name !== 'manifest.json') {
        const rel = path.relative(DATA_DIR, full).replace(/\\/g, '/');
        // Normalize CRLF to LF so hashes match the committed blobs on any OS.
        actualFileHashes[rel] = sha256(
          fs.readFileSync(full, 'utf8').replace(/\r\n/g, '\n'),
        );
      }
    }
  };
  walk(DATA_DIR);

  // Code-point order, not localeCompare: collation varies across platforms.
  const sortedActual = Object.fromEntries(
    Object.entries(actualFileHashes).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  );
  const actualManifestHash = sha256(sortedActual);
  if (actualManifestHash !== manifest.manifestHash) {
    throw new Error(
      `manifestHash mismatch: expected ${manifest.manifestHash}, got ${actualManifestHash}`
    );
  }
  for (const [rel, hash] of Object.entries(sortedActual)) {
    if (manifest.fileHashes[rel] !== hash) {
      throw new Error(`File hash mismatch for ${rel}`);
    }
  }

  // 2. Load & Zod-validate all entities
  const sources = z.array(ContentSourceSchema).parse(readJson('references/source-list.json'));
  const modules = z.array(ContentModuleSchema).parse(readJson('curriculum/modules.json'));
  const units = z.array(ContentUnitSchema).parse(readJson('curriculum/units.json'));
  const globalPath = z.array(z.string().min(1)).parse(readJson('curriculum/path.json'));

  const hiragana = z.array(KanaCharacterSchema).parse(readJson('datasets/writing-system/hiragana.json'));
  const katakana = z.array(KanaCharacterSchema).parse(readJson('datasets/writing-system/katakana.json'));
  const kana = [...hiragana, ...katakana];

  const vocabulary = z.array(VocabularyEntrySchema).parse(readJson('datasets/vocabulary/vocabulary.json'));
  const kanji = z.array(KanjiEntrySchema).parse(readJson('datasets/kanji/kanji.json'));
  const grammarPatterns = z
    .array(GrammarPatternSchema)
    .parse(readJson('datasets/grammar/grammar-patterns.json'));
  const grammarExamples = z
    .array(GrammarExampleSchema)
    .parse(readJson('datasets/grammar/grammar-examples.json'));

  const readingPassages = z
    .array(PassageSchema)
    .parse(readJson('datasets/questions/reading-passages.json'));
  const listeningScripts = z
    .array(PassageSchema)
    .parse(readJson('datasets/questions/listening-scripts.json'));

  const lessons = Object.keys(sortedActual)
    .filter((f) => f.startsWith('lessons/') && f.endsWith('.json'))
    .map((f) => LessonSchema.parse(readJson(f)));

  const questions: Question[] = [];
  for (let m = 1; m <= 6; m++) {
    const qs = z
      .array(QuestionSchema)
      .parse(readJson(`datasets/questions/questions-module-0${m}.json`));
    questions.push(...qs);
  }

  const assessments = [
    ...z.array(AssessmentSchema).parse(readJson('datasets/examinations/exm-module-01.json')),
    ...z.array(AssessmentSchema).parse(readJson('datasets/examinations/exm-module-02.json')),
    ...z.array(AssessmentSchema).parse(readJson('datasets/examinations/exm-module-03.json')),
    ...z.array(AssessmentSchema).parse(readJson('datasets/examinations/exm-module-04.json')),
    ...z.array(AssessmentSchema).parse(readJson('datasets/examinations/exm-module-05.json')),
    ...z.array(AssessmentSchema).parse(readJson('datasets/examinations/practice-sets.json')),
    ...z.array(AssessmentSchema).parse(readJson('datasets/examinations/simulations-n5.json')),
    ...z.array(AssessmentSchema).parse(readJson('datasets/examinations/lesson-practice-eval.json')),
  ];

  // 2b. Per-entry contentHash integrity (where the field exists)
  assertContentHashes(modules, 'modules');
  assertContentHashes(units, 'units');
  assertContentHashes(kana, 'kana');
  assertContentHashes(vocabulary, 'vocabulary');
  assertContentHashes(kanji, 'kanji');
  assertContentHashes(grammarPatterns, 'grammarPatterns');
  assertContentHashes(readingPassages, 'readingPassages');
  assertContentHashes(listeningScripts, 'listeningScripts');
  assertContentHashes(lessons, 'lessons');
  assertContentHashes(questions, 'questions');
  assertContentHashes(assessments, 'assessments');

  // 3. Unique key sets
  const sourceKeys = assertUniqueKeys(sources, 'sources');
  const moduleKeys = assertUniqueKeys(modules, 'modules');
  const unitKeys = assertUniqueKeys(units, 'units');
  const lessonKeys = assertUniqueKeys(lessons, 'lessons');
  const vocabKeys = assertUniqueKeys(vocabulary, 'vocabulary');
  const kanjiKeys = assertUniqueKeys(kanji, 'kanji');
  const kanaKeys = assertUniqueKeys(kana, 'kana');
  const grammarKeys = assertUniqueKeys(grammarPatterns, 'grammarPatterns');
  assertUniqueKeys(grammarExamples, 'grammarExamples');
  const passageKeys = assertUniqueKeys([...readingPassages, ...listeningScripts], 'passages');
  const questionKeys = assertUniqueKeys(questions, 'questions');
  assertUniqueKeys(assessments, 'assessments');

  // 4. Referential integrity & business rules
  for (const u of units) {
    if (!moduleKeys.has(u.moduleId)) {
      throw new Error(`Unit ${u.contentKey} references missing moduleId ${u.moduleId}`);
    }
  }

  const pathPosSet = new Set<number>();
  for (const les of lessons) {
    if (!unitKeys.has(les.unitId)) {
      throw new Error(`Lesson ${les.contentKey} references missing unitId ${les.unitId}`);
    }
    if (pathPosSet.has(les.pathPosition)) {
      throw new Error(`Duplicate pathPosition ${les.pathPosition} on ${les.contentKey}`);
    }
    pathPosSet.add(les.pathPosition);

    for (const pre of les.prerequisites) {
      if (!lessonKeys.has(pre)) {
        throw new Error(`Lesson ${les.contentKey} prerequisite ${pre} not found`);
      }
    }
    for (const src of les.sources) {
      if (!sourceKeys.has(src)) {
        throw new Error(`Lesson ${les.contentKey} source ${src} not found`);
      }
    }
    for (const link of les.contentLinks) {
      if (link.targetType === 'kana' && !kanaKeys.has(link.targetId)) {
        throw new Error(`Lesson ${les.contentKey} links missing kana ${link.targetId}`);
      }
      if (link.targetType === 'vocabulary' && !vocabKeys.has(link.targetId)) {
        throw new Error(`Lesson ${les.contentKey} links missing vocab ${link.targetId}`);
      }
      if (link.targetType === 'kanji' && !kanjiKeys.has(link.targetId)) {
        throw new Error(`Lesson ${les.contentKey} links missing kanji ${link.targetId}`);
      }
      if (link.targetType === 'grammar' && !grammarKeys.has(link.targetId)) {
        throw new Error(`Lesson ${les.contentKey} links missing grammar ${link.targetId}`);
      }
    }
  }

  if (globalPath.length !== lessons.length || new Set(globalPath).size !== lessons.length) {
    throw new Error('curriculum/path.json does not cover all lessons 1:1');
  }
  for (let i = 0; i < globalPath.length; i++) {
    const les = lessons.find((l) => l.contentKey === globalPath[i]);
    if (!les || les.pathPosition !== i + 1) {
      throw new Error(`Global path position mismatch for ${globalPath[i]}`);
    }
  }
  const tailLessonKeys = globalPath.slice(-4);
  const nonJlptTailKeys = tailLessonKeys.filter((key) => {
    const tailLes = lessons.find((l) => l.contentKey === key);
    return !tailLes || tailLes.area !== 'jlpt_preparation';
  });
  if (nonJlptTailKeys.length > 0) {
    throw new Error(
      `Last 4 global path entries must be jlpt_preparation lessons (tail: ${tailLessonKeys.join(', ')}), found non-matching: ${nonJlptTailKeys.join(', ')}`,
    );
  }

  // DATA-005: kanjiForm null if no CJK
  for (const v of vocabulary) {
    if (v.kanjiForm !== null && !hasCjk(v.kanjiForm)) {
      throw new Error(`Vocabulary ${v.contentKey} has non-CJK kanjiForm: ${v.kanjiForm}`);
    }
  }

  // Grammar examples
  for (const ex of grammarExamples) {
    if (!grammarKeys.has(ex.grammarPatternId)) {
      throw new Error(`GrammarExample ${ex.contentKey} missing pattern ${ex.grammarPatternId}`);
    }
  }

  // Passages & DATA-012: reading passages carry no audio; listening
  // scripts must ship a generated MP3 (scripts/generate-audio.py) whose
  // bytes match public/audio/manifest.json.
  assertUniquePassageTexts(readingPassages, 'readingPassages');
  assertUniquePassageTexts(listeningScripts, 'listeningScripts');
  for (const p of readingPassages) {
    if (!lessonKeys.has(p.lessonId)) {
      throw new Error(`Reading passage ${p.contentKey} missing lesson ${p.lessonId}`);
    }
    if (p.audioPath !== null) {
      throw new Error(`Reading passage ${p.contentKey} unexpectedly has audioPath`);
    }
  }
  const audioManifestPath = path.join(ROOT, 'public/audio/manifest.json');
  const audioManifest = fs.existsSync(audioManifestPath)
    ? (JSON.parse(fs.readFileSync(audioManifestPath, 'utf8')) as {
        files?: Record<string, { bytes?: number; sha256?: string }>;
      })
    : null;
  for (const s of listeningScripts) {
    if (!lessonKeys.has(s.lessonId)) {
      throw new Error(`Listening script ${s.contentKey} missing lesson ${s.lessonId}`);
    }
    const expectedPath = `/audio/listening/${s.contentKey}.mp3`;
    if (s.audioStatus !== 'available' || s.audioPath !== expectedPath) {
      throw new Error(
        `Listening script ${s.contentKey} violates DATA-012 audio rule (expected available + ${expectedPath})`,
      );
    }
    const absAudio = path.join(ROOT, 'public', expectedPath);
    if (!fs.existsSync(absAudio)) {
      throw new Error(`Listening script ${s.contentKey} missing audio file ${expectedPath}`);
    }
    const entry = audioManifest?.files?.[expectedPath];
    if (!entry) {
      throw new Error(`Listening script ${s.contentKey} missing from public/audio/manifest.json`);
    }
    const bytes = fs.readFileSync(absAudio);
    if (entry.bytes !== bytes.length || entry.sha256 !== sha256(bytes.toString('binary'))) {
      // sha256 of raw bytes: recompute with buffer hashing (text helper above hashes utf8 string)
      const actual = crypto.createHash('sha256').update(bytes).digest('hex');
      if (entry.sha256 !== actual || entry.bytes !== bytes.length) {
        throw new Error(`Listening script ${s.contentKey} audio hash/size mismatch vs manifest`);
      }
    }
  }

  // Questions: published only, DATA-010 isScorable, all 12 types represented
  const seenTypes = new Set<string>();
  const questionMap = new Map(questions.map((q) => [q.contentKey, q]));
  for (const q of questions) {
    seenTypes.add(q.questionType);
    if (q.status !== 'published') {
      throw new Error(`Question ${q.contentKey} has non-published status ${q.status}`);
    }
    if (q.isScorable !== (q.questionType !== 'flashcard')) {
      throw new Error(`Question ${q.contentKey} violates DATA-010 isScorable rule`);
    }
    if (q.prompt.includes('Audio belum tersedia')) {
      throw new Error(
        `Question ${q.contentKey} has broken listening prompt artifact (unavailable-audio placeholder)`,
      );
    }
    if (/Apa arti atau maksud utama dari\s*["“「]/.test(q.prompt)) {
      throw new Error(`Question ${q.contentKey} has title-template prompt artifact`);
    }
    if (q.lessonId !== null && !lessonKeys.has(q.lessonId)) {
      throw new Error(`Question ${q.contentKey} references missing lessonId ${q.lessonId}`);
    }
    if (q.passageId !== null && !passageKeys.has(q.passageId)) {
      throw new Error(`Question ${q.contentKey} references missing passageId ${q.passageId}`);
    }
    if (q.questionType === 'matching') {
      const opts = q.options as { left?: unknown[]; right?: unknown[] } | null;
      if (!opts || !Array.isArray(opts.left) || !Array.isArray(opts.right)) {
        throw new Error(`Matching question ${q.contentKey} missing left/right options`);
      }
      if (typeof q.correctAnswer !== 'object' || q.correctAnswer === null) {
        throw new Error(`Matching question ${q.contentKey} invalid correctAnswer`);
      }
    }
    if (q.questionType === 'sentence_arrangement') {
      if (!Array.isArray(q.options) || !Array.isArray(q.correctAnswer)) {
        throw new Error(`Sentence arrangement ${q.contentKey} must have array options & answer`);
      }
    }
  }
  if (seenTypes.size !== 12) {
    throw new Error(`Expected all 12 question types, found ${seenTypes.size}`);
  }

  // Duplicate scorable content: identical type + prompt + options + answer
  const scorableSeen = new Map<string, string>();
  const scorableDuplicates: string[] = [];
  for (const q of questions) {
    if (!q.isScorable) continue;
    const key =
      q.questionType +
      '|' +
      q.prompt.trim() +
      '|' +
      JSON.stringify(q.options) +
      '|' +
      JSON.stringify(q.correctAnswer);
    const existing = scorableSeen.get(key);
    if (existing !== undefined) {
      scorableDuplicates.push(`${existing} and ${q.contentKey}`);
    } else {
      scorableSeen.set(key, q.contentKey);
    }
  }
  if (scorableDuplicates.length > 0) {
    throw new Error(`Duplicate scorable question content: ${scorableDuplicates.join('; ')}`);
  }

  // Assessments integrity + 114 evaluable lessons have PRAC + EVAL (>=5 scorable questions)
  const assessMap = new Map(assessments.map((a) => [a.contentKey, a]));
  for (const a of assessments) {
    if (a.lessonId !== null && !lessonKeys.has(a.lessonId)) {
      throw new Error(`Assessment ${a.contentKey} missing lessonId ${a.lessonId}`);
    }
    if (a.moduleId !== null && !moduleKeys.has(a.moduleId)) {
      throw new Error(`Assessment ${a.contentKey} missing moduleId ${a.moduleId}`);
    }
    if (a.questionIds.length === 0) {
      throw new Error(`Assessment ${a.contentKey} has 0 questions`);
    }
    for (const qId of a.questionIds) {
      if (!questionKeys.has(qId)) {
        throw new Error(`Assessment ${a.contentKey} references missing question ${qId}`);
      }
    }
    for (const sec of a.sections) {
      if (sec.assessmentId !== a.contentKey) {
        throw new Error(`Section ${sec.contentKey} assessmentId mismatch`);
      }
      for (const qId of sec.questionIds ?? []) {
        if (!questionKeys.has(qId)) {
          throw new Error(`Section ${sec.contentKey} references missing question ${qId}`);
        }
      }
    }
    if (a.assessmentType === 'simulation' && a.sections.length !== 4) {
      throw new Error(`Simulation ${a.contentKey} must have 4 sections`);
    }
  }

  for (const les of lessons) {
    if (!les.hasEvaluation) continue;
    const prac = assessMap.get(`PRAC-${les.contentKey}`);
    const ev = assessMap.get(`EVAL-${les.contentKey}`);
    if (!prac || !ev) {
      throw new Error(`Lesson ${les.contentKey} missing PRAC or EVAL assessment`);
    }
    const evalQuestionIdSet = new Set(ev.questionIds);
    const sharedQuestionIds = prac.questionIds.filter((id) => evalQuestionIdSet.has(id));
    if (sharedQuestionIds.length > 0) {
      throw new Error(
        `Lesson ${les.contentKey} PRAC and EVAL assessments share questions: ${sharedQuestionIds.join(', ')}`,
      );
    }
    const evalScorable = ev.questionIds.filter((id) => questionMap.get(id)?.isScorable).length;
    if (evalScorable < 5) {
      throw new Error(`Evaluation ${ev.contentKey} has only ${evalScorable} scorable questions`);
    }
  }

  // 5. Verify counts match manifest & audit/build-expectations.json
  const expectations = JSON.parse(fs.readFileSync(EXPECTATIONS_PATH, 'utf8')) as {
    expected_build_counts: Record<string, number>;
  };
  const exp = expectations.expected_build_counts;
  const checks: Array<[string, number, number]> = [
    ['modules', modules.length, exp.content_modules],
    ['units', units.length, exp.content_units],
    ['lessons', lessons.length, exp.lessons],
    ['vocabulary', vocabulary.length, exp.vocabulary_entries],
    ['kanji', kanji.length, exp.kanji_entries],
    ['kana', kana.length, exp.kana_characters],
    ['grammarPatterns', grammarPatterns.length, exp.grammar_patterns],
    ['grammarExamples', grammarExamples.length, exp.grammar_examples],
    ['questions', questions.length, exp.questions],
    ['assessments', assessments.length, exp.assessments],
    ['readingPassages', readingPassages.length, exp.reading_passages],
    ['listeningScripts', listeningScripts.length, exp.listening_scripts],
    ['sources', sources.length, exp.content_sources],
  ];
  for (const [label, actual, expected] of checks) {
    if (actual !== expected) {
      throw new Error(`Count mismatch for ${label}: actual ${actual} vs expected ${expected}`);
    }
  }
  if (hiragana.length !== 104 || katakana.length !== 116) {
    throw new Error(`Expected 104 hiragana & 116 katakana, got ${hiragana.length} & ${katakana.length}`);
  }

  console.log('Content validation PASSED:', {
    modules: modules.length,
    units: units.length,
    lessons: lessons.length,
    kana: `${hiragana.length} hiragana + ${katakana.length} katakana`,
    questions: questions.length,
    questionTypes: seenTypes.size,
    assessments: assessments.length,
    manifestHash: manifest.manifestHash,
  });
}

main();
