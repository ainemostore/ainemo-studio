---
name: ainemo
description: Pabrik video edukasi/fakta vertikal 9:16 channel pengguna (Remotion + three.js, engine di <folder instalasi>\engine). Pakai skill ini setiap kali pengguna memberi judul/topik video ("buat video tentang…", "judul: …", "bikin konten fakta X"), meminta naskah atau adegan 3D untuk video channel ini, menaruh voice.mp3 dan ingin lanjut, meminta preview/still/render MP4/SRT, merevisi adegan, gaya, musik atau subtitle, menambah objek/adegan sinematik ke engine, atau menyatakan video final dan ingin pembersihan — walau kata "ainemo" atau "Remotion" tidak disebut.
---

# ainemo — dari judul ke MP4

Pengguna cukup memberi **judul**. Kamu yang menentukan kategori dan menulis naskah; pengguna merekam
suaranya; setelah suara ada, kamu menyusun adegan 3D lalu merender. Brief lengkap ada di `<folder instalasi>\CLAUDE.md` (sudah dimuat otomatis) — skill ini
menjelaskan *cara mengerjakannya* dengan engine yang sudah ada.

Semua perintah dijalankan dari `<folder instalasi>\engine`:

```bash
npm run ainemo -- <perintah> <slug> [opsi]     # tanpa argumen = daftar perintah
npm run ainemo -- status <slug>                 # selalu tahu langkah berikutnya
```

Bahasa kerja: balas pengguna dalam bahasa Indonesia.

> **Lima studio (2026-12-16; Anatomi 3D 2026-12-17; 3D Explainer Documentary 2026-12-18):** baca dulu `- Style video:` di kepala script.md (kosong = `sinematik-manekin`), lalu baca dan
> ikuti `styles/<id>/STYLE.md`: `sinematik-manekin` (Sinematik), `bedah-mekanisme` (Bedah Mekanisme, tanpa tokoh, latar
> `PanggungBengkel`), `geografi-3d` (Geografi 3D Maps — WAJIB baca kitab khusus `.claude/skills/geografi-3d-nyata/SKILL.md` + `styles/geografi-3d/STYLE.md` (inti) + SATU file `styles/geografi-3d/kategori/` sesuai kategori proyek; `references/geografi-3d.md` hanya rujukan params), `anatomi-3d`
> (Anatomi 3D, tubuh anatomi asli + simulasi organ wajib, latar `PanggungLab`, pembuka tokoh kapsul → pindai; panduan adegan
> `references/anatomi-3d.md`, aturan konten medis wajib), `explainer-dokumenter` (3D Explainer Documentary: dunia 3D meja
> investigasi, HANYA templat dok-*, foto/klip nyata dari folder aset proyek, teks bukti boleh, tanpa tokoh; panduan
> `styles/explainer-dokumenter/PANDUAN-ADEGAN.md`).
> Kategori & templat dikunci per studio (`engine/src/scene/studios.ts`, ditolak validator bila salah). Semua uraian visual di
> skill ini (sinematik, manekin, M/POV/T) milik studio `sinematik-manekin` kecuali disebut lain.

> **Wajib dibaca tiap video:** `references/hemat.md` (mode hemat token) dan bagian "Karakter manekin" di
> `references/sinematik.md` (karakter = tokoh utama kapsul + karakter tambahan kapsul, bergerak prosedural dengan rangka manekin, campur mode M/POV/T, teks wajib `LabelColumn`).

**Dijalankan dari ainemo studio** (UI localhost, `claude -p` tanpa chat): jangan bertanya, putuskan sendiri, pakai Bash
(bukan PowerShell), dan akhiri dengan ringkasan singkat. Studio sudah menampilkan narasi + tombol salin + kotak unggah
suara, jadi di langkah 3 cukup arahkan pemilik ke Langkah 2 studio. Tugas studio: `naskah` (judul → script.md →
`naskah`), `video` (transcribe → storyboard sinematik → adegan → still → `storyboard <slug>` lalu berhenti menunggu persetujuan pemilik di studio sebelum render otomatis), `ask` (pesan revisi bebas → `storyboard <slug>` lalu berhenti untuk persetujuan).

> **STYLE BAWAAN `sinematik-manekin`: SINEMATIK.** Sejak 2026-12-12 pemilik channel menetapkan gaya *Bahaya Merokok* sebagai
> standar untuk semua topik ("ini baru gaya animasi yang aku mau"). Setiap adegan dibangun dengan engine
> sinematik (`engine/src/cinematic`): subjek literal yang memenuhi frame, latar gelap tenang (gradien + grid
> pemindai, bersih tanpa efek salju/titik bokeh melayang), kamera selalu bergerak, di layar HANYA logo + subtitle. **Baca `references/sinematik.md` sebelum
> menyusun storyboard.** Gaya lama (lowpoly/isometric/flat3d/combo + set lingkungan + karakter kartun) tidak
> dipakai lagi kecuali pengguna memintanya secara eksplisit.

## UI localhost (ainemo studio)
Pemilik channel memantau proses lewat UI: `npm run ui` (dari `engine`, port 4800; `-- --open` membuka browser).
Jalankan di background bila pengguna ingin melihat proses, dan sebutkan alamatnya `http://127.0.0.1:4800`.
Setiap perintah `ainemo` ber-slug menulis log ke `projects/<slug>/build/activity.log`, jadi perintah yang kamu
jalankan dari terminal ikut tampil live di panel Aktivitas. `still` dan cek render menulis `report.json`
(hasil cek layar penuh per still) yang ditampilkan sebagai galeri ✔/✖. UI hanya menjalankan perintah CLI yang sama
(naskah, transcribe, validate, still, render, clean); storyboard tetap kamu yang menulis.

## Alur kerja

Urutan ini adalah permintaan pemilik channel: **naskah → suara → baru storyboard.** Storyboard
disusun dari timing suara yang sebenarnya, jadi jangan menulis `scene.json` sebelum `voice.mp3` ada.

### 0. Tanya topik
Bila pengguna memanggil skill tanpa topik ("bikin video", "video baru"), tanyakan satu hal saja:
topik/judul apa yang mau dibuat (opsional sekalian durasi). Begitu topik ditulis, langsung lanjut.

### 1. Topik → keputusan awal
> **Kata "Karakter 3D" / "karakter" / "orang" di Catatan atau naskah = TOKOH UTAMA KAPSUL** (`TokohUtama`), tanpa ditanyakan
> (keputusan pemilik 2026-12-13). **Karakter (keputusan pemilik 2026-12-16, menggantikan manekin kayu): TOKOH UTAMA = karakter kartun 3D kapsul `TokohUtama` (`engine/src/cinematic/kapsul.tsx`)** — cowok ±24 tahun, rambut textured crop + fade samping warna hitam kecokelatan (rujukan foto pemilik), kaos hitam lengan pendek, celana levis, sepatu hitam; tampilannya dikunci di `TOKOH_UTAMA` dan sama di semua video. Manekin kayu TIDAK dipakai lagi kecuali pemilik memintanya. **Karakter tambahan/lain** (ibu-ibu, bapak-bapak, warga, penjual, pembeli, petugas, pejabat, presiden, kerumunan, dll.) wajib dipisahkan dari tokoh utama dan memakai `Kapsul` jenis `bapak` / `ibu` / `cowok` / `cewek` (wajah kartun, tubuh kapsul berbaju, tangan bulat, tanpa papan nama bertulisan) sesuai gender & umur. Rangka & gerak keduanya = pustaka gerak yang sudah di-ACC (`gerak/*.ts`, rangka `solveMannequin`).
> Setiap aksinya (mis. melepas sabuk, membuka kaca, memecah sudut kaca, merangkak) dipecah menjadi
> langkah nyata berurutan (raih → pegang → tarik/dorong → lepas, dengan tapak/tumpuan yang diam) dan dibuat sebagai gerak
> prosedural seperti `crawlGait`; aksi yang belum ada di pustaka wajib lolos klip uji dulu. Lihat "Standar karakter & mode adegan".

Pemilik memakai "Format perintah" di CLAUDE.md (Judul wajib; Durasi, Kategori, Catatan opsional).
Tentukan dan sebutkan ke pengguna (jangan bertanya bila bisa diputuskan):
- **Kategori**: cocokkan judul dengan pedoman "Kategori WAJIB cocok dengan judul" di CLAUDE.md, juga saat pemilik sudah
  memilih kategori. Bila pilihannya tidak cocok, pakai yang benar dan sebutkan alasannya dalam satu kalimat.
  Kategori → mood musik + palet sinematik (tabel palet di `references/sinematik.md`).
- **Format cerita** (2026-12-17, semua studio): baca baris `- Format:` di script.md (penjelasan / mitos-fakta / what-if /
  how-to / kisah; pedoman "Format cerita" di CLAUDE.md). Format menentukan susunan naskah & babak visual, BUKAN kategori
  atau studio; mitos-fakta & what-if membawa mood musiknya sendiri. Cara menerapkannya per studio: STYLE.md studio proyek.
- **Durasi** 60/80/100/120 dtk. Bila pengguna tidak menyebut, pakai 80 dan katakan bahwa bisa diganti.
- **Slug**: huruf kecil-tanda-minus dari judul, ringkas (`kenapa-langit-biru`).

```bash
npm run ainemo -- new <slug> --title "Judul" --category "Sains & Alam" --duration 80
```

### 2. Naskah → `script.md` + folder ElevenLabs
> **Gaya bahasa = ATURAN MUTLAK** (CLAUDE.md "Gaya bahasa naskah", diperkuat 2026-12-20 di SEMUA studio): tulis `- Gaya bahasa: formal|informal|kasar` di kepala
> script.md (default formal), patuhi aturannya (informal/kasar wajib lo-gue asli bebas kata baku sudah/jika/bila/lalu/tidak/hanya/saja/sehingga/namun/dll.; kata kasar hanya gaya 3 di klausa argumentasi/sebab-akibat/
> sanggahan, tidak dipaksakan, tidak di akhir kalimat; TANPA analogi baku maupun lisan; alur 100% nyambung judul & isi; hook kuat campuran sesuai topik 6–16 kata dengan rotasi pola otomatis; **khusus lo-gue cerita beneran**: WAJIB 1 paragraf utuh dan WAJIB ada tanda koma alami — hook maks. 1 koma, kalimat isi maks. 2 koma; formal & absurd tetap mengikuti aturan diet koma lama tanpa koma setelah kata sambung pembuka).
> `naskah` menolak pelanggaran keras.

Baca `references/naskah.md`. Ringkasnya: hook penahan scroll di 3–5 detik pertama (aturan pemilik 2026-12-13), akhir narasi tuntas tanpa kata menggantung, kalimat pendek lisan,
angka ditulis seperti diucapkan, jumlah kata ±140/180/230/280. **Riset luas wajib** (≥ 6 pencarian, angka dicek di ≥ 2
sumber; lihat "Riset sumber" di `references/sinematik.md`). **Fakta harus benar** — cek klaim
dengan WebSearch (terutama kesehatan, sejarah, angka) dan catat sumber di bagian `## Sumber`
(bagian ini tidak dibacakan; hanya `## Narasi` yang dihitung & disejajarkan ke subtitle).
Bagian `## Catatan visual` boleh diisi ide kasar per kalimat — bukan storyboard.

Lalu **wajib** buat folder siap rekam:
```bash
npm run ainemo -- naskah <slug>     # → projects/<slug>/elevenlabs/narasi.txt (teks murni, siap tempel)
```
Perintah ini juga mencetak jumlah kata, karakter, dan perkiraan durasi.

### 3. Serahkan ke pengguna, lalu berhenti
Dalam satu pesan: path `projects\<slug>\elevenlabs\narasi.txt`, isi narasinya dalam blok kode
(agar bisa langsung disalin), tempat menyimpan hasilnya (`projects\<slug>\audio\voice.mp3`;
file unduhan ElevenLabs bernama panjang harus diganti nama), dan catatan bahwa musik sendiri
boleh ditaruh sebagai `audio/music.mp3`. Akhiri dengan **pengingat berupa pertanyaan**:
"Apakah voice sudah tersimpan di folder audio proyek ini?" Lalu **berhenti dan tunggu** — tidak
ada storyboard, still, atau render sebelum suara ada.

### 4. Cek suara
Saat pengguna menjawab (atau kembali ke proyek ini kapan pun), periksa dulu, jangan percaya jawaban saja:
```bash
npm run ainemo -- status <slug>
```
- `✔ audio/voice.mp3 (xx dtk)` → lanjut ke langkah 5.
- Belum ada, tapi status menampilkan `! ada audio lain di audio/` → tanyakan apakah file itu
  rekamannya, lalu ganti nama menjadi `voice.mp3`.
- Tidak ada sama sekali → ingatkan lagi lokasi yang tepat dan tunggu. Jangan lanjut.

### 5. Transkripsi
```bash
npm run ainemo -- transcribe <slug>     # Whisper large-v3-turbo di GPU, bahasa Indonesia
```
- Run pertama mengunduh model besar (sekali saja, bisa beberapa menit) — beri tahu pengguna.
- Laporan "kecocokan ke naskah" < 55 % berarti rekaman berbeda dari naskah: subtitle memakai
  hasil Whisper apa adanya. Tanyakan apakah naskah perlu disamakan dengan rekaman.
- Durasi suara jauh di luar target (±15 %) → sebutkan ke pengguna; validator juga memperingatkan.

### 6. Storyboard sinematik → `projects/<slug>/scene.json` + adegan bespoke
Baru sekarang. **Baca `references/sinematik.md`** (lima prinsip, tata letak, palet, templat, pustaka komponen,
checklist). Prinsip:
- 1 adegan per kalimat/gagasan narasi, 4–9 dtk. Adegan dimulai lewat `cue` = 2–4 kata pertama kalimatnya
  (dicocokkan ke `captions.json`; bila "cue tidak ditemukan", salin kata dari `captions.json`).
- Setiap adegan: `"cinematic": "<kunci>"` + `"beats"` (detik kata kunci relatif awal adegan, dari
  `captions.json`) + `"params"` bila memakai templat. Tidak ada `shots`/lapisan/`set` untuk adegan sinematik.
- **Literal**: tunjukkan persis yang diucapkan. **Data**: setiap angka di naskah → visual proporsi 3D yang akurat
  pada kata yang mengucapkannya (TANPA teks di layar — angka terbaca di subtitle). **Latar**: gelap, tenang, relevan.
  **Kamera**: selalu bergerak (dolly/orbit/crane/follow; beberapa rangkaian = cut dalam adegan).
- Templat umum (`stat-hero`, `crowd-ratio`, `compare-bars`, `cycle`, `hero-headline`) untuk kalimat data/umum.
  Hook + 2–4 adegan inti WAJIB **bespoke** di `engine/src/cinematic/scenes/<slug>.tsx` (daftarkan di
  `registry.tsx`) — prosesnya digambarkan sebagai kejadian, bukan ikon diam.
- **Wujud benda wajib terlihat NYATA** (revisi pemilik 2026-12-12): jalankan "Protokol realisme" di
  `references/sinematik.md` — riset ciri visual benda asli dengan WebSearch, proporsi asli, material PBR bertekstur,
  detail sekunder, lalu uji still close-up. Objek baru dibuat di `src/cinematic` (lihat `tech.tsx` sebagai contoh).
- Keterangan teks: panel/blok warna otomatis dari `labels.tsx`, singkat (≤ 5–6 kata), jangan dipaksa besar.
- **Upgrade tiap video**: tambahkan minimal satu kemampuan baru ke pustaka sinematik dan catat di
  `references/sinematik.md` (bagian pustaka komponen).
- Topik baru dengan banyak objek baru: kirim prototipe 2–3 adegan dulu bila ragu.
- **Mode per adegan** (standar 2026-12-13): tulis tabel storyboard *adegan → mode (M tokoh utama kapsul / POV / T tanpa tubuh) → isi*
  dan minta persetujuan pemilik sebelum membangun. Aksi tubuh yang belum ada di pustaka gerak manekin → buat siklus
  prosedural + klip uji ±4 dtk dulu (lihat "Karakter manekin" di `references/sinematik.md`).

```bash
npm run ainemo -- validate <slug>
npm run ainemo -- still <slug>          # 1 still per adegan → projects/<slug>/build/stills/ + cek layar penuh
npm run ainemo -- still <slug> --frames 120,240,360 --scale 0.5   # frame tertentu (awal/tengah/akhir tiap adegan)
```
`still` mengukur setiap still: layar dibagi 144 sel; sel tanpa detail yang **menyambung** membentuk
wilayah ≥ 4 sel (void polos) dihitung kosong. Frame 0,3 dtk pertama tiap adegan memang buram (potong-zoom),
jadi abaikan. `✖ LATAR KOSONG` pada adegan sinematik → dekatkan kamera ke subjek, tambah `GridWall`/pencahayaan/
elemen latar yang relevan, atau perbesar subjek — dilarang menambah dekor acak atau efek salju/titik bokeh melayang. Lihat juga PNG-nya dengan Read. Periksa: objek terpotong tepi, subjek tertutup subtitle
(zona y≈1480 px dari 1920, font 60 px), objek set menutupi subjek, karakter menembus perabot, kontras logo, subtitle
sinkron dengan adegan. Perbaiki scene.json lalu ulangi.

### 7. Render
```bash
npm run ainemo -- render <slug> [--style combo] [--concurrency 6]
```
Render ±1–3 menit (GPU, `gl=angle`). Bila cek layar penuh menolak adegan yang memang sengaja gelap (asap tebal, POV) dan pemilik
sudah setuju `--force`: studio belum punya tombol paksa, jadi minta pemilik menjalankan di **PowerShell**
`cd <folder instalasi>\engine` lalu `node scripts/ainemo.ts render <slug> --force` (jangan `cd /d`, itu sintaks cmd).
Jangan mengulang-ulang perbaikan kamera hanya demi lolos cek (maks. 1 putaran). Perintah render memvalidasi, **menolak render bila ada adegan
berlatar kosong** (cek titik 15% & 60% tiap adegan, batas 8/144 sel di wilayah kosong; `--force` hanya bila pengguna setuju), membuat musik sesuai mood,
merender H.264 CRF 18 yuv420p BT.709, menulis `output/<tanggal>/<slug>/<slug>.srt`, lalu mencetak ffprobe.
Pastikan keluaran ffprobe: 1080×1920, 30/1, `pix_fmt=yuv420p`, durasi ≈ voice + 1,2 dtk.
Ambil beberapa frame dari MP4 untuk diperiksa sebelum melapor:
```bash
ffmpeg -v error -i <path MP4 dari log render: output/<tanggal>/<slug>/<slug>.mp4> -vf "select='not(mod(n\,300))',scale=270:-1,tile=8x1" -frames:v 1 <scratchpad>/strip.png
```

### 8. Revisi
Ubah naskah → `naskah <slug>` lagi → rekaman ulang oleh pengguna → transcribe → sesuaikan cue. Ubah visual → edit scene.json →
still → render. Ganti gaya seluruh video tanpa mengedit file: `--style <gaya>`.
`npm run ainemo -- studio <slug>` (jalankan di background) membuka Remotion Studio untuk scrub.

### 9. Paket unggah (sebelum pembersihan)
Platform pemilik: **YouTube Shorts, TikTok, Reels Instagram, Reels Facebook**. Tulis `projects/<slug>/paket.json`
(format di `engine/scripts/lib/paket.ts`: cover + judul/caption/hashtag per platform, bahasa Indonesia, fakta dari
naskah), lalu `npm run ainemo -- paket <slug>` → folder video yang sama `output/<tanggal>/<slug>/` (cover.jpg dari frame terbaik + teks per
platform; sumber & kredit model CC BY ditambahkan otomatis; batas karakter/hashtag diperiksa). Periksa cover.jpg.

### 9b. Setiap video selesai dirender → dua pertanyaan wajib
Akhiri laporan render dengan dua pertanyaan dari CLAUDE.md ("Penutup setiap proyek"): boleh dibersihkan (sebutkan
yang dihapus & disimpan)? dan topik berikutnya apa (format Judul / Durasi / Kategori / Format / Catatan)?

### 10. Final → pembersihan
Saat pengguna menyatakan video final, **konfirmasi dulu** apa yang akan dihapus (folder
`projects/<slug>/`, staging `engine/public/projects/<slug>/`, kode adegan kustom `engine/src/cinematic/pribadi/<slug>.tsx` + pendaftarannya di `pribadi/index.tsx`, serta bundle & cache render), lalu:
```bash
npm run ainemo -- clean <slug> --yes
```
Yang tersisa hanya folder video `output/<tanggal>/<slug>/` (MP4 + SRT + paket unggah) — nol adegan proyek lama yang tersisa atau didaur ulang untuk video berikutnya.

## Aturan yang dijaga engine (dan alasannya)

- **Di layar HANYA logo + subtitle** (keputusan pemilik 2026-12-14): tanpa judul, label data, legenda, atau teks lain.
  Komponen teks mati otomatis (`TEKS_LAYAR = false`); QA menolak teks selain subtitle.
- **Tanpa primitif polos**: setiap `type` adalah objek gabungan dari katalog. Bila butuh benda baru,
  tambahkan ke engine (lihat bawah), jangan memakai `box`/`sphere` — validator menolaknya.
- **Animasi hanya dari frame** (`useCurrentFrame` via `useT()`, `spring`, `random(seed)`): render
  paralel merender frame acak di banyak tab; apa pun yang bergantung jam/urutan akan berkedip.
- **Gaya standar sinematik**: validator memperingatkan adegan non-sinematik. Gaya lama tetap bisa dipilih
  (`--style`) hanya bila pengguna memintanya.
- **Layar penuh, dilarang latar kosong**: pemilik channel menolak video dengan langit/lantai kosong di
  atas atau bawah layar karena terasa mati. `src/scene/sets.ts` menata objek latar dalam koordinat kamera
  (jauh = layar atas, dekat = layar bawah) dan menjauhi zona panggung, sehingga subjek tetap terbaca.
  Transisi `fade` berupa kilatan terang (opasitas ≥ 22%), bukan layar putih. Saat menambah gaya/kamera
  baru, pastikan set masih menutupi bidang pandangnya (`still` akan memberi tahu).

## Memperluas engine

**Sinematik (utama):** komponen di `engine/src/cinematic` — lihat `references/sinematik.md`. Adegan bespoke per video →
`pribadi/<slug>.tsx`, daftarkan di `pribadi/index.tsx` (`PRIVATE_SCENES`, aturan 2026-12-15 — jangan di `registry.tsx`
dan jangan di `scenes/`, yang khusus adegan uji/umum); objek baru yang berguna lintas topik → tambahkan
ke `HEROES` di `templates.tsx` agar templat bisa memakainya. Material: `makeOrgan`/`makeHolo` (look.ts), cahaya
`Look` (ACES), emisif rendah (ACES memudarkan emisif kuat). Rasio 9:16: lebar terlihat hanya 0,56× tinggi.

**Gaya lama (hanya bila diminta):**

Struktur di `engine/src`: `scene/` (catalog, schema zod, timing), `three/` (kit, styles, CameraRig,
Atmosphere, SceneCanvas, `props/*`, `character/Character.tsx`), `overlay/` (logo, subtitle),
`audio/Soundtrack.tsx`. Skrip pipeline di `engine/scripts/` (Node menjalankan .ts langsung).

Menambah objek baru:
1. Buat komponen di `src/three/props/<kelompok>.tsx` dari beberapa `<P g={g.…} m={m(…)} />`,
   gunakan `useKit("prop" | "icon")` agar otomatis menyesuaikan keempat gaya.
2. Daftarkan di `PROPS` (`src/scene/catalog.ts`, dengan layer & deskripsi) dan di `REGISTRY`
   (`src/three/props/registry.tsx`).
3. `npm run ainemo -- catalog --out ../.claude/skills/ainemo/references/katalog.md`
4. Uji: tambahkan ke demo atau still proyek, lalu `npx eslint src scripts && npx tsc --noEmit`.

Jebakan yang pernah terjadi — hindari:
- **Jangan membuat ukuran geometri/opacity dari nilai per frame** (`g.cone(0.2 * t)`): factory
  meng-cache per ukuran → ribuan geometri bocor. Pakai geometri tetap + `s` (scale).
- **Mutasi objek three (kamera, buffer) di render body atau `useLayoutEffect`**, bukan `useEffect`:
  `ThreeCanvas` memanggil `advance()` di `useEffect`-nya sendiri sebelum milik anak → jitter 1 frame.
- Skrip Node: import dengan ekstensi `.ts`, `import type` untuk tipe, tanpa parameter property/enum
  (Node hanya menghapus tipe; `erasableSyntaxOnly` di tsconfig menangkapnya).
- Tanda baca disimpan di `captions.json` (penanda akhir kalimat untuk paging subtitle);
  titik/koma baru disembunyikan saat tampil.

Uji engine tanpa proyek: `npm run ainemo -- demo [--style s] [--video]` (demo empat gaya).
Untuk API Remotion, ikuti skill resmi `remotion-best-practices`.
