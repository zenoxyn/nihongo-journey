# Plan Perbaikan: Posisi Scroll Saat Pindah Halaman + Audio TTS Senyap

Tanggal: 13 Desember 2026
Status: **Plan + bukti reproduksi. Implementasi dikerjakan setelah dokumen ini.**

## 1. Bug A — `/kana` terbuka di posisi bawah, bukan atas

**Bukti:**
- Tidak ada mekanisme posisi scroll di mana pun: grep `ScrollRestoration`,
  `scrollTo`, dan `useLocation` di `AppLayout.tsx` = 0 hasil.
- SPA dengan `createBrowserRouter` mempertahankan posisi scroll dokumen
  saat route berubah. Lesson adalah halaman panjang; mengklik **Detail →
  dari seksi Materi Terkait** berarti membuka `/kana` pada offset bawah
  yang sama — pengguna mendarat di bagian bawah `/kana`, bukan atasnya.

**Perbaikan:**
- Gunakan `ScrollRestoration` dari `react-router` (router data sudah
  dipakai): navigasi baru → atas; back/forward → posisi tersimpan pulih
  (jadi kembali dari `/kana` ke lesson mendarat lagi di seksi Materi Terkait).
- Tidak ada perubahan pada perilaku dalam-halaman (ganti tab script,
  searchParams, timer attempt tidak memicu reset karena bukan lokasi baru).

## 2. Bug B — Audio TTS tidak keluar dan tidak ada pesan

**Bukti reproduksi (Edge headless, supervisor):**
- Browser memiliki 324 voice termasuk 2 suara Jepang **online**
  (`Microsoft 七海 Online`, `Microsoft 圭太 Online`).
- Klik tombol bicara: `speak()` terpanggil dengan voice Jepang terpilih,
  lalu utterance langsung error **`not-allowed`** (headless tidak punya
  output audio). Aplikasi menelan error itu lewat
  `utterance.onerror = () => this.stop()` (`SpeechService.ts`) — tombol
  reset, tidak ada bunyi, tidak ada penjelasan. **Inilah pola "tidak
  keluar audio" yang dilaporkan pengguna**, dan akan terjadi juga di dunia
  nyata untuk error relevan lainnya (`synthesis-failed`/`network` saat
  suara online gagal dimuat, `voice-unavailable` di perangkat tanpa suara
  Jepang — terutama iOS).

**Kelemahan pendukung yang memperburuk:**
1. Suara dipilih **sinkron saat klik**. `getVoices()` kerap masih kosong
   pada klik pertama (voice dimuat async dan diumumkan via
   `voiceschanged`) → utterance jalan tanpa voice Jepang terpilih.
2. `speechSynthesis.cancel()` lalu `speak()` di tick yang sama — pola yang
   dikenal membuat Chrome/iOS membuang utterance yang baru.
3. Error apa pun selain canceled/interrupted diperlakukan sama: berhenti
   diam-diam. Tidak ada jalur retry (mis. lepas voice eksplisit) dan tidak
   ada pesan ke pengguna.

**Perbaikan (agent audio):**
1. Tunggu voices siap (promise `voiceschanged`, timeout ±1,2 dtk) sebelum
   memilih voice pada pemanggilan pertama; narasi tetap dibatalkan bila
   token diganti saat menunggu.
2. `cancel()` hanya bila sedang/pending bicara; bila baru saja cancel,
   beri jeda ±60 ms sebelum `speak()` berikutnya.
3. Bedakan error: `canceled`/`interrupted` diabaikan (memang digantikan);
   error lain disimpan di state (`error: {id, message}`) dan ditampilkan UI —
   `ListeningAudioPlayer` menampilkan banner, `SpeechButton` menampilkan
   pesannya di `title` untuk id yang gagal. Pemetaan pesan Indonesia per
   kode error (`not-allowed`, `synthesis-failed`, `network`,
   `voice-unavailable`, `audio-busy`, default).
4. Retry sekali tanpa voice eksplisit (hanya `lang`) bila error
   `voice-unavailable`/`synthesis-failed` terjadi saat voice dipilih.
5. Unit test untuk pemetaan error + controller dengan mock
   `speechSynthesis`; Playwright spec dengan `speak` terinstrumentasi yang
   meledakkan error deterministik → banner pesan terlihat (bukan diam).

## 3. Pembagian kerja

- **Agent Scroll:** `src/components/AppLayout.tsx` (+ `src/App.tsx` hanya
  bila ScrollRestoration harus di sana) + `e2e/scroll.spec.ts`:
  scroll lesson ke bawah → klik Latihan menulis → `/kana` di atas
  (`scrollY === 0`) → Kembali ke lesson → posisi lesson pulih di bawah.
- **Agent Audio:** `src/services/SpeechService.ts`,
  `src/components/SpeechPlayer.tsx`,
  `src/services/__tests__/SpeechService.test.ts` (append),
  `e2e/audio.spec.ts` (baru).
- Supervisor: review diff, gate penuh (validate/lint/unit/Playwright),
  reproduksi ulang probe audio, commit.

## 4. Kriteria selesai

- Navigasi lesson→kana mendarat di atas; back memulihkan posisi seksi.
- Kegagalan audio apa pun terlihat sebagai pesan yang bisa ditindaklanjuti
  pengguna (bukan diam); jalur sukses tidak berubah.
- `npx tsc --noEmit`, `npm test`, dan seluruh Playwright hijau.
