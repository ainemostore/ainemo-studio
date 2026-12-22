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
export const ALIAS: Record<string, string> = {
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
  antartika: "ATA",
  antarktika: "ATA",
  antarctica: "ATA",
  kutubselatan: "ATA",
  greenland: "GRL",
  tanahhijau: "GRL",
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
/**
 * Poligon negara yang DISATUKAN di seberang garis tanggal (pemilik 2026-12-22 "negara wajib terlihat penuh"): Chukotka (Rusia, bujur −180..−169)
 * digeser ke 180..191 supaya menempel ke daratannya. Peta datar mesin ini berulang ke kiri-kanan, jadi bujur > 180 tetap sah.
 */
const satuCache = new WeakMap<number[][][][], number[][][][]>();
const rataLon = (r: number[][]) => r.reduce((a, p) => a + p[0], 0) / Math.max(1, r.length);
export const poligonUtuh = (x: Pick<Negara, "g">): number[][][][] => {
  const hit = satuCache.get(x.g);
  if (hit) return hit;
  let P = x.g[0];
  for (const p of x.g) if (Math.abs(ringArea(p[0])) > Math.abs(ringArea(P[0]))) P = p;
  const c = P ? rataLon(P[0]) : 0;
  // hanya yang benar-benar menyeberang garis tanggal (jarak > 180°)
  const out = x.g.map((p) => {
    const s = Math.round((c - rataLon(p[0])) / 360) * 360;
    return s ? p.map((r) => r.map(([lo, la]) => [lo + s, la])) : p;
  });
  satuCache.set(x.g, out);
  return out;
};
/** bagian utama negara: poligon dekat label (wilayah seberang lautan yang jauh dibuang, mis. Guyana Prancis) */
export const intiNegara = (x: Negara) => {
  const semua = poligonUtuh(x);
  let utama = semua[0];
  for (const p of semua) if (Math.abs(ringArea(p[0])) > Math.abs(ringArea(utama[0]))) utama = p;
  const dekatLabel = (p: number[][][]) => {
    let cx = 0;
    let cy = 0;
    for (const [lx, ly] of p[0]) {
      cx += lx;
      cy += ly;
    }
    return Math.hypot(cx / p[0].length - x.lx, cy / p[0].length - x.ly) < 45;
  };
  // 2026-12-22: daratan TERBESAR selalu ikut. Label Rusia ada di Moskow, dulu daratan utamanya terbuang sehingga kamera hanya membidik
  // separuh Rusia ("gambar terpotong"). Bila daratan terbesar jauh dari label, pulau di dekat daratan itu juga ikut.
  const jauh = utama ? !dekatLabel(utama) : false;
  const ku = utama ? bboxOf([utama]) : { x0: 0, x1: 0, y0: 0, y1: 0 };
  const keep = semua.filter((p) => {
    if (p === utama || dekatLabel(p)) return true;
    if (!jauh) return false;
    const b = bboxOf([p]);
    return b.x1 >= ku.x0 - 6 && b.x0 <= ku.x1 + 6 && b.y1 >= ku.y0 - 6 && b.y0 <= ku.y1 + 6;
  });
  const dasar = keep.length ? keep : semua;
  // pulau kecil yang jauh dari daratan utama dibuang (mis. Kep. Prince Edward milik Afrika Selatan di 47° LS):
  // poligon kecil (< 0,5 % luas) hanya dipakai bila letaknya ≤ 3° dari kotak gabungan poligon besar (2026-12-17)
  const luas = dasar.map((p) => Math.abs(ringArea(p[0])));
  const total = luas.reduce((a, b) => a + b, 0) || 1;
  const besar = dasar.filter((_, i) => luas[i] >= total * 0.005);
  if (!besar.length || besar.length === dasar.length) return dasar;
  const kb = bboxOf(besar);
  return dasar.filter((p, i) => {
    if (luas[i] >= total * 0.005) return true;
    const b = bboxOf([p]);
    return b.x1 >= kb.x0 - 3 && b.x0 <= kb.x1 + 3 && b.y1 >= kb.y0 - 3 && b.y0 <= kb.y1 + 3;
  });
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
/** tile untuk medan "terbang-bumi" (Geografi v2): zoom tertinggi dengan ≤ `maksTile` tile (lebih detail dari peta-negara) */
export const demTilesKotak = (v: Box, maksTile = 120, zoomMaks = 11) => {
  let z = zoomMaks;
  for (; z > 2; z--) {
    const nx = Math.floor(lon2tx(v.x1, z)) - Math.floor(lon2tx(v.x0, z)) + 1;
    const ny = Math.floor(lat2ty(v.y0, z)) - Math.floor(lat2ty(v.y1, z)) + 1;
    if (nx * ny <= maksTile) break;
  }
  const tx0 = Math.floor(lon2tx(v.x0, z));
  const tx1 = Math.floor(lon2tx(v.x1, z));
  const ty0 = Math.floor(lat2ty(v.y1, z));
  const ty1 = Math.floor(lat2ty(v.y0, z));
  const tiles: [number, number][] = [];
  for (let x = tx0; x <= tx1; x++) for (let y = ty0; y <= ty1; y++) tiles.push([((x % 2 ** z) + 2 ** z) % 2 ** z, y]);
  return { z, tx0, tx1, ty0, ty1, tiles };
};
/** kotak medan templat terbang-bumi dari params (sama untuk adegan & pengunduh) */
export const kotakTerbang = (params: Record<string, unknown> | undefined): Box => {
  const n = (v: unknown, d: number) => (Number.isFinite(Number(v)) ? Number(v) : d);
  const f = (params?.fokus ?? {}) as { lon?: number; lat?: number };
  const w = (params?.wilayah ?? {}) as Partial<Box>;
  const lon = n(f.lon, 0);
  const lat = n(f.lat, 0);
  return { x0: n(w.x0, lon - 3), y0: n(w.y0, lat - 2.5), x1: n(w.x1, lon + 3), y1: n(w.y1, lat + 2.5) };
};
export const demPath = (z: number, x: number, y: number) =>
  `geo/dem/${z}/${x}/${y}.png`;
// ------------------------------------------------------------------ citra satelit detail: Sentinel-2 cloudless 2016 (EOX)
/**
 * Keputusan pemilik 2026-12-17: HANYA sumber yang gratis untuk komersial → Sentinel-2 cloudless versi 2016 (CC BY 4.0),
 * lapisan `s2cloudless_3857` (Web Mercator, ubin sama dengan data ketinggian). Versi 2018–2025 DILARANG (non-komersial).
 */
export const SAT_URL = "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g";
export const satPath = (z: number, x: number, y: number) => `geo/sat/${z}/${x}/${y}.jpg`;
export const SAT_CREDIT = "Sentinel-2 cloudless - https://s2maps.eu by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 & 2017), CC BY 4.0";
/** kotak citra satelit peta negara: kotak tampilan diperluas 2,5× (daratan sekitar ikut tajam) */
export const satBox = (v: Box): Box => {
  const mx = ((v.x1 - v.x0) * 1.5) / 2;
  const my = ((v.y1 - v.y0) * 1.5) / 2;
  return { x0: v.x0 - mx, x1: v.x1 + mx, y0: Math.max(-84, v.y0 - my), y1: Math.min(84, v.y1 + my) };
};
/** ubin Sentinel untuk kotak: zoom setinggi mungkin (maks. 11) dengan ≤ 96 ubin dan ≤ 28 ubin per sisi */
export const satTiles = (v: Box) => {
  let z = 11;
  for (; z > 2; z--) {
    const nx = Math.floor(lon2tx(v.x1, z)) - Math.floor(lon2tx(v.x0, z)) + 1;
    const ny = Math.floor(lat2ty(v.y0, z)) - Math.floor(lat2ty(v.y1, z)) + 1;
    if (nx * ny <= 96 && nx <= 28 && ny <= 28) break;
  }
  const tx0 = Math.floor(lon2tx(v.x0, z));
  const tx1 = Math.floor(lon2tx(v.x1, z));
  const ty0 = Math.max(0, Math.floor(lat2ty(v.y1, z)));
  const ty1 = Math.min(2 ** z - 1, Math.floor(lat2ty(v.y0, z)));
  const tiles: [number, number][] = [];
  for (let x = tx0; x <= tx1; x++) for (let y = ty0; y <= ty1; y++) tiles.push([((x % 2 ** z) + 2 ** z) % 2 ** z, y]);
  return { z, tx0, tx1, ty0, ty1, tiles };
};

// ------------------------------------------------------------------ MEDAN ASLI per lokasi (pemilik 2026-12-22, langkah 3)
/** satu tempat nyata: titik pusat + lebar kotak (km). Ditulis di `params.medan` adegan; pengunduh & <MedanAsli> memakai angka yang sama. */
export type LokasiAsli = { lat: number; lon: number; lebarKm: number; /** batas zoom ubin (bawaan 12) */ zoom?: number; /** citra satelit asli (bawaan ya) */ citra?: boolean };
export const SEKITAR_ASLI = 6;
export const lokasiAsli = (v: unknown): LokasiAsli | null => {
  const o = v as Partial<LokasiAsli> | null;
  if (!o || typeof o !== "object") return null;
  const [lat, lon, km] = [Number(o.lat), Number(o.lon), Number(o.lebarKm)];
  if (![lat, lon, km].every(Number.isFinite) || Math.abs(lat) > 82 || Math.abs(lon) > 180 || km < 2 || km > 3000) return null;
  return { lat, lon, lebarKm: km, zoom: Number.isFinite(Number(o.zoom)) ? Number(o.zoom) : undefined, citra: o.citra !== false };
};
/** kotak lon/lat persegi (dalam km) di sekitar lokasi; `kali` = perbesaran untuk bentang sekitarnya */
export const kotakAsli = (l: LokasiAsli, kali = 1): Box => {
  const dLat = (l.lebarKm * kali) / 2 / 111.195;
  const dLon = dLat / Math.max(0.12, Math.cos((l.lat * Math.PI) / 180));
  return { x0: l.lon - dLon, x1: l.lon + dLon, y0: Math.max(-84.5, l.lat - dLat), y1: Math.min(84.5, l.lat + dLat) };
};
/** ubin yang dibutuhkan satu lokasi: dekat (rinci) + sekitar (sampai cakrawala), untuk ketinggian dan citra satelit */
export const ubinAsli = (l: LokasiAsli) => ({
  dekat: demTilesKotak(kotakAsli(l), 64, Math.min(13, l.zoom ?? 12)),
  jauh: demTilesKotak(kotakAsli(l, SEKITAR_ASLI), 48, Math.min(10, l.zoom ?? 10)),
  citra: l.citra === false ? null : demTilesKotak(kotakAsli(l), 64, 13),
  citraJauh: l.citra === false ? null : demTilesKotak(kotakAsli(l, SEKITAR_ASLI), 48, 10),
});

/** kredit wajib data ketinggian (masuk paket unggah bila video memakai peta-negara) */
export const DEM_CREDIT =
  "Data ketinggian: Terrain Tiles (Mapzen, Registry of Open Data on AWS) — SRTM & GMTED2010 courtesy of the U.S. Geological Survey, ETOPO1 NOAA, dan sumber terbuka lain";

/**
 * TENGAH NEGARA untuk label (pemilik 2026-12-17: label wajib tepat di tengah negara). Titik label bawaan Natural Earth
 * bisa melenceng (Indonesia → Sumatra), jadi dipakai pusat luas (centroid berbobot luas) SEMUA pulau/poligon negara,
 * bujur dibuka relatif ke poligon terbesar agar negara yang melintasi garis 180° tidak rusak.
 */
const tengahCache = new WeakMap<object, { lon: number; lat: number }>();
export const tengahNegara = (g: number[][][][]): { lon: number; lat: number } => {
  const hit = tengahCache.get(g);
  if (hit) return hit;
  const ring = (r: number[][], ref: number) => {
    let a = 0;
    let cx = 0;
    let cy = 0;
    for (let i = 0; i < r.length; i++) {
      const [x0r, y0] = r[i];
      const [x1r, y1] = r[(i + 1) % r.length];
      const x0 = x0r + Math.round((ref - x0r) / 360) * 360;
      const x1 = x1r + Math.round((ref - x1r) / 360) * 360;
      const c = x0 * y1 - x1 * y0;
      a += c;
      cx += (x0 + x1) * c;
      cy += (y0 + y1) * c;
    }
    return { a: a / 2, cx: a ? cx / (3 * a) : r[0][0], cy: a ? cy / (3 * a) : r[0][1] };
  };
  // poligon terbesar sebagai acuan bujur
  let ref = 0;
  let best = -1;
  for (const poly of g) {
    const r = ring(poly[0], poly[0][0][0]);
    if (Math.abs(r.a) > best) {
      best = Math.abs(r.a);
      ref = r.cx;
    }
  }
  // hanya "badan utama": poligon yang tersambung ke poligon terbesar lewat celah ≤ 4° (kepulauan Indonesia ikut;
  // wilayah seberang lautan seperti Guyana Prancis, Alaska, Svalbard, Hawaii tidak ikut)
  const kotak = g.map((poly) => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [xr, y] of poly[0]) {
      const x = xr + Math.round((ref - xr) / 360) * 360;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    return { x0, x1, y0, y1 };
  });
  const celah = (p: (typeof kotak)[number], q: (typeof kotak)[number]) => Math.hypot(Math.max(0, p.x0 - q.x1, q.x0 - p.x1), Math.max(0, p.y0 - q.y1, q.y0 - p.y1));
  let iBesar = 0;
  g.forEach((poly, i) => {
    if (Math.abs(ring(poly[0], ref).a) >= Math.abs(ring(g[iBesar][0], ref).a)) iBesar = i;
  });
  const ikut = new Set([iBesar]);
  for (let ubah = true; ubah; ) {
    ubah = false;
    g.forEach((_, i) => {
      if (ikut.has(i)) return;
      for (const j of ikut)
        if (celah(kotak[i], kotak[j]) <= 4) {
          ikut.add(i);
          ubah = true;
          break;
        }
    });
  }
  let A = 0;
  let X = 0;
  let Y = 0;
  for (const [i, poly] of g.entries()) {
    if (!ikut.has(i)) continue;
    const r = ring(poly[0], ref);
    const w = Math.abs(r.a) * Math.cos((r.cy * Math.PI) / 180);
    A += w;
    X += r.cx * w;
    Y += r.cy * w;
  }
  let lon = A ? X / A : ref;
  lon = ((((lon + 180) % 360) + 360) % 360) - 180;
  const out = { lon, lat: A ? Y / A : 0 };
  tengahCache.set(g, out);
  return out;
};

/**
 * pusat bidikan globe untuk sebuah negara: tengah kotak batas bagian utamanya (titik label Natural Earth bisa melenceng,
 * mis. Indonesia di Sumatra) — dipakai globe besar agar negara berada tepat di tengah bola (Buku Visual 2026-12-17)
 */
export const pusatNegara = (x: Negara): { lon: number; lat: number } => {
  const b = bboxOf(intiNegara(x));
  if (b.x1 - b.x0 > 300) return { lon: x.lx, lat: x.ly }; // melintasi antimeridian: pakai titik label
  return { lon: (b.x0 + b.x1) / 2, lat: (b.y0 + b.y1) / 2 };
};
