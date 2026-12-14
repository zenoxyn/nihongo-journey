# Plan Penyelesaian N5 — Batch E, F, G (sesudah commit `22c9166`)

Status: **disetujui untuk dieksekusi langsung** dengan pola yang sama seperti
batch A–D: sub-agent konten paralel menulis fragment JSON di folder temp,
supervisor (sesi utama) me-merge, mengintegrasikan, memverifikasi, dan
melaporkan. Tidak ada edit repo langsung oleh sub-agent konten.

## 1. Definisi "tuntas N5" untuk plan ini

JLPT tidak menerbitkan daftar resmi kosakata/kanji/grammar. Patokan yang
dipakai adalah daftar komunitas yang umum (JLPT Sensei / Bunpro / buku teks
N5 setara Minna no Nihongo I):

| Aspek | Benchmark komunitas | Keadaan sekarang | Target plan ini |
|---|---|---|---|
| Kosakata | ±700–800 kata inti | 557 | **±737** (+180) |
| Grammar | ±80–96 poin (51 pola sekarang membungkus ±65–70 poin) | 51 pola / 66 contoh | **61 pola / 86 contoh** (+10 pola) |
| Kanji | ±103–120 kanji | 100 entri, tapi ada kanji daftar-standar yang bolong | **135 entri** (+35) |
| Kana | lengkap 46+46 incl. dakuten/yōon | 220 entri, lengkap | tidak berubah |

Selesai = semua target jumlah tercapai **dan** semua gate di §9 hijau.
Angka ±700–800 adalah rentang patokan, bukan janji resmi JLPT.

## 2. Baseline (commit `22c9166`)

- Kosakata 557 · Grammar 51 pola / 66 contoh · Kanji 100 · Kana 220
- Soal 1082 (flashcard 353) · Assessment 271 · Lesson 128
- Membaca 30 teks · Listening 27 script (`script_only`, TTS)
- Gate terakhir: validate PASSED, unit 172/172, lint bersih, build OK,
  Playwright reading-gloss/conjugation/device-smoke 8/8.

## 3. Analisis gap (hasil cek data, bukan asumsi)

1. **Kosakata**: dari 71 kata kandidat N5 umum yang dicek, 39 belum ada.
   Contoh yang sudah terkonfirmasi absen: 暖かい, 涼しい, 辛い, 苦い, 多い,
   少ない, にぎやか, 財布, 眼鏡, 手袋, 靴下, 手紙, 住所, 切手, 封筒, 予約,
   地図, 荷物, 理由, 方法, 問題, 必要, 経験, 将来, 習慣.
   Distribusi sekarang berat di kata kerja (119) dan waktu (68); kata
   benda abstrak dasar hampir tidak ada kategorinya.
2. **Kanji**: 100 entri belum menutup daftar standar. Kanji berikut
   terkonfirmasi belum punya entri kanji (kata-katanya ada dengan kana):
   誰, 秒, 昨, 雪, 風, 島, 森, 花, 犬, 猫, 鳥, 魚, 牛, 馬, 豚, 肉, 米, 酒,
   秋, 冬, 晴, 曇, 暑, 寒, 暖, 涼, 昼, 午, 晩, 春, 夏, 兄, 姉, 弟, 妹.
   (342/557 kata memakai kanji tanpa entri kanji khusus — wajar untuk
   kata majemuk, tetapi kanji di atas memang anggota daftar N5 yang
   lazim diajarkan sebagai kanji tersendiri.)
3. **Grammar**: token berikut tidak ditemukan di nama/struktur pola mana
   pun: しか, だけ, くらい/ぐらい, も〜も, ながら, んです, かもしれません,
   てしまいます. Ini inti yang tersisa; pola yang sudah ada tidak
   mengulanginya sebagai pola tersendiri.

## 4. Batch E — Grammar (+10 pola → GRA-052..061)

| # | Pola | Level | focusParticle kandidat | Anchor lesson (pola lama terdekat) |
|---|---|---|---|---|
| 1 | 〜しか〜ない | L1 | しか | GRA-011 (から/まで) |
| 2 | 〜だけ | L1 | だけ | GRA-011 |
| 3 | 〜くらい・ぐらい | L1 | くらい | GRA-022 (perbandingan) |
| 4 | 〜も〜も | L1 | も〜も | GRA-007 (の/も/は・が) |
| 5 | 〜ながら | L1 | ながら | GRA-019 (bentuk て) |
| 6 | 〜んです | L2 (jembatan N4) | んです | GRA-002 (です/ます sopan) |
| 7 | 〜かもしれません | L2 | かもしれません | GRA-050 (でしょう, baru batch A) |
| 8 | 〜のに | L2 | のに | GRA-023 (から/が, alasan-kontras) |
| 9 | 〜てしまいます | L2 | てしまいます | GRA-019 (bentuk て) |
| 10 | 〜はどうですか | L1 | はどうですか | GRA-018 (案内/keinginan) |

Tiap pola: 1 entri pola lengkap (name, structure, functionText,
explanation, usageText, notes, commonMistakes ≥2, focusParticle) +
**2 contoh** (japanese/reading/romaji/translationId). focusParticle wajib
muncul **tepat 1×** di tiap contoh (syarat cloze SRS di ReviewPage).

## 5. Batch F — Kosakata (+180 → ±737)

Enam sub-agent × 30 entri. Kategori harus memakai label yang sudah ada,
kecuali F4 yang memakai label baru `Kata abstrak dasar` (sengaja:
kategori ini memang belum ada; akibatnya entri F4 berstatus
dictionary-only seperti kata kerja harian lama — tetap masuk kamus,
gloss/furigana, dan bisa enroll SRS manual).

| Agent | Tema | Kategori yang diizinkan | Seed (wajib cek duplikat dulu) |
|---|---|---|---|
| F1 | Sifat cuaca/indera/kuantitas | `Kata sifat` | 暖かい, 涼しい, 辛い, 苦い, 塩辛い, 多い, 少ない, にぎやか, 酸っぱい, しょっぱい, 柔らかい, 硬い, 滑らか… |
| F2 | Benda harian & pakaian | `Rumah dan benda harian` | 財布, 眼鏡, 手袋, 靴下, 傘 (cek), 鍵 (cek), 帽子, 上着, 靴, 傘, 時計… |
| F3 | Surat/kantor/tempat umum | `Tempat dan transportasi`, `Sekolah dan belajar` | 手紙, 切手, 封筒, 住所, 予約, 地図, 荷物, 受付, 案内, 料金… |
| F4 | Kata benda abstrak dasar | `Kata abstrak dasar` (baru) | 理由, 方法, 問題, 必要, 経験, 将来, 習慣, 例, 夢, 気持ち, 力, 意味, 関係, 社会 (cek)… |
| F5 | Makanan & minuman lanjutan | `Makanan dan minuman` | 味噌汁, 納豆, 刺身, 焼き魚系… (utamakan kata frekuensi tinggi yang belum ada) |
| F6 | Kehidupan sehari-hari & ungkapan lanjutan | `Ungkapan sehari-hari`, `Kata keterangan` | お先に, よろしく系 yang belum ada, frekuensi/derajat lanjutan… |

Tiap entri mengikuti kontrak §7. Target akhir F: **+180 entri,
total ±737** (setelah dedupe supervisor; bila dedupe memangkas >10,
tambah dari daftar cadangan tema yang sama agar tetap ≥730).

## 6. Batch G — Kanji (+35 entri → 135) + stroke order

### 6.1 Pemilihan target (algoritmis, dijalankan supervisor)
1. Ambil daftar kandidat: 103 kanji daftar N5 lazim **digabung** kanji
   yang muncul di 557 kata kosakata.
2. Buang yang sudah punya entri (100 sekarang).
3. Urutkan sisanya berdasarkan **frekuensi kemunculan di kosakata**
   (paling sering dipakai dulu).
4. Ambil 35 teratas yang **tersedia di KanjiVG** pada pin SHA yang sama
   (`scripts/generate-stroke-order.py:23`, diverifikasi bisa diunduh).
Hasilnya diperkirakan berisi (tidak dibatasi daftar ini): 誰 秒 昨 雪 風
島 森 花 犬 猫 鳥 魚 牛 馬 豚 肉 米 酒 秋 冬 晴 曇 暑 寒 暖 涼 昼 午 晩
春 夏 兄 姉 弟 妹.

### 6.2 Entri kanji per entri
`kanjiChar, meaningId (Indonesia), onyomi[] (katakana), kunyomi[]
(hiragana, konvensi titik okurigana seperti entri lama), onyomiRomaji[],
kunyomiRomaji[], exampleWords[2] (word/reading/romaji/meaningId),
exampleSentence {japanese, reading, romaji, translationId},
usageNote, groupName (HANYA dari 10 grup lama), levelCode "L1"`.
`strokeCount` **tidak diisi sub-agent** — supervisor menurunkan dari
jumlah path glyph KanjiVG hasil generate (generator gagal keras bila
tidak cocok, jadi urutannya: draft entri dengan strokeCount sementara
dari glyph → generate → samakan ke hitungan glyph asli).

### 6.3 Alur teknis
1. Sub-agent G1/G2 (±17–18 kanji tiap agent, dibagi dari daftar final §6.1).
2. Supervisor merge entri (hash, searchText pola lama:
   `char arti onyomi kunyomi romaji-onyomi romaji-kunyomi romaji-ulang grup`).
3. Jalankan `py scripts/generate-stroke-order.py` (butuh internet;
   terverifikasi terjangkau) → `stroke-order.json` 242 → ±277 glyph.
   Kanji dengan glyph yang gagal dimuat = **di-drop dari batch** dan
   dilaporkan (bukan dipaksakan).
4. Samakan `strokeCount` entri dengan jumlah path di glyph.
5. Integrasi: tiap kanji baru ditempel ke lesson `LES-KAN-*` berdasarkan
   `groupName` (grup yang sama dengan lesson kanji yang ada: append item
   `main_material` `{kanji_id, char, meaning_id, onyomi, kunyomi,
   stroke_count}` + `contentLinks`).

## 7. Kontrak fragment (semua sub-agent konten)

- Tulis **hanya** ke `C:\Users\NOVAN\AppData\Local\Temp\opencode\batch-merge\`
  (V9.json… / G3.json… / K1.json…), tidak mengedit repo.
- Tanpa `contentKey`, `contentHash`, `searchText`, `status` — supervisor
  yang mengisi.
- Cek duplikat terhadap `vocabulary.json` / `kanji.json` / `grammar-*.json`
  aktual sebelum menulis (word **dan** kana+arti).
- Romaji Hepburn dengan makron (ō/ū/ē/ā/ī) gaya rumah; kalimat contoh
  sesederhana mungkin, bentuk ます/です, `exampleReading` terpisah per
  bunsetsu ala entri lama.
- Supervisor menormalisasi romaji dengan konverter terkalibrasi
  (279/282 entri lama cocok) — pengecualian hanya pola `ii→ī` seperti
  `ojīsan`; dan `kanjiForm` wajib = word bila word mengandung CJK, selain
  itu null (validator DATA-005).

## 8. Integrasi (Batch D2, supervisor)

Memakai pola script integrasi batch A–D dengan perbaikan yang sudah
dipelajari (counts **dihitung ulang dari data**, bukan increment):

1. Kosakata baru: petakan ke lesson `LES-VOC-*` dominan-kategori;
   append `main_material` + `contentLinks`. Kategori tanpa lesson
   (termasuk `Kata abstrak dasar` baru) tetap dictionary-only.
2. Flashcard deterministik per entri terpetakan (format persis entri
   lama: prompt word, `correctAnswer` arti + romaji, explanation
   `word (kana / romaji) = arti.`), nomor lanjut dari maks QST-VOC,
   di-append ke PRAC lesson yang bersangkutan. Bila lesson tujuan
   belum punya PRAC, buat shell PRAC seperti batch A–D.
3. Grammar E: append ke lesson anchor §4 (main_material + 1 contoh +
   contentLink).
4. Kanji G: append ke lesson kanji segrup (§6.3.5); tanpa flashcard baru
   (drill kanji lewat lesson evaluation + SRS kanji yang sudah ada).
5. Regenerasi `src/data/manifest.json` via `npm run content:manifest`
   **setelah** semua dataset final; counts di manifest &
   `audit/build-expectations.json` dihitung ulang dari data
   (vocabulary, grammarPatterns, grammarExamples, kanji, questions,
   flashcardQuestions, assessments = total lintas 8 file examinations).

## 9. Gate verifikasi (per batch dan final)

Per batch: `content:validate` → unit test terkait → `lint` (tsc).
Final (semua batch): `npm test` → `lint` → `content:validate` →
`npm run build` → Playwright: reading-gloss, conjugation, device-smoke,
**stroke-tracer + writing-progress** (Batch G menyentuh glyph).
Test invariant baru yang ditambahkan di Batch G:
setiap entri kanji punya glyph di `stroke-order.json` dan
`strokeCount == jumlah path glyph`-nya.

## 10. Urutan eksekusi & commit

1. **Wave 1 (paralel):** E1, E2 (grammar), F1–F6 (kosakata) — 8 sub-agent.
2. Supervisor: merge E+F → validate → **commit E+F**.
3. **Wave 2 (paralel):** G1, G2 (kanji) — daftar final dari §6.1.
4. Supervisor: merge G → generate stroke order → samakan strokeCount →
   validasi glyph → **commit G**.
5. Supervisor: integrasi D2 (§8) → manifest → gate final (§9) →
   **commit integrasi**, lalu laporan akhir ke pemilik.

Commit per tahap disengaja: bila satu batch bermasalah, rollback cukup
`git revert <commit batch itu>` tanpa menyentuh batch lain.

## 11. Risiko & mitigasi

| Risiko | Mitigasi |
|---|---|
| Kesalahan bahasa Jepang pada contoh (kana salah, partikel salah) | Kalimat sesederhana mungkin; cek mekanis supervisor: kana semua-kana, romaji cocok konverter, contoh mengandung kata/stem target, reading tidak kosong |
| Duplikat antar-fragment | Dedupe supervisor: kemunculan pertama dipertahankan, sisanya dilaporkan; duplikat vs data lama = error keras |
| KanjiVG tidak punya glyph / hitungan goresan beda | Pre-check ketersediaan saat pemilihan §6.1; generator gagal-keras; kanji gagal glyph di-drop & dilaporkan, bukan dipalsukan |
| Hash basi di lesson/questions/assessments yang disentuh | Semua file yang diedit di-hash ulang oleh script; `content:validate` adalah gerbangnya |
| Angka counts drift (pelajaran dari bug v1 batch D) | Counts selalu recompute dari data; tidak pernah increment manual |
| Network generator mati di tengah | Glyph yang sudah terunduh di-cache oleh script per-file; jalankan ulang aman (idempotent per file asal) |

## 12. Di luar scope (sengaja, bukan terlewat)

- Split bundle tahap 2 (warning chunk >500 KB tetap ada; untuk
  pemakaian pribadi tidak mendesak) · audio MP3 asli untuk listening
  (TTS tetap) · review penutur asli · placement test · lesson kurikulum
  baru untuk kategori dictionary-only · materi JLPT N4+ (pola L2 di
  Batch E hanya jembatan pengantar, bukan membuka N4).
