# Panduan templat studio Geografi 3D Maps (`geografi-3d`)

Dipindah dari sinematik.md (2026-12-16). Aturan studio: `styles/geografi-3d/STYLE.md`. Sejak 2026-12-16 semua templat di bawah memakai latar `PanggungAtlas` (angkasa & atlas, `engine/src/cinematic/latar-studio.tsx`) dengan aksen emas bawaan (`palet` bawaan = `atlas`). Tokoh utama hanya di `manekin-skala`.

## VERSI 2 "Bumi Sinematik" (2026-12-16) — templat `terbang-bumi` (`src/cinematic/templat-bumi.tsx`)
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
- JANGAN mengatur kamera sendiri: Sutradara (`src/cinematic/sutradara.tsx`) membingkai semua negara yang disebut agar UTUH &
  DI TENGAH tiap frame, dan memilih gerak + transisi per adegan (`src/scene/rencana-geo.ts`) yang berbeda dari video lama
  (sidik visual, `docs/riwayat-visual-geo.json`). `params.gerak` / `params.transisi` hanya untuk penimpaan yang disengaja.
- Negara yang disebut bersama dalam satu adegan peta datar maksimal ±130° bujur; lebih lebar → `globe` atau pecah adegan
  (QA menolak).
- Sebelum render penuh jalankan `npm run ainemo -- storyboard <slug>` dan periksa `projects/<slug>/build/storyboard.jpg`.
- Adegan kode khusus studio ini wajib `useArahan(subjek, {jenis:"peta"|"globe", hud, batas})` + `GeoPanggung arahan`.
- Detail: `styles/geografi-3d/STYLE.md` bagian VERSI 3.
- Detail & alasan: `styles/geografi-3d/STYLE.md` bagian VERSI 2.1.

## Paket GEOGRAFI (2026-12-15) — templat peta-dunia · globe · peta-negara
Data: Natural Earth (domain publik) di `engine/public/geo/` (diunduh sekali otomatis / `npm run ainemo -- geo-data`);
relief = data ketinggian ASLI Terrain Tiles (AWS Open Data), tile per negara diunduh otomatis saat still/render, kredit
wajib masuk paket unggah otomatis. Kode: `src/cinematic/geo.tsx`, `geo-core.ts`, `templat-geo.tsx`. Diuji 10 adegan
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

### Templat Geografi lanjutan (2026-12-15, ide pemilik 1–5) — `src/cinematic/templat-geo2.tsx`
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
