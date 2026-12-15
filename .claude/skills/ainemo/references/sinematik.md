# Gaya sinematik — standar visual permanen channel pengguna

Disetujui pemilik channel pada 2026-12-12 (video *Bahaya Merokok*): **"ini baru gaya animasi yang aku mau"**.
Setiap video baru WAJIB memakai gaya ini untuk semua adegan. Gaya lama (lowpoly/isometric/flat3d/combo +
karakter di set lingkungan) ditolak keras karena terasa kartun, ramai, tidak nyambung, dan kameranya datar.

**Nama gaya:** *3D Cinematic Explainer* — animasi penjelas 3D bergaya **visualisasi ilmiah/teknik**
(seperti animasi medis 3D dan render produk/makro) yang dipadu **grafis HUD/FUI** (antarmuka futuristik:
grid pemindai, panel data, angka berhitung) dalam palet gelap "tech". Disingkat: **sinematik realistis + HUD**.

## Enam prinsip (dari keluhan pemilik — jangan dilanggar)

1. **Literal.** Setiap kalimat narasi punya satu gambar yang memperlihatkan *persis* hal yang diucapkan.
   Subjek yang dibicarakan memenuhi frame (organ, molekul, partikel, peta, bola dunia, kerumunan, benda).
   Uji: bila suara dimatikan, penonton tetap paham apa yang sedang dijelaskan.
2. **Data = visual proporsi yang benar, TANPA teks di layar (revisi pemilik 2026-12-14).** Angka diucapkan narasi dan
   terbaca di subtitle; layar memperlihatkannya lewat visual 3D yang akurat (16 dari 70 ikon = 1,6 juta dari 7 juta; 9 dari
   10 menyala; kurva 3D tumbuh; ikon kaca ✓/✗/peringatan). Di layar hanya logo + subtitle — `Stat`/`Headline`/label
   lain mati otomatis (`TEKS_LAYAR = false`). Jangan mengarang angka yang tidak ada di naskah.
3. **Latar kontekstual & tenang.** Gelap bergradien (`Backdrop`) + grid pemindai (`GridWall`) + bokeh
   halus (`Bokeh`) + elemen yang relevan (asap, sel darah, jaringan). DILARANG dekor acak (bentuk
   geometris melayang, pohon/rumah/pulau, perabot) — layar penuh harus dicapai dengan isi yang relevan.
4. **Kamera selalu bergerak.** Setiap adegan: `Camera` berkeyframe Catmull-Rom (dolly, orbit, crane,
   mengikuti partikel, terbang di dalam pembuluh). Tidak ada shot diam. Potongan antar-adegan otomatis
   memakai potong-zoom (skala 1,07→1 + blur + kilat tipis, `CineEntry` di SceneCanvas).
5. **Jelas & berkelas.** Satu ide per layar, komposisi bersih, warna dari satu palet, cahaya lembut,
   material organ realistis (urat, kilap basah, SSS palsu), hologram kaca untuk tubuh.
6. **Terlihat NYATA (revisi pemilik 2026-12-12, video Membedah CPU).** Benda yang dijelaskan narasi wajib tampak
   seperti benda aslinya — gayanya tetap modern, tapi wujud, proporsi, material, dan detailnya realistis. Lihat
   "Protokol realisme" di bawah. Hanya elemen penjelas (garis aliran, label, siklus, cahaya data) yang boleh grafis.

## Tata letak layar 1080×1920

| Zona | y (px) | Isi |
|---|---|---|
| Logo | kanan atas | otomatis |
| Subjek 3D | 220–1400 | objek pahlawan memenuhi layar (tidak ada label yang menutupi — teks di layar dimatikan) |
| Grafik garis | 900–1400 | `Ecg` / `ClockWave` (garis tanpa tulisan) boleh |
| Subtitle | ≈1560 | otomatis (diturunkan 2026-12-12), jangan ditutup apa pun; grafik bawah maks. y 1420 |

Rasio vertikal: lebar terlihat = 0,56 × tinggi terlihat. Pada fov 32 dan jarak d, tinggi terlihat ≈ 0,57·d.
Benda lebar (rokok, peta, barisan) → miringkan/diagonalkan, atau gerakkan kamera menyusurinya.

## Keterangan teks — DIHAPUS (keputusan pemilik 2026-12-14, permanen)

Di layar animasi **hanya logo brand + subtitle**. Tidak ada keterangan teks apa pun (judul, angka besar, label, legenda,
langkah, putusan ✓/✗ bertulisan, hitung mundur, HUD suhu, nama siklus). Engine: `TEKS_LAYAR = false` di `labels.tsx`
mematikan `LabelColumn`, `Stat`, `Headline`, `Legend`, `Loop`, `CompareBars`, `BigBit`, `Countdown`, `Verdict`, `Steps`,
`TempHud` di semua video (adegan lama ikut bersih tanpa diubah). QA mencatat `✖ [QA] … teks di layar` bila ada teks lain
selain subtitle dan gerbang render menolak. Pengganti visual: proporsi/kerumunan 3D, `KurvaData3D`, `IkonKaca`, warna
merah/hijau, sinar-X, dan narasi. Tulisan yang memang tercetak pada benda 3D nyata (angka penggaris, papan/nomor kamar, layar HP, cap kaca, dial jam)
BOLEH tetap ada (keputusan pemilik 2026-12-14) — itu bagian benda, bukan keterangan. Jangan membuat komponen teks overlay baru. (Aturan lama tentang panel label, ukuran
`Headline`/`Stat`, dan `LabelColumn` tidak berlaku lagi.)

## Protokol realisme (wajib untuk setiap benda nyata)

1. **Riset wujud dulu.** Sebelum memodelkan benda baru, cari referensi (WebSearch: "<benda> anatomy / teardown /
   cross section / close up photo") dan tulis 5–8 ciri visual pengenal di catatan (bentuk siluet, proporsi, bahan,
   warna asli, detail kecil, tekstur). Contoh CPU: substrat PCB hijau berlapis, tutup logam nikel brushed dengan bibir,
   kapasitor SMD cokelat berujung perak, bantalan emas di bawah, die silikon berkilau pelangi berisi blok inti & cache.
2. **Proporsi & skala asli** (rasio tebal/lebar, ukuran relatif antar-bagian). Jangan "kartun" (terlalu tebal/bulat).
3. **Material PBR yang benar:** logam `metalness 1` + roughness 0,3–0,5 (bukan 0,1 → silau) + tekstur brushed/
   goresan; plastik/keramik roughness 0,4–0,7; kaca `MeshPhysicalMaterial` (clearcoat, transmission kecil);
   silikon/wafer `iridescence`. Selalu beri tekstur prosedural (`canvasTex`: noise, goresan, pola sirkuit, sisik),
   jangan warna polos rata.
4. **Detail sekunder** memberi kesan nyata: tepi membulat (`RoundedBoxGeometry`), sambungan, sekrup, kontak, celah,
   label kosong, debu halus. Minimal 3 tingkat detail (bentuk besar → komponen → tekstur mikro).
5. **Cahaya & lensa sudah otomatis** di `CineCanvas` (`postfx.tsx` + lingkungan studio di `stage.tsx`):
   lingkungan pantulan studio foto produk (softbox atas, strip hangat kiri, strip dingin kanan), bayangan lembut,
   oklusi ambien GTAO, depth of field yang fokus ke titik bidik kamera (jarak dekat = makro dangkal), bloom
   ambang tinggi, butir film + aberasi kromatik tipis. Atur per adegan lewat `<CineCanvas fx={{ dof, bloom, ao, grain }}>`
   (`fx={false}` mematikan). Untuk close-up makro naikkan `dof` 1,5–2.
6. **Hindari yang merusak realisme:** emisif > 0,5 di permukaan besar (bloom meledak), cahaya aditif besar di depan
   kamera, metal roughness < 0,3 menghadap softbox (putih terbakar), warna jenuh mencolok pada benda yang aslinya netral.
7. **Uji:** lihat still close-up — "apakah ini bisa lolos sebagai render produk/foto makro?" Bila belum, tambah detail
   atau perbaiki material sebelum render.

## Riset sumber (keputusan pemilik 2026-12-12: pemilik tidak menyediakan bahan)

Setiap topik WAJIB diriset luas sebelum naskah ditulis — pemilik mengandalkan ketelitianmu:
1. Minimal **6 pencarian berbeda** (WebSearch) dari beberapa sudut: cara kerja, angka/statistik, anatomi/bagian
   (teardown, cross section, diagram), sejarah singkat, mitos yang sering salah, dan foto rujukan wujud.
2. Baca isi halaman yang menentukan (WebFetch), jangan hanya cuplikan hasil pencarian.
3. Prioritas sumber: jurnal/universitas, lembaga resmi (WHO, NASA, Kemenkes, BMKG, dsb.), dokumentasi produsen,
   media teknologi/sains bereputasi. Wikipedia & blog hanya sebagai petunjuk ke sumber primer.
4. **Setiap angka di naskah dicek di ≥ 2 sumber independen.** Bila sumber berbeda, pakai yang paling konservatif
   dan beri kata pengaman lisan ("sekitar", "hingga", "lebih dari").
5. Catat di `## Sumber`: judul + URL + klaim apa yang didukung. Catat juga 5–8 ciri wujud benda (untuk Protokol
   realisme) di `## Catatan visual`.

## Model 3D nyata (CC0) — untuk benda yang rumit bentuknya

Pemilik mengizinkan (2026-12-12) memakai model 3D gratis berlisensi bebas. Dua sumber dipasang:
- **Poly Haven** (±520 model, semua CC0 — tanpa atribusi), md5 tiap berkas diperiksa.
- **Sketchfab** (ribuan model; hanya lisensi **CC0** dan **CC Attribution** yang diterima — bebas komersial dan boleh
  diubah). Butuh token API pemilik, yang ia isi sendiri di studio → ⚙ Pengaturan (disimpan di `engine/.secrets.json`;
  jangan pernah menyalin token ke chat/kode/log). Kredit CC BY dicatat di `LICENSE.json` dan otomatis masuk
  deskripsi paket unggah. Id berbentuk `skf:<uid>`.
`asset-search` menampilkan hasil keduanya; pilih model dengan poligon wajar (5k–80k) dan bentuk paling mirip aslinya.
```bash
npm run ainemo -- asset-search laptop circuit      # kata bahasa Inggris; tampil id, ukuran asli (cm), poligon
npm run ainemo -- asset circuit_board [--res 2k]   # → engine/public/assets/models/<id>/ (pustaka bersama, tidak ikut dibersihkan)
npm run ainemo -- asset skf:<uid>                 # Sketchfab (butuh token di ⚙ Pengaturan studio)
```
- Pakai di adegan: `<Model src="assets/models/<id>/<id>.gltf" size={2} explode={…} tweak={(m)=>…} />`
  (`src/cinematic/model.tsx`; ukuran dinormalkan, bayangan otomatis, `anim`+`time` untuk animasi bawaan).
- Model yang dipasang manual oleh pengguna (folder apa pun di `engine/public/assets/models/` berisi .glb/.gltf) boleh dipakai bila
  Catatan meminta. Wajib ada `LICENSE.json` di folder itu; bila tidak ada atau lisensinya NC/ND/tidak jelas, JANGAN dipakai dan
  sebutkan di ringkasan. Panduan pengguna: `MENAMBAH-ASET-3D.md` (edisi kit).
- Templat cepat: `"cinematic": "model-showcase"` dengan `params.src`, `beats.explode` / `beats.assemble`.
- Utamakan model asli bila tersedia & cocok; bila tidak ada (organ, chip mikro, isi kulkas), bangun prosedural
  sesuai Protokol realisme. Gabungan terbaik: model asli untuk wujud luar + potongan/cutaway prosedural untuk isi.
- Selalu cek still: skala (pakai `sizeCm` dari asset-search agar proporsi antar-benda benar), material tidak gelap.

## Hook detik 0–1 & penutup seri

- **Adegan pertama langsung tajam** (engine: tanpa blur masuk, hentakan zoom 1,12→1 dalam 0,45 dtk). Frame 0 sudah
  memperlihatkan subjek utama dengan kamera yang sudah bergerak cepat (dolly/whip), plus `impact` SFX di 0,0–0,2 dtk.
  Jangan membuka dengan latar kosong, judul, atau fade.
- **Seri "Membedah …" ditutup tampilan meledak (exploded view):** adegan terakhir memperlihatkan semua komponen
  yang dibahas terurai melayang (model asli `explode`, atau komponen prosedural digeser per bagian), dengan label
  berpanel tiap komponen, lalu menyatu kembali di kalimat penutup. Ini ciri khas seri.

## Teknik transisi sinematik (disetujui pemilik 2026-12-12)

- **Sinar-X (luar → dalam):** cangkang benda menjadi kaca hologram bertepi cahaya sehingga isinya terlihat, tanpa
  potongan. Model: `<Model … xray={ramp(t, a, a + 1.2)} xrayColor={accent} />`. Benda prosedural: bungkus dengan
  `<XRay amount={…}>` (`src/cinematic/xray.tsx`); isi diletakkan DI LUAR pembungkus agar tetap padat.
  Templat: `model-showcase` + `beats.xray`. Pakai di setiap "Membedah": momen "mari kita lihat ke dalam".
- **Match-cut:** bentuk/komposisi di akhir adegan sama dengan awal adegan berikutnya (kotak chip → kotak sel,
  lingkaran kipas → lingkaran planet). Set `"transition": "match"` pada adegan yang BERAKHIR dengan bentuk itu:
  adegan berikutnya masuk tanpa blur/kilat, hanya dorongan halus + swoosh pelan. Rancang kamera kedua adegan
  agar bentuknya di posisi & ukuran layar yang sama (pusat layar, ±40 % lebar). Minimal 2 match-cut per video.
- **Loop visual saja:** `"loop": true` boleh untuk gambar akhir yang mirip detik 0, tetapi narasi akhir WAJIB tuntas, tidak menggantung (naskah.md → Struktur no. 6, aturan pemilik 2026-12-13).

## Palet (pilih satu rumah warna per adegan; konsisten per babak)

`PALETTES` di `engine/src/cinematic/templates.tsx`: `blue` (sains, data dunia, otak), `amber`
(kimia, peringatan, uang, sejarah), `red` (bahaya, darah, jantung tegang, kematian), `teal`
(pemulihan, solusi, sehat), `violet` (psikologi, misteri, fakta unik). Babak "masalah" → blue/amber/red,
babak "solusi/penutup" → teal. Aksen data: AMBER `#ffb547`, RED `#ff3b4f`, TEAL `#2fe0c0`, CYAN `#6fd3ff`.

| Kategori (12, revisi 2026-12-12) | Palet dominan |
|---|---|
| Cara Kerja & Mekanisme | blue (+amber untuk panas/gesekan) |
| How to & Survival | red/amber (bahaya, langkah salah) → teal (langkah benar, selamat) |
| Simulasi "What If" | violet/red (skenario ekstrem) + blue (antariksa) |
| Tubuh & Medis (X-Ray) | red/amber (masalah) → teal (pemulihan) |
| Mitos vs Fakta | violet/red (mitos) → teal (fakta) |
| Sains & Alam | blue (+teal) |
| Teknologi & Inovasi | blue (+teal) |
| Sejarah & Rekonstruksi | amber (+teal) |
| Geografi & Fakta Dunia | blue |
| Psikologi & Kebiasaan | violet (+blue) |
| Makanan & Gizi | amber (+teal) |
| Uang & Ekonomi | amber (+teal) |

Kategori tidak pernah mengubah gaya: semua tetap 3D Cinematic Explainer (sinematik realistis + HUD).

## Cara membangun adegan

scene.json per adegan (lapisan/shots/set TIDAK dipakai untuk adegan sinematik):

```json
{ "id": "paru", "cue": "Asapnya mengendap di", "cinematic": "crowd-ratio",
  "beats": { "stat": 2.49 },
  "params": { "total": 10, "highlight": 9, "cols": 10, "value": 9, "suffix": " dari 10", "kicker": "hampir",
              "label": "kematian kanker paru akibat rokok", "palette": "red" } }
```

`beats` = detik kata kunci **relatif awal adegan** (ambil dari captions.json: detik kata − detik awal adegan).
Label, angka, dan aksi harus jatuh tepat pada kata yang mengucapkannya.

### A. Templat umum (`src/cinematic/templates.tsx`) — cepat, untuk kalimat data/umum

| `cinematic` | Untuk | params | beats |
|---|---|---|---|
| `stat-hero` | satu angka besar + objek 3D | hero, value, from, decimals, prefix, suffix, kicker, label, headline, accent, palette, level, size, count | headline, stat |
| `crowd-ratio` | "X dari Y orang", proporsi populasi | total, highlight, cols, value, decimals, suffix, kicker, label, unit, hiLabel, headline, palette | headline, stat |
| `compare-bars` | perbandingan dua kelompok (lebih pendek/lebih banyak) | rows [{label,color?}], gap, gapLabel, hero, value, prefix, suffix, kicker, label, palette | bars, stat |
| `cycle` | siklus/kecanduan/kebiasaan berulang | nodes [..], hero, headline, accent, palette | loop, headline |
| `hero-headline` | kalimat tanpa angka | hero, headline, accent, palette, level, ecg (bpm garis EKG) | headline |

`hero` tersedia: heart, lungs, brain, globe, hourglass, cross, body, cigarette. `level` 0..1 = efek objek
(tar paru, cahaya otak, titik merah bola dunia, pasir jam).

### B. Adegan bespoke per topik (`src/cinematic/pribadi/<slug>.tsx`, daftar di `pribadi/index.tsx`) — untuk visual inti yang khas

Templat saja terasa generik. Hook (adegan 1) dan 2–4 adegan inti WAJIB bespoke: proses yang diceritakan
digambarkan sebagai kejadian (zat mengalir ke organ, molekul merebut tempat, rokok terurai jadi partikel,
peta menyala). Adegan bespoke per video ditulis di `src/cinematic/pribadi/<slug>.tsx` dan didaftarkan di
`src/cinematic/pribadi/index.tsx` (`PRIVATE_SCENES`) — BUKAN di `registry.tsx` (aturan 2026-12-15: adegan video tidak
boleh bercampur dengan engine). Lorong hotel bersama: `hall.tsx` (`Hall`, `Ruler`, `CountBadge`); utilitas `beat`/`Lights`:
`umum.tsx`. Bila ada, contoh lengkap di `pribadi/merokok*.tsx` (nikotin→otak, dopamin, tar paru, peta, penutup).

Kerangka adegan bespoke:

```tsx
export const NamaAdegan: React.FC<CineProps> = ({ beats, dur }) => {
  const t = useSec();                                   // detik relatif adegan
  const kunci = beat(beats, "kata", 2.4);               // detik kata kunci
  const k = ramp(t, kunci, kunci + 1);                  // 0→1 animasi
  const shots: CamKey[][] = useMemo(() => [[
    { t: 0, pos: [2.4, 1, 6], look: [0, 0.4, 0], fov: 32 },
    { t: kunci, pos: [-1.6, 0.7, 5.4], look: [0, 0.3, 0] },
    { t: dur, pos: [-0.3, 0.5, 4.6], look: [0, 0.3, 0] },
  ]], [kunci, dur]);                                    // >1 rangkaian = cut di dalam adegan
  return (
    <CineCanvas bg="#04060c" overlay={<>
      <Hud opacity={0.4} />
      <Stat at={kunci} until={dur} value={70} suffix=" juta" kicker="diperkirakan" label="perokok aktif" color={AMBER} />
    </>}>
      <Camera shots={shots} /> <Lights />
      <Backdrop top="#0b1b38" bottom="#02040a" glow="#1b4f86" />
      <GridWall at={[0, 0.3, -3]} color="#3aa8ff" /> <Bokeh color="#8fcfff" />
      {/* subjek literal di sini */}
    </CineCanvas>
  );
};
```

## Templat & visual program B/E (permanen sejak 2026-12-14) — `src/cinematic/templat.tsx`

**Templat scene.json** (`"cinematic": "<kunci>"`, semua lolos QA D & layar penuh). Sejak 2026-12-14 params teks
(`headline`, `accent`, `label`, `value`, `kicker`, `suffix`) DIABAIKAN — teks di layar dimatikan; benar-salah memakai ikon
kaca 3D ✓/✗ di atas manekin:
- `xray-organ` — tubuh hologram kaca → kamera masuk ke organ yang menyala. params `organ` (heart | lungs | brain),
  `headline`, `accent`, `label`, `value`, `suffix`, `kicker`, `palette`. beats `zoom`, `stat`.
- `benar-salah` — dua manekin berdampingan: kiri ✗ SALAH (merah), kanan ✓ BENAR (hijau), berkas cahaya di atas masing-masing.
  params `salah`/`benar` = `{ "gerak": "..." }`, `palette`. beats `salah`, `benar` (ikon ✗/✓ muncul).
  gerak: `berdiri | jalan | lari | duduk | berdiri-dari-duduk | angkat | dorong | tarik | tunjuk-atas | tunjuk-bawah`
  (jalan/lari/dorong di tempat dengan lantai bergaris yang ikut bergeser). Gerak "salah" khusus topik (mis. mengangkat
  sambil membungkuk) = gerak baru → dibuat saat dibutuhkan (program A).
- `cutaway-model` — model GLB dipotong bidang bergerak, isi terlihat, cincin cahaya di tepi potong. params `src`, `size`,
  `normal` [x,y,z], `offset`, `headline`, `palette`. beats `cut`, `uncut`. (Bongkar model GLB tetap `model-showcase` + `beats.explode`.)
- `kurva-data` — kurva data 3D tumbuh (tabung bercahaya + titik + bidang di bawah). params `values` [..], `headline`,
  `accent`, `label`, `value`, `decimals`, `suffix`, `kicker`, `palette`. beats `draw`, `stat`.
- `ikon-kaca` — ikon kaca hologram besar (inti menyala + tepi fresnel) + berkas debu. params `bentuk`
  (centang | silang | peringatan | hati | petir | panah), `headline`, `accent`, `label`, `value`, `suffix`, `kicker`,
  `palette`. beats `headline`, `stat`.

**Komponen untuk adegan bespoke** (`pribadi/<slug>.tsx`):
- `<Bongkar t at back? parts={[{ node, dir, dist, delay?, spin? }]} />` — exploded view benda prosedural apa pun.
- `<Cutaway amount normal size offset edge>…</Cutaway>` — bidang potong bergerak untuk benda prosedural ATAU `<Model>` GLB.
- `<SinarDebu from to radius color count t opacity />` — partikel volumetrik (berkas cahaya + debu melayang).
- `<KurvaData3D values k color t />` — kurva data 3D di dalam adegan.
- `<IkonKaca bentuk color />` — ikon kaca untuk status/larangan/peringatan di dalam adegan.
- Contoh pemakaian & uji: `scenes/uji-templat.tsx` (Bongkar peti/kardus/kursi, Cutaway peti berisi kardus).

**Visual yang sudah ada sebelumnya (dipakai, bukan dibuat ulang):** sinar-X `XRay`/`applyXray`, match-cut
`"transition": "match"`, depth-of-field `PostFX dof` (aktif lewat `CineCanvas fx`), potong-zoom `CineEntry`.

**Galeri katalog (program G):** `docs/katalog-visual.html` — tunjukkan ke pemilik saat memilih visual. Item baru yang di-ACC
WAJIB ditambahkan: entri di `docs/katalog/scene.json` + `docs/katalog/meta.json` → salin ke `projects/katalog/` → `still katalog`
→ `node scripts/katalog.ts` → hapus `projects/katalog/`.

## Pustaka komponen (`engine/src/cinematic`)

- **stage.tsx**: `CineCanvas` (kanvas + vinyet + overlay 2D), `Camera` (keyframe Catmull-Rom, goyang genggam,
  roll, fov; beberapa rangkaian = cut), `Backdrop`, `GridWall` (rot untuk lantai), `Bokeh`, `Dots` (titik
  bercahaya per frame; `onTop` agar tampak menembus organ), `Glow` (halo additive), `Smoke` (asap
  bertekstur, arah bebas), `useSec`.
- **look.ts**: material `makeHolo` (kaca hologram fresnel + garis pindai), `makeOrgan` (jaringan, urat,
  uTar bercak tar, uGlow, uDesat layu, fog), `makeBackdrop`, `makeDots`, `makeGrid`, noise `fbm`/`rnd`
  deterministik, `ramp/easeOut/easeInOut`.
- **anatomy.tsx**: `GlassBody` (dada-kepala hologram), `Brain` (gyrus), `Lungs` (+bronkus; tar, desat, napas),
  `Heart` (+aorta; beat, strain, desat), `heartbeat(t, periode)`, `bloodCellGeo` (sel darah bikonkaf),
  `Molecule` (O2/CO), `Cigarette` (burn, dissolve, ember, part whole/filter/tip).
- **props2.tsx**: `Crowd` (piktogram orang instanced, hi = sorot), `DotGlobe` (bola dunia bertitik, titik
  merah = deaths), `IndonesiaMap` (siluet pulau disederhanakan + titik populasi; `llToXZ` untuk lon/lat),
  `Hourglass`, `RingGauge` (cincin persentase), `MedCross`.
- **tech.tsx** (seri "Membedah", 2026-12-12): `CpuChip` (substrat PCB, kapasitor SMD, bantalan emas, die
  beriridesen, tutup logam `lid` 0..1 yang terangkat), `DIE` + `dieXZ` + `DieHighlight` (sorot inti/cache/ALU/decoder),
  `TransistorField` (FinFET instanced; `active(i,j)` = cahaya kanal), `Transistor` (close-up; elektron mengalir saat
  `on`), `GlyphRain` (digit 0/1 menghadap kamera), `PixelScreen` (gambar tersusun piksel), `Ruler` + `LightBeam`
  (`RULER_CM`), `RamStick`, `Keyboard`, `SandPile` (butir berkumpul ke titik), `Wafer`, `HairStrand`,
  `DataFlow` (paket data di sepanjang polyline). Teknik zoom keluar "powers of ten": skala grup eksponensial
  (contoh `CpuRambut`). Contoh lengkap: `pribadi/cpu.tsx` (bila ada).
- **fridge.tsx** (seri "Membedah Kulkas", 2026-12-12): `Fridge` (kulkas 2 pintu inox prosedural, satuan meter: pintu `door`/
  `freezerDoor` berengsel, gasket `gasketGlow`, rak kaca + laci + isi makanan `FOOD`, lampu dalam, `xray` cangkang, `explode`
  tampilan meledak per komponen), sirkuit refrigeran `CIRCUIT` (6 ruas: buang, kondensor berliku+kawat, drier, kapiler bergulung,
  evaporator berembun `frost`, hisap) + `CircuitPipes` (`glow` per ruas, `heat`) + `RefrigerantFlow` (partikel berwarna suhu
  jingga→biru-es, `focus` ruas), `circuitPoint(seg,f)`, `Compressor` (hermetik; `inner` stator/rotor/piston, `phase`, `xray`),
  `pistonX`/`PISTON`, `Isobutane` (molekul C4H10 bola-batang), `Manometer` (`value` 0..1), `Thermostat` (kenop + LED),
  `Bacteria` (`clock` terintegrasi + `activity`), `HeatFlow` (aliran panas/dingin lengkung dari→ke, warna berubah).
  Contoh lengkap: `pribadi/kulkas.tsx` (bila ada) (makro kondensasi di pipa, pipa kapiler dengan laju kontinuitas, kompresor cutaway).
- **car.tsx** (video "Cara Selamat Mobil Tenggelam", 2026-12-12): `Sedan` (sedan prosedural: cat metalik clearcoat, kaca gelap,
  velg palang, lampu, spion, garis pintu; `xray` + `Engine` blok mesin berpendar), `Cabin` (interior kemudi kanan: dasbor, setir,
  jok kain, konsol, panel pintu + tombol jendela `switchPress`, kaca turun `windowDown`/`windowGone`; **`cut` = kabin potongan**:
  sisi penumpang dibuka + garis tepi bercahaya → kamera melihat kabin dari samping, cara andal membingkai interior 9:16),
  `Seatbelt` (`on` 1→0 sabuk tergulung, `press` tombol merah, `glow`), `Dummy` (manekin uji tabrak bersendi dewasa/`child`,
  pose sudut sendi `Pose`/`posePart`/`mixPose`, preset `SEATED`), air: `WaterSurface` (riak normal-map tileable), `WaterVolume`
  (kotak keruh; `inside` untuk kamera di dalam), `LightShafts`, `Bubbles`, `Splash`, `Foam` (busa garis air), `Embankment`
  (tanggul jalan + pagar jebol + lampu jalan + pohon), `Riverbed`; `PressureArrows` (panah tekanan ∝ kedalaman), `GlassBreaker`,
  `Cracks` (retak menjalar dari titik, `clip`), `Shards` (butiran kaca tempered), `LaminatedSection`, `GlassLabel`, `Phone`.
  Contoh lengkap: `pribadi/mobil.tsx` (bila ada).
- **[LEGACY — jangan dipakai untuk video baru] human.tsx** (2026-12-12): `Human` = manusia nyata dari model rigged Sketchfab CC BY (`HUMANS.eric` pria, `HUMANS.carla`
  wanita; Renderpeople, diunduh ke pustaka bersama), digerakkan dengan `Pose` yang SAMA dengan `Dummy` (retarget berbasis arah
  ruas: tidak bergantung sumbu tulang). `refJoint(pose, "rWrist")` = posisi sendi untuk menempelkan benda ke tangan.
  **Pakai `Human` untuk setiap adegan yang menampilkan manusia** (permintaan pemilik). Kredit CC BY: cantumkan path model di
  `params.models` adegan pertama scene.json agar otomatis masuk paket unggah. Model lain: studio `POST /api/asset {id:"skf:<uid>"}`
  (rig harus bernama hip/spine_01/neck/head/upperarm_l/lowerarm_l/hand_l/upperleg_l/lowerleg_l/foot_l/ball_l — gaya UE/Renderpeople).
- **[LEGACY] motion.ts** (video "Cara Bertahan di Ruangan Penuh Asap", 2026-12-13) — **gerak manusia buatan sendiri tanpa mocap**:
  `<Human src body={body(fn, place)} lHand={…} rHand={…} />`. `fn(d: Dims) → Local` adalah resep gerak; `Dims` = ukuran tubuh
  yang dibaca langsung dari rig (paha, betis, lengan, bahu…) sehingga kontak tangan/lutut tepat untuk model apa pun. Mesin:
  IK dua ruas pergelangan (`ik2`, siku ditekuk ke `pole`), arah ruas tubuh/kaki, `pelvisPitch`, puntiran telapak/kepala
  (`twist`, `headTwist`). Resep: `standLocal` (napas, menoleh, `arms:"guard"`), `kneelLocal(k)` (pergelangan kaki terkunci,
  antisipasi condong), `crawlLocal(phase)` (pola diagonal tangan-lutut, fase tumpu/ayun terkunci di lantai, panggul naik-turun &
  bergeser, `low` = merangkak rendah), `kneelReadyLocal`, penimpa lengan `reachRight/reachLeft` (sasaran lokal; punggung tangan
  menghadap sasaran), `withCloth` (kain ke hidung-mulut), `leanBy`, `mixLocal` (transisi antar-resep), `shiftLocal`,
  `toLocal/toWorld`. Benda di tangan: prop `lHand/rHand` (sumbu +y = arah jari). Nama tulang berawalan (mis. `rp_nathan_…_hip`)
  dikenali otomatis. Contoh lengkap: `pribadi/asap.tsx` (bila ada). Tips: berlutut memajukan panggul ±0,38 m — beri jarak ke dinding/pintu.
- **[LEGACY sebagai standar; `reach`/`fitReach`/`clipFrame` pose diam masih dipakai manekin] actor.tsx**: `<Actor src at frame held qa>`.
  DASAR gerak = rekaman manusia nyata (mocap CMU, `mocap/cmu-clips.json`: `crawl` 111_03 berdiri→turun→merangkak→bangun,
  `kneelReach` 23_03 berlutut satu lutut + meraih, `phone` 80_25 tangan kiri ke telinga, `phoneR` 79_36), dijangkar pada detik
  aksi (`ANCHOR`). LOGIKA koreksi otomatis: orientasi penuh tulang (panggul/dada ikut basis rekaman), telapak DIUKUR dari tulang
  jari asli (kalibrasi lengkung jari + simetri kiri-kanan), puntiran dibagi lengan bawah↔tangan, kontak terkunci (`clipFrame`:
  tangan/lutut di lantai, telapak rata, tangan sejajar lantai, jari lurus), `fitReach` (badan condong bila lengan tak sampai ke
  sasaran apa pun), aturan tangan mendekati lantai, lantai & badan diukur dari tulang asli (pergelangan diangkat IK, ujung jari
  tak menembus, tangan didorong keluar badan), jari ABSOLUT (`flat/relaxed/touch/grip/fist`), sasaran khusus `reach(..., {back,
  surface})` = sentuh dengan PUNGGUNG tangan, `phoneToEar` = telinga dari tulang kepala asli, `held` = benda menempel di telapak
  asli. **QA wajib sebelum render**: `node ~/qa/run.mjs <engine> crawl|door|phone t0 t1` (STEP=0.0333) — harus 0 pelanggaran
  (atau hanya di bagian yang tidak dipakai). Klip uji di `scenes/uji.tsx` (`uji-merangkak/pintu/telepon`, param `qaT/qaA`).
  Data baru: ambil BVH CMU dari github.com/meshula/cmu-mocap lewat halaman studio (fetch raw.githubusercontent), ubah ke format
  ringkas, tulis lewat PUT /api/projects/<slug>/script (cadangkan script.md dulu, pindahkan ke mocap/, kembalikan naskah).
  Pelajaran video asap v1 (DITOLAK pemilik): pose tulisan tangan + puntiran tebakan = telapak terlipat, tangan tembus badan,
  HP tak tergenggam. Jangan ulangi; selalu Actor + QA angka + klip uji disetujui pemilik.
- **hotel.tsx** (2026-12-13): `Corridor` (lorong hotel potongan: karpet bermotif, wallpaper + wainscot, `RoomDoor` bernomor,
  lampu dinding/plafon + pendar menembus asap, `Lift`, tepi potongan bercahaya), `StairDoor` (pintu darurat: `heat` merah
  berdenyut + cahaya celah, `cool` biru, `open` menjauhi lorong), `SmokeSlab` (lapisan asap pekat lembar bertekstur, tepi bawah
  `bottom` bergulung — **pakai MeshBasicMaterial**: ShaderMaterial/SpriteMaterial tembus tidak tampil di pipeline PostFX saat ini),
  `FireGlow`, `HotelRoom` (jendela kota malam, gorden, ranjang, pintu + `RolledTowel`), `Cloth`, `KeyCard`, `Lever`.
- **labels.tsx** (2D) — SEMUA KOMPONEN TEKS DIMATIKAN 2026-12-14 (`TEKS_LAYAR = false`); yang tetap tampil hanya grafik tanpa tulisan (`Hud` bingkai, `Ecg`, `ClockWave`, `WaterFX`). Daftar lama: `Stat` (kicker, prefix/suffix, desimal id-ID), `Headline` (accent berwarna), `Legend`,
  `Ecg` (bpm berubah mulus), `Hud`, `Loop` (siklus; `times` per simpul, `active` = simpul disorot), `CompareBars`,
  `ClockWave` (gelombang kotak detak jam), `BigBit` (digit 1/0 besar + menyala/padam), `Countdown` (HUD hitung mundur cincin
  mm:ss, merah berdenyut < 15 dtk), `TempHud` (HUD suhu Remotion + termometer FUI real-time, kiri atas di atas `LabelColumn`,
  warna otomatis merah panas → biru es), `Verdict` (centang/silang berpanel: langkah benar/salah), `Steps` (daftar langkah bernomor
  dengan sorotan aktif), `WaterFX` (kaustik + gelembung di pita atas/bawah untuk adegan air — mengisi tepi layar).

Benda baru untuk topik lain (mis. ginjal, gigi, uang, gedung, satelit, DNA, virus): buat di props2.tsx
(atau berkas baru) dari geometri gabungan + `makeOrgan`/`makeHolo`/MeshStandardMaterial — realistis-modern,
bukan kartun. Bila dipakai di banyak topik, tambahkan juga ke `HEROES` di templates.tsx.

- **kapsul.tsx** (2026-12-16, TOKOH UTAMA `TokohUtama`/`TOKOH_UTAMA` + KARAKTER TAMBAHAN; disetujui pemilik 2026-12-16): `Kapsul` props `{ at, frame, jenis: "bapak"|"ibu"|"cowok"|"cewek", baju?, celana?, kulit?, rambut?: "sanggul"|"panjang"|"kerudung", kerudung?, lengan?: "pendek"|"panjang", warnaRambut?, sepatu?, perut?, held? }` — cowok/cewek = anak muda ±24 th (kaos lengan pendek, jeans/kulot, sneakers putih); rangka = `solveMannequin`, jadi semua gerak di `gerak/*.ts` langsung dipakai. Klip uji: `scenes/uji-kapsul.tsx` (`uji-kapsul`, params view lebar|wajah, rambut, kelompok dewasa|muda).
- **manekin.tsx** (2026-12-13, STANDAR KARAKTER): `Mannequin`, `MANNEQUIN`, `solveMannequin`, `manToWorld` — lihat "Karakter manekin".
- **merangkak.ts** (2026-12-13, disetujui pemilik): `crawlGait(t)`, `crawlDist(t)`, `GAIT` — pola siklus prosedural untuk gerak baru.
- **pribadi/asap2.tsx** (2026-12-13, bila ada): contoh video campuran M/POV/T (hook merangkak, POV bingung/dingin/dinding, termal pintu,
  kain ke wajah, melambai di jendela, penutup loop ke hook). `scenes/uji-gait.tsx`: adegan klip uji gerak.
- *(Legacy, jangan dipakai untuk video baru; file model Renderpeople dihapus 2026-12-15, adegan uji mocap uji-merangkak/pintu/telepon ikut dihapus)*: `human.tsx` Renderpeople, `motion.ts`, `actor.tsx` jalur mocap/`Actor`
  (fungsi `reach`/`fitReach`/`clipFrame` pose diam tetap dipakai manekin).

## Audio

Musik: generator per mood (bebas royalti). SFX per adegan lewat `"sfx": [{ "at": <detik>, "name": … }]` di scene.json,
diletakkan tepat pada beat. Nama: whoosh, swoosh, pop, ding, tick, sparkle, thud, **impact** (pengungkapan besar),
**blip** (label/data muncul), **data** (semburan bit), **servo** (bagian mesin bergerak), **zap** (listrik/saklar).
**transit** otomatis di setiap potongan adegan sinematik. Jaga puncak audio < 0 dB (cek `volumedetect`); bila
mentok, turunkan `audio.voiceVolume`/`sfxVolume` atau volume `impact`.

**Foley benda nyata (utamakan untuk realisme):** **hum** (dengung kompresor/trafo), **motor** (motor menyala),
**fan** (kipas), **hiss** (desis gas/refrigeran), **liquid** (cairan berdeguk di pipa), **seal** (pintu bersegel
karet menutup), **click** (relai/termostat). Pasang foley pada momen benda bekerja, efek "UI" (blip/data) hanya
untuk label. **Ketukan musik otomatis jatuh di setiap pergantian adegan** (riser + crash + sub-boom di detik cut,
dihitung dari timing kata nyata) — jangan menaruh `impact` tepat di detik cut agar tidak menumpuk.

## Upgrade terus (agar makin modern)

Setiap video baru wajib memajukan minimal satu program pengembangan permanen A–H (daftar & aturan lengkap:
`styles/sinematik-manekin/STYLE.md` → "Arah pengembangan permanen") dan memakainya di video itu. Prioritas pemilik:
kualitas visual makin tinggi; patokan terbaik video Asap. Ide visual (program E): transisi match-cut (zoom ke organ →
adegan organ), partikel volumetrik, depth-of-field palsu (blur latar), kurva data 3D (`mgLine` versi sinematik),
ikon bertekstur kaca.

## Checklist sebelum render

- [ ] Semua adegan `cinematic` (validator memperingatkan adegan non-sinematik).
- [ ] Tiap kalimat → visual literal; tiap angka → visual proporsi 3D yang benar pada kata yang tepat (TANPA teks di layar).
- [ ] Di layar hanya logo + subtitle: QA tidak mencatat `teks di layar`; subjek tidak tertutup subtitle.
- [ ] Riset ≥ 6 pencarian, angka dicek di ≥ 2 sumber, `## Sumber` lengkap.
- [ ] Minimal 1 sinar-X (luar → dalam), ≥ 2 match-cut, gambar akhir boleh loop, narasi akhir tuntas (tidak menggantung).
- [ ] Foley benda nyata dipakai; puncak audio < 0 dB.
- [ ] Hook penahan scroll: kalimat 1 = 12–18 kata (1 kalimat utuh) menempatkan penonton di situasi nyata, kalimat 2 menaikkan taruhan sebelum detik 5.
- [ ] Hook: frame 0 tajam, subjek langsung terlihat, kamera bergerak. Seri Membedah: penutup exploded view.
- [ ] Protokol realisme dijalankan untuk setiap benda nyata (riset ciri → material PBR → detail → uji close-up).
- [ ] Tidak ada area putih terbakar / kotak hitam artefak pada still (cek frame dekat cahaya & setelah potongan).
- [ ] Kamera bergerak sepanjang adegan; framing dicek pada still awal-tengah-akhir adegan.
- [ ] `npm run ainemo -- still <slug> --frames …` (2–3 frame per adegan) → lihat lembar kontak, perbaiki.
- [ ] Render lolos cek layar penuh (titik 15% & 60%); adegan sengaja gelap (asap/POV) boleh `--force` dengan izin pemilik.
- [ ] Storyboard bermode (M/POV/T) sudah disetujui pemilik; gerak manekin baru sudah lolos klip uji.
- [ ] Kepala manekin menyambung, tapak tumpu tidak meluncur, kamera POV tidak keluar set.
- [ ] **Pemeriksa QA otomatis (program D) bersih**: `still` & `render` mencetak `✔ QA` atau `✖ [QA] …` dan menyimpan
  `build/stills/qa.json` / `build/coverage/qa.json` / `build/qa.json`. Isinya: manekin tembus (tangan/lengan/badan vs tubuh),
  kepala/leher lepas, teks bertabrakan (label × label / label × subtitle). Gerbang render MENOLAK bila still cek punya temuan.
  Setiap `✖ [QA]` wajib diperbaiki, bukan di-`--force`. Gerak baru: `checkMotion` 0 tembus + `footSlip` 0 sebelum klip uji.
  Adegan uji pemeriksa (sengaja salah): `uji-qa` (`scenes/uji-qa.tsx`).
- [ ] Untuk video pertama dengan objek/topik baru: kirim prototipe 2–3 adegan dulu bila ragu.

## Karakter manekin (standar permanen sejak 2026-12-13 — menggantikan Renderpeople)

Disetujui pemilik setelah video "Cara Bertahan di Ruangan Penuh Asap" ("aku suka sekali dengan update paling terakhir ini").
Renderpeople (`human.tsx`) + mocap (`actor.tsx`) DITOLAK dua kali (tangan terlipat/menembus badan, gaya kalajengking,
kaki tidak melangkah) — jangan dipakai lagi kecuali pemilik memintanya.

> **[2026-12-16] Tampilan manekin diganti tokoh utama kapsul.** Seluruh bagian ini (rangka, sendi, gerak prosedural, IK, QA) tetap berlaku;
> yang berubah hanya tampilannya: pakai `<TokohUtama at frame held />` (kapsul.tsx) di tempat `<Mannequin />`, props sama.

**0. Pemicu:** kata "Karakter 3D", "karakter", atau "orang" di Catatan pemilik/naskah berarti TOKOH UTAMA KAPSUL.
**Karakter (keputusan pemilik 2026-12-16, menggantikan manekin kayu): TOKOH UTAMA = karakter kartun 3D kapsul `TokohUtama` (`engine/src/cinematic/kapsul.tsx`)** — cowok ±24 tahun, rambut textured crop + fade samping warna hitam kecokelatan (rujukan foto pemilik), kaos hitam lengan pendek, celana levis, sepatu hitam; tampilannya dikunci di `TOKOH_UTAMA` dan sama di semua video. Manekin kayu TIDAK dipakai lagi kecuali pemilik memintanya. **Karakter tambahan/lain** (ibu-ibu, bapak-bapak, warga, penjual, pembeli, petugas, pejabat, presiden, kerumunan, dll.) wajib dipisahkan dari tokoh utama dan memakai `Kapsul` jenis `bapak` / `ibu` / `cowok` / `cewek` (wajah kartun, tubuh kapsul berbaju, tangan bulat, tanpa papan nama bertulisan) sesuai gender & umur. Rangka & gerak keduanya = pustaka gerak yang sudah di-ACC (`gerak/*.ts`, rangka `solveMannequin`).
Saat menyusun storyboard, tandai tiap tokoh: UTAMA (`TokohUtama`) atau TAMBAHAN (`Kapsul` bapak/ibu/cowok/cewek). Satu adegan berisi dua
`TokohUtama` = hampir pasti melanggar (kecuali templat benar-vs-salah); periksa ulang.
Setiap aksi dipecah jadi langkah nyata berurutan (raih → pegang → tarik/dorong → lepas; tumpuan diam, tidak meluncur, tidak
menembus badan/benda). Contoh kabin mobil: tangan kanan meraih gesper → tekan tombol → sabuk ditarik ke samping → lengan
meluncur keluar; meraih tombol kaca → tekan → kaca turun; pemecah kaca dipegang → diarahkan ke SUDUT kaca → hentak.
Duduk di kabin = pose duduk prosedural dengan panggul di jok, kaki di lantai mobil, potongan (cutaway) agar tubuh utuh terlihat.

**1. Karakter = manekin kayu artis** — `Mannequin` (`src/cinematic/manekin.tsx`), props `{ at: {x,z,yaw}, frame, held }`.
- Ukuran `MANNEQUIN` (paha .43, betis .42, lengan atas .29, bawah .26, dayung tangan .17, tulang punggung .44, bahu ±.19).
- Ruang lokal: **+z depan, +x kiri, +y atas**; `manToWorld(p, at)` → dunia. Merangkak ke −x dunia: `yaw: -Math.PI/2`.
- `solveMannequin(frame)` → titik sendi (`headC`, `arms.l/r.wr`, `legs.l/r.kn`, `fwd`, `torso`) untuk kamera/benda.
- Benda di tangan: `held={[{ side: "l", node: <Cloth /> }]}` (menempel di dayung).
- Leher selalu menyambung dada → pangkal kepala (perbaikan "kepala putus" 2026-12-13).

**2. Gerak = siklus prosedural, bukan mocap.** Pola standar `merangkak.ts`:
- `crawlGait(t, { look })` → `Frame`; `crawlDist(t)` = jarak maju (m). `GAIT`: periode 1,2 dtk, langkah 0,26 m,
  urutan tangan kanan → lutut kiri → tangan kiri → lutut kanan (fase 0 / .1 / .5 / .6), fase ayun 27–30 %.
- Tiap tapak: fase tumpu = posisi dunia diam; fase ayun = pindah ke depan (quintic smoothstep) + angkatan sinus.
  Tinggi pinggul dihitung dari panjang paha agar lutut tepat di lantai; tangan lewat target IK, telapak rata, siku ke belakang-luar.
- Gerak baru (jalan, duduk, berdiri dari jongkok, melambai, mengangkat benda) ditulis dengan pola yang sama: fase per anggota,
  tapak tumpu diam, transisi smoothstep, semua dari `t` (deterministik). Gabungan aksi tangan: `reach(frame, side, target, w,
  { palm, hand, pole, back })` dari `actor.tsx` (contoh: kain ke wajah = target `headC + fwd*0.13`, telapak menghadap −fwd).
- Pose diam yang aman: berdiri `clipFrame("phone", 0.6, MANNEQUIN)`; berlutut meraih `clipFrame("kneelReach", …)` + `fitReach`.
- **JALAN HALUS (ACC 2026-12-16, standar untuk semua topik berikutnya):** pinggul = kurva naik-turun analitik 3,2 cm (`bob`, `bobPh`, puncak dipas `fitHipTop` agar kaki tumpu terjangkau), kaki ayun mulai & mendarat dengan kecepatan nol, bahu berputar berlawanan panggul (`Frame.chestYaw`, dipakai `solveMannequin` & `qa.fk`), lengan terlambat `armLag`. Terukur: lompatan kecepatan pinggul 10,7 → 0,007 m/s, tapak 1,79 → 0,09 m/s; footSlip & checkMotion bersih (jalan, arms:false, langkah pendek, dorong, tarik). API sama.
- **JALAN (ACC 2026-12-14)** — `walkGait(t, { look, arms, step, T })` + `walkDist(t)` dari `src/cinematic/gerak/jalan.ts`.
  Siklus 1,2 dtk, langkah 0,5 m (±0,83 m/dtk); tumit menapak → telapak rata (tapak diam) → tumit naik di jari → ayun;
  lengan berayun berlawanan (`arms:false` bila tangan memegang benda lewat `reach`). Jalan ke −x dunia: `yaw: -Math.PI/2`,
  posisi badan `at.x - walkDist(t)`. QA kontak tapak: `walkContacts(t)`. Contoh klip uji: `scenes/uji-jalan.tsx`.
- **DUDUK ↔ BERDIRI (ACC 2026-12-14)** — `standUp(t)`, `sitDown(t)`, `seated()` dari `src/cinematic/gerak/duduk.ts`
  (durasi 1,9 dtk; condong ±43°, tangan rebah di paha lalu diangkat menjauh, pantat tepat di dudukan 44 cm). Kursi nyata:
  `<Kursi at={manToWorld(v(chairAt().x,0,chairAt().z), at)} yaw={at.yaw} />` dari `src/cinematic/perabot.tsx`.
  Contoh klip uji: `scenes/uji-duduk.tsx`.
- **JONGKOK + MENGANGKAT KARDUS (ACC 2026-12-14)** — `liftBox(t)` → `{ frame, box, held }` dari `src/cinematic/gerak/angkat.ts`
  (3,4 dtk: jongkok punggung lurus, lutut membuka, tangan menjepit sisi, naik dekat badan, dibawa setinggi pinggang).
  Gambar kardus: `<Kardus c={manToWorld(st.box.c, at)} yaw={at.yaw} w h d />` dari `perabot.tsx`. Klip uji: `scenes/uji-angkat.tsx`.
  Pola benda di tangan: benda mengikuti bahu (arah dunia tetap), didorong keluar dari tubuh bila menyentuh paha/panggul,
  telapak = sisi benda + 1,5 cm + 4 mm. Pemeriksa: `checkMotion(f, dur, tol, t => [kotak])`.
- **MENDORONG & MENARIK (ACC 2026-12-14)** — `pushPull(t, "dorong" | "tarik")` → `{ frame, box, handle }` dari
  `src/cinematic/gerak/dorong.ts` (4,4 dtk; kuda-kuda, condong ±24° / −9°, langkah 0,32 m, mulai-berhenti halus; tarik =
  jalan mundur). Gambar: `<Peti c={manToWorld(st.box.c, at)} yaw={at.yaw} w h d handle={…} />` dari `perabot.tsx`.
  Klip uji: `scenes/uji-dorong.tsx`. Catatan: tangan dayung rebah DI ATAS batang pegangan (tidak bisa melingkar).
- **MENUNJUK (ACC 2026-12-14)** — `pointAt(t, target, { side })` dari `src/cinematic/gerak/tunjuk.ts` (3,6 dtk; lengan sisi
  sasaran otomatis, badan berputar ≤0,35 rad, kepala mengikuti, 2 tekanan kecil). `standFrame({ yaw })` = berdiri diam dasar.
  Sasaran dalam ruang manekin (+z depan, +x kiri). Klip uji: `scenes/uji-tunjuk.tsx`.
- **LARI (ACC 2026-12-14)** — `runGait(t, { look })` + `runDist(t)` dari `src/cinematic/gerak/lari.ts` (siklus 0,72 dtk,
  ±2,6 m/dtk, fase melayang, tumit naik, siku ±85°). Jalan ke −x dunia: `yaw: -Math.PI/2`, badan di `at.x - runDist(t)`.
- **Gerak baru = sesuai kebutuhan topik** (revisi pemilik 2026-12-14): jangan menambah gerak di muka; buat saat storyboard
  membutuhkannya, simpan di `src/cinematic/gerak/<nama>.ts`, daftarkan di bagian ini setelah ACC.
- Transisi berdiri → merangkak: potong kamera tepat di kata kerjanya (adegan "turun"), jangan morph pose.

**2b. Pemeriksa tembus WAJIB (program D, sejak 2026-12-14 — keluhan pemilik "tangan menembus badan = fatal"):**
`checkMotion(f, dur)` / `checkFrame(frame)` dari `src/cinematic/gerak/qa.ts` mengukur titik dayung tangan, lengan bawah,
lengan atas, dan badan depan terhadap kapsul paha, betis, panggul, pinggang, dada, kepala (toleransi 4 mm). Setiap gerak
baru/revisi WAJIB `ok: true` (0 frame tembus) SEBELUM klip uji dirender. Tangan menyentuh tubuh/benda = telapak REBAH di
permukaan (pusat dayung = sumbu + normal × (jari-jari + 1,5 cm)), bukan pergelangan di atas lalu dayung menukik ke dalam;
melepas sentuhan = angkat menjauh dulu (tetap IK), baru turunkan bobot IK.

**3. Klip uji wajib untuk gerak baru** (disetujui 2026-12-13, hemat): adegan `uji-gait` (`scenes/uji-gait.tsx`) —
cadangkan `scene.json` → `scene.v2.json`, tulis storyboard sementara berisi N adegan `start: i*1.2` dengan `params.t = i/15`
(SATU sudut kamera, ±2 dtk; + 1–4 frame close-up bila tangan menyentuh benda — revisi pemilik 2026-12-14), jalankan `still` sekali, rangkai frame jadi MP4 ±4 dtk (ffmpeg 15 fps), kirim ke pemilik,
lalu kembalikan `scene.json`. Maks. 2 percobaan per aksi; gagal 2× → POV / tanpa tubuh.

**4. Campur mode per adegan (tabel storyboard wajib disetujui pemilik):**
| Mode | Kapan | Contoh video asap |
|---|---|---|
| **M** manekin | aksi seluruh tubuh yang jadi inti pesan | hook merangkak, turun, zona 30–60 cm + kain, cek pintu punggung tangan, melambai di jendela, penutup |
| **POV** | orientasi, bingung, membuka, menyusuri, menghitung | bingung di asap, membuka pintu dingin, merangkak menyusuri dinding + hitung pintu |
| **T** tanpa tubuh | detail benda, termal, angka, larangan | pintu panas (termal), kartu kunci, HP 112, handuk di celah, lift |
- **Lebar + sisipan**: shot lebar manekin → potong ke close-up benda/tangan dalam adegan yang sama (beberapa rangkaian kamera).
- POV: kamera setinggi mata pelaku (berdiri 1,5 m; merangkak 0,4 m), goyang kecil + roll; **selalu di dalam set**, arah pandang
  menyusuri lorong/ruang (bukan ke sisi potongan yang terbuka).
- Contoh lengkap: `src/cinematic/pribadi/asap2.tsx` (bila ada) (13 adegan, kunci `a2-*`), set `hotel.tsx`.

**5. Kredit**: manekin & gerak buatan sendiri → tidak perlu kredit model manusia. Kredit tetap untuk model CC BY lain.

## Templat manekin-aksi (2026-12-15, audit langkah 3)
Manekin kayu melakukan SATU aksi di latar siap pakai, seluruhnya lewat scene.json (kode: `src/cinematic/templat-manekin.tsx`,
latar: `src/cinematic/latar.tsx`). Lolos uji 20 adegan (4 latar × 11 aksi): layar penuh 20/20, QA tembus 0.
```json
{ "cinematic": "manekin-aksi", "params": { "latar": "dapur", "aksi": "angkat", "kamera": "samping", "mulai": 0.4 } }
```
- `latar`: `rumah` (ruang tamu cutaway: sofa, meja kopi, rak buku, jendela kota) · `dapur` (meja dapur, kompor, bak cuci,
  tudung asap, kulkas; `kulkas` 0..1 membuka pintunya) · `lorong` (lorong hotel; `asap` 0..1, `api` 0..1) · `studio`
  (grid pemindai; `palet` blue|amber|red|teal|violet). Bawaan `studio`.
- `aksi`: `berdiri` · `tunjuk` (menunjuk ke atas-depan) · `jalan` · `lari` · `duduk` (kursi muncul) · `bangun` (dari kursi)
  · `angkat` (kardus, teknik benar) · `dorong` / `tarik` (peti) · `merangkak` · `jongkok`. Bawaan `berdiri`.
- `kamera`: `lebar` · `dekat` (badan atas, kepala utuh) · `samping` · `depan`. Di lorong semua sudut otomatis serong.
- `mulai` (detik aksi dimulai, bawaan 0,4) · `arah` `kanan`|`kiri` (aksi berpindah, bawaan kanan).
- Aksi berpindah dibatasi luas lantai: bila adegan panjang, manekin berdiri dulu lalu bergerak di akhir adegan (tidak menembus dinding).
- Satu adegan = satu aksi. Rangkaian aksi = beberapa adegan berurutan (potongan kamera), mis. jalan → tunjuk → angkat.
- Edisi pembeli: MODE TEMPLAT HIBRIDA — templat dulu, kode adegan baru maksimal 3 adegan per video (aturan di CLAUDE.md edisi itu).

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
