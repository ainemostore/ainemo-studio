# Panduan templat studio Geografi 3D Maps (`geografi-3d`)

Dipindah dari sinematik.md (2026-12-16). Aturan studio: `styles/geografi-3d/STYLE.md`. Sejak 2026-12-16 semua templat di bawah memakai latar `PanggungAtlas` (angkasa & atlas, `engine/src/cinematic/latar-studio.tsx`) dengan aksen emas bawaan (`palet` bawaan = `atlas`). Tokoh utama hanya di `manekin-skala`.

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
- Detail lengkap kitab penyutradaraan: `.claude/skills/geografi-3d-nyata/SKILL.md` dan `styles/geografi-3d/STYLE.md` bagian VERSI 6.

## VERSI 4 "BUKU VISUAL" (disetujui pemilik 2026-12-17, usulan nomor 1–5) — WAJIB, menimpa aturan lama yang bertentangan
Latar: video "Peta Dunia Selama Ini Menipu Kita" monoton (8/20 adegan globe kecil, 6 peta miring sama), Indonesia muncul
tanpa disebut, atas/bawah layar kosong, adegan kode khusus `pd-proyeksi` rusak. Prinsip: kurangi kebebasan, perketat pemeriksa.

1. **Buku Visual per kategori** (`engine/src/scene/buku-visual.ts`, satu-satunya sumber): tiap kategori punya **tema tampilan**
   sendiri (pewarnaan film, warna peta & laut, aksen HUD, keluarga gerak kamera) dan **4 adegan andalan** (templat + params
   tampilan dikunci). Setiap adegan scene.json WAJIB `"params": {"andalan": "<id>", …isi…}` dengan templat andalan itu.
   Andalan bertanda "tanpa … = peta umum" boleh dipakai tanpa subjek untuk kalimat yang tidak menyebut tempat.
2. **Pemeriksa wajib** (validate, storyboard, render menolak; `engine/src/scene/periksa-geo.ts`, pengawas per frame di
   `panggung-bumi.tsx`/`bumi.tsx`):
   - negara/wilayah yang tampil (sorot, fokus, negara, data, kelompok, tujuan, bendera titik) WAJIB disebut di kalimat narasi
     adegan itu (nama negara atau nama benuanya untuk data satu benua);
   - **globe mengisi ≥ 80 % tinggi layar** (bola 84–90 % tinggi, sisi kiri-kanan boleh terpotong), kecuali pembuka ≤ 2 dtk;
     globe maks. **25 %** durasi video; wilayah di globe harus muat di belahan depan (negara sangat lebar → peta);
   - peta datar: tepi peta/kutub/langit tidak boleh terlihat; wilayah harus muat di 9:16 (±60–70° bujur di dekat khatulistiwa);
   - templat yang sama maks. **2× berturut-turut**;
   - **angka HUD wajib sama dengan angka yang diucapkan** di adegan itu; mesin membuat hitungannya penuh TEPAT saat diucapkan.
   Kasus uji tetap: `npm run ainemo -- uji-pemeriksa` (wajib lulus setelah pemeriksa diubah).
3. ~~Kode adegan khusus DILARANG~~ → **Diperbarui VERSI 7 (2026-12-21):** adegan 3D kustom unik per topik **DIIZINKAN & DIANJURKAN** di `src/cinematic/pribadi/<slug>.tsx` dengan `"andalan": "kustom"` (terdaftar di `pribadi/index.tsx`, otomatis dihapus oleh `clean <slug> --yes`). Kode liar tanpa `"andalan": "kustom"` tetap ditolak.
4. **Galeri uji manual** (`docs/galeri-geo`, `npm run ainemo -- galeri [--video]`, halaman `#/galeri`): alat uji regresi opsional
   (sejak 2026-12-20 Opsi 1 **dilepas dari gerbang `render`** agar alur render Geografi 100% seragam dengan 4 studio lainnya).
   Tokoh skala tetap hanya untuk wilayah ≥ ±15 km.
5. **Storyboard wajib disetujui pemilik** di studio (Langkah 3 → "Setujui storyboard & render", sejak 2026-12-20 berlaku
   seragam di semua 5 studio) sebelum render penuh. Hanya tombol studio yang bisa menyetujui (token pemilik); AI berhenti
   setelah storyboard bersih. Scene/kode adegan/caption berubah sesudah disetujui → storyboard harus disetujui ulang.

Catatan teknis: label pusat globe = tengah kotak negara (`pusatNegara`); pulau kecil jauh (mis. Kep. Prince Edward) tidak
ikut dibingkai (`intiNegara`); peta Mercator `ukuran-asli` sampai ±88° dan kamera mengikuti siluet (asal → tujuan);
`peta-data` `"bentuk": "batang"` = batang 3D dari tengah negara (maks. 8 negara); peta umum = wilayah 60° × 60° yang
berganti per adegan. Fase medan `terbang-bumi` (terbang rendah berkabut, disetujui pemilik) dikecualikan dari cek cakrawala.

### Daftar andalan (otomatis dari buku-visual.ts)

### Negara & Perbatasan Unik — tema **Relief Emas Hangat (emas tua, bayangan toska)**

| andalan (`params.andalan`) | templat | jenis | dikunci | wajib diisi | kapan dipakai |
|---|---|---|---|---|---|
| `nb-menukik` Menukik ke negara | `zoom-angkasa` | angkasa | `{"relief":0.9,"lamaGlobe":1.6}` | `negara` | pembuka / memperkenalkan satu negara: globe besar lalu menukik ke negara berelief emas |
| `nb-relief` Relief negara & garis batas | `peta-negara` | peta | `{"relief":0.9,"tetangga":true,"sungai":true,"danau":true,"ibukota":true}` | `negara` | bentuk & garis batas satu negara dengan medan berelief asli |
| `nb-bertetangga` Keping negara bertetangga | `peta-dunia` | peta | `{}` | — | 2–4 negara yang berbatasan / dibandingkan letaknya (keping 3D berwarna, semua disebut di narasi); tanpa sorot = peta umum untuk kalimat tanpa nama negara |
| `nb-garis` Garis batas di peta | `rute` | peta | `{"tampilan":"peta","gaya":"putus"}` | — | garis batas, zona waktu, atau garis tanggal yang ditarik titik ke titik di peta; tanpa titik = peta umum untuk kalimat tanpa nama tempat |

### Perbandingan Ukuran & Skala — tema **Atlas Siang Cerah (terang, laut biru jernih)**

| andalan (`params.andalan`) | templat | jenis | dikunci | wajib diisi | kapan dipakai |
|---|---|---|---|---|---|
| `uk-seret-siluet` Siluet diseret di peta | `ukuran-asli` | peta | `{}` | — | ukuran asli negara: siluetnya diseret ke lintang lain di peta Mercator lalu menciut/membesar (isi negara + ke); tanpa negara = peta Mercator umum untuk kalimat tentang peta/proyeksi |
| `uk-tokoh-skala` Tokoh sebagai skala | `manekin-skala` | peta | `{"aksi":"jalan"}` | `negara` | seberapa kecil/besar sebuah tempat: tokoh utama berjalan di atas wilayahnya |
| `uk-globe-asli` Ukuran asli di bola bumi | `globe` | globe | `{"putar":1}` | — | proporsi asli di bola bumi besar (tanpa distorsi peta); satu negara/wilayah yang muat di belahan depan — negara sangat lebar (mis. Rusia) hanya bisa utuh di sini; tanpa sorot = bumi untuk kalimat umum |
| `uk-luas-kelompok` Luas per kelompok | `peta-data` | peta | `{"tampilan":"peta","tinggi":false}` | — | luas gabungan beberapa negara (mis. satu benua) dibanding negara lain, warna per kelompok; tanpa data = peta umum untuk kalimat tanpa nama tempat |

### Rute & Jalur Dunia — tema **Bumi Sinematik (biru-toska, sorotan hangat)**

| andalan (`params.andalan`) | templat | jenis | dikunci | wajib diisi | kapan dipakai |
|---|---|---|---|---|---|
| `rt-terbang-rendah` Terbang rendah menyusuri jalur | `terbang-bumi` | angkasa | `{}` | `fokus`, `wilayah`, `rute` | satu jalur (terusan, selat, sungai, jalan): globe → tembus awan → terbang rendah di atas medan mengikuti rute |
| `rt-rute-peta` Rute di peta | `rute` | peta | `{"tampilan":"peta"}` | — | jalur antar kota/negara dalam satu wilayah (pesawat atau putus-putus mengalir); tanpa titik = peta umum |
| `rt-rute-globe` Rute melengkung di globe | `rute` | globe | `{"tampilan":"globe"}` | `titik` | jalur antarbenua yang terlalu lebar untuk peta datar (globe besar mengisi layar) |
| `rt-negara-dilalui` Negara yang dilalui jalur | `peta-dunia` | peta | `{}` | — | negara/wilayah yang dilalui atau dihubungkan jalur disorot (keping 3D); tanpa sorot = peta umum |

### Peta Data & Statistik — tema **Data Malam (peta redup, data menyala)**

| andalan (`params.andalan`) | templat | jenis | dikunci | wajib diisi | kapan dipakai |
|---|---|---|---|---|---|
| `dt-batang` Batang 3D tumbuh dari negara | `peta-data` | peta | `{"tampilan":"peta","tinggi":true,"bentuk":"batang"}` | `data` | peringkat/angka beberapa negara (≤ 8): batang 3D tumbuh dari tengah tiap negara |
| `dt-wilayah-warna` Peta warna data | `peta-data` | peta | `{"tampilan":"peta","tinggi":false}` | — | sebaran nilai di banyak negara satu kawasan (warna makin terang = makin besar); tanpa data = peta umum |
| `dt-sorot` Negara peringkat disorot | `peta-dunia` | peta | `{}` | — | 1–4 negara peringkat teratas/terbawah disorot dengan angkanya di HUD; tanpa sorot = peta umum |
| `dt-sebaran` Sebaran di dalam negara | `peta-negara` | peta | `{"relief":0.3,"tetangga":true,"sungai":false,"danau":false}` | `negara`, `sebaran` | kepadatan/penduduk/kota di dalam satu negara (ikon menyebar dari satu arah) |

### Tempat Ekstrem & Flyover — tema **Dramatis Senja (kontras tinggi, oranye senja)**

| andalan (`params.andalan`) | templat | jenis | dikunci | wajib diisi | kapan dipakai |
|---|---|---|---|---|---|
| `ek-flyover` Flyover medan ekstrem | `terbang-bumi` | angkasa | `{"relief":1.4}` | `fokus`, `wilayah`, `rute` | terbang dari angkasa lalu meluncur rendah di atas tempat ekstrem (lembah, gurun, pegunungan) |
| `ek-menukik` Menukik ke tempat ekstrem | `zoom-angkasa` | angkasa | `{"relief":1,"lamaGlobe":1.6}` | `negara`, `titik` | pembuka: dari globe menukik ke negara tempat ekstrem berada, titik lokasinya menyala |
| `ek-peta` Letak tempat ekstrem | `peta-dunia` | peta | `{}` | — | negara tempat ekstrem itu berada disorot di peta (keping 3D); tanpa sorot = peta umum |
| `ek-jalur` Jalur menuju tempat ekstrem | `rute` | peta | `{"tampilan":"peta","gaya":"pesawat"}` | — | perjalanan/jalur menuju tempat ekstrem (titik ke titik); tanpa titik = peta umum |

### Sejarah di Peta — tema **Perkamen Sejarah (sepia, warna pudar)**

| andalan (`params.andalan`) | templat | jenis | dikunci | wajib diisi | kapan dipakai |
|---|---|---|---|---|---|
| `sj-wilayah` Wilayah masa lalu | `peta-dunia` | peta | `{}` | — | wilayah/negara pada satu masa (urut waktu: satu adegan per masa, tahun di HUD teks); tanpa sorot = peta umum |
| `sj-globe` Globe masa lalu | `globe` | globe | `{"putar":1}` | — | letak satu wilayah bersejarah di bola bumi (wilayah harus muat di belahan depan) |
| `sj-ekspedisi` Jalur ekspedisi | `rute` | peta | `{"tampilan":"peta","gaya":"putus"}` | `titik` | perjalanan/penjelajahan bersejarah dari titik ke titik |
| `sj-negara` Negara di masa itu | `peta-negara` | peta | `{"relief":0.4,"tetangga":true,"sungai":true,"danau":false,"ibukota":true}` | `negara` | satu negara/wilayah yang sedang diceritakan sejarahnya |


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
- (Diganti VERSI 4) wilayah peta datar harus lolos pemeriksa "muat 9:16"; adegan kode khusus DILARANG.
- Sebelum render penuh jalankan `npm run ainemo -- storyboard <slug>` dan periksa `projects/<slug>/build/storyboard.jpg`.
- (Diganti VERSI 4) adegan kode khusus DILARANG di studio Geografi.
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


## KATEGORI KE-7 · ANTARIKSA & TATA SURYA — "MESIN LANGIT" (disetujui pemilik 2026-12-22, TAHAP 1)
Topik planet, orbit, Bulan, Matahari, galaksi, bintang, komet, asteroid, satelit, dan skala kosmik yang visualnya
benda langit / orbit / peta / perbandingan skala. Pembagian dengan Sinematik: antariksa yang dijelaskan lewat **tokoh atau
eksperimen fisika** (mis. "Apa jadinya kalau kamu melayang tanpa baju astronot") tetap **Sains & Alam** di Sinematik.
- **Satu mesin bersama** (`engine/src/cinematic/antariksa.tsx` + data murni `engine/src/scene/antariksa-data.ts`):
  tekstur ASLI NASA (`engine/public/antariksa/`, NASA 3D Resources — domain publik, kredit otomatis di paket unggah),
  posisi planet dari **persamaan Kepler** pada `tanggal` (deterministik, tanpa internet, jalan di ketiga mesin AI).
- **Benda tersedia:** Matahari, Merkurius, Venus, Bumi, Bulan, Mars, Jupiter, Saturnus (+cincin), Uranus, Neptunus, Pluto, Charon.
  Jujur: tekstur Merkurius = turunan perkiraan dari permukaan Bulan; Uranus = gradien halus (aslinya memang nyaris polos);
  sisi jauh Bulan = cerminan sisi dekat. Matahari & Bima Sakti prosedural.
- **Look A "Sinematik gelap" = bawaan kategori ini** (tema Buku Visual `Langit Malam`).
- **4 andalan (tahap 1)** — milik kategori ini DAN lintas-kategori (boleh di 6 kategori Geografi lain):
  | andalan | templat | wajib diisi | kapan |
  |---|---|---|---|
  | `ant-planet-dekat` | `planet-dekat` | `benda` | satu benda memenuhi layar, berputar pelan; opsional `tempel: {"Pluto":"Rusia"}` |
  | `ant-deret-ukuran` | `deret-planet` | `benda` (2–5) | perbandingan UKURAN ASLI (jari-jari km), muncul satu per satu + label; opsional `tempel` per benda |
  | `ant-orbit` | `orbit-tatasurya` | – | Matahari + orbit, posisi asli pada `tanggal`, `sorot` = planet yang dibahas, `sampai` = planet terluar, `hariPerDetik` |
  | `ant-zoom-kosmik` | `zoom-kosmik` | – | satu tarikan kamera: Bumi → orbit Bulan (jarak asli) → Tata Surya → Bima Sakti (`sampai`: galaksi/tatasurya) |
- **Tempel negara (ukuran sebenarnya):** siluet negara ASLI dipindah ke planet lain dengan jarak permukaan yang sama (proyeksi
  azimut berjarak sama) — mis. Rusia di atas Pluto (Rusia ±17,1 juta km² hampir menutupi Pluto ±17,6 juta km²). Lolos
  pemeriksa dimensi LUAS. Bagian negara yang lebih jauh dari setengah keliling planet tidak muat (terpotong jujur).
- **Skala jujur:** `orbit-tatasurya` memakai jarak "padat" (akar) & ukuran planet diperbesar agar terlihat — JANGAN dipakai
  untuk membandingkan jarak antarplanet kecuali narasi menyebut bahwa jaraknya dipadatkan. Ukuran asli → `ant-deret-ukuran`.
- **Pemeriksa:** benda langit di `benda`/`sorot` WAJIB disebut di narasi adegan (aturan no. 12a); nama benda tak dikenal ditolak.
- **TAHAP 2 · GERHANA MATAHARI (2026-12-22, status UJI — menunggu ACC hasil 2 video uji)**:
  - Data jalur DIHITUNG sendiri: `npm run ainemo -- gerhana-data <YYYY-MM-DD>` (pustaka MIT `astronomy-engine`, kerucut umbra
    Bulan k2 = 0,272281, Bumi WGS84) → `engine/public/antariksa/gerhana/<tanggal>.json` (pusat + batas utara/selatan per 30 dtk,
    lebar, durasi). Cocok dengan NASA: 2027-08-02 puncak 10:06:35 UT 25,49°LU 33,19°BT, terlama 6m23s, lebar 259 km;
    2016-03-09 terlama 4m10s di Pasifik, Palu 1m57s pukul 00:38:50 UT. Gerhana baru = jalankan perintah itu dulu.
  - `ant-gerhana-jalur` (`gerhana-jalur`): bola Bumi + jalur menyala (bagian yang sudah dilewati merah, sisanya oranye pudar)
    + bayangan inti & penumbra bergerak sesuai jam UT `dari`/`sampai`; `zoom` < 3 = kamera mengunci bayangan; `sorot`
    negara & `kota` [{nama, lat, lon}] WAJIB yang disebut kalimat itu.
  - `ant-gerhana-peta` (`gerhana-peta`): peta datar citra satelit untuk jalur utuh/wilayah luas; bingkai maks. 75° bujur, jalur
    lebih panjang diikuti kamera; melewati garis tanggal tetap utuh.
  - `ant-gerhana-langit` (`gerhana-langit`): dari darat — `momen` lengkap | total (korona) | masuk | sebagian (luar jalur).
  - Jam `dari`/`sampai` ambil dari data hitungan (cek lama & jam di kota: `durasiDiLokasi` di scripts/lib/gerhana-data.ts).
- **TAHAP 2 · POSISI BUMI–BULAN–MATAHARI & SATELIT (ACC pemilik 2026-12-22 "terapkan sistem permanen, tanpa video uji")** —
  satu sistem yang bisa dirangkai dalam SATU video (mis. "Kenapa Ada Siang, Malam, dan Musim?": `ant-siang-malam` →
  `ant-musim` → `ant-fase-bulan`):
  | andalan | templat | params penting | kapan |
  |---|---|---|---|
  | `ant-siang-malam` | `siang-malam` | `waktu` "YYYY-MM-DDTHH:MM" UT, `jam`, `fokus`, `kota` | garis siang–malam ASLI (deklinasi + persamaan waktu), Matahari selalu di kanan layar, kota bergerak dari malam ke siang, lampu kota di sisi malam |
  | `ant-musim` | `musim-sumbu` | `dari`/`sampai` tanggal, `tandai` tanggal, `dekat` | Bumi mengorbit (posisi asli per tanggal), sumbu 23,44° arah tetap, label tanggal; `dekat` = kamera di samping Bumi |
  | `ant-fase-bulan` | `fase-bulan` | `fase` daftar/"siklus", `belahan` utara/selatan/khatulistiwa | diagram orbit (atas) + Bulan dilihat dari Bumi (bawah) dengan sisi terang benar + nama fase; Indonesia → `khatulistiwa` (sabit "tersenyum") |
  | `ant-iss` | `jejak-iss` | `orbit`, `mulai`, `kota` | ISS 420 km / 51,64° / 92,9 menit, jejak tanah bergeser ke barat — posisi ILUSTRATIF (bukan data TLE waktu nyata), narasi jangan menyebut "posisi saat ini" |
- **SISTEM TANPA VIDEO UJI (ACC pemilik 2026-12-22, berlaku untuk tahap 3 dan seterusnya):** andalan antariksa baru dinyatakan
  siap pakai bila (1) punya `contoh` di Buku Visual → otomatis masuk **galeri still** (`npm run ainemo -- galeri --andalan <id>`,
  pemeriksa layar penuh/QA), (2) punya kasus di `uji-pemeriksa` (lolos & tolak), (3) still dicek oleh AI pembuatnya untuk
  ketepatan fisika (arah cahaya, posisi, skala), (4) `tsc` lolos. Video uji per andalan TIDAK dibuat lagi; video nyata
  pemilik menjadi uji akhir.
- **TAHAP 3 · MENJELAJAH (ACC pemilik 2026-12-22, dibuat dengan SISTEM TANPA VIDEO UJI)** — `engine/src/cinematic/antariksa-jelajah.tsx`
  (data tetap di file itu: `FITUR`, `KAWAH`, `KOMET`, `WAHANA`):
  | andalan | templat | params penting | catatan jujur |
  |---|---|---|---|
  | `ant-terbang-planet` | `terbang-planet` | `benda`, `dari`/`ke` ({lat,lon} atau nama fitur), `fitur`, `tinggi` (0.2) | peta NASA + relief & detail prosedural; fitur Mars TEPAT (olympus-mons, valles-marineris, hellas, gale, jezero, tharsis, arsia-mons, kutub-utara); Bulan/Merkurius ilustratif; ketinggian regional (bukan permukaan tanah) |
  | `ant-kawah` | `kawah-tumbukan` | `kawah` (chicxulub, vredefort, sudbury, popigai, manicouagan, barringer / {nama,lat,lon,diameterKm}), `momen` tumbukan / sekarang | diameter kawah ASLI di bola Bumi; kawah < 20 km (Barringer) tampil sebagai cincin kecil |
  | `ant-komet` | `lintasan-komet` | `benda` (halley, hale-bopp, encke, ceres, vesta / {nama,a,e,peri,tPeri,retro}), `dari`/`sampai`, `sorot` | orbit Kepler digambar di bidang ekliptika (inklinasi diabaikan); ekor selalu menjauhi Matahari |
  | `ant-wahana` | `lintasan-wahana` | `wahana` (voyager-1, voyager-2, new-horizons / `singgah` [{benda,tanggal}] + `nama`), `dari`/`sampai` | planet berada di posisi asli pada tanggal singgah; lengkung antarplanet = kurva halus (bukan lintasan navigasi) |
  - Pemeriksa: benda di `terbang-planet` wajib disebut narasi (+ planet-dekat/deret/orbit); 34/34 kasus uji lulus.
