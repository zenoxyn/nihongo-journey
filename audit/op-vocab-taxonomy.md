# Taksonomi Kategori Kosakata — Peta Migrasi (B0.4)

Status: **DISETUJUI supervisor untuk eksekusi OP** (keputusan D-09-style di
`audit/op-execution-board.md`). Baseline: 35 label kategori pada 733 entri
VOC-001..733. Target: 14 kategori kanonik. Migrasi massal dikerjakan sebagai
batch B1.3 terpisah (plan §7.3), bukan di Wave 0/1.

## Kategori kanonik (14) dan peta asal-usulnya

| # | Kategori kanonik | Label lama yang digabung | Jml entri asal |
|---|---|---|---:|
| 1 | Salam dan ungkapan sehari-hari | Ungkapan sehari-hari (44), Salam dan ungkapan sehari-hari (6), Perkenalan diri (2) | 52 |
| 2 | Kata kerja harian | Kata kerja harian (115), Kata kerja dasar (4) | 119 |
| 3 | Kata sifat | Kata sifat (77), Kata sifat-i (3), Kata sifat-na (2) | 82 |
| 4 | Waktu dan tanggal | Waktu dan tanggal (68) | 68 |
| 5 | Makanan dan minuman | Makanan dan minuman (65) | 65 |
| 6 | Rumah dan benda harian | Rumah dan benda harian (59), Rumah dan ruangan (2), Benda sehari-hari (2) | 63 |
| 7 | Alam, cuaca, hewan, dan tubuh | Alam, cuaca, hewan, dan tubuh (48), Cuaca dan musim (1), Hewan (1), Tubuh (1) | 51 |
| 8 | Tempat dan transportasi | Tempat dan transportasi (47), Tempat (2), Transportasi (1) | 50 |
| 9 | Sekolah dan belajar | Sekolah dan belajar (39), Sekolah dan pendidikan (2) | 41 |
| 10 | Angka dan kata bantu bilangan | Angka dan kata bantu bilangan lanjutan (27), Angka (2), Kata bantu hitung (2) | 31 |
| 11 | Keluarga, orang, dan pekerjaan | Keluarga dan orang (23), Keluarga (2), Orang dan pekerjaan (9) | 34 |
| 12 | Kata abstrak dan konsep dasar | Kata abstrak dasar (29) | 29 |
| 13 | Kata keterangan, kata tanya, dan kata tunjuk | Kata keterangan (22), Kata tanya (7), Kata penghubung dan kata lain (1), Kata tunjuk (2) | 32 |
| 14 | Hobi, warna, dan minat | Hobi (9), Warna (7) | 16 |
| | **Total** | | **733** |

## Aturan penegakan

1. Entri baru (Fase 1+) **hanya** boleh memakai 14 kategori di atas. String
   kategori lain pada entri baru = fragment ditolak supervisor.
2. Migrasi B1.3 mengubah `category` entri lama persis menurut peta ini —
   tidak ada re-kategorisasi manual per entri di luar peta. Bila supervisor
   menemukan entri yang jelas salah label menurut peta lama pun, ia tetap
   mengikuti peta atau dicatat sebagai temuan terpisah (bukan diselundupkan).
3. Kategori kanonik tidak mengubah `posCode`/`posLabel`. Kategori adalah
   label tematik; posCode tetap dari daftar kanonik plan §7.2.
4. Coverage script (`scripts/check-op-coverage.mjs`) melaporkan jumlah
   kategori aktif; kriteria selesai migrasi: tepat 14 kategori dan nol
   label lama tersisa.
5. Penambahan kategori kanonik ke-15+ butuh amendemen dokumen ini oleh
   supervisor (keputusan tertulis), bukan inisiatif subagent.
