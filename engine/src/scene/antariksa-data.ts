/**
 * MESIN LANGIT · data murni (keputusan pemilik 2026-12-22, kategori Geografi ke-7 "Antariksa & Tata Surya", tahap 1).
 * Tanpa React/three: dipakai templat antariksa (browser), validator, dan studio.
 *  - BENDA_LANGIT: ukuran asli (km), orbit (elemen Kepler J2000, cukup akurat untuk visual ±1° beberapa abad), tekstur NASA.
 *  - posisiOrbit(): posisi planet pada tanggal tertentu dari persamaan Kepler (deterministik, tanpa internet).
 *  - cariBenda(): nama Indonesia/Inggris/alias → benda.
 * Sumber angka: NASA Planetary Fact Sheet (radius rata-rata) & elemen orbit rata-rata J2000 (JPL "Approximate Positions
 * of the Planets"). Tekstur: NASA 3D Resources (github.com/nasa/NASA-3D-Resources, "free and without copyright").
 */

export type IdBenda =
  | "matahari"
  | "merkurius"
  | "venus"
  | "bumi"
  | "bulan"
  | "mars"
  | "jupiter"
  | "saturnus"
  | "uranus"
  | "neptunus"
  | "pluto"
  | "charon";

export type BendaLangit = {
  id: IdBenda;
  nama: string;
  alias: string[];
  /** radius rata-rata (km) */
  radiusKm: number;
  /** tekstur (public/…); null = matahari prosedural */
  tex: string | null;
  /** warna label & orbit */
  warna: string;
  /** elemen orbit mengelilingi Matahari: a (SA), e, bujur rata-rata L0 & bujur perihelion (derajat, J2000), periode (tahun) */
  orbit?: { a: number; e: number; L0: number; peri: number; periode: number };
  /** kemiringan sumbu (derajat) — tampilan */
  sumbu?: number;
  cincin?: boolean;
  /** tekstur turunan/perkiraan (bukan peta asli) — ditulis jujur di STYLE.md */
  perkiraan?: boolean;
};

export const BENDA_LANGIT: Record<IdBenda, BendaLangit> = {
  matahari: { id: "matahari", nama: "Matahari", alias: ["sun", "surya", "mentari"], radiusKm: 695700, tex: null, warna: "#ffb020" },
  merkurius: { id: "merkurius", nama: "Merkurius", alias: ["mercury"], radiusKm: 2439.7, tex: "antariksa/merkurius.jpg", warna: "#b9a58f", orbit: { a: 0.387, e: 0.2056, L0: 252.25, peri: 77.46, periode: 0.2408 }, sumbu: 0, perkiraan: true },
  venus: { id: "venus", nama: "Venus", alias: [], radiusKm: 6051.8, tex: "antariksa/venus.jpg", warna: "#ffb36b", orbit: { a: 0.723, e: 0.0068, L0: 181.98, peri: 131.6, periode: 0.6152 }, sumbu: 177 },
  bumi: { id: "bumi", nama: "Bumi", alias: ["earth", "dunia"], radiusKm: 6371, tex: "bumi", warna: "#3d8bff", orbit: { a: 1.0, e: 0.0167, L0: 100.46, peri: 102.94, periode: 1.0 }, sumbu: 23.44 },
  bulan: { id: "bulan", nama: "Bulan", alias: ["moon"], radiusKm: 1737.4, tex: "antariksa/bulan.jpg", warna: "#d9d9d9", sumbu: 6.7 },
  mars: { id: "mars", nama: "Mars", alias: ["planet merah"], radiusKm: 3389.5, tex: "antariksa/mars.jpg", warna: "#ff6b2c", orbit: { a: 1.524, e: 0.0934, L0: 355.45, peri: 336.04, periode: 1.8808 }, sumbu: 25.19 },
  jupiter: { id: "jupiter", nama: "Jupiter", alias: ["yupiter"], radiusKm: 69911, tex: "antariksa/jupiter.jpg", warna: "#e8b07a", orbit: { a: 5.203, e: 0.0484, L0: 34.4, peri: 14.73, periode: 11.862 }, sumbu: 3.13 },
  saturnus: { id: "saturnus", nama: "Saturnus", alias: ["saturn"], radiusKm: 58232, tex: "antariksa/saturnus.jpg", warna: "#ffe14d", orbit: { a: 9.537, e: 0.0539, L0: 49.94, peri: 92.6, periode: 29.457 }, sumbu: 26.73, cincin: true },
  uranus: { id: "uranus", nama: "Uranus", alias: [], radiusKm: 25362, tex: "antariksa/uranus.jpg", warna: "#7fe3ea", orbit: { a: 19.19, e: 0.0473, L0: 313.23, peri: 170.95, periode: 84.02 }, sumbu: 97.77, perkiraan: true },
  neptunus: { id: "neptunus", nama: "Neptunus", alias: ["neptune"], radiusKm: 24622, tex: "antariksa/neptunus.jpg", warna: "#3d6bff", orbit: { a: 30.07, e: 0.0086, L0: 304.88, peri: 44.96, periode: 164.8 }, sumbu: 28.32 },
  pluto: { id: "pluto", nama: "Pluto", alias: ["planet kerdil pluto"], radiusKm: 1188.3, tex: "antariksa/pluto.jpg", warna: "#ffcf9e", orbit: { a: 39.48, e: 0.2488, L0: 238.93, peri: 224.07, periode: 247.94 }, sumbu: 122.5 },
  charon: { id: "charon", nama: "Charon", alias: [], radiusKm: 606, tex: "antariksa/charon.jpg", warna: "#c9c3bb" },
};

export const ID_BENDA = Object.keys(BENDA_LANGIT) as IdBenda[];
/** urutan planet dari Matahari (untuk orbit) */
export const URUTAN_PLANET: IdBenda[] = ["merkurius", "venus", "bumi", "mars", "jupiter", "saturnus", "uranus", "neptunus", "pluto"];
export const R_BUMI_KM = 6371;
export const LANGIT_CREDIT = "Tekstur planet & peta bintang: NASA 3D Resources (bebas hak cipta / domain publik NASA)";
export const LANGIT_FILES = ["antariksa/langit-bintang.jpg", ...ID_BENDA.map((i) => BENDA_LANGIT[i].tex).filter((x): x is string => !!x && x !== "bumi")];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
/** nama (Indonesia/Inggris/alias) → benda; null = tidak dikenal */
export const cariBenda = (q: unknown): BendaLangit | null => {
  if (typeof q !== "string" || !q.trim()) return null;
  const n = norm(q);
  for (const b of Object.values(BENDA_LANGIT)) if (norm(b.id) === n || norm(b.nama) === n || b.alias.some((a) => norm(a) === n)) return b;
  return null;
};

/** hari sejak J2000 (2000-01-01 12:00 TT) dari "YYYY-MM-DD" (kosong/salah = 2026-01-01) */
export const hariJ2000 = (tanggal: unknown) => {
  const m = typeof tanggal === "string" ? /^(\d{4})-(\d{2})-(\d{2})/.exec(tanggal) : null;
  const ms = m ? Date.UTC(+m[1], +m[2] - 1, +m[3], 12) : Date.UTC(2026, 0, 1, 12);
  return (ms - Date.UTC(2000, 0, 1, 12)) / 86400000;
};

/** posisi heliosentris pada bidang ekliptika (SA): x = arah titik Aries, y = 90° ke timur. Persamaan Kepler. */
export const posisiOrbit = (b: BendaLangit, hari: number): { x: number; y: number; r: number; bujur: number } => {
  const o = b.orbit;
  if (!o) return { x: 0, y: 0, r: 0, bujur: 0 };
  const rad = Math.PI / 180;
  const L = o.L0 + (360 / (o.periode * 365.25)) * hari;
  const M = ((((L - o.peri) % 360) + 540) % 360 - 180) * rad;
  let E = M;
  for (let i = 0; i < 12; i++) E = E - (E - o.e * Math.sin(E) - M) / (1 - o.e * Math.cos(E));
  const nu = 2 * Math.atan2(Math.sqrt(1 + o.e) * Math.sin(E / 2), Math.sqrt(1 - o.e) * Math.cos(E / 2));
  const r = o.a * (1 - o.e * Math.cos(E));
  const bujur = nu + o.peri * rad;
  return { x: r * Math.cos(bujur), y: r * Math.sin(bujur), r, bujur };
};

/** jarak orbit di layar: "padat" (akar, semua planet terlihat — WAJIB disebut di narasi bila membandingkan jarak) atau "asli" (linear) */
export const skalaJarak = (au: number, mode: "padat" | "asli", auTerjauh: number) => (mode === "asli" ? au / auTerjauh : Math.sqrt(au) / Math.sqrt(auTerjauh));

export type TitikLL = { lat: number; lon: number };
// ------------------------------------------------------------------ data tetap (sumber: NASA/USGS Gazetteer, Earth Impact Database, JPL SBDB)
/** fitur permukaan (bujur timur positif, −180..180). Mars = peta Viking bergeoreferensi → posisi tepat. */
export const FITUR: Record<string, Record<string, TitikLL & { nama: string }>> = {
  mars: {
    "olympus-mons": { nama: "Olympus Mons", lat: 18.65, lon: -133.8 },
    "valles-marineris": { nama: "Valles Marineris", lat: -13.9, lon: -59.2 },
    hellas: { nama: "Cekungan Hellas", lat: -42.4, lon: 70.5 },
    gale: { nama: "Kawah Gale (Curiosity)", lat: -5.4, lon: 137.8 },
    jezero: { nama: "Kawah Jezero (Perseverance)", lat: 18.38, lon: 77.58 },
    tharsis: { nama: "Tharsis", lat: 1.5, lon: -112.5 },
    "arsia-mons": { nama: "Arsia Mons", lat: -8.26, lon: -120.08 },
    "kutub-utara": { nama: "Kutub Utara Mars", lat: 85, lon: 0 },
  },
};
export const KAWAH: Record<string, TitikLL & { nama: string; diameterKm: number }> = {
  chicxulub: { nama: "Chicxulub", lat: 21.4, lon: -89.52, diameterKm: 180 },
  vredefort: { nama: "Vredefort", lat: -27.0, lon: 27.5, diameterKm: 300 },
  sudbury: { nama: "Sudbury", lat: 46.6, lon: -81.18, diameterKm: 130 },
  popigai: { nama: "Popigai", lat: 71.65, lon: 111.18, diameterKm: 100 },
  manicouagan: { nama: "Manicouagan", lat: 51.38, lon: -68.7, diameterKm: 100 },
  barringer: { nama: "Kawah Barringer", lat: 35.03, lon: -111.02, diameterKm: 1.2 },
};
/** komet/asteroid: a (SA), e, peri = bujur perihelion pada bidang ekliptika (derajat; untuk orbit retrograd i≈180° dipakai Ω−ω), tPeri, retro */
export const KOMET: Record<string, { nama: string; a: number; e: number; peri: number; tPeri: string; retro?: boolean; komet: boolean }> = {
  halley: { nama: "Komet Halley", a: 17.834, e: 0.96714, peri: 307.1, tPeri: "1986-02-09", retro: true, komet: true },
  "hale-bopp": { nama: "Komet Hale-Bopp", a: 186, e: 0.9951, peri: 53.1, tPeri: "1997-04-01", komet: true },
  "encke": { nama: "Komet Encke", a: 2.215, e: 0.8483, peri: 161.1, tPeri: "2023-10-22", komet: true },
  ceres: { nama: "Ceres", a: 2.7675, e: 0.0785, peri: 153.9, tPeri: "2022-12-07", komet: false },
  vesta: { nama: "Vesta", a: 2.3615, e: 0.0894, peri: 254.9, tPeri: "2021-12-26", komet: false },
};
/** titik singgah asli (tanggal terdekat dengan planet); arahKeluar = bujur ekliptika arah wahana meninggalkan Tata Surya */
export const WAHANA: Record<string, { nama: string; singgah: { benda: string; tanggal: string }[]; arahKeluar?: number }> = {
  "voyager-1": { nama: "Voyager 1", singgah: [{ benda: "Bumi", tanggal: "1977-09-05" }, { benda: "Jupiter", tanggal: "1979-03-05" }, { benda: "Saturnus", tanggal: "1980-11-12" }], arahKeluar: 255 },
  "voyager-2": {
    nama: "Voyager 2",
    singgah: [{ benda: "Bumi", tanggal: "1977-08-20" }, { benda: "Jupiter", tanggal: "1979-07-09" }, { benda: "Saturnus", tanggal: "1981-08-25" }, { benda: "Uranus", tanggal: "1986-01-24" }, { benda: "Neptunus", tanggal: "1989-08-25" }],
    arahKeluar: 290,
  },
  "new-horizons": { nama: "New Horizons", singgah: [{ benda: "Bumi", tanggal: "2006-01-19" }, { benda: "Jupiter", tanggal: "2007-02-28" }, { benda: "Pluto", tanggal: "2015-07-14" }], arahKeluar: 290 },
};
/** kunci preset: "Olympus Mons" / "olympus_mons" → "olympus-mons" */
export const kunciLangit = (s: unknown) => String(s ?? "").toLowerCase().trim().replace(/[\s_]+/g, "-");

/**
 * apakah kalimat membahas ANTARIKSA (bukan jarak/suhu/ukuran di permukaan Bumi)? Dipakai pemeriksa logika dimensi: andalan
 * Mesin Langit boleh menjawab kalimat jarak/diameter/suhu HANYA bila kalimatnya memang tentang benda langit (2026-12-22).
 */
export const narasiAntariksa = (teks: string): boolean => {
  const nama = Object.values(BENDA_LANGIT).filter((b) => b.id !== "bumi").flatMap((b) => [b.nama, ...b.alias]);
  return new RegExp(
    `\\b(${nama.join("|")}|planet|galaksi|bima sakti|tata surya|bintang|komet|asteroid|meteor|meteorit|satelit|antariksa|luar angkasa|astronot|orbit|mengorbit|gerhana|wahana|voyager|new horizons|iss|diameter bumi|bumi berdiameter|keliling bumi|sumbu bumi|kawah chicxulub|kawah tumbukan)(nya|lah|kah|pun)?\\b`,
    "i",
  ).test(teks);
};
