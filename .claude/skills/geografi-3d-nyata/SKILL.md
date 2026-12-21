---
name: geografi-3d-nyata
description: Skill & kitab penyutradaraan khusus Studio Geografi 3D Maps (Geografi v7 — "Perspektif Dunia Nyata 3D, Gimbal Pro, & Arsitektur Hibrida Kustom per Topik"). WAJIB dibaca dan diikuti setiap kali membangun naskah, catatan visual, storyboard, atau scene.json untuk proyek dengan `- Style video: geografi-3d`. Melarang keras objek pembanding asing otomatis (Burj Khalifa/Eiffel/Monas/Jet tanpa disebut naskah), kotak diorama mainan, lantai grid neon, balok angka abstrak, dan pengulangan templat dimensi > 2×/video; mewajibkan adegan 3D kustom unik per topik di `pribadi/<slug>.tsx` (`andalan: "kustom"`), lanskap 3D penuh sampai cakrawala, poligon asli bumi, bioma sesuai lokasi, dan perspektif kamera sadar-fisika.
---

# Geografi 3D Nyata — Kitab Penyutradaraan Studio Geografi 3D (v7 · Semua 7 Kategori + Gimbal Pro + Hibrida Kustom per Topik)

Skill ini berlaku **WAJIB & PERMANEN** untuk setiap proyek `- Style video: geografi-3d` di **SELURUH 7 KATEGORI** (*Negara & Perbatasan Unik*, *Perbandingan Ukuran & Skala*, *Rute & Jalur Dunia*, *Peta Data & Statistik*, *Tempat Ekstrem & Flyover*, *Sejarah di Peta*, *Antariksa & Tata Surya*) dan ketiga mesin AI (Claude, API KEY pribadi, Antigravity).

## 7 Aturan Emas (TIDAK BOLEH DILANGGAR DI SEMUA 7 KATEGORI)

1. **HARAM Benda Pembanding Asing yang Tidak Disebut Naskah.**
   - **DILARANG** memunculkan Burj Khalifa, Menara Eiffel, Monas, Titanic, Pesawat Jet, atau Gunung Everest sebagai pembanding otomatis jika kalimat narasi adegan itu **tidak secara eksplisit menyebutnya**.
   - Auto-Anchor dimatikan permanen di engine (`geo-skala.tsx`) dan dijaga validator (`periksa-geo.ts`). Isi `params.pembanding` **HANYA** bila narasi benar-benar membandingkannya secara eksplisit (mis. *"sedalam tiga kali tinggi Burj Khalifa"*).
2. **HARAM Kotak Diorama Mainan, Lantai Grid Neon, Tepi Medan Terpotong, & Balok Pink Bernomor.**
   - Setiap adegan dimensi (`potongan-vertikal`, `ukur-bentang`, `banding-luas`, `dinamika-peta`) dan flyover (`terbang-bumi`) **WAJIB** tampil sebagai **dunia 3D penuh sampai cakrawala** (*full-horizon seamless 3D*) atau **Bumi satelit & poligon asli** — tanpa garis potongan kotak persegi di laut/medan, tanpa lantai grid neon, tanpa balok angka 1–14.
3. **100% Bentuk Asli, Bioma Alam Asli, & Koordinat Nyata (Termasuk di `terbang-bumi`).**
   - Luas benua/negara/pulau WAJIB menggunakan **poligon asli dari Natural Earth (`negara-50m.json`/`negara-10m.json`) di atas Bumi foto satelit nyata (`BumiNyata`)** — menyorot wujud aslinya + garis batas pesisir + garis ukur geodesik (dan garis siluet pembanding asli bila membandingkan 2 wilayah).
   - Setiap medan 3D — **termasuk `terbang-bumi`** (`MedanEmas` → bioma otomatis via `deteksiBiomaMedan`) — WAJIB memakai **bioma yang cocok dengan lokasi aslinya** (`bioma`: `"es" | "gunung" | "tropis" | "gurun" | "vulkanik" | "sejarah" | "laut"`), sehingga Antartika/Kutub tampil putih salju & es biru, Amazon/Indonesia hijau tropis, Sahara/Suez pasir emas, dan Sejarah nuansa perkamen (BUKAN gurun cokelat paksa di seluruh dunia!).
4. **Kamera Gimbal Pro, Flyover Bersih Tanpa Garis Laser Asing, & Layar Bersih Tanpa Judul Header.**
   - Kamera di semua 7 kategori memakai standar **Gimbal Pro**: `terbang-bumi` meluncur mulus dari belakang-atas mengikuti arah koridor (tanpa putar balik 180°), `rute` mengikuti pesawat/ujung jalur lalu pull-out halus, dan orbit peta (`sutradara.tsx`) lembut ±8°–12° terkunci di tengah subjek tanpa memotong tepi area.
   - **Deteksi naskah garis panjang (`narasiButuhGarisRute` di `periksa-geo.ts` + `templat-bumi.tsx`):** garis cahaya panjang `RuteMenyala` **HANYA** boleh muncul bila kalimat narasi adegan benar-benar membahas **jarak, rute, batas, jalur, terusan, jalan, lintasan, koridor, selat, sungai, atau pelayaran/penerbangan**. Jika naskah tidak membahas salah satunya, validator (`periksa-geo.ts` aturan `2h`) **menolak keras** dan mesin `templat-bumi.tsx` **otomatis mematikan garis** agar flyover selalu 100% bersih seperti rekaman drone dokumenter.
   - **TANPA Judul Header Overlay (keputusan pemilik 2026-12-21, berlaku di SEMUA 5 studio):** `HUD_HEADER = false` di `hud-geo.tsx` (selaras dengan `TEKS_LAYAR = false` di `labels.tsx`) — di area header atas layar **HANYA logo `ainemo.store`**, tanpa judul/kicker/sub HUD kiri-atas yang mengganggu visual 3D. Informasi angka & nama tempat disampaikan secara natural lewat **label 3D di dalam dunia 3D** (mistar kedalaman/ketinggian `-1.500 M`, `4.700 M`, pin lokasi `VICTORIA LAND`, bendera negara, garis bentang `↔ ±4.500 KM`) dan subtitle.
5. **Arsitektur Hibrida Kustom per Topik & Anti-Monoton Maks. 2× per Dimensi (v7, keputusan pemilik 2026-12-21):**
   - **Setiap video WAJIB terasa baru & khas topiknya — DILARANG terlihat seperti cetakan templat yang sama dari video sebelumnya!**
   - **Batas keras anti-monoton (`MAKS_DIMENSI_PER_VIDEO = 2` di `periksa-geo.ts`):** satu mode templat dimensi (`potongan-vertikal:kedalaman`, `potongan-vertikal:jurang`, `ukur-bentang:jarak`, `dinamika-peta:waktu`, dll.) **MAKSIMAL dipakai 2× dalam 1 video** (ditolak validator jika ≥ 3×!).
   - **Adegan 3D Kustom Unik per Topik (`andalan: "kustom"`):** untuk momen hero atau fenomena spesifik narasi (mis. Bumi dikuras habis, Paparan Sunda menyatukan Sumatra–Jawa–Kalimantan–Asia, Punggung Tengah Samudra 65.000 km melingkari planet, Gunung Everest 3D berdiri di dasar Palung Mariana, perbandingan dua palung berdampingan), AI **WAJIB & DIANJURKAN** membangun adegan 3D kustom sekali-pakai di `engine/src/cinematic/pribadi/<slug>.tsx`, mendaftarkannya di `engine/src/cinematic/pribadi/index.tsx` (`PRIVATE_SCENES`), dan menandainya `"params": { "andalan": "kustom" }` di `scene.json`.
   - **Tanpa daur ulang lintas video:** begitu video final dan pemilik membersihkan proyek (`npm run ainemo -- clean <slug> --yes`), mesin otomatis menghapus `pribadi/<slug>.tsx` dan melepas pendaftarannya dari `pribadi/index.tsx` di **semua 5 studio**, sehingga nol adegan lama yang tersisa atau didaur ulang ke topik baru.
6. **Anotasi Layar-Kunci 90° (`Pelat3D` & `MistarVertikal3D`) & Kamus Visual Realita 3D (`kamus-visual-nyata.ts`, keputusan pemilik 2026-12-21):**
   - **Label 3D Ramping, Bebas Terpotong, & Anti-Tertutup Tebing (`Pelat3D`, `PELAT_TERKUNCI_LAYAR = true`):** semua pelat label keterangan di `geo-skala.tsx` dikunci ukuran layarnya secara konstan (tidak membesar saat kamera zoom-in, tidak meluber melewati tepi 9:16), terkunci di zona aman tengah-atas (`6%–94%` lebar, `14%–69%` tinggi — selalu di atas subtitle & otomatis bergeser ke kiri saat ada mistar kanan), dilengkapi anti-tumpuk deterministik, dan memakai `depthTest: false` sehingga **mustahil tertutup tebing batu atau kabut**.
   - **Mistar Kedalaman / Ketinggian Wajib Tegak Lurus 90° (`MistarVertikal3D`, `MISTAR_TEGAK_90 = true`):** batang dan skala angka mistar kedalaman/ketinggian selalu dikunci sejajar bidang kamera di sisi kanan aman (`16%–69%` tinggi, utuh di atas subtitle, `depthTest: false`), sehingga **mustahil miring oleh sudut pandang kamera menunduk maupun tertelan dinding jurang**.
    - **Kamus Visual Realita 3D Permanen (`engine/src/scene/kamus-visual-nyata.ts`, 26 aturan):** setiap kata benda & kata kerja geografis di narasi WAJIB diwujudkan sebagai **bentuk 3D alam nyata** (bukan simbol abstrak!). Contoh wajib:
      - `jarak antar kota / antar negara / antar pulau / Sabang–Merauke / London–Istanbul` → **peta satelit Bumi nyata (`dim-jarak-peta` / `rute` tampilan peta) + garis busur geodesik + pin kota + pelat jarak layar-kunci (`↔ 2.500 KM`)** — **HARAM memakai gunung prosedural `dim-jarak`** (ditolak keras `periksa-geo.ts` aturan `2i`!).
      - `pegunungan / punggung samudra + nongol / muncul / berderet` → **deretan pegunungan batu 3D bergerigi nyata yang menyembul keluar dari air surut** (`<PegununganBawahLaut3D>` di `geo-skala.tsx`) — **HARAM diwakili pipa/garis kuning `TubeGeometry` abstrak** (ditolak validator `validate.ts`!).
      - `air surut / dikeringkan / mengering` → permukaan air semi-transparan benar-benar turun menyibak dasar laut/batuan/daratan di bawahnya.
      - `palung / jurang / lembah curam` → ngarai 3D terjal penuh sampai cakrawala dengan dinding batu gelap + mistar kedalaman tegak lurus 90°.
      - `lempeng / subduksi / tumbukan / patahan` → kerak samudra & busur gunung api 3D terpahat realistis (bukan kotak datar kartun).
      - `paparan benua / menyatu / jembatan darat` → poligon daratan asli + dataran dangkal kehijauan muncul menyatukan pulau-pulau saat air laut turun.
      - `genangan terakhir / sisa air` → sisa air biru menyusut hanya di celah palung terdalam di tengah benua dasar laut kering.
7. **0 Garis Putih pada Negara 3D Berwarna (`GARIS_PUTIH_NEGARA = false`) & Pemisahan Jarak Peta vs Jarak Medan (keputusan pemilik 2026-12-21):**
   - **Negara 3D Berwarna 100% Bebas Garis Putih:** seluruh negara yang diwarnai atau diekstrusi 3D di peta/globe (`PetaSatelit`, `GlobeFoto`, `UkuranAsliNegara`, `PetaData`, `BandingLuas`, maupun adegan kustom di `pribadi/<slug>.tsx`) **WAJIB** memakai material 2-nada `bahanNegara3D(warnaHex)` (atas cerah padat + dinding samping ~38% lebih gelap agar volume 3D tegas alami) dengan **0 garis putih `<lineSegments>` / stroke putih** di pinggir negara (ditolak validator `validate.ts` jika ada di kode kustom!). Garis batas negara latar di peta satelit memakai warna gelap tipis transparan (`#081726`, opacity 0,22), dan bekas tempat asal `UkuranAsliNegara` memakai siluet pipih transparan sewarna (~26%).
   - **Jarak Antar Kota/Negara WAJIB Penuh 1 Frame di Peta Satelit Nyata (`dim-jarak-peta`, `JARAK_BINGKAI_PENUH = true`):** gunakan `dim-jarak-peta` (`templat: "rute"`, `tampilan: "peta"`, `bingkaiPenuh: true`, `warnaGaris: "#ff3b4e"`, isi `titik`, `nilai`, `satuan`) untuk jarak antar kota/negara/pulau/ujung-ke-ujung wilayah. **Aturan keras:** (1) titik awal (0) sampai titik akhir **WAJIB terlihat penuh dalam 1 frame layar dari detik awal sampai akhir** (tidak boleh terpotong keluar layar!); (2) garis pengukur memakai **merah terang putus-putus mengalir (`#ff3b4e`)** + pin merah-putih & label kota awal–akhir jelas; (3) lencana angka jarak memakai `<LabelJarak3D>` yang **menempel lengket tepat di tengah busur jarak** (tidak boleh melayang menjauh / berubah-ubah letak); (4) kamera **100% kontinu halus anti-patah** (dijaga otomatis oleh `periksaLonjakanKamera` di `PengawasGeo` & `PanggungAlam`). `dim-jarak` (`ukur-bentang`) **KHUSUS** panjang bentang alam fisik (pegunungan, sungai, zona retakan, ngarai, terusan, selat).

---

## Panduan Standar Realistis untuk Semua 7 Kategori Geografi 3D

Studio Geografi 3D fokus murni pada **7 Kategori** (dropdown Format/Alur disembunyikan khusus di studio ini):

| Kategori | Ciri Visual & Andalan Utama | Standar Nyata v6.1 (Wajib) |
|---|---|---|
| **1. Negara & Perbatasan Unik** | `nb-menukik`, `nb-relief`, `nb-bertetangga`, `nb-garis` + `dim-*` | Relief DEM asli + garis batas 3D tajam + bendera negara + orbit Gimbal Pro lembut tanpa memotong wilayah tetangga |
| **2. Perbandingan Ukuran & Skala** | `dim-luas` (poligon asli A+B), `uk-seret-siluet`, `uk-globe-asli`, `uk-tokoh-skala`, `uk-luas-kelompok` | Poligon asli Natural Earth di atas Bumi 4K + garis bentang geodesik (`↔ ±X KM`) atau seret siluet Mercator bebas distorsi; nol balok pink & nol pembanding asing tak disebut |
| **3. Rute & Jalur Dunia** | `rt-terbang-rendah` (`terbang-bumi` bioma asli), `rt-rute-peta` (pelacak rute Gimbal Pro), `rt-rute-globe`, `dim-jarak`, `dim-arus` | Kamera drone mengikuti arah rute/pesawat real-time, lalu pull-out halus menampilkan keseluruhan jalur tanpa potongan tepi medan |
| **4. Peta Data & Statistik** | `dt-batang`, `dt-wilayah-warna`, `dt-sorot`, `dt-sebaran` + `dim-*` | Batang 3D tumbuh bersih di atas peta satelit gelap tajam (tanpa grain/blur berlebih) + angka HUD pas dengan ucapan narasi |
| **5. Tempat Ekstrem & Flyover** | `ek-flyover` (bioma asli, bersih tanpa garis laser rute), `ek-menukik`, `dim-kedalaman`, `dim-ketinggian`, `dim-jurang`, `dim-lempeng`, `dim-iklim`, `dim-waktu` | Flyover drone bersih sesuai bioma (`tampilRute: false`, nol garis rute asing) + 4 templat dimensi 3D penuh sampai cakrawala |
| **6. Sejarah di Peta** | `sj-wilayah`, `sj-globe`, `sj-ekspedisi` (pelacak rute), `dim-waktu`, `dim-luas` | Nuansa perkamen hangat sinematik + jalur ekspedisi terukur + perubahan wilayah lintas masa |
| **7. Antariksa & Tata Surya** | 15 andalan `ant-*` (Mesin Langit: planet, orbit, gerhana, siang–malam, musim, fase Bulan, ISS, Mars, kawah, komet, wahana) | Tekstur NASA + posisi benda langit asli; SETIAP benda/negara/kota/kawah/komet/wahana yang tampil wajib disebut narasi; jarak/diameter/suhu benda langit dijawab `ant-*`, bukan `dim-*`; luas negara vs planet wajib `tempel` |

---

## Matriks 12 Dimensi Geografi → Perspektif Dunia Nyata 3D

Setiap kalimat di `## Catatan visual` WAJIB diberi 1 tag dimensi sebelum menulis `scene.json`:

| Tag Dimensi | Andalan (`params.andalan`) | Templat | Perspektif Dunia Nyata 3D yang Tampil | Param Kunci yang Wajib Diperhatikan |
|---|---|---|---|---|
| `[LUAS]` | `dim-luas` *(atau `ukuran-asli` / `uk-globe-asli`)* | `banding-luas` | **Gabungan Sorot + Garis di Bumi Asli:** poligon asli wilayah disorot menyala di atas Bumi satelit 3D (kutub seperti Antartika dibidik penuh dari Kutub Selatan, bebas distorsi Mercator), dikelilingi **garis batas pesisir bercahaya + sapuan luas + garis ukur bentang melintang**. Bila membandingkan 2 wilayah (`bandingNegara`), **garis siluet asli pembanding** diletakkan di atasnya tanpa distorsi bola. **0 balok pink.** | `negara` (nama negara/benua asli, mis. `"Antartika"`, `"Indonesia"`, `"Australia"`), `lokasi`, `nilai`, `satuan`, `bentangKm` (opsional diameter/bentang km untuk garis ukur), `bandingNegara` (opsional, HANYA jika disebut di narasi), `hud` |
| `[KEDALAMAN]` | `dim-kedalaman` | `potongan-vertikal` (`mode: "kedalaman"`) | **Menyelam Penuh ke Lautan 3D (*Full-Screen Underwater Dive*):** mulai di atas permukaan laut 3D luas sampai cakrawala (dengan bongkahan es mengapung bila `bioma: "es"`), lalu kamera **menyelam menembus permukaan air** turun melewati berkas cahaya matahari (*god rays*) → zona biru tua → dasar laut/palung 3D berbatu luas dengan garis kontur batimetri & indikator kedalaman bersih di tepi kanan. | `lokasi`, `nilai`, `satuan` (`"M"`/`"KM"`), `bioma` (`"es"`/`"laut"`/`"tropis"`), `jenisAir` (`"palung"`\|`"laut"`\|`"danau"`\|`"sungai"`), `hud` *(jangan isi `pembanding` kecuali disebut naskah!)* |
| `[KETINGGIAN]` | `dim-ketinggian` | `potongan-vertikal` (`mode: "ketinggian"`) | **Pendakian Gunung 3D Skala Nyata dari Permukaan Laut:** pegunungan 3D luas sampai cakrawala yang menjulang langsung dari permukaan laut/es (`0 M`) di kaki gunung. Kamera mulai rendah (*low-angle*) menengadah dari permukaan laut, lalu **naik menyusuri lereng terjal menembus lapisan awan atmosfer tipis berlapis** (bukan bola putih!) sampai puncak dengan garis kontur elevasi halus. | `lokasi`, `nilai`, `satuan` (`"M"`/`"MDPL"`), `bioma` (`"es"`/`"gunung"`/`"tropis"`/`"vulkanik"`/`"gurun"`), `hud` *(tanpa `pembanding` kecuali disebut naskah!)* |
| `[JURANG]` | `dim-jurang` | `potongan-vertikal` (`mode: "jurang"`) | **Menukik Masuk ke Jurang 3D Luas (*First-Person Canyon Plunge*):** lanskap tebing batu/es penuh sampai cakrawala memenuhi kiri & kanan layar. Kamera meluncur dari bibir tebing lalu **menukik turun di antara dinding jurang curam** menuju dasar terdalam yang berkabut dengan indikator kedalaman di dinding tebing. | `lokasi`, `nilai`, `satuan`, `bioma` (`"es"` untuk Gletser Denman, `"gurun"` untuk Grand Canyon, `"tropis"`, `"vulkanik"`), `hud` |
| `[LAPISAN_LEMPENG]` | `dim-lempeng` | `potongan-vertikal` (`mode: "lempeng"`) | **Lanskap Kupas Lapisan & Tektonik Penuh:** hamparan daratan/samudra/lapisan es penuh sampai cakrawala dengan kupasan geologis depan yang menyatu ke bentang alam: `jenisLempeng: "es"` (lapisan es glasial semi-transparan di atas pegunungan batuan asli yang menunjukkan ketebalan es atau tekanan beban es ke kerak), `"subduksi"`, `"tumbukan"`, `"geser"`, atau `"danau-es"` (danau cair di bawah es). | `lokasi`, `jenisLempeng` (`"es"`\|`"beban-es"`\|`"danau-es"`\|`"subduksi"`\|`"tumbukan"`\|`"geser"`), `bioma`, `nilai`, `satuan`, `labelA`, `labelB`, `hud` |
| `[LEBAR]` | `dim-lebar` | `ukur-bentang` (`mode: "lebar"`) | **Lanskap Bentang Lintas-Tepi Penuh:** sungai, selat, terusan, atau kawah penuh sampai cakrawala sesuai bioma (`tropis`/`gurun`/`es`/`vulkanik`), dengan garis dimensi geodesik bercahaya melintang tepi-ke-tepi & kamera menyapu penuh dari tepi kiri ke kanan lalu pull-out. | `lokasi`, `nilai`, `satuan`, `jenisBentang` (`"sungai"`\|`"selat"`\|`"terusan"`\|`"kawah"`), `bioma`, `tepiKiri`, `tepiKanan`, `hud` |
| `[JARAK_PETA]` | `dim-jarak-peta` *(atau `rt-rute-globe`)* | `rute` (`tampilan: "peta"`, `bingkaiPenuh: true`) | **Jarak Penuh 1 Frame Antar Kota / Negara / Pulau di Peta Satelit Nyata:** titik awal (0) sampai titik akhir **terlihat penuh dalam 1 frame dari awal sampai akhir** (kamera mulus 1 arah anti-patah), garis **MERAH putus-putus mengalir (`#ff3b4e`)**, pin & label kota merah-putih di kedua ujung, dan lencana `<LabelJarak3D>` menempel lengket tepat di tengah busur (`↔ 2.500 KM`, `↔ 5.200 KM`). **HARAM** memakai gunung prosedural `dim-jarak` atau memotong ujung awal/akhir! | `titik` (nama kota/negara atau `[{lat,lon,nama}]`), `nilai`, `satuan` (`"KM"`), `sorot` (opsional, HANYA jika disebut narasi) |
| `[JARAK]` | `dim-jarak` *(KHUSUS fitur alam fisik)* | `ukur-bentang` (`mode: "jarak"`) | **Terbang Menyusuri Bentang Alam Fisik 3D (KHUSUS Pegunungan/Sungai/Retakan/Terusan):** pilih `jenisJarak` sesuai fitur fisik: `"pegunungan"` (punggung gunung terjal panjang), `"gunung-api"` / `"retakan"` (zona retakan & deretan kaldera magma), `"sungai"` (lembah sungai berkelok). **DILARANG untuk jarak antar kota/negara** — pakai `dim-jarak-peta`! | `lokasi`, `nilai`, `satuan`, `jenisJarak` (`"pegunungan"`\|`"gunung-api"`\|`"retakan"`\|`"sungai"`), `bioma`, `dari`, `ke` |
| `[ARUS_ALIRAN]` | `dim-arus` | `dinamika-peta` (`mode: "arus"`) | **Arus & Angin di Atas Laut/Pesisir Penuh:** lautan luas & garis pantai penuh sampai cakrawala dengan pita arus hidrodinamis bercahaya yang mengalir halus (`hangat` oranye-emas / `dingin` sian / `angin` putih-biru / `kapal` jalur pelayaran). | `lokasi`, `jenisArus`, `bioma`, `nilai`, `satuan`, `hud` |
| `[IKLIM_SUHU]` | `dim-iklim` | `dinamika-peta` (`mode: "iklim"`) | **Fenomena Termal & Subglasial Penuh (Tanpa Termometer Plastik!):** lanskap ekstrem penuh sampai cakrawala — `jenisIklim: "subglasial"` (gua/lapisan es transparan di atas danau air cair biru bercahaya + pendaran panas bumi dari dasar seperti Danau Vostok), `"dingin"` (tundra/es berkabut dingin + riak kontur suhu), `"panas"` (gurun membara + kontur termal), atau `"hujan"` (lembah tropis + awan hujan berlapis). | `lokasi`, `jenisIklim` (`"subglasial"`\|`"dingin"`\|`"panas"`\|`"hujan"`), `bioma`, `nilai`, `satuan`, `hud` |
| `[PERUBAHAN_WAKTU]` | `dim-waktu` | `dinamika-peta` (`mode: "waktu"`) | **Transformasi Bentang Alam Penuh Lintas Waktu:** bukan lingkaran kuning abstrak! Pilih `jenisUbah`: `"angkat"` (lapisan es mencair lalu seluruh daratan batuan terangkat naik dari laut — *isostatic rebound*!), `"menyusut"` (air danau/laut surut ke dalam cekungan menyisakan garis pantai lama), `"tenggelam"` (air laut naik merendam pulau/pesisir), `"hutan"` (tutupan hutan berkurang), atau `"meluas"` (daratan/delta/es meluas). `tahunAwal`/`tahunAkhir` **opsional** — HANYA isi bila narasi benar-benar menyebut tahun (nol default paksa `1960 → 2024`). | `lokasi`, `jenisUbah` (`"angkat"`\|`"menyusut"`\|`"tenggelam"`\|`"hutan"`\|`"meluas"`), `bioma`, `tahunAwal` (opsional), `tahunAkhir` (opsional), `persenUbah`, `nilai`, `satuan`, `hud` |
| `[LETAK]` | `ek-flyover`, `ek-menukik`, `nb-menukik`, `nb-relief`, `uk-globe-asli`, dll. | `terbang-bumi`, `zoom-angkasa`, `peta-negara`, `peta-dunia`, `globe` | **Bumi Foto Satelit NASA + Relief DEM Asli:** menukik dari globe menembus awan ke medan asli lokasi tersebut. | Koordinat `fokus`, `wilayah`, `rute`, `titik`, `negara` wajib akurat & disebut di narasi |
| `[DATA]` | `dt-batang`, `dt-wilayah-warna`, `dt-sorot`, `dt-sebaran`, `uk-luas-kelompok` | `peta-data`, `peta-dunia`, `peta-negara` | **Data di Atas Peta Satelit Nyata:** warna kontras per negara/kelompok + bendera + angka HUD tepat saat diucapkan. | Semua negara yang tampil wajib disebut di narasi |

---

## Panduan Bioma Otomatis (Untuk Semua Topik Geografi Dunia)

Selalu isi `"bioma"` pada adegan dimensi agar nuansa alam konsisten dengan geografi aslinya:
- `"es"` → Antartika, Kutub Utara, Greenland, Siberia, Gletser, Himalaya puncak, Pegunungan Alpen bersalju.
- `"gunung"` → Pegunungan non-kutub (Jayawijaya, Andes, Rocky, Everest kaki-ke-puncak).
- `"tropis"` → Indonesia, Amazon, Kalimantan, Papua, Kongo, sungai & pulau tropis.
- `"gurun"` → Grand Canyon, Sahara, Terusan Suez, Timur Tengah, Atacama, Australia pedalaman.
- `"vulkanik"` → Cincin Api Pasifik, zona retakan gunung berapi, Islandia, Krakatau, Hawaii, zona subduksi.
- `"laut"` → Samudra lepas, Palung Mariana, Laut Banda, Segitiga Bermuda, arus laut global.

## Aturan Anti-Monoton & Zona Aman Subtitle
1. **Maksimal 2× per templat dimensi & bangun adegan 3D kustom untuk adegan hero:** Satu mode templat dimensi (`potongan-vertikal:kedalaman`, `potongan-vertikal:jurang`, `ukur-bentang:jarak`, dll.) **WAJIB ≤ 2× per video** (`MAKS_DIMENSI_PER_VIDEO = 2` di `periksa-geo.ts`). Jika topik membahas banyak lokasi atau fenomena unik (mis. 4 palung laut berbeda, Gunung Everest di dasar Palung Mariana, Paparan Sunda menyatu, samudra Bumi mengering), bangun **adegan 3D kustom sekali-pakai** di `pribadi/<slug>.tsx` (`"andalan": "kustom"`) + selingi dengan flyover DEM asli (`terbang-bumi`) agar setiap adegan punya bentuk visual baru yang benar-benar khas narasinya!
2. **Zona aman 9:16:** Area header atas hanya memuat logo `ainemo.store` (`HUD_HEADER = false`), subtitle kata-per-kata berada di **25% bawah layar**. Semua label 3D (`Pelat3D`, `MistarVertikal3D`), garis ukur, dan titik fokus utama **WAJIB berada di zona aman tengah (18%–72% tinggi layar, 8%–92% lebar layar)** agar tidak pernah terpotong tepi 9:16 maupun bertabrakan dengan subtitle.
3. **Skala & Angka Akurat:**
   - Angka yang tampil di label 3D (`Pelat3D`, `MistarVertikal3D`) **WAJIB** sama persis dengan angka yang diucapkan di adegan tersebut.
   - Jangan mengisi `tahunAwal`/`tahunAkhir` di `dim-waktu` kalau narasinya tidak menyebut tahun (untuk pengangkatan daratan Antartika, pakai `jenisUbah: "angkat"`, `nilai: 1000`, `satuan: "M"` agar indikator menampilkan `0 M → +1.000 M` sesuai narasi!).
   - Untuk `[LUAS]` wilayah kutub seperti **Antartika**, selalu pakai `dim-luas` (`banding-luas` dengan `"negara": "Antartika"`) — JANGAN memaksa Antartika di peta datar Mercator yang merusak bentuk aslinya.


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
