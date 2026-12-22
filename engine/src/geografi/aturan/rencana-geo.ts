/**
 * RENCANA VISUAL studio Geografi 3D Maps (keputusan pemilik 2026-12-17, ide D "selalu baru"):
 * setiap adegan mendapat GERAK KAMERA dan TRANSISI dari pustaka, dipilih deterministik dari slug + garam (`visualSalt`).
 *  - gerak yang sama DILARANG di dua adegan berturut-turut; transisi yang sama juga tidak berturut-turut;
 *  - SIDIK VISUAL (urutan gerak + transisi) tiap video dicatat di docs/riwayat-visual-geo.json; bila video baru terlalu mirip
 *    dengan video sebelumnya, `prepare` menaikkan garam sampai sidiknya berbeda (scripts/ainemo.ts).
 * Murni (tanpa React/three) agar Node (prepare/validate) dan browser memakai logika yang sama.
 * Penimpaan manual per adegan: params.gerak = nama gerak, params.transisi = transisi MASUK adegan itu.
 */
import type { SceneSpec } from "../../scene/schema.ts";
import { temaKategori } from "./buku-visual.ts";

/** gerak kamera untuk adegan PETA (bidang datar / medan) */
export const GERAK_PETA = [
  "orbit-kanan",
  "orbit-kiri",
  "crane-turun",
  "crane-naik",
  "dorong",
  "tarik-ungkap",
  "lintas",
  "spiral",
  "putar-atas",
  "miring-dorong",
] as const;
/** gerak kamera untuk adegan GLOBE (bola bumi utuh) */
export const GERAK_GLOBE = ["globe-dorong", "globe-orbit", "globe-naik", "globe-tarik", "globe-melayang"] as const;
/** transisi antar-adegan (selalu di atas larut-silang 0,5 dtk, tanpa filter CSS pada kanvas 3D) */
export const TRANSISI_GEO = ["whip", "tembus", "angkat", "geser", "kilat"] as const;
export type GerakGeo = (typeof GERAK_PETA)[number] | (typeof GERAK_GLOBE)[number];
export type TransisiGeo = (typeof TRANSISI_GEO)[number];
export type JenisAdeganGeo = "peta" | "globe" | "angkasa" | "dimensi" | "khusus";

export type RencanaAdegan = {
  jenis: JenisAdeganGeo;
  gerak: GerakGeo;
  /** transisi masuk (dari adegan sebelumnya) dan keluar (ke adegan berikutnya); null = awal/akhir video */
  masuk: TransisiGeo | null;
  keluar: TransisiGeo | null;
  /** arah dasar kamera (derajat) — berbeda tiap adegan agar komposisi tidak kembar */
  az0: number;
  seed: number;
  /** BUKU VISUAL (pemilik 2026-12-17): id tema tampilan kategori (pewarnaan, warna peta/laut, aksen HUD) */
  tema: string | null;
  /** detik (sejak awal adegan) saat angka HUD diucapkan narasi → hitungan HUD penuh tepat di detik itu (diisi timing.ts) */
  hudPenuh: number | null;
};

export const hashStr = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};
const acak = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** jenis adegan dari templat + params (sama dengan logika templat di src/cinematic) */
export const jenisAdegan = (s: SceneSpec): JenisAdeganGeo => {
  const c = s.cinematic ?? "";
  const p = (s.params ?? {}) as Record<string, unknown>;
  if (c === "globe") return "globe";
  if (c === "rute") return p.tampilan === "peta" ? "peta" : "globe";
  if (c === "peta-data") return p.tampilan === "globe" ? "globe" : "peta";
  if (c === "zoom-angkasa" || c === "terbang-bumi") return "angkasa";
  if (["potongan-vertikal", "ukur-bentang", "banding-luas", "dinamika-peta"].includes(c)) return "dimensi";
  if (["peta-dunia", "peta-negara", "ukuran-asli", "manekin-skala"].includes(c)) return "peta";
  return "khusus";
};

const isGerak = (v: unknown): v is GerakGeo => typeof v === "string" && ([...GERAK_PETA, ...GERAK_GLOBE] as string[]).includes(v);
const isTrans = (v: unknown): v is TransisiGeo => typeof v === "string" && (TRANSISI_GEO as readonly string[]).includes(v);

export const rencanaVisualGeo = (scenes: SceneSpec[], slug: string, salt = 0, kategori = ""): RencanaAdegan[] => {
  const tema = temaKategori(kategori);
  const rnd = acak(hashStr(`${slug}#${salt}`));
  const out: RencanaAdegan[] = [];
  let prevGerak: string | null = null;
  let prevTrans: string | null = null;
  // urutan pustaka diacak per video → kombinasi berbeda walau jumlah adegan sama
  const kocok = <T,>(xs: readonly T[]) => xs.map((x) => ({ x, k: rnd() })).sort((a, b) => a.k - b.k).map((o) => o.x);
  // keluarga gerak kamera milik tema kategori (Buku Visual) → bahasa kamera tiap kategori berbeda
  const antrePeta = kocok(tema?.gerakPeta ?? GERAK_PETA);
  const antreGlobe = kocok(tema?.gerakGlobe ?? GERAK_GLOBE);
  let ip = 0;
  let ig = 0;
  scenes.forEach((s, i) => {
    const jenis = jenisAdegan(s);
    const p = (s.params ?? {}) as Record<string, unknown>;
    let gerak: GerakGeo;
    if (isGerak(p.gerak)) gerak = p.gerak;
    else {
      const antre = jenis === "globe" ? antreGlobe : antrePeta;
      let g = antre[(jenis === "globe" ? ig++ : ip++) % antre.length];
      if (g === prevGerak) g = antre[(jenis === "globe" ? ig++ : ip++) % antre.length];
      gerak = g;
    }
    let masuk: TransisiGeo | null = null;
    if (i > 0) {
      const prev = out[i - 1];
      if (isTrans(p.transisi)) masuk = p.transisi;
      else {
        // bobot sesuai pasangan jenis adegan: globe → peta = menembus; peta → globe = terangkat; peta → peta = bebas
        const pilihan: TransisiGeo[] =
          prev.jenis === "globe" && jenis !== "globe" ? ["tembus", "tembus", "whip", "kilat"] : prev.jenis !== "globe" && jenis === "globe" ? ["angkat", "angkat", "geser", "kilat"] : [...TRANSISI_GEO];
        const ok = pilihan.filter((x) => x !== prevTrans);
        masuk = ok[Math.floor(rnd() * ok.length)] ?? pilihan[0];
      }
      prev.keluar = masuk;
      prevTrans = masuk;
    }
    out.push({ jenis, gerak, masuk, keluar: null, az0: jenis === "dimensi" ? 0 : Math.round((rnd() * 2 - 1) * 24), seed: Math.floor(rnd() * 1e9), tema: tema?.id ?? null, hudPenuh: null });
    prevGerak = gerak;
  });
  return out;
};

/** sidik visual video: urutan gerak + transisi (dipakai membandingkan video baru dengan video lama) */
export const sidikVisual = (r: RencanaAdegan[]) => r.map((x) => `${x.gerak}>${x.masuk ?? "-"}`);

/** kemiripan dua sidik 0..1 (posisi yang sama persis dibagi panjang terpanjang) */
export const kemiripanSidik = (a: string[], b: string[]) => {
  const n = Math.max(a.length, b.length);
  if (!n) return 0;
  let s = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] === b[i]) s++;
  return s / n;
};
/** batas kemiripan: video baru dianggap "templat lama" bila ≥ 30 % posisinya sama dengan video sebelumnya */
export const BATAS_MIRIP = 0.3;
