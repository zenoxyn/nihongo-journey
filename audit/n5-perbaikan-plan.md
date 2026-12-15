# Rencana Perbaikan Pembelajaran JLPT N5 — Nihongo Journey

**Status:** Rencana perbaikan, belum diimplementasikan  
**Tanggal baseline:** 15 Desember 2026  
**Baseline data:** `npm run content:validate` lolos — 6 modul, 50 unit, 128 lesson, 220 kana, 3.273 soal/12 tipe, 280 assessment  
**Keputusan scope:** Sumber materi berbantuan AI **diterima** untuk proyek non-komersial. Tidak ada workstream verifikasi sumber eksternal dalam rencana ini. Disclaimer “latihan orisinal, bukan soal resmi JLPT” tetap dipertahankan.

---

## 1. Tujuan akhir

Meningkatkan paket belajar N5 dari “sangat kaya secara jumlah, tetapi belum tuntas secara kualitas” menjadi paket yang memenuhi empat hal berikut:

1. **Urut dan tuntas:** seluruh materi inti kosakata, kanji, dan grammar diajarkan sebelum bagian persiapan JLPT, dengan evaluasi untuk setiap lesson inti.
2. **Tidak mendaur ulang:** tidak ada teks reading/listening duplikat, tidak ada evaluasi yang hanya mengambil subset soal latihan, dan tidak ada soal scorable duplikat.
3. **Listening layak latih:** audio bervariasi, cukup panjang, tugasnya beragam, dan soal benar-benar menguji yang didengar — bukan judul atau naskah.
4. **Simulasi terasa seperti latihan ujian:** bagian A/B/C/D seimbang, soal grammar kontekstual, kata yang diuji adalah kata yang diajarkan, dan audio listening jauh lebih banyak daripada kondisi saat ini.

Rencana ini hanya memperbaiki **konten, urutan kurikulum, bank soal, audio, dan aturan validasi konten**. Tidak ada perubahan backend/akun, tidak ada level baru di luar N5, dan tidak ada klaim prediksi kelulusan JLPT.

---

## 2. Keputusan yang sudah final

| ID | Keputusan | Konsekuensi |
|---|---|---|
| D-01 | Sumber AI diterima untuk proyek non-komersial. | `src/data/references/source-list.json` tetap sebagai provenance internal. Tidak ada tugas “verifikasi semua sumber” dan tidak ada blocker rilis karena status `unverified`. |
| D-02 | Disclaimer simulasi dan latihan dipertahankan. | Semua simulasi tetap menyatakan skor aplikasi bukan skor resmi JLPT dan tidak memprediksi kelulusan. |
| D-03 | Jumlah soal resmi JLPT per bagian tidak diklaim. | Audit format N5 yang sudah ada mencatat jumlah soal resmi **NOT VERIFIED**. Perbaikan simulasi mengikuti format latihan aplikasi + durasi resmi terverifikasi JEES (Vocabulary 20 menit, Grammar+Reading 40 menit, Listening 30 menit; total 90 menit). |
| D-04 | `contentKey` lesson, kosakata, kanji, grammar, passage, dan soal yang sudah ada **tidak diganti** kecuali soal duplikat yang memang dibuang/ditulis ulang. | Progres lokal pengguna tetap tertaut ke ID yang stabil saat urutan `pathPosition` berubah. |
| D-05 | Pitch accent tetap opsional/deferred, bukan blocker perbaikan ini. | Field `pitchAccent` pada kosakata saat ini 0/1.001. Pengisian pitch accent hanya masuk backlog opsional, bukan syarat selesai rencana ini. |
| D-06 | Satu suara TTS `ja-JP-NanamiNeural` dipertahankan untuk batch ini. | Perbaikan listening berfokus pada naskah, variasi tugas, cue pemisah giliran bicara, dan durasi — bukan pemeran suara baru. |

---

## 3. Baseline aktual (hasil hitung langsung dari data)

### 3.1 Inventaris

| Komponen | Jumlah saat ini | Catatan baseline |
|---|---:|---|
| Modul | 6 | MOD-001 Sistem Tulisan s.d. MOD-006 Persiapan JLPT |
| Unit | 50 | MOD-002 paling besar: 25 unit |
| Lesson | 128 | 889 blok materi; semua lesson punya objectives, explanation, important_notes, summary |
| Lesson per area | Vocabulary 46, Grammar 24, Writing System 22, Kanji 20, Listening 6, Reading 6, JLPT Preparation 4 | — |
| Lesson dengan evaluasi | 114 `hasEvaluation=true`, 14 `false` | 10 lesson inti ekor + 4 lesson strategi JLPT |
| Kana | 104 hiragana + 116 katakana = 220 | Semua tertaut; 142 kana 1-karakter punya glyph goresan |
| Kanji | 135 kanji unik | Semua punya glyph goresan, usageNote, dan 1–2 contoh kata |
| Kosakata | 1.001 entri, 1.000 kata permukaan unik | Semua punya contoh kalimat; 981 contoh unik |
| Grammar | 74 pola, 296 contoh | Tepat 4 contoh/pola; 213 positive, 35 past, 27 question, 21 negative |
| Reading | 75 passage, **63 teks unik** | Median 89 karakter Jepang, maksimum 132 |
| Listening | 52 skrip, **31 teks unik** | Total teks 1.999 karakter Jepang; total audio 492,4 detik |
| Soal | 3.273 = 2.172 scorable + 1.101 flashcard | 12 tipe soal; difficulty scorable: easy 974, medium 980, hard 218 |
| Assessment | 280 | 124 lesson_practice, 114 lesson_evaluation, 21 practice_set, 16 module_exam, 5 simulation |
| Simulasi | 5 × 70 soal = 350 ID unik | A 20, B 15, C 15, D 20; semua multiple-choice untuk A/B |
| File audio | 52 MP3 = 2.954.160 byte | Voice `ja-JP-NanamiNeural`, rate `-5%` |

### 3.2 Temuan baseline yang menjadi dasar rencana

1. **Listening duplikat:** `LST-001–027` adalah 6 teks yang diulang 4–5 kali. Total 21 skrip duplikat dan 81 soal menempel pada 6 audio yang sama.
2. **Soal listening rusak:** 27 soal memakai template `[LST-xxx · Naskah] Apa arti atau maksud utama dari "<judul>"?`; 6 soal legacy berprompt `[Naskah Menyimak — Audio belum tersedia]` padahal MP3 tersedia.
3. **Reading duplikat:** `RDG-001–018` adalah 6 teks yang masing-masing muncul 3 kali. Ada 12 passage duplikat.
4. **Materi inti di ekor:** 10 lesson posisi 119–128 berada setelah lesson persiapan JLPT dan semuanya tanpa EVAL. Dari 10 itu, 332 kosakata hanya tertaut di sana, 58 kanji hanya tertaut di sana, dan 18 pola grammar hanya tertaut di sana.
5. **EVAL mengulang PRAC:** seluruh 114 evaluation berisi tepat 5 soal scorable, dan 570/570 soal EVAL adalah subset PRAC lesson yang sama — 0 soal baru.
6. **Coverage kosakata timpang:** 186 dari 1.001 kosakata tidak muncul di teks soal scorable mana pun (hanya di flashcard). Pada 4 lesson kosakata ekor hanya ada 80 soal scorable untuk 332 kata, dan 64 kata tidak muncul di soal scorable sama sekali.
7. **Soal duplikat:** 51 soal scorable berada dalam 21 kelompok duplikat konten (prompt+opsi+jawaban sama/nyaris sama).
8. **Simulasi belum bervariasi:** 350 soal simulasi hanya memakai 3 tipe (multiple_choice 175, listening_comprehension 100, reading_comprehension 75). Bagian B seluruhnya meta-bahasa (“fungsi utama pola …”). 17 dari 40 kata pada soal bacaan bagian A tidak ada di bank 1.001 kosakata.
9. **Practice set tidak konsisten durasi:** seluruh 21 practice set berlabel 15 menit, tetapi jumlah soalnya 12–42.
10. **Module exam banyak tumpang tindih dengan practice set:** 257 dari 310 soal module exam juga dipakai practice set.

---

## 4. Target akhir yang terukur

Perbaikan dinyatakan selesai apabila seluruh target berikut terpenuhi. Target dihitung dari `src/data` dan `public/audio` oleh laporan kualitas pada WS-0.

| # | Target | Kondisi akhir minimum |
|---|---|---|
| T-01 | Urutan kurikulum | Keempat lesson `jlpt_preparation` adalah 4 posisi terakhir (125–128 setelah reorder). Tidak ada lesson kosakata/kanji/grammar inti setelahnya. |
| T-02 | Evaluasi lesson inti | 124 lesson non-JLPT semuanya `hasEvaluation=true` dan memiliki PRAC + EVAL. Empat lesson strategi JLPT tetap tanpa EVAL. |
| T-03 | EVAL tidak mendaur ulang PRAC | Untuk setiap lesson, `questionIds` EVAL **disjoint** dari PRAC secara ID dan tidak ada duplikat konten prompt+opsi+jawaban. Setiap EVAL ≥5 soal scorable. |
| T-04 | Listening unik | 52 skrip listening memiliki 52 teks ternormalisasi unik. Tidak ada judul berekor `(2)`, `(3)`, dst. untuk teks yang sama. |
| T-05 | Listening bermakna | ≥45 dari 52 skrip minimal 50 karakter Jepang; maksimal 7 skrip sound-drill pendek, masing-masing tetap unik. Total karakter Jepang skrip naik dari 1.999 menjadi ≥4.500. |
| T-06 | Durasi audio | Total durasi 52 MP3 ≥1.080 detik (18 menit), naik dari 492,4 detik. Setiap simulasi bagian D memiliki total audio ≥240 detik. |
| T-07 | Soal listening bersih | 0 prompt mengandung “Audio belum tersedia”. 0 prompt menanyakan arti/maksud judul. Prompt menyebut audio secara konsisten (“Dengarkan …”) untuk soal berbasis audio. |
| T-08 | Reading unik | 75 passage reading memiliki 75 teks ternormalisasi unik. |
| T-09 | Panjang reading per tipe | `words`: teks tanda/label unik (15–40 karakter masih wajar). `sentences`: ≥60 karakter. `dialogue`: ≥80. `paragraph`/`diary`: ≥100. `notice`: ≥100. `email`/`announcement`: ≥120. Median keseluruhan naik dari 89 menjadi ≥100 karakter. |
| T-10 | Coverage kosakata scorable | 0 kosakata yang sama sekali tidak muncul sebagai target pada soal scorable mana pun. Setiap kosakata tertaut minimal ke 1 soal scorable pada lesson pemiliknya (sebagai jawaban/target, bukan hanya distractor). |
| T-11 | Lesson kosakata seimbang | Setiap lesson vocabulary memiliki jumlah soal scorable ≥ maks(10, ceil(0,75 × jumlah kata tertaut)). |
| T-12 | Duplikat soal hilang | 0 kelompok soal scorable duplikat konten. 0 flashcard duplikat prompt+jawaban, kecuali pengulangan yang disengaja untuk drill kana dengan variasi opsi yang berbeda nyata. |
| T-13 | Simulasi A pada bank yang diajarkan | Setiap kata target soal bacaan/arti kata bagian A ada di bank kosakata 1.001 (atau entri kosakata barunya memang ditambahkan dan tertaut ke lesson). |
| T-14 | Simulasi B kontekstual | Maksimal 25% soal B bertanya “fungsi utama pola …”. ≥75% soal B berupa penyelesaian/arti kalimat kontekstual dalam bahasa Jepang. |
| T-15 | Simulasi C/D berkelas | Setiap simulasi C memakai 6–8 passage unik dengan total ≥900 karakter Jepang. Setiap simulasi D memakai 5–10 klip unik dengan total audio ≥240 detik dan maksimal 1 klip sound-drill pendek. |
| T-16 | Durasi practice set realistis | Dari 21 practice set, tidak ada set berlabel 15 menit dengan >20 soal kecuali soal-soalnya terikat passage yang sama. `suggestedMinutes` dihitung dari model estimasi per tipe soal pada §7.5. |
| T-17 | Module exam lebih mandiri | Overlap ID soal module exam dengan practice set turun dari 257/310 menjadi ≤25% dari total soal module exam, kecuali didokumentasikan per set. |
| T-18 | Validasi otomatis | `npm run content:validate` lolos termasuk aturan anti-duplikasi/anti subset baru. Laporan kualitas WS-0 keluar dengan status lolos untuk T-01 s.d. T-17. |

---

## 5. Prinsip pengerjaan (berlaku untuk semua workstream)

1. **Satu batch konten = satu tujuan terukur.** Jangan mencampur reorder kurikulum, penulisan ulang soal, dan regenerasi audio dalam satu perubahan besar tanpa laporan sebelum/sesudah.
2. **Sumber AI diterima, kualitas Jepang tetap dijaga.** Setiap contoh kalimat baru wajib konsisten pada empat lapis: `japanese`, `reading`, `romaji`, `translationId`. Setiap soal baru wajib punya `correctAnswer` yang benar-benar ada di `options` (untuk tipe pilihan) dan `explanation` yang menyebut alasan, bukan mengulang jawaban.
3. **Tidak mengubah `contentKey` secara diam-diam.** Mengganti isi boleh; mengganti ID harus dicatat sebagai keputusan terpisah karena ID tertaut ke assignment, progres, dan manifest.
4. **Prosedur hash tidak boleh dilewati.** Setiap entri JSON yang berubah dihitung ulang `contentHash`-nya dengan rumus validator: `sha256(JSON.stringify(entri tanpa contentHash))`. Setelah itu: sinkronkan `lessons-meta.json`, jalankan `npm run content:manifest`, perbarui `audit/build-expectations.json` bila jumlah entitas berubah, lalu `npm run content:validate`.
5. **Audio selalu diregenerasi dari naskah.** Sumber kebenaran audio adalah `listening-scripts.json` (`ttsScript`). MP3 tidak diedit manual; perubahan naskah selalu diikuti `py scripts/generate-audio.py` dan pemeriksaan `public/audio/manifest.json`.
6. **EVAL adalah bank tertahan.** Soal EVAL tidak boleh disalin dari PRAC, tidak boleh muncul di practice set/module exam/simulasi, dan kunci jawabannya tidak tampil sebelum pengguna mengirim jawaban (mengikuti perilaku aplikasi yang ada).
7. **Distractor harus masuk akal.** Jawaban salah dipilih dari medan semantik yang sama (mis. sama-sama waktu, tempat, kata kerja sejenis) dan tidak memakai kalimat generik acak seperti “Pembicara membatalkan semua acara pada hari itu” kecuali kalimat itu memang masuk akal sebagai pengecoh pada topik audio tersebut.

---

## 6. Fase dan dependensi

| Fase | Workstream | Ketergantungan | Hasil utama |
|---|---|---|---|
| 0 | WS-0 Baseline & laporan kualitas | — | Laporan sebelum/sesudah yang bisa diulang; aturan validator baru disiapkan |
| 1 | WS-1 Reorder kurikulum + EVAL lesson ekor | WS-0 | 10 lesson ekor pindah ke jalur inti; 124 lesson non-JLPT semua punya PRAC+EVAL |
| 2 | WS-2 Listening rebuild | WS-0; sebaiknya setelah peta path WS-1 dibekukan | 21 skrip unik baru, 33 template soal diperbaiki, 52 MP3 diregenerasi |
| 3 | WS-3 Reading dedup & pendalaman | WS-0 | 12 passage unik baru menggantikan `RDG-002/003/005/006/008/009/011/012/014/015/017/018` |
| 4 | WS-4 Bank EVAL tertahan, coverage kosakata, durasi practice set, module exam | WS-1 (lesson berpindah), WS-2/WS-3 (soal passage baru) | 570 soal EVAL baru; 186 kosakata tanpa soal tercakup; durasi set wajar; overlap module exam turun |
| 5 | WS-5 Redesign simulasi A/B/C/D | WS-1, WS-2, WS-3, WS-4 | A selaras bank kosakata; B kontekstual; C/D lebih panjang dan bervariasi |
| 6 | WS-6 Poles grammar, kanji, kana, kosakata | WS-1, WS-4 | Contoh grammar ≥6/pola untuk pola inti; kebutuhan penopang terpenuhi |
| 7 | WS-7 QA akhir & CI | Semua WS | Gate penuh hijau; smoke route terkait; sampling manual listening/reading/soal baru |

Urutan ini penting: **jangan menulis soal simulasi sebelum listening dan reading final**, karena simulasi menarik soal dari passage kedua area itu.

---

## 7. Rencana detail per workstream

### 7.1 WS-0 — Baseline, pengukuran, dan pagar validasi

**Tujuan:** setiap perbaikan berikutnya bisa dibuktikan dengan angka, bukan kesan.

#### Tugas

- [ ] **WS0-01 Bekukan baseline.** Catat ringkasan commit kerja dan hasil `npm run content:validate` (hash manifest saat baseline: `24e56ce7…`). Simpan tabel §3 sebagai acuan sebelum/sesudah.
- [ ] **WS0-02 Buat laporan kualitas konten.** Tambahkan skrip laporan (mis. `scripts/check-n5-quality.mjs`) yang menghitung dan melaporkan:
  - jumlah teks ternormalisasi unik untuk reading dan listening, termasuk daftar kelompok duplikat;
  - panjang karakter Jepang per passage/skrip dan totalnya;
  - durasi semua MP3 (`ffprobe` bila tersedia, atau parser frame MP3 seperti yang dipakai saat baseline) dan durasi audio per simulasi;
  - 10 lesson terakhir dan lesson tanpa EVAL;
  - irisan ID antara PRAC dan EVAL per lesson, serta tumpang tindih konten ternormalisasi;
  - daftar kosakata yang tidak muncul sebagai target pada soal scorable (target = jawaban benar, isi pasangan matching, atau kata yang ditanyakan secara eksplisit);
  - kelompok soal scorable duplikat (prompt + opsi + jawaban ternormalisasi);
  - statistik simulasi per bagian: tipe soal, passage terpakai, kata target yang tidak ada di bank kosakata.
- [ ] **WS0-03 Siapkan aturan validator baru** pada `scripts/validate-content.ts` (diaktifkan setelah konten batch terkait selesai, agar validasi tidak merah berkepanjangan):
  - teks listening ternormalisasi harus unik;
  - teks reading ternormalisasi harus unik;
  - prompt soal listening dilarang mengandung artefak lama `Audio belum tersedia` bila passage-nya sudah `audioStatus: available`;
  - prompt listening dilarang memakai template lama `Apa arti atau maksud utama dari "<judul>"`;
  - `questionIds` EVAL harus disjoint dari PRAC lesson yang sama;
  - 4 lesson terakhir pada `path.json` harus berarea `jlpt_preparation`;
  - tidak ada dua soal scorable dengan prompt+opsi+jawaban ternormalisasi identik.
- [ ] **WS0-04 Tetapkan skema laporan.** Laporan menulis ringkasan yang sama sebelum dan sesudah tiap fase agar bisa dibandingkan (jumlah unik, total karakter, total detik audio, irisan PRAC/EVAL, kosakata tak tercakup).

#### Kriteria selesai WS-0

- Laporan berjalan dan mereproduksi angka baseline §3.
- Aturan validator baru sudah tertulis; aturan yang belum lolos karena konten lama ditandai sebagai target fase berikutnya, bukan diam-diam dilonggarkan.

---

### 7.2 WS-1 — Pindahkan 10 lesson ekor ke jalur inti dan lengkapi evaluasinya

**Baseline masalah:** `LES-VOC-043–046`, `LES-KAN-017–020`, dan `LES-GRA-023–024` berada di posisi 119–128, **setelah** lesson persiapan JLPT (115–118), dan semuanya `hasEvaluation=false` (hanya punya PRAC, tanpa EVAL). Padahal ketiganya menyimpan materi yang sangat inti.

#### Isi 10 lesson ekor

| Lesson | Posisi sekarang | Isi yang hanya tertaut di sini |
|---|---:|---|
| `LES-VOC-043` Angka & kata bantu bilangan lanjutan | 119 | 36 kata hanya di sini (mis. `三, 十, 百, 千, 万, 名, 枚, 階, 分, 一本, 二人`) |
| `LES-VOC-044` Waktu, tanggal & durasi | 120 | 57 kata hanya di sini (mis. `月曜日, 日曜日, 一月, 十二月, 今週, 明後日, 一昨日, 来年, 毎朝`) |
| `LES-VOC-045` Sekolah, makanan & belanja | 121 | 127 kata hanya di sini (mis. `教室, 宿題, 試験, 授業, 教科書, 鉛筆, 大学, 漢字`) |
| `LES-VOC-046` Tempat, transportasi & cuaca | 122 | 112 kata hanya di sini (mis. `店, 公園, 銀行, 空港, バス, 自転車, 切符, 新幹線, 地下鉄`) |
| `LES-KAN-017` Angka & waktu lanjutan | 123 | Bagian dari total 58 kanji yang hanya tertaut di 4 lesson kanji ekor (termasuk `六, 九, 百, 千, 万, 円, 年, 月, 分`) |
| `LES-KAN-018` Tempat & arah | 124 | Termasuk `北, 南, 西, 前, 後, 左, 右, 家` |
| `LES-KAN-019` Tubuh & keluarga | 125 | Termasuk `男, 女, 子, 父, 母, 友, 体, 手, 足, 頭, 顔` |
| `LES-KAN-020` Kata kerja & sekolah | 126 | Termasuk `見, 言, 買, 作, 帰, 起, 読, 書, 校, 語` |
| `LES-GRA-023` Izin, Permintaan & Bentuk ない Lanjutan | 127 | 9 pola: `GRA-025–029, GRA-034, GRA-039–041` (`〜てもいいです, 〜ないでください, 〜てはいけません, 〜てから, 〜ほしい, 〜前に, 〜後で`, dst.) |
| `LES-GRA-024` Kondisional & Menyatakan Alasan Lanjutan | 128 | 9 pola: `GRA-030–033, GRA-035–038, GRA-062` (`〜たら, 〜と, 〜ば, 〜すぎる, 〜たり, 〜し, 〜ても, 〜とき`, dst.) |

#### Tugas

- [ ] **WS1-01 Susun peta reorder (dokumen kerja sebelum mengubah JSON).** Setiap lesson ekor dipetakan ke jangkar posisinya sekarang berdasarkan tema dan prerequisite. Prinsip peta:
  - `LES-VOC-043` (angka/counters) didekatkan ke lesson angka dan counter yang sudah ada (`LES-VOC-003/004`, `LES-VOC-040–042`) — bukan di akhir.
  - `LES-VOC-044` (waktu/tanggal) didekatkan ke lesson waktu/tanggal dasar dan `LES-GRA-014` (waktu dan jumlah).
  - `LES-VOC-045` (sekolah/makanan/belanja) didekatkan ke lesson sekolah (`LES-VOC-012`) dan makanan/minuman (`LES-VOC-017/018`), atau tepat sebelum blok vocab lanjutan yang relevan.
  - `LES-VOC-046` (tempat/transportasi/cuaca) didekatkan ke lesson tempat (`LES-VOC-019/020`), transportasi (`LES-VOC-021`), dan cuaca (`LES-VOC-022`).
  - `LES-KAN-017–020` disisipkan mengikuti pasangan temanya (angka/waktu, tempat/arah, tubuh/keluarga, kata kerja/sekolah), bukan diblok sekaligus di satu tempat kecuali peta menunjukkan itu memang berurutan secara tematik.
  - `LES-GRA-023` disisipkan setelah lesson bentuk-て dan izin/larangan dasar (`LES-GRA-017–019`); `LES-GRA-024` disisipkan setelah perbandingan serta alasan/kontras (`LES-GRA-020–022`).
  - Hasil akhir peta: posisi 1–124 untuk materi inti, 125–128 untuk `LES-JLP-001–004`.
- [ ] **WS1-02 Terapkan reorder secara mekanis dan aman.** Untuk setiap lesson yang berpindah: perbarui `pathPosition` hanya bila memang berubah; jaga `contentKey`, `unitId`, `prerequisites`, dan isi blok tetap sama kecuali prerequisite perlu diselaraskan dengan urutan baru. Perbarui `src/data/curriculum/path.json` agar 1:1 dengan `pathPosition`, lalu sinkronkan `src/data/lessons-meta.json`, hitung ulang `contentHash` lesson yang berubah, jalankan `content:manifest`, dan validasi.
- [ ] **WS1-03 Tandai 10 lesson sebagai lesson inti.** Ubah `hasEvaluation` menjadi `true` pada kesepuluh lesson, sehingga total `hasEvaluation=true` menjadi 124 dan yang `false` tinggal 4 lesson strategi JLPT.
- [ ] **WS1-04 Buat EVAL untuk 10 lesson.** PRAC untuk kesepuluh lesson sudah ada (39/38/27/15/33/16/41/62/141/126 soal di file soal lesson masing-masing; yang scorable 39/38/27/15/33/16/17/14/26/23). Tambahkan `EVAL-<lessonKey>` pada `lesson-practice-eval.json` dengan:
  - minimal 5 soal scorable **baru** (tidak ada di PRAC lesson itu);
  - komposisi per area mengikuti kaidah WS-4 (§7.4): vocab = vocabulary_recall + multiple_choice + true_false + typing_answer + fill_in_blank; kanji = character_recognition + multiple_choice + reading + true_false + typing_answer; grammar = reading_comprehension (arti kalimat) + fill_in_blank + true_false + sentence_arrangement + multiple_choice;
  - `suggestedPassingRatio: 0.8`, `suggestedMinutes: 10`, disclaimer yang sama dengan EVAL lain;
  - untuk 4 lesson vocab ekor, soal EVAL sekaligus mulai menutup celah coverage 332 kata (dirinci pada WS-4).
- [ ] **WS1-05 Audit prerequisite setelah reorder.** Setiap prerequisite harus berada lebih awal pada path baru. Bila reorder memaksa perubahan prerequisite, catat alasannya di peta WS1-01.
- [ ] **WS1-06 Uji tampilan jalur.** Buka halaman Path/Module/Lesson untuk lesson yang berpindah dan pastikan urutan tampil sama dengan `path.json`.

#### Kriteria selesai WS-1

- Posisi 125–128 adalah `LES-JLP-001–004`; tidak ada lesson inti setelahnya.
- 124 lesson non-JLPT memiliki PRAC dan EVAL; 10 lesson ekor kini berstatus `hasEvaluation=true`.
- `npm run content:validate` lolos (validator memaksa PRAC+EVAL dan ≥5 soal scorable untuk setiap `hasEvaluation=true`).

---

### 7.3 WS-2 — Bangun ulang listening: hilangkan duplikasi, perbaiki soal, perpanjang audio

**Baseline masalah:** 52 skrip tetapi hanya 31 teks unik; total audio 492,4 detik; 27 soal bertemplate judul; 6 soal legacy “Audio belum tersedia”; 81 soal menempel pada 6 audio duplikat.

#### Kelompok duplikat yang harus diganti

| Kelompok | Skrip | Teks unik yang tersisa | Slot yang ditulis ulang |
|---|---|---|---|
| Sound: panjang vokal | `LST-001–005` (`おばあさん` ×5) | 1 | 4 skrip baru yang unik |
| Kata/frasa | `LST-006–010` (`きってを 買います。` ×5) | 1 | 4 skrip baru yang unik |
| Dialog waktu | `LST-011–015` (`A：今、何時ですか。B：午後三時です。` ×5) | 1 | 4 dialog baru, giliran bicara dipisah per baris |
| Monolog aktivitas pagi | `LST-016–019` (`毎朝六時に起きて、コーヒーを飲みます。` ×4) | 1 | 3 monolog baru yang unik |
| Pengumuman kereta | `LST-020–023` (`次の電車は東京行きです。三番線から出ます。` ×4) | 1 | 3 pengumuman baru |
| Maksud pembicara | `LST-024–027` (ajakan ke perpustakaan ×4) | 1 | 3 dialog maksud/penolakan baru |
| **Total** | `LST-001–027` | **6** | **21 skrip baru** |

Skrip `LST-028–052` (25 skrip unik: pengumuman, dialog telepon, dialog ajakan) adalah bagian terkuat saat ini dan dipertahankan sebagai acuan panjang/gaya. Empat di antaranya adalah sound-drill pendek (`LST-039, LST-040, LST-051, LST-052`) dan tetap sah sebagai drill — yang menjadi masalah adalah salinan persisnya di `LST-002–027`.

#### Tugas

- [ ] **WS2-01 Tulis lembar rancangan 21 skrip baru sebelum menyentuh JSON.** Setiap rancangan memuat: `contentKey` tujuan, `lessonId`, `passageType`, judul tanpa sufiks `(n)`, daftar baris `[speaker, japanese, reading, romaji, translationId]`, fokus tugas (detail waktu/tempat/angka, maksud pembicara, kosakata kontekstual, atau diskriminasi bunyi), dan daftar kosakata pendukung. Pembagian target:
  - 4 sound/word-discrimination baru untuk `LES-LST-001` — pasangan kata yang **berbeda bunyi/kata**, bukan salinan. Pertahankan diskriminasi panjang vokal dan bunyi mirip (`tsu/su`, `zu/ji`, vokal panjang), tetapi setiap item memakai pasangan kata berbeda.
  - 4 frasa/kata pendek baru untuk `LES-LST-002` — kalimat beli/tanya/jawab 1–2 kalimat dengan benda dan angka yang bervariasi.
  - 4 dialog baru untuk `LES-LST-003` — telepon/janji/waktu, 3–5 baris, giliran A/B dipisah per baris (bukan satu baris berisi `A：… B：…`).
  - 3 monolog baru untuk `LES-LST-004` — rutinitas harian 2–4 kalimat.
  - 3 pengumuman baru untuk `LES-LST-005` — stasiun/perpustakaan/sekolah/museum, 3 baris mengikuti pola `LST-028–031, LST-041–044`.
  - 3 dialog maksud pembicara baru untuk `LES-LST-006` — ajakan, penolakan halus, rencana, 3–4 baris.
- [ ] **WS2-02 Terapkan panjang minimum per tipe.** Dialog/monolog/pengumuman baru minimal 50 karakter Jepang (ideal 60–100). Sound-drill boleh pendek, tetapi wajib terdiri atas minimal 2 kata/frasa kontras yang berbeda dan tidak mengulang teks item lain.
- [ ] **WS2-03 Tulis ulang soal pada 6 skrip lama yang dipertahankan.** Untuk `LST-001, LST-006, LST-011, LST-016, LST-020, LST-024`, pertahankan soal yang sudah baik (mis. varian “Dengarkan audionya …” pada `LST-001`) dan buang/ganti soal bertemplate judul. Total 27 soal template judul di seluruh bank harus hilang.
- [ ] **WS2-04 Tulis soal untuk 21 skrip baru.** Setiap skrip baru mendapat 3–5 soal `listening_comprehension` dengan campuran tugas:
  - minimal 1 soal maksud/isi utama yang merujuk pada isi audio (bukan judul);
  - minimal 1 soal informasi spesifik (waktu, tempat, peron, harga, nama, jumlah);
  - minimal 1 soal kosakata kontekstual atau maksud pembicara.
  Prompt memakai bentuk konsisten “Dengarkan audionya …” / “Berdasarkan audio …”. Dilarang memakai frasa “dalam naskah … «judul»” sebagai satu-satunya jangkar soal.
- [ ] **WS2-05 Hapus 6 soal legacy.** Soal `QST-JLP-0036/0037/0073/0074/0110/0111` pada `PRC-LST-MEDIUM` (prompt `[Naskah Menyimak — Audio belum tersedia] …`, masing-masing berpasangan duplikat dengan urutan opsi berbeda) dihapus atau ditulis ulang menjadi soal audio asli yang tertaut ke passage. Target akhir: 0 prompt berbau “Audio belum tersedia”.
- [ ] **WS2-06 Rapikan 39 skrip lama yang dipertahankan seperlunya.** Judul bersufiks `(2)`–`(5)` pada skrip yang dipertahankan diganti menjadi judul deskriptif unik. Baris dialog yang masih menumpuk `A：… B：…` dalam satu baris (pada item lama yang dipertahankan) dipecah menjadi baris per giliran agar pertanyaan “kalimat pertama/kedua/ketiga” merujuk pada baris yang benar.
- [ ] **WS2-07 Regenerasi dan verifikasi audio.** Jalankan `py scripts/generate-audio.py`, pastikan 52 MP3 cocok dengan `public/audio/manifest.json` (byte + sha256), dengarkan seluruh 21 skrip baru + sampel skrip lama, dan catat total detik hasil akhir.
- [ ] **WS2-08 Perbarui hash dan validasi.** Hitung ulang `contentHash` semua passage dan soal yang berubah, jalankan `content:manifest`, lalu `content:validate`. Duplikasi teks harus nol pada laporan WS-0.

#### Kriteria selesai WS-2

- 52 teks skrip unik; 0 judul yang hanya berbeda sufiks nomor untuk teks sama.
- Total karakter Jepang ≥4.500; ≥45 skrip ≥50 karakter; total durasi ≥1.080 detik.
- 0 prompt template judul; 0 prompt “Audio belum tersedia”; soal pada skrip duplikat lama sudah menulis ulang atau terhapus.

---

### 7.4 WS-3 — Reading: hilangkan 12 passage duplikat dan perdalam teks

**Baseline masalah:** 75 passage tetapi hanya 63 teks unik. Enam teks masing-masing muncul 3 kali pada `RDG-001–018`. Median panjang hanya 89 karakter, maksimum 132.

#### Tugas

- [ ] **WS3-01 Pertahankan 6 passage pertama, ganti 12 salinan.** Passage yang dipertahankan: `RDG-001, RDG-004, RDG-007, RDG-010, RDG-013, RDG-016`. Passage yang ditulis ulang total: `RDG-002, RDG-003, RDG-005, RDG-006, RDG-008, RDG-009, RDG-011, RDG-012, RDG-014, RDG-015, RDG-017, RDG-018`. `passageType` dan `lessonId` dipertahankan agar progression lesson tidak berubah.
- [ ] **WS3-02 Tulis 12 passage baru mengikuti kelompok temanya:**
  - `RDG-002/003` (`words`, tanda stasiun → tanda tempat lain: stasiun berbeda, perpustakaan, sekolah, toko) — kata dan urutan tanda berbeda, tetap dibaca sebagai daftar tanda.
  - `RDG-005/006` (`sentences`, jadwal harian) — rutinitas berbeda (belajar, olahraga, membantu di rumah) dengan waktu yang berbeda.
  - `RDG-008/009` (`dialogue`, toko buku) — layanan/objek berbeda (toko baju, restoran, kantor tiket).
  - `RDG-011/012` (`paragraph`, akhir pekan di taman) — aktivitas dan cuaca berbeda.
  - `RDG-014/015` (`diary`, catatan belajar) — tempat belajar dan alasan berbeda.
  - `RDG-017/018` (`notice`, pengumuman kelas) — acara, hari, dan aturan yang berbeda.
- [ ] **WS3-03 Penuhi panjang minimum per tipe** sesuai T-09. Passage `email` dan `announcement` yang sudah ada (8 + 6 teks, median 106 dan 116 karakter) menjadi acuan panjang atas.
- [ ] **WS3-04 Isi kosakata passage secara berguna.** Setiap passage mempertahankan 2–3 entri `vocabulary` yang benar-benar menopang pemahaman teks pada level N5. Passage `words` minimal tetap 2 entri.
- [ ] **WS3-05 Tulis ulang soal pada 12 passage baru.** Setiap passage baru mendapat 3–5 soal `reading_comprehension` dengan campuran: detail spesifik, maksud utama, arti kata dari konteks, dan (maksimal 1 per passage) pernyataan TIDAK sesuai. Kurangi ketergantungan pada template “Pada kalimat ke-N …” — template itu sah, tetapi pada bank saat ini mendominasi (29 soal); untuk passage baru, pertanyaan baris hanya dipakai bila detailnya memang terikat urutan kalimat.
- [ ] **WS3-06 Jaga aturan audio reading.** Seluruh reading tetap `audioPath: null` dan `audioStatus: none`, sesuai validator DATA-012.

#### Kriteria selesai WS-3

- 75 teks reading unik; 0 salinan persis.
- Seluruh 12 passage baru memenuhi panjang minimum tipenya.
- Soal pada passage baru tidak ada yang bertanya tentang judul sebagai isi teks.

---

### 7.5 WS-4 — Bank soal: EVAL tertahan, coverage kosakata, durasi practice set, module exam

**Baseline masalah:** 114 EVAL × tepat 5 soal, semuanya subset PRAC (570/570 terpakai ulang, 0 baru). 186 kosakata hanya di flashcard. 21 kelompok soal scorable duplikat (51 soal). Seluruh practice set berlabel 15 menit padahal isinya 12–42 soal. 257/310 soal module exam juga dipakai practice set.

#### Tugas

- [ ] **WS4-01 Buat bank EVAL tertahan sebanyak 570 soal baru.** Untuk 114 lesson yang sudah punya EVAL, tulis 5 soal scorable baru per lesson yang **bukan** soal PRAC lesson itu (berbeda ID dan berbeda konten; mengganti urutan opsi saja tidak cukup). Untuk 10 lesson ekor pada WS-1, bank ini sekaligus menjadi EVAL pertamanya (50 dari 570 soal). Komposisi per area mengikuti pola yang sudah dipakai aplikasi:
  - `writing_system`: 1 character_recognition, 1 multiple_choice, 1 true_false, 1 typing_answer, 1 matching.
  - `vocabulary`: 1 vocabulary_recall, 1 multiple_choice, 1 true_false, 1 typing_answer, 1 fill_in_blank.
  - `grammar`: 1 reading_comprehension, 1 fill_in_blank, 1 true_false, 1 sentence_arrangement, 1 multiple_choice.
  - `kanji`: 1 character_recognition, 1 multiple_choice, 1 reading, 1 true_false, 1 typing_answer.
  - `reading`: 5 reading_comprehension dari minimal 2 passage berbeda bila tersedia pada lesson itu.
  - `listening`: 5 listening_comprehension dari minimal 2 skrip berbeda bila tersedia pada lesson itu.
  Soal EVAL tidak boleh dipakai di practice set, module exam, atau simulasi.
- [ ] **WS4-02 Tutup celah 186 kosakata tanpa soal scorable.** Buat daftar final dari laporan WS-0, lalu tambahkan soal scorable tertarget. Satu soal boleh menargetkan beberapa kata hanya bila formatnya memang menargetkannya (mis. matching 3 pasangan, susunan kalimat) dan setiap kata tetap muncul sebagai target yang dinilai. Urutan pengerjaan berdasarkan kategori yang paling banyak hilang: kata kerja harian (35), rumah/benda harian (30), makanan/minuman (17), kata sifat (13), kata keterangan/tanya/tunjuk (13), tempat/transportasi (12), keluarga/orang/pekerjaan (12), salam sehari-hari (11), sekolah/belajar (11), waktu/tanggal (11).
- [ ] **WS4-03 Seimbangkan lesson vocabulary.** Setelah WS4-02, periksa per lesson: jumlah soal scorable pada lesson itu harus memenuhi T-11 (≥ maks(10, ceil(0,75 × kata tertaut))). Lesson dengan defisit terbesar saat ini berada pada kosakata dasar dan lanjutan awal (mis. `LES-VOC-001`: 30 kata vs 13 scorable; `LES-VOC-002`: 26 vs 12; `LES-VOC-013–016`: 21–26 kata vs 9–10 scorable) — dahulukan lesson defisit tertinggi.
- [ ] **WS4-04 Bersihkan 21 kelompok soal duplikat.** Untuk setiap kelompok, pertahankan satu soal terbaik dan tulis ulang sisanya dengan entitas/kalimat/opsi yang berbeda nyata (bukan sekadar mengacak urutan opsi). Kelompok yang diketahui baseline meliputi drill kana yang sama pada `LES-WS-001` (mis. soal `あ` muncul 3 kali, soal mengetik romaji `え` muncul 5 kali) dan rangkaian soal pola JLP yang berpasangan (`QST-JLP-0023–0031` vs `QST-JLP-0095–0103`).
- [ ] **WS4-05 Hitung ulang durasi practice set.** Gunakan model estimasi berikut untuk menetapkan `suggestedMinutes` pada 21 practice set (`PRC-*` dan `MIX-*`):

  | Tipe soal | Estimasi per soal |
  |---|---:|
  | multiple_choice, character_recognition, vocabulary_recall, true_false | 0,5 menit |
  | fill_in_blank, typing_answer | 0,75 menit |
  | reading_comprehension yang tertaut passage | 0,75 menit + 1 menit per passage unik di set |
  | listening_comprehension yang tertaut skrip | 0,5 menit + durasi audio skrip tersebut |
  | matching, sentence_arrangement | 1,5 menit |

  Hasilnya dibulatkan ke atas ke kelipatan 5 menit (minimum 10). Set yang hasilnya >30 menit dipecah menjadi dua set (mis. `PRC-VOC-EASY` dan `PRC-VOC-MEDIUM` yang masing-masing 42 soal). Perubahan jumlah practice set memperbarui `audit/build-expectations.json`.
- [ ] **WS4-06 Kurangi overlap module exam dengan practice set.** Susun ulang pemilihan `questionIds` pada 16 module exam agar soal yang belum dipakai practice set diprioritaskan. Bila pool soal per modul tidak cukup, tulis soal module exam baru (soal ini boleh memakai konsep yang sama dengan PRAC, tetapi tidak boleh berupa salinan soal practice set). Target overlap ≤25% (T-17).
- [ ] **WS4-07 Jaga ambang EVAL.** Setiap EVAL akhir tetap ≥5 soal scorable, `suggestedPassingRatio` mengikuti aturan aplikasi saat ini (0,8), dan disclaimer EVAL lama dipertahankan (“kunci jawaban tertanam; ambang penguasaan adalah aturan aplikasi, bukan standar JLPT”).

#### Kriteria selesai WS-4

- 0 irisan ID dan 0 duplikat konten antara PRAC dan EVAL untuk 124 lesson non-JLPT.
- 0 kosakata tanpa target soal scorable; setiap lesson vocabulary memenuhi T-11.
- 0 kelompok soal scorable duplikat konten.
- `suggestedMinutes` seluruh practice set cocok dengan model estimasi; overlap module exam ≤25% atau alasannya tercatat per set.

---

### 7.6 WS-5 — Redesign simulasi: selaraskan kata, grammar kontekstual, dan passage yang lebih panjang

**Baseline masalah:** 5 simulasi × 70 soal (A 20, B 15, C 15, D 20) dengan total 350 ID unik. Bagian A/B seluruhnya multiple-choice. Bagian A memakai 17 kata yang tidak ada di bank kosakata. Seluruh bagian B bertanya tentang fungsi/nama pola. Bagian C hanya 6 passage per simulasi (641–737 karakter). Bagian D hanya 5 klip per simulasi dengan audio 52,6–95,7 detik untuk sesi 30 menit.

#### Tugas

- [ ] **WS5-01 Bereskan kata asing pada bagian A.** Daftar kata pada soal bacaan bagian A yang tidak ada di bank 1.001 kosakata: `食事, 千円, 何人, 火事, 土地, 西口, 右手, 顔色, 競走, 文字, 早い, 晩ご飯, 昼ご飯, 秒針, 森林, 金魚, 夫妻`. Untuk setiap kata, pilih satu keputusan dan catat di lembar kerja:
  - **Ganti** dengan kosakata yang sudah diajarkan (pilihan default), atau
  - **Tambahkan** sebagai entri kosakata baru yang tertaut ke lesson yang sesuai (hanya bila kata itu memang layak N5 dan belum terwakili).
  Setelah keputusan, seluruh kata target bagian A harus lolos T-13.
- [ ] **WS5-02 Variasikan format bagian A dan B dalam batas format latihan.** Pertahankan struktur 20/15/15/20 dan total 90 menit, tetapi ubah komposisi:
  - Bagian A (20): 14 multiple-choice (bacaan kata/arti kata) + 3 fill_in_blank + 3 character_recognition.
  - Bagian B (15): 9 multiple-choice kontekstual + 3 fill_in_blank + 3 sentence_arrangement.
  - Bagian C (15): tetap reading_comprehension tertaut passage.
  - Bagian D (20): tetap listening_comprehension tertaut skrip.
- [ ] **WS5-03 Tulis ulang soal B secara kontekstual.** Dari 75 soal B saat ini (25 “fungsi utama pola”, 25 “arti kalimat pola”, 24 “bentuk pola untuk fungsi”, 1 lain), target akhirnya: maksimal 19 soal (25%) tetap berbentuk identifikasi fungsi pola; minimal 56 soal berbentuk kalimat Jepang dengan kekosongan/konteks yang harus dilengkapi atau dipilih. Prompt tidak boleh menampilkan nama dan struktur pola secara lengkap bila hal itu sudah memberi jawaban. Distractor diambil dari pola satu kategori yang sama (mis. sesama bentuk kondisional atau sesama bentuk permintaan).
- [ ] **WS5-04 Perpanjang dan ragamkan bagian C.** Setiap simulasi memakai 6–8 passage `RDG-046–075` hasil WS-3 (atau passage reading lain yang sudah unik dan lebih panjang), dengan total ≥900 karakter Jepang per simulasi. Komposisi soal per passage: minimal 1 soal detail, dan bila passage memungkinkan 1 soal maksud/inferensi. Passage tidak dipakai ulang antar-simulasi.
- [ ] **WS5-05 Perpanjang bagian D secara nyata.** Setelah WS-2 selesai, setiap simulasi D memakai 5–10 klip unik dari kelompok skrip panjang (dialog/pengumuman/telepon), total audio ≥240 detik per simulasi. Opsi komposisi: 10 klip × 2 soal atau 5 klip × 4 soal dengan klip berdurasi ±45–60 detik. Maksimal 1 klip sound-drill pendek per simulasi. Tidak ada klip yang dipakai di dua simulasi.
- [ ] **WS5-06 Perbaiki laporan skor simulasi tanpa mengklaim skor JLPT.** Hasil simulasi menampilkan jumlah benar per bagian (A, B, C, D) dan rasio mentah per bagian. Rasio lolos 0,6 yang ada dipertahankan sebagai aturan aplikasi, dengan disclaimer yang sudah ada. Tidak mengimplementasikan skor skala 0–180 dan tidak menuliskan prediksi lulus/gagal JLPT.
- [ ] **WS5-07 Pastikan tidak ada kebocoran bank.** Soal simulasi tidak boleh mengambil soal EVAL tertahan (WS-4). Boleh mengambil konsep dari pool PRAC/practice, tetapi prompt+opsi+jawaban tidak boleh identik dengan soal bank lain.

#### Kriteria selesai WS-5

- Bagian A: 100% kata target ada di bank kosakata.
- Bagian B: ≤25% soal identifikasi fungsi pola; ≥75% soal kontekstual.
- Bagian C: ≥900 karakter Jepang per simulasi; Bagian D: ≥240 detik audio per simulasi.
- 350 ID soal tetap unik antar-simulasi dan tidak ada irisan dengan bank EVAL.

---

### 7.7 WS-6 — Poles pendukung: grammar, kanji, kana, kosakata, dan blok lesson

Workstream ini tidak mengubah keputusan besar, tetapi menutup celah kualitas yang tersisa setelah WS-1 s.d. WS-5.

#### Grammar

- [ ] Petakan tumpang tindih pola agar tidak diajarkan dua kali dengan definisi berbeda:
  - `GRA-021` (umbrella izin/larangan/bentuk ない) vs pecahannya `GRA-025, GRA-026, GRA-027` — tetapkan mana yang konsep induk dan mana sub-pola, lalu samakan konteks contohnya.
  - `GRA-020` (permintaan + keadaan `〜ています`) vs `GRA-070` (`〜ています` terfokus) — bedakan ruang lingkup secara eksplisit pada `explanation`/`usageText`.
  - `GRA-015` (`〜く/〜に なります`) vs `GRA-038` (`〜ように なります`, bridge) — tandai bridge sebagai pengantar, bukan materi ujian inti N5.
- [ ] Tambahkan 2 contoh per pola untuk 74 pola inti (target 6 contoh/pola; total naik dari 296 menjadi ±444). Contoh baru wajib menutup bentuk yang saat ini tipis: bank sekarang berisi 213 positive, 35 past, 27 question, 21 negative. Setelah penambahan, proporsi positive untuk pola verba/kata sifat diturunkan agar pola presentasi negatif dan lampau ikut terlatih. Pola bridge (`GRA-028, GRA-032, GRA-038, GRA-039, GRA-074`) ikut tetap berlabel bridge dan tidak dihitung sebagai syarat N5 inti.
- [ ] Lengkapi `notes` yang masih kosong pada 34 pola (`GRA-002–027` sebagian besar, ditambah `GRA-029, GRA-030, GRA-031, GRA-033–037`) khusus untuk pengecualian dan jebakan yang memang penting (mis. ejaan, pengecualian konjugasi, konteks sopan). Tidak mengisi notes secara mekanis pada pola yang tidak membutuhkannya.

#### Kosakata

- [ ] Tambahkan `usageNote` prioritas pada ±200 entri bernilai tinggi: verba transitif/intransitif, kata bantu bilangan, ungkapan waktu/tanggal, kata sifat yang mudah tertukar, dan kata tunjuk. Saat ini `usageNote` baru terisi 20/1.001. (`reviewNote` tetap kosong dan tidak menjadi target batch ini.)
- [ ] Tulis ulang 19 contoh kalimat duplikat agar setiap entri punya konteks contoh yang unik (981 contoh unik saat ini). Satu-satunya homograf permukaan yang memang sah dipertahankan adalah `一日` dengan dua bacaan/arti berbeda (`いちにち` = sehari penuh; `ついたち` = tanggal satu) — kedua entri itu bukan duplikat.
- [ ] Setelah WS-4, tidak ada perubahan jumlah kosakata pada workstream ini kecuali kata baru hasil keputusan WS5-01.

#### Kanji

- [ ] Tambahkan contoh kata kedua pada kanji yang baru punya 1 contoh kata (saat ini rata-rata 1,9 contoh per kanji; minimum 1). Target: seluruh 135 kanji punya 2 contoh kata.
- [ ] Audit karakter kanji yang dipakai kata-kata simulasi tetapi belum ada sebagai entri kanji — dari pemeriksaan awal: `曜, 事, 地, 彼, 達, 紙, 色, 競, 社, 字, 飯, 有, 針, 林, 入` (antara lain dari kata-kata bermasalah pada WS5-01 seperti `競走, 秒針, 森林, 夫妻`). Keputusan per karakter: tambahkan entri kanji (bila memang layak N5) atau ganti kata-nya pada soal. Tidak menambah kanji hanya agar daftar terlihat lengkap.
- [ ] Pertahankan 10 kanji yang hanya punya onyomi (tanpa kunyomi) apa adanya bila memang onyomi-only; tidak memaksakan kunyomi palsu.

#### Kana

- [ ] Lengkapi `exampleWord` yang masih kosong: 3 hiragana (`を, みゅ, びゅ`) dan 20 katakana (termasuk `ヲ, ヂ, ヅ`, sebagian yōon seperti `キョ, ニャ, ヒョ`, dan extended `ファ, ティ, シェ`, dst.). Bila suatu karakter memang tidak punya kata contoh yang wajar, catat alasannya pada `notes` alih-alih mengisi kata karangan.
- [ ] Dokumentasikan perilaku `strokeCount: null` pada 12 extended katakana dan tampilannya pada diagram goresan (komposisi dari glyph kana penyusunnya). Tidak menambah glyph multi-karakter baru.

#### Blok lesson

- [ ] 16 lesson saat ini tidak punya blok `examples` dan 4 lesson tidak punya blok `common_mistakes`. Tambahkan blok yang bermakna pada lesson-lesson tersebut (contoh dan kesalahan nyata), bukan blok tempelan.
- [ ] Empat lesson strategi JLPT (`LES-JLP-001–004`) saat ini hanya 6 blok, tanpa tautan dan tanpa latihan. Tambahkan blok `practice_set_links` yang menunjuk practice set/simulasi terkait dan satu contoh kerja singkat per strategi. Lesson strategi tetap tanpa EVAL.
- [ ] Blok `conjugation_table` saat ini hanya 3 lesson — pertimbangkan penambahan hanya pada lesson konjugasi yang memang diuntungkan (bentuk て, kata sifat-i, kata sifat-na). Tidak menambah secara massal.

#### Kriteria selesai WS-6

- Setiap pola grammar inti punya 6 contoh dengan variasi bentuk yang masuk akal; pola bridge tetap terlabel bridge.
- ±200 kosakata prioritas punya usageNote; 0 contoh kalimat kosakata duplikat (kecuali `一日` sah).
- 135 kanji masing-masing punya 2 contoh kata; keputusan karakter simulasi pada WS5-01 tuntas.
- 0 `exampleWord` kana kosong tanpa catatan alasan.

---

## 8. File yang akan disentuh dan prosedur wajib perubahan konten

| Area | File utama | Catatan |
|---|---|---|
| Urutan kurikulum | `src/data/curriculum/path.json`, `src/data/lessons/**/*.json`, `src/data/lessons-meta.json` | `contentKey` tidak berubah; `pathPosition` 1..128; JLP di akhir |
| Listening | `src/data/datasets/questions/listening-scripts.json`, `public/audio/listening/*.mp3`, `public/audio/manifest.json` | MP3 diregenerasi dari `ttsScript`, bukan diedit manual |
| Reading | `src/data/datasets/questions/reading-passages.json` | `audioPath` tetap `null` |
| Soal | `src/data/datasets/questions/questions-module-01.json` s.d. `06.json` | Semua soal baru dihitung `contentHash`-nya |
| Assessment | `src/data/datasets/examinations/lesson-practice-eval.json`, `practice-sets.json`, `simulations-n5.json`, `exm-module-01..05.json` | EVAL disjoint dari PRAC; durasi set dihitung ulang |
| Pendukung | `src/data/datasets/grammar/*`, `kanji/kanji.json`, `vocabulary/vocabulary.json`, `writing-system/hiragana.json`, `katakana.json` | Jumlah entitas → perbarui `audit/build-expectations.json` |
| Validasi | `scripts/validate-content.ts`, (baru) skrip laporan kualitas WS-0 | Aturan baru hanya diaktifkan setelah konten batch terkait selesai |
| Manifest | `src/data/manifest.json` | Dihasilkan via `npm run content:manifest`, jangan diedit manual |

**Checklist setiap batch perubahan konten (tidak boleh dilewati):**

1. Edit JSON sumber.
2. Hitung ulang `contentHash` setiap entri yang berubah: `sha256(JSON.stringify(entri tanpa contentHash))` di Node/JavaScript.
3. Bila lesson berubah, sinkronkan `lessons-meta.json` (lesson penuh dikurangi `blocks` dan `contentHash`).
4. Bila listening berubah, regenerasi MP3: `py scripts/generate-audio.py`.
5. Bila jumlah entitas berubah, perbarui `audit/build-expectations.json` (`expected_build_counts`) sesuai jumlah baru.
6. Jalankan `npm run content:manifest`.
7. Jalankan `npm run content:validate` dan laporan kualitas WS-0; batch tidak selesai bila laporan masih menunjukkan pelanggaran target fasenya.
8. Untuk batch besar, sisakan catatan perubahan singkat (file, jumlah soal/skrip/passage yang ditambah/diganti/dihapus) di commit/PR agar mudah diaudit.

---

## 9. Urutan eksekusi yang disarankan

| Tahap | Isi | Estimasi usaha* | Selesai bila |
|---|---|---:|---|
| 1 | WS-0 laporan kualitas + draf aturan validator | 1–2 hari | Laporan mereproduksi baseline §3 |
| 2 | WS-1 peta reorder + terapkan + EVAL perdana untuk 10 lesson ekor | 3–4 hari | JLP di posisi akhir; 124 lesson non-JLPT punya PRAC+EVAL |
| 3A | WS-2 lembar rancangan 21 skrip + penulisan naskah | 4–6 hari | 21 naskah lolos panjang minimum dan tidak duplikat |
| 3B | WS-3 12 passage reading baru + soalnya | 3–4 hari | 75 teks unik |
| 4 | WS-2 soal listening + regenerasi audio | 3–5 hari | 0 template judul; total audio ≥1.080 detik |
| 5 | WS-4 bank EVAL 570 soal + coverage 186 kosakata + duplikat soal | 8–12 hari | PRAC/EVAL disjoint; coverage kosakata 0 hilang |
| 6 | WS-4 durasi practice set + module exam | 2–3 hari | Durasi sesuai model; overlap module exam ≤25% |
| 7 | WS-5 redesign simulasi A/B/C/D | 4–6 hari | Target T-13 s.d. T-15 terpenuhi |
| 8 | WS-6 poles grammar/kanji/kana/kosakata/blok | 4–7 hari | Kriteria WS-6 terpenuhi |
| 9 | WS-7 QA akhir (lihat §11) | 2–3 hari | Seluruh gate hijau dan target T-01 s.d. T-18 lolos |

\*Estimasi orang-hari untuk satu penulis konten + satu pengembang, dapat diparalelkan sebagian (3A/3B paralel; 5/6 sebagian paralel setelah bank soal selesai). Total kasar 34–53 orang-hari.

---

## 10. Kriteria penerimaan per fase (ringkas)

| Fase | Bukti penerimaan |
|---|---|
| WS-0 | Laporan kualitas menghasilkan tabel baseline §3 dari data saat itu. |
| WS-1 | `path.json` menempatkan `LES-JLP-001–004` pada 4 posisi terakhir; 10 lesson ekor berstatus `hasEvaluation=true` dan punya EVAL ≥5 soal scorable baru. |
| WS-2 | 52 teks skrip unik; 0 prompt template judul / “Audio belum tersedia”; total audio ≥1.080 detik; manifest audio cocok byte+sha256. |
| WS-3 | 75 teks reading unik; panjang minimum per tipe terpenuhi. |
| WS-4 | PRAC/EVAL disjoint pada 124 lesson; 0 kosakata tanpa target scorable; 0 kelompok soal duplikat; durasi practice set terhitung; overlap module exam ≤25%. |
| WS-5 | Kata bagian A 100% dari bank kosakata; soal B kontekstual ≥75%; audio D ≥240 detik per simulasi. |
| WS-6 | Contoh grammar, usageNote prioritas, contoh kanji/kana, dan blok lesson sesuai §7.7. |
| WS-7 | Gate CI-order hijau (§11) dan laporan kualitas akhir berstatus lolos untuk T-01 s.d. T-18. |

---

## 11. QA dan gerbang verifikasi akhir

Jalankan dengan urutan yang sama seperti CI project:

```bash
npm run content:validate
npm run typecheck
npm run lint
npm test
npm run test:component
npm run build
npm run bundle:check
```

Ditambah pemeriksaan manual yang tidak bisa digantikan validator:

- [ ] Putar seluruh 21 skrip listening baru dan seluruh klip listening pada 5 simulasi; catat durasi dan pastikan tidak ada skrip yang terpotong atau tertukar.
- [ ] Baca seluruh 12 passage reading baru; periksa furigana `reading` per baris dan terjemahan per baris.
- [ ] Periksa silang contoh soal baru: ambil sampel 10% soal EVAL baru dan seluruh soal B simulasi yang ditulis ulang, lalu verifikasi pasangan (japanese/reading/romaji/terjemahan, opsi, jawaban, penjelasan) secara manual.
- [ ] Buka jalur Path dari posisi 1 s.d. 128 pada build lokal dan pastikan tidak ada lompatan materi inti setelah lesson strategi JLPT, serta practice/evaluation pada 10 lesson yang dipindahkan dapat dibuka.
- [ ] Pastikan halaman Listening/Simulator tidak menampilkan prompt lama “Audio belum tersedia” atau “dalam naskah «judul»” pada soal hasil perbaikan.
- [ ] Pastikan tidak ada klaim baru yang bertentangan dengan disclaimer: simulasi tidak menampilkan skor skala JLPT maupun prediksi kelulusan.

---

## 12. Risiko dan mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Reorder WS-1 mengubah arti `pathPosition` bagi pengguna lama | Progres tetap tertaut ke `contentKey`, tetapi urutan tampil berubah | Jangan mengganti `contentKey`; uji halaman Path setelah reorder; catat perubahan posisi pada catatan rilis batch |
| Penulisan 570 soal EVAL baru menghasilkan soal yang nyaris sama dengan PRAC | “Disjoint” hanya secara ID, bukan substansi | Definisi disjoint mencakup konten prompt+opsi+jawaban ternormalisasi; variasi wajib berbeda kalimat/entitas/opsi, bukan hanya urutan |
| Skrip listening baru terlalu panjang untuk satu suara TTS yang sama | Dialog terdengar datar atau giliran sulit dibedakan | Pisahkan baris per giliran dengan jeda alami pada teks; batasi panjang per klip ±45–60 detik; dengarkan hasil generate sebelum diterima |
| Menghapus soal legacy/duplikat mengubah jumlah entitas | `audit/build-expectations.json` dan manifest tidak cocok | Perbarui ekspektasi persis setelah batch, lalu `content:manifest` + `content:validate` pada batch yang sama |
| Kata simulasi bagian A yang tidak ada di bank ternyata dinilai layak N5 | Menambah entri kosakata mengubah total 1.001 dan cakupan T-10 | Keputusan per kata dicatat pada WS5-01; entri baru wajib tertaut ke lesson dan ikut aturan coverage WS-4 |
| Estimasi durasi practice set meleset dari pengalaman nyata | `suggestedMinutes` terlihat rapi tetapi tidak akurat | Model pada WS4-05 konservatif (pembulatan ke atas); sampel uji manual pada 3 set terpanjang |
| Bridge patterns (N5→N4) tercampur dengan materi inti | Pengguna mengira semua 74 pola wajib N5 | Label bridge dipertahankan pada nama pola; target contoh tambahan pada WS-6 memprioritaskan pola inti |

---

## 13. Di luar ruang lingkup / backlog opsional

Item berikut **tidak** menjadi syarat selesai rencana ini:

1. Verifikasi sumber eksternal — ditolak sebagai blocker sesuai D-01 (proyek non-komersial, sumber AI diterima).
2. Pengisian pitch accent untuk 1.001 kosakata (saat ini 0 terisi) — dapat dikerjakan sebagai paket terpisah bila dataset lisensinya sudah diputuskan.
3. Pemeran suara TTS ganda untuk dialog — peningkatan pengalaman dengar, bukan perbaikan substansi.
4. Skor skala JLPT (0–180) atau prediksi kelulusan — tidak diimplementasikan; simulasi tetap memakai rasio mentah aplikasi dengan disclaimer.
5. Materi N4+ dan penempatan (placement) lanjutan — di luar scope N5 yang sudah ada.
6. Perubahan UI besar — hanya perubahan tampilan hasil simulasi seperlunya bila diperlukan untuk menampilkan rasio per bagian (WS5-06).

---

## 14. Definition of Done (checklist akhir)

- [ ] T-01 s.d. T-18 pada §4 lolos pada laporan kualitas WS-0 versi akhir.
- [ ] Seluruh 124 lesson non-JLPT punya PRAC dan EVAL yang disjoint isinya; 4 lesson strategi menutup jalur di posisi terakhir.
- [ ] 52 skrip listening unik dengan audio yang sudah diregenerasi dan termanifest; 75 teks reading unik.
- [ ] 0 kosakata tanpa target soal scorable; 0 soal scorable duplikat konten.
- [ ] Simulasi A/B/C/D memenuhi target kata, kontekstualitas, dan durasi audio pada §7.6.
- [ ] `content:validate`, `typecheck`, `lint`, `test`, `test:component`, `build`, dan `bundle:check` hijau secara berurutan.
- [ ] Sampling manual listening/reading/soal baru selesai dan dicatat hasilnya.
- [ ] Tidak ada perubahan `contentKey` diam-diam; setiap perubahan jumlah entitas tercermin pada `audit/build-expectations.json` dan manifest.

---

## Lampiran A — Daftar duplikat listening saat ini

| Teks yang sama (setelah digabung antar-baris) | Skrip |
|---|---|
| `おばあさん` | `LST-001, LST-002, LST-003, LST-004, LST-005` |
| `きってを 買います。` | `LST-006, LST-007, LST-008, LST-009, LST-010` |
| `A：今、何時ですか。B：午後三時です。` | `LST-011, LST-012, LST-013, LST-014, LST-015` |
| `毎朝六時に起きて、コーヒーを飲みます。` | `LST-016, LST-017, LST-018, LST-019` |
| `次の電車は東京行きです。三番線から出ます。` | `LST-020, LST-021, LST-022, LST-023` |
| `A：今日いっしょに図書館へ行きませんか。B：すみません、今日は用事があります。` | `LST-024, LST-025, LST-026, LST-027` |

Masing-masing skrip pada kelompok ini saat ini punya tepat 3 soal; total 81 soal pada `LST-001–027`.

## Lampiran B — Daftar duplikat reading saat ini

| Teks yang sama | Passage |
|---|---|
| `入口 / 出口 / 切符売り場` | `RDG-001, RDG-002, RDG-003` |
| `私は毎日七時に起きます。朝ごはんを食べて、八時に学校へ行きます。` | `RDG-004, RDG-005, RDG-006` |
| `店員：いらっしゃいませ。客：すみません、日本語の辞書はありますか。店員：はい、あちらです。` | `RDG-007, RDG-008, RDG-009` |
| `先週の日曜日、友達と大きい公園へ行きました。天気はとてもよかったです。` | `RDG-010, RDG-011, RDG-012` |
| `今日は図書館で二時間日本語を勉強しました。図書館は静かだから、とても勉強しやすいです。` | `RDG-013, RDG-014, RDG-015` |
| `来週の木曜日はテストがあります。時間は午前九時から十時までです。ペンを持ってきてください。` | `RDG-016, RDG-017, RDG-018` |

## Lampiran C — Ringkasan kosakata tanpa target soal scorable

Total 186 kata. Seluruhnya tetap muncul pada flashcard, tetapi tidak muncul pada teks soal scorable mana pun:

| Kategori | Jumlah |
|---|---:|
| Kata kerja harian | 35 |
| Rumah dan benda harian | 30 |
| Makanan dan minuman | 17 |
| Kata sifat | 13 |
| Kata keterangan, kata tanya, dan kata tunjuk | 13 |
| Tempat dan transportasi | 12 |
| Keluarga, orang, dan pekerjaan | 12 |
| Salam dan ungkapan sehari-hari | 11 |
| Sekolah dan belajar | 11 |
| Waktu dan tanggal | 11 |
| Alam, cuaca, hewan, dan tubuh | 10 |
| Kata abstrak dan konsep dasar | 7 |
| Angka dan kata bantu bilangan | 2 |
| Hobi, warna, dan minat | 2 |

Daftar kata per entri dihasilkan ulang oleh laporan WS-0 (WS4-02) agar tidak basi; daftar kategori di atas adalah acuan urutan pengerjaan awal.

## Lampiran D — Kata bagian A simulasi yang tidak ada di bank kosakata

`食事, 千円, 何人, 火事, 土地, 西口, 右手, 顔色, 競走, 文字, 早い, 晩ご飯, 昼ご飯, 秒針, 森林, 金魚, 夫妻` — 17 kata dari 40 kata pada soal “Pilih bacaan yang benar untuk kata …”. Keputusan ganti/tambah per kata mengikuti WS5-01.

## Lampiran E — Durasi audio simulasi saat ini (baseline)

| Simulasi | Klip listening | Passage | Total detik audio |
|---|---|---|---:|
| `SIM-001` | 5 | `LST-028–032` | 76,6 |
| `SIM-002` | 5 | `LST-033–037` | 95,7 |
| `SIM-003` | 5 | `LST-038–042` | 52,6 |
| `SIM-004` | 5 | `LST-043–047` | 78,7 |
| `SIM-005` | 5 | `LST-048–052` | 67,0 |

Alokasi waktu bagian D pada simulasi adalah 30 menit, sedangkan audio aktual hanya 52,6–95,7 detik per simulasi. Target WS-5 adalah ≥240 detik per simulasi.
