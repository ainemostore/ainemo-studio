/**
 * Studio gaya ainemo (keputusan pemilik 2026-12-16; studio ke-4 Anatomi 3D 2026-12-17, KEPUTUSAN.md):
 * satu mesin bersama + paket gaya per studio. Kategori & templat DIKUNCI per studio.
 * Dipakai bersama oleh validator (scripts/lib/validate.ts), studio (scripts/ui.ts) dan panduan AI.
 */
import type { Category } from "./catalog.ts";
import { topikJudul } from "./format.ts";

export type StudioId = "sinematik-manekin" | "bedah-mekanisme" | "geografi-3d" | "anatomi-3d" | "explainer-dokumenter";

export type StudioDef = {
  id: StudioId;
  nama: string;
  ikon: string;
  ringkas: string;
  kategori: Category[];
  /** kategori lama yang masih diterima validator untuk proyek lama, tetapi tidak lagi ditawarkan */
  kategoriLama?: Category[];
  /** templat scene.json (`"cinematic"`) yang HANYA boleh dipakai studio ini */
  templat: string[];
  /** templat milik studio lain yang masih boleh dipakai PROYEK LAMA studio ini (kategori lama) */
  templatLama?: string[];
  /** templat milik studio lain yang BOLEH dipinjam untuk adegan dunia nyata (CLAUDE.md no. 12b, 2026-12-19) */
  templatPinjam?: string[];
  /** warna tema tampilan studio (UI) */
  tema: { aksen: string; gelap: string; lembut: string };
  /** nama pendek paket gaya (nama ZIP `ainemo-gaya-<pendek>-<versi>.zip`, sama dengan nama di lisensi) */
  pendek: string;
  /**
   * ISI PAKET GAYA (keputusan pemilik 2026-12-17, Tahap 1 "inti + paket gaya"): path relatif dari folder instalasi
   * (akhiran "/" = folder). Edisi jual "inti" tidak membawa path ini; pembeli memasang ZIP paket gaya di studio.
   * File pertama WAJIB styles/<id>/STYLE.md (penanda paket terpasang).
   */
  paket: string[];
};

export const STUDIOS: Record<StudioId, StudioDef> = {
  "sinematik-manekin": {
    id: "sinematik-manekin",
    nama: "Sinematik",
    ikon: "🎬",
    ringkas: "Cerita sinematik dengan tokoh utama kapsul: survival, sains, sejarah, psikologi, makanan, uang.",
    // "Mitos vs Fakta" & 'Simulasi "What If"' jadi FORMAT (berlaku di semua studio, pemilik 2026-12-17) — lihat format.ts;
    // "Tubuh & Medis (X-Ray)" pindah ke studio Anatomi 3D (pemilik 2026-12-17) — proyek lama tetap diterima
    kategoriLama: ["Mitos vs Fakta", 'Simulasi "What If"', "Tubuh & Medis (X-Ray)"],
    kategori: [
      "How to & Survival",
      "Sains & Alam",
      "Sejarah & Rekonstruksi",
      "Psikologi & Kebiasaan",
      "Makanan & Gizi",
      "Uang & Ekonomi",
    ],
    templat: ["stat-hero", "crowd-ratio", "compare-bars", "cycle", "hero-headline", "benar-salah", "kurva-data", "ikon-kaca", "manekin-aksi"],
    templatLama: ["xray-organ"],
    tema: { aksen: "#ff5a1f", gelap: "#1f1a17", lembut: "#ffe9de" },
    pendek: "sinematik",
    paket: ["styles/sinematik-manekin/", "engine/public/assets/models/skf-6e5fe516352f45f3bc0517f6c5594d26/"],
  },
  "bedah-mekanisme": {
    id: "bedah-mekanisme",
    nama: "Bedah Mekanisme",
    ikon: "⚙️",
    ringkas: "Bongkar & potong mesin atau teknologi: exploded view, cutaway, aliran di dalam komponen. Tanpa tokoh.",
    kategori: ["Cara Kerja & Mekanisme", "Teknologi & Inovasi"],
    templat: ["cutaway-model", "model-showcase", "bongkar-mesin", "aliran-dalam"],
    tema: { aksen: "#2563eb", gelap: "#0f1e30", lembut: "#e3edf8" },
    pendek: "bedah",
    paket: [
      "styles/bedah-mekanisme/",
      "engine/public/assets/models/circuit_board/",
      "engine/public/assets/models/skf-366f7dfa18744ccf8cee119f26446022/",
      "engine/public/assets/models/skf-c6e193ac304e477aaed7946289dbe150/",
    ],
  },
  "geografi-3d": {
    id: "geografi-3d",
    nama: "Geografi 3D Maps",
    ikon: "🌍",
    ringkas: "Globe, peta berelief asli, rute, peta data, perbandingan skala negara/kota, dan antariksa (planet, orbit, galaksi).",
    // 6 kategori awal (pemilik 2026-12-16; ke-7 Antariksa 2026-12-22) menggantikan "Geografi & Fakta Dunia" — topik wajib lulus "uji peta" (STYLE.md)
    kategori: ["Negara & Perbatasan Unik", "Perbandingan Ukuran & Skala", "Rute & Jalur Dunia", "Peta Data & Statistik", "Tempat Ekstrem & Flyover", "Sejarah di Peta", "Antariksa & Tata Surya"],
    kategoriLama: ["Geografi & Fakta Dunia"],
    templat: ["terbang-bumi", "peta-dunia", "globe", "peta-negara", "zoom-angkasa", "ukuran-asli", "manekin-skala", "rute", "peta-data", "potongan-vertikal", "ukur-bentang", "banding-luas", "dinamika-peta", "planet-dekat", "deret-planet", "orbit-tatasurya", "zoom-kosmik", "gerhana-jalur", "gerhana-langit", "gerhana-peta", "siang-malam", "musim-sumbu", "fase-bulan", "jejak-iss", "terbang-planet", "kawah-tumbukan", "lintasan-komet", "lintasan-wahana"],
    tema: { aksen: "#b8820b", gelap: "#0b223d", lembut: "#fbf1d8" },
    pendek: "geografi",
    paket: ["styles/geografi-3d/", ".claude/skills/geografi-3d-nyata/", ".claude/skills/ainemo/references/geografi-3d.md", "engine/public/geo/", "engine/public/antariksa/"],
  },
  // studio ke-4 (keputusan pemilik 2026-12-17, docs/rencana-studio-tubuh.md): tubuh manusia gaya X-ray/hologram medis,
  // tokoh kapsul sebagai pembuka lalu tubuh kaca; tanpa Blender. Tahap 1 = kerangka; templat baru menyusul (tahap 3).
  "anatomi-3d": {
    id: "anatomi-3d",
    nama: "Anatomi 3D",
    ikon: "🫀",
    ringkas: "Tubuh manusia dalam 3D: organ, penyakit, efek kebiasaan, dan batas ekstrem tubuh — gaya X-ray hologram medis.",
    kategori: ["Organ & Cara Kerja Tubuh", "Penyakit & Pertahanan Tubuh", "Kebiasaan & Efek ke Tubuh", "Tubuh di Batas Ekstrem"],
    templat: ["xray-organ", "jalur-tubuh", "sehat-vs-rusak"],
    // pembuka & penutup dunia nyata (tokoh makan, merokok, minum obat…) — aturan no. 12b
    templatPinjam: ["manekin-aksi"],
    tema: { aksen: "#0b9484", gelap: "#061c24", lembut: "#daf4ef" },
    pendek: "anatomi",
    paket: ["styles/anatomi-3d/", ".claude/skills/ainemo/references/anatomi-3d.md", "engine/public/anatomi/"],
  },
  // studio ke-5 (keputusan pemilik 2026-12-18): dokumenter gaya Vox — satu dunia 3D "Meja Investigasi" (meja + papan bukti +
  // peta + arsip), transisi = gerak kamera; foto/klip NYATA dari folder aset proyek; teks di layar khusus studio ini boleh.
  "explainer-dokumenter": {
    id: "explainer-dokumenter",
    nama: "3D Explainer Documentary",
    ikon: "🔎",
    ringkas: "Dokumenter gaya Vox di meja investigasi 3D: berita, kasus, misteri, sejarah, penjelajah dunia & waktu, kisah brand.",
    kategori: ["Berita & Politik", "Kasus Kriminal", "Misteri Belum Terpecahkan", "Sejarah Masa Lalu", "Penjelajah Dunia", "Penjelajah Waktu", "Kisah Brand & Tokoh"],
    templat: ["dok-judul", "dok-foto", "dok-berita", "dok-angka", "dok-lini-masa", "dok-peta", "dok-kutipan"],
    tema: { aksen: "#d92632", gelap: "#1a1715", lembut: "#f7e3e4" },
    pendek: "explainer",
    paket: ["styles/explainer-dokumenter/"],
  },
};

export const STUDIO_IDS = Object.keys(STUDIOS) as StudioId[];
export const STUDIO_BAWAAN: StudioId = "sinematik-manekin";

export const isStudio = (x: unknown): x is StudioId => typeof x === "string" && x in STUDIOS;

/** studio pemilik sebuah path (relatif folder instalasi, pemisah "/") bila path itu bagian paket gaya; null = milik inti */
export const studioDariPathPaket = (rel: string): StudioId | null =>
  STUDIO_IDS.find((id) => STUDIOS[id].paket.some((p) => (p.endsWith("/") ? rel.startsWith(p) : rel === p))) ?? null;

/** studio pemilik sebuah kategori */
export const studioDariKategori = (c: string): StudioId | null =>
  STUDIO_IDS.find((id) => ([...STUDIOS[id].kategori, ...(STUDIOS[id].kategoriLama ?? [])] as string[]).includes(c)) ?? null;
/** kategori yang diterima validator untuk sebuah studio (kategori aktif + kategori lama) */
export const kategoriDiterima = (id: StudioId): string[] => [...STUDIOS[id].kategori, ...(STUDIOS[id].kategoriLama ?? [])];

/** studio pemilik sebuah templat (null = adegan bespoke / uji / bukan templat studio) */
export const studioDariTemplat = (key: string): StudioId | null => STUDIO_IDS.find((id) => STUDIOS[id].templat.includes(key)) ?? null;

/** studio proyek dari kepala script.md ("- Style video: <id>"); kosong/tidak dikenal = sinematik */
export const studioDariNaskah = (md: string | null | undefined): StudioId => {
  const m = /^- Style video:\s*([a-z0-9-]+)/m.exec(md ?? "");
  return m && isStudio(m[1]) ? m[1] : STUDIO_BAWAAN;
};

/**
 * TEBAKAN STUDIO BERSKOR (Gelombang 0B, 2026-12-22; menggantikan aturan "satu kata kunci"). Tiap petunjuk punya bobot:
 * 4 = pasti milik studio itu, 3 = kuat, 2 = sedang, 1 = lemah. `yakin` (dipakai memblokir proyek salah studio) hanya bila unggul jelas;
 * selain itu paling jauh `saran` (ditampilkan, tidak memblokir). Dijaga 100+ judul uji: scripts/lib/judul-uji.ts.
 */
const PETUNJUK: Record<StudioId, [number, string][]> = {
  "sinematik-manekin": [
    [4, "cara selamat|selamat (dari|kalau|saat|jika)|langkah selamat|pertolongan pertama|apa yang harus dilakukan|posisi tubuh"],
    [3, "psikologi|inflasi|gaji|menabung|resep|gizi|penemu|tenggelamnya|asal-usul|cuan|dopamin|petir"],
    [2, "kebiasaan|kenapa kita|kenapa orang|uang|harga|makanan|makan|minuman|nasi|padang|awet|tempe|sejarah|kisah|bahaya|sepatu"],
    [1, "cara (?!kerja)\\S+|langit"],
  ],
  "bedah-mekanisme": [
    [4, "membedah|bedah|cara kerja|mekanisme|isi dalam|di balik mesin"],
    [3, "mesin (mobil|motor|jet|pesawat|cuci|diesel|uap)|kulkas|lift|magicom|rice cooker|eskalator|kompresor|transmisi|rem abs|microchip|mikrocip|chip|cpu|gpu|prosesor|transistor|semikonduktor|baterai|panel surya"],
    [2, "ac|jam tangan|turbin|kecerdasan buatan|ai|wifi|wi-fi|bluetooth|gps|5g|server|robot|bagian dalam|komponen"],
    [1, "internet|satelit"],
  ],
  "geografi-3d": [
    [
      4,
      "tata surya|pluto|jupiter|saturnus|uranus|neptunus|merkurius|venus|mars|komet|asteroid|gerhana|voyager|galaksi|bima sakti|siang dan malam|zona waktu|garis khatulistiwa|garis tanggal|ukuran asli|point nemo|segitiga bermuda|pangea|tektonik|geopolitik|bawah laut|terusan|perbatasan|palung|ibu kota|ibukota|tanah tak bertuan|sentinel|diomede",
    ],
    [
      3,
      "negara|negara-negara|benua|kepulauan|peta|selat|samudra|samudera|gurun|pegunungan|himalaya|sahara|kutub|megathrust|jalur (pesawat|kapal|kereta)|rute|gunung tertinggi|sungai terpanjang|danau (terbesar|terdalam)|dasar laut|antartika|greenland|majapahit|kekaisaran|kerajaan|satelit buatan|di dunia|tibet|swiss",
    ],
    [2, "pulau|kota|provinsi|wilayah|planet|satelit|orbit|bulan|bumi|penduduk|seluas|lebih luas|terluas|jarak|terdingin|terpanas|terpanjang|terdalam|es mencair|es di kutub|sumatra|jawa|kalimantan|sulawesi|papua|jembatan"],
    [1, "indonesia|laut|gunung|sungai|danau"],
  ],
  "anatomi-3d": [
    [4, "jantung|paru|paru-paru|ginjal|lambung|usus|liver|pembuluh|sel darah|imun|kekebalan|anatomi|perutmu|tubuhmu|pencernaan|merokok|perokok|begadang|diabetes|kanker|stroke"],
    [3, "tubuh|organ|tulang|otot|saraf|darah|virus|bakteri|penyakit|rokok|dehidrasi|hipotermia|sel tubuh"],
    [2, "perut|kulit|gigi|mata|telinga|obat|kerangka"],
  ],
  "explainer-dokumenter": [
    [4, "korupsi|koruptor|pembunuhan|penculikan|perampokan|penipuan|skandal|pemilu|pilkada|teori konspirasi|startup|kemiskinan|kasus"],
    [3, "berita|politik|dpr|brand|merek|perusahaan|bangkrut|hilangnya|menghilang|presiden|menteri|demonstrasi|pemerintah"],
    [2, "misteri|misterius|belum terpecahkan|rakyat|demo"],
  ],
};
const POLA_STUDIO = Object.fromEntries(Object.entries(PETUNJUK).map(([id, xs]) => [id, xs.map(([b, p]) => [b, new RegExp(` (${p})(nya)?(?= )`, "g")] as [number, RegExp])])) as Record<StudioId, [number, RegExp][]>;

export type TebakanStudio = { yakin: StudioId | null; saran: StudioId | null; skor: Record<StudioId, number> };
export const nilaiStudioJudul = (judul: string): TebakanStudio => {
  // format (mitos / what if) TIDAK menentukan studio (pemilik 2026-12-17): yang dilihat hanya TOPIK judul
  const j = topikJudul(judul);
  const skor = Object.fromEntries(STUDIO_IDS.map((id) => [id, POLA_STUDIO[id].reduce((m, [b, p]) => m + b * new Set(j.match(p) ?? []).size, 0)])) as Record<StudioId, number>;
  // cara menyelamatkan diri selalu How to & Survival, walau menyebut lift/mobil/tsunami/tubuh
  if (/ (cara selamat|langkah selamat|selamat (dari|kalau|saat|jika)|pertolongan pertama|apa yang harus dilakukan) /.test(j)) return { yakin: "sinematik-manekin", saran: null, skor };
  const urut = [...STUDIO_IDS].sort((a, b) => skor[b] - skor[a]);
  const [a, b] = urut;
  const beda = skor[a] - skor[b];
  if (skor[a] >= 3 && beda >= 2) return { yakin: a, saran: null, skor };
  return { yakin: null, saran: skor[a] >= 2 && beda >= 1 ? a : null, skor };
};
/** studio yang PASTI cocok (dipakai memblokir proyek salah studio); null = tidak yakin */
export const tebakStudioJudul = (judul: string): StudioId | null => nilaiStudioJudul(judul).yakin;
