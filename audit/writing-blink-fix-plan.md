# Plan Perbaikan: Kedipan Setelah Goresan Terakhir di Latihan Menulis

Tanggal: 13 Desember 2026
Status: **Plan + bukti audit. Implementasi dikerjakan setelah dokumen ini.**

## 1. Gejala yang dilaporkan

Di latihan menulis, tampilan **nge-blink** sesaat setelah goresan terakhir
selesai.

## 2. Bukti audit (reproduksi supervisor)

Probe CDP (Edge, mutasi DOM direkam selama menyelesaikan あ di KanaPage):
transisi penyelesaian **bersih satu kali** — tidak ada osilasi; teks berakhir
di "Goresan 3 dari 3 selesai / Berhasil!" dan stabil. Jadi loop render di
`StrokeTracer`/`KanaPage` **bukan** penyebabnya.

Penyebabnya teridentifikasi di `WritingSessionPage.tsx`:
`handleComplete` (dari efek `onComplete` tracer) langsung menjalankan
`setIndex(i + 1)` pada frame yang sama setelah state selesai ter-render.
Frame "Berhasil! Semua goresan selesai." hanya sempat tampil **satu frame**
sebelum komponen karakter berganti (key tracer berubah per karakter) —
bagi pengguna itu persis kedipan: karakter selesai berkedip lalu hilang.

## 3. Perbaikan yang direncanakan

Di `WritingSessionPage` saja — `StrokeTracer` tidak diubah:

1. Saat karakter selesai: catat hasil (`recordSessionResult`) dan
   `bumpRevision()` **segera** seperti sekarang, tetapi penundaan pindah
   karakter dibuat eksplisit: state `pendingAdvance` menahan karakter
   selesai pada tampilannya selama **±900 ms** (cukup untuk membaca
   "Berhasil" dan melihat hasil goresannya), lalu `setIndex` berikutnya.
2. Selama masa tunggu, tombol **"Lanjut"** muncul agar pengguna bisa
   berpindah seketika; timer dibersihkan saat tombol itu dipakai, saat
   sesi baru dimulai, saat karakter dilewati manual, dan saat unmount.
3. Penjaga anti-ganda: ref timer/pending mencegah advance dobel bila
   `onComplete` terpanggil lebih dari sekali untuk karakter yang sama.
4. Klik "Ulangi goresan" selama jeda membatalkan timer advance (via
   callback `onReset` baru di `StrokeTracer`) — pengguna yang mengulang
   dari awal tidak dikejutkan pergantian karakter di tengah jalan.

## 4. Verifikasi

- Playwright (perpanjang `e2e/writing-progress.spec.ts`): selesaikan satu
  karakter lewat goresan sintetis di `/writing`; ±300–400 ms setelah selesai
  karakter yang sama masih tampil dengan teks berhasil; setelah tunggu
  totalnya karakter berikutnya tampil. Tombol Lanjut melewati jeda dengan
  aman (tidak dobel loncat).
- `e2e/tracer-touch.spec.ts` dan `e2e/stroke-tracer.spec.ts` tetap hijau
  (perilaku tracer sendiri tidak diubah).
- `npx tsc --noEmit` bersih.

## 5. Tindak lanjut (laporan pengguna berikutnya)

1. **Durasi auto-lanjut terlalu cepat.** `ADVANCE_DELAY_MS` di
   `WritingSessionPage` dinaikkan 900ms → **2200ms** agar tulisan
   "Berhasil" sempat terbaca; tombol Lanjut tetap melewati jeda.
2. **"Ulangi goresan" tidak berefek di tengah karakter.** Semantik tombol
   diperbaiki di `StrokeTracer.handleRedo`:
   - sedang menggambar (drawing aktif): buang gambar berjalan saja;
   - sudah ada goresan lolos/terlewat tetapi belum selesai: **pop goresan
     terakhir** dari statuses sehingga goresan itu menjadi aktif lagi dan
     bisa ditulis ulang;
   - sudah selesai semua: resettotal seperti sekarang (dan tetap
     membatalkan pending-advance sesi lewat `onReset`).
   Spec diperbarui: pada ±1200ms (melewati jeda lama 900ms) karakter yang
   sama masih tampil; tombol Ulangi setelah satu goresan lolos mengembalikan
   progres ke goresan itu.

## 6. Di luar lingkup

- Perubahan transisi polyline pengguna → goresan solid di KanaPage
  (terbukti satu transisi bersih, bukan kedipan).
- Perubahan ambang skoring atau level (WS11 formulas tidak disentuh).
