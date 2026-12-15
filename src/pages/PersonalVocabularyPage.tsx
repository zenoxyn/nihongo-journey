import { Edit3, Plus, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { JapaneseText } from '@/src/components/JapaneseText';
import { sanitizeLegacyNoteText } from '@/src/components/displayLabels';
import { useApp } from '@/src/context/AppContext';
import { searchPersonalVocabulary } from '@/src/services';
import { storageErrorMessage } from '@/src/services/storageErrorToast';
import { useTheme } from '@/src/theme';

export default function PersonalVocabularyPage() {
  const { services, revision, bumpRevision, showToast } = useApp();
  void revision;
  const { labels } = useTheme();

  const [query, setQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const list = services.personalVocab.listActive();
  const filtered = useMemo(() => searchPersonalVocabulary(query, list), [query, list]);

  const handleDelete = (id: string) => {
    try {
      services.personalVocab.softDelete(id, new Date().toISOString());
    } catch (err) {
      showToast(storageErrorMessage(err), 'error');
      return;
    }
    setConfirmDeleteId(null);
    bumpRevision();
    showToast('Kosakata pribadi dihapus & kartu pengulangan terkait ditangguhkan.', 'info');
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3 sm:gap-4">
        <div className="space-y-0.5 sm:space-y-1">
          <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-[var(--color-text)] theme-display">
            {labels.personalVocabTitle}
          </h1>
          <p className="text-xs sm:text-sm text-[var(--color-text-secondary)]">
            <span className="sm:hidden">Catatan kata pribadi otomatis masuk antrean Pengulangan.</span>
            <span className="hidden sm:inline">
              Simpan catatan kata pribadi Anda sendiri. Setiap kata baru otomatis didaftarkan ke
              antrean Pengulangan.
            </span>
          </p>
        </div>
        <Link
          to="/personal-vocabulary/new"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 sm:py-2.5 theme-btn-primary text-xs sm:text-sm font-medium"
        >
          <Plus className="w-4 h-4" />
          Tambah Kata Baru
        </Link>
      </header>

      <div className="relative">
        <Search className="w-4 h-4 text-[var(--color-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari kosakata pribadi Anda..."
          aria-label="Cari kosakata pribadi Anda"
          className="w-full pl-9 pr-3 py-2.5 text-sm theme-input"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="theme-card p-8 text-center space-y-3">
          <p className="text-sm text-[var(--color-muted)]">
            {list.length === 0
              ? 'Belum ada kosakata pribadi yang disimpan.'
              : 'Tidak ada hasil yang cocok.'}
          </p>
          {list.length === 0 && (
            <Link
              to="/personal-vocabulary/new"
              className="inline-flex items-center gap-1.5 px-4 py-2 theme-btn-primary text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              Buat Kosakata Pertama
            </Link>
          )}
        </div>
      ) : (
        <div className="theme-card theme-divide overflow-hidden">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <JapaneseText text={item.word} reading={item.reading} />
                <div className="text-sm font-medium text-[var(--color-text)]">
                  {item.meaningId}
                </div>
                {item.ownSentence && (
                  <div className="text-xs text-[var(--color-text-secondary)]">
                    <span className="text-[var(--color-muted)]">Kalimatku: </span>
                    <span lang="ja">{item.ownSentence}</span>
                  </div>
                )}
                {item.notes && (
                  <div className="text-xs text-[var(--color-muted)]">
                    {sanitizeLegacyNoteText(item.notes)}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Link
                  to={`/personal-vocabulary/${item.id}/edit`}
                  className="inline-flex items-center gap-1 px-3 py-2 sm:py-1.5 theme-btn-secondary text-xs font-medium"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Ubah
                </Link>
                {confirmDeleteId === item.id ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="px-3 py-2 sm:py-1.5 theme-btn-danger text-xs font-medium"
                    >
                      Hapus
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2.5 py-2 sm:py-1.5 text-xs text-[var(--color-text-secondary)]"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(item.id)}
                    aria-label={`Hapus ${item.word}`}
                    className="inline-flex items-center gap-1 px-3 py-2 sm:py-1.5 rounded-lg border border-[var(--color-border)] text-xs font-medium text-[var(--color-danger)] hover:bg-[var(--color-danger-bg)]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
