import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(err: unknown): State {
    return {
      hasError: true,
      message: err instanceof Error ? err.message : 'Terjadi kesalahan pada tampilan aplikasi.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-text)] flex items-center justify-center p-6">
          <div className="max-w-md w-full theme-card p-6 space-y-4">
            <h1 className="text-xl font-semibold theme-display">Terjadi Kendala</h1>
            <p className="text-sm text-[var(--color-text-secondary)]">
              Aplikasi mengalami kesalahan tak terduga. Data belajar Anda tetap tersimpan di browser.
            </p>
            <p className="text-xs font-mono text-[var(--color-muted)] theme-card-subtle p-3">
              Terjadi kesalahan pada tampilan aplikasi.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => window.location.assign('/')}
                className="px-4 py-2 text-sm font-medium theme-btn-primary"
              >
                Kembali ke Beranda
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 text-sm font-medium theme-btn-secondary"
              >
                Muat Ulang
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
