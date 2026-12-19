import { AlertTriangle, Download, Info, Moon, Palette, RotateCcw, Sun, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { ThemePreviewCard } from '@/src/components/ThemePreviewCard';
import {
  getExamplesByGrammar,
  getGrammarById,
  getKanaById,
  getKanjiById,
  getVocabularyById,
  loadVocabulary,
} from '@/src/content/contentRegistry';
import { useApp } from '@/src/context/AppContext';
import { usePwaInstall } from '@/src/hooks/usePwaInstall';
import { isValidTimezone } from '@/src/schemas/user';
import {
  buildAnkiRows,
  buildClozeRows,
  createAnkiResolvers,
  serializeAnkiCsv,
} from '@/src/services/AnkiExportService';
import {
  getLastExportAt,
  getTargetExamDate,
  isValidTargetExamDate,
  setLastExportAt,
  setTargetExamDate,
} from '@/src/services/GoalStorage';
import { storageErrorMessage } from '@/src/services/storageErrorToast';
import { type AppThemeId, THEME_LIST, type ThemeMode, useTheme } from '@/src/theme';

const COMMON_TIMEZONES = [
  'Asia/Jakarta',
  'Asia/Makassar',
  'Asia/Jayapura',
  'Asia/Tokyo',
  'UTC',
];

function estimateLocalStorageBytes(): number {
  let total = 0;
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key?.startsWith('nihongo:')) {
        total += (key.length + (window.localStorage.getItem(key)?.length ?? 0)) * 2;
      }
    }
  } catch {
    // Storage unavailable (private mode): report 0 rather than crash.
  }
  return total;
}

export default function SettingsPage() {
  const { settings, updateSettings, resetSettings, services, bumpRevision, showToast, storage, revision } =
    useApp();
  const { themeId, themeMode, setTheme, setThemeMode } = useTheme();
  const { isStandalone, canPrompt, isIosSafari, promptInstall } = usePwaInstall();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [thresholdInput, setThresholdInput] = useState(String(settings.masteryThresholdPercent));
  const [timezoneInput, setTimezoneInput] = useState(settings.timezone);
  const [targetDateInput, setTargetDateInput] = useState<string>(() => getTargetExamDate() ?? '');
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('merge');
  const [confirmReset, setConfirmReset] = useState(false);
  const [lastExportAt, setLastExportAtValue] = useState<string | null>(() => getLastExportAt());

  const handleSelectTheme = (nextTheme: AppThemeId) => {
    const applied = setTheme(nextTheme);
    const label = THEME_LIST.find((t) => t.id === applied)?.name ?? applied;
    showToast(`Tema tampilan diubah ke ${label}.`, 'success', { coalesceKey: 'theme' });
  };

  const handleSelectMode = (nextMode: ThemeMode) => {
    const applied = setThemeMode(nextMode);
    showToast(
      applied === 'dark' ? 'Mode gelap diaktifkan.' : 'Mode terang diaktifkan.',
      'info',
      { coalesceKey: 'theme' }
    );
  };

  const handleSaveThreshold = () => {
    const val = Number(thresholdInput);
    if (!Number.isInteger(val) || val < 1 || val > 100) {
      showToast('Ambang penguasaan harus berupa bilangan bulat 1–100%.', 'error');
      return;
    }
    const applied = updateSettings({ masteryThresholdPercent: val });
    if (applied.masteryThresholdPercent !== val) return;
    showToast(`Ambang penguasaan diperbarui ke ${val}%.`, 'success');
  };

  const handleSaveTimezone = (tz: string) => {
    setTimezoneInput(tz);
    if (!isValidTimezone(tz)) {
      showToast('Zona waktu tidak valid.', 'error');
      return;
    }
    const applied = updateSettings({ timezone: tz });
    if (applied.timezone !== tz) return;
    showToast(`Zona waktu diperbarui ke ${tz}.`, 'success');
  };

  const handleSaveTargetDate = () => {
    const trimmed = targetDateInput.trim();
    if (trimmed !== '' && !isValidTargetExamDate(trimmed)) {
      showToast('Format tanggal tidak valid. Gunakan format yyyy-mm-dd.', 'error');
      return;
    }
    try {
      const saved = setTargetExamDate(trimmed === '' ? null : trimmed);
      setTargetDateInput(saved ?? '');
      showToast(
        saved ? `Tanggal target ujian disimpan: ${saved}.` : 'Tanggal target ujian dihapus.',
        'success'
      );
    } catch (err) {
      showToast(storageErrorMessage(err), 'error');
    }
  };

  const handleExportAnki = async () => {
    await loadVocabulary();
    const cards = services.review.getActiveCards();
    const resolvers = createAnkiResolvers({
      getVocabularyById,
      getKanaById,
      getKanjiById,
      getGrammarById,
      getExamplesByGrammar,
      getPersonalVocabularyById: (id) => services.personalVocab.getById(id),
    });
    const rows = buildAnkiRows(cards, resolvers);
    const csv = serializeAnkiCsv(rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nihongo-anki-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    if (rows.length === 0) {
      showToast(
        cards.length === 0
          ? 'Belum ada kartu pengulangan. File CSV berisi header saja.'
          : 'Tidak ada kartu pengulangan yang bisa diekspor. File CSV berisi header saja.',
        'info'
      );
    } else {
      showToast(`CSV Anki berhasil diunduh (${rows.length} kartu).`, 'success');
    }
  };

  const handleExportAnkiCloze = async () => {
    await loadVocabulary();
    const enrolledVocab = services.review
      .getActiveCards()
      .filter((c) => c.targetType === 'vocabulary')
      .map((c) => getVocabularyById(c.targetId))
      .filter((v) => v !== undefined);
    const rows = buildClozeRows(enrolledVocab);
    const csv = serializeAnkiCsv(rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nihongo-anki-cloze-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    if (rows.length === 0) {
      showToast(
        'Tidak ada kosakata pengulangan dengan kalimat contoh yang memuat kata target. File CSV berisi header saja.',
        'info'
      );
    } else {
      showToast(`CSV Anki Cloze berhasil diunduh (${rows.length} kartu).`, 'success');
    }
  };

  const handleExport = () => {
    const data = services.exportImport.exportAll(new Date().toISOString());
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nihongo-journey-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('File cadangan JSON berhasil diunduh.', 'success');
    // WS14: catat waktu backup hanya untuk export JSON yang berhasil.
    // Bila pencatatan tanggal gagal, export tetap dianggap berhasil.
    try {
      setLastExportAtValue(setLastExportAt(new Date().toISOString()));
    } catch (err) {
      showToast(storageErrorMessage(err), 'error');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const summary = services.exportImport.importJson(text, importMode);
      if (summary.appTheme) setTheme(summary.appTheme);
      if (summary.appThemeMode) setThemeMode(summary.appThemeMode);
      const latest = services.settings.getSettings();
      updateSettings(latest);
      setThresholdInput(String(latest.masteryThresholdPercent));
      setTimezoneInput(latest.timezone);
      bumpRevision();
      showToast(
        `Impor (${summary.mode === 'merge' ? 'gabung' : 'timpa'}) berhasil: ${summary.progressCount} pelajaran, ${summary.reviewCardsCount} kartu pengulangan.`,
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengimpor file JSON.', 'error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleResetAll = async () => {
    try {
      await services.exportImport.resetAllData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengatur ulang data.', 'error');
      return;
    }
    const def = resetSettings();
    setThresholdInput(String(def.masteryThresholdPercent));
    setTimezoneInput(def.timezone);
    setTargetDateInput('');
    setLastExportAtValue(null);
    setConfirmReset(false);
    bumpRevision();
    showToast('Seluruh data belajar lokal telah diatur ulang.', 'info');
  };

  const handleInstallPwa = async () => {
    const outcome = await promptInstall();
    if (outcome === 'dismissed') {
      showToast('Pemasangan dibatalkan.', 'info');
    } else if (outcome === 'unavailable') {
      showToast('Pemasangan aplikasi belum tersedia di browser ini.', 'error');
    }
    // 'accepted': state standalone berubah lewat event appinstalled.
  };

  return (
    <div className="space-y-4 sm:space-y-6 max-w-4xl">
      <header className="space-y-0.5 sm:space-y-1">
        <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-[var(--color-text)] theme-display">
          Pengaturan &amp; Cadangan Data
        </h1>
        <p className="text-xs sm:text-sm text-[var(--color-text-secondary)]">
          <span className="sm:hidden">
            Atur tema, tampilan aksara, rentetan hari belajar, dan cadangan JSON.
          </span>
          <span className="hidden sm:inline">
            Atur tema tampilan aplikasi, teks Jepang, zona waktu lokal untuk rentetan hari belajar,
            ambang penguasaan, serta ekspor atau impor data belajar Anda dalam format JSON.
          </span>
        </p>
      </header>

      {/* Appearance -> Theme Selector */}
      <section className="theme-card p-3.5 sm:p-6 space-y-3 sm:space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-primary)] flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tampilan → Tema</span>
            </div>
            <h2 className="text-base font-semibold text-[var(--color-text)] mt-0.5 theme-display">
              Pilih Tema &amp; Mode Terang / Gelap
            </h2>
            <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
              Setiap tema mendukung mode terang dan gelap, diterapkan langsung tanpa mengubah
              progres belajar Anda.
            </p>
          </div>

          <div
            role="group"
            aria-label="Mode warna terang atau gelap"
            className="w-full sm:w-auto grid grid-cols-2 sm:inline-flex items-center p-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] shrink-0 self-start"
          >
            <button
              type="button"
              aria-pressed={themeMode === 'light'}
              data-testid="theme-mode-light"
              onClick={() => handleSelectMode('light')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                themeMode === 'light'
                  ? 'bg-[var(--color-primary)] text-[var(--color-primary-contrast)] shadow-xs'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text)]'
              }`}
            >
              <Sun className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Terang</span>
            </button>
            <button
              type="button"
              aria-pressed={themeMode === 'dark'}
              data-testid="theme-mode-dark"
              onClick={() => handleSelectMode('dark')}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                themeMode === 'dark'
                  ? 'bg-[var(--color-primary)] text-[var(--color-primary-contrast)] shadow-xs'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text)]'
              }`}
            >
              <Moon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Gelap</span>
            </button>
          </div>
        </div>

        <div
          className="grid sm:grid-cols-3 gap-4"
          role="radiogroup"
          aria-label="Tema tampilan"
        >
          {THEME_LIST.map((def) => (
            <ThemePreviewCard
              key={def.id}
              definition={def}
              mode={themeMode}
              selected={themeId === def.id}
              onSelect={handleSelectTheme}
            />
          ))}
        </div>
      </section>

      {/* Display Toggles */}
      <section className="theme-card p-4 sm:p-6 space-y-5 max-w-2xl">
        <h2 className="text-base font-semibold text-[var(--color-text)] theme-display">
          Tampilan Bacaan
        </h2>

        <label
          htmlFor="toggle-romaji"
          aria-label="Tampilkan Romaji"
          className="flex items-start justify-between gap-3 sm:gap-4 cursor-pointer"
        >
          <div>
            <div className="text-sm font-medium text-[var(--color-text)]">Tampilkan Romaji</div>
            <p className="text-xs text-[var(--color-text-secondary)]">
              Menampilkan huruf Latin romaji pada materi dan contoh kalimat. Soal yang menguji
              romaji secara langsung tetap menampilkan opsi romaji.
            </p>
          </div>
          <input
            id="toggle-romaji"
            type="checkbox"
            checked={settings.showRomaji}
            onChange={(e) => {
              updateSettings({ showRomaji: e.target.checked });
              showToast(
                e.target.checked ? 'Romaji ditampilkan.' : 'Romaji disembunyikan.',
                'info'
              );
            }}
            className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-primary)]"
          />
        </label>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-4 border-t theme-divider">
          <div>
            <label htmlFor="romaji-mode" className="text-sm font-medium text-[var(--color-text)]">
              Mode Romaji
            </label>
            <p className="text-xs text-[var(--color-text-secondary)]">
              Otomatis menyembunyikan romaji pada materi lanjutan agar bacaan kana terlatih; soal
              yang menguji romaji tetap menampilkan opsi romaji.
            </p>
          </div>
          <select
            id="romaji-mode"
            aria-label="Mode Romaji"
            value={settings.romajiMode ?? 'auto'}
            onChange={(e) => {
              const mode = e.target.value as typeof settings.romajiMode;
              updateSettings({ romajiMode: mode });
              showToast(
                mode === 'auto'
                  ? 'Mode romaji otomatis (sembunyi di materi Lanjutan).'
                  : mode === 'always'
                    ? 'Romaji selalu ditampilkan (sesuai sakelar di atas).'
                    : 'Romaji disembunyikan di semua materi.',
                'info'
              );
            }}
            className="w-full sm:w-auto px-2.5 sm:px-3 py-2 text-sm theme-input"
          >
            <option value="auto">Otomatis (tersembunyi di Lanjutan)</option>
            <option value="always">Selalu tampilkan</option>
            <option value="never">Jangan tampilkan</option>
          </select>
        </div>

        <label
          htmlFor="toggle-reading-line"
          aria-label="Tampilkan Baris Bacaan (Kana)"
          className="flex items-start justify-between gap-3 sm:gap-4 cursor-pointer pt-4 border-t theme-divider"
        >
          <div>
            <div className="text-sm font-medium text-[var(--color-text)]">
              Tampilkan Baris Bacaan (Kana)
            </div>
            <p className="text-xs text-[var(--color-text-secondary)]">
              Menampilkan bacaan hiragana/kana di bawah kata berkanji untuk membantu latihan membaca.
            </p>
          </div>
          <input
            id="toggle-reading-line"
            type="checkbox"
            checked={settings.showReadingLine}
            onChange={(e) => {
              updateSettings({ showReadingLine: e.target.checked });
              showToast(
                e.target.checked ? 'Baris bacaan ditampilkan.' : 'Baris bacaan disembunyikan.',
                'info'
              );
            }}
            className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-primary)]"
          />
        </label>

        <label
          htmlFor="toggle-furigana"
          aria-label="Tampilkan Furigana (Bacaan per Kata)"
          className="flex items-start justify-between gap-3 sm:gap-4 cursor-pointer pt-4 border-t theme-divider"
        >
          <div>
            <div className="text-sm font-medium text-[var(--color-text)]">
              Tampilkan Furigana (Bacaan per Kata)
            </div>
            <p className="text-xs text-[var(--color-text-secondary)]">
              Bacaan kana tepat di atas setiap kata berkanji pada teks membaca, supaya bunyi
              kanji terbaca tanpa menebak. Ketuk kata tetap menampilkan artinya.
            </p>
          </div>
          <input
            id="toggle-furigana"
            type="checkbox"
            checked={settings.showFurigana}
            onChange={(e) => {
              updateSettings({ showFurigana: e.target.checked });
              showToast(
                e.target.checked ? 'Furigana ditampilkan.' : 'Furigana disembunyikan.',
                'info'
              );
            }}
            className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-primary)]"
          />
        </label>
      </section>

      {/* Storage usage (LocalStorage quota + IndexedDB overflow) */}
      <section className="theme-card p-4 sm:p-6 space-y-3 max-w-2xl">
        <h2 className="text-base font-semibold text-[var(--color-text)] theme-display">
          Penyimpanan Lokal
        </h2>
        {(() => {
          void revision;
          const bytes = estimateLocalStorageBytes();
          const pct = Math.min(100, (bytes / (5 * 1024 * 1024)) * 100);
          const overflowKeys = storage.getOverflowKeys();
          return (
            <>
              <p className="text-xs text-[var(--color-text-secondary)] tabular-nums">
                {(bytes / 1024 / 1024).toFixed(2)} MB di LocalStorage (batas lama ±5 MB)
                {overflowKeys.length > 0
                  ? ` · ${overflowKeys.length} koleksi besar tersimpan di IndexedDB`
                  : ''}
                .
              </p>
              <div
                className="h-2 w-full rounded-full theme-progress-track overflow-hidden"
                role="meter"
                aria-label="Pemakaian LocalStorage"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(pct)}
              >
                <div
                  className={`h-full ${pct > 70 ? 'bg-[var(--color-warning)]' : 'theme-progress-fill'}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              {pct > 70 && (
                <p className="text-xs text-[var(--color-warning)]">
                  Mendekati batas lama — koleksi besar otomatis dialihkan ke IndexedDB, tidak ada
                  data yang hilang. Tetap ekspor cadangan secara berkala.
                </p>
              )}
            </>
          );
        })()}
      </section>

      {/* PWA install status / prompt */}
      <section className="theme-card p-4 sm:p-6 space-y-3 max-w-2xl">
        <h2 className="text-base font-semibold text-[var(--color-text)] theme-display">
          Aplikasi di HP (PWA)
        </h2>
        {isStandalone ? (
          <p
            data-testid="pwa-settings-installed"
            className="text-xs text-[var(--color-text-secondary)]"
          >
            Aplikasi sudah terpasang dan berjalan dalam mode standalone di perangkat ini.
          </p>
        ) : (
          <>
            {canPrompt ? (
              <>
                <p className="text-xs text-[var(--color-text-secondary)]">
                  Pasang Nihongo Journey di perangkat ini agar bisa dibuka seperti aplikasi biasa
                  dan tetap berfungsi offline.
                </p>
                <button
                  type="button"
                  data-testid="pwa-settings-install-button"
                  onClick={handleInstallPwa}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 theme-btn-primary text-xs font-medium"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  Pasang Aplikasi
                </button>
              </>
            ) : isIosSafari ? (
              <p
                data-testid="pwa-settings-ios-hint"
                className="text-xs text-[var(--color-text-secondary)]"
              >
                Di iPhone/iPad: ketuk ikon Bagikan, lalu pilih Tambah ke Layar Utama untuk
                memasang aplikasi.
              </p>
            ) : (
              <p
                data-testid="pwa-settings-other-hint"
                className="text-xs text-[var(--color-text-secondary)]"
              >
                Buka halaman ini di Chrome (Android/desktop) atau Safari (iOS), lalu gunakan Pasang
                Aplikasi / Tambah ke Layar Utama. Setelah terpasang, aplikasi dapat dibuka tanpa
                browser dan tetap berfungsi offline.
              </p>
            )}
            <p className="text-xs text-[var(--color-muted)]">
              Progres tetap tersimpan lokal di perangkat ini — ekspor cadangan JSON secara berkala
              dari bagian bawah halaman ini.
            </p>
          </>
        )}
      </section>

      {/* Mastery Threshold & Timezone */}
      <section className="theme-card p-4 sm:p-6 space-y-5 max-w-2xl">
        <h2 className="text-base font-semibold text-[var(--color-text)] theme-display">
          Aturan Belajar &amp; Zona Waktu
        </h2>

        <div className="space-y-2">
          <label
            htmlFor="threshold-input"
            className="block text-sm font-medium text-[var(--color-text)]"
          >
            Ambang Penguasaan Pelajaran (%)
          </label>
          <p className="text-xs text-[var(--color-text-secondary)]">
            Skor evaluasi minimum agar pelajaran berstatus &ldquo;Dikuasai&rdquo; (aturan aplikasi,
            default 80%).
          </p>
          <div className="flex items-center gap-2">
            <input
              id="threshold-input"
              type="number"
              min={1}
              max={100}
              value={thresholdInput}
              onChange={(e) => setThresholdInput(e.target.value)}
              className="w-28 px-3 py-2.5 sm:py-2 theme-input text-sm tabular-nums"
            />
            <button
              type="button"
              onClick={handleSaveThreshold}
              className="px-4 py-2.5 sm:py-2 theme-btn-primary text-xs font-medium"
            >
              Terapkan
            </button>
          </div>
        </div>

        <div className="space-y-2 pt-4 border-t theme-divider">
          <label
            htmlFor="timezone-select"
            className="block text-sm font-medium text-[var(--color-text)]"
          >
            Zona Waktu Lokal
          </label>
          <p className="text-xs text-[var(--color-text-secondary)]">
            Digunakan untuk menghitung batas hari pada rentetan hari belajar, batas harian poin
            pengulangan, dan ringkasan jatuh tempo hari ini.
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <select
              id="timezone-select"
              value={COMMON_TIMEZONES.includes(timezoneInput) ? timezoneInput : ''}
              onChange={(e) => {
                if (e.target.value) handleSaveTimezone(e.target.value);
              }}
              className="w-full sm:w-auto px-3 py-2.5 sm:py-2 theme-input text-sm"
            >
              {COMMON_TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
              {!COMMON_TIMEZONES.includes(timezoneInput) && (
                <option value="">Kustom ({timezoneInput})</option>
              )}
            </select>
            <div className="flex gap-2 flex-1 min-w-0">
              <input
                type="text"
                aria-label="Zona waktu khusus"
                value={timezoneInput}
                onChange={(e) => setTimezoneInput(e.target.value)}
                className="flex-1 min-w-0 px-3 py-2.5 sm:py-2 theme-input text-sm"
              />
              <button
                type="button"
                onClick={() => handleSaveTimezone(timezoneInput)}
                className="px-4 py-2.5 sm:py-2 theme-btn-secondary text-xs font-medium shrink-0"
              >
                Simpan
              </button>
            </div>
          </div>
        </div>
        <div className="space-y-2 pt-4 border-t theme-divider">
          <label
            htmlFor="target-exam-date-input"
            className="block text-sm font-medium text-[var(--color-text)]"
          >
            Tanggal target ujian JLPT
          </label>
          <p className="text-xs text-[var(--color-text-secondary)]">
            Dipakai untuk ringkasan target di beranda &amp; detail cakupan di Progres. Kosongkan
            lalu Simpan untuk menghapus tanggal target.
          </p>
          <div className="flex items-center gap-2">
            <input
              id="target-exam-date-input"
              type="date"
              value={targetDateInput}
              onChange={(e) => setTargetDateInput(e.target.value)}
              className="px-3 py-2.5 sm:py-2 theme-input text-sm"
            />
            <button
              type="button"
              data-testid="target-date-save"
              onClick={handleSaveTargetDate}
              className="px-4 py-2.5 sm:py-2 theme-btn-primary text-xs font-medium"
            >
              Simpan
            </button>
          </div>
          <p className="text-xs text-[var(--color-muted)]">
            Catatan: tanggal target disimpan terpisah di browser ini dan tidak ikut ekspor/impor JSON.
          </p>
        </div>
      </section>

      {/* Export / Import JSON */}
      <section className="theme-card p-4 sm:p-6 space-y-4 max-w-2xl">
        <h2 className="text-base font-semibold text-[var(--color-text)] theme-display">
          Ekspor &amp; Impor Data (JSON)
        </h2>
        <p className="text-xs text-[var(--color-text-secondary)]">
          Seluruh progres, riwayat asesmen, kartu pengulangan, kosakata pribadi, poin, dan pencapaian
          disimpan lokal di browser Anda. Unduh cadangan secara berkala untuk memindahkan data antar
          perangkat. Kartu pengulangan yang aktif juga dapat diunduh sebagai CSV untuk Anki (kolom
          Front, Back, Tags), termasuk varian kartu cloze dari kalimat contoh kosakata.
        </p>

        <p className="text-xs text-[var(--color-muted)]" data-testid="last-backup-text">
          Terakhir dicadangkan:{' '}
          {lastExportAt
            ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(
                new Date(lastExportAt)
              )
            : 'Belum pernah'}
        </p>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            data-testid="export-json"
            onClick={handleExport}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 theme-btn-primary text-xs sm:text-sm font-semibold shadow-sm"
          >
            <Download className="w-4 h-4" />
            Ekspor Semua Data (JSON)
          </button>
          <button
            type="button"
            onClick={handleExportAnki}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 theme-btn-secondary text-xs font-medium"
          >
            <Download className="w-4 h-4" />
            Unduh Anki (CSV)
          </button>
          <button
            type="button"
            data-testid="export-anki-cloze"
            onClick={handleExportAnkiCloze}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 theme-btn-secondary text-xs font-medium"
          >
            <Download className="w-4 h-4" />
            Unduh Anki Cloze (CSV)
          </button>
        </div>

        <div className="pt-4 border-t theme-divider space-y-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[var(--color-text)]">
            <span className="font-medium">Mode impor:</span>
            <label className="inline-flex items-center gap-1.5 py-1 cursor-pointer">
              <input
                type="radio"
                name="importMode"
                checked={importMode === 'merge'}
                onChange={() => setImportMode('merge')}
                className="accent-[var(--color-primary)]"
              />
              Gabungkan
            </label>
            <label className="inline-flex items-center gap-1.5 py-1 cursor-pointer">
              <input
                type="radio"
                name="importMode"
                checked={importMode === 'replace'}
                onChange={() => setImportMode('replace')}
                className="accent-[var(--color-primary)]"
              />
              Timpa Semua
            </label>
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
              id="import-json-input"
            />
            <label
              htmlFor="import-json-input"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 theme-btn-secondary text-xs font-medium cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              Pilih File JSON untuk Impor
            </label>
          </div>
        </div>
      </section>

      {/* Tentang / credit pembuat */}
      <section className="theme-card p-4 sm:p-6 space-y-3 max-w-2xl">
        <h2 className="text-base font-semibold text-[var(--color-text)] flex items-center gap-2 theme-display">
          <Info className="w-4 h-4" aria-hidden="true" />
          Tentang
        </h2>
        <p className="text-sm text-[var(--color-text-secondary)]">
          Nihongo Journey dibuat oleh{' '}
          <a
            href="https://github.com/zenoxyn"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[var(--color-primary)] hover:underline"
          >
            Novanda Ega Arenta (@zenoxyn)
          </a>
          , mahasiswa Teknik Informatika Universitas Negeri Surabaya (UNESA).
        </p>
        <p className="text-xs text-[var(--color-text-secondary)]">
          Sumber terbuka di{' '}
          <a
            href="https://github.com/zenoxyn/nihongo-journey"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[var(--color-primary)] hover:underline"
          >
            github.com/zenoxyn/nihongo-journey
          </a>
          .
        </p>
      </section>

      {/* Danger Zone */}
      <section className="theme-card border-[var(--color-danger-border)] p-4 sm:p-6 space-y-3 max-w-2xl">
        <h2 className="text-base font-semibold text-[var(--color-danger)] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4" />
          Atur Ulang Data Lokal
        </h2>
        <p className="text-xs text-[var(--color-text-secondary)]">
          Menghapus seluruh progres belajar, kartu pengulangan, kosakata pribadi, dan riwayat poin
          dari browser ini. Tindakan ini tidak dapat dibatalkan tanpa cadangan JSON.
        </p>
        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 rounded-lg border border-[var(--color-danger-border)] text-xs font-medium text-[var(--color-danger)] hover:bg-[var(--color-danger-bg)]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Semua Data
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleResetAll}
              className="flex-1 sm:flex-none px-4 py-2.5 sm:py-2 theme-btn-danger text-xs font-medium"
            >
              Ya, Hapus Seluruh Data
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="px-4 py-2.5 sm:py-2 text-xs text-[var(--color-text-secondary)]"
            >
              Batal
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
