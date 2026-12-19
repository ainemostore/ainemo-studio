/**
 * SUTRADARA TRANSISI (pemilik 2026-12-18: transisi halus & bervariasi di SEMUA studio).
 * Modul murni (tanpa React) — dipakai timing.ts (semua studio) dan src/dokumenter/transisi.tsx.
 * Tiap studio punya palet transisi sendiri (ciri khas), jenis sama tidak pernah 2× berturut-turut, arah selalu berganti,
 * jenis "berat" dijatah. Geografi memakai sistemnya sendiri (kamera menerus + larut-silang, rencana-geo.ts).
 */
import { random } from "remotion";

export const TRANSISI_MODERN = ["dorong", "kibas", "geser-meja", "tembus", "fokus", "tempel", "sobek", "balik", "glitch", "cahaya", "iris", "zoom-mundur", "putar", "tirai"] as const;
export type JenisModern = (typeof TRANSISI_MODERN)[number];
export type Arah = "atas" | "bawah" | "kiri" | "kanan";
export type RencanaTransisi = { jenis: JenisModern | "potong"; arah?: Arah };
export const isModern = (t: string): t is JenisModern => (TRANSISI_MODERN as readonly string[]).includes(t);

export const DURASI_TRANSISI: Record<JenisModern | "potong", number> = { dorong: 15, kibas: 10, "geser-meja": 24, tembus: 16, fokus: 20, tempel: 15, sobek: 18, balik: 18, glitch: 8, cahaya: 22, iris: 18, "zoom-mundur": 18, putar: 14, tirai: 18, potong: 0 };

/** DIHAPUS pemilik 2026-12-19 ("aku gak suka"): tidak pernah dipilih otomatis & ditolak validator bila ditulis manual */
export const TRANSISI_DILARANG: string[] = ["zoom-mundur"];
/** palet & bobot per studio — ciri khas tiap studio */
export const PALET_TRANSISI: Record<string, Partial<Record<JenisModern, number>>> = {
  "sinematik-manekin": { dorong: 2.5, kibas: 2, fokus: 2, tembus: 1.8, iris: 1, putar: 1, cahaya: 0.9 },
  "bedah-mekanisme": { tembus: 2.5, kibas: 1.8, dorong: 1.8, fokus: 1.5, iris: 1, tirai: 1 },
  "anatomi-3d": { fokus: 2.5, tembus: 2.2, iris: 1.2, cahaya: 1.2, dorong: 1.2 },
  "explainer-dokumenter": { dorong: 3, "geser-meja": 2.2, fokus: 2, tempel: 2.2, kibas: 1.6, tembus: 1.4, iris: 1, putar: 0.9, tirai: 0.9, sobek: 0.9, balik: 0.9, cahaya: 0.7 },
};
/**
 * Studio yang "otomatis"-nya memakai transisi modern — ACC pemilik 2026-12-18 03:50 (klip uji output/uji/transisi-*.mp4).
 * Geografi 3D Maps sengaja TIDAK (sistem transisi kamera sendiri, keputusan pemilik 2026-12-18 03:43).
 */
export const MODERN_AKTIF: string[] = ["explainer-dokumenter", "sinematik-manekin", "bedah-mekanisme", "anatomi-3d"];
const BERAT: string[] = ["sobek", "balik", "tembus", "putar", "iris", "tirai"];
const ARAH: Arah[] = ["atas", "kiri", "bawah", "kanan"];

/**
 * PILIHAN PEMILIK dari Pratinjau transisi (studio 🎧 Pustaka → 🎞 Transisi, pemilik 2026-12-19): 👎 = tidak pernah dipilih,
 * 👍 = lebih sering dipilih (bobot ×1,6). Disimpan di aset-saya/transisi-pilihan.json; diteruskan ke render lewat manifest.
 * Diatur sekali sebelum resolveProject (skrip node: dari file; render: dari manifest) → tetap deterministik.
 */
export type PilihanTransisi = { tolak?: string[]; suka?: string[] };
let PILIHAN: Required<PilihanTransisi> = { tolak: [], suka: [] };
export const aturPilihanTransisi = (p?: PilihanTransisi | null) => {
  PILIHAN = { tolak: [...(p?.tolak ?? [])], suka: [...(p?.suka ?? [])] };
};
export const transisiDitolak = () => [...new Set([...TRANSISI_DILARANG, ...PILIHAN.tolak])];

/** n transisi (antar n+1 adegan). `arsip[i]` = adegan i+1 klip arsip → glitch/potong (studio dokumenter) */
export const pilihTransisi = (n: number, seed: string, studio = "explainer-dokumenter", arsip: boolean[] = []): RencanaTransisi[] => {
  const asli = PALET_TRANSISI[studio] ?? PALET_TRANSISI["sinematik-manekin"];
  const tolak = transisiDitolak();
  const bobot: Partial<Record<JenisModern, number>> = {};
  for (const [j, w] of Object.entries(asli) as [JenisModern, number][]) if (!tolak.includes(j)) bobot[j] = w * (PILIHAN.suka.includes(j) ? 1.6 : 1);
  if (!Object.keys(bobot).length) bobot.fokus = 1;
  const out: RencanaTransisi[] = [];
  let akhir: string | null = null;
  let ia = Math.floor(random(`${seed}a`) * 4);
  for (let i = 0; i < n; i++) {
    if (arsip[i]) {
      out.push({ jenis: arsip[i - 1] && random(`${seed}g${i}`) < 0.6 ? "potong" : "glitch" });
      akhir = out[i].jenis;
      continue;
    }
    const saring = (Object.keys(bobot) as JenisModern[]).filter((j) => j !== akhir && !(BERAT.includes(j) && BERAT.includes(akhir ?? "")));
    const kandidat = saring.length ? saring : (Object.keys(bobot) as JenisModern[]);
    const total = kandidat.reduce((a, j) => a + bobot[j]!, 0);
    let r = random(`${seed}${i}`) * total;
    let pilih = kandidat[0];
    for (const j of kandidat) {
      r -= bobot[j]!;
      if (r <= 0) {
        pilih = j;
        break;
      }
    }
    ia = (ia + 1 + Math.floor(random(`${seed}r${i}`) * 2)) % 4;
    out.push({ jenis: pilih, arah: ARAH[ia] });
    akhir = pilih;
  }
  return out;
};
