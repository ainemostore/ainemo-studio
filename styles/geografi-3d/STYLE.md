# Style video: Geografi 3D Maps (id `geografi-3d`) — INTI

Dipakai bila script.md mencatat `- Style video: geografi-3d`. Aturan umum (bahasa, hook, audio, QA, pembersihan) tetap dari `CLAUDE.md`.
Dipecah 2026-12-22 (Gelombang 0B) supaya hemat token. **Urutan baca:** file ini → SATU file kategori proyek → `dimensi.md` bila memakai `dim-*` →
`.claude/skills/geografi-3d-nyata/SKILL.md` bila membangun adegan kustom. `RIWAYAT.md` = arsip, tidak dibaca saat membuat video.

| Kategori | Fokus | Panduan |
|---|---|---|
| Negara & Perbatasan Unik | batas aneh, enklave, zona waktu | `kategori/negara.md` |
| Perbandingan Ukuran & Skala | ukuran asli, tinggi/dalam/panjang ekstrem | `kategori/ukuran.md` |
| Rute & Jalur Dunia | terusan, selat, jalur kapal/pesawat, arus | `kategori/rute.md` |
| Peta Data & Statistik | penduduk, peringkat, sebaran | `kategori/data.md` |
| Tempat Ekstrem & Flyover | terbang ke satu tempat ekstrem | `kategori/ekstrem.md` |
| Sejarah di Peta | kerajaan, ekspedisi, perubahan wilayah | `kategori/sejarah.md` |
| Antariksa & Tata Surya | planet, orbit, gerhana, satelit (Mesin Langit) | `kategori/antariksa.md` |

## Alur kerja
1. `## Catatan visual`: tiap kalimat diberi 1 tag dimensi (`[JARAK_PETA]`, `[KEDALAMAN]`, `[JURANG]`, `[KETINGGIAN]`, `[LEBAR]`, `[JARAK]`, `[LUAS]`,
   `[LAPISAN_LEMPENG]`, `[ARUS_ALIRAN]`, `[IKLIM_SUHU]`, `[PERUBAHAN_WAKTU]`, `[LETAK]`, `[DATA]`).
2. `scene.json`: setiap adegan memakai `"params": {"andalan": "<id>", …}` dari kategori proyek, `dim-*`, `ant-*`, atau `"kustom"`.
3. `validate` → `storyboard` sampai 0 masalah & 0 kedip → BERHENTI. Pemilik/studio yang menyetujui render.

## Aturan yang ditolak pemeriksa
- **Yang tampil wajib disebut** di narasi adegan itu: negara, kota, benda langit, kerajaan, tahun, pembanding. Nama kerajaan mewakili negara modern di wilayahnya.
- **Dimensi harus cocok:** kalimat pengukuran memakai `dim-*` yang sesuai; jarak/ukuran/suhu benda langit memakai `ant-*`.
- **Jarak antar kota/negara/pulau** = `dim-jarak-peta` (peta satelit, kedua ujung utuh 1 frame, garis merah putus-putus `#ff3b4e`). `dim-jarak` khusus bentang alam fisik.
- **Garis panjang** di `terbang-bumi` hanya bila narasi membahas jarak, rute, batas, jalur, terusan, jalan, selat, sungai, atau pelayaran/penerbangan.
- **Anti-monoton:** satu mode `dim-*` maks. 2× per video; templat sama maks. 2× berturut-turut; globe maks. 25 % durasi.
- **Globe ≥ 80 % tinggi layar**, kecuali negara yang terlalu lebar untuk itu (Rusia: bola mengecil sampai negaranya utuh), pembuka ≤ 2 dtk dan templat Mesin Langit `siang-malam` & `jejak-iss` (di-ACC pemilik 2026-12-22, juga di luar kuota globe).
- **Peta datar** harus muat di 9:16 tanpa tepi peta/kutub (±55–60° bujur di dekat khatulistiwa); lebih lebar → globe.
- **0 garis putih** di negara 3D berwarna (`GARIS_PUTIH_NEGARA = false`, pakai `bahanNegara3D`), tanpa pipa `TubeGeometry` untuk pegunungan.
- Kode adegan tanpa `"andalan": "kustom"` ditolak.

## Tampilan
- **Look A "Sinematik gelap"** = bawaan (ACC 2026-12-22): teal–oranye, hitam pekat, laut gelap tanpa kontur, warna negara tetap (`warnaTetap(a3)`), label besar,
  subtitle 35 px huruf biasa. Tampilan lama: `"lookGeo": "standar"`.
- **Layar bersih:** header atas HANYA logo (`HUD_HEADER = false`, `TEKS_LAYAR = false`); `hud` tidak tampil lagi, jangan diandalkan. Angka & nama lewat label di dunia 3D
  (`LabelNegara` untuk kota, `Pelat3D`, `MistarVertikal3D`, `LabelJarak3D`), narasi, dan subtitle.
- **NAMA NEGARA DISEBUT = BENDERA + ANIMASI GARIS BATAS (pemilik 2026-12-22, ditegaskan dua kali, TANPA PENGECUALIAN templat/kategori):** begitu nama negara diucapkan, benderanya
  memudar masuk mengisi bentuk negaranya lalu garis batas kuning tergambar, tepat di kata itu. Ikon bendera kecil di tengah negara BUKAN pengganti. Tulis negaranya di `params.sorot`;
  adegan kustom memakai `<BenderaBolaUcap>` (globe) / `<BenderaBidangUcap>` (peta datar) dari `src/geografi/negara/bendera-negara.tsx`. Validator menolak video baru yang melanggar.
- **Negara = BENDERA, tanpa tulisan nama (pemilik 2026-12-22):** bendera mengisi bentuk negaranya di atas medan satelit, lalu garis tepi kuning `#ffe600`
  tergambar menyusuri batasnya. Otomatis di semua templat; adegan kustom WAJIB `<NegaraBendera>` (peta datar) / `<BenderaBola>` (globe) dari `bendera-negara.tsx`.
  Nama tetap ditulis hanya untuk kota, benua, kerajaan lama, benda langit, dan keterangan angka/tahun. Negara mungil: lencana bendera kecil.
- **Objek utama wajib UTUH & DI TENGAH (pemilik 2026-12-22):** tidak ada bagian negara/objek yang keluar layar, sepanjang adegan. Mesin menjauhkan kamera sendiri;
  `<JagaUtuh>` memeriksa tiap frame dan menolak yang terpotong atau melenceng > 15 % lebar layar. Adegan kustom memakai `bingkai(...)`/`jarakBolaMuat(...)`.
- **Teks tidak boleh menempel (pemilik 2026-12-22):** label bertumpuk ditolak, label dekat subtitle otomatis terangkat, label di tepi otomatis bergeser masuk.
  Kota berdekatan: `susunLabelAdegan`.
- **Bioma asli** (`bioma`: es, gunung, tropis, gurun, vulkanik, sejarah, laut) dan lanskap penuh sampai cakrawala; tanpa kotak diorama, lantai grid, balok angka.
- **Bangunan, tumbuhan, dan bentang alam REALISTIS (pemilik 2026-12-22, permanen, engine sendiri tanpa Sculta):** tidak ada benda atau medan berwarna polos.
  `bahan-nyata.ts`: `bahanNyata(...)` (batu-pasir, granit, tanah, pasir, kayu, kulit-kayu, keramik, kaca, logam, es, daun), `bahanMedan(bioma, { y0, y1 })` untuk gunung,
  lembah, jurang, pantai, rawa, dasar laut (rumput/batu/salju dipilih dari kemiringan & ketinggian), `bahanAir(...)` untuk laut, sungai, danau, rawa.
  `objek-nyata.tsx`: `Hutan` (rimbun/cemara/bakau), `PohonKurma`, `RumputTinggi`, `BatuLepas`, `GunungApi`, `KuilMesir`, perakit `kotak`/`putaran`/`menaraPilon`.
  Bangunan terkenal: tiru ciri aslinya (jumlah menara, bentuk atap, susunan pintu) memakai perakit itu. Benda baru yang bagus ditambahkan ke pustaka, bukan ditinggal di `pribadi/`.
- **Kamera** selalu bergerak halus; pengawas menolak sentakan. Gerak & transisi dipilih otomatis per video (jangan diisi manual kecuali perlu).
- **Tokoh utama hanya di `manekin-skala`**, untuk wilayah ≥ ±15 km. Templat studio lain ditolak.

## Kejujuran gambar (kolom "gambar" di tabel andalan)
`asli` = data terukur · `perkiraan` = data nyata yang disederhanakan · `ilustratif` = pemandangan buatan. Untuk perkiraan & ilustratif, naskah memakai "sekitar",
"kira-kira", atau "diperkirakan", dan tidak menyebut gambarnya sebagai foto/batas persis.

## Adegan kustom per topik
Dianjurkan untuk momen hero yang tidak cocok dipaksa ke templat: `engine/src/cinematic/pribadi/<slug>.tsx`, daftar di `pribadi/index.tsx`, `"andalan": "kustom"`.
Panggung baru memakai `PanggungGeoInti` (`panggung-inti.tsx`): pengawas kamera, tema, dan label anti-tumpuk sudah terpasang. Terhapus otomatis saat `clean`.

**Tempat nyata = `<MedanAsli>`** (`src/geografi/alam/medan-asli.tsx`; gunung, lembah, danau, pantai, pulau, palung): `"medan": { "lat": -8.108, "lon": 112.922, "lebarKm": 40 }`
di params adegan → ketinggian & citra satelit aslinya terunduh. `useMedanAsli(params.medan, { danau, bawahAir, lebihkan })`, `kameraMedan(...)`, `useJalur(...)`, `<PanggungMedan suasana>`
(titik `danau` harus jatuh di airnya, mis. Toba 2.66, 98.90; suasana: fajar, pagi, siang, senja, mendung, abu, bulan, bawah-air; arah & tinggi matahari lewat `ubah`). Bentuk tempat nyata tidak boleh dikarang dengan noise.

## Buku Gerak Kamera (pemilik 2026-12-22, permanen)
Setiap adegan video baru mengisi `"kamera": { "gerak": "derek-naik", "lensa": 35, "arah": 140 }` di params (opsional `kuat`, `tangan`, `terbalik`, `naik`, `fokus: { dari, ke, buram }`) dan memakainya:
`const arahan = useGerakKamera(params.kamera, subjekMedan(m, { lat, lon }, jariKm))` → `<PanggungMedan arahan={arahan} buram={arahan.buram}>`. Pilih dari RASA kalimatnya.

| Gerakan | Rasa | Cocok untuk | Lensa | Subjek utuh |
|---|---|---|---|---|
| `dorong-pelan` | penasaran makin dalam | fakta kunci, objek tunggal | 50 mm | ya |
| `tarik-ungkap` | ternyata jauh lebih besar | skala, kejutan ukuran | 35 mm | tidak |
| `derek-naik` | megah, terbuka | bentang luas, awal cerita | 35 mm | ya |
| `derek-turun` | mendarat ke lokasi | dari peta ke tempat nyata | 35 mm | ya |
| `orbit-lambat` | mengamati dari segala sisi | gunung, pulau, bangunan | 50 mm | ya |
| `spiral-puncak` | klimaks | momen paling dahsyat (maks. 1×) | 28 mm | ya |
| `geser-samping` | berjalan melewati | pegunungan panjang, pantai, sungai | 35 mm | tidak |
| `terbang-rendah` | seperti di dalam pesawat | lembah, laut, mendekati gunung | 24 mm | ya |
| `menukik` | jatuh ke titiknya | kawah, jurang, titik lokasi | 28 mm | ya |
| `dolly-zoom` | dunia membesar, tegang | bahaya, titik balik (maks. 1×) | 24 mm | ya |
| `sisir-tele` | mengintai dari jauh | puncak berlapis, kabut, kota di kejauhan | 85 mm | tidak |
| `lintas-atas` | satelit / burung | sungai, kota, jejak bencana | 28 mm | tidak |

Ditolak otomatis: adegan tanpa gerakan, gerakan sama berturut-turut, > 2× per video (`spiral-puncak` & `dolly-zoom` 1×), pembuka sama dengan 3 video terakhir, urutan ≥ 60 % sama dengan
10 video terakhir, dan gerakan "tidak utuh" di adegan negara berbendera. Kecepatan tetap (tidak mengerem), dipotong saat masih bergerak, selang-seling ukuran bidik.

Bunyi adegan kustom: `params.suasana` (angin-gunung, angin-gurun, angin-es, ombak, bawah-air, sungai, hutan, hujan, gemuruh-bumi, lava, angkasa, tanpa) dan
`params.bunyi: [{ "kata": "meletus", "id": "g-letusan" }]` untuk kejadian yang terlihat. Angka dan penekanan tidak dibunyikan. Cek: `ainemo dengar <slug>`.

## Pola video
Hook 0–3 dtk: menukik/terbang ke lokasi. Isi: satu lokasi/angka per kalimat, gerak & andalan bervariasi. Penutup: kamera naik menjauh, kalimat terakhir tuntas.

### Uji peta (WAJIB sebelum memilih kategori / menerima judul)
Topik hanya milik studio ini bila **sebagian besar adegannya bisa diceritakan di atas peta, globe, rute, atau perbandingan
skala**. Kalau inti ceritanya mekanisme di dalam benda (cutaway), reaksi kimia, mikroba, tubuh manusia, atau rekonstruksi
bangunan/peristiwa, judul itu milik studio lain (Sains & Alam / Sejarah & Rekonstruksi di
Sinematik, atau Cara Kerja & Mekanisme di Bedah Mekanisme) — sebutkan di ringkasan, jangan dipaksakan.
Contoh lulus: zona waktu Rusia, Desa Baarle, Greenland vs Afrika, Terusan Panama, kepadatan Pulau Jawa, Pangea.
Contoh tidak lulus: geiser (cutaway), api biru Ijen (kimia), Danau Pink (mikroba), mengapung di Laut Mati (fisika + tokoh).
Pembeda dengan Sinematik "Sejarah & Rekonstruksi": cerita lewat perubahan peta → Sejarah di Peta; rekonstruksi kapal,
bangunan, atau kejadian → Sinematik.

## Data & lisensi
Natural Earth & NASA (domain publik), Terrain Tiles AWS, Sentinel-2 cloudless 2016 EOX (CC BY 4.0), flag-icons (MIT). Data CC BY / ODC-BY lain boleh
(pemilik 2026-12-22) asal kredit otomatis di paket unggah. Citra EOX 2018+, Cesium ion gratis, dan Google 3D Tiles DILARANG.
