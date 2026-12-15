import { ArrowLeft, Check, NotebookPen, PlusCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { levelLabel } from '@/src/components/displayLabels';
import { JapaneseText } from '@/src/components/JapaneseText';
import { SpeechButton } from '@/src/components/SpeechPlayer';
import { getVocabularyById, loadVocabulary } from '@/src/content/contentRegistry';
import { useApp } from '@/src/context/AppContext';
import { storageErrorMessage } from '@/src/services/storageErrorToast';
import { useTheme } from '@/src/theme';

export default function VocabularyDetailPage() {
  const { vocabId = '' } = useParams();
  const navigate = useNavigate();
  const { services, bumpRevision, revision, showToast } = useApp();
  void revision;
  const { labels } = useTheme();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void loadVocabulary().then(() => {
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [vocabId]);

  const entry = getVocabularyById(vocabId);
  if (!entry && !ready) {
    return (
      <div className="theme-card p-8 text-center text-sm text-[var(--color-muted)]">
        Memuat kosakata...
      </div>
    );
  }
  if (!entry) {
    return (
      <div className="theme-card p-6 space-y-3">
        <h1 className="text-xl font-semibold theme-display">Kosakata tidak ditemukan</h1>
        <Link to="/dictionary" className="text-sm text-[var(--color-primary)] hover:underline">
          ← Kembali ke {labels.navDictionary}
        </Link>
      </div>
    );
  }

  const existingCard = services.review.findCardByTarget('vocabulary', entry.contentKey);

  const handleAddToSrs = () => {
    let res: ReturnType<typeof services.review.enrollCard>;
    try {
      res = services.review.enrollCard('vocabulary', entry.contentKey, new Date().toISOString());
    } catch (err) {
      showToast(storageErrorMessage(err), 'error');
      return;
    }
    bumpRevision();
    showToast(
      res.created
        ? `"${entry.word}" ditambahkan ke antrean pengulangan.`
        : `"${entry.word}" sudah ada di Pengulangan.`,
      'success'
    );
  };

  const handleSavePersonal = () => {
    let item: ReturnType<typeof services.personalVocab.create>;
    try {
      item = services.personalVocab.create(
        {
          word: entry.word,
          reading: entry.kana,
          meaningId: entry.meaningId,
          notes: entry.usageNote,
          vocabularyEntryId: entry.contentKey,
        },
        new Date().toISOString(),
      );
    } catch (err) {
      showToast(storageErrorMessage(err), 'error');
      return;
    }
    bumpRevision();
    showToast(`Disalin ke ${labels.personalVocabTitle}.`, 'success');
    navigate(`/personal-vocabulary/${item.id}/edit`);
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <Link
        to="/dictionary"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Kembali ke {labels.navDictionary}
      </Link>

      <header className="theme-card p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className="text-xs text-[var(--color-muted)]">
              {entry.posLabel} · {entry.category} · Level {levelLabel(entry.levelCode)}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <JapaneseText
                text={entry.word}
                reading={entry.kana}
                romaji={entry.romaji}
                className="text-3xl sm:text-4xl font-bold text-[var(--color-primary)]"
                readingClassName="text-sm text-[var(--color-text-secondary)]"
                romajiClassName="text-sm text-[var(--color-muted)]"
              />
              <SpeechButton
                speechId={`vocab-word-${entry.contentKey}`}
                text={entry.word}
                label="Dengarkan"
              />
            </div>
            <div className="text-xl font-semibold text-[var(--color-text)]">{entry.meaningId}</div>
            {entry.pitchAccent !== null && entry.pitchAccent !== undefined && (
              <div className="text-xs text-[var(--color-text-secondary)] tabular-nums">
                Aksen: pola {entry.pitchAccent}
                {entry.pitchAccent === 0 ? ' (heiban — semua nada datar)' : ''}
                {entry.pitchAccent === 1 ? ' (atamadaka — jatuh setelah suku pertama)' : ''}
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto shrink-0">
            <button
              type="button"
              onClick={handleAddToSrs}
              className={`w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 text-xs font-medium ${
                existingCard ? 'theme-banner-success rounded-lg' : 'theme-btn-primary'
              }`}
            >
              {existingCard ? <Check className="w-4 h-4" /> : <PlusCircle className="w-4 h-4" />}
              {existingCard ? 'Sudah di Pengulangan' : 'Tambahkan ke Pengulangan'}
            </button>
            <button
              type="button"
              onClick={handleSavePersonal}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 theme-btn-secondary text-xs font-medium"
            >
              <NotebookPen className="w-4 h-4" />
              Salin ke {labels.personalVocabTitle}
            </button>
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-3 pt-3 border-t theme-divider text-sm">
          <div>
            <div className="text-xs text-[var(--color-muted)]">Bentuk Kanji</div>
            <div lang="ja" className="font-medium text-[var(--color-text)]">
              {entry.kanjiForm ?? '— (ditulis kana)'}
            </div>
          </div>
          <div>
            <div className="text-xs text-[var(--color-muted)]">Jenis Kata</div>
            <div className="font-medium text-[var(--color-text)]">
              {entry.posLabel}
            </div>
          </div>
          <div>
            <div className="text-xs text-[var(--color-muted)]">Golongan Kata Kerja</div>
            <div className="font-medium text-[var(--color-text)]">
              {entry.verbGroup ? `Grup ${entry.verbGroup}` : '—'}
            </div>
          </div>
        </div>
      </header>

      <section className="theme-card p-4 sm:p-6 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[var(--color-text)] theme-display">
            Contoh Kalimat
          </h2>
          <SpeechButton
            speechId={`vocab-example-${entry.contentKey}`}
            text={entry.exampleJp}
            size="xs"
            label="Dengarkan"
          />
        </div>
        <JapaneseText
          text={entry.exampleJp}
          reading={entry.exampleReading}
          romaji={entry.exampleRomaji}
        />
        <p className="text-sm text-[var(--color-text-secondary)]">{entry.exampleTranslationId}</p>
        {entry.usageNote && (
          <div className="pt-3 border-t theme-divider text-xs text-[var(--color-text-secondary)]">
            <span className="font-semibold text-[var(--color-text)]">Catatan penggunaan: </span>
            {entry.usageNote}
          </div>
        )}
      </section>
    </div>
  );
}
