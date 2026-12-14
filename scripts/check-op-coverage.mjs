// OP material coverage report (audit/op-material-plan.md B0.3).
// Reads src/data only; never writes data files. Prints a JSON report.
//
// Usage:
//   node scripts/check-op-coverage.mjs                # report to stdout
//   node scripts/check-op-coverage.mjs --out <path>   # also write report JSON
//   node scripts/check-op-coverage.mjs --targets audit/op-targets.json
//                                                     # + exit 1 if a minimum unmet
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DATA = path.join(ROOT, 'src/data');
const args = process.argv.slice(2);
const outIdx = args.indexOf('--out');
const outPath = outIdx >= 0 ? args[outIdx + 1] : null;
const tgtIdx = args.indexOf('--targets');
const targetsPath = tgtIdx >= 0 ? args[tgtIdx + 1] : null;

const read = (rel) => JSON.parse(fs.readFileSync(path.join(DATA, rel), 'utf8'));
const list = (d) => (Array.isArray(d) ? d : Object.values(d).find((v) => Array.isArray(v)));
const count = (arr, fn) => arr.reduce((n, x) => (fn(x) ? n + 1 : n), 0);
const tally = (arr, key) => {
  const m = {};
  for (const x of arr) m[x[key]] = (m[x[key]] ?? 0) + 1;
  return m;
};

const expectations = JSON.parse(fs.readFileSync(path.join(ROOT, 'audit/build-expectations.json'), 'utf8')).expected_build_counts;
const lessonsMeta = read('lessons-meta.json');
const vocab = list(read('datasets/vocabulary/vocabulary.json'));
const kanji = list(read('datasets/kanji/kanji.json'));
const patterns = list(read('datasets/grammar/grammar-patterns.json'));
const examples = list(read('datasets/grammar/grammar-examples.json'));
const reading = list(read('datasets/questions/reading-passages.json'));
const listening = list(read('datasets/questions/listening-scripts.json'));
const sims = list(read('datasets/examinations/simulations-n5.json'));
const verbsDataset = list(read('datasets/verbs/verbs-n5.json'));
const questions = [];
for (let m = 1; m <= 6; m++) questions.push(...list(read(`datasets/questions/questions-module-0${m}.json`)));

const linkedVocab = new Set();
const linkedKanji = new Set();
for (const l of lessonsMeta) {
  for (const link of l.contentLinks ?? []) {
    if (link.targetType === 'vocabulary') linkedVocab.add(link.targetId);
    if (link.targetType === 'kanji') linkedKanji.add(link.targetId);
  }
}

const qDump = JSON.stringify(questions);
const examplesPerPattern = {};
for (const p of patterns) examplesPerPattern[p.contentKey] = 0;
for (const e of examples) examplesPerPattern[e.grammarPatternId] = (examplesPerPattern[e.grammarPatternId] ?? 0) + 1;
const patternsBelow4 = Object.entries(examplesPerPattern).filter(([, n]) => n < 4).map(([id]) => id);

const passageQ = {};
for (const q of questions) if (q.passageId) passageQ[q.passageId] = (passageQ[q.passageId] ?? 0) + 1;
const scorable = questions.filter((q) => q.isScorable);

const simIds = sims.flatMap((s) => s.sections.flatMap((sec) => sec.questionIds ?? []));
const simCounts = {};
for (const id of simIds) simCounts[id] = (simCounts[id] ?? 0) + 1;

const vocabVerbWords = new Set(vocab.filter((v) => v.posCode === 'v').map((v) => v.word));
const trainerVerbWords = new Set(verbsDataset.map((v) => v.word));

const report = {
  generatedFrom: 'src/data (recomputed)',
  counts: {
    vocabulary_entries: vocab.length,
    kanji_entries: kanji.length,
    grammar_patterns: patterns.length,
    grammar_examples: examples.length,
    questions: questions.length,
    reading_passages: reading.length,
    listening_scripts: listening.length,
    lessons: lessonsMeta.length,
    simulations: sims.length,
  },
  expectationsMatch: {
    vocabulary_entries: vocab.length === expectations.vocabulary_entries,
    kanji_entries: kanji.length === expectations.kanji_entries,
    grammar_patterns: patterns.length === expectations.grammar_patterns,
    grammar_examples: examples.length === expectations.grammar_examples,
    questions: questions.length === expectations.questions,
    reading_passages: reading.length === expectations.reading_passages,
    listening_scripts: listening.length === expectations.listening_scripts,
    lessons: lessonsMeta.length === expectations.lessons,
  },
  vocab: {
    byPos: tally(vocab, 'posCode'),
    categories: Object.keys(tally(vocab, 'category')).length,
    unlinkedToLesson: vocab.filter((v) => !linkedVocab.has(v.contentKey)).map((v) => v.contentKey),
    neverInQuestions: vocab.filter((v) => !qDump.includes(v.word) && !qDump.includes(v.kana)).map((v) => v.contentKey),
  },
  grammar: {
    patternsBelow4Examples: patternsBelow4,
    minExamples: Math.min(...Object.values(examplesPerPattern)),
  },
  kanji: {
    usageNoteFilled: count(kanji, (k) => Boolean(k.usageNote)),
    orphanFromLessonLinks: kanji.filter((k) => !linkedKanji.has(k.contentKey)).map((k) => k.contentKey),
  },
  questions: {
    byType: tally(questions, 'questionType'),
    byDifficultyRaw: tally(questions, 'difficulty'),
    scorable: scorable.length,
    scorableByDifficulty: tally(scorable, 'difficulty'),
  },
  passages: {
    readingByType: tally(reading, 'passageType'),
    readingBelow2Questions: reading.filter((p) => (passageQ[p.contentKey] ?? 0) < 2).map((p) => p.contentKey),
    listeningBelow3Questions: listening.filter((p) => (passageQ[p.contentKey] ?? 0) < 3).map((p) => p.contentKey),
    listeningAudioStatus: tally(listening, 'audioStatus'),
  },
  simulations: {
    slots: simIds.length,
    unique: new Set(simIds).size,
    reusedIds: Object.entries(simCounts).filter(([, n]) => n > 1).map(([id]) => id),
    perSim: sims.map((s) => ({ id: s.contentKey, questions: s.sections.reduce((n, sec) => n + (sec.questionIds?.length ?? 0), 0) })),
  },
  verbs: {
    vocabVerbs: vocabVerbWords.size,
    trainerVerbs: trainerVerbWords.size,
    vocabVerbsMissingFromTrainer: [...vocabVerbWords].filter((w) => !trainerVerbWords.has(w)),
    trainerNotInVocab: [...trainerVerbWords].filter((w) => !vocabVerbWords.has(w)),
  },
};

let failures = [];
if (targetsPath) {
  const t = JSON.parse(fs.readFileSync(path.resolve(ROOT, targetsPath), 'utf8'));
  for (const [key, min] of Object.entries(t.countMinimums ?? {})) {
    if ((report.counts[key] ?? 0) < min) failures.push(`counts.${key} ${report.counts[key] ?? 0} < ${min}`);
  }
  if (t.grammarMinExamplesPerPattern && patternsBelow4.length > 0) {
    const bridge = new Set(t.bridgePatternIds ?? []);
    const coreBelow = patternsBelow4.filter((id) => !bridge.has(id));
    if (coreBelow.length > 0) failures.push(`grammar patterns below ${t.grammarMinExamplesPerPattern} examples: ${coreBelow.length}`);
  }
  for (const [type, min] of Object.entries(t.questionTypeMinimums ?? {})) {
    if ((report.questions.byType[type] ?? 0) < min) failures.push(`questionType ${type} ${report.questions.byType[type] ?? 0} < ${min}`);
  }
  const sd = t.scorableDifficulty;
  if (sd && report.questions.scorable > 0) {
    const hardPct = ((report.questions.scorableByDifficulty.hard ?? 0) / report.questions.scorable) * 100;
    const easyPct = ((report.questions.scorableByDifficulty.easy ?? 0) / report.questions.scorable) * 100;
    if (hardPct < sd.hardMinPctOfScorable) failures.push(`scorable hard ${hardPct.toFixed(1)}% < ${sd.hardMinPctOfScorable}%`);
    if (hardPct > sd.hardMaxPctOfScorable) failures.push(`scorable hard ${hardPct.toFixed(1)}% > ${sd.hardMaxPctOfScorable}%`);
    if (easyPct > sd.easyMaxPctOfScorable) failures.push(`scorable easy ${easyPct.toFixed(1)}% > ${sd.easyMaxPctOfScorable}%`);
  }
  const ps = t.passages;
  if (ps) {
    if (report.passages.listeningBelow3Questions.length > 0) failures.push(`listening scripts below ${ps.minListeningQuestionsPerScript} questions: ${report.passages.listeningBelow3Questions.length}`);
    if (report.passages.readingBelow2Questions.length > 0) failures.push(`reading texts below ${ps.minReadingQuestionsPerText} questions: ${report.passages.readingBelow2Questions.length}`);
    if (report.counts.simulations < ps.simulations) failures.push(`simulations ${report.counts.simulations} < ${ps.simulations}`);
    if (ps.simulationQuestionIdsUniqueAcrossSims && report.simulations.reusedIds.length > 0) failures.push(`simulation reused ids: ${report.simulations.reusedIds.join(',')}`);
  }
  if (t.kanji?.usageNoteFilled && report.kanji.usageNoteFilled < t.kanji.usageNoteFilled) {
    failures.push(`kanji usageNoteFilled ${report.kanji.usageNoteFilled} < ${t.kanji.usageNoteFilled}`);
  }
  report.targetFailures = failures;
}

const text = JSON.stringify(report, null, 2) + '\n';
if (outPath) fs.writeFileSync(path.resolve(ROOT, outPath), text);
console.log(text);
if (failures.length > 0) {
  console.error(`OP targets unmet (${failures.length}):`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
