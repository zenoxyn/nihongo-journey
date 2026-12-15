import { ArrowLeft, Save } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useApp } from '@/src/context/AppContext';
import { useTheme } from '@/src/theme';

export default function PersonalVocabularyFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { services, bumpRevision, showToast } = useApp();
  const { labels } = useTheme();

  const existing = id ? services.personalVocab.getById(id) : undefined;

  const [word, setWord] = useState(existing?.word ?? '');
  const [reading, setReading] = useState(existing?.reading ?? '');
  const [meaningId, setMeaningId] = useState(existing?.meaningId ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [ownSentence, setOwnSentence] = useState(existing?.ownSentence ?? '');
  const [error, setError] = useState<string | null>(null);

  if (isEdit && !existing) {
    return (
      <div className="theme-card p-6 space-y-3">
        <h1 className="text-xl font-semibold text-[var(--color-text)] theme-display">
          {labels.personalVocabTitle} tidak ditemukan
        </h1>
        <Link
          to="/personal-vocabulary"
          className="text-sm text-[var(--color-primary)] hover:underline"
        >
          ← Kembali ke {labels.personalVocabTitle}
        </Link>
      </div>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const now = new Date().toISOString();
    try {
      if (isEdit && id) {
        services.personalVocab.update(id, { word, reading, meaningId, notes, ownSentence }, now);
        showToast('Kosakata pribadi diperbarui.', 'success');
      } else {
        services.personalVocab.create({ word, reading, meaningId, notes, ownSentence }, now);
        showToast('Kosakata pribadi ditambahkan & didaftarkan ke Pengulangan.', 'success');
      }
      bumpRevision();
      navigate('/personal-vocabulary');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan kosakata.');
    }
  };

  return (
    <div className="space-y-6 max-w-xl">
      <Link
        to="/personal-vocabulary"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Kembali ke {labels.personalVocabTitle}
      </Link>

      <form onSubmit={handleSubmit} className="theme-card p-4 sm:p-6 space-y-4">
        <h1 className="text-xl font-bold text-[var(--color-text)] theme-display">
          {isEdit ? `Ubah ${labels.personalVocabTitle}` : `Tambah ${labels.personalVocabTitle}`}
        </h1>

        {error && <div className="p-3 theme-banner-danger text-xs">{error}</div>}

        <div className="space-y-1">
          <label
            htmlFor="pv-word"
            className="block text-xs font-medium text-[var(--color-text-secondary)]"
          >
            Kata Bahasa Jepang <span className="text-[var(--color-danger)]">*</span>
          </label>
          <input
            id="pv-word"
            type="text"
            required
            value={word}
            onChange={(e) => setWord(e.target.value)}
            placeholder="Contoh: 桜 atau さくら"
            className="w-full px-3.5 py-2.5 theme-input text-base"
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="pv-reading"
            className="block text-xs font-medium text-[var(--color-text-secondary)]"
          >
            Cara Baca (Hiragana / Katakana)
          </label>
          <input
            id="pv-reading"
            type="text"
            value={reading}
            onChange={(e) => setReading(e.target.value)}
            placeholder="Contoh: さくら"
            className="w-full px-3.5 py-2.5 theme-input text-base"
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="pv-meaning"
            className="block text-xs font-medium text-[var(--color-text-secondary)]"
          >
            Arti Bahasa Indonesia <span className="text-[var(--color-danger)]">*</span>
          </label>
          <input
            id="pv-meaning"
            type="text"
            required
            value={meaningId}
            onChange={(e) => setMeaningId(e.target.value)}
            placeholder="Contoh: bunga sakura"
            className="w-full px-3.5 py-2.5 theme-input text-sm"
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="pv-notes"
            className="block text-xs font-medium text-[var(--color-text-secondary)]"
          >
            Catatan Tambahan
          </label>
          <textarea
            id="pv-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Contoh kalimat atau konteks penggunaan..."
            className="w-full px-3.5 py-2.5 theme-input text-sm"
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="pv-own-sentence"
            className="block text-xs font-medium text-[var(--color-text-secondary)]"
          >
            Kalimat Contoh Buatanmu
          </label>
          <textarea
            id="pv-own-sentence"
            rows={2}
            value={ownSentence}
            onChange={(e) => setOwnSentence(e.target.value)}
            placeholder="Contoh: 私は桜が好きです。"
            className="w-full px-3.5 py-2.5 theme-input text-sm"
          />
          <p className="text-[11px] text-[var(--color-muted)]">
            Kalimatmu tampil di kartu pengulangan agar kata lebih mudah diingat dalam konteks.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:justify-end gap-2 pt-2">
          <Link
            to="/personal-vocabulary"
            className="inline-flex items-center justify-center px-4 py-2.5 sm:py-2 theme-btn-secondary text-sm font-medium"
          >
            Batal
          </Link>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 sm:py-2 theme-btn-primary text-sm font-medium"
          >
            <Save className="w-4 h-4" />
            Simpan
          </button>
        </div>
      </form>
    </div>
  );
}
