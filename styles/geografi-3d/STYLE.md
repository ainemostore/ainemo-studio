# Style video: Geografi 3D Maps (id `geografi-3d`) 

Studio ketiga channel ainemo (keputusan pemilik 2026-12-16, KEPUTUSAN.md). Dipakai bila proyek mencatat
`- Style video: geografi-3d` di kepala script.md. Aturan umum (format perintah, gaya bahasa, ritme & koma, hook & akhir,
spesifikasi, teknis, QA, audio, pembersihan, lisensi) tetap dari `CLAUDE.md`. Aturan umum sinematik.md (riset sumber, tanpa
teks di layar, tata letak 9:16, kamera selalu bergerak, layar penuh, QA) TETAP berlaku; yang diatur ulang di sini: kategori,
tokoh, latar, palet, templat.

## VERSI 7 "ARSITEKTUR HIBRIDA KUSTOM PER TOPIK" (disetujui pemilik 2026-12-21 — WAJIB, MELENGKAPI v6.1 & MENCABUT larangan mutlak kode adegan khusus v4)
Latar: larangan mutlak kode adegan khusus di v4 dulu memaksa AI mengulang templat dimensi yang sama berkali-kali lintas topik yang berbeda (mis. 5× `dim-kedalaman` identik di *Kalau Bumi Dikeringkan* seperti video *Antartika*, atau memasang danau gurun `1960 → 2022` untuk narasi menguras samudra Bumi). Mulai **v7**:
1. **Adegan 3D Kustom Unik per Topik (`andalan: "kustom"` di `src/cinematic/pribadi/<slug>.tsx`):** DIIZINKAN & DIANJURKAN untuk adegan hero atau fenomena spesifik topik yang tidak cocok dipaksa ke templat generik (mis. Bumi dikuras air lautnya, Paparan Sunda menyatukan Indonesia–Asia dari `negara-50m.json`, Punggung Tengah Samudra 65.000 km melingkari bola Bumi, Gunung Everest 3D di dasar Palung Mariana, perbandingan 2 palung berdampingan). Daftarkan di `engine/src/cinematic/pribadi/index.tsx` (`PRIVATE_SCENES`) dan tandai `"params": { "andalan": "kustom" }` di `scene.json` (SFX otomatis memakai fallback sinematik di `sfx-aksi.ts`, tanpa perlu mengotori `kejadian-bunyi.ts`).
2. **Batas Anti-Monoton Keras (`MAKS_DIMENSI_PER_VIDEO = 2` di `periksa-geo.ts`):** satu mode templat dimensi (`potongan-vertikal:kedalaman`, `potongan-vertikal:jurang`, `ukur-bentang:jarak`, `dinamika-peta:waktu`, dll.) **MAKSIMAL 2× dalam 1 video** (ditolak validator jika dipakai ≥ 3×).
3. **Otomatis Terhapus Bersih Saat Final (`ainemo clean <slug> --yes` — berlaku di SEMUA 5 studio):** begitu video final dan dibersihkan, `scripts/lib/pribadi-clean.ts` otomatis menghapus `src/cinematic/pribadi/<slug>.tsx` dan melepas import/pendaftarannya dari `src/cinematic/pribadi/index.tsx`. Nol adegan lama yang tersimpan atau didaur ulang sebagai templat video berikutnya.
4. **Upgrade Visual v7:** `dim-lempeng` (`jenisLempeng: "subduksi"`) kini memakai kerak samudra & busur pegunungan vulkanik 3D terpahat realistis + label aman 9:16 (bukan balok kotak kartun terpotong tepi); `dim-waktu` menghapus default paksa `1960 → 2024` (tahun hanya tampil bila benar-benar disebut narasi).
5. **Anotasi Layar-Kunci 90° & Kamus Visual Realita 3D (disetujui pemilik 2026-12-21, permanen di semua topik):**
   - `Pelat3D` (`geo-skala.tsx`, `PELAT_TERKUNCI_LAYAR = true`) selalu tampil berukuran ramping konstan, terkunci penuh di zona aman 9:16 di atas subtitle (`6%–94%` X, `14%–69%` Y), anti-tumpuk otomatis + menghindar dari mistar kanan, dan memakai `depthTest: false` agar **tidak pernah terpotong tepi maupun tertutup tebing 3D**.
   - `MistarVertikal3D` (`geo-skala.tsx`, `MISTAR_TEGAK_90 = true`) selalu **tegak lurus 90° sempurna** sejajar bidang kamera di tepi kanan aman (`16%–69%` Y, `depthTest: false`) sehingga tidak pernah miring oleh perspektif kamera maupun tertelan batu.
   - **Kamus Visual Realita 3D** (`engine/src/scene/kamus-visual-nyata.ts`) memetakan **26 pola kata geografis & kata kerja narasi** ke wujud 3D nyatanya (termasuk jarak antar kota/negara di peta satelit nyata `dim-jarak-peta`, perbandingan ukuran & luas negara, negara 3D berwarna bersih 0 garis putih, proyeksi distorsi Mercator, perbatasan tetangga, serta komponen `<PegununganBawahLaut3D>` untuk narasi pegunungan nongol/muncul — validator `validate.ts` menolak keras pipa `TubeGeometry` abstrak maupun outline putih pada negara 3D berwarna).
6. **Jarak Antar Kota/Negara Penuh 1 Frame (`dim-jarak-peta`, Merah Putus-Putus `#ff3b4e`), Kamera Anti-Patah, & 0 Garis Putih Negara 3D (`GARIS_PUTIH_NEGARA = false`, disetujui pemilik 2026-12-21):**
   - **Pisahkan Tegas Jarak Kota/Negara vs Panjang Bentang Alam Fisik:** untuk jarak antar kota, antar negara, antar pulau, atau ujung-ke-ujung wilayah (mis. Sabang–Merauke, London–Istanbul), **WAJIB** memakai andalan lintas-kategori `dim-jarak-peta` (`rute` tampilan peta satelit **bingkai penuh 1 frame** titik awal 0 → titik akhir + garis **merah putus-putus mengalir `#ff3b4e`** + pin & label kota awal–akhir + `<LabelJarak3D>` menempel lengket di tengah busur — tidak boleh terpotong ujung maupun teks berpindah menjauh dari garisnya!). Validator `periksa-geo.ts` aturan `2i` **menolak keras** gunung prosedural `dim-jarak` untuk jarak kota/negara (`dim-jarak` khusus panjang pegunungan/sungai/retakan/terusan).
   - **Kamera 100% Kontinu Anti-Patah (`periksaLonjakanKamera`):** seluruh snap mendadak dihapus dari `sutradara.tsx`, dan `PengawasGeo` + `PanggungAlam` otomatis memeriksa kelancaran lintasan kamera pada 30 fps di setiap adegan (templat maupun kustom) saat `storyboard`/`still`/`render`.
   - **0 Garis Putih pada Negara 3D Berwarna (`GARIS_PUTIH_NEGARA = false`):** seluruh negara 3D yang diwarnai/disorot memakai material 2-nada `bahanNegara3D(warnaHex)` (atas cerah padat + dinding samping 38% lebih gelap), garis batas negara latar di peta satelit diubah ke gelap tipis transparan (`#081726`, opacity 0,22), bekas asal `UkuranAsliNegara` memakai siluet pipih transparan sewarna (~26%), dan `validate.ts` menolak garis putih `<lineSegments>` di adegan kustom `pribadi/<slug>.tsx`.

## VERSI 6 "PERSPEKTIF DUNIA NYATA 3D" (disetujui pemilik 2026-12-20 — WAJIB, MENGGANTIKAN Opsi C kotak diorama & Auto-Anchor v5)
**Baca & ikuti kitab khusus studio ini terlebih dulu: `.claude/skills/geografi-3d-nyata/SKILL.md`.**
Latar: kotak diorama kecil di atas lantai grid neon, balok pink bernomor 1–14 di `banding-luas`, dan Auto-Anchor Burj Khalifa/Menara Eiffel/Pesawat Jet yang muncul otomatis tanpa disebut naskah ditolak pemilik karena terasa palsu dan tidak mencerminkan geografi nyata.

1. **3 Aturan Emas Dunia Nyata 3D (wajib permanen di ketiga mesin AI):**
   - **HARAM pembanding asing otomatis:** Auto-Anchor dimatikan total di `geo-skala.tsx` dan dijaga validator `periksa-geo.ts`. Burj Khalifa, Menara Eiffel, Monas, Titanic, Everest, atau Pesawat Jet **HANYA boleh muncul** jika `params.pembanding` diisi **DAN** benda pembanding itu benar-benar disebut secara eksplisit dalam kalimat narasi adegan tersebut.
   - **HARAM kotak mainan, lantai grid neon, & balok angka abstrak:** seluruh 4 templat dimensi (`potongan-vertikal`, `ukur-bentang`, `banding-luas`, `dinamika-peta`) kini merender **lanskap dunia 3D penuh sampai cakrawala** (*full-horizon 3D* dengan langit/kabut atmosfer/air penuh) atau **Bumi foto satelit + poligon asli**.
   - **100 % Bentuk Asli & Bioma Asli (`bioma`: `"es"|"gunung"|"tropis"|"gurun"|"vulkanik"|"laut"`):**
     - `[LUAS]` (`dim-luas` / `banding-luas`): **Gabungan Sorot + Garis** langsung di atas **Bumi foto satelit + poligon asli wilayah** (`negara-50m.json`, termasuk Kutub Selatan penuh untuk Antartika `ATA` tanpa distorsi Mercator!) — menyorot permukaan poligon asli + sapuan luas + **garis batas pesisir bercahaya + garis ukur bentang** (+ **garis siluet asli pembanding** jika `bandingNegara` disebut narasi). Nol balok pink!
     - `[KEDALAMAN]` (`dim-kedalaman`): **Menyelam penuh dari permukaan laut 3D ke dasar laut/palung** melewati sinar matahari bawah air (*god rays*) & kontur batimetri.
     - `[KETINGGIAN]` (`dim-ketinggian`): **Pegunungan 3D skala nyata dari permukaan laut (`0 M`)** naik menyusuri lereng terjal menembus lapisan awan atmosfer realistis ke puncak.
     - `[JURANG]` (`dim-jurang`): **Menukik masuk di antara dinding jurang 3D penuh** sampai dasar terdalam yang berkabut.
     - `[JARAK]` / `[LEBAR]` (`dim-jarak`, `dim-lebar`): lanskap penuh sesuai bioma + variasi `jenisJarak` (`"pegunungan"`, `"gunung-api"`, `"retakan"`, `"sungai"`, `"lintasan"`) agar setiap adegan punya bentuk medan autentik.
     - `[LAPISAN_LEMPENG]` / `[IKLIM_SUHU]` / `[PERUBAHAN_WAKTU]`: lanskap kupas lapisan es/tektonik penuh (`"es"`, `"beban-es"`, `"danau-es"`, `"subduksi"`, `"tumbukan"`, `"geser"`), gua/danau subglasial & cuaca ekstrem tanpa termometer plastik (`"subglasial"`, `"dingin"`, `"panas"`, `"hujan"`), dan transformasi bentang alam lintas waktu (`"angkat"`, `"menyusut"`, `"tenggelam"`, `"hutan"`, `"meluas"`).
2. **Wajib Tag Dimensi Spasial di `## Catatan visual` (1 kalimat = 1 tag sebelum menulis `scene.json`):**
   - **6 Dimensi Pengukuran Fisik:** `[KEDALAMAN]`, `[JURANG]`, `[KETINGGIAN]`, `[LEBAR]`, `[JARAK]`, `[LUAS]`
   - **4 Dimensi Dinamika Geografi:** `[LAPISAN_LEMPENG]`, `[ARUS_ALIRAN]`, `[IKLIM_SUHU]`, `[PERUBAHAN_WAKTU]`
   - **2 Dimensi Dasar Peta:** `[LETAK]` dan `[DATA]`.
3. **Polisi Logika Dimensi & Larangan Pembanding Liar (`periksa-geo.ts`):** validator menolak peta datar untuk kalimat pengukuran/dinamika, **DAN** menolak `params.pembanding` bila nama pembanding tidak diucapkan di narasi adegan itu.
4. **Kamera Gimbal Pro, Medan Bioma Nyata Bebas Tepi Kotak, & HUD Editorial (disetujui pemilik 2026-12-21, berlaku di SEMUA 7 kategori):**
   - `terbang-bumi` (`bumi.tsx` + `templat-bumi.tsx`) otomatis memakai **bioma alam asli** (`es`, `tropis`, `gunung`, `gurun`, `vulkanik`, `sejarah` via `deteksiBiomaMedan`, boleh diisi manual di `params.bioma`), melandaikan tepi medan & membentangkan laut penuh `14×` agar **garis potongan kotak persegi mustahil terlihat**, serta memakai kamera drone **Gimbal Pro** mengikuti koridor tanpa putar balik 180°. **Deteksi naskah garis panjang (`narasiButuhGarisRute` di `periksa-geo.ts` + `templat-bumi.tsx`):** garis cahaya `RuteMenyala` **DILARANG & OTOMATIS MATI** bila kalimat narasi adegan tidak membahas **jarak, rute, batas, jalur, terusan, jalan, lintasan, koridor, selat, sungai, atau pelayaran/penerbangan** (baik di `ek-flyover` yang selalu `tampilRute: false` maupun di `rt-terbang-rendah`).
   - `rute` (`templat-geo2.tsx`) otomatis **mengikuti pergerakan pesawat/ujung rute** secara mulus lalu *pull-out* menampilkan keseluruhan jalur.
   - `sutradara.tsx` & `panggung-bumi.tsx` memakai pustaka gerak **Gimbal Pro** (orbit lembut ±8°–12° terkunci di tengah subjek, tanpa `roll` miring/pusing & tanpa `whip` liar, ketajaman 4K-feel bebas `grain`/`dof` berlebih).
   - **Layar Bersih Tanpa Judul Header (`HUD_HEADER = false`, keputusan pemilik 2026-12-21, berlaku di semua 5 studio):** `HudData` (`hud-geo.tsx`) dimatikan permanen sehingga di area header atas layar **HANYA tampil logo brand `ainemo.store`** (tanpa judul/kicker/sub HUD kiri-atas). Angka pengukuran & nama lokasi tetap hadir secara alami di dalam dunia 3D (mistar ketinggian/kedalaman 3D, pin lokasi peta, bendera negara, dan garis bentang geodesik).

### Daftar 11 Andalan Dimensi Lintas-Kategori v7 (berlaku di SEMUA 7 kategori Geografi)

| andalan (`params.andalan`) | tag dimensi | templat | dikunci | wajib diisi | kapan dipakai & params penting |
|---|---|---|---|---|---|
| `dim-jarak-peta` Jarak penuh 1 frame di peta satelit | `[JARAK_PETA]` | `rute` | `{"tampilan":"peta","gaya":"putus","bingkaiPenuh":true,"warnaGaris":"#ff3b4e"}` | `titik` | **WAJIB** untuk jarak antar kota, negara, pulau, atau ujung-ke-ujung wilayah (Sabang–Merauke, London–Istanbul): titik awal (0) → akhir penuh dalam 1 frame (kamera mulus anti-patah) + garis **merah putus-putus mengalir** + pin merah-putih + `<LabelJarak3D>` lengket di tengah busur (`titik`, `nilai`, `satuan`: `"KM"`, `sorot` opsional) |
| `dim-kedalaman` Menyelam kedalaman 3D penuh | `[KEDALAMAN]` | `potongan-vertikal` | `{"mode":"kedalaman"}` | `nilai` | kedalaman laut, palung, bawah laut, danau dalam (`lokasi`, `nilai`, `satuan`: `"M"`/`"KM"`, `bioma`: `"laut"`\|`"es"`\|`"tropis"`, `jenisAir`) |
| `dim-jurang` Menukik jurang & ngarai 3D penuh | `[JURANG]` | `potongan-vertikal` | `{"mode":"jurang"}` | `nilai` | jurang, ngarai, palung gletser, tebing curam (`lokasi`, `nilai`, `satuan`, `bioma`: `"es"`\|`"gurun"`\|`"tropis"`\|`"vulkanik"`) |
| `dim-ketinggian` Pendakian gunung 3D dari dasar laut | `[KETINGGIAN]` | `potongan-vertikal` | `{"mode":"ketinggian"}` | `nilai` | ketinggian gunung, puncak, dataran tinggi (`lokasi`, `nilai`, `satuan`: `"M"`/`"MDPL"`, `bioma`: `"es"`\|`"gunung"`\|`"tropis"`\|`"vulkanik"`) |
| `dim-lempeng` Lanskap kupas lapisan & tektonik 3D | `[LAPISAN_LEMPENG]` | `potongan-vertikal` | `{"mode":"lempeng"}` | — | tebal es, beban es menekan kerak, danau bawah es, subduksi, tumbukan, patahan (`lokasi`, `jenisLempeng`: `"es"`\|`"beban-es"`\|`"danau-es"`\|`"subduksi"`\|`"tumbukan"`\|`"geser"`, `bioma`, `nilai`, `satuan`, `labelA`, `labelB`) |
| `dim-lebar` Pengukur lebar bentang alam 3D penuh | `[LEBAR]` | `ukur-bentang` | `{"mode":"lebar"}` | `nilai` | lebar sungai, selat, terusan, diameter kawah (`lokasi`, `nilai`, `satuan`, `jenisBentang`: `"sungai"`\|`"selat"`\|`"terusan"`\|`"kawah"`, `bioma`, `tepiKiri`, `tepiKanan`) |
| `dim-jarak` Panjang bentang alam fisik 3D | `[JARAK]` | `ukur-bentang` | `{"mode":"jarak"}` | `nilai` | **KHUSUS** panjang bentang alam fisik (pegunungan, zona retakan gunung api, panjang sungai, ngarai, terusan — DILARANG untuk jarak kota/negara, pakai `dim-jarak-peta`!) (`lokasi`, `nilai`, `satuan`, `jenisJarak`: `"pegunungan"`\|`"gunung-api"`\|`"retakan"`\|`"sungai"`, `bioma`, `dari`, `ke`) |
| `dim-luas` Sorot & ukur luas poligon asli di Bumi | `[LUAS]` | `banding-luas` | `{}` | `nilai` | luas benua/negara/pulau dari **poligon asli di Bumi nyata** (warna bersih tanpa garis putih) + sapuan luas & garis bentang (`negara`, `lokasi`, `nilai`, `satuan`, `bentangKm`, `bandingNegara` opsional jika disebut narasi) — juga boleh `ukuran-asli` / `peta-data` kelompok |
| `dim-arus` Arus laut, angin, & aliran di samudra penuh | `[ARUS_ALIRAN]` | `dinamika-peta` | `{"mode":"arus"}` | — | arus laut hangat/dingin, angin monsun, aliran sungai, jalur kapal (`lokasi`, `jenisArus`: `"hangat"`\|`"dingin"`\|`"angin"`\|`"kapal"`, `bioma`, `nilai`, `satuan`) |
| `dim-iklim` Lanskap suhu ekstrem & danau subglasial 3D | `[IKLIM_SUHU]` | `dinamika-peta` | `{"mode":"iklim"}` | — | danau cair bawah es, suhu ekstrem dingin/panas, curah hujan ekstrem (`lokasi`, `jenisIklim`: `"subglasial"`\|`"dingin"`\|`"panas"`\|`"hujan"`, `bioma`, `nilai`, `satuan`) |
| `dim-waktu` Transformasi bentang alam lintas waktu 3D | `[PERUBAHAN_WAKTU]` | `dinamika-peta` | `{"mode":"waktu"}` | — | daratan naik isostasi (`"angkat"`), danau menyusut (`"menyusut"`), pulau tenggelam (`"tenggelam"`), hutan berkurang (`"hutan"`), meluas (`"meluas"`) (`lokasi`, `jenisUbah`, `bioma`, `tahunAwal` opsional, `tahunAkhir` opsional, `nilai`, `satuan`, `persenUbah`) |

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
   - **globe mengisi ≥ 80 % tinggi layar** (bola 84–90 % tinggi, sisi kiri-kanan boleh terpotong), kecuali pembuka ≤ 2 dtk
     dan templat Mesin Langit `siang-malam` & `jejak-iss` (perlu ruang angkasa di sekitar Bumi; di-ACC pemilik 2026-12-22);
     globe maks. **25 %** durasi video; wilayah di globe harus muat di belahan depan (negara sangat lebar → peta);
   - peta datar: tepi peta/kutub/langit tidak boleh terlihat; wilayah harus muat di 9:16 (±60–70° bujur di dekat khatulistiwa);
   - templat yang sama maks. **2× berturut-turut**;
   - **angka HUD wajib sama dengan angka yang diucapkan** di adegan itu; mesin membuat hitungannya penuh TEPAT saat diucapkan.
   Kasus uji tetap: `npm run ainemo -- uji-pemeriksa` (wajib lulus setelah pemeriksa diubah).
3. ~~Kode adegan khusus DILARANG~~ → **Diperbarui VERSI 7 (2026-12-21):** adegan 3D kustom unik per topik **DIIZINKAN & DIANJURKAN** di `src/cinematic/pribadi/<slug>.tsx` selama ditandai `"andalan": "kustom"`, didaftarkan di `pribadi/index.tsx`, mematuhi standar visual Geografi Nyata (bebas kedip, tanpa header overlay), dan otomatis dihapus bersih oleh `clean <slug> --yes`. Kode khusus liar tanpa `"andalan": "kustom"` tetap ditolak `periksa-geo.ts`.
4. **Galeri uji manual** (`docs/galeri-geo`, `npm run ainemo -- galeri [--video]`, halaman `#/galeri`): alat uji regresi opsional
   (sejak 2026-12-20 Opsi 1 **dilepas dari gerbang `render`** agar alur render Geografi 100% seragam dengan 4 studio lainnya dan
   tidak menyela atau membatalkan render video). Tokoh skala tetap hanya untuk wilayah ≥ ±15 km.
5. **Storyboard 0 masalah & 0 kedip sebelum render penuh** (sejak 2026-12-20 berlaku seragam di semua 5 studio; untuk Studio Geografi AI langsung menjalankan `validate` → `storyboard` tanpa `still` terpisah agar hemat 50 % Fase 1). Hanya server studio (token pemilik) yang bisa menyetujui; AI berhenti setelah storyboard bersih. Bila **⚡ Auto-Pilot Langkah 3** aktif (bawaan aktif), studio otomatis menyetujui & langsung merender penuh + Self-Healing 3 lapis sampai video terbit; bila dimatikan, pemilik menekan **Setujui storyboard & render** di Langkah 3. Persetujuan berbasis isi hash (scene/caption/garam berubah → storyboard disetujui ulang; menjalankan ulang storyboard pada isi identik tidak lagi membatalkan persetujuan).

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
| `rt-terbang-rendah` Terbang rendah menyusuri jalur | `terbang-bumi` | angkasa | `{}` | `fokus`, `wilayah`, `rute` | satu jalur (terusan, selat, sungai, jalan, rute, batas): globe → tembus awan → terbang rendah di atas medan; garis rute menyala HANYA bila narasi membahas jarak/rute/batas/jalur/terusan/jalan (ditolak validator & otomatis mati bila narasi bukan rute) |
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
| `ek-flyover` Flyover medan ekstrem | `terbang-bumi` | angkasa | `{"relief":1.4,"tampilRute":false}` | `fokus`, `wilayah` | terbang drone bersih dari angkasa lalu meluncur rendah di atas tempat ekstrem (lembah, gurun, pegunungan, pesisir es) TANPA garis laser rute (opsional `rute` sebagai rel arah kamera) |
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


## Identitas studio
- **Fokus: bumi, peta, dan skala.** Setiap adegan berupa globe, peta dunia, peta negara berelief asli, rute, data per negara,
  atau perbandingan ukuran.
- **Tokoh utama HANYA untuk perbandingan skala** (keputusan pemilik 2026-12-16): `TokohUtama` boleh muncul hanya di templat
  `manekin-skala` (tokoh raksasa berjalan di atas negara). Tidak ada adegan aksi/cerita tokoh, tidak ada `Kapsul` tambahan.

## Kategori milik studio ini (pembeli hanya melihat kategori ini) — 7 kategori (6 kategori pemilik 2026-12-16 + Antariksa & Tata Surya 2026-12-22)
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
| Antariksa & Tata Surya | planet, orbit, Bulan, Matahari, galaksi, komet, satelit, skala kosmik (lihat "MESIN LANGIT") | `planet-dekat`, `deret-planet`, `orbit-tatasurya`, `zoom-kosmik` | kagum-ambient |

## LOOK A "SINEMATIK GELAP" — BAWAAN SELURUH STUDIO GEOGRAFI (ACC pemilik 2026-12-22, setelah uji video Rusia)
Kode: `engine/src/cinematic/look-geo.ts` (sakelar), dipasang di `AinemoVideo.tsx` untuk setiap kategori Geografi; proyek boleh
memilih tampilan lama dengan `"lookGeo": "standar"` di scene.json.
- Grading teal–oranye ala film, titik hitam pekat, vignette (`postfx.tsx`).
- Laut gelap bergradien kedalaman TANPA kontur/grid (`citra-bumi.ts`), laut globe ikut digelapkan (`bumi.tsx`).
- Warna negara TETAP & pekat per negara (`warnaTetap`: IDN/GRL emas, AFR magenta, RUS ungu, USA biru, BRA hijau, …) —
  adegan kustom WAJIB memakai `warnaTetap(a3)` supaya satu negara selalu satu warna di semua video.
- Label negara/HUD lebih besar (±1,6–1,7×) agar terbaca di HP; `dim-luas` memakai warna tetap negara + `params.tanpaUkur`
  untuk menyembunyikan angka bentang yang tidak diucapkan narasi.
- Subtitle Geografi: 50 px, huruf biasa (BUKAN kapital), garis tepi tebal, kata aktif disorot.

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
- **Aturan pemeriksa Mesin Langit (2026-12-22):** semua benda/negara/kota/kawah/komet/wahana yang tampil wajib disebut narasi; jarak/diameter/suhu benda langit dijawab `ant-*`; langit hitam berbintang bukan layar kosong; andalan baru wajib punya `menjawab` + uji narasi wajar (≥ 5 lolos, ≥ 3 ditolak) di `engine/scripts/lib/narasi-wajar.ts`.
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

### Uji peta (WAJIB sebelum memilih kategori / menerima judul)
Topik hanya milik studio ini bila **sebagian besar adegannya bisa diceritakan di atas peta, globe, rute, atau perbandingan
skala**. Kalau inti ceritanya mekanisme di dalam benda (cutaway), reaksi kimia, mikroba, tubuh manusia, atau rekonstruksi
bangunan/peristiwa, judul itu milik studio lain (Sains & Alam / Tubuh & Medis / Sejarah & Rekonstruksi di
Sinematik, atau Cara Kerja & Mekanisme di Bedah Mekanisme) — sebutkan di ringkasan, jangan dipaksakan.
Contoh lulus: zona waktu Rusia, Desa Baarle, Greenland vs Afrika, Terusan Panama, kepadatan Pulau Jawa, Pangea.
Contoh tidak lulus: geiser (cutaway), api biru Ijen (kimia), Danau Pink (mikroba), mengapung di Laut Mati (fisika + tokoh).
Pembeda dengan Sinematik "Sejarah & Rekonstruksi": cerita lewat perubahan peta → Sejarah di Peta; rekonstruksi kapal,
bangunan, atau kejadian → Sinematik.

## Fokus 7 Kategori (tanpa pilihan Format di UI Studio Geografi — keputusan pemilik 2026-12-21)
Khusus Studio **Geografi 3D Maps**, dropdown *Format* dan *Alur cerita* disembunyikan di halaman Proyek Baru agar fokus murni pada **7 Kategori Geografi** (bawaan otomatis `penjelasan` + `beneran`; studio lainnya selain Geografi 3D tetap memiliki pilihan Format). Semua peningkatan visual v6.1 (Gimbal Pro, Bioma Alam Asli, HUD Editorial, & 11 Andalan Dimensi) berlaku menyeluruh di seluruh 7 kategori.

## DNA sinematik modern (sama di kelima studio, pemilik 2026-12-16; pengecualian Explainer di CLAUDE.md; revisi 2026-12-20: tanpa efek salju/titik melayang)
Latar gelap bergradien bersih (tanpa titik bokeh/butiran debu melayang; bintang luar angkasa di belakang globe tetap), kamera selalu bergerak + getar genggam, depth of field, bloom, vignette, bingkai HUD tipis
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
- (Diperbarui VERSI 7, 2026-12-21) adegan 3D kustom sekali-pakai (`src/cinematic/pribadi/<slug>.tsx` dengan `"andalan": "kustom"`) diizinkan & otomatis dihapus saat `clean <slug> --yes`.
