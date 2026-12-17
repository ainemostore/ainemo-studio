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

## Kategori milik studio ini (pembeli hanya melihat kategori ini) — 6 kategori, pemilik 2026-12-16
"Map Animation" adalah medium studio ini; kategorinya jenis cerita peta. Menggantikan kategori tunggal "Geografi & Fakta
Dunia" (kategori lama itu hanya tetap diterima validator untuk proyek lama).

| Kategori | Fokus | Templat utama | Mood musik |
|---|---|---|---|
| Negara & Perbatasan Unik | batas & garis aneh, negara kecil/terkurung, enklave, zona waktu, garis tanggal | `peta-negara`, `peta-dunia`, `globe` | twist-misterius |
| Perbandingan Ukuran & Skala | ukuran asli negara (proyeksi peta), tinggi/dalam/panjang ekstrem dibanding benda lain | `ukuran-asli`, `manekin-skala` | kagum-ambient |
| Rute & Jalur Dunia | terusan, selat, jalur kapal/pesawat, arus laut & angin, kabel bawah laut, aliran sungai | `rute` | megah-petualangan |
| Peta Data & Statistik | penduduk, kepadatan, peringkat & sebaran antarnegara/antarwilayah | `peta-data` | percaya-diri |
| Tempat Ekstrem & Flyover | terbang dari angkasa ke satu tempat unik/ekstrem lalu menjelaskannya di peta | `zoom-angkasa`, `globe` | megah-petualangan |
| Sejarah di Peta | perubahan benua, batas, atau wilayah dari waktu ke waktu (lempeng, kerajaan, asal nama di peta) | `globe`, `peta-negara` berurutan waktu | sinematik |

### Uji peta (WAJIB sebelum memilih kategori / menerima judul)
Topik hanya milik studio ini bila **sebagian besar adegannya bisa diceritakan di atas peta, globe, rute, atau perbandingan
skala**. Kalau inti ceritanya mekanisme di dalam benda (cutaway), reaksi kimia, mikroba, tubuh manusia, atau rekonstruksi
bangunan/peristiwa, judul itu milik studio lain (Sains & Alam / Tubuh & Medis / Sejarah & Rekonstruksi / Mitos vs Fakta di
Sinematik, atau Cara Kerja & Mekanisme di Bedah Mekanisme) — sebutkan di ringkasan, jangan dipaksakan.
Contoh lulus: zona waktu Rusia, Desa Baarle, Greenland vs Afrika, Terusan Panama, kepadatan Pulau Jawa, Pangea.
Contoh tidak lulus: geiser (cutaway), api biru Ijen (kimia), Danau Pink (mikroba), mengapung di Laut Mati (fisika + tokoh).
Pembeda dengan Sinematik "Sejarah & Rekonstruksi": cerita lewat perubahan peta → Sejarah di Peta; rekonstruksi kapal,
bangunan, atau kejadian → Sinematik.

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

## VERSI 2 "BUMI SINEMATIK" (pemilik 2026-12-16; DISETUJUI PERMANEN 2026-12-17) — arah tampilan wajib untuk adegan baru
- **A. Bumi Foto Satelit** untuk globe & angkasa: citra NASA (siang, lampu kota malam, awan berbayang), kilau matahari di laut,
  garis senja hangat, hamburan atmosfer biru di tepi bola. Komponen `BumiNyata` (`engine/src/cinematic/bumi.tsx`).
- **B. Relief Gurun Emas** untuk adegan dekat: medan berelief asli (data ketinggian detail), palet gurun emas + warna satelit,
  laut bergradasi menurut kedalaman asli + permukaan air mengilap, matahari rendah dengan bayangan, kabut udara. `MedanEmas`.
- **Kamera satu tarikan**: angkasa → menembus awan (`TembusAwan`) → meluncur rendah di atas medan. Hindari potongan keras;
  satu templat `terbang-bumi` menggantikan beberapa adegan peta terpisah.
- **Rute menyala** (`RuteMenyala`: garis emas bercahaya + denyut berjalan), **berkas cahaya** penanda lokasi, **label lokasi +
  koordinat** yang menempel di titik 3D, **HUD data** (`HudData`: kicker, angka besar menghitung naik, satuan, koordinat, bar).
- Pewarnaan gaya film (`grade` di PostFX): bayangan biru-toska, sorotan hangat, kontras-S, hitam pekat.
- Citra Bumi & data ketinggian diunduh otomatis saat pertama dipakai (`ensureBumi`, `ensureDemKotak` di `scripts/lib/geo-data.ts`).
- **Tempo yang disetujui pemilik (2026-12-17, "normal speed", jangan diperlambat):** fase globe ±3 dtk dengan kamera menukik
  makin cepat; tembus awan ±1 dtk; rute + angka HUD digambar ±3 dtk (`lamaRute`, bawaan 3) sambil kamera menyusul ujung rute;
  HUD bertahan ±2 dtk setelah angka penuh lalu memudar; kamera TIDAK PERNAH berhenti — setelah rute selesai kamera naik tinggi
  di sisi tujuan & menoleh balik sampai seluruh rute terlihat. Kamera memakai lintasan berkecepatan tetap (panjang busur),
  bukan titik kunci yang melambat. Pemilik menolak versi yang "terlalu pelan dan kurang lancar".
- Klip uji: `npm run ainemo -- uji-bumi` → `output/uji/uji-bumi-sinematik.mp4` (Terusan Suez, 15 dtk).
- **SEMUA templat geografi sudah memakai tampilan versi 2 (2026-12-17)** lewat komponen bersama: `GeoPanggung` →
  `PanggungBumi` (angkasa gelap berbintang, matahari rendah hangat, laut biru samudra, pewarnaan film, kamera halus
  berkecepatan rata); globe → `GlobeFoto` (Bumi foto satelit + negara disorot emas / warna data); peta dunia datar →
  `PetaSatelit` (citra satelit berelief, negara disorot menyala emas; Mercator untuk `ukuran-asli`); peta negara →
  relief gurun emas + warna satelit, daratan sekitar berbalut citra satelit, laut biru; `zoom-angkasa` menembus awan
  (bukan kilatan putih); garis `rute` berpendar. `PanggungAtlas` (grid & peta vektor) tidak dipakai lagi oleh templat geografi.
- **HUD data di semua templat geografi:** tambahkan `"hud": {"kicker": "...", "angka": 17508, "satuan": "PULAU", "sub": "Indonesia"}`
  (atau `"teks"` untuk nama besar, `"bar": {"kiri","kanan"}`) di params adegan; angka menghitung naik ±2 dtk.

- **VERSI 2.1 "ATLAS JELAS" (permintaan pemilik 2026-12-17, 10 poin — WAJIB permanen di semua templat geografi):**
  1. **Warna negara ≠ warna titik/garis.** Negara memakai palet `PALET_NEGARA` (emas, merah muda, biru, hijau, ungu, koral,
     kuning, pink); titik, pin, dan garis rute SELALU sian `TITIK` (#3ee8ff) + inti putih (`TitikPin`, cincin denyut).
  2. **Tidak ada bagian layar kosong**: kamera `peta-dunia` lebih tegak sehingga tepi peta/kutub tidak pernah terlihat; langit
     angkasa berisi Bima Sakti + bintang rapat (`LangitBumi`), laut bertekstur kedalaman + riak + kilau (`teksturLaut`).
  3. **Atmosfer globe tipis** (lapisan biru tepi bola dibuat halus, bukan cincin tebal).
  4. **Setiap negara yang disebut punya warna sendiri** (urut penyebutan; negara pertama emas). `params.warna`
     `{"Indonesia":"#ffb347"}` untuk menimpa. Warna sama untuk negara yang sama sepanjang satu video.
  5. **Label negara = bendera kecil + nama Indonesia + garis warna negara** (`LabelNegara`, tinggi ±46 px dari 1920, pelat
     gelap tipis). Muncul saat negara disebut; bila beberapa negara disebut berurutan, label bergantian (tidak bertumpuk).
     **Revisi pemilik 2026-12-17 (WAJIB):** label negara SELALU TEPAT DI TENGAH negara (`tengahNegara`: pusat luas badan
     utama negara, bukan titik label Natural Earth yang bisa melenceng — Indonesia dulu jatuh di Sumatra); DILARANG di
     kiri/kanan/atas/bawah. Label HANYA tampil saat negaranya DIAM: saat negara digeser/dipindah label menghilang (tidak ikut
     terseret) dan muncul lagi di tengah negara setelah berhenti. Bila tokoh/objek lain menempati tengah negara, label tampil
     bergantian (label dulu, lalu objek). Label titik/kota (Sabang, Lisbon) boleh di atas pin.
     Bendera: flag-icons (MIT) diunduh otomatis sekali (`ensureBendera`), kredit otomatis di paket unggah. `"label": false`
     mematikan. Kota/titik: label nama warna sian (+ bendera negaranya bila `"negara"` diisi).
  6. **Rute bervariasi & modern**: `rute` param `"gaya"`: `"pesawat"` (bawaan: pesawat kecil terbang + jejak putus-putus
     mengalir), `"putus"` (putus-putus mengalir + titik depan berdenyut), `"menyala"` (garis berpendar). Variasikan antar
     adegan dalam satu video. Titik rute boleh objek `{"lat","lon","nama":"Sabang","negara":"Indonesia"}`.
  7. **Tanpa kotak/kabut transparan**: relief `peta-negara` hanya untuk negara sasaran (laut & tetangga = citra satelit datar,
     tanpa tepi kotak); transisi `zoom-angkasa` = `CelupGelap` (meredup bersih), bukan kabut putih.
  8. **Sebaran ikon** saat narasi menyebut isi negara (penduduk, pulau, kota, provinsi, titik): `peta-negara` /
     `zoom-angkasa` param `"sebaran": {"ikon": "orang|pulau|kota|titik", "jumlah": 120, "dari": "barat|timur|pusat|utara|selatan"}`
     — ikon muncul berurutan menyebar di dalam wilayah negara (mis. penduduk Sabang → Merauke: `"ikon":"orang","dari":"barat"`).
  9. **Perbandingan luas = warna berbeda + label bendera & nama**: `ukuran-asli` (negara digeser & tujuan beda warna, tujuan
     berupa benua tidak lagi tertukar dengan negara), `peta-data` param `"kelompok": {"Indonesia":["IDN"],"Eropa":["DEU",...]}`
     (satu warna + satu label per kelompok; ≤ 8 negara tanpa kelompok = warna & label per negara).
  10. **Tokoh di `manekin-skala` kecil** (`tinggi` bawaan 0,08, maks. 0,14 lebar peta) dan kamera mendekat ke tokoh, agar
     perbandingan ukurannya masuk akal.
  11. **Transisi & kamera mulus (revisi pemilik 2026-12-17 "kasar, patah-patah, glitch"):** antar-adegan studio Geografi
     = LARUT-SILANG 0,5 dtk (`transition` otomatis `larut` untuk kategori studio Geografi; adegan lama tetap berjalan di
     bawah adegan baru), TANPA efek CSS (blur/zoom) pada kanvas 3D. Kamera `halus` berkecepatan TETAP dari awal sampai
     akhir adegan (tidak melambat/berhenti di ujung) dan terus melaju selama larut-silang.
  12. **Penjaga frame** (`scripts/lib/jaga-frame.ts`, otomatis setelah `render`): frame hitam/rusak terisolasi (ciri kanvas
     WebGL terpotret sebelum selesai digambar di render GPU) dideteksi dan diganti frame sebelumnya; hasilnya dicatat di log.
  Kode: `engine/src/cinematic/gaya-geo.tsx` (palet, `LabelNegara`, `TitikPin`, `GarisRute`, `Pesawat`, `SebaranIkon`,
  `useBendera`), `iso-a2.ts`, `langit-bumi.tsx`. Bendera WAJIB dimuat dengan `useBendera(daftar, dataSiap)` di komponen
  TEMPLAT (di luar kanvas 3D), sejak mount — bila dimuat di dalam kanvas, layar bisa terpotret hitam/kosong.

## Pola adegan studio ini
- Hook 0–3 dtk: `zoom-angkasa` (globe → menukik ke lokasi).
- Isi: satu lokasi/angka per kalimat — `peta-negara`, `rute`, `peta-data`, `ukuran-asli`; `manekin-skala` untuk "seberapa besar/kecil";
  isi negara (penduduk, pulau, kota) → `sebaran`; variasikan `gaya` rute antar adegan.
- Penutup: kamera naik kembali ke globe (kalimat terakhir tetap tuntas, aturan akhir CLAUDE.md).

## VERSI 3 "ATLAS 3D MODERN" (disetujui pemilik 2026-12-17, ide A–E) — WAJIB di semua adegan geografi baru
Menjawab keluhan pemilik: "monoton & flat, templat sama terus, kamera & transisi kasar, negara tidak di tengah & terpotong".
Rujukan gaya: 4 video di `docs/referensi-geo/` (peta satelit cerah, negara mengisi layar & utuh, kamera terus bergerak,
transisi menyambung). Kode inti: `engine/src/cinematic/sutradara.tsx`, `engine/src/scene/rencana-geo.ts`.
- **A. Penjaga bingkai (Sutradara kamera).** Kamera TIDAK lagi memakai titik kunci tetap. Di SETIAP frame posisi kamera
  dihitung dari proyeksi nyata garis negara/subjek ke layar 9:16 → subjek SELALU UTUH dan DI TENGAH area aman
  (x 7–93 %, y 25–74,5 % bila ada HUD / 20–74,5 % tanpa HUD; di atas subtitle, di bawah HUD). Semua negara yang disebut
  dalam satu adegan (sorot + fokus, data ≤ 8 negara, asal + tujuan, titik rute) ikut dibingkai.
  - Penjaga cakrawala & tepi peta: tepi atas layar selalu menatap peta (≥ 14° di bawah cakrawala) dan tidak melewati kutub
    → tidak ada langit/angkasa kosong di atas peta. Peta satelit kini tanpa tepi (berulang kiri-kanan).
  - Rentang > 130° bujur tidak muat di peta datar 9:16 → `[QA] negara … terlalu lebar untuk peta datar`: pakai `globe`
    atau pecah jadi beberapa adegan. `[QA] subjek terpotong` = subjek tak muat → perbaiki adegan, jangan `--force`.
- **B. Kamera menerus + transisi modern.** Larut-silang 0,5 dtk tetap jadi dasar; di atasnya tiap sambungan punya gerak
  kamera keluar (adegan lama) + masuk (adegan baru) yang searah: `whip` (ayun cepat ke samping), `tembus` (menukik
  menembus, cocok globe → peta), `angkat` (naik menjauh, cocok peta → globe), `geser` (pan menyamping), `kilat` (sapuan
  cahaya diagonal). Tanpa filter CSS pada kanvas 3D (penyebab frame hitam).
  - **Kabur gerak asli** (PostFX `blur`, rana 180°): vektor gerak per piksel dari kamera setengah frame lalu → whip &
    tembus terlihat seperti kamera sungguhan (render ±2–3× lebih lama, disetujui pemilik).
- **C. Tampilan Atlas 3D modern.** Peta satelit lebih cerah, laut biru batimetri; negara disorot = keping 3D padat
  terangkat (tebal 0,07, naik dengan pantulan kecil, tepi putih bercahaya, bayangan jatuh ke peta); kamera miring 44–84°
  sesuai gerak (bukan selalu dari atas). Globe & angkasa tetap foto satelit + bintang (versi 2).
- **D. Selalu baru, satu style.** Bahan dasar (globe, peta, bendera, HUD) tetap; KOMPOSISI, KAMERA, dan TRANSISI dipilih
  per adegan dari pustaka oleh rencana visual (`rencana-geo.ts`): 10 gerak peta (orbit-kanan, orbit-kiri, crane-turun,
  crane-naik, dorong, tarik-ungkap, lintas, spiral, putar-atas, miring-dorong) + 5 gerak globe (globe-dorong, globe-orbit,
  globe-naik, globe-tarik, globe-melayang) + 5 transisi. Gerak/transisi yang sama dilarang berturut-turut; arah dasar kamera
  diacak per adegan. **Sidik visual** tiap video dicatat di `docs/riwayat-visual-geo.json`; `prepare` otomatis memilih
  garam rencana agar video baru < 30 % mirip dengan video mana pun sebelumnya (dilarang memakai rangkaian lama untuk judul
  baru). Penimpaan manual hanya bila perlu: `params.gerak` (nama gerak) dan `params.transisi` (transisi masuk).
  Param lama `kamera` (serong/atas/rendah) di peta-negara tidak dipakai lagi.
- **Citra satelit detail (pemilik 2026-12-17):** HANYA Sentinel-2 cloudless 2016 dari EOX (CC BY 4.0, gratis komersial) untuk
  peta negara, zoom-angkasa, dan manekin-skala — diunduh otomatis, kredit otomatis di paket unggah. Versi EOX 2018–2025,
  Cesium ion gratis, dan Google 3D Tiles DILARANG (non-komersial / berbayar).
- **E. Pratinjau storyboard** sebelum render penuh: `npm run ainemo -- storyboard <slug>` → `projects/<slug>/build/storyboard.jpg`
  (3 gambar per adegan: awal/tengah/akhir) — cek komposisi, keutuhan negara, dan variasi.
- Adegan kode khusus (`src/cinematic/pribadi/`) di studio ini WAJIB memakai `useArahan` (sutradara.tsx) + `GeoPanggung
  arahan={...}`, bukan `shots` titik kunci tetap.
