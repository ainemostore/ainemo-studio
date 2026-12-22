/**
 * BUKU VISUAL studio Geografi 3D Maps (keputusan pemilik 2026-12-17, usulan nomor 1).
 * Tiap kategori Geografi punya:
 *  - TEMA tampilan sendiri (pewarnaan film, warna peta & laut, aksen HUD, keluarga gerak kamera) sehingga video satu
 *    kategori tampak beda dari kategori lain, bukan hanya beda gerak kamera;
 *  - 3–4 ADEGAN ANDALAN: templat + params tampilan yang DIKUNCI. AI hanya boleh merakit video dari andalan kategori
 *    proyeknya (params.andalan), mengisi isinya (negara, angka, rute), tidak boleh menulis kode adegan sendiri.
 * Setiap andalan punya `contoh` (isi tetap) yang dirender di GALERI UJI (docs/galeri-geo) dan disetujui pemilik sekali.
 * Murni (tanpa React/three): dipakai validator Node, timing (browser), galeri, dan studio.
 */
import type { GerakGeo } from "./rencana-geo.ts";

export type JenisAndalan = "globe" | "peta" | "angkasa" | "dimensi";

export type Andalan = {
  id: string;
  nama: string;
  templat: string;
  /** jenis tampilan utama (globe dihitung ke kuota globe ≤ 25 % video) */
  jenis: JenisAndalan;
  /** params tampilan yang DIKUNCI (menimpa isi scene.json) */
  wajib: Record<string, unknown>;
  /** params isi yang WAJIB diisi AI */
  perlu: string[];
  /** kapan andalan ini dipakai (panduan AI & studio) */
  untuk: string;
  /** dimensi narasi yang memang bisa dijawab andalan ini (Polisi Logika Dimensi, periksa-geo.ts) — untuk Mesin Langit hanya
   *  berlaku bila kalimatnya membahas antariksa (`narasiAntariksa`) */
  menjawab?: string[];
  /** isi tetap untuk klip uji galeri */
  contoh: Record<string, unknown>;
};

export type TemaGeo = {
  id: string;
  nama: string;
  /** pewarnaan film (PostFX): geser warna bayangan/sorotan, saturasi, kontras-S */
  grade: { lo: [number, number, number]; hi: [number, number, number]; sat: number; kontras: number };
  /** warna pengali citra peta satelit (putih = asli) */
  peta: string;
  /** warna laut di sekitar peta */
  laut: string;
  /** aksen HUD data */
  aksen: string;
  /** pengali eksposur */
  eksposur: number;
  /** keluarga gerak kamera kategori ini (minimal 4 agar tetap bervariasi antar-video) */
  gerakPeta: GerakGeo[];
  gerakGlobe: GerakGeo[];
};

export type BukuKategori = { tema: TemaGeo; andalan: Andalan[] };

// ------------------------------------------------------------------ tema per kategori
const TEMA = {
  // tampilan "Bumi Sinematik" yang DISETUJUI pemilik (klip Terusan Suez 2026-12-17) — dipakai kategori Rute apa adanya
  sinematik: {
    id: "bumi-sinematik",
    nama: "Bumi Sinematik (biru-toska, sorotan hangat)",
    grade: { lo: [-0.012, 0.01, 0.028], hi: [0.03, 0.008, -0.03], sat: 1.08, kontras: 0.38 },
    peta: "#f4f0e8",
    laut: "#0d2a5a",
    aksen: "#ffb347",
    eksposur: 1,
    gerakPeta: ["lintas", "orbit-kanan", "orbit-kiri", "miring-dorong", "dorong"],
    gerakGlobe: ["globe-orbit", "globe-dorong", "globe-melayang"],
  },
  reliefEmas: {
    id: "relief-emas",
    nama: "Relief Emas Hangat (emas tua, bayangan toska)",
    grade: { lo: [0.0, 0.006, 0.02], hi: [0.055, 0.024, -0.04], sat: 1.12, kontras: 0.44 },
    peta: "#fff0d6",
    laut: "#0b2a4a",
    aksen: "#ffc04d",
    eksposur: 1,
    gerakPeta: ["crane-turun", "spiral", "putar-atas", "dorong", "orbit-kanan"],
    gerakGlobe: ["globe-dorong", "globe-naik", "globe-tarik"],
  },
  atlasCerah: {
    id: "atlas-cerah",
    nama: "Atlas Siang Cerah (terang, laut biru jernih)",
    grade: { lo: [-0.018, 0.004, 0.03], hi: [0.012, 0.014, 0.004], sat: 1.2, kontras: 0.26 },
    peta: "#ffffff",
    laut: "#15508f",
    aksen: "#6fdcff",
    eksposur: 1.12,
    gerakPeta: ["tarik-ungkap", "dorong", "crane-naik", "putar-atas", "orbit-kiri"],
    gerakGlobe: ["globe-tarik", "globe-dorong", "globe-orbit"],
  },
  dataMalam: {
    id: "data-malam",
    nama: "Data Malam (peta redup, data menyala)",
    grade: { lo: [-0.01, 0.0, 0.034], hi: [0.004, 0.006, 0.02], sat: 0.9, kontras: 0.46 },
    peta: "#76839a",
    laut: "#06152c",
    aksen: "#5ff0c8",
    eksposur: 0.95,
    gerakPeta: ["putar-atas", "crane-turun", "orbit-kanan", "tarik-ungkap", "spiral"],
    gerakGlobe: ["globe-orbit", "globe-melayang", "globe-dorong"],
  },
  dramatis: {
    id: "dramatis",
    nama: "Dramatis Senja (kontras tinggi, oranye senja)",
    grade: { lo: [0.0, 0.012, 0.045], hi: [0.075, 0.022, -0.055], sat: 1.16, kontras: 0.56 },
    peta: "#ffe1c2",
    laut: "#0a2350",
    aksen: "#ff8a3d",
    eksposur: 1,
    gerakPeta: ["miring-dorong", "spiral", "lintas", "crane-turun", "dorong"],
    gerakGlobe: ["globe-dorong", "globe-naik", "globe-melayang"],
  },
  // Antariksa & Tata Surya (pemilik 2026-12-22): angkasa gelap pekat, matahari keemasan, bintang tajam — selaras Look A
  langitMalam: {
    id: "langit-malam",
    nama: "Langit Malam (angkasa hitam pekat, matahari keemasan)",
    grade: { lo: [-0.03, 0.004, 0.035], hi: [0.065, 0.028, -0.05], sat: 1.12, kontras: 0.62 },
    peta: "#ffffff",
    laut: "#020814",
    aksen: "#ffb020",
    eksposur: 1,
    gerakPeta: ["dorong", "orbit-kanan", "orbit-kiri", "tarik-ungkap"],
    gerakGlobe: ["globe-orbit", "globe-dorong", "globe-tarik"],
  },
  perkamen: {
    id: "perkamen",
    nama: "Perkamen Sejarah (sepia, warna pudar)",
    grade: { lo: [0.03, 0.016, -0.008], hi: [0.065, 0.038, -0.02], sat: 0.5, kontras: 0.3 },
    peta: "#ecd6ab",
    laut: "#2a3a48",
    aksen: "#e6c88a",
    eksposur: 1.02,
    gerakPeta: ["orbit-kiri", "crane-naik", "lintas", "tarik-ungkap", "putar-atas"],
    gerakGlobe: ["globe-melayang", "globe-tarik", "globe-orbit"],
  },
} satisfies Record<string, TemaGeo>;

// ------------------------------------------------------------------ andalan per kategori
// contoh memakai negara/wilayah yang data reliefnya sudah tersedia di folder geo (bisa dirender tanpa unduhan baru)
const GIBRALTAR = {
  fokus: { lon: -5.6, lat: 36.0 },
  wilayah: { x0: -7.2, y0: 35.3, x1: -4.3, y1: 37.0 },
  rute: [
    [-6.9, 35.95],
    [-5.6, 35.93],
    [-4.6, 36.05],
  ],
  titik: [
    { nama: "TARIFA", lon: -5.6, lat: 36.01 },
    { nama: "GIBRALTAR", lon: -5.35, lat: 36.14 },
  ],
  demZoom: 10,
  hudGlobe: { kicker: "Gerbang Laut Tengah", teks: "SELAT GIBRALTAR", sub: "Spanyol · Maroko" },
  hudMedan: { kicker: "Lebar tersempit", angka: 14, satuan: "KM", bar: { kiri: "Samudra Atlantik", kanan: "Laut Tengah" } },
};

/**
 * KARTU KEJUJURAN (ide di-ACC pemilik 2026-12-22): seberapa nyata gambar tiap andalan.
 *  asli = data terukur (peta, citra, orbit dihitung) · perkiraan = data nyata yang disederhanakan · ilustratif = pemandangan buatan.
 * Untuk `perkiraan`/`ilustratif` naskah memakai "sekitar/kira-kira/diperkirakan" dan DILARANG menyebut gambarnya persis/foto asli.
 */
export type Kejujuran = "asli" | "perkiraan" | "ilustratif";
const KJ = (jenis: Kejujuran, ids: string) => Object.fromEntries(ids.split(" ").map((i) => [i, jenis]));
export const KEJUJURAN: Record<string, Kejujuran> = {
  ...KJ("asli", "nb-menukik nb-relief nb-bertetangga nb-garis uk-seret-siluet uk-globe-asli uk-luas-kelompok uk-tokoh-skala rt-terbang-rendah rt-rute-peta rt-rute-globe rt-negara-dilalui dt-batang dt-wilayah-warna dt-sorot dt-sebaran ek-flyover ek-menukik ek-jalur ek-peta"),
  ...KJ("perkiraan", "sj-wilayah sj-globe sj-ekspedisi sj-negara"),
  ...KJ("asli", "dim-luas dim-jarak-peta"),
  ...KJ("ilustratif", "dim-kedalaman dim-jurang dim-ketinggian dim-lempeng dim-lebar dim-jarak dim-arus dim-iklim dim-waktu"),
  ...KJ("asli", "ant-planet-dekat ant-deret-ukuran ant-orbit ant-gerhana-jalur ant-gerhana-peta ant-siang-malam ant-musim ant-fase-bulan"),
  ...KJ("perkiraan", "ant-terbang-planet ant-kawah ant-komet ant-wahana"),
  ...KJ("ilustratif", "ant-zoom-kosmik ant-gerhana-langit ant-iss"),
};

/**
 * MESIN LANGIT · andalan Antariksa & Tata Surya (pemilik 2026-12-22, TAHAP 1: 4 andalan). Milik kategori ke-7, dan juga
 * LINTAS-KATEGORI (boleh dipakai video Geografi mana pun, mis. "Rusia vs Pluto" di Perbandingan Ukuran & Skala).
 * Benda: Matahari, Merkurius, Venus, Bumi, Bulan, Mars, Jupiter, Saturnus, Uranus, Neptunus, Pluto, Charon (antariksa-data.ts).
 * Tahap 2 (menyusul): gerhana di peta, fase Bulan, musim & sumbu, siang–malam, jejak ISS. Tahap 3: terbang di planet lain,
 * kawah tumbukan, komet/asteroid/wahana.
 */
export const ANDALAN_ANTARIKSA: Andalan[] = [
  {
    id: "ant-planet-dekat",
    nama: "Planet dari dekat",
    templat: "planet-dekat",
    jenis: "angkasa",
    wajib: {},
    perlu: ["benda"],
    menjawab: ["LEBAR", "JARAK", "IKLIM_SUHU", "KETINGGIAN", "PERUBAHAN_WAKTU", "LUAS"],
    untuk: "satu benda langit memenuhi layar dan berputar pelan (tekstur asli NASA); opsional `tempel` {Pluto: \"Rusia\"} = siluet negara asli ditempel di permukaannya dengan UKURAN SEBENARNYA",
    contoh: { benda: "Pluto", tempel: { Pluto: "Rusia" } },
  },
  {
    id: "ant-deret-ukuran",
    nama: "Deret ukuran asli",
    templat: "deret-planet",
    jenis: "angkasa",
    wajib: {},
    perlu: ["benda"],
    menjawab: ["LEBAR", "LUAS"],
    untuk: "2–5 benda langit berjajar dengan perbandingan ukuran ASLI (jari-jari km), muncul satu per satu + label nama; opsional `tempel` per benda (negara asli ukuran sebenarnya)",
    contoh: { benda: ["Bumi", "Pluto"], tempel: { Bumi: "Rusia", Pluto: "Rusia" } },
  },
  {
    id: "ant-orbit",
    nama: "Orbit Tata Surya",
    templat: "orbit-tatasurya",
    jenis: "angkasa",
    wajib: { jarak: "padat" },
    perlu: [],
    menjawab: ["JARAK", "LEBAR"],
    untuk: "Matahari + orbit planet dengan posisi ASLI pada `tanggal` (persamaan Kepler), planet bergerak `hariPerDetik`; `sorot` = planet yang dibahas (label); `sampai` = planet terluar (bawaan Neptunus, isi Pluto bila dibahas). Jarak orbit dipadatkan (akar) & ukuran planet diperbesar agar terlihat — jangan dipakai untuk membandingkan jarak tanpa narasi menyebutnya",
    contoh: { sorot: ["Bumi", "Pluto"], sampai: "Pluto", tanggal: "2015-07-14" },
  },
  {
    id: "ant-zoom-kosmik",
    nama: "Zoom skala kosmik",
    templat: "zoom-kosmik",
    jenis: "angkasa",
    wajib: {},
    perlu: [],
    menjawab: ["JARAK", "LEBAR"],
    untuk: "satu tarikan kamera keluar: Bumi → orbit Bulan (jarak asli) → Tata Surya → Bima Sakti (`sampai`: galaksi | tatasurya) dengan label Bumi, Bulan, Matahari, Bima Sakti",
    contoh: { sampai: "galaksi" },
  },
  // ---- TAHAP 2 (2026-12-22): gerhana matahari — jalur DIHITUNG (`npm run ainemo -- gerhana-data <tanggal>`)
  {
    id: "ant-gerhana-jalur",
    nama: "Jalur gerhana di Bumi",
    templat: "gerhana-jalur",
    jenis: "angkasa",
    wajib: {},
    perlu: ["gerhana"],
    menjawab: ["JARAK", "LEBAR"],
    untuk: "bola Bumi asli + jalur gelap total yang dihitung dari posisi Matahari & Bulan + bayangan inti/penumbra bergerak sesuai jam UT; `dari`/`sampai` \"HH:MM\" UT = potongan jalur yang dibahas kalimat, `sorot` = negara yang DISEBUT (label bendera), `kota` [{nama, lat, lon}] = kota yang disebut, `zoom` = jarak kamera (bawaan 2.6; 1.8 dekat, 4 jauh)",
    contoh: { gerhana: "2027-08-02", dari: "09:50", sampai: "10:20", sorot: ["Mesir"], kota: [{ nama: "Luxor", lat: 25.69, lon: 32.64 }] },
  },
  {
    id: "ant-gerhana-peta",
    nama: "Jalur gerhana di peta datar",
    templat: "gerhana-peta",
    jenis: "angkasa",
    wajib: {},
    perlu: ["gerhana"],
    menjawab: ["JARAK", "LEBAR"],
    untuk: "peta datar citra satelit asli dengan jalur gelap total & bayangan bergerak — untuk jalur UTUH, wilayah luas, atau daftar banyak negara (bingkai otomatis dari potongan `dari`/`sampai` + `kota`; jalur yang melewati garis tanggal tetap utuh). `sorot`/`kota` seperti ant-gerhana-jalur",
    contoh: { gerhana: "2027-08-02", sorot: ["Aljazair", "Tunisia", "Libya", "Mesir"], dari: "08:52", sampai: "09:50" },
  },
  {
    id: "ant-gerhana-langit",
    nama: "Gerhana dari darat",
    templat: "gerhana-langit",
    jenis: "angkasa",
    wajib: {},
    perlu: [],
    menjawab: ["JARAK", "LEBAR", "IKLIM_SUHU"],
    untuk: "pemandangan dari darat: Bulan bergeser menutup Matahari, langit menggelap & bintang muncul, korona saat total, cincin berlian (`momen`: lengkap | total | masuk | sebagian — sebagian = lokasi di luar jalur, Matahari tidak pernah tertutup penuh)",
    contoh: { momen: "lengkap" },
  },
  // ---- TAHAP 2 lanjutan (2026-12-22): posisi Bumi–Bulan–Matahari & satelit — bisa dirangkai dalam SATU video
  //      (mis. "Kenapa Ada Siang, Malam, dan Musim?": siang-malam → musim-sumbu → fase-bulan)
  {
    id: "ant-siang-malam",
    nama: "Siang dan malam",
    templat: "siang-malam",
    jenis: "angkasa",
    wajib: {},
    perlu: [],
    menjawab: ["IKLIM_SUHU"],
    untuk: "Matahari di kanan layar, Bumi berputar ke timur dengan garis siang–malam ASLI untuk `waktu` \"YYYY-MM-DDTHH:MM\" (UT) dan lampu kota di sisi malam; `jam` = jam yang dilewati dalam adegan (bawaan 6; kota bergerak dari malam ke siang), `fokus` = negara/{lat,lon} yang dibahas (lintang kamera), `kota` = pin kota yang disebut, `zoom`",
    contoh: { waktu: "2026-03-20T19:00", jam: 8, fokus: "Indonesia", kota: [{ nama: "Jakarta", lat: -6.2, lon: 106.82 }] },
  },
  {
    id: "ant-musim",
    nama: "Musim & sumbu Bumi",
    templat: "musim-sumbu",
    jenis: "angkasa",
    wajib: {},
    perlu: [],
    menjawab: ["JARAK", "IKLIM_SUHU"],
    untuk: "Bumi mengelilingi Matahari (posisi asli per tanggal) dengan sumbu miring 23,44° yang selalu menunjuk arah sama; `dari`/`sampai` tanggal, `tandai` tanggal penting (solstis/ekuinoks) sebagai Bumi bayangan berlabel, `dekat: true` = kamera mengikuti Bumi agar belahan yang condong ke Matahari terlihat",
    contoh: { dari: "2026-03-20", sampai: "2027-03-20", tandai: ["2026-06-21", "2026-12-21"] },
  },
  {
    id: "ant-fase-bulan",
    nama: "Fase Bulan",
    templat: "fase-bulan",
    jenis: "angkasa",
    wajib: {},
    perlu: [],
    menjawab: ["JARAK"],
    untuk: "atas: diagram orbit Bulan dilihat dari atas (cahaya Matahari dari kiri); bawah: Bulan seperti terlihat dari Bumi dengan bagian terang yang benar + nama fase; `fase` = daftar (baru, sabit, kuartal-awal, cembung, purnama, cembung-akhir, kuartal-akhir, sabit-akhir) atau \"siklus\", `belahan` utara | selatan | khatulistiwa (arah sabit)",
    contoh: { fase: "siklus", belahan: "khatulistiwa" },
  },
  {
    id: "ant-iss",
    nama: "Jejak ISS",
    templat: "jejak-iss",
    jenis: "angkasa",
    wajib: {},
    perlu: [],
    menjawab: ["KETINGGIAN", "JARAK"],
    untuk: "ISS (420 km, inklinasi 51,64°, 92,9 menit) mengitari Bumi dan jejak tanahnya bergeser ke barat tiap putaran; `orbit` = jumlah putaran dalam adegan, `mulai` = bujur awal, `kota` = pin kota yang disebut. Posisi ilustratif (bukan data waktu nyata)",
    contoh: { orbit: 1, mulai: 60, kota: [{ nama: "Jakarta", lat: -6.2, lon: 106.82 }] },
  },
  // ---- TAHAP 3 (2026-12-22): menjelajah — data tetap di antariksa-jelajah.tsx (FITUR, KAWAH, KOMET, WAHANA)
  {
    id: "ant-terbang-planet",
    nama: "Terbang di planet lain",
    templat: "terbang-planet",
    jenis: "angkasa",
    wajib: {},
    perlu: ["benda"],
    menjawab: ["KETINGGIAN", "JURANG", "KEDALAMAN", "LEBAR", "JARAK", "IKLIM_SUHU"],
    untuk: "terbang rendah di atas permukaan benda langit (peta NASA + relief & detail prosedural); `dari`/`ke` = {lat,lon} atau nama fitur, `fitur` = fitur yang DISEBUT (pin+label), `tinggi` (bawaan 0.06). Fitur Mars: olympus-mons, valles-marineris, hellas, gale, jezero, tharsis, arsia-mons, kutub-utara (posisi tepat); Bulan/Merkurius ilustratif",
    contoh: { benda: "Mars", dari: "valles-marineris", ke: "olympus-mons", fitur: ["olympus-mons"] },
  },
  {
    id: "ant-kawah",
    nama: "Kawah tumbukan",
    templat: "kawah-tumbukan",
    jenis: "angkasa",
    wajib: {},
    perlu: ["kawah"],
    menjawab: ["LEBAR", "KEDALAMAN", "JURANG"],
    untuk: "asteroid jatuh → kilat → gelombang kejut → kawah berdiameter ASLI di bola Bumi; `kawah` = chicxulub | vredefort | sudbury | popigai | manicouagan | barringer atau {nama, lat, lon, diameterKm}; `momen` tumbukan | sekarang",
    contoh: { kawah: "chicxulub", momen: "tumbukan" },
  },
  {
    id: "ant-komet",
    nama: "Lintasan komet/asteroid",
    templat: "lintasan-komet",
    jenis: "angkasa",
    wajib: {},
    perlu: ["benda"],
    menjawab: ["JARAK", "LEBAR"],
    untuk: "orbit komet/asteroid (Kepler, digambar di bidang ekliptika) + ekor menjauhi Matahari yang memanjang dekat Matahari; `benda` = halley | hale-bopp | encke | ceres | vesta atau {nama, a, e, peri, tPeri, retro}; `dari`/`sampai` tanggal; `sorot` planet yang disebut",
    contoh: { benda: "halley", dari: "1985-06-01", sampai: "1986-08-01", sorot: ["Bumi"] },
  },
  {
    id: "ant-wahana",
    nama: "Lintasan wahana",
    templat: "lintasan-wahana",
    jenis: "angkasa",
    wajib: {},
    perlu: ["wahana"],
    menjawab: ["JARAK"],
    untuk: "wahana melintas antarplanet lewat titik singgah ASLI (planet berada di tempatnya pada tanggal singgah) + label tahun; `wahana` = voyager-1 | voyager-2 | new-horizons atau `singgah` [{benda, tanggal}] + `nama`; `dari`/`sampai` tanggal",
    contoh: { wahana: "voyager-2" },
  },
];

export const BUKU_VISUAL: Record<string, BukuKategori> = {
  "Negara & Perbatasan Unik": {
    tema: TEMA.reliefEmas,
    andalan: [
      {
        id: "nb-menukik",
        nama: "Menukik ke negara",
        templat: "zoom-angkasa",
        jenis: "angkasa",
        wajib: { relief: 0.9, lamaGlobe: 1.6 },
        perlu: ["negara"],
        untuk: "pembuka / memperkenalkan satu negara: globe besar lalu menukik ke negara berelief emas",
        contoh: { negara: "Indonesia" },
      },
      {
        id: "nb-relief",
        nama: "Relief negara & garis batas",
        templat: "peta-negara",
        jenis: "peta",
        wajib: { relief: 0.9, tetangga: true, sungai: true, danau: true, ibukota: true },
        perlu: ["negara"],
        untuk: "bentuk & garis batas satu negara dengan medan berelief asli",
        contoh: { negara: "Indonesia" },
      },
      {
        id: "nb-bertetangga",
        nama: "Keping negara bertetangga",
        templat: "peta-dunia",
        jenis: "peta",
        wajib: {},
        perlu: [],
        untuk: "2–4 negara yang berbatasan / dibandingkan letaknya (keping 3D berwarna, semua disebut di narasi); tanpa sorot = peta umum untuk kalimat tanpa nama negara",
        contoh: { sorot: ["Mesir", "Sudan"], fokus: "Sudan" },
      },
      {
        id: "nb-garis",
        nama: "Garis batas di peta",
        templat: "rute",
        jenis: "peta",
        wajib: { tampilan: "peta", gaya: "putus" },
        perlu: [],
        untuk: "garis batas, zona waktu, atau garis tanggal yang ditarik titik ke titik di peta; tanpa titik = peta umum untuk kalimat tanpa nama tempat",
        contoh: { titik: [{ lat: -2.6, lon: 140.98 }, { lat: -9.1, lon: 141.02 }] },
      },
    ],
  },
  "Perbandingan Ukuran & Skala": {
    tema: TEMA.atlasCerah,
    andalan: [
      {
        id: "uk-seret-siluet",
        nama: "Siluet diseret di peta",
        templat: "ukuran-asli",
        jenis: "peta",
        wajib: {},
        perlu: [],
        untuk: "ukuran asli negara: siluetnya diseret ke lintang lain di peta Mercator lalu menciut/membesar (isi negara + ke); tanpa negara = peta Mercator umum untuk kalimat tentang peta/proyeksi",
        contoh: { negara: "Greenland", ke: "Afrika", hud: { kicker: "Afrika dibanding Greenland", angka: 14, satuan: "KALI LEBIH LUAS" } },
      },
      {
        id: "uk-tokoh-skala",
        nama: "Tokoh sebagai skala",
        templat: "manekin-skala",
        jenis: "peta",
        wajib: { aksi: "jalan" },
        perlu: ["negara"],
        untuk: "seberapa kecil/besar sebuah tempat: tokoh utama berjalan di atas wilayahnya (wilayah ≥ ±15 km; lebih kecil, mis. Vatikan, pakai andalan relief/peta)",
        contoh: { negara: "Singapura" },
      },
      {
        id: "uk-globe-asli",
        nama: "Ukuran asli di bola bumi",
        templat: "globe",
        jenis: "globe",
        wajib: { putar: 1 },
        perlu: [],
        untuk: "proporsi asli di bola bumi besar (tanpa distorsi peta); satu negara/wilayah yang muat di belahan depan — negara sangat lebar (mis. Rusia) hanya bisa utuh di sini; tanpa sorot = bumi untuk kalimat umum",
        contoh: { sorot: ["Australia"], fokus: "Australia", hud: { kicker: "Luas Australia", angka: 7.7, desimal: 1, satuan: "JUTA KM²" } },
      },
      {
        id: "uk-luas-kelompok",
        nama: "Luas per kelompok",
        templat: "peta-data",
        jenis: "peta",
        wajib: { tampilan: "peta", tinggi: false },
        perlu: [],
        untuk: "luas gabungan beberapa negara (mis. satu benua) dibanding negara lain, warna per kelompok; tanpa data = peta umum untuk kalimat tanpa nama tempat",
        contoh: { data: { Indonesia: 1.9, Malaysia: 0.33, Filipina: 0.3 }, kelompok: { Indonesia: ["Indonesia"], "Malaysia dan Filipina": ["Malaysia", "Filipina"] } },
      },
    ],
  },
  "Rute & Jalur Dunia": {
    tema: TEMA.sinematik,
    andalan: [
      {
        id: "rt-terbang-rendah",
        nama: "Terbang rendah menyusuri jalur",
        templat: "terbang-bumi",
        jenis: "angkasa",
        wajib: {},
        perlu: ["fokus", "wilayah", "rute"],
        untuk: "satu jalur (terusan, selat, sungai, jalan, rute, batas): globe → tembus awan → terbang rendah di atas medan; garis rute menyala HANYA bila narasi membahas jarak/rute/batas/jalur/terusan/jalan (otomatis mati bila narasi hanya pemandangan)",
        contoh: GIBRALTAR,
      },
      {
        id: "rt-rute-peta",
        nama: "Rute di peta",
        templat: "rute",
        jenis: "peta",
        wajib: { tampilan: "peta" },
        perlu: [],
        untuk: "jalur antar kota/negara dalam satu wilayah (pesawat atau putus-putus mengalir); tanpa titik = peta umum",
        contoh: { titik: ["Jakarta", "Tokyo"], gaya: "pesawat" },
      },
      {
        id: "rt-rute-globe",
        nama: "Rute melengkung di globe",
        templat: "rute",
        jenis: "globe",
        wajib: { tampilan: "globe" },
        perlu: ["titik"],
        untuk: "jalur antarbenua yang terlalu lebar untuk peta datar (globe besar mengisi layar)",
        contoh: { titik: ["Jakarta", "Tokyo"], gaya: "menyala" },
      },
      {
        id: "rt-negara-dilalui",
        nama: "Negara yang dilalui jalur",
        templat: "peta-dunia",
        jenis: "peta",
        wajib: {},
        perlu: [],
        untuk: "negara/wilayah yang dilalui atau dihubungkan jalur disorot (keping 3D); tanpa sorot = peta umum",
        contoh: { sorot: ["Mesir"], fokus: "Mesir", hud: { kicker: "Terusan Suez", teks: "MESIR" } },
      },
    ],
  },
  "Peta Data & Statistik": {
    tema: TEMA.dataMalam,
    andalan: [
      {
        id: "dt-batang",
        nama: "Batang 3D tumbuh dari negara",
        templat: "peta-data",
        jenis: "peta",
        wajib: { tampilan: "peta", tinggi: true, bentuk: "batang" },
        perlu: ["data"],
        untuk: "peringkat/angka beberapa negara (≤ 8): batang 3D tumbuh dari tengah tiap negara",
        contoh: { data: { Indonesia: 278, Filipina: 115, Vietnam: 99, Thailand: 72, Malaysia: 34 } },
      },
      {
        id: "dt-wilayah-warna",
        nama: "Peta warna data",
        templat: "peta-data",
        jenis: "peta",
        wajib: { tampilan: "peta", tinggi: false },
        perlu: [],
        untuk: "sebaran nilai di banyak negara satu kawasan (warna makin terang = makin besar); tanpa data = peta umum",
        contoh: { data: { Indonesia: 278, Malaysia: 34, Filipina: 115, Vietnam: 99, Thailand: 72, Myanmar: 54, Kamboja: 17, Laos: 8 } },
      },
      {
        id: "dt-sorot",
        nama: "Negara peringkat disorot",
        templat: "peta-dunia",
        jenis: "peta",
        wajib: {},
        perlu: [],
        untuk: "1–4 negara peringkat teratas/terbawah disorot dengan angkanya di HUD; tanpa sorot = peta umum",
        contoh: { sorot: ["India"], fokus: "India", hud: { kicker: "Penduduk India", angka: 1.43, desimal: 2, satuan: "MILIAR" } },
      },
      {
        id: "dt-sebaran",
        nama: "Sebaran di dalam negara",
        templat: "peta-negara",
        jenis: "peta",
        wajib: { relief: 0.3, tetangga: true, sungai: false, danau: false },
        perlu: ["negara", "sebaran"],
        untuk: "kepadatan/penduduk/kota di dalam satu negara (ikon menyebar dari satu arah)",
        contoh: { negara: "Indonesia", sebaran: { ikon: "orang", jumlah: 120, dari: "barat" } },
      },
    ],
  },
  "Tempat Ekstrem & Flyover": {
    tema: TEMA.dramatis,
    andalan: [
      {
        id: "ek-flyover",
        nama: "Flyover medan ekstrem",
        templat: "terbang-bumi",
        jenis: "angkasa",
        wajib: { relief: 1.4, tampilRute: false },
        perlu: ["fokus", "wilayah"],
        untuk: "terbang drone bersih dari angkasa lalu meluncur rendah di atas tempat ekstrem (lembah, gurun, pegunungan, pesisir es) TANPA garis laser rute; opsional isi `rute` sebagai rel arah terbang kamera saja",
        contoh: GIBRALTAR,
      },
      {
        id: "ek-menukik",
        nama: "Menukik ke tempat ekstrem",
        templat: "zoom-angkasa",
        jenis: "angkasa",
        wajib: { relief: 1, lamaGlobe: 1.6 },
        perlu: ["negara", "titik"],
        untuk: "pembuka: dari globe menukik ke negara tempat ekstrem berada, titik lokasinya menyala",
        contoh: { negara: "Indonesia", titik: { lat: -4.08, lon: 137.16 } },
      },
      {
        id: "ek-peta",
        nama: "Letak tempat ekstrem",
        templat: "peta-dunia",
        jenis: "peta",
        wajib: {},
        perlu: [],
        untuk: "negara tempat ekstrem itu berada disorot di peta (keping 3D); tanpa sorot = peta umum",
        contoh: { sorot: ["Nepal"], fokus: "Nepal", hud: { kicker: "Gunung Everest", angka: 8849, satuan: "MDPL" } },
      },
      {
        id: "ek-jalur",
        nama: "Jalur menuju tempat ekstrem",
        templat: "rute",
        jenis: "peta",
        wajib: { tampilan: "peta", gaya: "pesawat" },
        perlu: [],
        untuk: "perjalanan/jalur menuju tempat ekstrem (titik ke titik); tanpa titik = peta umum",
        contoh: { titik: [{ lat: 27.7, lon: 85.32, nama: "Kathmandu" }, { lat: 27.99, lon: 86.93, nama: "Everest" }] },
      },
    ],
  },
  "Antariksa & Tata Surya": {
    tema: TEMA.langitMalam,
    andalan: ANDALAN_ANTARIKSA,
  },
  "Sejarah di Peta": {
    tema: TEMA.perkamen,
    andalan: [
      {
        id: "sj-wilayah",
        nama: "Wilayah masa lalu",
        templat: "peta-dunia",
        jenis: "peta",
        wajib: {},
        perlu: [],
        untuk: "wilayah/negara pada satu masa (satu adegan per masa). Kerajaan: `kerajaan` (nama yang disebut) + `tahun` (SM = negatif) atau `abad` yang diucapkan + `sorot` = negara modern yang pernah dikuasainya (daftar: src/geografi/data/kerajaan.ts) → satu warna, satu label tanpa bendera modern; tanpa sorot = peta umum",
        contoh: { kerajaan: "Majapahit", tahun: 1350, sorot: ["Indonesia", "Malaysia", "Brunei", "Singapura"], fokus: "Indonesia" },
      },
      {
        id: "sj-globe",
        nama: "Globe masa lalu",
        templat: "globe",
        jenis: "globe",
        wajib: { putar: 1 },
        perlu: [],
        untuk: "letak satu wilayah bersejarah di bola bumi (wilayah harus muat di belahan depan); `kerajaan`/`tahun`/`abad` sama dengan sj-wilayah",
        contoh: { kerajaan: "Kekaisaran Romawi", tahun: 117, sorot: ["Italia", "Spanyol", "Portugal", "Prancis", "Inggris", "Belgia", "Swiss", "Austria", "Yunani", "Bulgaria", "Romania", "Turki", "Suriah", "Lebanon", "Israel", "Yordania", "Mesir", "Libya", "Tunisia", "Aljazair", "Maroko", "Kroasia", "Albania", "Makedonia Utara", "Serbia"] },
      },
      {
        id: "sj-ekspedisi",
        nama: "Jalur ekspedisi",
        templat: "rute",
        jenis: "peta",
        wajib: { tampilan: "peta", gaya: "putus" },
        perlu: ["titik"],
        untuk: "perjalanan/penjelajahan bersejarah dari titik ke titik",
        contoh: { titik: ["Lisbon", "Madrid"] },
      },
      {
        id: "sj-negara",
        nama: "Negara di masa itu",
        templat: "peta-negara",
        jenis: "peta",
        wajib: { relief: 0.4, tetangga: true, sungai: true, danau: false, ibukota: true },
        perlu: ["negara"],
        untuk: "satu negara/wilayah yang sedang diceritakan sejarahnya; `tahun`/`abad` yang diucapkan tampil di samping nama negara, `kerajaan` hanya untuk kerajaan yang wilayahnya ≤ 3 negara modern",
        contoh: { negara: "Indonesia", tahun: 1945 },
      },
    ],
  },
};

/** kategori lama "Geografi & Fakta Dunia" (proyek lama): tema Bumi Sinematik + semua andalan */
BUKU_VISUAL["Geografi & Fakta Dunia"] = {
  tema: TEMA.sinematik,
  andalan: Object.values(BUKU_VISUAL).flatMap((b) => b.andalan),
};

/**
 * KOTAK PERKAKAS DIMENSI SPASIAL LINTAS-KATEGORI (Geografi v6 "Perspektif Dunia Nyata 3D", disetujui pemilik 2026-12-20):
 * 11 andalan pengukuran & dinamika 3D penuh sampai cakrawala (nol kotak diorama, nol lantai grid neon, nol balok pink,
 * nol Auto-Anchor Burj Khalifa/Eiffel/Monas) yang boleh dipakai di SEMUA kategori Geografi.
 */
export const ANDALAN_DIMENSI: (Andalan & { dimensi: string; kategoriContoh: string })[] = [
  {
    id: "dim-kedalaman",
    dimensi: "KEDALAMAN",
    kategoriContoh: "Tempat Ekstrem & Flyover",
    nama: "Menyelam kedalaman laut 3D penuh",
    templat: "potongan-vertikal",
    jenis: "dimensi",
    wajib: { mode: "kedalaman" },
    perlu: ["nilai"],
    untuk: "kedalaman laut, palung, bawah laut, danau, atau sungai dalam: kamera menyelam dari permukaan laut 3D penuh menembus sinar matahari bawah air menuju dasar laut/palung berbatu luas sesuai bioma (tanpa kotak akuarium & tanpa pembanding asing)",
    contoh: { lokasi: "PALUNG MARIANA", nilai: 10984, satuan: "M", bioma: "laut", jenisAir: "palung", hud: { kicker: "Titik terdalam di bumi", angka: 10984, satuan: "M", sub: "Samudra Pasifik" } },
  },
  {
    id: "dim-jurang",
    dimensi: "JURANG",
    kategoriContoh: "Tempat Ekstrem & Flyover",
    nama: "Menukik masuk ke jurang & ngarai 3D penuh",
    templat: "potongan-vertikal",
    jenis: "dimensi",
    wajib: { mode: "jurang" },
    perlu: ["nilai"],
    untuk: "jurang, ngarai, palung gletser, atau tebing curam: lanskap jurang 3D luas sampai cakrawala (es/gurun/tropis/vulkanik) + kamera menukik di antara dinding tebing curam hingga dasar berkabut",
    contoh: { lokasi: "GRAND CANYON", nilai: 1857, satuan: "M", bioma: "gurun", hud: { kicker: "Kedalaman ngarai", angka: 1857, satuan: "M", sub: "Arizona · Amerika Serikat" } },
  },
  {
    id: "dim-ketinggian",
    dimensi: "KETINGGIAN",
    kategoriContoh: "Tempat Ekstrem & Flyover",
    nama: "Pendakian gunung 3D skala nyata dari permukaan laut",
    templat: "potongan-vertikal",
    jenis: "dimensi",
    wajib: { mode: "ketinggian" },
    perlu: ["nilai"],
    untuk: "ketinggian gunung, puncak, atau dataran tinggi: pegunungan 3D luas menjulang dari permukaan laut/es (0 M) + kamera low-angle naik menyusuri lereng menembus lapisan awan atmosfer realistis menuju puncak",
    contoh: { lokasi: "GUNUNG EVEREST", nilai: 8849, satuan: "MDPL", bioma: "es", hud: { kicker: "Puncak tertinggi dunia", angka: 8849, satuan: "MDPL", sub: "Pegunungan Himalaya" } },
  },
  {
    id: "dim-lempeng",
    dimensi: "LAPISAN_LEMPENG",
    kategoriContoh: "Sejarah di Peta",
    nama: "Penampang lempeng, magma, gempa & lapisan es",
    templat: "potongan-vertikal",
    jenis: "dimensi",
    wajib: { mode: "lempeng" },
    perlu: [],
    untuk: "penampang bumi realistis. jenisLempeng: subduksi (laut kiri, daratan + gunung api kanan, lempeng laut menunjam menurut data asli USGS Slab2, titik gesekan menyala, magma naik), tumbukan (dua benua → pegunungan), pisah (magma mengisi celah; darat: true untuk retakan di darat), geser (sesar), es, beban-es, danau-es. gempa: true = gelombang gempa. zona/lokasi dikenali: sunda, jepang, kuril, chile, alaska, ryukyu, izu, tonga, solomon, meksiko → nama lempeng asli otomatis",
    contoh: { lokasi: "ZONA SUBDUKSI JAWA", jenisLempeng: "subduksi", nilai: 40, satuan: "KM", hud: { kicker: "Tumbukan kerak bumi", angka: 40, satuan: "KM", sub: "Cincin Api Pasifik" } },
  },
  {
    id: "dim-lebar",
    dimensi: "LEBAR",
    kategoriContoh: "Perbandingan Ukuran & Skala",
    nama: "Pengukur lebar bentang alam 3D penuh",
    templat: "ukur-bentang",
    jenis: "dimensi",
    wajib: { mode: "lebar" },
    perlu: ["nilai"],
    untuk: "lebar sungai, selat, terusan, rawa/delta (jenisBentang rawa: bakau & lumpur), tanjung, atau diameter kawah/pulau: lanskap penuh sampai cakrawala sesuai bioma + garis ukur geodesik dua arah melintang tepi-ke-tepi + kamera menyapu melintang",
    contoh: { lokasi: "SUNGAI AMAZON", jenisBentang: "sungai", bioma: "tropis", nilai: 40, satuan: "KM", tepiKiri: "TEPI BARAT", tepiKanan: "TEPI TIMUR", hud: { kicker: "Lebar saat musim hujan", angka: 40, satuan: "KM", sub: "Cekungan Amazon" } },
  },
  {
    id: "dim-jarak-peta",
    dimensi: "JARAK_PETA",
    kategoriContoh: "Perbandingan Ukuran & Skala",
    nama: "Jarak antar kota, negara, atau benua penuh 1 frame di peta satelit",
    templat: "rute",
    jenis: "peta",
    wajib: { tampilan: "peta", gaya: "putus", bingkaiPenuh: true, warnaGaris: "#ff3b4e" },
    perlu: ["titik"],
    untuk: "WAJIB untuk jarak antar kota, negara, pulau, atau ujung-ke-ujung wilayah (mis. Sabang–Merauke, London–Istanbul): kamera langsung membidik PENUH titik awal (0) sampai titik akhir dalam 1 frame (halus anti-patah, 0% memotong ujung) di atas peta satelit nyata + garis MERAH putus-putus mengalir (`#ff3b4e`) + pin merah-putih + lencana jarak `LabelJarak3D` menempel lengket di tengah busur (`params.nilai` & `params.satuan`). DILARANG memakai `dim-jarak` (gunung prosedural) untuk jarak kota/negara!",
    contoh: { titik: ["London", "Istanbul"], nilai: 2500, satuan: "KM" },
  },
  {
    id: "dim-jarak",
    dimensi: "JARAK",
    kategoriContoh: "Tempat Ekstrem & Flyover",
    nama: "Panjang bentang alam fisik 3D (pegunungan, sungai, retakan)",
    templat: "ukur-bentang",
    jenis: "dimensi",
    wajib: { mode: "jarak" },
    perlu: ["nilai"],
    untuk: "KHUSUS panjang bentang alam fisik (pegunungan, zona retakan/patahan gunung berapi, panjang sungai, gletser, ngarai, terusan, selat): topografi 3D penuh sesuai bioma + garis ukur bercahaya menyusuri medan. DILARANG untuk jarak antar kota/negara/benua — gunakan `dim-jarak-peta`!",
    contoh: { lokasi: "PEGUNUNGAN ANDES", jenisJarak: "pegunungan", bioma: "gunung", nilai: 7000, satuan: "KM", dari: "UTARA", ke: "SELATAN" },
  },
  {
    id: "dim-luas",
    dimensi: "LUAS",
    kategoriContoh: "Perbandingan Ukuran & Skala",
    nama: "Sorot & ukur luas poligon asli di Bumi 3D",
    templat: "banding-luas",
    jenis: "dimensi",
    wajib: {},
    perlu: ["nilai"],
    untuk: "luas wilayah/benua/negara/pulau: menyorot poligon ASLI wilayah tersebut di atas Bumi foto satelit 3D (warna bersih tanpa garis putih) + sapuan luas + garis ukur bentang (+ garis siluet asli pembanding bila bandingNegara disebut). Nol balok pink.",
    contoh: { negara: "Antartika", lokasi: "BENUA ANTARTIKA", nilai: 14000000, satuan: "KM²", bentangKm: 4500, hud: { kicker: "98% tertutup es", angka: 14, satuan: "JUTA KM²", sub: "Luas benua Antartika" } },
  },
  {
    id: "dim-arus",
    dimensi: "ARUS_ALIRAN",
    kategoriContoh: "Rute & Jalur Dunia",
    nama: "Arus laut, angin, & aliran di samudra penuh",
    templat: "dinamika-peta",
    jenis: "dimensi",
    wajib: { mode: "arus" },
    perlu: [],
    untuk: "arus laut, angin monsun, aliran sungai hulu ke hilir, atau jalur pelayaran: hamparan samudra & pesisir 3D penuh sampai cakrawala dengan pita aliran hidrodinamis bercahaya",
    contoh: { lokasi: "ARUS TELUK ATLANTIK", jenisArus: "hangat", bioma: "laut", arah: "timur-laut", nilai: 9, satuan: "KM/JAM", hud: { kicker: "Aliran air hangat", angka: 9, satuan: "KM/JAM", sub: "Samudra Atlantik" } },
  },
  {
    id: "dim-iklim",
    dimensi: "IKLIM_SUHU",
    kategoriContoh: "Tempat Ekstrem & Flyover",
    nama: "Lanskap suhu ekstrem & danau subglasial 3D",
    templat: "dinamika-peta",
    jenis: "dimensi",
    wajib: { mode: "iklim" },
    perlu: [],
    untuk: "danau cair bawah es (subglasial), suhu ekstrem beku/panas, atau badai hujan: lanskap ekstrem 3D penuh sampai cakrawala + kontur termal alami (tanpa termometer plastik)",
    contoh: { lokasi: "OYMYAKON · SIBERIA", jenisIklim: "dingin", bioma: "es", nilai: -67, satuan: "°C", hud: { kicker: "Permukiman terdingin", angka: -67, satuan: "°C", sub: "Rusia Timur" } },
  },
  {
    id: "dim-waktu",
    dimensi: "PERUBAHAN_WAKTU",
    kategoriContoh: "Sejarah di Peta",
    nama: "Transformasi bentang alam lintas waktu 3D",
    templat: "dinamika-peta",
    jenis: "dimensi",
    wajib: { mode: "waktu" },
    perlu: [],
    untuk: "perubahan bentang alam dari waktu ke waktu (angkat/rebound daratan, danau menyusut, pulau tenggelam, hutan berkurang, meluas): lanskap 3D penuh yang berubah nyata seiring waktu + garis batas lama",
    contoh: { lokasi: "LAUT ARAL", jenisUbah: "menyusut", bioma: "gurun", tahunAwal: 1960, tahunAkhir: 2024, persenUbah: 90, nilai: 90, satuan: "% HILANG", hud: { kicker: "1960 → 2024", angka: 90, satuan: "% SUSUT", sub: "Asia Tengah" } },
  },
];

export const bukuKategori = (kategori: string): BukuKategori | null => BUKU_VISUAL[kategori] ?? null;

/** semua andalan unik (galeri uji) beserta kategorinya */
export const SEMUA_ANDALAN = [
  ...Object.entries(BUKU_VISUAL)
    .filter(([k]) => k !== "Geografi & Fakta Dunia")
    .flatMap(([kategori, b]) => b.andalan.map((a) => ({ kategori, andalan: a }))),
  ...ANDALAN_DIMENSI.map((a) => ({ kategori: a.kategoriContoh, andalan: a as Andalan })),
];

export const cariAndalan = (kategori: string, id: unknown): Andalan | null => {
  if (typeof id !== "string") return null;
  const b = bukuKategori(kategori);
  if (!b) return null;
  return b.andalan.find((a) => a.id === id) ?? ANDALAN_DIMENSI.find((a) => a.id === id) ?? ANDALAN_ANTARIKSA.find((a) => a.id === id) ?? null;
};

/** params final adegan: isi AI + params tampilan andalan yang dikunci (andalan menang) */
export const paramsAndalan = (kategori: string, params: Record<string, unknown>): Record<string, unknown> => {
  const a = cariAndalan(kategori, params.andalan);
  return a ? { ...params, ...a.wajib } : params;
};

/** tema tampilan kategori (null = bukan kategori Geografi) */
export const temaKategori = (kategori: string): TemaGeo | null => bukuKategori(kategori)?.tema ?? null;

/** adegan dengan params andalan diterapkan (dipakai timing, rencana visual, sidik visual, dan validator) */
export const terapkanAndalan = <T extends { params?: Record<string, unknown> }>(scenes: T[], kategori: string): T[] =>
  bukuKategori(kategori) ? scenes.map((s) => ({ ...s, params: paramsAndalan(kategori, s.params ?? {}) })) : scenes;

/** tema dari id (dibawa rencana visual tiap adegan) */
export const temaById = (id: string | null | undefined): TemaGeo | null => (id ? (Object.values(TEMA).find((t) => t.id === id) ?? null) : null);

/**
 * PETA UMUM (adegan tanpa subjek): wilayah 60° × 60° yang muat di 9:16, dipilih dari benih rencana visual adegan agar
 * adegan peta umum dalam satu video tidak selalu menampilkan wilayah yang sama. Pusat lintang ≤ 20° (tidak dekat kutub).
 */
export const PUSAT_UMUM = [
  { lon: 20, lat: 10 },
  { lon: 75, lat: 20 },
  { lon: -60, lat: -5 },
  { lon: 115, lat: 5 },
  { lon: -10, lat: 20 },
];
export const kotakUmumLL = (seed = 0) => {
  const c = PUSAT_UMUM[Math.abs(Math.floor(seed)) % PUSAT_UMUM.length];
  const out: { lon: number; lat: number }[] = [];
  for (let d = -30; d <= 30; d += 10) for (const e of [-30, 30]) out.push({ lon: c.lon + d, lat: c.lat + e });
  return out;
};

/** kategori → nama file panduannya di styles/geografi-3d/kategori/ (tabelnya dibuat `ainemo panduan-geo`) */
export const PANDUAN_KATEGORI: Record<string, string> = {
  "Negara & Perbatasan Unik": "negara",
  "Perbandingan Ukuran & Skala": "ukuran",
  "Rute & Jalur Dunia": "rute",
  "Peta Data & Statistik": "data",
  "Tempat Ekstrem & Flyover": "ekstrem",
  "Sejarah di Peta": "sejarah",
  "Antariksa & Tata Surya": "antariksa",
};
