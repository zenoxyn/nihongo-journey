import { ArrowLeft, ArrowRight, Headphones, Mic, Search, Square } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { SpeechButton } from '@/src/components/SpeechPlayer';
import { lessons, listeningScripts, loadPassages } from '@/src/content/contentRegistry';
import {
  gradeDictationSession,
  type DictationSessionResult,
} from '@/src/services/Dictation';
import { speechController } from '@/src/services/SpeechService';
import type { Passage } from '@/src/types/content';

interface ShadowingError {
  index: number;
  message: string;
}

const UNSUPPORTED_RECORDING_MESSAGE =
  'Browser ini tidak mendukung perekaman suara, jadi meniru pengucapan tidak dapat digunakan di perangkat ini.';
const PERMISSION_RECORDING_MESSAGE =
  'Izin mikrofon ditolak atau mikrofon tidak tersedia. Izinkan akses mikrofon untuk merekam suara, atau lanjutkan latihan tanpa meniru pengucapan.';

function lessonTitleFor(lessonId: string): string {
  return lessons.find((lesson) => lesson.contentKey === lessonId)?.title ?? 'Materi listening';
}

// Jenis naskah = materi listening tempatnya berada, tanpa prefix "Listening: ".
function scriptTypeLabel(lessonId: string): string {
  return lessonTitleFor(lessonId).replace(/^Listening:\s*/i, '');
}

function formatElapsed(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export default function DictationPage() {
  const [scripts, setScripts] = useState<Passage[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [scriptQuery, setScriptQuery] = useState('');
  const [scriptType, setScriptType] = useState('all');
  const [inputs, setInputs] = useState<string[]>([]);
  const [sessionResult, setSessionResult] = useState<DictationSessionResult | null>(null);

  const [recordings, setRecordings] = useState<Record<number, string>>({});
  const [recordingIndex, setRecordingIndex] = useState<number | null>(null);
  const [recordingElapsed, setRecordingElapsed] = useState(0);
  const [shadowingError, setShadowingError] = useState<ShadowingError | null>(null);

  const recordingsRef = useRef<Map<number, string>>(new Map());
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const discardRecordingRef = useRef(false);
  const recordingIndexRef = useRef<number | null>(null);
  const recordingStartedAtRef = useRef<number | null>(null);

  // Passages are lazy-loaded: await the registry loader first, then snapshot
  // the live `listeningScripts` array it mutated in place.
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    void (async () => {
      try {
        await loadPassages();
        if (!cancelled) setScripts([...listeningScripts]);
      } catch {
        if (!cancelled) {
          setLoadError('Gagal memuat naskah listening. Silakan coba lagi.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadAttempt]);

  const clearRecordingTimer = () => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const stopStreamTracks = (stream: MediaStream | null) => {
    stream?.getTracks().forEach((track) => track.stop());
  };

  const revokeAllRecordings = () => {
    recordingsRef.current.forEach((url) => URL.revokeObjectURL(url));
    recordingsRef.current.clear();
    setRecordings({});
  };

  /**
   * Stop the active recorder (if any). When `discard` is true the captured
   * audio is thrown away instead of becoming a playback (used when the
   * user switches script or leaves the page); the recorder's onstop
   * handler checks the flag. Object URLs are revoked on discard/unmount.
   */
  const stopActiveRecording = (discard: boolean) => {
    discardRecordingRef.current = discard;
    clearRecordingTimer();
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        // Recorder already stopped by the browser; onstop may not fire.
        stopStreamTracks(streamRef.current);
        streamRef.current = null;
        recorderRef.current = null;
        recordingIndexRef.current = null;
        setRecordingIndex(null);
        setRecordingElapsed(0);
      }
    } else {
      stopStreamTracks(streamRef.current);
      streamRef.current = null;
      recorderRef.current = null;
      recordingIndexRef.current = null;
      setRecordingIndex(null);
      setRecordingElapsed(0);
    }
  };

  // Stop recorder + TTS and revoke every recording URL on unmount.
  useEffect(() => {
    return () => {
      discardRecordingRef.current = true;
      if (timerRef.current !== null) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          // Ignore: page is going away anyway.
        }
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      recorderRef.current = null;
      recordingsRef.current.forEach((url) => URL.revokeObjectURL(url));
      recordingsRef.current.clear();
      try {
        speechController.stop();
      } catch {
        // Ignore speech cleanup errors on unmount.
      }
    };
  }, []);

  const startRecording = async (index: number) => {
    setShadowingError(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setShadowingError({ index, message: UNSUPPORTED_RECORDING_MESSAGE });
      return;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setShadowingError({ index, message: PERMISSION_RECORDING_MESSAGE });
      return;
    }

    let recorder: MediaRecorder;
    try {
      // No forced mimeType: use the browser default.
      recorder = new MediaRecorder(stream);
    } catch {
      stopStreamTracks(stream);
      setShadowingError({ index, message: UNSUPPORTED_RECORDING_MESSAGE });
      return;
    }

    chunksRef.current = [];
    discardRecordingRef.current = false;
    recorderRef.current = recorder;
    streamRef.current = stream;

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        chunksRef.current.push(event.data);
      }
    };

    recorder.onerror = () => {
      stopStreamTracks(stream);
      if (recorderRef.current === recorder) {
        recorderRef.current = null;
        streamRef.current = null;
        clearRecordingTimer();
        recordingIndexRef.current = null;
        recordingStartedAtRef.current = null;
        setRecordingIndex(null);
        setRecordingElapsed(0);
      }
      if (!discardRecordingRef.current) {
        setShadowingError({
          index,
          message:
            'Perekaman suara gagal di tengah jalan. Coba lagi, atau lanjutkan latihan tanpa meniru pengucapan.',
        });
      }
    };

    recorder.onstop = () => {
      stopStreamTracks(stream);
      const isCurrent = recorderRef.current === recorder;
      if (isCurrent) {
        recorderRef.current = null;
        streamRef.current = null;
        clearRecordingTimer();
        recordingIndexRef.current = null;
        setRecordingIndex(null);
        setRecordingElapsed(0);
      }
      const startedAtMs = recordingStartedAtRef.current;
      recordingStartedAtRef.current = null;
      if (discardRecordingRef.current || !isCurrent) return;

      // Ketukan berhenti yang tidak sengaja (<0,4 detik) menghasilkan klip
      // yang di player tampil 0:00 dan terasa rusak. Buang dengan pesan jelas
      // alih-alih menampilkan player yang seolah gagal.
      if (startedAtMs !== null && Date.now() - startedAtMs < 400) {
        chunksRef.current = [];
        setShadowingError({
          index,
          message:
            'Rekaman terlalu pendek. Tekan “Rekam suaramu”, tunggu hingga mulai merekam, ucapkan kalimatnya, lalu tekan Berhenti.',
        });
        return;
      }

      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || '' });
      chunksRef.current = [];
      if (blob.size === 0) {
        setShadowingError({
          index,
          message: 'Hasil rekaman kosong. Coba rekam lagi lebih dekat ke mikrofon.',
        });
        return;
      }
      const previousUrl = recordingsRef.current.get(index);
      if (previousUrl) URL.revokeObjectURL(previousUrl);
      const url = URL.createObjectURL(blob);
      recordingsRef.current.set(index, url);
      setRecordings((prev) => ({ ...prev, [index]: url }));
    };

    try {
      recorder.start();
    } catch {
      stopStreamTracks(stream);
      recorderRef.current = null;
      streamRef.current = null;
      setShadowingError({ index, message: UNSUPPORTED_RECORDING_MESSAGE });
      return;
    }

    recordingIndexRef.current = index;
    setRecordingIndex(index);
    setRecordingElapsed(0);
    const startedAt = Date.now();
    recordingStartedAtRef.current = startedAt;
    clearRecordingTimer();
    timerRef.current = setInterval(() => {
      if (recorderRef.current === recorder) {
        setRecordingElapsed(Math.floor((Date.now() - startedAt) / 1000));
      }
    }, 250);
  };

  const selectScript = (passage: Passage) => {
    stopActiveRecording(true);
    revokeAllRecordings();
    try {
      speechController.stop();
    } catch {
      // Ignore speech cleanup errors when switching scripts.
    }
    setSelectedId(passage.contentKey);
    setInputs(passage.lines.map(() => ''));
    setSessionResult(null);
    setShadowingError(null);
    setRecordingElapsed(0);
  };

  const backToList = () => {
    stopActiveRecording(true);
    revokeAllRecordings();
    try {
      speechController.stop();
    } catch {
      // Ignore speech cleanup errors when leaving the exercise.
    }
    setSelectedId(null);
    setInputs([]);
    setSessionResult(null);
    setShadowingError(null);
    setRecordingElapsed(0);
  };

  const selected = scripts.find((s) => s.contentKey === selectedId) ?? null;

  const trimmedQuery = scriptQuery.trim().toLowerCase();

  // Tipe yang benar-benar ada di daftar, urut kemunculan pertama, plus hitungannya.
  const scriptTypes: Array<{ lessonId: string; label: string; count: number }> = [];
  for (const script of scripts) {
    const existing = scriptTypes.find((type) => type.lessonId === script.lessonId);
    if (existing) {
      existing.count += 1;
    } else {
      scriptTypes.push({
        lessonId: script.lessonId,
        label: scriptTypeLabel(script.lessonId),
        count: 1,
      });
    }
  }

  const filteredScripts = scripts.filter(
    (script) =>
      (scriptType === 'all' || script.lessonId === scriptType) &&
      (trimmedQuery === '' ||
        script.title.toLowerCase().includes(trimmedQuery) ||
        lessonTitleFor(script.lessonId).toLowerCase().includes(trimmedQuery))
  );

  const handleInputChange = (index: number, value: string) => {
    setInputs((prev) => prev.map((current, i) => (i === index ? value : current)));
    // Editing after checking invalidates the old grade (and hides the key).
    if (sessionResult !== null) setSessionResult(null);
  };

  const handleCheck = () => {
    if (!selected) return;
    const targets = selected.lines.map((line) => line.japanese);
    setSessionResult(gradeDictationSession(inputs, targets));
  };

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-[var(--color-text)] theme-display flex items-center gap-2">
          <Headphones className="w-6 h-6 text-[var(--color-primary)] shrink-0" aria-hidden="true" />
          Latihan Mendengar
        </h1>
        {/* Deskripsi hanya di daftar/loading: di tampilan latihan judul naskah +
            satu baris instruksi sudah cukup, teks panjang di atas latihan bikin
            latihan tenggelam di bawah lipatan layar. */}
        {selected === null && (
          <p className="text-sm text-[var(--color-text-secondary)]">
            Dengarkan setiap kalimat, tuliskan yang kamu dengar, lalu periksa — atau rekam
            suaramu untuk meniru pengucapan.
          </p>
        )}
      </header>

      {loading ? (
        <p role="status" className="theme-card p-6 text-center text-sm text-[var(--color-muted)]">
          Memuat naskah listening…
        </p>
      ) : loadError !== null ? (
        <section className="theme-card p-6 space-y-3 text-center">
          <p role="alert" className="text-sm font-medium text-[var(--color-danger)]">
            {loadError}
          </p>
          <button
            type="button"
            onClick={() => setLoadAttempt((attempt) => attempt + 1)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 theme-btn-primary text-sm font-medium"
          >
            Coba lagi
          </button>
        </section>
      ) : selected === null ? (
        <section aria-label="Pilih naskah listening" className="space-y-3">
          <h2 className="text-sm sm:text-base font-semibold text-[var(--color-text)]">
            Pilih naskah listening
          </h2>
          {scripts.length === 0 ? (
            <p className="theme-card p-6 text-center text-sm text-[var(--color-muted)]">
              Belum ada naskah listening yang tersedia.
            </p>
          ) : (
            <>
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="dictation-script-search"
                    className="block text-xs font-medium text-[var(--color-text-secondary)]"
                  >
                    Cari naskah
                  </label>
                  <div className="relative max-w-md">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]"
                      aria-hidden="true"
                    />
                    <input
                      id="dictation-script-search"
                      type="search"
                      value={scriptQuery}
                      onChange={(event) => setScriptQuery(event.target.value)}
                      placeholder="Cari judul atau materi, misalnya “keluarga”…"
                      className="theme-input w-full py-2.5 pl-9 pr-3 text-sm"
                    />
                  </div>
                </div>

                {scriptTypes.length > 1 && (
                  <div className="space-y-1.5">
                    {/* Mobile: dropdown ringkas (chip memenuhi layar ke bawah) */}
                    <div className="space-y-1.5 sm:hidden">
                      <label
                        htmlFor="dictation-script-type-select"
                        className="block text-xs font-medium text-[var(--color-text-secondary)]"
                      >
                        Filter tipe
                      </label>
                      <select
                        id="dictation-script-type-select"
                        value={scriptType}
                        onChange={(event) => setScriptType(event.target.value)}
                        className="theme-input w-full px-3 py-2.5 text-sm"
                      >
                        <option value="all">Semua ({scripts.length})</option>
                        {scriptTypes.map((type) => (
                          <option key={type.lessonId} value={type.lessonId}>
                            {type.label} ({type.count})
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Desktop/tablet: chip */}
                    <div className="hidden space-y-1.5 sm:block">
                      <span
                        id="dictation-script-type-label"
                        className="block text-xs font-medium text-[var(--color-text-secondary)]"
                      >
                        Filter tipe
                      </span>
                      <div
                        role="group"
                        aria-labelledby="dictation-script-type-label"
                        className="flex flex-wrap gap-1.5"
                      >
                        <button
                          type="button"
                          aria-pressed={scriptType === 'all'}
                          onClick={() => setScriptType('all')}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium ${
                            scriptType === 'all' ? 'theme-btn-primary' : 'theme-btn-secondary'
                          }`}
                        >
                          Semua
                          <span className="tabular-nums opacity-75">{scripts.length}</span>
                        </button>
                        {scriptTypes.map((type) => (
                          <button
                            key={type.lessonId}
                            type="button"
                            aria-pressed={scriptType === type.lessonId}
                            onClick={() => setScriptType(type.lessonId)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium ${
                              scriptType === type.lessonId
                                ? 'theme-btn-primary'
                                : 'theme-btn-secondary'
                            }`}
                          >
                            {type.label}
                            <span className="tabular-nums opacity-75">{type.count}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {(trimmedQuery !== '' || scriptType !== 'all') && (
                  <p role="status" className="text-xs text-[var(--color-muted)]">
                    Menampilkan {filteredScripts.length} dari {scripts.length} naskah
                  </p>
                )}
              </div>

              {filteredScripts.length === 0 ? (
                <div className="theme-card p-6 space-y-3 text-center">
                  <p className="text-sm text-[var(--color-muted)]">
                    Tidak ada naskah yang cocok dengan “{scriptQuery.trim()}”.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setScriptQuery('');
                      setScriptType('all');
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 theme-btn-secondary text-sm font-medium"
                  >
                    Hapus pencarian dan filter
                  </button>
                </div>
              ) : (
                <ul className="space-y-3">
                  {filteredScripts.map((script) => (
                    <li
                      key={script.contentKey}
                      className="theme-card-interactive group relative p-4"
                    >
                      <div className="space-y-1.5">
                        <h3 className="text-sm sm:text-base font-semibold text-[var(--color-text)]">
                          {script.title}
                        </h3>
                        <p className="text-xs text-[var(--color-muted)]">
                          {lessonTitleFor(script.lessonId)} · {script.lines.length} kalimat
                        </p>
                        <span
                          aria-hidden="true"
                          className="theme-btn-primary inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium"
                        >
                          Mulai latihan
                          <ArrowRight
                            className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                            aria-hidden="true"
                          />
                        </span>
                      </div>
                      {/* Stretched button: the whole card is the click target (one
                          tab stop per script); the visible chip is decorative, so
                          the accessible name stays “Pilih <judul>”. */}
                      <button
                        type="button"
                        onClick={() => selectScript(script)}
                        aria-label={`Pilih ${script.title}`}
                        className="absolute inset-0 cursor-pointer rounded-[inherit]"
                      />
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </section>
      ) : (
        <section aria-label="Latihan mendengar" className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <h2 className="text-base sm:text-lg font-semibold text-[var(--color-text)]">
                {selected.title}
              </h2>
              <p className="text-xs text-[var(--color-muted)]">
                {lessonTitleFor(selected.lessonId)} · {selected.lines.length} kalimat
              </p>
            </div>
            <button
              type="button"
              onClick={backToList}
              aria-label="Kembali ke daftar naskah"
              className="inline-flex shrink-0 items-center gap-1.5 px-3 py-2 theme-btn-secondary text-sm font-medium"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Kembali
            </button>
          </div>

          <p className="text-sm text-[var(--color-text-secondary)]">
            Dengarkan, tuliskan yang kamu dengar, lalu tekan Periksa.
          </p>

          {selected.lines.length === 0 ? (
            <p className="theme-card p-6 text-center text-sm text-[var(--color-muted)]">
              Naskah ini tidak memiliki kalimat untuk didiktekan.
            </p>
          ) : (
            <ol className="space-y-4">
              {selected.lines.map((line, index) => {
                const isRecordingThis = recordingIndex === index;
                const anotherRecording = recordingIndex !== null && !isRecordingThis;
                const result = sessionResult?.results[index];
                return (
                  <li key={index} className="theme-card p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[var(--color-text)]">
                        Kalimat {index + 1}
                        {line.speaker && (
                          <span className="ml-2 text-xs font-medium text-[var(--color-primary)]">
                            Pembicara {line.speaker}
                          </span>
                        )}
                      </h3>
                      <SpeechButton
                        speechId={`dictation-${selected.contentKey}-${index}`}
                        text={line.japanese}
                        label="Dengarkan"
                        accessibleLabel={`Putar audio kalimat ${index + 1}`}
                      />
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor={`dictation-input-${index}`}
                        className="block text-xs font-medium text-[var(--color-text-secondary)]"
                      >
                        Kana/kanji yang kamu dengar
                      </label>
                      <input
                        id={`dictation-input-${index}`}
                        type="text"
                        aria-label={`Tuliskan kalimat ${index + 1}`}
                        lang="ja"
                        autoComplete="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        placeholder="Ketik yang kamu dengar…"
                        value={inputs[index] ?? ''}
                        onChange={(event) => handleInputChange(index, event.target.value)}
                        className="theme-input w-full px-3 py-2.5 text-sm"
                      />
                    </div>

                    <div className="space-y-2 border-t theme-divider pt-3">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                        Meniru Pengucapan
                      </p>
                      {isRecordingThis ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <p role="status" className="text-sm text-[var(--color-text)]">
                            Sedang merekam… {formatElapsed(recordingElapsed)}
                          </p>
                          <button
                            type="button"
                            aria-label={`Berhenti merekam kalimat ${index + 1}`}
                            onClick={() => stopActiveRecording(false)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 theme-btn-danger text-sm font-medium"
                          >
                            <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                            Berhenti
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={anotherRecording}
                          onClick={() => void startRecording(index)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 theme-btn-secondary text-sm font-medium disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          <Mic className="w-4 h-4" aria-hidden="true" />
                          Rekam suaramu
                        </button>
                      )}

                      {shadowingError !== null && shadowingError.index === index && (
                        <p role="alert" className="text-sm text-[var(--color-danger)]">
                          {shadowingError.message}
                        </p>
                      )}

                      {recordings[index] && (
                        <div className="space-y-1">
                          <p className="text-xs font-medium text-[var(--color-text-secondary)]">
                            Hasil rekamanmu
                          </p>
                          <audio
                            controls
                            src={recordings[index]}
                            preload="metadata"
                            aria-label={`Hasil rekaman kalimat ${index + 1}`}
                            onError={() => {
                              const url = recordingsRef.current.get(index);
                              if (url) {
                                URL.revokeObjectURL(url);
                                recordingsRef.current.delete(index);
                              }
                              setRecordings((prev) => {
                                const next = { ...prev };
                                delete next[index];
                                return next;
                              });
                              setShadowingError({
                                index,
                                message:
                                  'Hasil rekaman tidak bisa diputar di browser ini. Coba rekam ulang.',
                              });
                            }}
                            className="w-full max-w-md"
                          />
                        </div>
                      )}
                    </div>

                    {sessionResult !== null && (
                      <div
                        role="status"
                        className="space-y-1 border-t theme-divider pt-3 text-sm"
                      >
                        <p
                          className={`font-semibold ${
                            result
                              ? 'text-[var(--color-success)]'
                              : 'text-[var(--color-danger)]'
                          }`}
                        >
                          {result ? 'Benar' : 'Salah'}
                        </p>
                        <p className="text-[var(--color-text)]">
                          <span className="font-medium">Jawaban benar: </span>
                          <span lang="ja">{line.japanese}</span>
                          {line.reading && line.reading !== line.japanese && (
                            <span lang="ja" className="text-[var(--color-text-secondary)]">
                              {' '}
                              ({line.reading})
                            </span>
                          )}
                        </p>
                        {line.translationId && (
                          <p className="text-[var(--color-text-secondary)]">
                            Artinya: {line.translationId}
                          </p>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          )}

          {selected.lines.length > 0 && (
            <div className="space-y-3">
              <button
                type="button"
                onClick={handleCheck}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 theme-btn-primary text-sm font-semibold"
              >
                Periksa
              </button>
              {sessionResult !== null && (
                <p
                  role="status"
                  aria-live="polite"
                  className="theme-banner-success px-4 py-3 text-sm font-semibold"
                >
                  Skor: {sessionResult.correct}/{sessionResult.total}
                </p>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
