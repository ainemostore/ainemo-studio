/**
 * LOOK GEOGRAFI — UJI COBA "A. Sinematik gelap" (dipilih pemilik 2026-12-21, BELUM di-ACC).
 * Hanya aktif bila scene.json proyek berisi `"look": "sinematik-gelap"`. Tanpa itu SEMUA tampilan Geografi tetap seperti
 * sekarang (tidak ada perubahan untuk video lain sampai pemilik ACC).
 * Sakelar dipasang sekali di AinemoVideo (per render: satu proyek = satu look), lalu dibaca titik-titik pusat:
 *  - postfx.tsx       pewarnaan film: hitam pekat, kontras-S kuat, bayangan teal + sorotan hangat, vignette
 *  - citra-bumi.ts    laut: teal tua dalam, TANPA garis kontur & grid, gradasi kedalaman, kilau halus
 *  - geo.tsx          negara 3D: palet kaya (bukan pastel), satu negara = satu warna tetap di seluruh video, tepi bercahaya
 *  - hud-geo.tsx      label & angka HUD ±1,8× lebih besar
 *  - Overlay.tsx      subtitle lebih tegas, kata aktif "pop"
 */
export type LookGeo = "standar" | "sinematik-gelap";
let aktif: LookGeo = "standar";
export const setLookGeo = (l: string | undefined | null) => {
  aktif = l === "sinematik-gelap" ? "sinematik-gelap" : "standar";
};
export const lookGeo = (): LookGeo => aktif;
export const lookGelap = () => aktif === "sinematik-gelap";

/** pewarnaan film look A */
export const GRADE_GELAP = { lo: [-0.035, 0.008, 0.03] as [number, number, number], hi: [0.07, 0.03, -0.06] as [number, number, number], sat: 1.1, kontras: 0.72 };
/** titik hitam (diturunkan) & kekuatan vignette look A */
export const HITAM_GELAP = 0.075;
export const VIGNET_GELAP = 0.5;

/**
 * Palet negara look A: jenuh & dalam (bukan pastel), saling kontras, menonjol di atas laut teal gelap.
 * WARNA TETAP per negara di seluruh video: negara terkenal punya warna sendiri; negara lain dapat warna dari hash kode
 * negaranya (selalu sama di setiap adegan). Greenland tidak lagi berganti kuning/biru antar-adegan.
 */
export const PALET_GELAP = ["#ffb020", "#ff3f6e", "#3d8bff", "#2ed47a", "#a970ff", "#ff6b2c", "#ffe14d", "#ff6fc1", "#22d3ee", "#c3f53c"];
const TETAP: Record<string, string> = {
  IDN: "#ffb020", // Indonesia: emas
  GRL: "#ffb020", // Greenland: emas (sama dengan adegan khusus video Greenland)
  // benua Afrika & negara-negaranya memakai merah magenta (Afrika di peta = satu warna)
  AFR: "#ff3f6e",
  RUS: "#a970ff",
  USA: "#3d8bff",
  BRA: "#2ed47a",
  AUS: "#ff6b2c",
  CHN: "#ff3f6e",
  IND: "#ff6b2c",
  FRA: "#3d8bff",
  ESP: "#ffe14d",
  DEU: "#2ed47a",
  ITA: "#a970ff",
  GBR: "#ff6fc1",
  JPN: "#ff3f6e",
  DZA: "#ffe14d",
  COD: "#3d8bff",
};
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
export const warnaTetap = (a3: string) => TETAP[a3] ?? PALET_GELAP[hash(a3) % PALET_GELAP.length];
/** pastel / warna terlalu terang → digeser ke versi jenuh setara (untuk adegan khusus yang menulis warna sendiri) */
export const perdalamWarna = (hex: string) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  let r = (n >> 16) / 255;
  let g = ((n >> 8) & 255) / 255;
  let b = (n & 255) / 255;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const sat = mx === 0 ? 0 : (mx - mn) / mx;
  if (sat > 0.55 || mx - mn < 0.08) return hex; // sudah jenuh, atau abu-abu/putih (es, salju) → biarkan
  // tarik menjauh dari putih: saturasi naik ke ±0,7, kecerahan sedikit turun
  const k = Math.min(1, (0.7 - sat) / Math.max(0.05, 1 - sat));
  r = mx - (mx - r) * (1 + k * 2.2);
  g = mx - (mx - g) * (1 + k * 2.2);
  b = mx - (mx - b) * (1 + k * 2.2);
  const f = 0.92;
  const to = (x: number) => Math.round(Math.min(1, Math.max(0, x)) * 255 * f).toString(16).padStart(2, "0");
  return `#${to(r)}${to(g)}${to(b)}`;
};
