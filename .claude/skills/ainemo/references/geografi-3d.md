# Panduan templat studio Geografi 3D Maps (`geografi-3d`)

Dipindah dari sinematik.md (2026-12-16). Aturan studio: `styles/geografi-3d/STYLE.md`; tabel andalan: `styles/geografi-3d/kategori/` & `dimensi.md`. File ini hanya RUJUKAN PARAMS templat (buka bila butuh). Sejak 2026-12-16 semua templat di bawah memakai latar `PanggungAtlas` (angkasa & atlas, `engine/src/cinematic/latar-studio.tsx`) dengan aksen emas bawaan (`palet` bawaan = `atlas`). Tokoh utama hanya di `manekin-skala`.

## VERSI 7 "ARSITEKTUR HIBRIDA KUSTOM PER TOPIK" & v6.1 "PERSPEKTIF DUNIA NYATA 3D" (disetujui pemilik 2026-12-21 — WAJIB, baca `.claude/skills/geografi-3d-nyata/SKILL.md`)
Setiap kalimat di `## Catatan visual` WAJIB diberi tag salah satu dari **12 Dimensi Spasial**:
- Pengukuran fisik: `[KEDALAMAN]`, `[JURANG]`, `[KETINGGIAN]`, `[LEBAR]`, `[JARAK]`, `[LUAS]`
- Dinamika geografi: `[LAPISAN_LEMPENG]`, `[ARUS_ALIRAN]`, `[IKLIM_SUHU]`, `[PERUBAHAN_WAKTU]`
- Dasar peta: `[LETAK]`, `[DATA]`

11 andalan dimensi (`dim-jarak-peta`, `dim-kedalaman`, `dim-jurang`, `dim-ketinggian`, `dim-lempeng`, `dim-lebar`, `dim-jarak`, `dim-luas`,
`dim-arus`, `dim-iklim`, `dim-waktu`) **BOLEH dipakai lintas semua 7 kategori Geografi** (dibatasi **MAKSIMAL 2× per mode dimensi dalam 1 video** — `MAKS_DIMENSI_PER_VIDEO = 2` agar tidak monoton/mengulang cetakan lintas topik) dan semuanya merender **lanskap dunia 3D penuh sampai cakrawala** atau **poligon asli di Bumi satelit** (nol kotak mainan, nol lantai grid neon, nol balok pink bernomor).
- **Adegan 3D Kustom Unik per Topik (`params.andalan: "kustom"`):** untuk momen hero atau fenomena spesifik narasi, bangun adegan 3D kustom sekali-pakai di `engine/src/cinematic/pribadi/<slug>.tsx` dan daftarkan di `pribadi/index.tsx` (`PRIVATE_SCENES`) — otomatis dihapus bersih oleh `clean <slug> --yes` saat video final.
- **HARAM Auto-Anchor:** Burj Khalifa / Eiffel / Monas / Pesawat Jet **TIDAK PERNAH muncul otomatis**. `params.pembanding` HANYA boleh diisi jika naskah adegan itu benar-benar menyebut benda pembanding tersebut (ditolak validator `periksa-geo.ts` bila tidak disebut).
- **TANPA Judul Header Overlay (`HUD_HEADER = false`):** di header atas layar HANYA logo brand; data/lokasi tampil melalui label 3D di dalam dunia 3D (`Pelat3D`, `MistarVertikal3D`, pin lokasi, bendera negara).
- Selalu isi `"bioma": "es"|"gunung"|"tropis"|"gurun"|"vulkanik"|"laut"` sesuai geografi lokasi aslinya.

### Contoh JSON 4 templat dimensi v6 (`potongan-vertikal`, `ukur-bentang`, `banding-luas`, `dinamika-peta`)
```json
{ "cinematic": "potongan-vertikal", "params": { "andalan": "dim-kedalaman", "lokasi": "DASAR ANTARTIKA BARAT", "nilai": 2000, "satuan": "M", "bioma": "es", "jenisAir": "palung", "hud": { "kicker": "Batuan dasar tenggelam", "teks": "BAWAH LAUT", "sub": "Antartika Barat" } } }
{ "cinematic": "potongan-vertikal", "params": { "andalan": "dim-jurang", "lokasi": "JURANG GLETSER DENMAN", "nilai": 3500, "satuan": "M", "bioma": "es", "hud": { "kicker": "Titik daratan terdalam bumi", "teks": "3.500 M", "sub": "Gletser Denman · Di bawah laut" } } }
{ "cinematic": "potongan-vertikal", "params": { "andalan": "dim-ketinggian", "lokasi": "GUNUNG VINSON", "nilai": 4892, "satuan": "M", "bioma": "es", "hud": { "kicker": "Puncak tertinggi Antartika", "teks": "4.900 M", "sub": "Gunung Vinson · Barat" } } }
{ "cinematic": "potongan-vertikal", "params": { "andalan": "dim-lempeng", "lokasi": "LAPISAN ES ANTARTIKA", "jenisLempeng": "es", "bioma": "es", "nilai": 2, "satuan": "KM", "hud": { "kicker": "Ketebalan rata-rata", "angka": 2, "satuan": "KM" } } }
{ "cinematic": "ukur-bentang", "params": { "andalan": "dim-lebar", "lokasi": "SUNGAI AMAZON", "nilai": 40, "satuan": "KM", "jenisBentang": "sungai", "bioma": "tropis", "tepiKiri": "TEPI BARAT", "tepiKanan": "TEPI TIMUR", "hud": { "kicker": "Lebar musim hujan", "angka": 40, "satuan": "KM" } } }
{ "cinematic": "ukur-bentang", "params": { "andalan": "dim-jarak", "lokasi": "ZONA RETAKAN BARAT", "nilai": 138, "satuan": "GUNUNG API", "jenisJarak": "gunung-api", "bioma": "es", "dari": "BARAT", "ke": "ZONA RETAKAN", "hud": { "kicker": "Di bawah es barat", "angka": 138, "satuan": "GUNUNG API" } } }
{ "cinematic": "banding-luas", "params": { "andalan": "dim-luas", "negara": "Antartika", "lokasi": "BENUA ANTARTIKA", "nilai": 14000000, "satuan": "KM²", "bentangKm": 4500, "hud": { "kicker": "98% tertutup es", "angka": 14, "satuan": "JUTA KM²", "sub": "Luas benua Antartika" } } }
{ "cinematic": "dinamika-peta", "params": { "andalan": "dim-arus", "lokasi": "ARUS TELUK", "jenisArus": "hangat", "bioma": "laut", "nilai": 9, "satuan": "KM/JAM", "hud": { "kicker": "Kecepatan arus", "angka": 9, "satuan": "KM/JAM" } } }
{ "cinematic": "dinamika-peta", "params": { "andalan": "dim-iklim", "lokasi": "DANAU VOSTOK", "jenisIklim": "subglasial", "bioma": "es", "nilai": -3, "satuan": "°C", "hud": { "kicker": "Air cair di bawah es", "teks": "DANAU VOSTOK", "sub": "Antartika Timur" } } }
{ "cinematic": "dinamika-peta", "params": { "andalan": "dim-waktu", "lokasi": "DARATAN ANTARTIKA", "jenisUbah": "angkat", "bioma": "es", "nilai": 1000, "satuan": "M", "hud": { "kicker": "Jika seluruh es hilang", "angka": 1000, "satuan": "METER", "sub": "Daratan naik perlahan" } } }
```
- Detail lengkap kitab penyutradaraan: `.claude/skills/geografi-3d-nyata/SKILL.md` dan `styles/geografi-3d/RIWAYAT.md` bagian VERSI 6.

## VERSI 2 "Bumi Sinematik" (2026-12-16) — templat `terbang-bumi` (`src/geografi/contoh/templat-bumi.tsx`)
Satu tarikan kamera: globe foto satelit (A) → menembus awan → meluncur di atas medan berelief gurun emas (B) dengan rute
menyala, berkas cahaya + label lokasi/koordinat, dan HUD data (boleh khusus studio Geografi). Pakai untuk hook + isi
kalimat yang bercerita tentang satu kawasan/rute; durasi adegan ideal 10–18 dtk.
```json
{ "cinematic": "terbang-bumi", "params": {
  "fokus": {"lon": 32.3, "lat": 30.6},
  "wilayah": {"x0": 29.6, "y0": 28.0, "x1": 35.0, "y1": 31.8},
  "rute": [[32.30, 31.27], [32.29, 30.59], [32.56, 29.94]],
  "titik": [{"nama": "PORT SAID", "lon": 32.30, "lat": 31.27}, {"nama": "SUEZ", "lon": 32.55, "lat": 29.97}],
  "hudGlobe": {"kicker": "Jalan pintas Eropa – Asia", "teks": "TERUSAN SUEZ", "sub": "Mesir"},
  "hudMedan": {"kicker": "Panjang terusan", "angka": 193, "satuan": "KM", "bar": {"kiri": "Laut Tengah", "kanan": "Laut Merah"}}
} }
```
- `wilayah` (kotak lon/lat medan, ±3–7° sisi terpanjang); `rute` [lon, lat] berurutan (boleh kosong); `titik` muncul saat
  rute mencapainya (sub = koordinat otomatis); `potong` = detik menembus awan (bawaan 37 % durasi); `relief` pengali tinggi.
- HUD: hanya kicker pendek, satu angka/nama besar, satuan, sub (lokasi/koordinat), bar dua ujung. Angka WAJIB dari riset
  bersumber (sama dengan narasi). Tanpa paragraf.

### Semua templat di bawah ini sudah bertampilan versi 2 (2026-12-17)
Globe foto satelit, peta satelit berelief, relief gurun emas, kamera halus. Setiap templat geografi menerima `"hud"`
(HUD data: `kicker`, `angka`/`teks`, `satuan`, `sub`, `bar`) — angka WAJIB dari riset bersumber, tanpa paragraf.

### VERSI 2.1 "Atlas Jelas" (pemilik 2026-12-17) — berlaku di semua templat di bawah
- Warna per negara (urut penyebutan, `"warna"` menimpa) + label bendera kecil & nama (`"label": false` mematikan).
- Titik/pin/garis selalu sian, tidak pernah kuning negara. `rute` `"gaya"`: `"pesawat"` | `"putus"` | `"menyala"` (variasikan);
  titik objek `{"lat","lon","nama","negara"}` untuk label kota + bendera.
- `peta-negara`/`zoom-angkasa` `"sebaran": {"ikon":"orang|pulau|kota|titik","jumlah":120,"dari":"barat"}` saat narasi
  menyebut isi negara (penduduk, pulau, kota, provinsi).
- `peta-data` `"kelompok": {"Indonesia":["IDN"],"Eropa":["DEU","FRA",...]}` untuk perbandingan dua kelompok (warna beda).
- `manekin-skala` `"tinggi"` bawaan 0,08 (maks. 0,14) — tokoh kecil, kamera mendekat.
- Label negara TEPAT di tengah negara (`tengahNegara`) dan hanya saat negara diam — hilang saat negara digeser.
- Antar-adegan = larut-silang 0,5 dtk otomatis + transisi gerak kamera dari rencana visual (lihat VERSI 3); jangan tulis
  `transition` lain kecuali `"cut"` bila memang perlu potongan keras; penjaga frame otomatis setelah render.

### VERSI 3 "Atlas 3D Modern" (pemilik 2026-12-17) — WAJIB
- JANGAN mengatur kamera sendiri: Sutradara (`src/geografi/panggung/sutradara.tsx`) membingkai semua negara yang disebut agar UTUH &
  DI TENGAH tiap frame, dan memilih gerak + transisi per adegan (`src/geografi/aturan/rencana-geo.ts`) yang berbeda dari video lama
  (sidik visual, `docs/riwayat-visual-geo.json`). `params.gerak` / `params.transisi` hanya untuk penimpaan yang disengaja.
- (Diganti VERSI 4) wilayah peta datar harus lolos pemeriksa "muat 9:16"; adegan kode khusus DILARANG.
- Sebelum render penuh jalankan `npm run ainemo -- storyboard <slug>` dan periksa `projects/<slug>/build/storyboard.jpg`.
- (Diganti VERSI 4) adegan kode khusus DILARANG di studio Geografi.
- Detail: `styles/geografi-3d/RIWAYAT.md` bagian VERSI 3.
- Detail & alasan: `styles/geografi-3d/RIWAYAT.md` bagian VERSI 2.1.

## Paket GEOGRAFI (2026-12-15) — templat peta-dunia · globe · peta-negara
Data: Natural Earth (domain publik) di `engine/public/geo/` (diunduh sekali otomatis / `npm run ainemo -- geo-data`);
relief = data ketinggian ASLI Terrain Tiles (AWS Open Data), tile per negara diunduh otomatis saat still/render, kredit
wajib masuk paket unggah otomatis. Kode: `src/geografi/bumi/geo.tsx`, `geo-core.ts`, `templat-geo.tsx`. Diuji 10 adegan
(Jepang, Korea, Brasil, Indonesia, Swiss, Mesir, Chili, Vatikan): layar penuh 10/10 (lembar: docs/katalog/geografi-uji.jpg).
Nama negara: Indonesia ("Jepang", "Swiss", "Mesir", "Chili", "Vatikan"), Inggris, atau ISO-3.
```json
{ "cinematic": "peta-dunia",  "params": { "sorot": ["Jepang","Korea Selatan"], "fokus": "Jepang", "palet": "blue" } }
{ "cinematic": "globe",       "params": { "fokus": "Brasil", "sorot": ["Brasil"], "ibukota": true, "titik": [{"lat":-3.1,"lon":-60}], "putar": 4 } }
{ "cinematic": "peta-negara", "params": { "negara": "Mesir", "relief": 0.6, "sungai": true, "danau": true, "tetangga": true, "ibukota": true, "kamera": "serong" } }
```
- `peta-dunia`: peta datar berbatas negara; `sorot` terangkat & menyala, kamera mendekat ke `fokus` (bawaan: sorot pertama).
- `globe`: bola dunia bertekstur batas negara, `fokus` menghadap kamera (utara di atas), `titik` = pin lat/lon,
  `ibukota` = pin ibu kota negara sorot, `putar` derajat/detik.
- `peta-negara`: negara mana pun (1:10m) dengan relief asli (warna hipsometrik atlas: hijau→cokelat→salju), garis pantai,
  sungai & danau asli, pin ibu kota, negara sekitar redup bertitik + batasnya. `relief` 0..1 = pelebih tegak (otomatis
  dibatasi agar puncak ≤ 13 % lebar peta). `kamera`: serong | atas | rendah. Negara kecil (Vatikan, Singapura) otomatis
  diperlihatkan bersama sekitarnya (rentang minimum 0,8°).
- Tanpa teks di layar (aturan pemilik). Manekin tetap bisa dipakai di adegan lain (`manekin-aksi`).

### Templat Geografi lanjutan (2026-12-15, ide pemilik 1–5) — `src/geografi/contoh/templat-geo2.tsx`
Diuji 10 adegan → layar penuh 10/10, QA 0 (docs/katalog/geografi-lanjutan-uji.jpg, fase globe: zoom-angkasa-fase-globe.jpg).
```json
{ "cinematic": "zoom-angkasa",  "params": { "negara": "Jepang", "titik": "Tokyo", "relief": 0.6, "lamaGlobe": 2.6 } }
{ "cinematic": "ukuran-asli",   "params": { "negara": "Greenland", "ke": "Afrika" } }
{ "cinematic": "manekin-skala", "params": { "negara": "Vatikan", "aksi": "jalan", "tinggi": 0.35, "arah": "kanan" } }
{ "cinematic": "rute",          "params": { "titik": ["Jakarta", "Tokyo", "Sydney"], "tampilan": "globe" } }
{ "cinematic": "peta-data",     "params": { "data": { "Indonesia": 278, "Jepang": 125 }, "tampilan": "peta", "tinggi": true, "log": false } }
```
- `zoom-angkasa` (HOOK 3 detik): globe → kamera menukik ke negara (`lamaGlobe` detik) → kilatan terang → peta negara
  berelief asli, kamera turun ke `titik` (kota/ibu kota/`{lat,lon}`; pin ikut tampil).
- `ukuran-asli`: peta Mercator; siluet `negara` (amber) diputar di bola bumi menuju `ke` (negara, benua: Afrika/Eropa/
  Asia/Amerika Selatan/Amerika Utara/Australia/Antartika, atau `{lat,lon}`) lalu diproyeksikan ulang → ukurannya
  berubah sesuai kenyataan (mis. Greenland menciut di khatulistiwa). Garis putih = posisi asal & negara tujuan.
- `manekin-skala`: peta seukuran negara ASLI (tanpa rentang minimum) + manekin raksasa (`tinggi` = tinggi manekin
  dibanding lebar negara, 0,1–0,8) yang `jalan`/`lari`/`berdiri`/`tunjuk`; grid ukur tipis; relief bawaan 0 (datar).
- `rute`: garis lengkung (lingkaran besar) tergambar bertahap antar `titik` (≥ 2; kota, negara, benua, `{lat,lon}`),
  kepala putih bergerak, pin di tiap titik; `tampilan` globe (fokus otomatis di tengah rute) atau peta dunia.
- `peta-data`: negara di `data` diwarnai gelap→aksen→terang sesuai angka (`log: true` untuk rentang sangat lebar) dan
  (peta) ditinggikan berurutan dari terkecil ke terbesar; `tampilan` peta atau globe; `fokus` opsional. Tanpa legenda
  teks (aturan pemilik) — angka disebut narasi.
- Nama negara juga menerima alias sehari-hari (Tiongkok/Cina, Amerika/AS, Inggris, Korsel/Korut, Belanda, …).
- Catatan jujur: bentuk negara sangat kecil di data 1:10m disederhanakan (mis. Vatikan berupa segi empat kasar).
