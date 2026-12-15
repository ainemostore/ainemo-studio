/**
 * Inti hitungan geografi TANPA React/three — dipakai bersama oleh adegan (browser) dan skrip pengunduh (Node),
 * supaya keduanya memilih wilayah & tile ketinggian yang persis sama.
 */
export type Negara = {
  n: string;
  id: string;
  en: string;
  a3: string;
  c: string;
  lx: number;
  ly: number;
  pop: number;
  g: number[][][][];
};
export type Box = { x0: number; y0: number; x1: number; y1: number };

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]/g, "");
/** nama sehari-hari → kode ISO-3 (nama resmi di data kadang panjang, mis. "Republik Rakyat Tiongkok") */
const ALIAS: Record<string, string> = {
  tiongkok: "CHN",
  cina: "CHN",
  china: "CHN",
  rrt: "CHN",
  amerika: "USA",
  amerikaserikat: "USA",
  as: "USA",
  usa: "USA",
  inggris: "GBR",
  britaniaraya: "GBR",
  uk: "GBR",
  korsel: "KOR",
  koreaselatan: "KOR",
  korut: "PRK",
  koreautara: "PRK",
  belanda: "NLD",
  jerman: "DEU",
  perancis: "FRA",
  prancis: "FRA",
  rusia: "RUS",
  arabsaudi: "SAU",
  uea: "ARE",
  emiratarab: "ARE",
  timorleste: "TLS",
  vatikan: "VAT",
  kongo: "COD",
  ceko: "CZE",
  afrikaselatan: "ZAF",
  selandiabaru: "NZL",
};
/** cari negara dari nama Indonesia / Inggris / ISO-3 / alias umum */
export const cariNegara = (list: Negara[], q: string) => {
  const k = norm(q);
  const al = ALIAS[k];
  if (al) {
    const hit = list.find((x) => x.a3 === al);
    if (hit) return hit;
  }
  const part =
    k.length >= 5
      ? list.filter((x) =>
          [x.id, x.n, x.en].some((v) => v && norm(v).includes(k)),
        )
      : [];
  return (
    list.find((x) => [x.id, x.n, x.en, x.a3].some((v) => v && norm(v) === k)) ??
    list.find((x) =>
      [x.id, x.n, x.en].some(
        (v) => v && k.length >= 4 && norm(v).startsWith(k),
      ),
    ) ??
    (part.length === 1 ? part[0] : null) ??
    null
  );
};

export const ringArea = (r: number[][]) => {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]);
  return a / 2;
};
export const bboxOf = (g: number[][][][]): Box => {
  let x0 = 999;
  let y0 = 999;
  let x1 = -999;
  let y1 = -999;
  for (const p of g)
    for (const [x, y] of p[0]) {
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  return { x0, y0, x1, y1 };
};
/** bagian utama negara: poligon dekat label (wilayah seberang lautan yang jauh dibuang, mis. Guyana Prancis) */
export const intiNegara = (x: Negara) => {
  const keep = x.g.filter((p) => {
    const r = p[0];
    let cx = 0;
    let cy = 0;
    for (const [lx, ly] of r) {
      cx += lx;
      cy += ly;
    }
    return Math.hypot(cx / r.length - x.lx, cy / r.length - x.ly) < 45;
  });
  return keep.length ? keep : x.g;
};

export const MIN_SPAN = 0.8; // derajat: negara sangat kecil (Vatikan, Singapura) diperlihatkan bersama sekitarnya
/** kotak tampilan peta negara: inti negara (dengan rentang minimum) + margin 18 % */
export const viewBox = (x: Negara, minSpan = MIN_SPAN) => {
  const b = bboxOf(intiNegara(x));
  const cx = (b.x0 + b.x1) / 2;
  const cy = (b.y0 + b.y1) / 2;
  const w = Math.max(minSpan, b.x1 - b.x0);
  const h = Math.max(minSpan * 0.6, b.y1 - b.y0);
  const inner: Box = {
    x0: cx - w / 2,
    x1: cx + w / 2,
    y0: cy - h / 2,
    y1: cy + h / 2,
  };
  const mx = w * 0.18 + Math.min(0.15, w * 0.4);
  const my = h * 0.18 + Math.min(0.15, h * 0.4);
  return {
    inner,
    view: {
      x0: inner.x0 - mx,
      x1: inner.x1 + mx,
      y0: Math.max(-84, inner.y0 - my),
      y1: Math.min(84, inner.y1 + my),
    } as Box,
  };
};

// ------------------------------------------------------------------ tile ketinggian (Web Mercator, format Terrarium)
export const DEM_URL =
  "https://s3.amazonaws.com/elevation-tiles-prod/terrarium";
export const lon2tx = (lon: number, z: number) => ((lon + 180) / 360) * 2 ** z;
export const lat2ty = (lat: number, z: number) => {
  const r = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z;
};
/** tile yang menutup kotak: zoom terbesar dengan lebar ≥ ±1000 px dan ≤ 48 tile (maks. zoom 10) */
export const demTiles = (v: Box) => {
  let z = 10;
  for (; z > 2; z--) {
    const nx = Math.floor(lon2tx(v.x1, z)) - Math.floor(lon2tx(v.x0, z)) + 1;
    const ny = Math.floor(lat2ty(v.y0, z)) - Math.floor(lat2ty(v.y1, z)) + 1;
    if (nx * ny <= 48) break;
  }
  const tx0 = Math.floor(lon2tx(v.x0, z));
  const tx1 = Math.floor(lon2tx(v.x1, z));
  const ty0 = Math.floor(lat2ty(v.y1, z));
  const ty1 = Math.floor(lat2ty(v.y0, z));
  const tiles: [number, number][] = [];
  for (let x = tx0; x <= tx1; x++)
    for (let y = ty0; y <= ty1; y++)
      tiles.push([((x % 2 ** z) + 2 ** z) % 2 ** z, y]);
  return { z, tx0, tx1, ty0, ty1, tiles };
};
export const demPath = (z: number, x: number, y: number) =>
  `geo/dem/${z}/${x}/${y}.png`;
/** kredit wajib data ketinggian (masuk paket unggah bila video memakai peta-negara) */
export const DEM_CREDIT =
  "Data ketinggian: Terrain Tiles (Mapzen, Registry of Open Data on AWS) — SRTM & GMTED2010 courtesy of the U.S. Geological Survey, ETOPO1 NOAA, dan sumber terbuka lain";
