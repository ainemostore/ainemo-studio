/**
 * Tiga studio gaya ainemo (keputusan pemilik 2026-12-16, KEPUTUSAN.md):
 * satu mesin bersama + paket gaya per studio. Kategori & templat DIKUNCI per studio.
 * Dipakai bersama oleh validator (scripts/lib/validate.ts), studio (scripts/ui.ts) dan panduan AI.
 */
import type { Category } from "./catalog.ts";

export type StudioId = "sinematik-manekin" | "bedah-mekanisme" | "geografi-3d";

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
  /** warna tema tampilan studio (UI) */
  tema: { aksen: string; gelap: string; lembut: string };
};

export const STUDIOS: Record<StudioId, StudioDef> = {
  "sinematik-manekin": {
    id: "sinematik-manekin",
    nama: "Sinematik",
    ikon: "🎬",
    ringkas: "Cerita sinematik dengan tokoh utama kapsul: survival, tubuh, mitos, sains, sejarah, uang, dan lainnya.",
    kategori: [
      "How to & Survival",
      'Simulasi "What If"',
      "Tubuh & Medis (X-Ray)",
      "Mitos vs Fakta",
      "Sains & Alam",
      "Sejarah & Rekonstruksi",
      "Psikologi & Kebiasaan",
      "Makanan & Gizi",
      "Uang & Ekonomi",
    ],
    templat: ["stat-hero", "crowd-ratio", "compare-bars", "cycle", "hero-headline", "xray-organ", "benar-salah", "kurva-data", "ikon-kaca", "manekin-aksi"],
    tema: { aksen: "#ff5a1f", gelap: "#1f1a17", lembut: "#ffe9de" },
  },
  "bedah-mekanisme": {
    id: "bedah-mekanisme",
    nama: "Bedah Mekanisme",
    ikon: "⚙️",
    ringkas: "Bongkar & potong mesin atau teknologi: exploded view, cutaway, aliran di dalam komponen. Tanpa tokoh.",
    kategori: ["Cara Kerja & Mekanisme", "Teknologi & Inovasi"],
    templat: ["cutaway-model", "model-showcase", "bongkar-mesin", "aliran-dalam"],
    tema: { aksen: "#ff7a1a", gelap: "#13202d", lembut: "#e3edf5" },
  },
  "geografi-3d": {
    id: "geografi-3d",
    nama: "Geografi 3D Maps",
    ikon: "🌍",
    ringkas: "Globe, peta berelief asli, rute, peta data, dan perbandingan skala negara/kota.",
    // 6 kategori (pemilik 2026-12-16) menggantikan "Geografi & Fakta Dunia" — topik wajib lulus "uji peta" (STYLE.md)
    kategori: ["Negara & Perbatasan Unik", "Perbandingan Ukuran & Skala", "Rute & Jalur Dunia", "Peta Data & Statistik", "Tempat Ekstrem & Flyover", "Sejarah di Peta"],
    kategoriLama: ["Geografi & Fakta Dunia"],
    templat: ["terbang-bumi", "peta-dunia", "globe", "peta-negara", "zoom-angkasa", "ukuran-asli", "manekin-skala", "rute", "peta-data"],
    tema: { aksen: "#c9971f", gelap: "#0c2340", lembut: "#fbf1d8" },
  },
};

export const STUDIO_IDS = Object.keys(STUDIOS) as StudioId[];
export const STUDIO_BAWAAN: StudioId = "sinematik-manekin";

export const isStudio = (x: unknown): x is StudioId => typeof x === "string" && x in STUDIOS;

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
 * Sengaja hati-hati: hanya kata yang jelas menunjuk mesin/teknologi atau geografi. null = tidak yakin (boleh di studio mana pun
 * — AI tetap memilih kategori dari daftar studio, dan validator menolak kategori di luar studio).
 */
export const tebakStudioJudul = (judul: string): StudioId | null => {
  const j = ` ${judul.toLowerCase().replace(/[^a-z0-9à-ÿ\s-]/g, " ").replace(/\s+/g, " ")} `;
  // pengandaian & mitos selalu milik Sinematik (What If / Mitos vs Fakta), walau menyebut negara atau mesin
  if (/ (bagaimana jika|apa yang terjadi (jika|kalau)|what if|benarkah|mitos|hoaks|apakah benar|fakta atau mitos) /.test(j)) return "sinematik-manekin";
  const bedah =
    / (membedah|bedah|cara kerja|mekanisme|di balik mesin|isi dalam|bagian dalam|komponen|mesin (mobil|motor|jet|pesawat|cuci|diesel|uap)|kulkas|ac|lift|jam tangan|magicom|rice cooker|eskalator|kompresor|transmisi|rem abs|turbin|microchip|mikrocip|chip|cpu|gpu|prosesor|transistor|semikonduktor|kecerdasan buatan|ai|internet|wifi|wi-fi|bluetooth|satelit|gps|5g|server|baterai lithium|panel surya|robot) /;
  const geo =
    / (negara|negara-negara|kota|ibu kota|ibukota|benua|perbatasan|pulau|kepulauan|peta|garis khatulistiwa|garis tanggal|zona waktu|samudra|samudera|selat|terusan|gurun|pegunungan|gunung tertinggi|sungai terpanjang|danau terbesar|provinsi|wilayah|ukuran asli|jalur pesawat|jalur kapal) /;
  // tanda Sinematik: cara melakukan/selamat (bukan "cara kerja"), tubuh & kesehatan, kebiasaan, uang, makanan, sejarah
  const sine =
    / (cara (?!kerja)\S+|selamat|bahaya|pertolongan|apa yang harus dilakukan|posisi tubuh|tubuh|otak|jantung|paru|organ|penyakit|obat|rokok|merokok|begadang|kebiasaan|psikologi|kenapa kita|uang|inflasi|harga|gaji|makanan|makan|minuman|gizi|nasi|sejarah|kisah|asal-usul|tenggelamnya|penemu) /;
  const hits = [sine.test(j) && "sinematik-manekin", bedah.test(j) && "bedah-mekanisme", geo.test(j) && "geografi-3d"].filter(Boolean) as StudioId[];
  if (hits.length === 1) return hits[0];
  return null;
};
