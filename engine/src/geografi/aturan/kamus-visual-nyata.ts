/**
 * KAMUS VISUAL REALITA 3D (keputusan pemilik 2026-12-21, permanen untuk SEMUA topik & 3 mesin AI).
 * Memetakan kata kerja & kata benda geografi/alam dalam narasi Indonesia ke Wujud 3D Realita Nyata yang WAJIB
 * dibangun serta Wujud Abstrak/Palsu yang DILARANG (mis. pegunungan nongol WAJIB jajaran gunung 3D bergerigi yang
 * menyembul naik dari air/es — HARAM diwakili garis kuning/pipa polos `TubeGeometry`!).
 *
 * Murni (tanpa React/Three.js/fs) agar dapat diimpor oleh `periksa-geo.ts`, `validate.ts`, `ui.ts`, & `kit/uji-paket.ts`.
 */

export type EntriKamusVisual = {
  id: string;
  judul: string;
  pola: RegExp;
  wujudNyata3D: string;
  terlarang: string;
  komponen: string;
  /** pola regex kode yang dicurigai abstrak bila dipakai untuk entri ini di file `pribadi/<slug>.tsx` */
  polaKodeTerlarang?: RegExp;
};

export const KAMUS_VISUAL_NYATA: EntriKamusVisual[] = [
  {
    id: "pegunungan-nongol",
    judul: "Pegunungan Nongol / Muncul / Berderet / Punggung Samudra",
    pola: /\b(pegunungan|gunung bawah laut|punggung tengah samudra|rangkaian gunung|deretan gunung|nongol|menyembul|muncul.{0,22}gunung)\b/i,
    wujudNyata3D:
      "Jajaran ratusan puncak & punggung pegunungan batu 3D bergerigi nyata (dengan lembah retakan tektonik di tengahnya) yang benar-benar menyembul keluar saat air laut surut atau es terkupas sampai cakrawala.",
    terlarang: "Garis pipa kuning polos, tabung neon melingkar (`TubeGeometry` tanpa jajaran gunung 3D), atau garis vektor datar di atas globe.",
    komponen: "PegununganBawahLaut3D (geo-skala.tsx) atau dim-ketinggian / dim-jarak (jenisJarak: 'pegunungan')",
  },
  {
    id: "air-surut-mengering",
    judul: "Air Surut / Lautan Dikuras / Mengering",
    pola: /\b(dikuras|air surut|air turun|mengering|laut kering|samudra kering|surut .{0,16}(meter|kilometer))\b/i,
    wujudNyata3D:
      "Permukaan air laut 3D transparan benar-benar turun perlahan atau menyibak menampakkan relief dasar samudra berbukit & benua asli di bawahnya.",
    terlarang: "Lingkaran kuning abstrak, peta datar ganti warna, atau danau gurun bertahun paksa 1960→2024.",
    komponen: "Permukaan air bergerak di atas medan batimetri 3D / BumiKering NASA / dim-waktu (tanpa tahun bila tidak disebut)",
  },
  {
    id: "palung-jurang-dalam",
    judul: "Palung Laut / Jurang / Ngarai / Kedalaman",
    pola: /\b(palung|jurang|ngarai|grand canyon|sedalam|kedalaman|dasar laut|dasar samudra|bawah permukaan laut)\b/i,
    wujudNyata3D:
      "Tebing batu/palung 3D curam berlapis yang menukik ke dasar dengan MistarVertikal3D tegak lurus 90° sempurna di sisi kanan aman (selalu di depan tebing, di atas subtitle).",
    terlarang: "Peta datar polos, mistar miring terdistorsi perspektif, atau angka & label terkubur di belakang dinding batu.",
    komponen: "dim-kedalaman / dim-jurang / adegan palung kustom + MistarVertikal3D (tegak lurus 90°)",
  },
  {
    id: "ketinggian-gunung",
    judul: "Ketinggian Gunung / Puncak Menjulang",
    pola: /\b(ketinggian|setinggi|menjulang|puncak tertinggi|mdpl|di atas permukaan laut|gunung setinggi)\b/i,
    wujudNyata3D:
      "Pegunungan 3D kolosal menjulang nyata dari permukaan laut 0 M menembus awan atmosfer dengan MistarVertikal3D tegak lurus 90°.",
    terlarang: "Kerucut polos mengambang atau pembanding gedung/menara yang tidak disebut narasi.",
    komponen: "dim-ketinggian (potongan-vertikal mode ketinggian) + MistarVertikal3D",
  },
  {
    id: "gunung-berapi-magma",
    judul: "Gunung Berapi / Kaldera / Magma / Cincin Api",
    pola: /\b(gunung berapi|gunung api|kaldera|magma|lava|meletus|erupsi|cincin api|vulkanik)\b/i,
    wujudNyata3D:
      "Kerucut gunung berapi 3D terpahat (<GunungApi> dari objek-nyata.tsx) dengan alur erosi, kawah cekung, danau lava, dan asap.",
    terlarang: "Kerucut hitam halus tanpa tekstur atau bulatan oranye polos di peta datar.",
    komponen: "dim-jarak (jenisJarak: 'gunung-api') / dim-lempeng (subduksi) / medan vulkanik kustom",
  },
  {
    id: "lempeng-tektonik-subduksi",
    judul: "Lempeng Tektonik / Subduksi / Tumbukan / Patahan",
    pola: /\b(lempeng|subduksi|menukik.{0,20}bawah|tumbukan lempeng|patahan|megathrust|kerak bumi)\b/i,
    wujudNyata3D:
      "Penampang bumi realistis: laut di kiri, daratan + gunung api di kanan, lempeng laut melengkung menunjam ke bawah daratan (data asli USGS Slab2), titik gesekan menyala, magma naik ke kawah.",
    terlarang: "Balok kotak kartun datar polos atau label lempeng terpotong tepi layar.",
    komponen: "dim-lempeng (jenisLempeng subduksi/tumbukan/pisah/geser, gempa: true) atau <AlamTektonik> dari lempeng-nyata.tsx",
  },
  {
    id: "paparan-pulau-menyatu",
    judul: "Paparan Benua / Pulau Menyatu / Daratan Nyambung",
    pola: /\b(paparan benua|paparan sunda|paparan sahul|pulau menyatu|nyambung ke|jembatan daratan|daratan dangkal)\b/i,
    wujudNyata3D:
      "Poligon pulau asli dari Natural Earth (`negara-50m.json`) di atas paparan laut dangkal 3D yang tersingkap menyatukan pulau-pulau saat permukaan air turun.",
    terlarang: "Blok pulau kotak generik yang tidak mirip bentuk peta aslinya.",
    komponen: "ExtrudeGeometry poligon negara-50m.json + medan paparan dangkal + permukaan air surut",
  },
  {
    id: "lapisan-es-terkupas",
    judul: "Lapisan Es / Gletser / Es Dikupas / Mencair",
    pola: /\b(lapisan es|gletser|dikupas|ketebalan es|es mencair|beban es|benua es)\b/i,
    wujudNyata3D:
      "Hamparan es glasial 3D semi-transparan di atas pegunungan batuan asli yang benar-benar terkupas/mencair atau menekan kerak benua.",
    terlarang: "Kubus biru polos atau gurun cokelat di wilayah kutub.",
    komponen: "dim-lempeng (jenisLempeng: 'es' | 'beban-es', bioma: 'es') / ek-flyover (bioma: 'es')",
  },
  {
    id: "genangan-danau-bawah",
    judul: "Genangan Terakhir / Sisa Air / Danau Bawah Es",
    pola: /\b(genangan terakhir|sisa air|danau bawah es|danau cair|vostok|air cair di dasar)\b/i,
    wujudNyata3D:
      "Cekungan air cair biru berkilau nyata terperangkap di dasar lembah batuan kering atau di bawah kubah es glasial transparan.",
    terlarang: "Titik/stiker oval biru datar tanpa cekungan 3D.",
    komponen: "dim-iklim (jenisIklim: 'subglasial') atau lembah 3D kustom dengan cekungan air transparan",
  },
  {
    id: "daratan-naik-isostasi",
    judul: "Daratan Naik / Terangkat / Isostasi",
    pola: /\b(terangkat|naik lagi|naik perlahan|isostasi|rebound|daratan muncul)\b/i,
    wujudNyata3D:
      "Daratan berpegunungan 3D yang benar-benar bergerak terangkat naik keluar dari permukaan laut disertai MistarVertikal3D tegak lurus 90°.",
    terlarang: "Panah 2D atau blok datar naik tanpa relief daratan.",
    komponen: "dim-waktu (jenisUbah: 'angkat')",
  },
  {
    id: "lebar-bentang-alam",
    judul: "Lebar Sungai / Selat / Terusan / Palung / Kawah",
    pola: /\b(lebarnya|selebar|lebar rata-rata|lebar sungai|lebar selat|lebar terusan|lebar kawah|diameter)\b/i,
    wujudNyata3D:
      "Lanskap 3D penuh sampai cakrawala dengan garis ukur melintang tajam antar kedua tepi nyata sesuai angkanya.",
    terlarang: "Peta polos tanpa penanda kedua tepi atau tanpa skala.",
    komponen: "dim-lebar (ukur-bentang mode lebar) atau adegan topografi kustom + garis ukur lebar",
  },
  {
    id: "luas-wilayah-asli",
    judul: "Luas Benua / Negara / Pulau Asli",
    pola: /\b(seluas|luasnya|kali lebih luas|kali lipat luas|perbandingan luas)\b/i,
    wujudNyata3D:
      "Poligon asli Natural Earth (`negara-50m.json`) di atas Bumi foto satelit NASA 3D dengan sorotan batas pesisir bercahaya + garis bentang geodesik (dan garis siluet pembanding asli jika disebut narasi).",
    terlarang: "Balok angka merah muda, kotak persegi abstrak, atau peta datar Mercator untuk Kutub/Antartika.",
    komponen: "dim-luas (banding-luas) / uk-seret-siluet / uk-globe-asli",
  },
  {
    id: "arus-aliran-sungai",
    judul: "Arus Laut / Angin / Aliran Sungai",
    pola: /\b(arus laut|arus hangat|arus dingin|angin monsun|angin pasat|aliran sungai|mengalir dari)\b/i,
    wujudNyata3D:
      "Pita aliran hidrodinamis bercahaya yang benar-benar mengalir halus mengikuti kontur pesisir/lembah sungai 3D.",
    terlarang: "Panah kaku diam di atas peta datar polos.",
    komponen: "dim-arus (dinamika-peta mode arus)",
  },
  {
    id: "pulau-tenggelam-naik",
    judul: "Pulau Tenggelam / Air Laut Naik",
    pola: /\b(tenggelam|air laut naik|terendam|banjir rob|tenggelamkan)\b/i,
    wujudNyata3D:
      "Daratan pesisir/pulau 3D nyata yang perlahan terendam saat permukaan air laut 3D benar-benar naik.",
    terlarang: "Teks/angka semata tanpa simulasi naiknya permukaan air 3D.",
    komponen: "dim-waktu (jenisUbah: 'tenggelam') atau adegan pesisir 3D kustom",
  },
  {
    id: "perbandingan-objek-eksplisit",
    judul: "Perbandingan Objek Nyata yang Disebut Narasi (Everest, Burj, dll.)",
    pola: /\b(taruh gunung|gunung everest|burj khalifa|menara eiffel|monas|titanic|pesawat jet)\b/i,
    wujudNyata3D:
      "Model 3D utuh objek yang secara eksplisit disebut narasi berdiri dalam skala asli tepat di dalam lokasi geografisnya (mis. Gunung Everest 3D bersalju berdiri di dasar Palung Mariana dengan jarak > 2 km di bawah air).",
    terlarang: "Memunculkan Burj Khalifa/Eiffel/Monas/Everest saat narasi TIDAK menyebutnya, atau melewatkan objek saat narasi jelas menyebutnya.",
    komponen: "Adegan perbandingan skala 3D kustom atau params.pembanding (HANYA bila disebut narasi)",
  },
  {
    id: "rute-jarak-jalur-batas",
    judul: "Rute / Jalur Pelayaran / Terusan / Selat / Panjang Bentang Alam Fisik",
    pola: /\b(rute|jalur pelayaran|jalur penerbangan|terusan|selat|ekspedisi|panjang pegunungan|panjang sungai|sepanjang pegunungan|sepanjang sungai)\b/i,
    wujudNyata3D:
      "Kamera Gimbal Pro meluncur mengikuti koridor/pesawat/jalur menyala pada peta satelit nyata (atau topografi 3D khusus bentang alam fisik seperti pegunungan/sungai/retakan).",
    terlarang: "Menyalakan garis cahaya rute saat narasi tidak membahas rute/jarak/batas/jalur/terusan/jalan, ATAU memakai gunung prosedural `dim-jarak` untuk jarak antar kota/negara.",
    komponen: "rt-terbang-rendah / rt-rute-peta / rt-rute-globe / dim-jarak (KHUSUS bentang alam fisik)",
  },
  {
    id: "jarak-antar-kota-negara",
    judul: "Jarak Antar Kota / Antar Negara / Antar Pulau / Ujung-ke-Ujung Wilayah",
    pola: /\b(jarak\s+(?:dari\s+)?[a-z\u00C0-\u017F]+(?:\s+[a-z\u00C0-\u017F]+)?\s+(?:ke|sampai|hingga|menuju)|dari sabang sampai merauke|sabang.{1,12}merauke|jarak tempuh antar|jarak antar negara|jarak antar kota|ujung barat.{1,20}ujung timur|dari barat ke timur|terbentang sejauh)\b/i,
    wujudNyata3D:
      "Peta satelit Bumi NYATA (`dim-jarak-peta` / `rute` bingkai penuh) yang WAJIB memperlihatkan titik awal (0) sampai titik akhir PENUH dalam 1 layar frame sejak detik awal hingga akhir (kamera 100% halus kontinu, 0% patah-patah), memakai garis MERAH putus-putus mengalir (`#ff3b4e`), pin & label kota merah-putih di kedua ujung, serta lencana jarak `<LabelJarak3D>` menempel lengket tepat di tengah busur (`↔ 2.500 KM`, `↔ 5.200 KM`).",
    terlarang: "HARAM memakai gunung prosedural `dim-jarak`, HARAM memotong titik awal/akhir keluar frame, HARAM kamera patah-patah/snap, dan HARAM menaruh teks jarak terlepas/berpindah-pindah dari garisnya!",
    komponen: "dim-jarak-peta (templat rute bingkaiPenuh + warnaGaris #ff3b4e) / LabelJarak3D / adegan peta satelit kustom penuh 1 frame",
  },
  {
    id: "perbandingan-ukuran-negara",
    judul: "Perbandingan Ukuran / Skala Negara (Tumpang-Tindih / Seret Siluet Asli)",
    pola: /\b(menutupi|tumpang tindih|taruh .{1,24} di atas|seret .{1,24} ke|bandingkan ukuran|lebih besar dari|lebih luas dari|ukuran asli|setara seluruh|seluruh eropa)\b/i,
    wujudNyata3D:
      "Siluet poligon negara 3D ASLI dari Natural Earth diseret secara geodesik bebas distorsi (basis ortonormal bola) di atas peta satelit Mercator/Globe nyata, memakai material 3D 2-nada bersih (`bahanNegara3D`) dengan siluet asal pipih transparan sewarna (0 garis putih).",
    terlarang: "Balok/kotak abstrak, atau garis putih `<lineSegments>` melayang di pinggir negara yang diwarnai.",
    komponen: "uk-seret-siluet (ukuran-asli) / dim-luas (bandingNegara) / adegan peta kustom dengan bahanNegara3D",
  },
  {
    id: "luas-negara-benua",
    judul: "Luas Negara / Luas Benua / Wilayah Kepulauan",
    pola: /\b(luas negara|luas benua|luas wilayah|luas daratan|luasnya mencapai|juta kilometer persegi|km²|negara kepulauan|ribuan pulau|belasan ribu pulau)\b/i,
    wujudNyata3D:
      "Poligon negara/benua/kepulauan ASLI dari Natural Earth diwarnai 3D 2-nada bersih (`bahanNegara3D`, 0 garis putih) di atas peta satelit atau bola Bumi nyata dengan sapuan luas dan garis ukur bentang geodesik.",
    terlarang: "Balok angka/diagram batang abstrak tanpa peta asli, atau garis putih melayang di atas poligon negara.",
    komponen: "dim-luas (banding-luas) / uk-luas-kelompok / uk-globe-asli / adegan peta 3D kustom",
  },
  {
    id: "negara-diwarnai-3d-bersih",
    judul: "Negara Diwarnai / Diekstrusi 3D Bersih Tanpa Garis Putih",
    pola: /\b(diwarnai|sorot negara|peta negara|wilayah negara|pulau indonesia|negara eropa|prancis|jerman|inggris|spanyol|rusia|amerika|greenland|australia|jepang|indonesia)\b/i,
    wujudNyata3D:
      "Keping poligon negara 3D memakai material 2-nada `bahanNegara3D(warnaHex)` (permukaan atas cerah padat + dinding samping ~38% lebih gelap agar bentuk 3D tegas alami) dengan garis batas negara latar gelap tipis transparan (`#081726`, opacity 0.22).",
    terlarang: "HARAM menambahkan `<lineSegments>` atau stroke putih/pucat (`#ffffff`, `#fff4d6`, `#fff8dd`) di atas/pinggir negara 3D berwarna (`GARIS_PUTIH_NEGARA = false`).",
    komponen: "bahanNegara3D dari engine/src/geografi/bumi/geo.tsx (otomatis aktif di PetaSatelit, GlobeFoto, UkuranAsliNegara, PetaData, BandingLuas)",
  },
  {
    id: "proyeksi-distorsi-peta",
    judul: "Proyeksi Peta / Distorsi Mercator / Efek Melar Dekat Kutub",
    pola: /\b(mercator|proyeksi peta|distorsi|melar|kelihatan lebih besar|terlihat kecil di peta|khatulistiwa|lintang tinggi|dekat kutub|peta datar menipu)\b/i,
    wujudNyata3D:
      "Perbandingan langsung bola Bumi 3D asli vs hamparan peta Mercator nyata dengan grid lintang/bujur halus dan siluet negara ASLI yang berubah ukuran nyata saat digeser antara khatulistiwa dan lintang tinggi (0 garis putih).",
    terlarang: "Teks penjelasan statis tanpa menunjukkan efek melar/menyusut poligon asli di peta Mercator vs bola Bumi.",
    komponen: "uk-seret-siluet (ukuran-asli) / uk-globe-asli / adegan proyeksi Bumi→Mercator kustom",
  },
  {
    id: "perbatasan-wilayah-tetangga",
    judul: "Perbatasan Negara / Wilayah Bertetangga / Zona Waktu",
    pola: /\b(batas negara|perbatasan|bertetangga|berbatasan langsung|enklave|eksklave|zona waktu|garis tanggal|belah negara)\b/i,
    wujudNyata3D:
      "Peta satelit nyata atau relief DEM asli menampilkan negara-negara yang disebut narasi dengan keping 3D 2-nada bersih (warna kontras per negara, 0 garis putih) + garis batas jelas hanya pada perbatasan yang dibahas.",
    terlarang: "Menampilkan negara tetangga yang tidak disebut narasi sebagai sorotan utama atau memasang outline putih melayang.",
    komponen: "nb-bertetangga / nb-relief / nb-garis / dim-jarak-peta",
  },
  {
    id: "hutan-deforestasi",
    judul: "Hutan / Deforestasi / Tutupan Lahan",
    pola: /\b(hutan|deforestasi|gundul|tutupan pohon|amazon|kalimantan.*hutan)\b/i,
    wujudNyata3D:
      "Medan 3D hijau berkanopi tropis yang berubah nyata seiring waktu memperlihatkan penyusutan tutupan hutan.",
    terlarang: "Persegi hijau-cokelat datar tanpa relief.",
    komponen: "dim-waktu (jenisUbah: 'hutan', bioma: 'tropis')",
  },
  {
    id: "suhu-iklim-ekstrem",
    judul: "Suhu Ekstrem / Iklim / Curah Hujan",
    pola: /\b(suhu ekstrem|minus \d+|derajat cel[cs]ius|terpanas|terdingin|curah hujan|beku)\b/i,
    wujudNyata3D:
      "Lanskap 3D penuh sesuai bioma ekstrem (es berkabut beku, gurun membara, lembah hujan berawan) dengan kontur termal alami.",
    terlarang: "Termometer plastik kartun di atas kotak diorama.",
    komponen: "dim-iklim (dinamika-peta mode iklim)",
  },
  {
    id: "tekanan-ekstrem-bawah-laut",
    judul: "Tekanan Air Ekstrem / Kedalaman Gelap",
    pola: /\b(tekanan air|tekanan permukaan|atmosfer|atm|remuk|gelap gulita)\b/i,
    wujudNyata3D:
      "Penampang kerak & zona subduksi/palung 3D bertekanan tinggi dengan lapisan cahaya kedalaman nyata & label satuan ATM yang ramping aman di layar.",
    terlarang: "Teks angka besar menutupi seluruh frame atau kotak kartun.",
    komponen: "dim-lempeng (subduksi) / adegan tekanan bawah laut 3D kustom",
  },
  {
    id: "data-statistik-sejarah",
    judul: "Data Statistik & Perubahan Sejarah di Peta",
    pola: /\b(populasi|penduduk|peringkat|terpadat|kerajaan|pangea|abad|sejarah)\b/i,
    wujudNyata3D:
      "Batang 3D tumbuh atau peta warna/perkamen sejarah di atas Bumi/peta satelit asli (semua negara yang tampil wajib disebut narasi).",
    terlarang: "Menampilkan negara asing yang tidak disebut narasi atau mengarang angka tahun yang tidak diucapkan.",
    komponen: "dt-batang / dt-wilayah-warna / sj-wilayah / sj-ekspedisi",
  },
];

/** Temukan semua aturan Kamus Visual Realita 3D yang cocok dengan satu kalimat narasi */
export const cocokkanKamusVisual = (teks: string | null | undefined): EntriKamusVisual[] => {
  if (!teks || !teks.trim()) return [];
  return KAMUS_VISUAL_NYATA.filter((e) => e.pola.test(teks));
};

/** aturan yang selalu ikut di prompt AI — setiap id WAJIB ada di KAMUS_VISUAL_NYATA (dijaga `uji-pemeriksa`; dulu 5 id salah ketik hilang diam-diam) */
export const PRIORITAS_KAMUS: string[] = [
  "jarak-antar-kota-negara",
  "perbandingan-ukuran-negara",
  "luas-negara-benua",
  "negara-diwarnai-3d-bersih",
  "proyeksi-distorsi-peta",
  "pegunungan-nongol",
  "air-surut-mengering",
  "palung-jurang-dalam",
  "lempeng-tektonik-subduksi",
  "paparan-pulau-menyatu",
  "ketinggian-gunung",
  "perbandingan-objek-eksplisit",
];

/** Ringkasan padat Kamus Visual Realita 3D untuk disuntikkan otomatis ke prompt ketiga mesin AI (`ui.ts`) */
export const ringkasanKamusUntukPrompt = (): string => {
  const terpilih = PRIORITAS_KAMUS
    .map((id) => KAMUS_VISUAL_NYATA.find((e) => e.id === id))
    .filter((e): e is EntriKamusVisual => Boolean(e));
  return (
    "KAMUS VISUAL REALITA 3D (`engine/src/geografi/aturan/kamus-visual-nyata.ts`, 26 aturan WAJIB untuk semua topik Geografi — ubah fakta nyata narasi menjadi 3D nyata, BUKAN simbol abstrak): " +
    terpilih.map((e) => `[${e.id}: WAJIB ${e.wujudNyata3D.split(".")[0]}; HARAM ${e.terlarang.split(".")[0]}]`).join(" ")
  );
};
