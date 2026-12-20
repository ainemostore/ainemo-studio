# Style video: Bedah Mekanisme (id `bedah-mekanisme`) 

Studio kedua channel ainemo (keputusan pemilik 2026-12-16, KEPUTUSAN.md). Dipakai bila proyek mencatat
`- Style video: bedah-mekanisme` di kepala script.md. Aturan umum (format perintah, gaya bahasa, ritme & koma, hook & akhir,
spesifikasi, teknis, QA, audio, pembersihan, lisensi) tetap dari `CLAUDE.md`. Aturan sinematik di
`.claude/skills/ainemo/references/sinematik.md` yang bersifat umum (protokol realisme, riset sumber, tanpa teks di layar,
tata letak 9:16, kamera selalu bergerak, layar penuh, QA) TETAP berlaku; yang diatur ulang di sini: kategori, tokoh, latar, palet, templat.

## Identitas studio
- **Fokus: mesin/benda itu sendiri.** Setiap adegan menunjukkan bagian dalam benda: dibongkar (exploded view), dipotong
  (cutaway), aliran energi/fluida/sinyal di dalamnya, gerak komponen (roda gigi, piston, katup, sirkuit).
- **TANPA tokoh.** `TokohUtama`, `Kapsul`, dan manekin TIDAK dipakai di studio ini — mode adegan hanya **T** (tanpa tubuh)
  dan **POV** tangan-tidak-terlihat (kamera menyusuri benda). Bila naskah menyebut "kamu/orang", digambarkan lewat benda
  yang dipakai (pintu kulkas terbuka, tombol ditekan oleh gerak benda), bukan figur.
- Kata "Karakter 3D" di Catatan pemilik untuk proyek studio ini = bukan perintah memunculkan tokoh; laporkan ke pemilik bila
  Catatan meminta tokoh (tokoh hanya ada di studio Sinematik).

## Kategori milik studio ini (pembeli hanya melihat kategori ini)
| Kategori | Fokus | Kekuatan visual | Mood musik |
|---|---|---|---|
| Cara Kerja & Mekanisme | Bedah bagian dalam mesin, benda harian, otomotif, aviasi | Exploded view, cutaway, aliran di dalam komponen | elektronik-modern |
| Teknologi & Inovasi | Microchip, AI, internet, satelit, energi, megastruktur | Bedah chip/perangkat, alur sinyal & data | elektronik-modern |

## Format cerita di studio ini (pemilik 2026-12-17; daftar & pola: CLAUDE.md "Format cerita")
Format berlaku di semua studio; di sini tetap TANPA tokoh dan hanya templat studio ini.
- `penjelasan`: bongkar → komponen satu per satu → aliran kerja → kesimpulan.
- `mitos-fakta`: klaim populer soal mesin ("mesin harus dipanaskan", "AC dimatikan-nyalakan lebih hemat") → buktikan dengan
  cutaway/aliran di dalam komponen → putusan. Bagian yang "salah" diberi warna peringatan, bagian "benar" warna aksen studio.
- `what-if`: pengandaian pada mesin ("bagaimana jika oli habis", "kalau chip tanpa pendingin") → akibat berantai di dalam
  komponen (panas, gesek, aus) memakai `aliran-dalam` / `bongkar-mesin`.
- `how-to`: perawatan/pemakaian benar → langkah pada komponen yang disorot (cara salah vs benar).
- `kisah`: sejarah sebuah mesin/penemuan → model berevolusi dari versi awal ke versi kini.

## DNA sinematik modern (sama di kelima studio, pemilik 2026-12-16; pengecualian Explainer di CLAUDE.md; revisi 2026-12-20: tanpa efek salju/titik melayang)
Latar gelap bergradien bersih (tanpa titik bokeh/butiran debu melayang), kamera selalu bergerak + getar genggam, depth of field, bloom, vignette, bingkai HUD tipis
tanpa tulisan, benda 3D realistis, di layar hanya logo + subtitle. Studio ini hanya berbeda di warna & elemen set berikut.

## Warna & elemen set: "BENGKEL TEKNIK"
- **Elemen set:** ruang kerja teknik gelap — gradien `#04070b` → `#13202d`, dinding pegboard logam, lampu gantung industri, **lantai kerja berpola grid ukur** (garis
  tipis biru-baja `#2a4258`, garis mayor tiap 5 petak), meja/landasan logam brushed bergrid ukur & lingkaran kalibrasi tempat benda dibongkar, rak komponen & kabel
  samar di latar belakang (buram DOF lensa, tanpa titik LED berpendar), berkas lampu bersih tanpa partikel debu/salju melayang.
- **Cahaya:** kunci putih-dingin dari atas (lampu studio teknik), rim light biru-baja, pantulan logam PBR tegas.
- **Palet aksen:** ORANYE TEKNIK `#ff7a1a` (komponen yang sedang dibahas, panas, gesekan, aliran energi), BAJA `#8fb3cc`
  (komponen pendukung), PUTIH `#eef4f8` (garis potong & sorot), CYAN `#6fd3ff` (dingin/sinyal/data). Merah `#ff3b4f`
  hanya untuk rusak/bahaya.
- Grid pemindai Sinematik dan bintang/laut atlas Geografi 3D tidak dipakai di studio ini (elemen set milik studio lain).
- Komponen: `PanggungBengkel` di `engine/src/cinematic/latar-studio.tsx` (templat `cutaway-model` sudah memakainya; adegan kode baru studio ini WAJIB memakainya).

## Templat & pustaka milik studio ini (dipindah dari Sinematik, keputusan pemilik 2026-12-16)
- Templat (`engine/src/cinematic/templat-mekanisme.tsx`):
  - `cutaway-model` — model GLB dipotong bidang bergerak. params `src`, `size`, `normal`, `offset`, `spin`; beats `cut`, `uncut`.
  - `model-showcase` — model GLB berputar, meledak (exploded) & dirakit, sinar-X opsional. params `src`, `size`, `explodeTo`, `tilt`, `spin`; beats `explode`, `assemble`, `xray`.
  - `bongkar-mesin` — mesin piston prosedural bekerja (piston & poros engkol bergerak, blok terpotong), lalu dibongkar & dirakit. params `silinder` 1–4, `sorot` piston|poros|kepala|blok|bak, `potong` (bawaan true), `rpm`; beats `bongkar`, `rakit`, `sorot`.
  - `aliran-dalam` — sirkuit tertutup berpipa kaca (pompa → pipa → koil penukar panas → katup → tangki), partikel mengalir. params `mode` pendingin|energi|data, `kecepatan`; beats `alir`, `sorot`.
- Komponen untuk kode adegan: `Bongkar` (exploded view), `Cutaway`, latar `PanggungBengkel`.
- Pustaka benda mesin yang sudah jadi (dipakai ulang): kulkas + aliran refrigeran + kompresor + termostat (`fridge.tsx`),
  mesin & kabin mobil (`car.tsx`), lift + rem darurat/governor (`lift.tsx`), jam tangan mekanik + escapement (`watch.tsx`),
  chip/CPU, transistor, wafer, RAM, alur data (`tech.tsx`).
- Efek bersama yang boleh: `SinarDebu` (berkas cahaya bersih tanpa butiran debu), `KurvaData3D`, `IkonKaca`, sinar-X `XRay`, DOF, match-cut, motion-blur hemat. Dilarang memasang titik bokeh/partikel salju melayang.
- Templat tokoh (`manekin-aksi`, `benar-salah`, `xray-organ`) dan templat geografi TIDAK boleh dipakai di studio ini.

## Pola adegan studio ini
- Hook 0–3 dtk: benda utuh → langsung terbelah/terbongkar (Cutaway/Bongkar) memperlihatkan isi yang mengejutkan.
- Isi: satu komponen per kalimat — kamera masuk, komponen menyala oranye, aliran bergerak sesuai narasi.
- Penutup: benda dirakit kembali utuh dan bekerja normal (kalimat terakhir tetap tuntas, aturan akhir CLAUDE.md).
- Riset bentuk komponen asli wajib (protokol realisme sinematik.md); bentuk rumit → model CC0/CC BY sesuai aturan lisensi.
