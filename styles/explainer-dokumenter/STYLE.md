# Studio 3D Explainer Documentary (`explainer-dokumenter`) — aturan visual

Studio ke-5 (keputusan pemilik 2026-12-18). Dokumenter gaya Vox untuk berita, politik, kasus, misteri, sejarah,
penjelajah dunia & waktu, serta kisah brand & tokoh. Gaya = gabungan 3 video rujukan pemilik ("yapping guy", Vox short
"YouTube Wasn't Supposed to Be This", tutorial "How To Edit Like Vox"). Pembeda utama studio = TRANSISI & EFEK.
Panduan adegan & contoh scene.json: `styles/explainer-dokumenter/PANDUAN-ADEGAN.md`.

## Identitas studio
- Ikon 🔎 · nama di studio: **3D Explainer Documentary** · nama paket/lisensi: `explainer`
  (ZIP `ainemo-gaya-explainer-<versi>.zip`).
- **Satu dunia 3D "Meja Investigasi"** (`engine/src/dokumenter/dunia-meja.tsx`): meja kerja panjang penuh bukti — kertas
  bertulisan + stabilo, polaroid, map arsip, peta lipat, pena, klip kertas, paku tekan + benang merah, cangkir kopi, kaca
  pembesar, catatan tempel — di bawah lampu meja hangat. Setiap adegan punya **stasiun** di meja; kamera tidak pernah
  melompat: adegan berikutnya dimulai di stasiun adegan sebelumnya lalu meluncur ke stasiunnya (transisi = gerak kamera),
  kemudian melayang pelan + getar genggam halus. Isi 2D adegan "tergeletak di meja" dan ikut bergeser bersama kamera.
- **Suasana** otomatis dari kategori: terang abu/sepia (pengecualian DNA sinematik gelap, keputusan pemilik no. 4);
  **Kasus Kriminal** & **Misteri Belum Terpecahkan** = meja kayu gelap, lampu temaram.
- **TANPA tokoh kapsul** (keputusan pemilik no. 6). Manusia hanya tampil lewat foto/klip nyata.
- Transisi: transisi modern palet studio ini (dorong, geser-meja, fokus, tempel, kibas, tembus, zoom-mundur, iris, putar,
  tirai, sobek, balik, cahaya; `glitch` khusus klip arsip) + gerak kamera meja. Kilat putih TIDAK dipakai.
- Butiran film + vinyet + cahaya lampu meja di semua adegan.

## Aturan teknis dunia meja (anti kedip, temuan pemilik 2026-12-18)
- Benda pipih di meja (kertas, polaroid, map, catatan, klip) WAJIB punya lapisan ketinggian sendiri (`L(n)` di
  `BendaStasiun`, selisih 0,02 unit + geser per stasiun). Dua permukaan tidak boleh sejajar di ketinggian sama atau saling
  menembus (z-fighting → kertas berkedip saat kamera bergerak). Benda baru = lapisan baru; bagian dalam benda gabungan
  (kertas di atas map, selotip, garis lipat) juga wajib di atas permukaan induknya, bukan sejajar.
- Kamera meja: near 1 / far 40 (presisi kedalaman); bayangan lampu meja memakai normalBias agar tidak bergaris.

## Teks di layar (pengecualian studio ini, keputusan pemilik no. 2)
- BOLEH: judul kinetik, kartu bukti (berita, hitungan, data, perbandingan, kutipan), tulisan tangan di grafik/peta/lini
  masa, stabilo. Hanya lewat templat `dok-*` (lapisan bertanda `data-qa-teks-studio`; teks di luar itu tetap ditolak QA).
- **LOGO pojok kanan atas & SUBTITLE tetap WAJIB.**
- Subtitle khas studio (keputusan no. 3, `engine/src/dokumenter/subtitle.tsx`): kata kunci sans tebal HURUF BESAR
  (putih; kata yang sedang diucapkan merah muda; kata berikutnya abu-abu), kata sambung serif miring kecil, kata aktif
  muncul per huruf. Per kata, sinkron Whisper, tanpa kotak.

## Kategori milik studio ini (pembeli hanya melihat kategori ini)
| Kategori | Isi | Contoh judul | Suasana | Mood musik |
|---|---|---|---|---|
| Berita & Politik | isu terkini, kebijakan, data resmi, pemilu | Kemiskinan di Indonesia | terang | percaya-diri |
| Kasus Kriminal | kasus yang sudah/sedang diproses hukum | Kronologi Kasus Penipuan Investasi X | **gelap** | twist-misterius |
| Misteri Belum Terpecahkan | hilangnya orang/benda, kejadian tanpa jawaban | Hilangnya Pesawat MH370 | **gelap** | twist-misterius |
| Sejarah Masa Lalu | peristiwa & tokoh sejarah dari arsip | Kenapa Batavia Dibangun di Rawa | terang | sinematik |
| Penjelajah Dunia | tempat, budaya, negara dari sudut investigasi | Kenapa Singapura Bisa Sekaya Itu | terang | megah-petualangan |
| Penjelajah Waktu | "dulu vs sekarang", perubahan sebuah tempat/benda dari waktu ke waktu | Jakarta 1970 vs Sekarang | terang | kagum-ambient |
| Kisah Brand & Tokoh | naik-turunnya perusahaan, merek, tokoh | Kenapa Nokia Kalah | terang | percaya-diri |

Pembeda dengan studio lain:
- Rekonstruksi 3D sebuah tragedi/bangunan dengan tokoh kapsul → Sinematik · Sejarah & Rekonstruksi; cerita sejarah dari
  arsip, foto, dokumen → studio ini · Sejarah Masa Lalu.
- Topik yang sebagian besar bisa diceritakan di atas peta/globe/rute → Geografi 3D Maps; cerita tempat lewat foto, berita,
  dan data → studio ini · Penjelajah Dunia.
- Uang & ekonomi sebagai konsep (cara kerja inflasi, bunga) → Sinematik · Uang & Ekonomi; berita/kebijakan/data ekonomi
  terkini → studio ini · Berita & Politik.

## Templat (HANYA ini; kode adegan khusus DILARANG — validator menolak)
| Templat | Untuk | params wajib |
|---|---|---|
| `dok-judul` | hook: foto/klip + judul kinetik besar | `judul` (baris), `foto` opsional |
| `dok-foto` | bukti foto/klip nyata + teks kinetik | `foto` ("aset/…"), `video: true` untuk klip, `kedalaman` = foto hidup 3D |
| `dok-berita` | kartu berita asli (+ foto) + kursor mengklik | `media`, `tanggal`, `judul` (judul ASLI), `foto` opsional |
| `dok-angka` | angka → grafik batang digambar pena | `judul`, `batang` [{label, nilai, teks, sorot}] |
| `dok-lini-masa` | tanggal → kartu bertanggal + benang merah | `titik` [{tanggal, nilai, catatan}] (≥ 2) |
| `dok-peta` | tempat → peta kertas tua di polaroid, wilayah diarsir | `negara` (ISO-3), `sorot` [lon0,lat0,lon1,lat1], `catatan`, `angka` |
| `dok-kutipan` | kartu kutipan / hitungan / data / perbandingan | `kartu` {jenis, …}, `teks`/`foto` opsional |

Teks kinetik (`judul`, `teks`): satu string per baris; HURUF BESAR SEMUA = kata kunci sans tebal (berangka → merah muda),
huruf biasa = serif miring kecil. `[[kata]]` di judul kartu = distabilo kuning.

## Aset nyata per proyek (keputusan pemilik — WAJIB)
- Setiap proyek punya folder `projects/<slug>/aset/` berisi foto/video yang disiapkan pemilik (+ `sumber.txt` berisi asal
  tiap file). Setelah proyek dibuat (atau MP3 diunggah), Claude WAJIB mengingatkan pemilik mengisi folder ini.
- Pemilik mengisi folder lewat tombol **📁 Aset foto & video** di halaman proyek studio (seret file + isi Sumber → tersimpan
  ke `aset/` dan `aset/sumber.txt`), atau langsung lewat File Explorer.
- Alur: `aset <slug> [--transkrip]` (indeks + lembar kontak) → AI memilih foto/klip per adegan sesuai narasi →
  `foto <slug> <kode> [--potong|--siluet|--kedalaman|--buram-wajah]` / `klip <slug> <id-shot>` → hasil di
  `aset/.pakai/` dirujuk sebagai `"aset/<nama>"`. `ambil-aset` / `belanja` boleh mengambil dari Wikimedia Commons
  (PD/CC0/CC BY), Pexels, atau foto utama artikel berita.
- Validator menolak path aset yang belum ada di `aset/.pakai/`.

## Aturan hukum & etika (WAJIB)
- Angka di narasi WAJIB ada di `## Sumber` — `cek-hukum <slug>` wajib lolos sebelum render.
- Kata tuduhan (koruptor, pembunuh, pelaku, …) hanya untuk status hukum yang sudah ada (tersangka/terdakwa/terpidana).
- Pelaku/terduga yang wajahnya belum jelas atau kasus belum terpecahkan WAJIB siluet hitam (`foto --siluet`).
- Wajah anak WAJIB diburamkan (`wajah` → `foto --buram-wajah`).
- Kartu berita WAJIB judul asli + nama media + tanggal dari artikel yang dicantumkan di `## Sumber`.
- Tidak ada pengunduh YouTube; klip video hanya dari folder aset milik pemilik atau sumber berlisensi.

## Format cerita
- `penjelasan`: hook angka/foto → bukti (berita, data) → kenapa → kesimpulan.
- `mitos-fakta`: klaim populer (dok-judul) → bukti berita/data → putusan (dok-kutipan jenis `data`).
- `what-if`: pengandaian → akibat berantai pakai dok-angka & dok-lini-masa → kesimpulan.
- `how-to`: jarang di studio ini; bila dipakai, langkah = kartu bukti berurutan.
- `kisah`: kronologi wajib memakai `dok-lini-masa` minimal sekali + foto arsip.

## Batasan
- Jangan menulis kode adegan (`src/cinematic/pribadi/`) untuk studio ini.
- `dok-peta` butuh data peta (`engine/public/geo/negara-50m.json`, bagian paket Geografi); bila tidak ada, ganti templat lain.
- Klip uji yang di-ACC: `output/uji/uji-explainer.mp4` (proyek uji `projects/uji-explainer`).
