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
 * Tebakan cepat studio yang cocok untuk sebuah judul (dipakai studio sebelum proyek dibuat).
 * Sengaja hati-hati: hanya kata yang jelas menunjuk mesin/teknologi, geografi, atau tubuh. null = tidak yakin (boleh di studio mana pun
 * — AI tetap memilih kategori dari daftar studio, dan validator menolak kategori di luar studio).
 */
export const tebakStudioJudul = (judul: string): StudioId | null => {
  // format (mitos / what if) TIDAK menentukan studio (pemilik 2026-12-17): yang dilihat hanya TOPIK judul
  const j = topikJudul(judul);
  const bedah =
    / (membedah|bedah|cara kerja|mekanisme|di balik mesin|isi dalam|bagian dalam|komponen|mesin (mobil|motor|jet|pesawat|cuci|diesel|uap)|kulkas|ac|lift|jam tangan|magicom|rice cooker|eskalator|kompresor|transmisi|rem abs|turbin|microchip|mikrocip|chip|cpu|gpu|prosesor|transistor|semikonduktor|kecerdasan buatan|ai|internet|wifi|wi-fi|bluetooth|satelit|gps|5g|server|baterai lithium|panel surya|robot) /;
  const geo =
    / (negara|negara-negara|kota|ibu kota|ibukota|benua|perbatasan|pulau|kepulauan|peta|garis khatulistiwa|garis tanggal|zona waktu|samudra|samudera|selat|terusan|gurun|pegunungan|gunung tertinggi|sungai terpanjang|danau terbesar|provinsi|wilayah|ukuran asli|jalur pesawat|jalur kapal) /;
  // tanda Sinematik: cara melakukan/selamat (bukan "cara kerja"), tubuh & kesehatan, kebiasaan, uang, makanan, sejarah
  const sine =
    / (cara (?!kerja)\S+|selamat|bahaya|pertolongan|apa yang harus dilakukan|posisi tubuh|kebiasaan|psikologi|kenapa kita|uang|inflasi|harga|gaji|makanan|makan|minuman|gizi|nasi|sejarah|kisah|asal-usul|tenggelamnya|penemu) /;
  // tanda Anatomi 3D (2026-12-17): organ, penyakit, efek ke tubuh
  const anat =
    / (tubuh|jantung|paru|paru-paru|organ|ginjal|lambung|usus|liver|tulang|kerangka|otot|saraf|darah|pembuluh|sel darah|virus|bakteri|imun|kekebalan|penyakit|kanker|diabetes|stroke|obat|rokok|merokok|begadang|dehidrasi|hipotermia|kulit|gigi|mata|telinga|perut|perutmu|tubuhmu|pencernaan|anatomi) /;
  // tanda 3D Explainer Documentary (2026-12-18): berita, politik, kasus, misteri, brand & tokoh
  const dok =
    / (berita|politik|pemilu|pilkada|dpr|korupsi|koruptor|kasus|pembunuhan|penculikan|perampokan|penipuan|skandal|misteri|misterius|hilangnya|menghilang|teori konspirasi|brand|merek|perusahaan|startup|bangkrut|kemiskinan|rakyat|pemerintah|presiden|menteri|demo|demonstrasi) /;
  const hits = [sine.test(j) && "sinematik-manekin", bedah.test(j) && "bedah-mekanisme", geo.test(j) && "geografi-3d", anat.test(j) && "anatomi-3d", dok.test(j) && "explainer-dokumenter"].filter(Boolean) as StudioId[];
  if (hits.length === 1) return hits[0];
  // tubuh vs Sinematik (2026-12-17): kata tubuh/organ lebih spesifik ("Bahaya Merokok", "Nasi di Perutmu" → Anatomi 3D),
  // kecuali judulnya jelas cara selamat / pertolongan (How to & Survival)
  if (hits.length === 2 && hits.includes("anatomi-3d") && hits.includes("sinematik-manekin"))
    return / (selamat|pertolongan|posisi tubuh|apa yang harus dilakukan|cara (?!kerja)\S+) /.test(j) ? "sinematik-manekin" : "anatomi-3d";
  return null;
};
