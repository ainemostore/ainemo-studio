/**
 * Data peta Natural Earth (DOMAIN PUBLIK, https://www.naturalearthdata.com) untuk paket visual Geografi:
 * batas negara 1:50m (peta dunia & globe) dan 1:10m (peta satu negara), sungai, danau, dan kota/ibu kota.
 * Diunduh SEKALI oleh `npm run ainemo -- geo-data` (atau otomatis saat proyek memakai templat geografi),
 * dirampingkan (properti seperlunya, koordinat dibulatkan) lalu disimpan di engine/public/geo/.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PUBLIC } from "./paths.ts";

export const GEO_DIR = join(PUBLIC, "geo");
const BASE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson";
const FILES = {
  "negara-50m.json": "ne_50m_admin_0_countries.geojson",
  "negara-10m.json": "ne_10m_admin_0_countries.geojson",
  "sungai-50m.json": "ne_50m_rivers_lake_centerlines.geojson",
  "danau-50m.json": "ne_50m_lakes.geojson",
  "kota.json": "ne_50m_populated_places_simple.geojson",
} as const;
export const GEO_TEMPLATES = ["peta-dunia", "globe", "peta-negara", "zoom-angkasa", "ukuran-asli", "manekin-skala", "rute", "peta-data"];
/** templat yang memakai relief asli (butuh tile ketinggian) */
const DEM_TEMPLATES = ["peta-negara", "zoom-angkasa", "manekin-skala"];

type GJ = { features: { properties: Record<string, unknown>; geometry: { type: string; coordinates: unknown } | null }[] };
const rnd = (d: number) => (v: number) => Math.round(v * 10 ** d) / 10 ** d;
const mapCoords = (c: unknown, f: (v: number) => number): unknown => (Array.isArray(c) ? (typeof c[0] === "number" ? (c as number[]).slice(0, 2).map(f) : c.map((x) => mapCoords(x, f))) : c);
const asMulti = (g: { type: string; coordinates: unknown }) => (g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []);
const asLines = (g: { type: string; coordinates: unknown }) => (g.type === "LineString" ? [g.coordinates] : g.type === "MultiLineString" ? g.coordinates : []);
const s = (v: unknown) => (typeof v === "string" ? v : "");
const n = (v: unknown) => (typeof v === "number" ? v : Number(v) || 0);

const slim = (name: keyof typeof FILES, gj: GJ, d: number) => {
  const f = rnd(d);
  const feats = gj.features.filter((x) => x.geometry);
  if (name.startsWith("negara"))
    return feats.map((x) => {
      const p = x.properties;
      return {
        n: s(p.NAME) || s(p.ADMIN),
        id: s(p.NAME_ID),
        en: s(p.NAME_EN) || s(p.NAME_LONG),
        a3: s(p.ADM0_A3) || s(p.ISO_A3),
        c: s(p.CONTINENT),
        lx: n(p.LABEL_X),
        ly: n(p.LABEL_Y),
        pop: n(p.POP_EST),
        g: mapCoords(asMulti(x.geometry!), f),
      };
    });
  if (name.startsWith("sungai")) return feats.map((x) => ({ n: s(x.properties.name), r: n(x.properties.scalerank), g: mapCoords(asLines(x.geometry!), f) }));
  if (name.startsWith("danau")) return feats.map((x) => ({ n: s(x.properties.name), g: mapCoords(asMulti(x.geometry!), f) }));
  return feats
    .map((x) => {
      const p = x.properties;
      return { n: s(p.name), a3: s(p.adm0_a3), cap: n(p.adm0cap) === 1 || /Admin-0 capital/.test(s(p.featurecla)), lat: f(n(p.latitude)), lon: f(n(p.longitude)), pop: n(p.pop_max) };
    })
    .filter((k) => k.cap || k.pop >= 1e6);
};

export const geoReady = () => Object.keys(FILES).every((k) => existsSync(join(GEO_DIR, k)));

export const ensureGeoData = async (log: (s: string) => void, force = false) => {
  if (!force && geoReady()) return;
  mkdirSync(GEO_DIR, { recursive: true });
  log("• data peta Natural Earth (domain publik) belum ada → mengunduh sekali (±40 MB)…");
  for (const [out, src] of Object.entries(FILES) as [keyof typeof FILES, string][]) {
    if (!force && existsSync(join(GEO_DIR, out))) continue;
    const r = await fetch(`${BASE}/${src}`);
    if (!r.ok) throw new Error(`gagal mengunduh ${src}: HTTP ${r.status}`);
    const gj = (await r.json()) as GJ;
    if (!Array.isArray(gj.features) || gj.features.length < 10) throw new Error(`isi ${src} tidak wajar`);
    const data = slim(out, gj, out.includes("10m") ? 3 : 3);
    writeFileSync(join(GEO_DIR, out), JSON.stringify({ sumber: `Natural Earth ${src} (domain publik)`, f: data }));
    log(`  ✔ ${out} (${data.length} fitur)`);
  }
  writeFileSync(
    join(GEO_DIR, "SUMBER.md"),
    "# Data peta\nNatural Earth (https://www.naturalearthdata.com) — domain publik, bebas dipakai tanpa atribusi.\nDirampingkan oleh engine/scripts/lib/geo-data.ts.\n",
  );
};

/** tile ketinggian (Terrain Tiles AWS) untuk setiap adegan peta-negara di scene.json; yang sudah ada tidak diunduh ulang */
export const ensureDem = async (sceneJson: string, log: (s: string) => void) => {
  const { cariNegara, demPath, demTiles, viewBox, DEM_URL } = await import("../../src/cinematic/geo-core.ts");
  const spec = JSON.parse(readFileSync(sceneJson, "utf8")) as { scenes?: { cinematic?: string; params?: { negara?: string } }[] };
  const SKALA_SPAN = 0.002; // manekin-skala: peta seukuran negara aslinya (tanpa rentang minimum)
  const wanted = (spec.scenes ?? [])
    .filter((s) => DEM_TEMPLATES.includes(s.cinematic ?? ""))
    .map((s) => `${s.cinematic === "manekin-skala" ? "S|" : "N|"}${String(s.params?.negara ?? (s.cinematic === "manekin-skala" ? "Vatikan" : "Indonesia"))}`);
  if (!wanted.length) return;
  const list = (JSON.parse(readFileSync(join(GEO_DIR, "negara-10m.json"), "utf8")) as { f: Parameters<typeof cariNegara>[0] }).f;
  let got = 0;
  for (const key of new Set(wanted)) {
    const q = key.slice(2);
    const x = cariNegara(list, q);
    if (!x) throw new Error(`negara "${q}" tidak ditemukan di data peta (pakai nama Indonesia, Inggris, atau kode ISO-3)`);
    const t = demTiles(viewBox(x, key.startsWith("S|") ? SKALA_SPAN : undefined).view);
    for (const [tx, ty] of t.tiles) {
      const f = join(PUBLIC, demPath(t.z, tx, ty));
      if (existsSync(f)) continue;
      if (!got) log("• mengunduh data ketinggian (Terrain Tiles, AWS Open Data)…");
      const r = await fetch(`${DEM_URL}/${t.z}/${tx}/${ty}.png`);
      if (!r.ok) throw new Error(`gagal mengunduh tile ketinggian ${t.z}/${tx}/${ty}: HTTP ${r.status}`);
      mkdirSync(join(f, ".."), { recursive: true });
      writeFileSync(f, Buffer.from(await r.arrayBuffer()));
      got++;
    }
  }
  if (got) log(`  ✔ ${got} tile ketinggian`);
};
