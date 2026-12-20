---
name: geografi-3d-nyata
description: Skill & kitab penyutradaraan khusus Studio Geografi 3D Maps (Geografi v6 — "Perspektif Dunia Nyata 3D"). WAJIB dibaca dan diikuti setiap kali membangun naskah, catatan visual, storyboard, atau scene.json untuk proyek dengan `- Style video: geografi-3d`. Melarang keras objek pembanding asing otomatis (Burj Khalifa/Eiffel/Monas/Jet tanpa disebut naskah), kotak diorama mainan, lantai grid neon, dan balok angka abstrak; mewajibkan lanskap 3D penuh sampai cakrawala, poligon asli bumi, bioma sesuai lokasi, dan perspektif kamera sadar-fisika.
---

# Geografi 3D Nyata — Kitab Penyutradaraan Studio Geografi 3D (v6.1 · Semua 6 Kategori + Gimbal Pro)

Skill ini berlaku **WAJIB & PERMANEN** untuk setiap proyek `- Style video: geografi-3d` di **SELURUH 6 KATEGORI** (*Negara & Perbatasan Unik*, *Perbandingan Ukuran & Skala*, *Rute & Jalur Dunia*, *Peta Data & Statistik*, *Tempat Ekstrem & Flyover*, *Sejarah di Peta*) dan ketiga mesin AI (Claude, API KEY pribadi, Antigravity).

## 4 Aturan Emas (TIDAK BOLEH DILANGGAR DI SEMUA 6 KATEGORI)

1. **HARAM Benda Pembanding Asing yang Tidak Disebut Naskah.**
   - **DILARANG** memunculkan Burj Khalifa, Menara Eiffel, Monas, Titanic, Pesawat Jet, atau Gunung Everest sebagai pembanding otomatis jika kalimat narasi adegan itu **tidak secara eksplisit menyebutnya**.
   - Auto-Anchor dimatikan permanen di engine (`geo-skala.tsx`) dan dijaga validator (`periksa-geo.ts`). Isi `params.pembanding` **HANYA** bila narasi benar-benar membandingkannya secara eksplisit (mis. *"sedalam tiga kali tinggi Burj Khalifa"*).
2. **HARAM Kotak Diorama Mainan, Lantai Grid Neon, Tepi Medan Terpotong, & Balok Pink Bernomor.**
   - Setiap adegan dimensi (`potongan-vertikal`, `ukur-bentang`, `banding-luas`, `dinamika-peta`) dan flyover (`terbang-bumi`) **WAJIB** tampil sebagai **dunia 3D penuh sampai cakrawala** (*full-horizon seamless 3D*) atau **Bumi satelit & poligon asli** — tanpa garis potongan kotak persegi di laut/medan, tanpa lantai grid neon, tanpa balok angka 1–14.
3. **100% Bentuk Asli, Bioma Alam Asli, & Koordinat Nyata (Termasuk di `terbang-bumi`).**
   - Luas benua/negara/pulau WAJIB menggunakan **poligon asli dari Natural Earth (`negara-50m.json`/`negara-10m.json`) di atas Bumi foto satelit nyata (`BumiNyata`)** — menyorot wujud aslinya + garis batas pesisir + garis ukur geodesik (dan garis siluet pembanding asli bila membandingkan 2 wilayah).
   - Setiap medan 3D — **termasuk `terbang-bumi`** (`MedanEmas` → bioma otomatis via `deteksiBiomaMedan`) — WAJIB memakai **bioma yang cocok dengan lokasi aslinya** (`bioma`: `"es" | "gunung" | "tropis" | "gurun" | "vulkanik" | "sejarah" | "laut"`), sehingga Antartika/Kutub tampil putih salju & es biru, Amazon/Indonesia hijau tropis, Sahara/Suez pasir emas, dan Sejarah nuansa perkamen (BUKAN gurun cokelat paksa di seluruh dunia!).
4. **Kamera Gimbal Pro, Flyover Bersih Tanpa Garis Laser Asing, & Layar Bersih Tanpa Judul Header.**
   - Kamera di semua 6 kategori memakai standar **Gimbal Pro**: `terbang-bumi` meluncur mulus dari belakang-atas mengikuti arah koridor (tanpa putar balik 180°), `rute` mengikuti pesawat/ujung jalur lalu pull-out halus, dan orbit peta (`sutradara.tsx`) lembut ±8°–12° terkunci di tengah subjek tanpa memotong tepi area.
   - **Deteksi naskah garis panjang (`narasiButuhGarisRute` di `periksa-geo.ts` + `templat-bumi.tsx`):** garis cahaya panjang `RuteMenyala` **HANYA** boleh muncul bila kalimat narasi adegan benar-benar membahas **jarak, rute, batas, jalur, terusan, jalan, lintasan, koridor, selat, sungai, atau pelayaran/penerbangan**. Jika naskah tidak membahas salah satunya, validator (`periksa-geo.ts` aturan `2h`) **menolak keras** dan mesin `templat-bumi.tsx` **otomatis mematikan garis** agar flyover selalu 100% bersih seperti rekaman drone dokumenter.
   - **TANPA Judul Header Overlay (keputusan pemilik 2026-12-21, berlaku di SEMUA 5 studio):** `HUD_HEADER = false` di `hud-geo.tsx` (selaras dengan `TEKS_LAYAR = false` di `labels.tsx`) — di area header atas layar **HANYA logo `ainemo.store`**, tanpa judul/kicker/sub HUD kiri-atas yang mengganggu visual 3D. Informasi angka & nama tempat disampaikan secara natural lewat **label 3D di dalam dunia 3D** (mistar kedalaman/ketinggian `-1.500 M`, `4.700 M`, pin lokasi `VICTORIA LAND`, bendera negara, garis bentang `↔ ±4.500 KM`) dan subtitle.

---

## Panduan Standar Realistis untuk Semua 6 Kategori Geografi 3D

Studio Geografi 3D fokus murni pada **6 Kategori** (dropdown Format/Alur disembunyikan khusus di studio ini):

| Kategori | Ciri Visual & Andalan Utama | Standar Nyata v6.1 (Wajib) |
|---|---|---|
| **1. Negara & Perbatasan Unik** | `nb-menukik`, `nb-relief`, `nb-bertetangga`, `nb-garis` + `dim-*` | Relief DEM asli + garis batas 3D tajam + bendera negara + orbit Gimbal Pro lembut tanpa memotong wilayah tetangga |
| **2. Perbandingan Ukuran & Skala** | `dim-luas` (poligon asli A+B), `uk-seret-siluet`, `uk-globe-asli`, `uk-tokoh-skala`, `uk-luas-kelompok` | Poligon asli Natural Earth di atas Bumi 4K + garis bentang geodesik (`↔ ±X KM`) atau seret siluet Mercator bebas distorsi; nol balok pink & nol pembanding asing tak disebut |
| **3. Rute & Jalur Dunia** | `rt-terbang-rendah` (`terbang-bumi` bioma asli), `rt-rute-peta` (pelacak rute Gimbal Pro), `rt-rute-globe`, `dim-jarak`, `dim-arus` | Kamera drone mengikuti arah rute/pesawat real-time, lalu pull-out halus menampilkan keseluruhan jalur tanpa potongan tepi medan |
| **4. Peta Data & Statistik** | `dt-batang`, `dt-wilayah-warna`, `dt-sorot`, `dt-sebaran` + `dim-*` | Batang 3D tumbuh bersih di atas peta satelit gelap tajam (tanpa grain/blur berlebih) + angka HUD pas dengan ucapan narasi |
| **5. Tempat Ekstrem & Flyover** | `ek-flyover` (bioma asli, bersih tanpa garis laser rute), `ek-menukik`, `dim-kedalaman`, `dim-ketinggian`, `dim-jurang`, `dim-lempeng`, `dim-iklim`, `dim-waktu` | Flyover drone bersih sesuai bioma (`tampilRute: false`, nol garis rute asing) + 4 templat dimensi 3D penuh sampai cakrawala |
| **6. Sejarah di Peta** | `sj-wilayah`, `sj-globe`, `sj-ekspedisi` (pelacak rute), `dim-waktu`, `dim-luas` | Nuansa perkamen hangat sinematik + jalur ekspedisi terukur + perubahan wilayah lintas masa |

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
| `[JARAK]` | `dim-jarak` *(atau `rute` / `terbang-bumi`)* | `ukur-bentang` (`mode: "jarak"`) | **Terbang Menyusuri Topografi Nyata Bervariasi:** bukan lorong hijau kembar! Pilih `jenisJarak` sesuai fitur geografis: `"pegunungan"` (punggung gunung terjal panjang), `"gunung-api"` / `"retakan"` (zona retakan & deretan puncak gunung api aktif berpendar magma!), `"sungai"` (lembah sungai berkelok), atau `"lintasan"` (bentang alam sesuai bioma). Kamera terbang melaju sepanjang jalur saat garis ukur sian tergambar maju. | `lokasi`, `nilai`, `satuan`, `jenisJarak` (`"pegunungan"`\|`"gunung-api"`\|`"retakan"`\|`"sungai"`\|`"lintasan"`), `bioma`, `dari`, `ke`, `hud` |
| `[ARUS_ALIRAN]` | `dim-arus` | `dinamika-peta` (`mode: "arus"`) | **Arus & Angin di Atas Laut/Pesisir Penuh:** lautan luas & garis pantai penuh sampai cakrawala dengan pita arus hidrodinamis bercahaya yang mengalir halus (`hangat` oranye-emas / `dingin` sian / `angin` putih-biru / `kapal` jalur pelayaran). | `lokasi`, `jenisArus`, `bioma`, `nilai`, `satuan`, `hud` |
| `[IKLIM_SUHU]` | `dim-iklim` | `dinamika-peta` (`mode: "iklim"`) | **Fenomena Termal & Subglasial Penuh (Tanpa Termometer Plastik!):** lanskap ekstrem penuh sampai cakrawala — `jenisIklim: "subglasial"` (gua/lapisan es transparan di atas danau air cair biru bercahaya + pendaran panas bumi dari dasar seperti Danau Vostok), `"dingin"` (tundra/es berkabut dingin + riak kontur suhu), `"panas"` (gurun membara + kontur termal), atau `"hujan"` (lembah tropis + awan hujan berlapis). | `lokasi`, `jenisIklim` (`"subglasial"`\|`"dingin"`\|`"panas"`\|`"hujan"`), `bioma`, `nilai`, `satuan`, `hud` |
| `[PERUBAHAN_WAKTU]` | `dim-waktu` | `dinamika-peta` (`mode: "waktu"`) | **Transformasi Bentang Alam Penuh Lintas Waktu:** bukan lingkaran kuning abstrak! Pilih `jenisUbah`: `"angkat"` (lapisan es mencair lalu seluruh daratan batuan terangkat naik dari laut — *isostatic rebound*!), `"menyusut"` (air danau/laut surut ke dalam cekungan menyisakan garis pantai lama), `"tenggelam"` (air laut naik merendam pulau/pesisir), `"hutan"` (tutupan hutan berkurang), atau `"meluas"` (daratan/delta/es meluas). | `lokasi`, `jenisUbah` (`"angkat"`\|`"menyusut"`\|`"tenggelam"`\|`"hutan"`\|`"meluas"`), `bioma`, `tahunAwal`, `tahunAkhir`, `persenUbah`, `nilai`, `satuan`, `hud` |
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
1. **Jangan mengulang tampilan kembar:** Jika ada beberapa adegan `[JARAK]` atau `[KETINGGIAN]` dalam satu video, bedakan `jenisJarak` / `bioma` / selingi dengan `terbang-bumi` atau `potongan-vertikal` / `dinamika-peta` (validator tetap menolak templat sama > 2× berturut-turut).
2. **Zona aman 9:16:** HUD data berada di **22% atas layar**, subtitle kata-per-kata berada di **25% bawah layar** (`y` bawah). Semua label 3D, garis ukur, dan titik fokus utama **WAJIB berada di zona tengah (25%–72% tinggi layar)** agar tidak pernah bertabrakan dengan HUD maupun subtitle.
3. **Skala & Angka Akurat:**
   - Angka HUD **WAJIB** sama persis dengan angka yang diucapkan di adegan tersebut.
   - Jangan menulis `tahunAwal: 0, tahunAkhir: 10000` kalau narasinya tidak menyebut angka "sepuluh ribu tahun" (untuk pengangkatan daratan Antartika, pakai `jenisUbah: "angkat"`, `nilai: 1000`, `satuan: "M"` agar indikator menampilkan `0 M → +1.000 M` sesuai narasi!).
   - Untuk `[LUAS]` wilayah kutub seperti **Antartika**, selalu pakai `dim-luas` (`banding-luas` dengan `"negara": "Antartika"`) — JANGAN memaksa Antartika di peta datar Mercator yang merusak bentuk aslinya.
