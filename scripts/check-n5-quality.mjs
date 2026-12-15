#!/usr/bin/env node
/**
 * WS-0 — N5 content quality report (see audit/n5-perbaikan-plan.md §7.1).
 *
 * Reads src/data + public/audio/manifest.json + public/audio/listening/*.mp3
 * and writes audit/n5-quality-baseline.json with a compact stdout summary.
 *
 * No dependencies beyond the Node standard library. MP3 durations are
 * computed by parsing MPEG audio frame headers directly (no ffprobe).
 *
 * Run from the repo root:  node scripts/check-n5-quality.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.join(ROOT, 'src', 'data');
const AUDIO_DIR = path.join(ROOT, 'public', 'audio', 'listening');
const AUDIO_MANIFEST = path.join(ROOT, 'public', 'audio', 'manifest.json');
const OUT_FILE = path.join(ROOT, 'audit', 'n5-quality-baseline.json');

const TAIL_MIN_POSITION = 119;

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function readJson(absPath) {
  if (!fs.existsSync(absPath)) throw new Error(`Required file missing: ${path.relative(ROOT, absPath)}`);
  return JSON.parse(fs.readFileSync(absPath, 'utf8'));
}

function listFilesSorted(dir, predicate) {
  if (!fs.existsSync(dir)) throw new Error(`Required directory missing: ${path.relative(ROOT, dir)}`);
  return fs.readdirSync(dir).filter(predicate).sort().map((f) => path.join(dir, f));
}

function walkFiles(dir, predicate, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, predicate, out);
    else if (predicate(entry.name)) out.push(full);
  }
  return out.sort();
}

const round = (x, dp) => {
  const f = 10 ** dp;
  return Math.round(x * f) / f;
};
const round3 = (x) => round(x, 3);

/** Object with keys inserted in sorted order, for deterministic output. */
function countBySorted(items, keyFn) {
  const counts = {};
  for (const item of items) {
    const k = String(keyFn(item));
    counts[k] = (counts[k] || 0) + 1;
  }
  const sorted = {};
  for (const k of Object.keys(counts).sort()) sorted[k] = counts[k];
  return sorted;
}

function medianOf(numbers) {
  if (numbers.length === 0) return 0;
  const s = [...numbers].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function charStats(lengths) {
  const total = lengths.reduce((a, b) => a + b, 0);
  return {
    count: lengths.length,
    totalChars: total,
    medianChars: medianOf(lengths),
    meanChars: lengths.length ? round(total / lengths.length, 2) : 0,
    minChars: lengths.length ? Math.min(...lengths) : 0,
    maxChars: lengths.length ? Math.max(...lengths) : 0,
  };
}

// ---------------------------------------------------------------------------
// Passage text / JP length / question normalization
// ---------------------------------------------------------------------------

/** Join lines' japanese text (each line trimmed, then joined, then trimmed). */
function normalizedPassageText(passage) {
  return (passage.lines || []).map((l) => String(l.japanese ?? '').trim()).join('').trim();
}

/** Length in Unicode code points of the normalized Japanese text. */
function jpCharLength(passage) {
  return [...normalizedPassageText(passage)].length;
}

/**
 * Recursive normalization for duplicate-question detection:
 * strings are trimmed, lowercased, and internal whitespace runs collapsed
 * to a single space; array/object order is preserved as authored (so
 * shuffled answer options are NOT duplicates under this definition).
 */
function normalizeQuestionValue(v) {
  if (typeof v === 'string') return v.trim().toLowerCase().replace(/\s+/g, ' ');
  if (Array.isArray(v)) return v.map(normalizeQuestionValue);
  if (v && typeof v === 'object') {
    const out = {};
    for (const [k, val] of Object.entries(v)) out[k.trim().toLowerCase()] = normalizeQuestionValue(val);
    return out;
  }
  return v ?? null;
}

function normalizedQuestionKey(q) {
  return JSON.stringify({
    prompt: normalizeQuestionValue(q.prompt ?? ''),
    options: normalizeQuestionValue(q.options ?? null),
    correctAnswer: normalizeQuestionValue(q.correctAnswer ?? null),
  });
}

// ---------------------------------------------------------------------------
// MP3 duration by parsing frame headers (no ffprobe)
// ---------------------------------------------------------------------------

const BITRATE_MPEG1_L3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0];
const BITRATE_MPEG2_L3 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0];
const SAMPLE_RATES = {
  'MPEG-1': [44100, 48000, 32000],
  'MPEG-2': [22050, 24000, 16000],
  'MPEG-2.5': [11025, 12000, 8000],
};
const VERSION_BY_BITS = { 3: 'MPEG-1', 2: 'MPEG-2', 0: 'MPEG-2.5' }; // 1 = reserved

/**
 * Walk Layer III frames: skip an ID3v2 tag if present, resync on the
 * 11-bit frame sync, and sum samplesPerFrame/sampleRate per frame.
 * MPEG-1 L3: 1152 samples/frame, frameLen = 144*bitrate/samplerate.
 * MPEG-2/2.5 L3: 576 samples/frame, frameLen = 72*bitrate/samplerate.
 */
function parseMp3(buffer) {
  let offset = 0;
  if (buffer.length >= 10 && buffer.subarray(0, 3).toString('latin1') === 'ID3') {
    const size = ((buffer[6] & 0x7f) << 21) | ((buffer[7] & 0x7f) << 14) | ((buffer[8] & 0x7f) << 7) | (buffer[9] & 0x7f);
    offset = 10 + size + ((buffer[5] & 0x10) ? 10 : 0); // optional footer
  }

  let frames = 0;
  let seconds = 0;
  let firstBitrateKbps = null;
  let firstSampleRate = null;
  let firstVersion = null;

  let i = offset;
  while (i + 4 <= buffer.length) {
    if (!(buffer[i] === 0xff && (buffer[i + 1] & 0xe0) === 0xe0)) { i += 1; continue; }
    const header = buffer.readUInt32BE(i);
    const versionBits = (header >>> 19) & 0x3;
    const layerBits = (header >>> 17) & 0x3;
    const bitrateIdx = (header >>> 12) & 0xf;
    const sampleRateIdx = (header >>> 10) & 0x3;
    const padding = (header >>> 9) & 0x1;

    const version = VERSION_BY_BITS[versionBits];
    if (!version || layerBits !== 0x1 || bitrateIdx === 0 || bitrateIdx === 15 || sampleRateIdx === 3) {
      i += 1; // not a valid Layer III header; resync
      continue;
    }
    const bitrateKbps = (version === 'MPEG-1' ? BITRATE_MPEG1_L3 : BITRATE_MPEG2_L3)[bitrateIdx];
    const sampleRate = SAMPLE_RATES[version][sampleRateIdx];
    const frameLen = (version === 'MPEG-1'
      ? Math.floor((144 * bitrateKbps * 1000) / sampleRate)
      : Math.floor((72 * bitrateKbps * 1000) / sampleRate)) + padding;
    if (frameLen < 4) { i += 1; continue; }

    if (frames === 0) {
      firstBitrateKbps = bitrateKbps;
      firstSampleRate = sampleRate;
      firstVersion = version;
    }
    frames += 1;
    seconds += (version === 'MPEG-1' ? 1152 : 576) / sampleRate;
    i += frameLen;
  }

  return { frames, seconds, bitrateKbps: firstBitrateKbps, sampleRateHz: firstSampleRate, mpegVersion: firstVersion };
}

function sha256Hex(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

// ---------------------------------------------------------------------------
// Load datasets
// ---------------------------------------------------------------------------

const modules = readJson(path.join(DATA, 'curriculum', 'modules.json'));
const units = readJson(path.join(DATA, 'curriculum', 'units.json'));
const pathOrder = readJson(path.join(DATA, 'curriculum', 'path.json')); // ordered lesson contentKeys
const lessonsMeta = readJson(path.join(DATA, 'lessons-meta.json'));
const lessonsOnDisk = walkFiles(path.join(DATA, 'lessons'), (n) => n.endsWith('.json'));

const vocabulary = readJson(path.join(DATA, 'datasets', 'vocabulary', 'vocabulary.json'));
const kanji = readJson(path.join(DATA, 'datasets', 'kanji', 'kanji.json'));
const hiragana = readJson(path.join(DATA, 'datasets', 'writing-system', 'hiragana.json'));
const katakana = readJson(path.join(DATA, 'datasets', 'writing-system', 'katakana.json'));
const grammarPatterns = readJson(path.join(DATA, 'datasets', 'grammar', 'grammar-patterns.json'));
const grammarExamples = readJson(path.join(DATA, 'datasets', 'grammar', 'grammar-examples.json'));
const readingPassages = readJson(path.join(DATA, 'datasets', 'questions', 'reading-passages.json'));
const listeningScripts = readJson(path.join(DATA, 'datasets', 'questions', 'listening-scripts.json'));

const questionFiles = listFilesSorted(
  path.join(DATA, 'datasets', 'questions'),
  (n) => /^questions-module-\d+\.json$/.test(n),
);
const questions = questionFiles.flatMap((f) => readJson(f));
const questionById = new Map(questions.map((q) => [q.contentKey, q]));

const examinationsDir = path.join(DATA, 'datasets', 'examinations');
const lessonPracticeEval = readJson(path.join(examinationsDir, 'lesson-practice-eval.json'));
const practiceSets = readJson(path.join(examinationsDir, 'practice-sets.json'));
const simulations = readJson(path.join(examinationsDir, 'simulations-n5.json'));
const moduleExamFiles = listFilesSorted(examinationsDir, (n) => /^exm-module-\d+\.json$/.test(n));
const moduleExams = moduleExamFiles.flatMap((f) => readJson(f));
const allAssessments = [...lessonPracticeEval, ...practiceSets, ...simulations, ...moduleExams];

const scorableQuestions = questions.filter((q) => q.isScorable === true);

// ---------------------------------------------------------------------------
// Entity counts
// ---------------------------------------------------------------------------

const entityCounts = {
  modules: modules.length,
  units: units.length,
  lessons: lessonsMeta.length,
  lessonsOnDisk: lessonsOnDisk.length,
  lessonsByArea: countBySorted(lessonsMeta, (l) => l.area),
  kana: { hiragana: hiragana.length, katakana: katakana.length, total: hiragana.length + katakana.length },
  vocabulary: vocabulary.length,
  kanji: kanji.length,
  grammarPatterns: grammarPatterns.length,
  grammarExamples: grammarExamples.length,
  grammarExamplesByType: countBySorted(grammarExamples, (e) => e.exampleType),
  readingPassages: readingPassages.length,
  listeningScripts: listeningScripts.length,
  questions: {
    total: questions.length,
    scorable: scorableQuestions.length,
    flashcard: questions.length - scorableQuestions.length,
    byType: countBySorted(questions, (q) => q.questionType),
    scorableByDifficulty: countBySorted(scorableQuestions, (q) => q.difficulty),
  },
  assessments: {
    total: allAssessments.length,
    byType: countBySorted(allAssessments, (a) => a.assessmentType),
  },
};

// ---------------------------------------------------------------------------
// Normalized duplicate passages + JP character lengths
// ---------------------------------------------------------------------------

function duplicatePassageReport(passages) {
  const groupsByText = new Map();
  for (const p of passages) {
    const text = normalizedPassageText(p);
    if (!groupsByText.has(text)) groupsByText.set(text, []);
    groupsByText.get(text).push(p.contentKey);
  }
  const groups = [...groupsByText.entries()]
    .filter(([, keys]) => keys.length > 1)
    .map(([text, keys]) => ({
      jpCharLength: [...text].length,
      count: keys.length,
      contentKeys: [...keys].sort(),
    }))
    .sort((a, b) => a.contentKeys[0].localeCompare(b.contentKeys[0]));
  const inGroups = groups.reduce((s, g) => s + g.count, 0);
  return {
    total: passages.length,
    uniqueTextCount: groupsByText.size,
    duplicateGroupCount: groups.length,
    passagesInDuplicateGroups: inGroups,
    excessDuplicates: passages.length - groupsByText.size,
    groups,
  };
}

function passageCharReport(passages) {
  const perPassage = [...passages]
    .sort((a, b) => a.contentKey.localeCompare(b.contentKey))
    .map((p) => ({ contentKey: p.contentKey, passageType: p.passageType, jpCharLength: jpCharLength(p) }));
  const byType = {};
  for (const type of [...new Set(passages.map((p) => p.passageType))].sort()) {
    byType[type] = charStats(passages.filter((p) => p.passageType === type).map(jpCharLength));
  }
  return { ...charStats(perPassage.map((p) => p.jpCharLength)), byType, perPassage };
}

const readingDup = duplicatePassageReport(readingPassages);
const listeningDup = duplicatePassageReport(listeningScripts);
const readingChars = passageCharReport(readingPassages);
const listeningChars = passageCharReport(listeningScripts);

// ---------------------------------------------------------------------------
// Audio: per-file durations, manifest cross-check, script -> file mapping
// ---------------------------------------------------------------------------

const audioManifest = readJson(AUDIO_MANIFEST);
const manifestFiles = audioManifest.files || {};
const mp3Files = listFilesSorted(AUDIO_DIR, (n) => n.toLowerCase().endsWith('.mp3'));

const perFile = [];
const durationByBasename = new Map(); // "LST-001.mp3" -> seconds
let totalAudioSecondsRaw = 0;
let totalAudioBytes = 0;
for (const file of mp3Files) {
  const buffer = fs.readFileSync(file);
  const parsed = parseMp3(buffer);
  const basename = path.basename(file);
  totalAudioSecondsRaw += parsed.seconds;
  totalAudioBytes += buffer.length;
  durationByBasename.set(basename, parsed.seconds);
  perFile.push({
    file: basename,
    contentKey: basename.replace(/\.mp3$/i, ''),
    bytes: buffer.length,
    frames: parsed.frames,
    seconds: round3(parsed.seconds),
    bitrateKbps: parsed.bitrateKbps,
    sampleRateHz: parsed.sampleRateHz,
    mpegVersion: parsed.mpegVersion,
    sha256: sha256Hex(buffer),
  });
}

// Manifest cross-check (bytes + sha256 per entry).
const diskBasenames = new Set(mp3Files.map((f) => path.basename(f)));
const manifestBasenames = new Map(); // basename -> manifest key
for (const key of Object.keys(manifestFiles)) manifestBasenames.set(path.basename(key), key);
const missingInManifest = [...diskBasenames].filter((b) => !manifestBasenames.has(b)).sort();
const missingOnDisk = [...manifestBasenames.keys()].filter((b) => !diskBasenames.has(b)).sort();
const bytesMismatch = [];
const sha256Mismatch = [];
for (const rec of perFile) {
  const entry = manifestFiles[manifestBasenames.get(rec.file)];
  if (!entry) continue;
  if (entry.bytes !== rec.bytes) bytesMismatch.push(rec.file);
  if (entry.sha256 !== rec.sha256) sha256Mismatch.push(rec.file);
}

// Listening script -> audio file (via the script's audioPath).
const durationByPassageKey = new Map(); // "LST-001" -> seconds
const listeningPerScript = listeningChars.perPassage.map((rec) => {
  const script = listeningScripts.find((p) => p.contentKey === rec.contentKey);
  const basename = script && script.audioPath ? path.basename(script.audioPath) : null;
  const seconds = basename && durationByBasename.has(basename) ? round3(durationByBasename.get(basename)) : null;
  if (seconds !== null) durationByPassageKey.set(rec.contentKey, durationByBasename.get(basename));
  return { ...rec, audioFile: basename, audioSeconds: seconds };
});
const listeningScriptsWithMissingAudio = listeningPerScript
  .filter((r) => r.audioFile && r.audioSeconds === null)
  .map((r) => r.contentKey)
  .sort();

const audioReport = {
  method: 'Parsed MPEG Layer III frame headers directly in Node (no ffprobe): skip ID3v2 if present, validate frame sync/version/layer/bitrate/sample-rate, frameLen = 144*bitrate/sampleRate (MPEG-1) or 72*bitrate/sampleRate (MPEG-2/2.5), duration += samplesPerFrame/sampleRate (1152 or 576). All valid frames counted, including the first (LAME/Xing) frame.',
  fileCount: mp3Files.length,
  totalBytes: totalAudioBytes,
  totalSeconds: round3(totalAudioSecondsRaw),
  manifestEntryCount: Object.keys(manifestFiles).length,
  manifestCheck: {
    missingInManifest,
    missingOnDisk,
    bytesMismatch,
    sha256Mismatch,
    ok: missingInManifest.length === 0 && missingOnDisk.length === 0 && bytesMismatch.length === 0 && sha256Mismatch.length === 0,
  },
  perFile,
  listeningScriptsWithAudioPath: listeningPerScript.filter((r) => r.audioFile).length,
  listeningScriptsWithMissingAudioFile: listeningScriptsWithMissingAudio,
  perListeningScript: listeningPerScript,
};

// ---------------------------------------------------------------------------
// PRAC / EVAL overlap per lesson
// ---------------------------------------------------------------------------

const practiceByLesson = new Map();
const evaluationByLesson = new Map();
for (const a of lessonPracticeEval) {
  if (a.assessmentType === 'lesson_practice') practiceByLesson.set(a.lessonId, a);
  else if (a.assessmentType === 'lesson_evaluation') evaluationByLesson.set(a.lessonId, a);
}

let pracEvalTotalEvalQuestions = 0;
let pracEvalOverlapTotal = 0;
let pracEvalContentOverlapTotal = 0;
const pracEvalPerLesson = [];
for (const lessonId of [...evaluationByLesson.keys()].sort()) {
  const evalAssessment = evaluationByLesson.get(lessonId);
  const pracAssessment = practiceByLesson.get(lessonId) || null;
  const pracIds = new Set(pracAssessment ? pracAssessment.questionIds : []);
  const overlapIds = evalAssessment.questionIds.filter((id) => pracIds.has(id));
  const pracContentKeys = new Set(
    [...pracIds].map((id) => questionById.get(id)).filter(Boolean).map(normalizedQuestionKey),
  );
  const contentOverlapIds = evalAssessment.questionIds.filter((id) => {
    const q = questionById.get(id);
    return q && pracContentKeys.has(normalizedQuestionKey(q));
  });
  pracEvalTotalEvalQuestions += evalAssessment.questionIds.length;
  pracEvalOverlapTotal += overlapIds.length;
  pracEvalContentOverlapTotal += contentOverlapIds.length;
  pracEvalPerLesson.push({
    lessonId,
    practiceContentKey: pracAssessment ? pracAssessment.contentKey : null,
    practiceQuestionCount: pracAssessment ? pracAssessment.questionIds.length : 0,
    evaluationContentKey: evalAssessment.contentKey,
    evaluationQuestionCount: evalAssessment.questionIds.length,
    overlapCount: overlapIds.length,
    overlapQuestionIds: [...overlapIds].sort(),
    normalizedContentOverlapCount: contentOverlapIds.length,
  });
}

const pracEvalReport = {
  method: 'ID intersection between lesson_practice (PRAC) and lesson_evaluation (EVAL) questionIds of the same lesson. normalizedContentOverlapCount additionally counts EVAL questions whose normalized prompt+options+correctAnswer key appears in the same lesson PRAC set (same normalization as duplicate-question detection).',
  practiceLessonCount: practiceByLesson.size,
  evaluationLessonCount: evaluationByLesson.size,
  totalEvaluationQuestions: pracEvalTotalEvalQuestions,
  totalOverlapQuestions: pracEvalOverlapTotal,
  totalNormalizedContentOverlapQuestions: pracEvalContentOverlapTotal,
  perLesson: pracEvalPerLesson,
};

// ---------------------------------------------------------------------------
// Lessons without evaluation, last-8 path positions, tail-only-linked targets
// ---------------------------------------------------------------------------

const lessonByKey = new Map(lessonsMeta.map((l) => [l.contentKey, l]));

const lessonsWithoutEvaluation = lessonsMeta
  .filter((l) => !l.hasEvaluation)
  .sort((a, b) => a.pathPosition - b.pathPosition)
  .map((l) => ({ contentKey: l.contentKey, area: l.area, pathPosition: l.pathPosition, title: l.title }));

const last8PathPositions = pathOrder.slice(-8).map((lessonId, idx) => {
  const meta = lessonByKey.get(lessonId);
  return {
    position: pathOrder.length - 8 + idx + 1,
    lessonId,
    area: meta ? meta.area : null,
    pathPosition: meta ? meta.pathPosition : null,
    hasEvaluation: meta ? meta.hasEvaluation : null,
  };
});

const tailLessons = lessonsMeta
  .filter((l) => l.pathPosition >= TAIL_MIN_POSITION)
  .sort((a, b) => a.pathPosition - b.pathPosition)
  .map((l) => ({
    contentKey: l.contentKey,
    area: l.area,
    pathPosition: l.pathPosition,
    hasEvaluation: l.hasEvaluation,
    title: l.title,
  }));
const tailLessonKeys = new Set(tailLessons.map((l) => l.contentKey));

// Targets (by contentLinks) linked from at least one lesson and ONLY from tail lessons.
function onlyLinkedReport(targetType) {
  const linkedBy = new Map(); // targetId -> Set<lessonKey>
  for (const lesson of lessonsMeta) {
    for (const link of lesson.contentLinks || []) {
      if (link.targetType !== targetType) continue;
      if (!linkedBy.has(link.targetId)) linkedBy.set(link.targetId, new Set());
      linkedBy.get(link.targetId).add(lesson.contentKey);
    }
  }
  const only = [...linkedBy.entries()]
    .filter(([, lessons]) => [...lessons].every((k) => tailLessonKeys.has(k)))
    .map(([id]) => id)
    .sort();
  return { linkedUniqueTargetCount: linkedBy.size, onlyInTailCount: only.length, onlyInTailContentKeys: only };
}

const onlyLinkedTargetsThere = {
  method: `Using lessons-meta.json contentLinks across all lessons: a target counts as linked only in the tail when every lesson linking it has pathPosition >= ${TAIL_MIN_POSITION} (and at least one tail lesson links it).`,
  tailMinPosition: TAIL_MIN_POSITION,
  tailLessonCount: tailLessons.length,
  vocabulary: onlyLinkedReport('vocabulary'),
  kanji: onlyLinkedReport('kanji'),
  grammar: onlyLinkedReport('grammar'),
};

// ---------------------------------------------------------------------------
// Vocabulary not mentioned in any scorable question (TEXTUAL HEURISTIC)
// ---------------------------------------------------------------------------

const scorableHaystacks = scorableQuestions.map((q) =>
  JSON.stringify({
    prompt: q.prompt ?? null,
    options: q.options ?? null,
    correctAnswer: q.correctAnswer ?? null,
    explanation: q.explanation ?? null,
  }),
);

const vocabNotInScorable = [];
for (const v of [...vocabulary].sort((a, b) => a.contentKey.localeCompare(b.contentKey))) {
  const terms = [v.word, v.kana, v.kanjiForm].filter((t) => typeof t === 'string' && t.length > 0);
  const mentioned = terms.some((term) => scorableHaystacks.some((h) => h.includes(term)));
  if (!mentioned) vocabNotInScorable.push({ contentKey: v.contentKey, word: v.word, kana: v.kana });
}

const vocabularyHeuristicReport = {
  method: 'TEXTUAL HEURISTIC ONLY (not a target/use judgment): a vocabulary entry counts as "mentioned" when its word, kana, or kanjiForm (non-empty fields) appears as a substring in the JSON text of {prompt, options, correctAnswer, explanation} of any scorable question. Substring matching can count incidental distractor/context mentions and short words can match inside longer words; absence here only means no textual occurrence in scorable question text, not proof that the word is never assessed.',
  scorableQuestionsSearched: scorableQuestions.length,
  vocabularyTotal: vocabulary.length,
  notMentionedCount: vocabNotInScorable.length,
  notMentioned: vocabNotInScorable,
};

// ---------------------------------------------------------------------------
// Normalized duplicate scorable question groups
// ---------------------------------------------------------------------------

const scorableGroupsByKey = new Map();
for (const q of scorableQuestions) {
  const key = normalizedQuestionKey(q);
  if (!scorableGroupsByKey.has(key)) scorableGroupsByKey.set(key, []);
  scorableGroupsByKey.get(key).push(q);
}
const duplicateScorableGroups = [...scorableGroupsByKey.values()]
  .filter((qs) => qs.length > 1)
  .map((qs) => ({
    count: qs.length,
    questionTypes: [...new Set(qs.map((q) => q.questionType))].sort(),
    prompts: [...new Set(qs.map((q) => String(q.prompt ?? '')))],
    contentKeys: qs.map((q) => q.contentKey).sort(),
  }))
  .sort((a, b) => a.contentKeys[0].localeCompare(b.contentKeys[0]));

const duplicateScorableReport = {
  method: 'Scorable questions grouped by normalized prompt+options+correctAnswer (strings trimmed, lowercased, whitespace collapsed; array/object order preserved as authored, so reordered options are not duplicates). Flashcard (non-scorable) questions excluded.',
  groupCount: duplicateScorableGroups.length,
  questionCount: duplicateScorableGroups.reduce((s, g) => s + g.count, 0),
  groups: duplicateScorableGroups,
};

// ---------------------------------------------------------------------------
// Simulation stats per section
// ---------------------------------------------------------------------------

const jpLengthByPassageKey = new Map();
for (const p of [...readingPassages, ...listeningScripts]) jpLengthByPassageKey.set(p.contentKey, jpCharLength(p));

const simulationReports = simulations.map((sim) => {
  const sections = [...(sim.sections || [])]
    .sort((a, b) => (a.position || 0) - (b.position || 0))
    .map((section) => {
      const resolved = [];
      const missingQuestionIds = [];
      for (const id of section.questionIds || []) {
        const q = questionById.get(id);
        if (q) resolved.push(q);
        else missingQuestionIds.push(id);
      }
      const uniquePassageIds = [...new Set(resolved.map((q) => q.passageId).filter(Boolean))].sort();
      // Audio seconds: simulation questionIds -> passageId -> listening audio file (unique passages only).
      let audioSecondsRaw = 0;
      let readingChars = 0;
      for (const pid of uniquePassageIds) {
        if (durationByPassageKey.has(pid)) audioSecondsRaw += durationByPassageKey.get(pid);
        if (jpLengthByPassageKey.has(pid)) readingChars += jpLengthByPassageKey.get(pid);
      }
      return {
        contentKey: section.contentKey,
        title: section.title,
        position: section.position,
        suggestedMinutes: section.suggestedMinutes ?? null,
        questionCount: (section.questionIds || []).length,
        resolvedQuestionCount: resolved.length,
        missingQuestionIds,
        questionTypes: countBySorted(resolved, (q) => q.questionType),
        difficulties: countBySorted(resolved, (q) => q.difficulty),
        uniquePassageCount: uniquePassageIds.length,
        uniquePassageIds,
        uniquePassageJpChars: readingChars,
        audioSecondsUniquePassages: round3(audioSecondsRaw),
      };
    });
  return {
    contentKey: sim.contentKey,
    title: sim.title,
    questionCount: (sim.questionIds || []).length,
    sections,
  };
});

// ---------------------------------------------------------------------------
// Assemble + write report
// ---------------------------------------------------------------------------

const report = {
  generatedBy: 'scripts/check-n5-quality.mjs',
  baselineReference: 'audit/n5-perbaikan-plan.md §3 (measured values are reported as computed, never forced to expectations)',
  entityCounts,
  duplicatePassages: {
    method: "Normalized text = lines' japanese joined (each line trimmed, then joined, then trimmed). Groups list every normalized text occurring more than once with its contentKeys.",
    reading: readingDup,
    listening: listeningDup,
  },
  characterLengths: {
    method: 'JP character length = Unicode code-point count of the normalized passage text (see duplicatePassages.method). Median is the standard statistical median.',
    reading: readingChars,
    listening: listeningChars,
  },
  audio: audioReport,
  pracEvalOverlap: pracEvalReport,
  lessonsWithoutEvaluation: {
    count: lessonsWithoutEvaluation.length,
    lessons: lessonsWithoutEvaluation,
  },
  pathTail: {
    last8Positions: last8PathPositions,
    tailLessons: {
      minPosition: TAIL_MIN_POSITION,
      count: tailLessons.length,
      lessons: tailLessons,
    },
    onlyLinkedTargetsThere,
  },
  vocabularyInScorableQuestionsHeuristic: vocabularyHeuristicReport,
  duplicateScorableQuestions: duplicateScorableReport,
  simulations: simulationReports,
};

fs.writeFileSync(OUT_FILE, `${JSON.stringify(report, null, 2)}\n`, 'utf8');

// ---------------------------------------------------------------------------
// Compact stdout summary
// ---------------------------------------------------------------------------

const simAudioSummary = simulationReports
  .map((s) => {
    const listening = s.sections.find((sec) => sec.audioSecondsUniquePassages > 0);
    return `${s.contentKey}=${listening ? listening.audioSecondsUniquePassages.toFixed(1) : '0'}s`;
  })
  .join(', ');

console.log('N5 content quality baseline (scripts/check-n5-quality.mjs)');
console.log(
  `modules=${entityCounts.modules} units=${entityCounts.units} lessons=${entityCounts.lessons}` +
    ` kana=${entityCounts.kana.hiragana}+${entityCounts.kana.katakana}=${entityCounts.kana.total}` +
    ` vocab=${entityCounts.vocabulary} kanji=${entityCounts.kanji}` +
    ` grammarPatterns=${entityCounts.grammarPatterns} grammarExamples=${entityCounts.grammarExamples}`,
);
console.log(
  `reading: ${readingDup.total} passages, ${readingDup.uniqueTextCount} unique texts,` +
    ` ${readingDup.duplicateGroupCount} duplicate groups (${readingDup.excessDuplicates} excess),` +
    ` medianChars=${readingChars.medianChars} totalChars=${readingChars.totalChars}`,
);
console.log(
  `listening: ${listeningDup.total} scripts, ${listeningDup.uniqueTextCount} unique texts,` +
    ` ${listeningDup.duplicateGroupCount} duplicate groups (${listeningDup.excessDuplicates} excess),` +
    ` totalChars=${listeningChars.totalChars} medianChars=${listeningChars.medianChars}`,
);
console.log(
  `audio: ${audioReport.fileCount} files, ${audioReport.totalBytes} bytes,` +
    ` ${audioReport.totalSeconds.toFixed(2)}s total; manifest ok=${audioReport.manifestCheck.ok}`,
);
console.log(
  `questions: ${entityCounts.questions.total} total, ${entityCounts.questions.scorable} scorable,` +
    ` ${entityCounts.questions.flashcard} flashcard, ${Object.keys(entityCounts.questions.byType).length} types`,
);
console.log(
  `assessments: ${entityCounts.assessments.total} total ${JSON.stringify(entityCounts.assessments.byType)}`,
);
console.log(
  `PRAC/EVAL overlap: ${pracEvalReport.totalOverlapQuestions}/${pracEvalReport.totalEvaluationQuestions}` +
    ` eval questions also in same-lesson PRAC (${pracEvalReport.evaluationLessonCount} lessons)`,
);
console.log(`lessons without evaluation: ${lessonsWithoutEvaluation.length}`);
console.log(
  `vocab not mentioned in any scorable question text [textual heuristic]:` +
    ` ${vocabularyHeuristicReport.notMentionedCount}/${vocabularyHeuristicReport.vocabularyTotal}`,
);
console.log(
  `duplicate scorable question groups: ${duplicateScorableReport.groupCount} groups / ${duplicateScorableReport.questionCount} questions`,
);
console.log(`simulations: ${simulationReports.length} x ${simulationReports[0]?.questionCount ?? '?'} questions; section audio (unique passages): ${simAudioSummary}`);
console.log(
  `tail lessons >=${TAIL_MIN_POSITION}: ${tailLessons.length}; only-linked there:` +
    ` vocab=${onlyLinkedTargetsThere.vocabulary.onlyInTailCount} kanji=${onlyLinkedTargetsThere.kanji.onlyInTailCount} grammar=${onlyLinkedTargetsThere.grammar.onlyInTailCount}`,
);
console.log(`wrote ${path.relative(ROOT, OUT_FILE)}`);
