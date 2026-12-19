import type { LucideIcon } from 'lucide-react';
import {
  Award,
  BookOpen,
  BookX,
  Compass,
  FileCheck2,
  Headphones,
  Home,
  Languages,
  Layers,
  Map,
  Menu,
  Moon,
  NotebookPen,
  Palette,
  RefreshCw,
  Repeat,
  ScrollText,
  Settings,
  Shield,
  Sparkles,
  Stamp,
  Sun,
  Swords,
  TrainFront,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router';
import { useApp } from '@/src/context/AppContext';
import { type AppThemeId, THEME_LIST, useTheme } from '@/src/theme';

// Kunci restorasi per pathname (+hash), bukan location.key bawaan:
// perubahan searchParams dalam halaman yang sama (tab Kana/Dictionary,
// filter Practice) adalah perubahan tampilan sehalaman, bukan pindah
// halaman — posisinya dipertahankan. Link "Kembali ke pelajaran" dari
// /kana adalah PUSH ke pathname lesson yang sama, jadi posisi seksi
// Materi Terkaitnya pulih. Hash tetap bagian kunci agar navigasi
// berjangkar ke elemennya, bukan ke posisi tersimpan pathname.
const getScrollResetKey = (location: { pathname: string; hash: string }) =>
  `${location.pathname}${location.hash}`;

interface NavItem {
  to: string;
  label: string;
  shortLabel?: string;
  icon: LucideIcon;
  end?: boolean;
  badge?: boolean;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

export function AppLayout() {
  const { dueNowCount, toasts, dismissToast, services, revision, showToast } = useApp();
  void revision;
  const { themeId, themeMode, labels, setTheme, toggleThemeMode } = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [quickThemeOpen, setQuickThemeOpen] = useState(false);

  const drawerPanelRef = useRef<HTMLDivElement | null>(null);
  const drawerCloseRef = useRef<HTMLButtonElement | null>(null);
  const drawerReturnFocusRef = useRef<HTMLElement | null>(null);
  const quickThemeTriggerRef = useRef<HTMLButtonElement | null>(null);

  const openDrawer = (trigger: HTMLElement) => {
    drawerReturnFocusRef.current = trigger;
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    requestAnimationFrame(() => drawerReturnFocusRef.current?.focus());
  };

  // Modal drawer: initial focus on the close button, Escape closes, and Tab
  // is trapped inside the panel while it is open.
  useEffect(() => {
    if (!drawerOpen) return;
    drawerCloseRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeDrawer();
        return;
      }
      if (e.key !== 'Tab') return;
      const panel = drawerPanelRef.current;
      if (!panel) return;
      const focusable = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (e.shiftKey) {
        if (active === first || !panel.contains(active as Node)) {
          e.preventDefault();
          last.focus();
        }
      } else if (active === last || !panel.contains(active as Node)) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
    // closeDrawer only touches refs/setState, so it is stable enough here.
  }, [drawerOpen]);

  // Quick theme menu: Escape closes and returns focus to its trigger.
  useEffect(() => {
    if (!quickThemeOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setQuickThemeOpen(false);
        quickThemeTriggerRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [quickThemeOpen]);

  // Per-route document title (the SPA shell ships one static <title>).
  const location = useLocation();
  useEffect(() => {
    const path = location.pathname;
    const prefixes: Array<[string, string]> = [
      ['/grammar/cheat-sheet', 'Ringkasan Tata Bahasa'],
      ['/lessons/', 'Pelajaran'],
      ['/modules/', 'Modul'],
      ['/vocabulary/', 'Detail Kosakata'],
      ['/kanji/', 'Detail Kanji'],
      ['/grammar/', 'Detail Tata Bahasa'],
      ['/personal-vocabulary/', 'Kosakata Pribadi'],
      ['/simulator/', 'Simulasi JLPT N5'],
      ['/assessments/', 'Latihan Soal'],
      ['/attempts/', 'Pengerjaan Latihan'],
    ];
    const exact: Record<string, string> = {
      '/': 'Nihongo Journey — Belajar Bahasa Jepang N5',
      '/path': 'Jalur Belajar',
      '/dictionary': 'Kamus',
      '/kana': 'Hiragana & Katakana',
      '/grammar': 'Tata Bahasa',
      '/writing': 'Latihan Menulis',
      '/personal-vocabulary': 'Kosakata Pribadi',
      '/review': 'Pengulangan',
      '/mistakes': 'Buku Salah',
      '/conjugation': 'Latihan Konjugasi',
      '/dictation': 'Latihan Mendengar',
      '/practice': 'Latihan Tambahan',
      '/simulator': 'Simulasi JLPT N5',
      '/progress': 'Progres Belajar',
      '/settings': 'Pengaturan',
    };
    const label = exact[path] ?? prefixes.find(([prefix]) => path.startsWith(prefix))?.[1];
    document.title = label
      ? label === exact['/']
        ? label
        : `${label} — Nihongo Journey`
      : 'Nihongo Journey — Belajar Bahasa Jepang N5';
  }, [location.pathname]);

  const totalXp = services.xp.getTotalXp();
  const rpgLevel = Math.floor(totalXp / 100) + 1;

  // Satu definisi item per route: grup sidebar/drawer dan bottom nav
  // mobile dibentuk dari definisi ini, bukan daftar terpisah per permukaan.
  const navGroups: NavGroup[] = [
    {
      title: 'Belajar',
      items: [
        {
          to: '/',
          label: labels.navDashboard,
          shortLabel: 'Beranda',
          icon: themeId === 'travel' ? TrainFront : themeId === 'rpg' ? Shield : Home,
          end: true,
        },
        {
          to: '/path',
          label: labels.navCurriculum,
          shortLabel: 'Jalur',
          icon: themeId === 'rpg' ? Map : Compass,
        },
        {
          to: '/dictionary',
          label: labels.navDictionary,
          shortLabel: 'Kamus',
          icon: BookOpen,
        },
        {
          to: '/kana',
          label: 'Hiragana & Katakana',
          shortLabel: 'Kana',
          icon: Languages,
        },
        {
          to: '/personal-vocabulary',
          label: labels.navPersonalVocab,
          icon: themeId === 'rpg' ? ScrollText : NotebookPen,
        },
      ],
    },
    {
      title: 'Latihan',
      items: [
        {
          to: '/review',
          label: labels.navReview,
          shortLabel: 'Pengulangan',
          icon: themeId === 'default' ? RefreshCw : Sparkles,
          badge: true,
        },
        {
          to: '/practice',
          label: labels.navPractice,
          icon: themeId === 'rpg' ? Swords : Layers,
        },
        {
          to: '/mistakes',
          label: 'Buku Salah',
          shortLabel: 'Buku Salah',
          icon: BookX,
        },
        {
          to: '/conjugation',
          label: 'Konjugasi',
          shortLabel: 'Konjugasi',
          icon: Repeat,
        },
        {
          to: '/dictation',
          label: 'Latihan Mendengar',
          shortLabel: 'Latihan Mendengar',
          icon: Headphones,
        },
      ],
    },
    {
      title: 'Ujian & Progres',
      items: [
        {
          to: '/simulator',
          label: labels.navSimulator,
          icon: FileCheck2,
        },
        {
          to: '/progress',
          label: labels.navProgress,
          icon: themeId === 'travel' ? Stamp : Award,
        },
      ],
    },
  ];

  const settingsNavItem: NavItem = {
    to: '/settings',
    label: labels.navSettings,
    icon: Settings,
  };
  const SettingsIcon = settingsNavItem.icon;

  const allNavItems: NavItem[] = [
    ...navGroups.flatMap((group) => group.items),
    settingsNavItem,
  ];

  // Bottom nav mobile ditetapkan eksplisit (tujuan & urutan tab),
  // bukan irisan dari daftar utama.
  const mobilePrimaryNav: NavItem[] = (['/', '/path', '/review', '/dictionary'] as const)
    .map((to) => allNavItems.find((item) => item.to === to))
    .filter((item): item is NavItem => item !== undefined);

  const handleQuickSwitch = (next: AppThemeId) => {
    const applied = setTheme(next);
    setQuickThemeOpen(false);
    const name = THEME_LIST.find((t) => t.id === applied)?.name ?? applied;
    showToast(`Tema diubah ke ${name}.`, 'info', { coalesceKey: 'theme' });
  };

  const handleQuickToggleMode = () => {
    const next = toggleThemeMode();
    showToast(next === 'dark' ? 'Mode gelap diaktifkan.' : 'Mode terang diaktifkan.', 'info', {
      coalesceKey: 'theme',
    });
  };

  return (
    <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-text)] flex flex-col lg:flex-row">
      {/* Di dalam RouterProvider (AppLayout adalah elemen route root) —
          useScrollRestoration butuh konteks data router. */}
      <ScrollRestoration getKey={getScrollResetKey} />
      <a
        href="#konten-utama"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-[var(--color-primary)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--color-primary-contrast)]"
      >
        Lewati ke konten
      </a>
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 theme-sidebar border-r sticky top-0 h-screen">
        <div className="px-5 py-5 border-b theme-divider space-y-2">
          <Link to="/" className="block group">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[15px] font-bold tracking-tight text-[var(--color-primary)] theme-display whitespace-nowrap">
                Nihongo Journey
              </span>
              <span lang="ja" className="text-[11px] text-[var(--color-muted)] font-medium whitespace-nowrap shrink-0">
                日本語 N5
              </span>
            </div>
            <p className="text-xs text-[var(--color-muted)] mt-0.5">{labels.brandSubtitle}</p>
          </Link>

          {themeId === 'rpg' && (
            <div className="pt-2 border-t border-[var(--color-border)] flex items-center justify-between text-xs tabular-nums">
              <span className="font-semibold text-[var(--color-primary)]">Lv. {rpgLevel} Adventurer</span>
              <span className="text-[var(--color-text-secondary)]">{totalXp} poin</span>
            </div>
          )}
        </div>

        <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto" aria-label="Navigasi utama">
          {navGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              <h2 className="px-3 pb-1 text-[11px] font-semibold tracking-wide text-[var(--color-muted)]">
                {group.title}
              </h2>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-[var(--color-sidebar-active-bg)] text-[var(--color-sidebar-active-text)]'
                          : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text)]'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span className="flex items-center gap-2.5 whitespace-nowrap shrink-0 min-w-0">
                          <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.badge && dueNowCount > 0 && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-semibold tabular-nums shrink-0 ${
                              isActive
                                ? 'bg-[var(--color-surface)] text-[var(--color-primary)]'
                                : 'bg-[var(--color-accent)] text-white'
                            }`}
                          >
                            {dueNowCount}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="px-3 py-3 border-t theme-divider space-y-1 relative">
          <NavLink
            to={settingsNavItem.to}
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-[var(--color-sidebar-active-bg)] text-[var(--color-sidebar-active-text)]'
                  : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text)]'
              }`
            }
          >
            <SettingsIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{settingsNavItem.label}</span>
          </NavLink>

          {/* Quick Theme & Light/Dark Switcher */}
          <div className="pt-1 space-y-1">
            <div className="flex items-center gap-1">
              <button
                ref={quickThemeTriggerRef}
                type="button"
                onClick={() => setQuickThemeOpen((o) => !o)}
                aria-expanded={quickThemeOpen}
                aria-haspopup="menu"
                aria-label="Ganti tema tampilan"
                className="flex-1 min-w-0 flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text)] transition-colors whitespace-nowrap"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Palette className="w-4 h-4 shrink-0 text-[var(--color-primary)]" aria-hidden="true" />
                  <span className="truncate">
                    Tema: {themeId === 'travel' ? 'Travel' : themeId === 'rpg' ? 'RPG' : 'Washi'}
                  </span>
                </span>
              </button>
              <button
                type="button"
                onClick={handleQuickToggleMode}
                aria-label={themeMode === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
                title={themeMode === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
                data-testid="quick-mode-toggle"
                className="p-2 rounded-lg text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text)] transition-colors shrink-0"
              >
                {themeMode === 'dark' ? (
                  <Sun className="w-4 h-4 text-[var(--color-primary)]" aria-hidden="true" />
                ) : (
                  <Moon className="w-4 h-4 text-[var(--color-primary)]" aria-hidden="true" />
                )}
              </button>
            </div>

            {quickThemeOpen && (
              <div
                role="menu"
                aria-label="Pilihan cepat tema"
                className="mt-1 p-1.5 theme-card space-y-1"
              >
                {THEME_LIST.map((t) => {
                  const active = t.id === themeId;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      onClick={() => handleQuickSwitch(t.id)}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                        active
                          ? 'bg-[var(--color-primary)] text-[var(--color-primary-contrast)]'
                          : 'text-[var(--color-text)] hover:bg-[var(--color-surface-subtle)]'
                      }`}
                    >
                      <span className="truncate">{t.name}</span>
                      <span className="flex items-center gap-1 shrink-0" aria-hidden="true">
                        {t.swatches.slice(0, 2).map((c) => (
                          <span
                            key={c}
                            className="w-2.5 h-2.5 rounded-full border border-black/20"
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="no-print lg:hidden sticky top-0 z-30 theme-mobile-bar border-b px-3.5 min-h-12 pwa-safe-top flex items-center justify-between gap-2">
        <Link
          to="/"
          className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1 leading-snug"
        >
          <span
            className={`font-bold text-[var(--color-primary)] theme-display whitespace-nowrap shrink-0 leading-snug ${
              themeId === 'rpg'
                ? 'text-[13px] min-[360px]:text-[14px] sm:text-base tracking-normal'
                : 'text-[14px] min-[360px]:text-[15px] sm:text-base tracking-tight'
            }`}
          >
            Nihongo Journey
          </span>
          <span
            lang="ja"
            className="hidden min-[360px]:inline text-[11px] sm:text-xs text-[var(--color-muted)] whitespace-nowrap shrink-0 leading-snug"
          >
            日本語 N5
          </span>
        </Link>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleQuickToggleMode}
            aria-label={themeMode === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
            className="p-2 rounded-lg text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-subtle)]"
          >
            {themeMode === 'dark' ? (
              <Sun className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Moon className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            aria-label="Buka menu navigasi"
            aria-expanded={drawerOpen}
            aria-haspopup="dialog"
            aria-controls="menu-navigasi-mobile"
            onClick={(e) => openDrawer(e.currentTarget)}
            className="p-2 rounded-lg text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-subtle)]"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="no-print lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => closeDrawer()}
            aria-hidden="true"
          />
          <div
            ref={drawerPanelRef}
            id="menu-navigasi-mobile"
            role="dialog"
            aria-modal="true"
            aria-label="Menu navigasi"
            className="relative ml-auto w-72 max-w-[85vw] theme-sidebar h-full border-l p-4 flex flex-col"
          >
            <div className="flex items-center justify-between pb-3 border-b theme-divider">
              <div>
                <span className="font-semibold text-[var(--color-primary)] theme-display">
                  Menu Navigasi
                </span>
                <div className="text-[11px] text-[var(--color-muted)]">{labels.brandSubtitle}</div>
              </div>
              <button
                ref={drawerCloseRef}
                type="button"
                aria-label="Tutup menu"
                onClick={() => closeDrawer()}
                className="p-1.5 rounded-lg text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-subtle)]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="mt-3 space-y-5 flex-1 overflow-y-auto">
              {navGroups.map((group) => (
                <div key={group.title} className="space-y-1">
                  <h2 className="px-3 pb-1 text-[11px] font-semibold tracking-wide text-[var(--color-muted)]">
                    {group.title}
                  </h2>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={Boolean(item.end)}
                        onClick={() => closeDrawer()}
                        className={({ isActive }) =>
                          `flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium ${
                            isActive
                              ? 'bg-[var(--color-sidebar-active-bg)] text-[var(--color-sidebar-active-text)]'
                              : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-subtle)]'
                          }`
                        }
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="w-4 h-4" />
                          <span>{item.label}</span>
                        </span>
                        {item.badge && dueNowCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-[var(--color-accent)] text-white tabular-nums">
                            {dueNowCount}
                          </span>
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              ))}
              <div className="space-y-1 border-t theme-divider pt-3">
                <NavLink
                  to={settingsNavItem.to}
                  onClick={() => closeDrawer()}
                  className={({ isActive }) =>
                    `flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium ${
                      isActive
                        ? 'bg-[var(--color-sidebar-active-bg)] text-[var(--color-sidebar-active-text)]'
                        : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-subtle)]'
                    }`
                  }
                >
                  <span className="flex items-center gap-2.5">
                    <SettingsIcon className="w-4 h-4" />
                    <span>{settingsNavItem.label}</span>
                  </span>
                </NavLink>
              </div>
            </div>

            <div className="pt-3 border-t theme-divider space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-semibold text-[var(--color-muted)]">Pilih Tema</span>
                <button
                  type="button"
                  onClick={handleQuickToggleMode}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-primary)] hover:underline"
                >
                  {themeMode === 'dark' ? (
                    <>
                      <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Terang</span>
                    </>
                  ) : (
                    <>
                      <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Gelap</span>
                    </>
                  )}
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {THEME_LIST.map((t) => {
                  const active = t.id === themeId;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        handleQuickSwitch(t.id);
                        closeDrawer();
                      }}
                      className={`px-2 py-2 rounded-lg text-[11px] font-medium border text-center transition-colors ${
                        active
                          ? 'bg-[var(--color-primary)] text-[var(--color-primary-contrast)] border-[var(--color-primary)]'
                          : 'bg-[var(--color-surface)] text-[var(--color-text)] border-[var(--color-border)]'
                      }`}
                    >
                      {t.id === 'travel' ? 'Travel' : t.id === 'rpg' ? 'RPG' : 'Default'}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main id="konten-utama" tabIndex={-1} className="flex-1 min-w-0 pwa-main-bottom-padding">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 py-3 sm:py-6">
          <Outlet />
        </div>
        {/* Credit pembuat: tampil di bawah setiap halaman, semua ukuran layar. */}
        <footer className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 pb-5 pt-3 border-t theme-divider">
          <p className="text-center text-xs text-[var(--color-muted)]">
            Dibuat oleh{' '}
            <a
              href="https://github.com/zenoxyn"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[var(--color-primary)] hover:underline"
            >
              Novanda Ega Arenta (@zenoxyn)
            </a>
          </p>
        </footer>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navigasi bawah"
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 theme-sidebar border-t grid grid-cols-5 min-h-14 pwa-safe-bottom"
      >
        {mobilePrimaryNav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                  isActive ? 'text-[var(--color-primary)]' : 'text-[var(--color-muted)]'
                }`
              }
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-full px-1">{item.shortLabel ?? item.label}</span>
              {item.badge && dueNowCount > 0 && (
                <span className="absolute top-1.5 left-1/2 translate-x-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--color-accent)] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {dueNowCount > 99 ? '99+' : dueNowCount}
                </span>
              )}
            </NavLink>
          );
        })}
        <button
          type="button"
          aria-label="Lainnya, buka menu navigasi"
          aria-expanded={drawerOpen}
          aria-haspopup="dialog"
          aria-controls="menu-navigasi-mobile"
          onClick={(e) => openDrawer(e.currentTarget)}
          className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-[var(--color-muted)]"
        >
          <Menu className="w-5 h-5" aria-hidden="true" />
          <span>Lainnya</span>
        </button>
      </nav>

      {/* Toast Stack. Di layar kecil hanya 2 toast terbaru yang ditampilkan
          agar tidak menutupi layar; sisanya tetap ada di state (maks. 3)
          dan terlihat di sm+. */}
      {toasts.length > 0 && (
        <div className="no-print fixed bottom-20 left-3.5 right-3.5 sm:left-auto sm:right-4 lg:bottom-6 z-50 flex flex-col gap-2 sm:max-w-sm">
          {toasts.map((t, index) => (
            <div
              key={t.id}
              role="status"
              className={`px-4 py-3 rounded-lg border text-sm shadow-sm items-center justify-between gap-3 ${
                index < toasts.length - 2 ? 'hidden sm:flex' : 'flex'
              } ${
                t.variant === 'error'
                  ? 'theme-banner-danger'
                  : t.variant === 'success'
                    ? 'theme-banner-success'
                    : 'theme-card text-[var(--color-text)]'
              }`}
            >
              <span>{t.message}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="text-xs opacity-70 hover:opacity-100"
                aria-label="Tutup notifikasi"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
