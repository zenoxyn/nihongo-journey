# Execution Board — Perbaikan N5 (Supervisor)

**Sumber rencana:** `audit/n5-perbaikan-plan.md`  
**Status:** Eksekusi dimulai — supervisor mengintegrasikan dan memvalidasi setiap wave  
**Prinsip:** satu subagent = satu area file. Tidak ada dua subagent menulis file yang sama dalam satu wave. Konten dari subagent selalu melewati gate supervisor sebelum wave berikutnya dibuka.

---

## 1. Aturan main eksekusi

1. **File lock per wave.** Setiap task di bawah mencantumkan file yang boleh disentuh. File di luar daftar itu dilarang diubah oleh subagent pemilik task.
2. **Supervisor yang menjalankan tahap global.** Subagent tidak menjalankan `npm run content:manifest`, tidak memperbarui `audit/build-expectations.json`, dan tidak mengklaim `build` lolos. Tahap global selalu dilakukan supervisor setelah wave selesai, karena beberapa subagent berjalan paralel dan perubahan mereka harus digabung dulu.
3. **Hash per entri wajib.** Setiap entri JSON yang diubah subagent harus dihitung ulang `contentHash`-nya: `sha256(JSON.stringify(entri tanpa contentHash))` via Node/JavaScript. Supervisor memverifikasi ulang sebelum integrasi.
4. **Gate antar-wave.** Wave berikutnya hanya dibuka setelah:
   - diff subagent wave sebelumnya diperiksa supervisor,
   - `contentHash` + sinkronisasi `lessons-meta.json` beres,
   - `npm run content:manifest` dan `npm run content:validate` hijau (kecuali kegagalan yang secara eksplisit dicatat sebagai target wave berikutnya).
5. **Sumber AI diterima.** Tidak ada task verifikasi sumber eksternal. Kualitas bahasa Jepang tetap diperiksa lewat konsistensi `japanese/reading/romaji/translationId`, kewajaran jawaban, dan sampling manual oleh supervisor.
6. **Tidak ada klaim skor JLPT resmi.** Simulasi tetap memakai disclaimer dan rasio mentah aplikasi.

---

## 2. Peta wave dan penugasan

### Wave 1 — fondasi dan batch yang aman diparalelkan (dibuka sekarang)

| ID | Subagent task | Workstream | File yang boleh disentuh | Hasil yang wajib dilaporkan |
|---|---|---|---|---|
| SUB-A | Laporan kualitas konten | WS-0 | `scripts/check-n5-quality.mjs` (baru), `audit/n5-quality-baseline.json` (baru) | Script berjalan; angka baseline cocok dengan `n5-perbaikan-plan.md` §3 |
| SUB-B | Reorder 10 lesson ekor ke jalur inti | WS-1 (tahap reorder saja) | `src/data/curriculum/path.json`, 10 file lesson posisi 119–128, `src/data/lessons-meta.json` | Peta posisi lama→baru; JLP di 4 posisi terakhir; `hasEvaluation` **belum** diubah pada wave ini (EVAL dibuat di Wave 2) |
| SUB-C | Listening rebuild: 21 skrip baru + perbaiki soal template/legacy + audio | WS-2 | `src/data/datasets/questions/listening-scripts.json`, soal listening pada `questions-module-05.json`, 6 soal legacy pada `questions-module-06.json`, `PRC-LST-MEDIUM` pada `datasets/examinations/practice-sets.json`, `public/audio/**` | 21 teks unik baru; 0 template judul; 0 “Audio belum tersedia”; 52 MP3 + manifest sinkron (atau blocker audio dilaporkan eksplisit) |
| SUB-D | Quick wins kana + kanji | WS-6 (batch 1) | `src/data/datasets/writing-system/hiragana.json`, `katakana.json`, `src/data/datasets/kanji/kanji.json` | `exampleWord` kana terisi/beralasan; kanji 1-contoh ditambah contoh kedua |

Kenapa reading, bank EVAL, simulasi, dan poles grammar/kosakata tidak dibuka di Wave 1:

- Reading dan listening sama-sama menyentuh `questions-module-05.json` — harus berurutan (listening dulu, lalu reading pada Wave 2).
- Bank EVAL (570 soal) bergantung pada urutan final WS-1 dan pada bank soal listening/reading final — dibuka pada Wave 2 setelah reorder + passage final diketahui.
- Simulasi bergantung pada passage final WS-2/WS-3 dan bank EVAL final WS-4 — dibuka pada Wave 3.
- Grammar examples + vocab usageNote menyentuh file dataset besar dan menambah jumlah entitas; dibuka pada Wave 2/3 setelah supervisor melihat hasil Wave 1 agar hitungan ekspektasi tidak berubah terlalu sering.

### Wave 2 — setelah Wave 1 terintegrasi dan validasi hijau

| ID | Subagent task | Workstream | File | Syarat buka |
|---|---|---|---|---|
| SUB-E | Reading dedup: 12 passage baru + soalnya | WS-3 | `src/data/datasets/questions/reading-passages.json`, soal reading pada `questions-module-05.json` | SUB-C selesai dan terintegrasi |
| SUB-F | Bank EVAL tertahan (570 soal baru) + flip `hasEvaluation` 10 lesson ekor | WS-4 + penutup WS-1 | `src/data/datasets/examinations/lesson-practice-eval.json`, file soal per modul, 10 lesson ekor (`hasEvaluation`) | SUB-B + SUB-C + SUB-E selesai |
| SUB-G | Poles grammar + kosakata | WS-6 (batch 2) | `datasets/grammar/*`, `datasets/vocabulary/vocabulary.json` | Supervisor menyetujui dampak hitungan entitas |

### Wave 3 — setelah konten inti final

| ID | Subagent task | Workstream | File | Syarat buka |
|---|---|---|---|---|
| SUB-H | Redesign simulasi A/B/C/D | WS-5 | `datasets/examinations/simulations-n5.json`, soal JLP pada `questions-module-06.json`, (kata baru bila diputuskan) `vocabulary.json` | SUB-C + SUB-E + SUB-F selesai |
| SUB-I | Durasi practice set + overlap module exam | WS-4 (penutup) | `practice-sets.json`, `exm-module-01..05.json` | Bank soal final |
| SUB-J | Aktivasi aturan validator baru | WS-0/WS-7 | `scripts/validate-content.ts` | Semua konten lolos target T-01 s.d. T-17 pada laporan kualitas |

---

## 3. Instruksi per task Wave 1 (ringkas, detail ada di `n5-perbaikan-plan.md`)

### SUB-A — WS0 laporan kualitas

- Buat `scripts/check-n5-quality.mjs` (Node, tanpa dependensi baru) yang membaca `src/data` + `public/audio/manifest.json` dan menulis `audit/n5-quality-baseline.json`.
- Hitung minimal: jumlah modul/unit/lesson; teks duplikat reading & listening (normalisasi: gabung baris `japanese`); panjang karakter per passage/skrip; durasi MP3 (parse frame header MP3 di Node — jangan bergantung `ffprobe`); irisan ID PRAC/EVAL; daftar kosakata yang tidak muncul dalam teks soal scorable; kelompok soal scorable duplikat ternormalisasi; statistik simulasi (tipe soal, passage terpakai, durasi audio bagian D).
- Jalankan script dan laporkan angka kunci. Dilarang mengubah file `src/data`.

### SUB-B — WS1 reorder saja

- Baca `audit/n5-perbaikan-plan.md` §7.2. Pindahkan `LES-VOC-043–046`, `LES-KAN-017–020`, `LES-GRA-023–024` dari posisi 119–128 ke jangkar tematiknya di jalur inti; `LES-JLP-001–004` harus menjadi 4 posisi terakhir (125–128).
- Hanya ubah `pathPosition` pada 10 lesson itu (dan lesson lain yang bergeser), `curriculum/path.json`, dan sinkronkan `lessons-meta.json`. Jangan ubah `contentKey`, isi blok, `contentLinks`, atau `hasEvaluation` pada wave ini.
- Hitung ulang `contentHash` 10 lesson. Jangan jalankan `content:manifest` (supervisor yang menjalankan setelah integrasi).
- Laporkan peta posisi lama→baru untuk kesepuluh lesson.

### SUB-C — WS2 listening

- Baca `audit/n5-perbaikan-plan.md` §7.3 dan Lampiran A/E. Tulis 21 skrip unik baru menggantikan `LST-002–005, 007–010, 012–015, 017–019, 021–023, 025–027`; pertahankan teks `LST-001, 006, 011, 016, 020, 024` sebagai jangkar (pecah baris `A：… B：…` pada `LST-011` dan `LST-024` menjadi baris per giliran tanpa mengubah kata).
- Setiap skrip baru: 3–5 soal `listening_comprehension` (maksud/isi, detail spesifik, kosakata/maksud), prompt konsisten berbasis audio, tanpa template judul dan tanpa frasa “dalam naskah «judul»” sebagai jangkar utama.
- Hapus/tulis ulang 6 soal legacy `QST-JLP-0036/0037/0073/0074/0110/0111` dan rapikan keanggotaan `PRC-LST-MEDIUM` (hanya assessment itu pada `practice-sets.json`).
- Regenerasi audio: `py scripts/generate-audio.py`. Bila `edge_tts`/internet tidak tersedia, laporkan sebagai blocker eksplisit — jangan memalsukan status audio.
- Hitung ulang `contentHash` passage dan soal yang berubah. Jangan jalankan `content:manifest`.

### SUB-D — WS6 batch 1 (kana + kanji)

- Baca `audit/n5-perbaikan-plan.md` §7.7 bagian Kana dan Kanji.
- Kana: isi `exampleWord` yang kosong (3 hiragana: `を, みゅ, びゅ`; 20 katakana termasuk `ヲ, ヂ, ヅ` dan extended `ファ/ティ/シェ` dst.) dengan kata contoh nyata + romaji + arti Indonesia; bila karakter memang tidak punya kata contoh wajar, tulis alasan pada `notes`. Jangan mengubah `kanaChar`, `romaji`, atau `strokeCount` yang sudah benar.
- Kanji: untuk setiap kanji yang baru punya 1 `exampleWords`, tambahkan contoh kata kedua yang berbeda (word/reading/romaji/ arti). Jangan mengubah onyomi/kunyomi yang ada.
- Hitung ulang `contentHash` entri yang berubah. Jangan jalankan `content:manifest`.

---

## 4. Gate integrasi supervisor antar-wave

Setelah setiap subagent selesai, supervisor menjalankan berurutan:

```bash
# 1. Periksa diff subagent (file di luar lock = tolak / minta revisi)
git diff --stat
# 2. Verifikasi contentHash semua entri yang berubah (Node, rumus validator)
# 3. Sinkronkan lessons-meta bila ada lesson berubah:
node scripts/sync-lessons-meta.mjs
# 4. Manifest + validasi konten
npm run content:manifest
npm run content:validate
# 5. Laporan kualitas
node scripts/check-n5-quality.mjs
```

Wave berikutnya hanya dibuka bila langkah 1–4 hijau. Pengecualian yang dicatat eksplisit pada board ini:

- Setelah Wave 1, `hasEvaluation` 10 lesson ekor masih `false` sampai SUB-F membuat EVAL-nya. Validator tetap hijau karena aturan PRAC/EVAL hanya berlaku untuk `hasEvaluation=true`.

---

## 5. Status eksekusi

| Wave | Task | Status | Catatan supervisor |
|---|---|---|---|
| 1 | SUB-A WS0 laporan kualitas | Selesai | Script + baseline JSON terbuat di dalam lock; semua angka §3 cocok. Baseline diregenerasi supervisor setelah Wave 1 terintegrasi |
| 1 | SUB-B WS1 reorder | Selesai | Path 1:1, JLP di 125–128, meta sinkron, `hasEvaluation` 10 lesson tetap false sesuai tahap ini |
| 1 | SUB-C WS2 listening | Selesai dengan deviasi tercatat | 52/52 teks unik, 0 template judul, 0 “Audio belum tersedia”, 6 soal legacy terhapus, 23 MP3 diregenerasi. Deviasi: total 2.524 karakter & 624,9 detik (target T-05/T-06: ≥4.500 & ≥1.080) → ditangani SUB-LEN Wave 2 |
| 1 | SUB-D WS6 kana+kanji | Selesai | 14 kana diberi contoh, 9 notes-only beralasan, 135 kanji tepat 2 contoh |
| 2 | SUB-E reading dedup | Selesai | 75/75 teks unik, median 101 karakter; gate Wave 2 hijau |
| 2 | SUB-G grammar polish | Selesai | 444 contoh (6/pola); gate Wave 2 hijau |
| 2 | SUB-H vocab polish | Selesai | 314 usageNote, 1.001 contoh unik; gate Wave 2 hijau |
| 2 | SUB-LEN listening lengthening + cleanup prompt `LST-028–052` | Selesai dengan deviasi tercatat | 4.206 karakter, 983,21 detik, prompt “Naskah” module-05: 63→0. Deviasi T-05/T-06/T-15 tidak diturunkan: penutupan target audio simulasi ≥240s dipindah ke Wave 3 (perpanjang klip simulasi ±200 karakter) |
| 2 | SUB-F1 bank EVAL writing/vocab/kanji | Selesai | 440 soal EVAL baru + 74 PRAC matching penutup coverage; overlap scope 0; gate hijau (3.814 soal / 288 assessment); heuristik vocab tak teruji 0/1.001 |
| 2 | SUB-F2 bank EVAL grammar/reading/listening | Selesai | 180 soal baru; overlap global 0/620; 124 lesson non-JLPT semua punya PRAC+EVAL; gate hijau (3.994 soal / 290 assessment) |
| 3 | SUB-I1 sim clips: perpanjang klip `LST-028–050` ke ±190–210 karakter + 4 skrip dialog baru `LST-053–056` + audio | Selesai | 56 skrip, 6.692 char, 1.535,86s; gate batch 1 hijau. Proyeksi D 218–243s → SUB-I2 wajib menambah ±1 baris/klip agar ≥240s/sim |
| 3 | SUB-J durasi practice set + overlap module exam | Selesai | 23 practice set (2 VOC dipecah A/B, dipertahankan supervisor), overlap exam 0/310; gate batch 1 hijau |
| 3 | SUB-RDG2 pendalaman 6 reading anchor | Selesai | Anchor memenuhi minimum tipe; gate batch 1 hijau |
| 3 | SUB-I2 redesign soal+komposisi simulasi | Selesai | A semua kata di bank (14MC+3FIB+3CR/sim), B meta 0/75, C 907–988 char/sim, D 255–282s/sim tanpa drill; duplikat global 0; gate hijau (4.024 soal) |
| 3 | SUB-K aktivasi validator baru | Selesai | 5 aturan aktif di `validate-content.ts` (unik passage, prompt artifact, EVAL disjoint, tail JLP, duplikat scorable); validate+tsc+eslint hijau |
| 3 | SUB-RDG3 pendalaman 16 passage lama di bawah minimum tipe | Selesai | Sweep akhir: 0 passage di bawah minimum tipe; median reading 126 karakter |
| — | Deviasi sadar T-11 (ambang soal per lesson kosakata) | Dicatat supervisor | 31/46 lesson memenuhi ambang literal; lesson raksasa (VOC-045/046: 115–127 kata) tidak dikejar dengan soal pengganjal — cakupan per kata 100% via matching (T-10), rata-rata soal scorable per lesson kosakata 10,8→17,4 |

Log integrasi (diisi supervisor setelah tiap wave):

| Tanggal | Wave | Hasil gate | Catatan |
|---|---|---|---|
| 2026-12-15 | 1 dibuka | `content:validate` baseline hijau sebelum subagent jalan | Plan: `audit/n5-perbaikan-plan.md` |
| 2026-12-15 | 1 selesai | Gate hijau: `sync-lessons-meta` + `content:manifest` (`ea46d3ef…`) + `build-expectations` questions 3273→3288 + `content:validate` PASSED + laporan kualitas regenerasi | Listening 52/52 unik, audio 624,94s. Deviasi T-05/T-06 dicatat → SUB-LEN |
| 2026-12-15 | 2 (batch 1) selesai | Gate hijau: `content:manifest` (`1dea4a2b…`) + ekspektasi `questions→3300`, `grammar_examples→444` + `content:validate` PASSED + laporan kualitas | Reading 75/75 unik (median 101); SUB-LEN dibuka |
| 2026-12-15 | 2 (SUB-LEN) selesai | Gate hijau: `content:manifest` (`e081f3bf…`) + `content:validate` PASSED + laporan kualitas | Listening 4.206 char / 983,21s; deviasi T-05/T-06/T-15 → Wave 3; SUB-F1 dibuka |
| 2026-12-15 | 2 (SUB-F1) selesai | Gate hijau: sync meta + `content:manifest` (`93240b89…`) + ekspektasi `questions→3814`, `assessments→288` + `content:validate` PASSED | Overlap 570→170; vocab heuristic 0; SUB-F2 dibuka |
| 2026-12-15 | 2 (SUB-F2) selesai — Wave 2 tuntas | Gate hijau: sync meta + `content:manifest` (`c42020e7…`) + ekspektasi `questions→3994`, `assessments→290` + `content:validate` PASSED | Overlap 0/620; 124 EVAL; Wave 3 batch 1 dibuka |
| 2026-12-15 | 3 batch 1 selesai | Gate hijau: `content:manifest` (`b3904548…`) + ekspektasi `listening→56`, `assessments→292` + `content:validate` PASSED + laporan kualitas | Listening 6.692 char/1.535,86s; exam overlap 0; SUB-I2 dibuka |
| 2026-12-15 | 3 (SUB-I2) selesai | Gate hijau: `content:manifest` (`df181ada…`) + ekspektasi `questions→4024` + `content:validate` PASSED + laporan kualitas | Sim D 255–282s; duplikat global 0; SUB-K dibuka (terakhir) |
| 2026-12-15 | 3 (SUB-K) selesai | `content:validate` + `typecheck` + `lint` + `test` + `test:component` + `build` + `bundle:check` hijau semua (gate CI penuh supervisor) | Verifikasi T-09 menemukan 16 passage lama di bawah minimum tipe → SUB-RDG3 dibuka |
| 2026-12-15 | 3 (SUB-RDG3) selesai — SEMUA WAVE TUNTAS | Gate akhir: `content:manifest` (`22304243…`) + `content:validate` PASSED + laporan kualitas + sweep T-09 = 0 di bawah minimum | 4.024 soal/292 assessment; overlap 0; duplikat 0; listening 56 unik/1.728,7s. Satu deviasi sadar: T-11 literal 31/46 (lihat baris deviasi) |
