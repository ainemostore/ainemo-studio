/**
 * Katalog engine ainemo — data murni (tanpa import) agar bisa dipakai oleh
 * komposisi Remotion, validator Node, dan dokumentasi skill sekaligus.
 */

export const VIDEO = {
  width: 1080,
  height: 1920,
  fps: 30,
  durations: [60, 80, 100, 120] as const,
  /** target jumlah kata naskah per durasi */
  words: { 60: 140, 80: 180, 100: 230, 120: 280 } as Record<number, number>,
};

export const STYLES = ["lowpoly", "isometric", "flat3d", "combo", "motion"] as const;
export type StyleName = (typeof STYLES)[number];

export const MOODS = [
  "ceria-fokus",
  "tenang-positif",
  "megah-petualangan",
  "penasaran-playful",
  "kagum-ambient",
  "lembut-reflektif",
  "sinematik",
  "elektronik-modern",
  "percaya-diri",
  "ringan-upbeat",
  "hangat-ceria",
  "twist-misterius",
] as const;
export type Mood = (typeof MOODS)[number];

/**
 * 12 kategori channel (revisi pemilik 2026-12-12). Kategori hanya menentukan mood musik (dan palet sinematik di
 * sinematik.md). Gaya visual SEMUA kategori tetap sinematik permanen; `style` hanya gaya lama cadangan bila diminta.
 */
export const CATEGORIES = {
  "Cara Kerja & Mekanisme": { style: "isometric", mood: "elektronik-modern" },
  "How to & Survival": { style: "combo", mood: "percaya-diri" },
  'Simulasi "What If"': { style: "lowpoly", mood: "megah-petualangan" },
  "Tubuh & Medis (X-Ray)": { style: "combo", mood: "tenang-positif" },
  "Mitos vs Fakta": { style: "combo", mood: "twist-misterius" },
  "Sains & Alam": { style: "lowpoly", mood: "kagum-ambient" },
  "Teknologi & Inovasi": { style: "isometric", mood: "elektronik-modern" },
  "Sejarah & Rekonstruksi": { style: "lowpoly", mood: "sinematik" },
  // kategori lama studio Geografi — tetap dikenali untuk proyek lama, tidak lagi ditawarkan (pemilik 2026-12-16)
  "Geografi & Fakta Dunia": { style: "lowpoly", mood: "megah-petualangan" },
  // kategori studio Geografi 3D Maps (pemilik 2026-12-16; ke-7 Antariksa 2026-12-22): topik wajib lulus "uji peta" (styles/geografi-3d/STYLE.md)
  "Negara & Perbatasan Unik": { style: "lowpoly", mood: "twist-misterius" },
  "Perbandingan Ukuran & Skala": { style: "lowpoly", mood: "kagum-ambient" },
  "Rute & Jalur Dunia": { style: "lowpoly", mood: "megah-petualangan" },
  "Peta Data & Statistik": { style: "lowpoly", mood: "percaya-diri" },
  "Tempat Ekstrem & Flyover": { style: "lowpoly", mood: "megah-petualangan" },
  "Sejarah di Peta": { style: "lowpoly", mood: "sinematik" },
  // kategori ke-7 Geografi (pemilik 2026-12-22): planet, orbit, Bulan, Matahari, galaksi, komet, satelit — Mesin Langit
  "Antariksa & Tata Surya": { style: "lowpoly", mood: "kagum-ambient" },
  // 4 kategori studio Anatomi 3D (pemilik 2026-12-17) — menggantikan "Tubuh & Medis (X-Ray)" (tetap untuk proyek lama)
  "Organ & Cara Kerja Tubuh": { style: "combo", mood: "tenang-positif" },
  "Penyakit & Pertahanan Tubuh": { style: "combo", mood: "twist-misterius" },
  "Kebiasaan & Efek ke Tubuh": { style: "combo", mood: "percaya-diri" },
  "Tubuh di Batas Ekstrem": { style: "combo", mood: "megah-petualangan" },
  // 7 kategori studio 3D Explainer Documentary (pemilik 2026-12-18): gaya dokumenter Vox, meja investigasi 3D
  "Berita & Politik": { style: "combo", mood: "percaya-diri" },
  "Kasus Kriminal": { style: "combo", mood: "twist-misterius" },
  "Misteri Belum Terpecahkan": { style: "combo", mood: "twist-misterius" },
  "Sejarah Masa Lalu": { style: "combo", mood: "sinematik" },
  "Penjelajah Dunia": { style: "combo", mood: "megah-petualangan" },
  "Penjelajah Waktu": { style: "combo", mood: "kagum-ambient" },
  "Kisah Brand & Tokoh": { style: "combo", mood: "percaya-diri" },
  "Psikologi & Kebiasaan": { style: "flat3d", mood: "lembut-reflektif" },
  "Makanan & Gizi": { style: "flat3d", mood: "hangat-ceria" },
  "Uang & Ekonomi": { style: "isometric", mood: "percaya-diri" },
} as const satisfies Record<string, { style: StyleName; mood: Mood }>;
export type Category = keyof typeof CATEGORIES;
export const CATEGORY_NAMES = Object.keys(CATEGORIES) as [Category, ...Category[]];

/** Pose/aksi karakter. */
export const POSES = {
  stand: "berdiri santai, bernapas, sesekali menoleh",
  sit: "duduk (pakai `seat` = tinggi dudukan, default 0.55)",
  walk: "berjalan; pakai `to` + `at`/`dur` untuk berpindah tempat",
  wave: "melambai",
  point: "menunjuk ke arah `look` (vec3) atau ke depan",
  eat: "makan apel/roti, tangan bolak-balik ke mulut",
  sleep: "tidur telentang (taruh di atas `bed`), napas pelan",
  phone: "memegang HP, ibu jari menggulir",
  bottle: "memegang botol minum, sesekali minum",
  book: "membaca buku terbuka dengan dua tangan",
  think: "berpikir, tangan di dagu",
  cheer: "bersorak, dua tangan ke atas",
  smoke: "merokok: rokok di tangan, isap lalu hembuskan asap",
} as const;
export type Pose = keyof typeof POSES;

export const SHOTS = {
  establish: "wide shot pelan, drift kecil",
  "push-in": "dorong maju ke target (amount = faktor jarak akhir, default 0.65)",
  "pull-out": "mundur dari target (amount default 0.65 → jarak/0.65)",
  orbit: "mengorbit target (amount = derajat, default 40)",
  "close-up": "meluncur/cut ke objek `targetId` atau titik `target`",
  crane: "kamera naik (amount derajat elevasi, default 18; negatif = turun)",
  follow: "mengikuti objek bergerak `targetId` (mis. karakter walk)",
  static: "diam dengan napas kamera halus",
} as const;
export type ShotType = keyof typeof SHOTS;

/**
 * Transisi keluar adegan. "otomatis" (default sejak 2026-12-18) = sutradara transisi memilih jenis modern sesuai palet studio
 * (src/scene/sutradara-transisi.ts); jenis modern juga boleh ditulis langsung. whip-pan/fade/match/larut = jenis lama.
 */
export const TRANSITIONS = ["otomatis", "whip-pan", "cut", "fade", "match", "larut", "dorong", "kibas", "geser-meja", "tembus", "fokus", "tempel", "sobek", "balik", "glitch", "cahaya", "iris", "zoom-mundur", "putar", "tirai"] as const;
export type Transition = (typeof TRANSITIONS)[number];

/**
 * Set lingkungan: lapisan latar otomatis yang membuat setiap adegan penuh satu layar (aturan pemilik channel:
 * dilarang ada latar kosong). Dipilih otomatis bila `set` tidak ditulis.
 */
export const SETS = {
  meadow: "padang rumput: tanah berpetak, pohon, rumah, bunga, burung; gunung & awan di gaya perspektif",
  town: "desa/kota kecil: deretan rumah, pagar, pohon, semak",
  city: "kota: gedung tinggi, taman, siluet kota di cakrawala",
  forest: "hutan: pohon rapat, semak, batu, barisan hutan di cakrawala",
  sea: "laut: laut luas, pulau kecil berpalem, perahu, mercusuar, burung",
  studio: "studio (flat3d): lantai papan, dinding panel bilah kayu, cetakan seni minimalis, rak, lampu, tanaman",
  motion: "grafik data 3D: dinding & lantai bergrid, bentuk geometris melayang di tepi (untuk adegan angka/persentase)",
  room: "ruangan isometrik: lantai kayu, dinding plester & panel bilah, cetakan seni, rak, jendela, perabot",
} as const;
export type SetName = keyof typeof SETS;
export const SET_NAMES = Object.keys(SETS) as SetName[];

export const PARTICLES = {
  sparkles: "kerlip bintang kecil",
  dust: "debu cahaya melayang",
  bubbles: "gelembung naik",
  leaves: "daun berjatuhan",
  snow: "salju",
  rain: "hujan",
  confetti: "konfeti warna-warni",
  fireflies: "kunang-kunang bercahaya",
  smoke: "asap kelabu naik perlahan (polusi, asap rokok)",
} as const;
export type ParticleType = keyof typeof PARTICLES;

export const ANIMS = {
  float: "melayang naik-turun (amount, speed)",
  bob: "memantul kecil",
  spin: "berputar sumbu Y (speed rad/detik)",
  sway: "bergoyang kiri-kanan (amount rad)",
  pulse: "berdenyut skala",
  pop: "muncul membal di detik `at` (+SFX pop)",
  rise: "naik dari bawah di detik `at`",
  out: "mengecil hilang di detik `at`",
  move: "bergerak ke `to` mulai `at` selama `dur`",
} as const;
export type AnimType = keyof typeof ANIMS;

export const SFX = ["whoosh", "pop", "ding", "swoosh", "tick", "sparkle", "thud", "impact", "blip", "data", "servo", "zap", "transit", "hum", "motor", "fan", "hiss", "liquid", "seal", "click", "kertas", "glitch", "fokus"] as const;
export type SfxName = (typeof SFX)[number];

/**
 * Pustaka objek gabungan. TIDAK ADA primitif polos (box/sphere/cylinder) —
 * setiap entri adalah susunan beberapa bagian. Objek baru = tambahkan
 * komponen di src/three/props + daftarkan di sini dan di registry.
 * layer: lapisan yang disarankan (bg/mg/fg) — validator memakai ini untuk peringatan.
 */
export const PROPS = {
  // karakter
  character: { layer: "fg", desc: "karakter prosedural; wajib `pose`, opsional `look`" },
  // panggung / tanah (midground)
  island: { layer: "mg", desc: "pulau melayang berumput + batu bawah (combo/lowpoly)" },
  islandRound: { layer: "mg", desc: "pulau bundar low-poly bertebing" },
  room: { layer: "mg", desc: "ruang isometrik: lantai + 2 dinding + jendela" },
  stageDisk: { layer: "mg", desc: "panggung bundar pastel (flat3d)" },
  ground: { layer: "mg", desc: "hamparan tanah berumput bergelombang" },
  ocean: { layer: "mg", desc: "laut low-poly bergelombang" },
  road: { layer: "mg", desc: "jalan dengan marka" },
  // latar belakang
  mountains: { layer: "bg", desc: "deretan gunung low-poly berpuncak salju" },
  hills: { layer: "bg", desc: "bukit-bukit lembut berlapis" },
  sun: { layer: "bg", desc: "matahari dengan halo" },
  moon: { layer: "bg", desc: "bulan sabit + bintang" },
  cityline: { layer: "bg", desc: "siluet gedung kota berjendela" },
  backdrop: { layer: "bg", desc: "dinding latar studio melengkung + bentuk dekoratif" },
  forest: { layer: "bg", desc: "barisan pohon jauh" },
  // alam (mg/fg)
  tree: { layer: "mg", desc: "pohon cemara dua tingkat" },
  roundTree: { layer: "mg", desc: "pohon tajuk bulat" },
  palm: { layer: "mg", desc: "pohon kelapa" },
  bush: { layer: "fg", desc: "semak bulat bergerombol" },
  rocks: { layer: "fg", desc: "gugusan batu" },
  flowers: { layer: "fg", desc: "rumpun bunga" },
  grass: { layer: "fg", desc: "rumpun rumput" },
  cloud: { layer: "bg", desc: "awan low-poly" },
  // bangunan & landmark
  house: { layer: "mg", desc: "rumah kecil beratap" },
  lighthouse: { layer: "mg", desc: "mercusuar bergaris + sorotan berputar" },
  tower: { layer: "mg", desc: "gedung tinggi berjendela" },
  pyramid: { layer: "mg", desc: "piramida bertingkat" },
  temple: { layer: "mg", desc: "bangunan kuno berpilar" },
  windmill: { layer: "mg", desc: "turbin angin modern (tiga bilah berputar)" },
  boat: { layer: "mg", desc: "perahu layar (gunakan anim move/float)" },
  // interior
  desk: { layer: "mg", desc: "meja kerja + monitor grafik + lampu + mug" },
  chair: { layer: "mg", desc: "kursi kantor" },
  sofa: { layer: "mg", desc: "sofa empuk" },
  bed: { layer: "mg", desc: "kasur dengan bantal & selimut" },
  bookshelf: { layer: "mg", desc: "rak buku penuh" },
  pottedPlant: { layer: "fg", desc: "tanaman pot" },
  table: { layer: "mg", desc: "meja makan bundar" },
  wallClock: { layer: "bg", desc: "jam dinding (jarum bergerak)" },
  window: { layer: "bg", desc: "jendela dengan tirai" },
  rug: { layer: "mg", desc: "karpet bundar" },
  // ikon & benda pahlawan (fg) — biasanya melayang
  heart: { layer: "fg", desc: "hati 3D" },
  drop: { layer: "fg", desc: "tetes air mengilap" },
  apple: { layer: "fg", desc: "apel dengan daun" },
  bulb: { layer: "fg", desc: "bohlam menyala (ide)" },
  brain: { layer: "fg", desc: "otak bergumpal" },
  coins: { layer: "fg", desc: "tumpukan koin (data: tinggi tiap tumpukan)" },
  moneyBag: { layer: "fg", desc: "kantong uang" },
  barChart: { layer: "fg", desc: "grafik batang (data: nilai 0..1, tumbuh)" },
  pieChart: { layer: "fg", desc: "diagram pai (data: proporsi)" },
  globe: { layer: "fg", desc: "bola dunia berputar dengan benua" },
  hourglass: { layer: "fg", desc: "jam pasir" },
  clockIcon: { layer: "fg", desc: "jam alarm" },
  magnifier: { layer: "fg", desc: "kaca pembesar" },
  gear: { layer: "fg", desc: "roda gigi (berputar)" },
  check: { layer: "fg", desc: "lencana centang hijau (FAKTA)" },
  cross: { layer: "fg", desc: "lencana silang merah (MITOS)" },
  questionOrb: { layer: "fg", desc: "bola misteri dengan tanda tanya terbuat dari kapsul" },
  pill: { layer: "fg", desc: "kapsul obat dua warna" },
  star: { layer: "fg", desc: "bintang 3D" },
  bolt: { layer: "fg", desc: "petir/energi" },
  shield: { layer: "fg", desc: "perisai" },
  rocket: { layer: "fg", desc: "roket" },
  phoneBig: { layer: "fg", desc: "smartphone besar dengan layar menyala" },
  laptop: { layer: "fg", desc: "laptop terbuka" },
  bookOpen: { layer: "fg", desc: "buku terbuka" },
  bottle: { layer: "fg", desc: "botol minum" },
  mug: { layer: "fg", desc: "cangkir beruap" },
  bowl: { layer: "fg", desc: "mangkuk makanan" },
  carrot: { layer: "fg", desc: "wortel" },
  bread: { layer: "fg", desc: "roti" },
  dna: { layer: "fg", desc: "heliks DNA berputar" },
  atom: { layer: "fg", desc: "atom dengan elektron mengorbit" },
  speech: { layer: "fg", desc: "balon ucapan berisi ikon (variant: heart|dots|bulb)" },
  arrowUp: { layer: "fg", desc: "panah naik (tren)" },
  battery: { layer: "fg", desc: "baterai (value 0..1)" },
  zzz: { layer: "fg", desc: "gelembung tidur melayang (tanpa huruf)" },
  terrain: { layer: "mg", desc: "tanah luas 96×96 low-poly berpetak warna (colors: 3 hijau) — dipakai set" },
  studioFloor: { layer: "mg", desc: "lantai studio 44×44 bertekstur papan (variant: tiles)" },
  // ---- grafik data 3D flat (adegan persentase/perbandingan/hitungan; tanpa teks angka) ----
  mgDonut: { layer: "fg", desc: "donat persentase terisi bertahap (value 0..1; variant percent = simbol % di tengah; colors: isi, jalur)" },
  mgPie: { layer: "fg", desc: "diagram pai, potongan pertama disorot menjorok (data: proporsi; colors per potongan)" },
  mgBars: { layer: "fg", desc: "batang tumbuh + jalur samar maksimum (data: nilai; variant horizontal/highlight-last/highlight-first; colors per batang)" },
  mgPeople: { layer: "fg", desc: "piktogram orang, sebagian disorot (data: [jumlah, kolom]; value: proporsi disorot; colors: dasar, sorot)" },
  mgLine: { layer: "fg", desc: "garis tren tergambar progresif dengan titik (data: nilai titik; colors: garis, titik, sumbu)" },
  mgBubbles: { layer: "fg", desc: "lingkaran bersarang, luas ∝ nilai (data menurun, mis. [7000,250,69])" },
  mgSymbol: { layer: "fg", desc: "simbol matematika 3D (variant plus/minus/times/divide/equals/percent/up/down)" },
  mgBackdrop: { layer: "bg", desc: "dinding + lantai bergrid infografik (otomatis dari set motion)" },
  mgPlinth: { layer: "mg", desc: "alas podium dua tingkat untuk grafik data 3D (colors: alas, atas, aksen)" },
  mgShape: { layer: "bg", desc: "bentuk dekor melayang (variant cube/ring/sphere/pill/half/cone/plus)" },
  wallFrame: { layer: "bg", desc: "bingkai lukisan dinding bergambar pemandangan (variant: abstract)" },
  wallShelf: { layer: "bg", desc: "rak dinding berisi buku, vas, tanaman" },
  floorLamp: { layer: "mg", desc: "lampu lantai dengan kap" },
  birds: { layer: "bg", desc: "kawanan burung terbang melintas (value = jumlah)" },
  fence: { layer: "fg", desc: "pagar kayu 2,6 panjang" },
  cigarette: { layer: "fg", desc: "rokok besar mendatar dengan bara & asap mengepul (colors: kertas, filter, asap)" },
  lungs: { layer: "fg", desc: "paru-paru bernapas; value 0 = sehat merah muda … 1 = kotor kelabu berbercak" },
  noSmoking: { layer: "fg", desc: "rambu dilarang merokok (cincin merah, garis miring, rokok)" },
} as const;
export type PropType = keyof typeof PROPS;
export const PROP_NAMES = Object.keys(PROPS) as [PropType, ...PropType[]];

/** Nama yang ditolak validator karena merupakan primitif polos. */
export const FORBIDDEN_PRIMITIVES = [
  "box",
  "cube",
  "sphere",
  "ball",
  "cylinder",
  "cone",
  "torus",
  "donut",
  "plane",
  "capsule",
  "primitive",
];

export const LOOK_PRESETS = {
  // palet busana modern yang kalem (bukan warna primer mainan)
  dinda: { skin: "#e6bc98", hair: "#3a2620", shirt: "#d8b06c", pants: "#3b4a66", shoe: "#efece6", hairStyle: "bun" },
  raka: { skin: "#8a5a3e", hair: "#1c1715", shirt: "#c46a4e", pants: "#2c3344", shoe: "#ecebe7", hairStyle: "short" },
  sari: { skin: "#dcaa86", hair: "#251915", shirt: "#7e76b5", pants: "#2b2f3a", shoe: "#e9e4da", hairStyle: "long" },
  budi: { skin: "#bd8762", hair: "#2e2219", shirt: "#4f8a80", pants: "#384155", shoe: "#dedad2", hairStyle: "cap" },
  nenek: { skin: "#e8c2a4", hair: "#cfcfd4", shirt: "#c08a97", pants: "#5d5270", shoe: "#f0ede6", hairStyle: "bun" },
  dokter: { skin: "#cf9c78", hair: "#2a211c", shirt: "#f1f2f4", pants: "#3f5a8a", shoe: "#2f3442", hairStyle: "short" },
} as const;
export type LookPreset = keyof typeof LOOK_PRESETS;
export const HAIR_STYLES = ["short", "bun", "long", "cap", "bald"] as const;
