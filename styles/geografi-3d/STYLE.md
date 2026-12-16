# Style video: Geografi 3D Maps (id `geografi-3d`) 

Studio ketiga channel ainemo (keputusan pemilik 2026-12-16, KEPUTUSAN.md). Dipakai bila proyek mencatat
`- Style video: geografi-3d` di kepala script.md. Aturan umum (format perintah, gaya bahasa, ritme & koma, hook & akhir,
spesifikasi, teknis, QA, audio, pembersihan, lisensi) tetap dari `CLAUDE.md`. Aturan umum sinematik.md (riset sumber, tanpa
teks di layar, tata letak 9:16, kamera selalu bergerak, layar penuh, QA) TETAP berlaku; yang diatur ulang di sini: kategori,
tokoh, latar, palet, templat.

## Identitas studio
- **Fokus: bumi, peta, dan skala.** Setiap adegan berupa globe, peta dunia, peta negara berelief asli, rute, data per negara,
  atau perbandingan ukuran.
- **Tokoh utama HANYA untuk perbandingan skala** (keputusan pemilik 2026-12-16): `TokohUtama` boleh muncul hanya di templat
  `manekin-skala` (tokoh raksasa berjalan di atas negara). Tidak ada adegan aksi/cerita tokoh, tidak ada `Kapsul` tambahan.

## Kategori milik studio ini (pembeli hanya melihat kategori ini)
| Kategori | Fokus | Kekuatan visual | Mood musik |
|---|---|---|---|
| Geografi & Fakta Dunia | Negara, kota, perbatasan aneh, tempat ekstrem, rekor & infrastruktur dunia | Globe, peta 3D berelief asli, rute, peta data, perbandingan skala | megah-petualangan |

## DNA sinematik modern (sama di ketiga studio, pemilik 2026-12-16)
Latar gelap bergradien + bokeh/debu, kamera selalu bergerak + getar genggam, depth of field, bloom, vignette, bingkai HUD tipis
tanpa tulisan, benda 3D realistis, di layar hanya logo + subtitle. Studio ini hanya berbeda di warna & elemen set berikut.

## Warna & elemen set: "ANGKASA & ATLAS"
- **Latar:** angkasa biru laut tua `#061226` → `#0c2340` dengan bintang halus & kabut tipis; saat dekat ke peta, lapisan
  awan tipis melayang di depan kamera; laut peta biru tua bertekstur.
- **Palet aksen:** EMAS ATLAS `#e8b84a` (negara/titik yang disorot, rute), HIJAU TANAH `#5fae6e` → COKELAT `#a87a4a` → SALJU
  `#f2f2ee` (relief hipsometrik asli), BIRU LAUT `#1d4f7a`, PUTIH `#eef4f8` (garis batas & pin).
- Grid pemindai Sinematik dan lantai/pegboard bengkel Bedah Mekanisme tidak dipakai di studio ini (elemen set milik studio lain).
- Komponen: `PanggungAtlas` di `engine/src/cinematic/latar-studio.tsx` (semua templat geografi memakainya lewat `GeoPanggung`; adegan kode baru studio ini WAJIB memakainya).

## Templat & data milik studio ini (dipindah dari Sinematik, keputusan pemilik 2026-12-16)
- Templat: `peta-dunia`, `globe`, `peta-negara`, `zoom-angkasa`, `ukuran-asli`, `manekin-skala`, `rute`, `peta-data`
  (params & contoh JSON: `.claude/skills/ainemo/references/geografi-3d.md`).
- Kode: `geo.tsx`, `geo-core.ts`, `templat-geo.tsx`, `templat-geo2.tsx`; benda `DotGlobe`, `IndonesiaMap` (`props2.tsx`).
- Data: Natural Earth (domain publik, `engine/public/geo`), relief Terrain Tiles AWS (diunduh otomatis per negara; kredit
  otomatis di paket unggah).
- Templat tokoh (`manekin-aksi`, `benar-salah`, `xray-organ`) dan templat mekanisme (`cutaway-model`, `model-showcase`, `bongkar-mesin`, `aliran-dalam`)
  TIDAK boleh dipakai di studio ini.

## Pola adegan studio ini
- Hook 0–3 dtk: `zoom-angkasa` (globe → menukik ke lokasi).
- Isi: satu lokasi/angka per kalimat — `peta-negara`, `rute`, `peta-data`, `ukuran-asli`; `manekin-skala` untuk "seberapa besar/kecil".
- Penutup: kamera naik kembali ke globe (kalimat terakhir tetap tuntas, aturan akhir CLAUDE.md).
