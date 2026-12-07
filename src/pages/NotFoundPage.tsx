import { Link } from 'react-router';

export default function NotFoundPage() {
  return (
    <div className="theme-card p-8 text-center space-y-4 max-w-md mx-auto mt-8">
      <div className="text-3xl font-bold text-[var(--color-primary)] theme-display">404</div>
      <h1 className="text-lg font-semibold text-[var(--color-text)] theme-display">
        Halaman Tidak Ditemukan
      </h1>
      <p className="text-sm text-[var(--color-text-secondary)]">
        Tautan yang Anda buka tidak tersedia pada kurikulum Nihongo Journey.
      </p>
      <Link to="/" className="inline-block px-4 py-2 theme-btn-primary text-sm font-medium">
        Kembali ke Beranda
      </Link>
    </div>
  );
}
