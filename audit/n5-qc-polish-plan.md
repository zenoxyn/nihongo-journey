# Rencana Polish QC N5 — 5 Workstream, Eksekusi Subagent + Supervisor

**Tanggal:** 2026-12-15  
**Baseline commit:** `90cd09c` (tree bersih)  
**Status:** disetujui, dieksekusi paralel per workstream

## 1. Tujuan

Menutup 5 temuan audit kualitas N5 tanpa mengubah struktur kurikulum, jumlah lesson, atau fitur aplikasi:

1. **Listening** — hilangkan padding kalimat berulang/hampir duplikat dan keigo di luar N5; audio + manfiest tetap sinkron dan target durasi T-05/T-06 tetap terpenuhi.
2. **Kanji** — lengkapi kanji N5 inti yang belum ada, rapikan metadata lesson kanji, tambah soal/asesmen, dan regenerasi data urutan goresan.
3. **Kosakata** — bersihkan artefak `word+kana` di awal `usageNote`.
4. **Reading** — hilangkan baris terakhir yang mengulang isi passage; batas panjang minimum per tipe (T-09) tetap terpenuhi.
5. **Grammar** — ganti 27 soal meta `Fungsi utama pola ...` dengan soal kontekstual yang menguji pemakaian pola.

Di luar scope (sudah waived/by design): data pitch accent, radical explorer, skor skala resmi JLPT, deviasi literal T-11.

## 2. Baseline angka (sebelum perubahan)

| Metrik | Baseline | Target selesai |
|---|---|---|
| Total kanji | 135 | **179** (+44 kanji N5 inti) |
| Kanji standar N5 yang belum ada | 44 | **0** |
| `usageNote` berawalan `word+kana` | 189 / 1001 | **0** |
| Soal meta `Fungsi utama pola` | 27 | **0** |
| Passage reading dengan baris terakhir redundan | 7 flagged (+ pola overlap lain) | **0** redundansi ≥ ambang audit |
| Script listening dengan kalimat berulang/hampir duplikat | 31 / 56 | **0** |
| Script listening dengan penanda keigo ketat | 25 / 56 | **0** |
| Total karakter Jepang listening | 7.583 | **≥ 4.500** |
| Total durasi audio listening | 1.728,7 dtk | **≥ 1.080 dtk** |
| Durasi tiap simulasi bagian D | 255–282 dtk | **≥ 240 dtk** semua |
| Duplikat passage / soal scorable | 0 | **0** |
| PRAC/EVAL overlap | 0 | **0** |
| Soal total | 4.024 | bertambah dari soal kanji baru (dilaporkan) |
| Reading passage / listening script / lesson / kana / vocab | 75 / 56 / 128 / 220 / 1001 | tetap |

## 3. Keputusan desain

- **Kanji:** tambahkan **44 kanji N5 inti** yang belum ada:
  `字 上 下 中 長 高 安 少 夕 曜 半 内 外 出 入 道 銀 図 館 公 園 病 院 薬 事 飲 物 話 教 休 立 歩 待 止 使 思 知 天 午 元 京 室 紙 昨`.
  6 kanji lama di luar daftar inti (`豚, 暇, 秒, 船, 誰, 夫`) **dipertahankan** sebagai pengayaan karena muncul di kosakata N5 dan menghapusnya menambah kanji tak diajarkan pada kosakata. Fokus perbaikan alignment = kelengkapan kanji inti + konsistensi lesson.
- **Listening:** script yang bermasalah ditulis ulang natural, level N5, tanpa pengulangan dan tanpa keigo ketat. Script yang dipakai simulasi (`LST-028..050`, `LST-053..056`) harus tetap cukup panjang agar durasi bagian D tiap simulasi ≥240 dtk. Semua soal listening yang bergantung pada isi script diaudit ulang; jika perlu, soal ikut diperbarui.
- **Reading:** edit hanya pada `reading-passages.json`; fakta yang ditanyakan soal tetap dipertahankan. Jika ada soal yang bergantung pada baris yang dihapus, subagent melapor (tidak edit file soal).
- **Hash:** setiap entri yang diubah/ditambah wajib `contentHash = sha256(JSON.stringify(entry tanpa contentHash))` dihitung ulang via Node.
- **Global stage milik supervisor:** subagent **tidak** menjalankan `content:manifest`, tidak mengedit `lessons-meta.json`, dan tidak mengedit `audit/build-expectations.json`.

## 4. Workstream, subagent, dan file lock (Wave 1 — paralel)

| ID | Workstream | File yang boleh disentuh | File yang dilarang |
|---|---|---|---|
| SUB-LST | Listening rewrite + audio | `src/data/datasets/questions/listening-scripts.json`, soal listening (`passageId` `LST-*`) di `questions-module-05.json` & `questions-module-06.json`, `public/audio/listening/*.mp3`, `public/audio/manifest.json` | semua file lain |
| SUB-RDG | Reading dedup | `src/data/datasets/questions/reading-passages.json` | semua file lain (termasuk file soal) |
| SUB-VOC | Vocab usageNote | `src/data/datasets/vocabulary/vocabulary.json` | semua file lain |
| SUB-GRA | Grammar meta questions | `src/data/datasets/questions/questions-module-03.json` | semua file lain |
| SUB-KAN | Kanji alignment + stroke | `src/data/datasets/kanji/kanji.json`, `src/data/lessons/kanji/*.json`, `src/data/datasets/questions/questions-module-04.json`, `src/data/datasets/examinations/lesson-practice-eval.json`, `src/data/datasets/writing-system/stroke-order.json` | semua file lain |

## 5. Instruksi ringkas per subagent

### SUB-LST
- Audit 56 script dengan detektor: (a) kalimat identik/hampir duplikat (overlap 3-gram tinggi + panjang mirip), (b) penanda keigo ketat: `申し訳`, `承知`, `かしこまり`, `お渡し`, `忘れられ`, `いたしました`, `賜`, `伺`, `拝`, `ございます` berlebihan, `お待ちの皆`, `ご迷惑`, `ご案内`, `ご協力`, `ご理解`, `お願いいたします`, `少々お待ち`, `恐れ入り`, `恐縮`, `おっしゃ`, `なさ`, `いただ`, `お待ち`.
- Tulis ulang script bermasalah menjadi dialog/pengumuman natural level N5, informasi utuh, tidak ada kalimat berulang. Jangan mengubah `contentKey`, `lessonId`, `passageType`, `levelCode`, `position`.
- Setiap baris wajib `speaker`, `japanese`, `reading`, `romaji`, `translationId`; `ttsScript` harus sama dengan urutan `lines[].japanese`; `audioStatus: "available"`, `audioPath` tetap.
- Untuk script yang dipakai simulasi D (`LST-028..050`, `LST-053..056`), targetkan panjang tetap ±215–245 karakter Jepang per script agar durasi tiap simulasi ≥240 dtk setelah audio dibuat.
- Audit 307 soal listening di module-05/06 (semua `passageId` `LST-*`): pertahankan/ sesuaikan prompt & jawaban agar didukung script baru; tidak boleh ada prompt yang menyebut kalimat ke-N yang isinya berubah tanpa penyesuaian. Jumlah soal tiap script tetap ≥3.
- Regenerasi audio: `py scripts/generate-audio.py --force`; pastikan manifest memuat 56 file dan hash/bytes cocok. Jika gagal jaringan, laporkan blocker eksplisit.
- Recompute `contentHash` semua entri yang berubah.

### SUB-RDG
- Audit 75 passage untuk baris terakhir redundan/mengulang (overlap 5-gram ≥ ~50%, kalimat identik, atau ringkasan ulang isi). Perbaiki minimal 7 flagged: `RDG-054, 059, 065, 070, 072, 073, 075`, dan passage lain yang jelas mengulang.
- Ganti baris redundan dengan informasi baru yang natural dan relevan (bukan memangkas hingga di bawah minimum). Minimum karakter per tipe (T-09): `words` 15–40, `sentences` ≥60, `dialogue` ≥80, `paragraph`/`diary`/`notice` ≥100, `email`/`announcement` ≥120.
- `audioPath` wajib tetap `null`; `lines` tiap baris punya `japanese/reading/romaji/translationId` konsisten; `vocabulary` tetap relevan.
- Baca soal reading terkait (read-only) untuk memastikan fakta yang diuji tetap ada; laporkan jika ada konflik soal.
- Recompute `contentHash` semua passage yang diubah.

### SUB-VOC
- Perbaiki 189 `usageNote` yang berawalan `word+kana` (179 spasi, 10 titik dua; 5 di antaranya `word===kana`).
- Format: `word` beda kana → `word（kana） ...` (atau pertahankan `:` jika ada, mis. `word（kana）: ...`); `word===kana` → satu kata saja di awal. Jangan menghapus isi penjelasan.
- Jangan ubah field lain. Recompute `contentHash` entri yang berubah. Verifikasi 0 `usageNote` berawalan `word+kana`.

### SUB-GRA
- Rewrite 27 soal scorable berprompt `Fungsi utama pola ...` di `questions-module-03.json` menjadi soal kontekstual pilihan ganda 4 opsi yang menguji pemakaian pola (bukan hafalan label meta).
- Pertahankan `contentKey`, `lessonId`, `questionType`, `difficulty`, `category`, `isScorable`; pastikan `correctAnswer` ada di `options`, explanation jelas, tidak duplikat dengan soal mana pun (normalized prompt+options+answer).
- Recompute `contentHash` soal yang berubah. Verifikasi 0 prompt meta tersisa dan total soal file tetap 603.

### SUB-KAN
- Tambahkan 44 kanji (`KAN-136` dst.) lengkap sesuai `KanjiEntrySchema`; `groupName` salah satu dari 10 grup lama; `levelCode` mengikuti konvensi (`L1`–`L3` wajar); 2 `exampleWords`, 1 `exampleSentence`, `usageNote` Indonesia akurat, `searchText` mengikuti pola entri lama. `strokeCount` harus cocok dengan KanjiVG (bisa dicek dengan menjalankan generator).
- Sisipkan tiap kanji baru ke tepat satu lesson `src/data/lessons/kanji/*.json` yang cocok: tambah item `main_material` (`kanji_id/char/meaning_id/onyomi/kunyomi/stroke_count`) + `contentLinks` `{targetType:"kanji", targetId}`; jangan duplikasi link.
- Perbaiki **semua** `description` dan payload blok `explanation` lesson kanji agar jumlah kanji yang disebut sama dengan jumlah `main_material.payload` aktual (saat ini banyak tidak cocok). Recompute `contentHash` lesson yang berubah.
- Soal: untuk tiap kanji baru tambahkan minimal 1 `flashcard` (non-scorable) + 2 soal scorable berbeda tipe/konteks (total ≥3/kanji), `contentKey` lanjut dari `QST-KAN-0384`; semua opsi/ jawaban/ penjelasan valid, tidak duplikat global. Masukkan soal scorable baru ke PRAC lesson induk; pastikan EVAL tetap ≥5 scorable dan PRAC/EVAL disjoint. Update hash assessment yang berubah.
- Jalankan `py scripts/generate-stroke-order.py` setelah data final; pastikan semua kanji baru punya glyph dan jumlah goresan cocok. Jangan ubah script generator.
- Laporkan daftar kanji baru, lesson tujuan, jumlah soal baru, dan hasil generator.

## 6. Gate supervisor setelah Wave 1

Urutan wajib:
1. Cek `git status`/`git diff --stat`: tidak ada file di luar lock; review sampling isi & kualitas bahasa.
2. Verifikasi ulang seluruh `contentHash` entri yang berubah + jalankan scanner audit (usageNote, meta prompt, reading overlap/min length, listening duplicate/keigo/durasi/MP3-manifest, kanji coverage/stroke/soal).
3. `node scripts/sync-lessons-meta.mjs` (karena lesson kanji berubah).
4. Update `audit/build-expectations.json` (`kanji_entries` 179, `questions` baru, counts lain sesuai aktual).
5. `npm run content:manifest` lalu `npm run content:validate`.
6. `node scripts/check-n5-quality.mjs` — regenerasi baseline kualitas; verifikasi metrik target.
7. Gate CI penuh berurutan: `npm run typecheck` → `npm run lint` → `npm test` → `npm run test:component` → `npm run build` → `npm run bundle:check`.
8. Catat hasil di dokumen ini / laporan akhir.

## 7. Definition of Done

- Semua metrik di §2 tercapai; 0 temuan kritis tersisa.
- 179 kanji, 0 kanji standar N5 yang belum ada, semua punya glyph stroke-order.
- Tidak ada script listening berpadding/keigo ketat berlebih; audio & manifest sinkron; T-05/T-06 lolos.
- Tidak ada `usageNote` berartefak; tidak ada soal meta grammar; tidak ada baris reading redundan; T-09 lolos.
- `content:validate` dan seluruh gate CI hijau; perubahan tercatat rapi untuk review.

## 8. Hasil eksekusi (supervisor, 2026-12-15)

Subagent SUB-LST/SUB-RDG/SUB-KAN berhenti karena limit pemakaian setelah SUB-VOC selesai dan SUB-GRA sempat menulis editnya; supervisor menyelesaikan sisanya langsung dan menjalankan semua gate.

| Workstream | Hasil |
|---|---|
| SUB-VOC | 189 `usageNote` dibersihkan (`word（kana） ...` / kata tunggal bila `word===kana`); artefak tersisa 0 |
| SUB-GRA | 27 soal meta diganti soal kontekstual; prompt meta 0, duplikat scorable global 0 |
| SUB-RDG | 30 passage baris terakhir redundan diganti informasi baru; overlap 5-gram terakhir maks 27% (sebelumnya s.d. 100%); T-09 tetap lolos; 75/75 unik |
| SUB-LST | 28 script, 115 baris ditulis ulang (tanpa padding konten & penanda keigo ketat); audio 56 file diregenerasi + manifest sinkron; total 7316 char / 1685,5 dtk; simulasi D 247,7–276,3 dtk (semua ≥240); 2 explanation soal diselaraskan kutipannya. Pengecualian sadar: nomor telepon di LST-032 tetap diucapkan dua kali karena memang diminta dalam dialog dan diuji soal; formula sopan (`ありがとうございます`) yang berulang antar-giliran dipertahankan sebagai natural |
| SUB-KAN | +44 kanji (KAN-136..179, total 179), ditempel ke 16 lesson kanji; hitungan deskripsi/explanation semua 20 lesson disamakan dengan payload aktual; +176 soal (44 flashcard + 132 scorable) dan PRAC diperbarui; stroke-order 321 glyph. `半` memakai 5 goresan mengikuti KanjiVG (bukan hitungan kamus 8) |

Gate supervisor: `sync-lessons-meta` sinkron → `build-expectations` (kanji 179, questions 4200) → `content:manifest` (`e754281e…`) → `content:validate` PASSED → `check-n5-quality` (overlap PRAC/EVAL 0/620, duplikat 0, vocab tak teruji 0) → `typecheck` ✓ → `lint` 0 error/21 warning baseline → `test` 205/205 → `test:component` 3/3 → `build` ✓ → `bundle:check` 175,2 KB ≤ 200 KB. Total soal 4200 (3055 scorable), assessment tetap 292.
