# Style video: Sinematik · Kapsul (id tetap `sinematik-manekin`)

Style bawaan channel ainemo (sejak 2026-12-12, karakter manekin sejak 2026-12-13). Dipakai bila proyek mencatat
`- Style video: sinematik-manekin` di kepala script.md (atau tidak mencatat style apa pun).
Aturan umum (bahasa, hook, kategori, spesifikasi, teknis, audio, pembersihan, lisensi) tetap dari `CLAUDE.md`.
Panduan teknis lengkap style ini: `.claude/skills/ainemo/references/sinematik.md` (wajib dibaca sebelum storyboard).

## Pabrik Adegan: gerak dasar & kartu foto (pemilik 2026-12-19 — CLAUDE.md cara kerja no. 12, WAJIB dibaca)
Adegan WAJIB menggambarkan isi naskah secara nyata: tokoh melakukan aksi yang disebut, memakai benda yang disebut.
**Gerak apa saja dirakit dari gerak dasar** lewat templat `manekin-aksi` mode rakit (`params.langkah`), tanpa kode adegan baru:
```json
{ "cinematic": "manekin-aksi", "params": {
  "dasar": "duduk",                        // duduk (kursi + meja makan otomatis) | berdiri
  "latar": "rumah",                        // rumah | dapur | lorong | studio
  "kamera": "dekat",                       // dekat (kepala + tangan + meja) | lebar | samping | depan
  "meja": true,
  "benda": [                               // ruang tokoh: +z depan, +x KIRI tokoh, meja h 0,74 m
    { "id": "piring", "jenis": "piring", "pos": [0, 0.74, 0.42] },
    { "id": "sendok", "jenis": "sendok", "pos": [-0.14, 0.743, 0.36] },
    { "id": "nasgor", "jenis": "foto", "src": "aset/nasi-goreng.png", "pos": [0.15, 0.74, 0.45], "lebar": 0.2 } ],
  "langkah": [                             // mulai = detik sejak awal adegan; tangan l/r (bawaan r)
    { "gerak": "ambil", "mulai": 0.4, "tangan": "r", "benda": "sendok", "ke": "sendok" },
    { "gerak": "raih", "mulai": 1.5, "tangan": "r", "sasaran": [0, 0.775, 0.42] },
    { "gerak": "suap", "mulai": 2.5, "tangan": "r" },
    { "gerak": "kunyah", "mulai": 4.0 } ] } }
```
- Gerak dasar: `raih` (sentuh), `ambil` (raih + genggam), `letakkan`, `lepas`, `suap` (tangan/benda ke mulut, mulut membuka),
  `kunyah`, `minum` (butuh benda), `tuang` (butuh benda, `sasaran` = mulut wadah), `tekan`, `putar` (`ke` panel → kenop ikut
  berputar), `lempar` (butuh benda), `lambai`, `tunjuk`, `angguk`, `lihat`, `turun` (tangan kembali istirahat).
  Rakit aksi baru dari gerak ini: makan = ambil sendok → raih piring → suap → kunyah; merokok = ambil rokok → suap → turun;
  minum obat = ambil obat → suap → ambil gelas → minum.
- Benda prosedural: `piring` (butir nasi asli), `sendok` (terisi nasi otomatis setelah menyentuh piring), `gelas`, `botol`,
  `bola`, `panel` (tombol & kenop), `wadah` (kotak nasi sisa berembun, bisa diambil), `microwave` (`"nyala": <detik>` = lampu,
  layar & piring putar menyala; tombol di sisi +x/kiri tokoh). **Benda lain apa pun = `foto`** (lapis 3, jaring pengaman): jalankan dulu
  `npm run ainemo -- cari-foto <slug> "<benda dalam bahasa Inggris>" --nama <nama>` → foto CC0/CC BY dari Openverse /
  Wikimedia, latar dipotong otomatis, kredit masuk paket unggah. Validator menolak foto yang belum diunduh.
- Pembuka video = dunia nyata topik (tokoh melakukan aksi judulnya), BUKAN tokoh berdiri diam.
- **Bunyi aksi otomatis** (2026-12-19): setiap langkah rakit berbunyi sendiri di detik sentuhannya (lihat CLAUDE.md Audio →
  SFX mengikuti isi naskah). AI TIDAK perlu menulis SFX untuk aksi; cukup tulis langkah & benda dengan benar.
- **KUNCI PULANG KE ISTIRAHAT (pemilik 2026-12-19, permanen, tidak bisa dimatikan):** setelah aksi selesai, tangan WAJIB kembali
  ke posisi sebelum aksi (paha saat duduk, tergantung saat berdiri) — DILARANG tangan tertinggal di piring, gelas, tombol, atau
  benda lain. Engine memasangnya otomatis (`lengkapiPulang`, `engine/src/cinematic/gerak/daftar-gerak.ts`): (1) akhir rantai
  aksi tiap tangan → benda yang masih dipegang diletakkan kembali ke tempat asalnya, lalu `turun`; (2) tangan kosong yang diam
  di luar istirahat > 1 dtk sebelum gerak berikutnya → `turun` dulu. Validator MENOLAK adegan yang berakhir sebelum tangan
  pulang ("kunci pulang"). AI boleh menulis `letakkan`/`turun` sendiri; yang tidak ditulis dilengkapi engine. Sisakan ±1,7 dtk
  di akhir adegan untuk pulang (letakkan 0,95 + turun 0,7).

## Gaya visual: SINEMATIK
Pemilik channel menetapkan gaya video *Bahaya Merokok* sebagai standar semua topik: subjek literal 3D realistis-modern,
latar gelap tenang (gradien + grid pemindai, bersih tanpa efek salju/titik bokeh melayang), kamera selalu bergerak; di layar hanya logo + subtitle. Panduan lengkap:
`.claude/skills/ainemo/references/sinematik.md`. Palet per kategori ada di sana. Tabel gaya lama di bawah hanya
dipakai bila pengguna memintanya secara eksplisit.

## Standar karakter & mode adegan (disetujui pemilik 2026-12-13, video "Cara Bertahan di Ruangan Penuh Asap"; berlaku semua topik)
- **[DIGANTI 2026-12-16] Karakter utama kini = tokoh utama kapsul `TokohUtama`, bukan manekin** (lihat bagian "Karakter 3D" di bawah). Catatan lama: (`Mannequin`, `engine/src/cinematic/manekin.tsx`): ruas kaku + sendi bola, tangan
  dayung tanpa jari, warna kayu (beda dari elemen teal). Renderpeople (`human.tsx`) TIDAK dipakai lagi; file model Renderpeople sudah dihapus (2026-12-15).
- **Gerak manekin = siklus prosedural buatan sendiri** (contoh disetujui: `merangkak.ts` → `crawlGait(t)`): urutan langkah
  nyata, tapak tumpu DIAM di lantai, fase ayun terangkat, badan bergoyang kecil mengikuti langkah. DILARANG menempelkan
  rekaman mocap orang lain ke manekin (penyebab gagal v1 & pilot: tangan terlipat, gaya "kalajengking", kaki tidak melangkah).
- **Campur tiga mode per adegan**: **M** = tokoh utama kapsul (aksi seluruh tubuh; dulu manekin), **POV** = kamera mata pelaku (orientasi, membuka,
  menyusuri), **T** = tanpa tubuh (detail benda, termal, angka, infografik). Teknik **lebar + sisipan**: shot lebar manekin,
  lalu potong ke close-up benda/tangan. Kamera POV wajib tetap di dalam set (tidak melihat ke luar potongan).
- **Storyboard bermode wajib disetujui pemilik** sebelum dibangun (tabel: adegan → mode → isi visual).
- **Gerak baru = klip uji dulu** (±4 dtk) sebelum dipasang ke video. Maks. 2 percobaan per aksi; gagal 2× → turun ke POV /
  tanpa tubuh tanpa percobaan lagi. Detail: `.claude/skills/ainemo/references/sinematik.md` → "Karakter manekin".
- **Tanpa keterangan teks di layar** (keputusan pemilik 2026-12-14): hanya logo + subtitle. Komponen label (`Stat`,
  `Headline`, `Legend`, `Verdict`, `Steps`, `Countdown`, `TempHud`, `CompareBars`, `Loop`, `BigBit`, `LabelColumn`) mati
  otomatis (`TEKS_LAYAR = false`); jangan membuat teks overlay baru. Informasi lewat narasi + subtitle + visual 3D.
- Interior/ruang sempit dibingkai dengan **potongan (cutaway)** bertepi cahaya agar subjek & manusia terlihat utuh di 9:16.
- Pertahankan gaya video ini: latar gelap tenang + grid pemindai (tanpa efek salju/titik bokeh melayang), bingkai HUD tanpa tulisan, kamera selalu bergerak, objek nyata PBR.

## "Karakter 3D" di style ini
Kata "Karakter 3D" / "karakter" / "orang" di Catatan pemilik atau naskah = **TOKOH UTAMA KAPSUL** (`TokohUtama`).
**Karakter (keputusan pemilik 2026-12-16, menggantikan manekin kayu): TOKOH UTAMA = karakter kartun 3D kapsul `TokohUtama` (`engine/src/cinematic/kapsul.tsx`)** — cowok ±24 tahun, rambut textured crop + fade samping warna hitam kecokelatan (rujukan foto pemilik), kaos hitam lengan pendek, celana levis, sepatu hitam; tampilannya dikunci di `TOKOH_UTAMA` dan sama di semua video. Manekin kayu TIDAK dipakai lagi kecuali pemilik memintanya. **Karakter tambahan/lain** (ibu-ibu, bapak-bapak, warga, penjual, pembeli, petugas, pejabat, presiden, kerumunan, dll.) wajib dipisahkan dari tokoh utama dan memakai `Kapsul` jenis `bapak` / `ibu` / `cowok` / `cewek` (wajah kartun, tubuh kapsul berbaju, tangan bulat, tanpa papan nama bertulisan) sesuai gender & umur. Rangka & gerak keduanya = pustaka gerak yang sudah di-ACC (`gerak/*.ts`, rangka `solveMannequin`).

## Studio ini dalam lima studio (keputusan pemilik 2026-12-16; jumlah studio kini 5)
Studio Sinematik memegang 7 kategori (revisi 2026-12-17: Mitos vs Fakta & Simulasi "What If" jadi FORMAT): How to & Survival, Tubuh & Medis (X-Ray), Sains & Alam,
Sejarah & Rekonstruksi, Psikologi & Kebiasaan, Makanan & Gizi, Uang & Ekonomi. Cara Kerja & Mekanisme + Teknologi & Inovasi
pindah ke studio `bedah-mekanisme`; Geografi & Fakta Dunia pindah ke studio `geografi-3d` (di sana dipecah jadi 7 kategori, 2026-12-16 & 2026-12-22). Templat `cutaway-model`, `model-showcase` dan semua
templat geografi tidak boleh dipakai di studio ini (ditolak validator). Baris tabel di bawah untuk kategori yang sudah pindah
hanya catatan sejarah.

## Format cerita di studio ini (pemilik 2026-12-17; daftar & pola: CLAUDE.md "Format cerita")
"Mitos vs Fakta" dan 'Simulasi "What If"' bukan kategori lagi, tetapi FORMAT yang bisa dipakai dengan kategori mana pun.
- `mitos-fakta`: templat `benar-salah` (split salah vs benar), palet violet/red (mitos) → teal (fakta), tokoh memeragakan
  mitos lalu fakta; twist disimpan dekat akhir.
- `what-if`: simulasi VFX & skala ekstrem, palet violet/red (+blue untuk antariksa), tokoh menyaksikan akibat berantai.
- `how-to`: langkah nyata tokoh berurutan (raih → pegang → tarik/dorong → lepas), cara salah (red/amber) vs benar (teal).
- `kisah`: rekonstruksi kronologis, palet amber (+teal).
Palet dasar tetap mengikuti kategori; palet format di atas dipakai di babak yang sesuai (mis. babak mitos vs babak fakta).

## Kekuatan visual per kategori (style ini)
| No | Kategori | Fokus pembahasan | Kekuatan visual 3D (tetap gaya sinematik) | Mood musik |
|---|---|---|---|---|
| 1 | Cara Kerja & Mekanisme | Bedah bagian dalam mesin, benda harian, otomotif, aviasi | Exploded view & cutaway komponen | elektronik-modern |
| 2 | How to & Survival | Cara selamat dari bahaya, pertolongan pertama, trik fisik praktis | Simulasi langkah + perbandingan benar vs salah | percaya-diri |
| 3 | Simulasi "What If" | Skenario ekstrem fisika, antariksa, bencana, eksperimen mustahil | Simulasi VFX, kehancuran, skala ekstrem | megah-petualangan |
| 4 | Tubuh & Medis (X-Ray) | Anatomi, reaksi organ, prosedur medis, penyakit | X-ray cutaway tubuh & mikroskopik | tenang-positif |
| 5 | Mitos vs Fakta | Meluruskan kepercayaan populer yang salah kaprah | Perbandingan split-screen / pembuktian 3D | twist-misterius |
| 6 | Sains & Alam | Fisika, antariksa, cuaca ekstrem, laut dalam, fauna | VFX prosedural alam, luar angkasa, hewan 3D | kagum-ambient |
| 7 | Teknologi & Inovasi | Microchip, AI, internet, energi, megastruktur masa depan | Visual futuristik, alur sinyal/data, arsitektur raksasa | elektronik-modern |
| 8 | Sejarah & Rekonstruksi | Peristiwa sejarah, penemuan, rekonstruksi tragedi/misteri nyata | Rekonstruksi 3D kronologis (kapal, bangunan, rute) | sinematik |
| 9 | Geografi & Fakta Dunia | Negara, perbatasan aneh, tempat ekstrem, infrastruktur dunia | Peta 3D, bola bumi, perbandingan skala bangunan | megah-petualangan |
| 10 | Psikologi & Kebiasaan | Cara kerja otak, ilusi, perilaku manusia, fokus & dopamin | Simulasi aktivitas otak & skenario interaksi | lembut-reflektif |
| 11 | Makanan & Gizi | Efek makanan di pencernaan, proses pabrik, sains kuliner | Visual makro makanan, lini produksi, efek ke organ | hangat-ceria |
| 12 | Uang & Ekonomi | Skala kekayaan, alur rantai pasok, cara kerja bank/inflasi | Tumpukan uang, grafik 3D, simulasi rantai pasok | percaya-diri |

## Aturan adegan style ini
- **Adegan sinematik (arah visual utama sejak 2026-12-11):** tiap kalimat narasi digambarkan literal (organ, partikel,
  molekul, peta, kerumunan piktogram) dengan latar kontekstual yang tenang, bukan dekor acak. Komponen di
  `engine/src/cinematic` (stage, look, anatomy, props2, labels, scenes/*), dipasang lewat `"cinematic": "<kunci>"` +
  `"beats"` (detik kata kunci) di scene.json. Set lingkungan otomatis tidak dipakai untuk adegan ini.
- Kamera: rangkaian shot per adegan (push-in, orbit, close-up, crane, follow, whip-pan transisi) lewat kurva + easing.
- Karakter: manekin kayu (lihat "Standar karakter & mode adegan"). Pustaka gerak manekin: berdiri diam, merangkak
  (`crawlGait`), berlutut meraih pintu dengan punggung tangan (`kneelReach` + `reach`), melambai (`reach` berosilasi),
  tangan ke wajah (`reach` ke `headC`), **jalan** (`walkGait`, `gerak/jalan.ts`, ACC 2026-12-14), **duduk ↔ berdiri** (`standUp`/`sitDown`/`seated`, `gerak/duduk.ts` + kursi `Kursi` di `perabot.tsx`, ACC 2026-12-14), **jongkok + mengangkat kardus** (`liftBox`, `gerak/angkat.ts` + `Kardus`, ACC 2026-12-14), **mendorong & menarik** (`pushPull`, `gerak/dorong.ts` + `Peti`, ACC 2026-12-14), **menunjuk** (`pointAt`, berdiri dasar `standFrame`, `gerak/tunjuk.ts`, ACC 2026-12-14), **lari** (`runGait`, `gerak/lari.ts`, ACC 2026-12-14). Gerak baru ditambahkan sebagai siklus prosedural di `engine/src/cinematic/`.

## Paket tambahan Remotion (terpasang 2026-12-14) — cara pakai di style ini
Tujuannya memperhalus style yang sudah disetujui, bukan mengubahnya. Objek utama tetap 3D nyata (three.js, PBR).
- **`@remotion/noise`** — DIPAKAI: goyang kamera genggam yang organik, drift asap/partikel subjek nyata, kedip lampu, riak air
  (noise2D/noise3D deterministik dari frame; pengganti sin() berulang yang terasa mekanis).
- **`@remotion/paths` + `@remotion/shapes`** — DIPAKAI di lapisan overlay/HUD: panah tekanan, garis penunjuk ke objek,
  lingkaran sorot, garis timer melingkar, ikon larangan; digambar bertahap (evolvePath) sinkron dengan kata kunci.
  Bukan pengganti objek 3D.
- **`@remotion/layout-utils`** — tidak dipakai lagi untuk label (teks di layar dimatikan 2026-12-14).
- **`@remotion/transitions`** — BOLEH untuk transisi antar adegan bila cocok; tetap utamakan match-cut & whip-pan sinematik.
- **`@remotion/motion-blur`** — HEMAT: hanya untuk momen cepat yang pendek (whip-pan, benturan, jatuh), karena menggandakan
  waktu render 3D sebanyak jumlah sampel. Jangan untuk seluruh video.
- **`@remotion/lottie`** — TIDAK dipakai di style ini (animasi vektor datar bertabrakan dengan realisme 3D).

## Arah pengembangan permanen (disetujui pemilik 2026-12-14 — WAJIB)
**Prioritas utama: kualitas visual makin tinggi.** Patokan terbaik = video **"Bertahan di Ruangan Penuh Asap"** (manekin +
gerak prosedural). Patokan terlemah = video Jam Tangan (masih memakai Renderpeople) — Renderpeople/mocap tidak dipakai lagi.
Delapan program pengembangan berikut berlaku permanen; setiap video baru wajib memajukan minimal satu di antaranya
(menggantikan aturan "minimal satu kemampuan baru" di panduan) dan mencatat hasilnya di KEPUTUSAN.md:
- **A. Pustaka gerak manekin — SESUAI KEBUTUHAN TOPIK (revisi pemilik 2026-12-14).** Pondasi sudah di-ACC: jalan, lari,
  duduk ↔ berdiri, jongkok + angkat kardus, dorong & tarik, menunjuk (+ objek Kursi, Kardus, Peti). Gerak baru (mis. jatuh →
  bangkit, naik tangga) dibuat HANYA bila storyboard video membutuhkannya, dengan pola yang sama (prosedural, IK, tapak
  diam, `checkMotion` 0 tembus, klip uji singkat 1 sudut ±2 dtk + close-up bila ada kontak tangan, ACC pemilik), lalu
  disimpan permanen di `engine/src/cinematic/gerak/` untuk dipakai ulang.
- **B. Templat umum** (SELESAI 2026-12-14, `src/cinematic/templat.tsx`) — `xray-organ`, `benar-salah`, `cutaway-model`,
  `kurva-data`, `ikon-kaca` + komponen `Bongkar` & `Cutaway`. Adegan bespoke lama tetap utuh.
- **C. Paket awal per kategori** — Geografi, Uang, Makanan, Sejarah, What If, Mitos vs Fakta, Psikologi, Sains: dibangun
  bertahap lewat video nyata (satu kategori per video), bukan dibuat di muka.
- **D. Pemeriksa otomatis gerak & tata letak** (SELESAI 2026-12-14) — QA di setiap still/render studio: manekin tembus,
  kepala/leher lepas, teks bertabrakan (`[QA]`, `qa.json`, gerbang render menolak); kaki meluncur & tembus benda lewat
  `checkMotion`/`footSlip` untuk gerak baru.
- **E. Peningkatan visual** (SELESAI 2026-12-14; revisi 2026-12-20: butiran debu melayang dimatikan) — berkas cahaya `SinarDebu` bersih, `KurvaData3D`, `IkonKaca` (baru);
  match-cut, sinar-X, depth-of-field sudah ada. Pakai di video berikutnya agar kualitas naik.
- **F. Interaksi dua manekin** — CPR, menolong tersedak, membopong korban (Survival).
- **G. Galeri katalog visual** — `docs/katalog-visual.html` (SELESAI 2026-12-14): gambar semua gerak, objek, dan templat
  untuk dipilih pemilik di Catatan. Diperbarui setiap ada item baru yang di-ACC (`node scripts/katalog.ts`, bahan di `docs/katalog/`).
- **H. Belajar dari data penonton** — bila pemilik mengirim grafik retensi, hook, tempo potongan, dan panjang adegan
  disesuaikan; temuannya dicatat di KEPUTUSAN.md.
Urutan kerja (revisi 2026-12-14): D → B → E → G; C, F, dan gerak A baru dikerjakan saat video membutuhkannya; H saat pemilik mengirim data retensi.
Pengembangan TIDAK boleh mengubah komponen/gerak yang sudah disetujui: tambahkan berkas baru, ubah yang lama hanya bila
pemilik meminta.
