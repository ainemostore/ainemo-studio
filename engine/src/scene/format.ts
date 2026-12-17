/**
 * FORMAT CERITA (keputusan pemilik 2026-12-17, usulan A): cara bercerita, TERPISAH dari kategori (topik) dan studio.
 * Format berlaku di SEMUA studio — mis. "Mitos mesin mobil" = studio Bedah + format Mitos vs Fakta;
 * "Bagaimana jika Indonesia tanpa pulau" = studio Geografi + format What If.
 * Dicatat di kepala script.md: `- Format: <id>` (kosong = penjelasan). Data murni (tanpa import) agar bisa dipakai
 * komposisi, validator, studio, dan panduan AI.
 *
 * Kategori lama "Mitos vs Fakta" & 'Simulasi "What If"' (sebelum 2026-12-17) tidak lagi ditawarkan; proyek lama tetap
 * diterima validator dan formatnya dibaca dari kategori lamanya.
 */
export const FORMATS = {
  penjelasan: {
    nama: "Penjelasan",
    ringkas: "menjelaskan apa/kenapa/bagaimana sebuah topik (bawaan)",
    mood: null,
  },
  "mitos-fakta": {
    nama: "Mitos vs Fakta",
    ringkas: "menguji kebenaran klaim populer lalu membuktikan faktanya (benar vs salah)",
    mood: "twist-misterius",
  },
  "what-if": {
    nama: 'Simulasi "What If"',
    ringkas: "skenario pengandaian/ekstrem dan akibatnya langkah demi langkah",
    mood: "megah-petualangan",
  },
  "how-to": {
    nama: "How to (langkah praktis)",
    ringkas: "langkah berurutan yang bisa langsung dipraktikkan (cara benar vs salah)",
    mood: null,
  },
  kisah: {
    nama: "Kisah (kronologi)",
    ringkas: "cerita berurutan waktu: awal, titik balik, akhir",
    mood: null,
  },
} as const;
export type FormatId = keyof typeof FORMATS;
export const FORMAT_IDS = Object.keys(FORMATS) as FormatId[];
export const FORMAT_BAWAAN: FormatId = "penjelasan";
export const isFormat = (x: unknown): x is FormatId => typeof x === "string" && x in FORMATS;

/** kategori lama yang sebenarnya format (sebelum 2026-12-17) */
export const KATEGORI_JADI_FORMAT: Record<string, FormatId> = {
  "Mitos vs Fakta": "mitos-fakta",
  'Simulasi "What If"': "what-if",
};

/** format proyek dari kepala script.md; proyek lama: dari kategori lamanya; kosong = penjelasan */
export const formatDariNaskah = (md: string | null | undefined): FormatId => {
  const m = /^-\s*Format:\s*([a-z-]+)/im.exec(md ?? "");
  if (m && isFormat(m[1])) return m[1];
  const k = /^-\s*Kategori:\s*(.+?)\s*$/im.exec(md ?? "")?.[1];
  return (k && KATEGORI_JADI_FORMAT[k]) || FORMAT_BAWAAN;
};

/** mood musik khusus format (null = ikut kategori) */
export const moodFormat = (id: FormatId): string | null => FORMATS[id].mood;

/** tebakan format dari judul (null = penjelasan / tidak yakin) */
export const tebakFormatJudul = (judul: string): FormatId | null => {
  const j = ` ${judul.toLowerCase().replace(/[^a-z0-9à-ÿ\s-]/g, " ").replace(/\s+/g, " ")} `;
  if (/ (benarkah|mitos|hoaks|hoax|apakah benar|fakta atau mitos|beneran nggak|benar nggak) /.test(j)) return "mitos-fakta";
  if (/ (bagaimana jika|apa yang terjadi (jika|kalau)|what if|seandainya|andaikan|kalau saja) /.test(j)) return "what-if";
  if (/ (kisah|tragedi|tenggelamnya|runtuhnya|asal-usul|asal usul|kronologi|detik-detik) /.test(j)) return "kisah";
  if (/ (cara (?!kerja)\S+|langkah|tips|trik|apa yang harus dilakukan) /.test(j)) return "how-to";
  return null;
};

/** buang kata penanda format dari judul agar tebakan studio/kategori hanya melihat TOPIK */
export const topikJudul = (judul: string) =>
  ` ${judul.toLowerCase().replace(/[^a-z0-9à-ÿ\s-]/g, " ").replace(/\s+/g, " ")} `.replace(
    / (benarkah|mitos|hoaks|hoax|apakah benar|fakta atau mitos|bagaimana jika|apa yang terjadi (jika|kalau)|what if|seandainya|andaikan) /g,
    " ",
  );
