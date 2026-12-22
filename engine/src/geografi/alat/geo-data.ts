/**
 * Data peta Natural Earth (DOMAIN PUBLIK, https://www.naturalearthdata.com) untuk paket visual Geografi:
 * batas negara 1:50m (peta dunia & globe) dan 1:10m (peta satu negara), sungai, danau, dan kota/ibu kota.
 * Diunduh SEKALI oleh `npm run ainemo -- geo-data` (atau otomatis saat proyek memakai templat geografi),
 * dirampingkan (properti seperlunya, koordinat dibulatkan) lalu disimpan di engine/public/geo/.
 */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PUBLIC } from "../../../scripts/lib/paths.ts";
import { fetchTahanBanting, tulisAtomik } from "../../../scripts/lib/net.ts";

const fileSehat = (f: string, minBytes = 100) => existsSync(f) && statSync(f).size >= minBytes;

export const GEO_DIR = join(PUBLIC, "geo");
const BASE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson";
const FILES = {
  "negara-50m.json": "ne_50m_admin_0_countries.geojson",
  "negara-10m.json": "ne_10m_admin_0_countries.geojson",
  "sungai-50m.json": "ne_50m_rivers_lake_centerlines.geojson",
  "danau-50m.json": "ne_50m_lakes.geojson",
  "kota.json": "ne_50m_populated_places_simple.geojson",
} as const;
export const GEO_TEMPLATES = ["terbang-bumi", "peta-dunia", "globe", "peta-negara", "zoom-angkasa", "ukuran-asli", "manekin-skala", "rute", "peta-data", "potongan-vertikal", "ukur-bentang", "banding-luas", "dinamika-peta"];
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

export const geoReady = () => Object.keys(FILES).every((k) => fileSehat(join(GEO_DIR, k), 1000));

export const ensureGeoData = async (log: (s: string) => void, force = false) => {
  if (!force && geoReady()) return;
  mkdirSync(GEO_DIR, { recursive: true });
  log("• data peta Natural Earth (domain publik) belum ada → mengunduh sekali (±40 MB)…");
  for (const [out, src] of Object.entries(FILES) as [keyof typeof FILES, string][]) {
    if (!force && fileSehat(join(GEO_DIR, out), 1000)) continue;
    const r = await fetchTahanBanting(`${BASE}/${src}`, { label: `peta ${out}`, log, timeoutMs: 45000 });
    if (!r.ok) throw new Error(`gagal mengunduh ${src}: HTTP ${r.status}`);
    const gj = (await r.json()) as GJ;
    if (!Array.isArray(gj.features) || gj.features.length < 10) throw new Error(`isi ${src} tidak wajar`);
    const data = slim(out, gj, out.includes("10m") ? 3 : 3);
    tulisAtomik(join(GEO_DIR, out), JSON.stringify({ sumber: `Natural Earth ${src} (domain publik)`, f: data }));
    log(`  ✔ ${out} (${data.length} fitur)`);
  }
  writeFileSync(
    join(GEO_DIR, "SUMBER.md"),
    "# Data peta\nNatural Earth (https://www.naturalearthdata.com) — domain publik, bebas dipakai tanpa atribusi.\nDirampingkan oleh engine/src/geografi/alat/geo-data.ts.\n",
  );
};

/**
 * Citra Bumi Geografi v2 (NASA Blue Marble siang, Black Marble malam, awan, masker laut, relief — domain publik NASA),
 * diunduh SEKALI saat pertama dipakai ke public/geo/bumi (keputusan pemilik 2026-12-16: ZIP pembeli tetap kecil).
 * Sumber: salinan 4K di repo three-globe/globe.gl (GitHub, cepat & stabil).
 */
const BUMI_SRC = "https://raw.githubusercontent.com/vasturiano";
const BUMI = {
  "siang.jpg": `${BUMI_SRC}/three-globe/master/example/img/earth-blue-marble.jpg`,
  "malam.jpg": `${BUMI_SRC}/three-globe/master/example/img/earth-night.jpg`,
  "laut.png": `${BUMI_SRC}/three-globe/master/example/img/earth-water.png`,
  "relief.png": `${BUMI_SRC}/three-globe/master/example/img/earth-topology.png`,
  "awan.png": `${BUMI_SRC}/globe.gl/master/example/clouds/clouds.png`,
} as const;
export const ensureBumi = async (log: (s: string) => void) => {
  const dir = join(GEO_DIR, "bumi");
  const kurang = (Object.keys(BUMI) as (keyof typeof BUMI)[]).filter((f) => !fileSehat(join(dir, f), 10000));
  if (!kurang.length) return;
  log("• mengunduh citra Bumi (NASA Blue Marble & Black Marble, domain publik) — sekali saja…");
  mkdirSync(dir, { recursive: true });
  for (const f of kurang) {
    const r = await fetchTahanBanting(BUMI[f], { label: `citra Bumi ${f}`, log, timeoutMs: 45000 });
    if (!r.ok) throw new Error(`gagal mengunduh citra Bumi ${f}: HTTP ${r.status}`);
    tulisAtomik(join(dir, f), Buffer.from(await r.arrayBuffer()));
    log(`  ✔ ${f}`);
  }
  writeFileSync(
    join(dir, "SUMBER.md"),
    "# Citra Bumi\nNASA Visible Earth — Blue Marble (siang), Black Marble / Earth at Night (malam), awan, masker laut & relief.\nDomain publik (NASA). Salinan 4K dari repo vasturiano/three-globe & globe.gl (GitHub).\n",
  );
};

/** bendera negara (Geografi v2.1, pemilik 2026-12-17): SVG flag-icons (lisensi MIT) → public/geo/bendera/<a2>.svg, sekali saja */
export const BENDERA_URL = "https://raw.githubusercontent.com/lipis/flag-icons/main/flags/4x3";
export const ensureBendera = async (log: (s: string) => void) => {
  const { ISO_A2 } = await import("../bumi/iso-a2.ts");
  const dir = join(GEO_DIR, "bendera");
  const daftarF = join(dir, "daftar.json");
  const kodes = [...new Set(Object.values(ISO_A2))].sort();
  const lama = existsSync(daftarF) ? (JSON.parse(readFileSync(daftarF, "utf8")) as { ada: string[]; tidak: string[] }) : { ada: [], tidak: [] };
  const kurang = kodes.filter((k) => !lama.ada.includes(k) && !lama.tidak.includes(k));
  if (!kurang.length) return;
  log(`• mengunduh bendera negara (flag-icons, MIT) — ${kurang.length} berkas, sekali saja…`);
  mkdirSync(dir, { recursive: true });
  const ada = new Set(lama.ada);
  const tidak = new Set(lama.tidak);
  for (let i = 0; i < kurang.length; i += 8) {
    await Promise.all(
      kurang.slice(i, i + 8).map(async (k) => {
        try {
          const r = await fetchTahanBanting(`${BENDERA_URL}/${k}.svg`, { label: `bendera ${k}`, timeoutMs: 15000, percobaan: 3 });
          if (r.status === 404) {
            tidak.add(k);
            return;
          }
          if (!r.ok) return;
          tulisAtomik(join(dir, `${k}.svg`), Buffer.from(await r.arrayBuffer()));
          ada.add(k);
        } catch {
          /* satu bendera gagal sementara: lewati tanpa menggagalkan render; akan dicoba lagi pada run berikutnya */
        }
      }),
    );
  }
  writeFileSync(daftarF, JSON.stringify({ ada: [...ada].sort(), tidak: [...tidak].sort() }));
  writeFileSync(join(dir, "SUMBER.md"), "# Bendera negara\nflag-icons oleh Panayiotis Lipiridis — https://github.com/lipis/flag-icons (lisensi MIT).\n");
  log(`  ✔ ${ada.size} bendera${tidak.size ? ` (${tidak.size} wilayah tanpa bendera)` : ""}`);
};

/** tile ketinggian (Terrain Tiles AWS) untuk setiap adegan peta-negara di scene.json; yang sudah ada tidak diunduh ulang */
export const ensureDem = async (sceneJson: string, log: (s: string) => void) => {
  const { cariNegara, demPath, demTiles, viewBox, DEM_URL } = await import("../bumi/geo-core.ts");
  const spec = JSON.parse(readFileSync(sceneJson, "utf8")) as { scenes?: { cinematic?: string; params?: { negara?: string } }[] };
  const SKALA_SPAN = 0.002; // manekin-skala: peta seukuran negara aslinya (sama dengan templat-geo2.tsx)
  const wanted = (spec.scenes ?? [])
    .filter((s) => DEM_TEMPLATES.includes(s.cinematic ?? ""))
    .map((s) => `${s.cinematic === "manekin-skala" ? "S|" : "N|"}${String(s.params?.negara ?? (s.cinematic === "manekin-skala" ? "Vatikan" : "Indonesia"))}`);
  // medan terbang-bumi (Geografi v2): kotak wilayah dengan zoom lebih tinggi
  const kotak = (spec.scenes ?? []).filter((s) => s.cinematic === "terbang-bumi").map((s) => s.params as Record<string, unknown> | undefined);
  if (kotak.length) await ensureDemKotak(kotak, log);
  await ensureMedanAsli((spec.scenes ?? []).map((s) => (s.params as Record<string, unknown> | undefined)?.medan), log);
  if (!wanted.length) return;
  const list = (JSON.parse(readFileSync(join(GEO_DIR, "negara-10m.json"), "utf8")) as { f: Parameters<typeof cariNegara>[0] }).f;
  let got = 0;
  let gagal = 0;
  for (const key of new Set(wanted)) {
    const q = key.slice(2);
    const x = cariNegara(list, q);
    if (!x) throw new Error(`negara "${q}" tidak ditemukan di data peta (pakai nama Indonesia, Inggris, atau kode ISO-3)`);
    const t = demTiles(viewBox(x, key.startsWith("S|") ? SKALA_SPAN : undefined).view);
    for (const [tx, ty] of t.tiles) {
      const f = join(PUBLIC, demPath(t.z, tx, ty));
      if (fileSehat(f, 200)) continue;
      if (!got && !gagal) log("• mengunduh data ketinggian (Terrain Tiles, AWS Open Data)…");
      try {
        const r = await fetchTahanBanting(`${DEM_URL}/${t.z}/${tx}/${ty}.png`, { label: `tile ketinggian ${t.z}/${tx}/${ty}`, log: gagal ? undefined : log, timeoutMs: 20000, percobaan: 4 });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        tulisAtomik(f, Buffer.from(await r.arrayBuffer()));
        got++;
      } catch {
        gagal++;
      }
    }
  }
  if (got) log(`  ✔ ${got} tile ketinggian`);
  if (gagal) log(`  ⚠ ${gagal} tile ketinggian gagal diunduh setelah 4× coba — otomatis memakai fallback datar agar render tetap jalan`);
};

/**
 * citra satelit detail Sentinel-2 cloudless 2016 (EOX, CC BY 4.0 — keputusan pemilik 2026-12-17) untuk peta negara:
 * diunduh sekali per ubin ke engine/public/geo/sat (tidak ikut ZIP pembeli), kredit otomatis di paket unggah.
 */
/** sama dengan SKALA_SPAN manekin-skala (templat-geo2.tsx) */
const SKALA_SPAN_SAT = 0.002;
export const ensureSat = async (sceneJson: string, log: (s: string) => void) => {
  const { cariNegara, satBox, satPath, satTiles, viewBox, SAT_URL } = await import("../bumi/geo-core.ts");
  const spec = JSON.parse(readFileSync(sceneJson, "utf8")) as { scenes?: { cinematic?: string; params?: { negara?: string } }[] };
  const wanted = (spec.scenes ?? [])
    .filter((s) => DEM_TEMPLATES.includes(s.cinematic ?? ""))
    .map((s) => `${s.cinematic === "manekin-skala" ? "S|" : "N|"}${String(s.params?.negara ?? (s.cinematic === "manekin-skala" ? "Vatikan" : "Indonesia"))}`);
  if (!wanted.length) return;
  const list = (JSON.parse(readFileSync(join(GEO_DIR, "negara-10m.json"), "utf8")) as { f: Parameters<typeof cariNegara>[0] }).f;
  let got = 0;
  let gagal = 0;
  for (const key of new Set(wanted)) {
    const x = cariNegara(list, key.slice(2));
    if (!x) throw new Error(`negara "${key.slice(2)}" tidak ditemukan di data peta`);
    const t = satTiles(satBox(viewBox(x, key.startsWith("S|") ? SKALA_SPAN_SAT : undefined).view));
    for (const [tx, ty] of t.tiles) {
      const f = join(PUBLIC, satPath(t.z, tx, ty));
      if (fileSehat(f, 200)) continue;
      if (!got && !gagal) log("• mengunduh citra satelit Sentinel-2 cloudless 2016 (EOX, CC BY 4.0)…");
      try {
        const r = await fetchTahanBanting(`${SAT_URL}/${t.z}/${ty}/${tx}.jpg`, { headers: { "User-Agent": "ainemo-studio" }, label: `citra satelit ${t.z}/${ty}/${tx}`, log: gagal ? undefined : log, timeoutMs: 20000, percobaan: 4 });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        tulisAtomik(f, Buffer.from(await r.arrayBuffer()));
        got++;
      } catch {
        gagal++;
      }
    }
  }
  if (got) log(`  ✔ ${got} ubin citra satelit`);
  if (gagal) log(`  ⚠ ${gagal} ubin citra satelit gagal diunduh setelah 4× coba — otomatis memakai citra Blue Marble lokal di area itu`);
};

/**
 * MEDAN ASLI (pemilik 2026-12-22): ubin ketinggian + citra satelit untuk setiap `params.medan` di scene.json. Bentuk tempat nyata tidak
 * boleh diganti medan datar: bila satu ubin gagal, dipakai ubin induknya (lebih kasar tetapi tetap asli); bila induknya pun gagal → error.
 */
export const ensureMedanAsli = async (daftar: unknown[], log: (s: string) => void) => {
  const { demPath, DEM_URL, lokasiAsli, SAT_URL, satPath, ubinAsli } = await import("../bumi/geo-core.ts");
  const lok = daftar.flatMap((m) => (Array.isArray(m) ? m : m ? [m] : [])).map((m) => {
    const l = lokasiAsli(m);
    if (!l) throw new Error(`params.medan ${JSON.stringify(m)} tidak sah — isi { "lat": -8.11, "lon": 112.92, "lebarKm": 40 }`);
    return l;
  });
  if (!lok.length) return;
  const perlu = new Map<string, { url: string; z: number; x: number; y: number; citra: boolean }>();
  const daftarkan = (citra: boolean, z: number, x: number, y: number) =>
    perlu.set(citra ? satPath(z, x, y) : demPath(z, x, y), { url: citra ? `${SAT_URL}/${z}/${y}/${x}.jpg` : `${DEM_URL}/${z}/${x}/${y}.png`, z, x, y, citra });
  for (const l of lok) {
    const u = ubinAsli(l);
    for (const [citra, t] of [[false, u.dekat], [false, u.jauh], [true, u.citra], [true, u.citraJauh]] as const) if (t) for (const [x, y] of t.tiles) if (y >= 0 && y < 2 ** t.z) daftarkan(citra, t.z, x, y);
  }
  const antre = [...perlu].filter(([f]) => !fileSehat(join(PUBLIC, f), 100));
  if (!antre.length) return;
  log(`• mengunduh bentuk bumi asli ${lok.length} lokasi (${antre.length} ubin ketinggian & citra satelit)…`);
  let [got, kasar] = [0, 0];
  const unduh = async (path: string, url: string) => {
    if (fileSehat(join(PUBLIC, path), 100)) return true;
    try {
      const r = await fetchTahanBanting(url, { headers: { "User-Agent": "ainemo-studio" }, label: path, timeoutMs: 20000, percobaan: 3 });
      if (!r.ok) return false;
      tulisAtomik(join(PUBLIC, path), Buffer.from(await r.arrayBuffer()));
      got++;
      return true;
    } catch {
      return false;
    }
  };
  const kerja = async () => {
    for (let q = antre.shift(); q; q = antre.shift()) {
      const [path, u] = q;
      if (await unduh(path, u.url)) continue;
      let ada = false;
      for (let n = 1; n <= 6 && !ada && u.z - n >= 4; n++) {
        const [z, x, y] = [u.z - n, u.x >> n, u.y >> n];
        ada = await unduh(u.citra ? satPath(z, x, y) : demPath(z, x, y), u.citra ? `${SAT_URL}/${z}/${y}/${x}.jpg` : `${DEM_URL}/${z}/${x}/${y}.png`);
      }
      if (!ada) throw new Error(`${u.citra ? "citra satelit" : "data ketinggian"} ${path} tidak bisa diunduh — cek internet lalu ulangi (medan asli tidak boleh diganti medan datar)`);
      kasar++;
    }
  };
  await Promise.all(Array.from({ length: 6 }, kerja));
  log(`  ✔ ${got} ubin medan asli${kasar ? ` (${kasar} memakai ubin induk yang lebih kasar)` : ""}`);
};

/** tile ketinggian untuk medan templat terbang-bumi (kotak wilayah, zoom sama dengan adegan: demTilesKotak) */
export const ensureDemKotak = async (paramsList: (Record<string, unknown> | undefined)[], log: (s: string) => void) => {
  const { demPath, demTilesKotak, kotakTerbang, DEM_URL } = await import("../bumi/geo-core.ts");
  let got = 0;
  let gagal = 0;
  for (const params of paramsList) {
    const zm = Number.isFinite(Number(params?.demZoom)) ? Number(params?.demZoom) : 11;
    const t = demTilesKotak(kotakTerbang(params), 120, zm);
    for (const [tx, ty] of t.tiles) {
      const f = join(PUBLIC, demPath(t.z, tx, ty));
      if (fileSehat(f, 200)) continue;
      if (!got && !gagal) log(`• mengunduh data ketinggian detail (Terrain Tiles, AWS Open Data, zoom ${t.z})…`);
      try {
        const r = await fetchTahanBanting(`${DEM_URL}/${t.z}/${tx}/${ty}.png`, { label: `tile ketinggian ${t.z}/${tx}/${ty}`, log: gagal ? undefined : log, timeoutMs: 20000, percobaan: 4 });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        tulisAtomik(f, Buffer.from(await r.arrayBuffer()));
        got++;
      } catch {
        gagal++;
      }
    }
  }
  if (got) log(`  ✔ ${got} tile ketinggian`);
  if (gagal) log(`  ⚠ ${gagal} tile ketinggian detail gagal diunduh — otomatis memakai fallback datar agar render tetap jalan`);
};
