/**
 * Templat GEOGRAFI lanjutan (2026-12-15, ide 1–5 disetujui pemilik) — semua lewat scene.json:
 *  1 zoom-angkasa  { "negara": "Jepang", "titik": "Tokyo" | {"lat":35.7,"lon":139.7}, "relief": 0.6, "lamaGlobe": 2.6 }
 *  2 ukuran-asli   { "negara": "Greenland", "ke": "Afrika" | "Brasil" | {"lat":0,"lon":20} }
 *  3 manekin-skala { "negara": "Vatikan", "aksi": "jalan" | "lari" | "berdiri" | "tunjuk", "tinggi": 0.35, "arah": "kanan" }
 *  4 rute          { "titik": ["Jakarta","Tokyo","Sydney"], "tampilan": "globe" | "peta" }
 *  5 peta-data     { "data": {"Indonesia": 278, "Jepang": 125}, "tampilan": "peta" | "globe", "tinggi": true, "log": false }
 * Geografi v2.1 (pemilik 2026-12-17): warna per negara + label bendera & nama, titik/rute warna sian, rute "gaya":
 * "pesawat" | "putus" | "menyala", peta-data "kelompok" {"Indonesia":["IDN"],"Eropa":["DEU","FRA"]}, zoom-angkasa "sebaran".
 * Data peta Natural Earth (domain publik),
 * relief Terrain Tiles AWS (kredit otomatis di paket unggah) untuk zoom-angkasa & manekin-skala.
 */
import React, { useEffect, useMemo, useState } from "react";
import { cancelRender, continueRender, delayRender, interpolate } from "remotion";
import * as THREE from "three";
import { pusatNegara, tengahNegara } from "../bumi/geo-core.ts";
import { kotakUmumLL } from "../aturan/buku-visual.ts";
import { useSutradara } from "../panggung/sutradara.tsx";
import { susunLabelAdegan, type ArahanInti } from "../panggung/panggung-inti.tsx";
import {
  bahanNegara3D,
  cariNegara,
  extrude,
  flat,
  load,
  loadDem,
  lonLatVec,
  PetaNegara,
  projNegara,
  shapesOf,
  worldXZ,
  type Danau,
  type Kota,
  type Negara,
  type Proj,
  type Sungai,
} from "../bumi/geo.tsx";
import { formatSkala } from "../alam/geo-skala.tsx";
import { ramp } from "../../cinematic/look.ts";
import { TokohUtama } from "../../cinematic/kapsul.tsx";
import { useSec, type CamKey, type V3 } from "../../cinematic/stage.tsx";
import { intiNegara, poligonUtuh } from "../bumi/geo-core.ts";
import { BATAS_DUNIA, BATAS_MERCATOR, LIHAT_DUNIA, LIHAT_MERCATOR, LIHAT_NEGARA, titikBola, titikSubjek, useArahan, type ArahanFn } from "../panggung/sutradara.tsx";
import { subjekPetaAman } from "./templat-geo.tsx";
import { GeoPanggung, palOf, wajib } from "./templat-geo.tsx";
import { GlobeFoto, PetaSatelit } from "../bumi/bumi.tsx";
import { CelupGelap } from "../panggung/hud-geo.tsx";
import { aturKotak, bahanBendera, GarisTepi, JagaUtuh, kotakBentuk, NegaraBendera, punyaBendera, ruasTepi, useKemajuan } from "../negara/bendera-negara.tsx";
import { bacaSebaran, GarisRute, gayaRute, LabelJarak3D, LabelNegara, Pesawat, TITIK, TitikPin, useBendera, warnaNegara, PALET_NEGARA, WARNA_GARIS_JARAK } from "../negara/gaya-geo.tsx";
import { useWarnaNegara } from "./templat-geo.tsx";
import { pose, type Aksi } from "../../cinematic/templat-manekin.tsx";
import { PALETTES, type CineProps } from "../../cinematic/templates.tsx";

const ease = (x: number) => x * x * (3 - 2 * x);
/** bingkai peta umum (tanpa subjek, Buku Visual): wilayah 60° × 60° pilihan benih rencana visual (buku-visual.ts) */
const kotakUmum = (seed = 0) => kotakUmumLL(seed).map((p) => new THREE.Vector3(p.lon * 0.036, 0.02, -p.lat * 0.036));
const useBenih = () => useSutradara().rencana?.seed ?? 0;
const NO_SOROT: Negara[] = [];
/** manekin-skala: peta seukuran negara aslinya (sama dengan src/geografi/alat/geo-data.ts) */
/** manekin-skala: peta seukuran negara aslinya (sama dengan src/geografi/alat/geo-data.ts). Negara < 0,15° ditolak pemeriksa:
 * citra satelit 10 m terlalu buram untuk wilayah sekecil itu (galeri uji 2026-12-17, Vatikan tampak kotak polos) */
const SKALA_SPAN = 0.002;
const nrm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");
type LL = { lat: number; lon: number };
const BENUA: Record<string, LL> = {
  afrika: { lat: 2, lon: 20 },
  eropa: { lat: 50, lon: 15 },
  asia: { lat: 40, lon: 90 },
  amerikaselatan: { lat: -15, lon: -60 },
  amerikautara: { lat: 45, lon: -100 },
  australia: { lat: -25, lon: 134 },
  antartika: { lat: -80, lon: 0 },
};
/** nama tempat → lat/lon: objek {lat,lon}, benua, kota (ibu kota & kota ≥ 1 juta), atau negara (titik label) */
const tempat = (q: unknown, negara: Negara[], kota: Kota[]): LL => {
  if (q && typeof q === "object" && Number.isFinite((q as LL).lat) && Number.isFinite((q as LL).lon)) return q as LL;
  const s = String(q ?? "");
  const k = nrm(s);
  if (BENUA[k]) return BENUA[k];
  const c = kota.filter((x) => nrm(x.n) === k).sort((a, b) => Number(b.cap) - Number(a.cap) || b.pop - a.pop)[0];
  if (c) return { lat: c.lat, lon: c.lon };
  const n = cariNegara(negara, s);
  if (n) return { lat: n.ly, lon: n.lx };
  throw new Error(`tempat "${s}" tidak dikenali (pakai nama kota besar/ibu kota, negara, benua, atau {"lat":..,"lon":..})`);
};
const unit = (p: LL) => {
  const la = (p.lat * Math.PI) / 180;
  const lo = (p.lon * Math.PI) / 180;
  return new THREE.Vector3(Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo));
};
const toLL = (v: THREE.Vector3): LL => ({ lat: (Math.asin(Math.max(-1, Math.min(1, v.y / v.length()))) * 180) / Math.PI, lon: (Math.atan2(v.z, v.x) * 180) / Math.PI });
const slerpLL = (a: LL, b: LL, k: number) => {
  const va = unit(a);
  const vb = unit(b);
  const ang = va.angleTo(vb);
  if (ang < 1e-6) return a;
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3().crossVectors(va, vb).normalize(), ang * k);
  return toLL(va.applyQuaternion(q));
};

/** satu delayRender untuk semua data (berkas peta + tile ketinggian) — tidak ada celah tempat Remotion memotret kosong */
const useGeoAll = <T,>(files: Parameters<typeof load>[0][], after: (d: unknown[]) => Promise<T>) => {
  const [st, setSt] = useState<{ d: unknown[]; x: T } | null>(null);
  const [h] = useState(() => delayRender(`memuat data peta ${files.join(", ")}`, { timeoutInMilliseconds: 120000 }));
  useEffect(() => {
    Promise.all(files.map(load))
      .then(async (d) => {
        const x = await after(d);
        setSt({ d, x });
        continueRender(h);
      })
      .catch((e) => cancelRender(e));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return st;
};

/** kamera menatap peta-negara: sama dengan templat peta-negara (layar 9:16) */
const kameraNegara = (target: Negara, kamera: string, k: number, side: number, tk: number, minSpan?: number): CamKey => {
  const { P, inner: b } = projNegara(target, 6, minSpan);
  const [x0, y0] = P(b.x0, b.y0);
  const [x1, y1] = P(b.x1, b.y1);
  const W = x1 - x0;
  const H = y1 - y0;
  const cx = (x0 + x1) / 2;
  const cz = -(y0 + y1) / 2;
  const d = Math.max(W * 2.7, H * 1.35) + 1.2;
  const ang = kamera === "atas" ? 1.45 : kamera === "rendah" ? 0.55 : 0.92;
  return { t: tk, pos: [cx + Math.sin(side) * d * Math.cos(ang) * k, d * Math.sin(ang) * k, cz + Math.cos(side) * d * Math.cos(ang) * k + 0.001] as V3, look: [cx, 0, cz] as V3, fov: 36 };
};

// =====================================================================================================
// 1. ZOOM DARI LUAR ANGKASA
// =====================================================================================================
export const ZoomAngkasa: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const pal = palOf(params.palet);
  const st = useGeoAll(["negara-50m", "negara-10m", "sungai-50m", "danau-50m", "kota"], async (d) => {
    const target = wajib(d[1] as Negara[], String(params.negara ?? "Indonesia"));
    return { target, dem: await loadDem(target) };
  });
  // lama fase globe sebelum menukik (detik); bawaan setengah adegan, maks. 2,6 dtk
  const ts = Math.min(dur - 0.8, Math.max(0.8, Number(params.lamaGlobe ?? Math.min(dur * 0.5, 2.6))));
  const shots = useMemo<CamKey[][]>(() => {
    if (!st) return [[{ t: 0, pos: [0, 0, 14], look: [0, 0, 0] }]];
    const { target } = st.x;
    const a0: CamKey = { t: 0, pos: [0, 0.3, 8.3], look: [0, 0.1, 0], fov: 32 };
    const a1: CamKey = { t: ts, pos: [0, 0.3, 4.4], look: [0, 0.12, 1.6], fov: 32 };
    let b1 = kameraNegara(target, "serong", 0.62, 0.1, dur);
    if (params.titik !== undefined) {
      const p = tempat(params.titik, st.d[1] as Negara[], st.d[4] as Kota[]);
      const { P } = projNegara(target, 6);
      const [px, py] = P(p.lon, p.lat);
      b1 = { t: dur, pos: [px + 0.4, 1.6, -py + 1.7], look: [px, 0, -py], fov: 34 };
    }
    const b0 = kameraNegara(target, "atas", 1.25, 0, ts);
    return [
      [a0, a1],
      [b0, b1],
    ];
  }, [st, ts, dur, params.titik]);
  const benderaZoom = useBendera(st ? [st.x.target.a3] : [], !!st);
  // Sutradara (2026-12-17): fase globe = menukik (lintasan templat); fase peta = penjaga bingkai (negara utuh & di tengah)
  const subjekB = useMemo(() => {
    if (!st) return null;
    const { P } = projNegara(st.x.target, 6);
    return titikSubjek(intiNegara(st.x.target), (lon, lat) => {
      const [x, y] = P(lon, lat);
      return new THREE.Vector3(x, 0.06, -y);
    });
  }, [st]);
  const arahB = useArahan(subjekB, { jenis: "peta", hud: !!params.hud, mulai: ts, isiKali: 0.94 });
  const arahan = useMemo<ArahanFn | null>(() => {
    if (!arahB) return null;
    // globe besar sejak frame pertama (pemeriksa nomor 2: globe ≥ 80 % tinggi layar) lalu menukik
    const A0 = new THREE.Vector3(0, 0.3, 8.3);
    const A1 = new THREE.Vector3(0, 0.3, 4.4);
    const L0 = new THREE.Vector3(0, 0.1, 0);
    const L1 = new THREE.Vector3(0, 0.12, 1.6);
    return (tt: number) => {
      if (tt >= ts) return arahB(tt);
      const u = Math.max(0, tt) / ts;
      const k = 0.35 * u + 0.65 * u * u; // menukik makin cepat
      return { pos: A0.clone().lerp(A1, k), look: L0.clone().lerp(L1, k), fov: 32, roll: 0, up: new THREE.Vector3(0, 1, 0) };
    };
  }, [arahB, ts]);
  if (!st || !benderaZoom) return null;
  const { target, dem } = st.x;
  const negara50 = st.d[0] as Negara[];
  const g50 = cariNegara(negara50, target.a3) ?? cariNegara(negara50, target.en) ?? target;
  const flash = interpolate(t, [ts - 0.35, ts, ts + 0.45], [0, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const titik = params.titik !== undefined ? tempat(params.titik, st.d[1] as Negara[], st.d[4] as Kota[]) : null;
  const wn = warnaNegara([target.a3], params.warna as Record<string, string> | undefined, (q) => cariNegara(st.d[1] as Negara[], q)?.a3 ?? null)[target.a3];
  return (
    <GeoPanggung shots={shots} pal={pal} hud={params.hud} dur={dur} floor={t < ts ? -3.2 : -0.004} extra={<CelupGelap k={flash} />} arahan={arahan} radiusBola={2} batasLihat={t < ts + 0.5 ? null : LIHAT_NEGARA} potong={ts}>
      {t < ts ? (
        <GlobeFoto negara={negara50} sorot={[g50]} fokus={pusatNegara(target)} putar={(t - ts) * 0.05} accent={PALETTES[pal].accent} radius={2} angkat={0} warnaSorot={{ [g50.a3]: wn }} label={params.label !== false} muncul={ramp(t, 0.3, 0.8)} jaga={false} />
      ) : (
        <PetaNegara
          warna={wn}
          label={params.label !== false}
          sebaran={(() => {
            const sb = bacaSebaran(params.sebaran, dur);
            return sb ? { ...sb, mulai: Math.max(sb.mulai, ts + 0.6) } : null;
          })()}
          negara={st.d[1] as Negara[]}
          target={target}
          sungai={st.d[2] as Sungai[]}
          danau={st.d[3] as Danau[]}
          kota={st.d[4] as Kota[]}
          opt={{ relief: Math.min(1, Math.max(0, Number(params.relief ?? 0.6))) }}
          naik={ramp(t, ts + 0.2, ts + 1.4)}
          mulaiBendera={ts + 0.3}
          accent={PALETTES[pal].accent}
          t={t}
          dem={dem}
          titikEkstra={titik}
        />
      )}
    </GeoPanggung>
  );
};

// =====================================================================================================
// 2. UKURAN ASLI NEGARA (peta Mercator: siluet digeser di bola bumi, lalu diproyeksikan ulang)
// =====================================================================================================
const MK = 0.036;
const merc: Proj = (lon, lat) => {
  const l = Math.max(-88, Math.min(88, lat));
  return [lon * MK, (Math.log(Math.tan(Math.PI / 4 + (l * Math.PI) / 360)) * 180) / Math.PI * MK];
};
/** Buku Visual (2026-12-17): ukuran-asli tanpa `negara` = peta Mercator umum (kalimat tentang proyeksi/peta tanpa nama negara) */
export const UkuranAsli: React.FC<CineProps> = (props) => (props.params?.negara ? <UkuranAsliNegara {...props} /> : <PetaMercatorUmum {...props} />);
const PetaMercatorUmum: React.FC<CineProps> = ({ dur, params = {} }) => {
  const pal = palOf(params.palet);
  const st = useGeoAll(["negara-50m"], async () => null);
  const benih = useBenih();
  const subjek = useMemo(
    () =>
      kotakUmumLL(benih).map((p) => {
        const [x, y] = merc(p.lon, p.lat);
        return new THREE.Vector3(x, 0.02, -y);
      }),
    [benih],
  );
  const arahan = useArahan(subjek, { jenis: "peta", hud: !!params.hud, batas: BATAS_MERCATOR });
  const shots = useMemo<CamKey[][]>(() => [[{ t: 0, pos: [0, 10, 6], look: [0, 0, 0] }]], []);
  if (!st) return null;
  return (
    <GeoPanggung shots={shots} pal={pal} hud={params.hud} dur={dur} floor={-0.006} arahan={arahan} batasLihat={LIHAT_MERCATOR}>
      <PetaSatelit negara={st.d[0] as Negara[]} sorot={[]} naik={0} accent={PALETTES[pal].accent} proj={merc} mercator />
    </GeoPanggung>
  );
};
/** basis ortonormal permukaan bola di (lon, lat) dengan utara tetap menghadap atas → rotasi kaku anti-miring & presisi */
const basisBola = (p: LL) => {
  const la = (p.lat * Math.PI) / 180;
  const lo = (p.lon * Math.PI) / 180;
  const u = new THREE.Vector3(Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo));
  const east = new THREE.Vector3(-Math.sin(lo), 0, Math.cos(lo));
  const north = new THREE.Vector3(-Math.sin(la) * Math.cos(lo), Math.cos(la), -Math.sin(la) * Math.sin(lo));
  return { u, east, north };
};
const geserBola = (v: THREE.Vector3, b0: { u: THREE.Vector3; east: THREE.Vector3; north: THREE.Vector3 }, b1: { u: THREE.Vector3; east: THREE.Vector3; north: THREE.Vector3 }) => {
  const de = v.dot(b0.east);
  const dn = v.dot(b0.north);
  const du = v.dot(b0.u);
  return new THREE.Vector3(
    b1.east.x * de + b1.north.x * dn + b1.u.x * du,
    b1.east.y * de + b1.north.y * dn + b1.u.y * du,
    b1.east.z * de + b1.north.z * dn + b1.u.z * du,
  );
};
const mercLat = (my: number) => (Math.atan(Math.sinh((my * Math.PI) / 180)) * 180) / Math.PI;
const mercYDeg = (lat: number) => (Math.log(Math.tan(Math.PI / 4 + (Math.max(-88, Math.min(88, lat)) * Math.PI) / 360)) * 180) / Math.PI;

const UkuranAsliNegara: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const pal = palOf(params.palet);
  const accent = PALETTES[pal].accent;
  const st = useGeoAll(["negara-50m", "kota"], async () => null);
  const base = useMemo(() => {
    if (!st) return null;
    const negara = st.d[0] as Negara[];
    const A = wajib(negara, String(params.negara ?? "Greenland"));
    const tB = tempat(params.ke ?? "Afrika", negara, st.d[1] as Kota[]);
    // "ke" berupa benua (Afrika, Eropa, …) → bukan negara (jangan sampai "Afrika" dicocokkan ke "Afrika Selatan")
    const B = typeof params.ke === "string" && !BENUA[nrm(params.ke)] ? cariNegara(negara, params.ke) : null;
    // Opsi 2A (pemilik 2026-12-21): bekas tempat asal pakai siluet pipih transparan sewarna negara A (0 garis putih!)
    const ghostFill = flat(shapesOf(poligonUtuh(A), merc), 0.011);
    const cA = tengahNegara(A.g);
    const b0 = basisBola(cA);
    const b1 = basisBola(tB);
    // selisih bujur terpendek (−180..+180)
    let dLon = tB.lon - cA.lon;
    if (dLon > 180) dLon -= 360;
    if (dLon < -180) dLon += 360;
    const [ax, ay] = merc(cA.lon, cA.lat);
    const [bx, by] = merc(tB.lon, tB.lat);
    const bFill = B ? extrude(shapesOf(poligonUtuh(B), merc), 0.012) : null;
    // sampel ~90 titik bola dari poligon inti negara asal untuk pelacakan kamera mid-flight yang ringan & presisi
    const semuaInti: number[][] = [];
    for (const poly of intiNegara(A)) for (const p of poly[0]) semuaInti.push(p);
    const stepInti = Math.max(1, Math.floor(semuaInti.length / 84));
    const intiUnit: THREE.Vector3[] = [];
    for (let i = 0; i < semuaInti.length; i += stepInti) intiUnit.push(unit({ lon: semuaInti[i][0], lat: semuaInti[i][1] }));
    for (const ax of [0, 1]) {
      const lo = semuaInti.reduce((a, b) => (b[ax] < a[ax] ? b : a));
      const hi = semuaInti.reduce((a, b) => (b[ax] > a[ax] ? b : a));
      intiUnit.push(unit({ lon: lo[0], lat: lo[1] }), unit({ lon: hi[0], lat: hi[1] }));
    }
    return { negara, A, B, cA, tB, dLon, my0: mercYDeg(cA.lat), my1: mercYDeg(tB.lat), ghostFill, bFill, b0, b1, intiUnit, a: [ax, -ay], b: [bx, -by] };
  }, [st, params.negara, params.ke]);
  const warna = useWarnaNegara((st?.d[0] ?? []) as Negara[], base ? [base.A.a3, base.B?.a3 ?? "~ke"] : [], params.warna);
  const benderaSiap = useBendera(base ? [base.A.a3, base.B?.a3 ?? ""].filter(Boolean) : [], !!base);
  const tTiba = Math.max(1.6, dur * 0.72);
  // satu smoothstep identik dengan `halus()` di sutradara.tsx (tanpa double-easing!) → kamera & siluet 100% sinkron
  const k = ease(Math.min(1, Math.max(0, (t - 0.9) / Math.max(0.2, tTiba - 0.9))));
  const moving = useMemo(() => {
    if (!base) return null;
    // lintasan lurus di peta Mercator sambil menjaga bentuk/luas asli di bola (utara tetap atas, siluet selalu tepat di tengah kamera!)
    let lonK = base.cA.lon + base.dLon * k;
    if (lonK > 180) lonK -= 360;
    if (lonK < -180) lonK += 360;
    const latK = mercLat(base.my0 + (base.my1 - base.my0) * k);
    const bk = basisBola({ lat: latK, lon: lonK });
    const g = poligonUtuh(base.A).map((poly) =>
      poly.map((ring) =>
        ring.map(([lon, lat]) => {
          const ll = toLL(geserBola(unit({ lat, lon }), base.b0, bk));
          let lo = ll.lon;
          while (lo - lonK > 180) lo -= 360;
          while (lo - lonK < -180) lo += 360;
          return [lo, ll.lat];
        }),
      ),
    );
    // cincin yang terbelah antimeridian setelah digeser dibuang dari isi
    const shapes = shapesOf(
      g.filter((poly) => {
        const xs = poly[0].map((p) => p[0]);
        return Math.max(...xs) - Math.min(...xs) < 180;
      }),
      merc,
    );
    // letak bendera & garis tepi ikut bentuk yang sedang digeser (bagian utama saja)
    const inti = intiNegara(base.A).map((poly) =>
      poly.slice(0, 1).map((ring) =>
        ring.map(([lon, lat]) => {
          const ll = toLL(geserBola(unit({ lat, lon }), base.b0, bk));
          let lo = ll.lon;
          while (lo - lonK > 180) lo -= 360;
          while (lo - lonK < -180) lo += 360;
          return [lo, ll.lat];
        }),
      ),
    );
    const kotak = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    const jaga: THREE.Vector3[] = [];
    inti.forEach((p) =>
      p[0].forEach(([lo, la], i) => {
        const [x, y] = merc(lo, la);
        kotak.x0 = Math.min(kotak.x0, x);
        kotak.x1 = Math.max(kotak.x1, x);
        kotak.y0 = Math.min(kotak.y0, y);
        kotak.y1 = Math.max(kotak.y1, y);
        if (i % 9 === 0) jaga.push(new THREE.Vector3(x, 0, -y));
      }),
    );
    const ruas = ruasTepi(inti, (lo, la) => {
      const [x, y] = merc(lo, la);
      return [x, 0.038, -y];
    });
    return { fill: extrude(shapes, 0.036), tengah: { lat: latK, lon: lonK }, kotak, jaga, ruas };
  }, [base, k]);
  const mats = useMemo(() => {
    const warnaA = warna[base?.A.a3 ?? ""] ?? PALET_NEGARA[0];
    const warnaB = warna[base?.B?.a3 ?? "~ke"] ?? PALET_NEGARA[1];
    return {
      // bekas tempat asal: bayangan kuning tipis (benderanya sudah berpindah)
      ghostFill: new THREE.MeshStandardMaterial({
        color: "#ffe600",
        emissive: "#ffe600",
        emissiveIntensity: 0.1,
        transparent: true,
        opacity: 0.2,
        roughness: 0.68,
        depthWrite: false,
      }),
      fill: (base && benderaSiap ? bahanBendera(base.A, { x0: 0, y0: 0, x1: 1, y1: 1 }) : null) ?? bahanNegara3D(warnaA, { emissive: 0.26, roughness: 0.42, polygonOffset: true }),
      bBendera: base?.B && benderaSiap ? bahanBendera(base.B, kotakBentuk(base.B, merc)) : null,
      bFill: new THREE.MeshStandardMaterial({
        color: warnaB,
        emissive: warnaB,
        emissiveIntensity: 0.26,
        transparent: true,
        opacity: 0.48,
        roughness: 0.56,
        depthWrite: false,
      }),
    };
  }, [accent, warna, base, benderaSiap]);
  const shots = useMemo<CamKey[][]>(() => {
    if (!base) return [[{ t: 0, pos: [0, 10, 6], look: [0, 0, 0] }]];
    const cx = (base.a[0] + base.b[0]) / 2;
    const cz = (base.a[1] + base.b[1]) / 2;
    // layar 9:16: jarak agar asal & tujuan (+ siluet) muat lebar/tinggi; kamera hampir tegak lurus
    const d = Math.max(Math.abs(base.a[0] - base.b[0]) * 2.9 + 3.2, Math.abs(base.a[1] - base.b[1]) * 1.6 + 3.5);
    return [
      [
        { t: 0, pos: [cx, d * 0.97, cz + d * 0.22], look: [cx, 0, cz], fov: 36 },
        { t: dur, pos: [cx, d * 0.9, cz + d * 0.2], look: [cx, 0, cz], fov: 36 },
      ],
    ];
  }, [base, dur]);
  // Sutradara (Buku Visual 2026-12-17): kamera MENGIKUTI siluet — awal: negara asal utuh di tengah; selama diseret kamera
  // berpindah halus; akhir: siluet di tujuan + negara/benua tujuan utuh. (Asal & tujuan sekaligus sering tak muat di 9:16.)
  const subjek = useMemo(() => {
    if (!base) return null;
    const ke = (lon: number, lat: number) => {
      const [x, y] = merc(lon, lat);
      return new THREE.Vector3(x, 0.05, -y);
    };
    return titikSubjek(intiNegara(base.A), ke, 260);
  }, [base]);
  const subjekTujuan = useMemo(() => {
    if (!base) return null;
    const ke = (lon: number, lat: number) => {
      const [x, y] = merc(lon, lat);
      return new THREE.Vector3(x, 0.05, -y);
    };
    const geser = intiNegara(base.A).map((poly) => poly.map((ring) => ring.map(([lon, lat]) => {
      const ll = toLL(geserBola(unit({ lat, lon }), base.b0, base.b1));
      let lonU = ll.lon;
      while (lonU - base.tB.lon > 180) lonU -= 360;
      while (lonU - base.tB.lon < -180) lonU += 360;
      return [lonU, ll.lat];
    })));
    const pts = titikSubjek(geser, ke, 220);
    if (base.B) pts.push(...titikSubjek(intiNegara(base.B), ke, 220));
    else {
      // tujuan berupa benua/titik: sekitar titik tujuan ikut dibingkai
      const [bx, by] = merc(base.tB.lon, base.tB.lat);
      pts.push(new THREE.Vector3(bx, 0.05, -by));
    }
    return pts;
  }, [base]);
  const tTibaCam = Math.max(1.6, dur * 0.72);
  const subjekPada = useMemo(() => {
    if (!base) return null;
    return (tt: number) => {
      const kk = ease(Math.min(1, Math.max(0, (tt - 0.9) / Math.max(0.2, tTibaCam - 0.9))));
      let lonK = base.cA.lon + base.dLon * kk;
      if (lonK > 180) lonK -= 360;
      if (lonK < -180) lonK += 360;
      const latK = mercLat(base.my0 + (base.my1 - base.my0) * kk);
      const bk = basisBola({ lat: latK, lon: lonK });
      const pts = base.intiUnit.map((u) => {
        const ll = toLL(geserBola(u, base.b0, bk));
        // cegah lonjakan ±360° antimeridian pada negara sangat lebar (mis. Rusia) agar lintasan kamera 100% mulus kontinu!
        let lonU = ll.lon;
        while (lonU - lonK > 180) lonU -= 360;
        while (lonU - lonK < -180) lonU += 360;
        const [x, y] = merc(lonU, ll.lat);
        return new THREE.Vector3(x, 0.05, -y);
      });
      return pts;
    };
  }, [base, tTibaCam]);
  // lintas benua untuk negara kecil (mis. Inggris → Kalimantan): kamera sedikit menjauh secara sinematik di puncak terbang;
  // untuk negara sangat besar (mis. Rusia), batasi isiTerbang agar bingkai Mercator tidak melebihi batas kutub & bebas lonjakan kamera!
  const jarakTerbang = base ? Math.hypot(base.dLon, base.my1 - base.my0) : 0;
  const lebarAsal = useMemo(() => {
    if (!base) return 10;
    const pts = intiNegara(base.A).flatMap((p) => p[0]);
    const xs = pts.map((p) => merc(p[0], p[1])[0]);
    const ys = pts.map((p) => merc(p[0], p[1])[1]);
    return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  }, [base]);
  const skalaKecil = Math.max(0.06, Math.min(1, 1 - Math.max(0, lebarAsal - 1.6) / 3.2));
  const isiTerbang = Math.min(0.62, 0.24 + Math.max(0, jarakTerbang - 30) * 0.0045) * skalaKecil;
  const arahan = useArahan(subjek, { jenis: "peta", hud: !!params.hud, isiKali: 0.95, batas: BATAS_MERCATOR, subjekPada, isiTerbang, subjekAkhir: base?.B ? subjekTujuan : null, pindahMulai: 0.9, pindahSelesai: tTibaCam });
  const kecualiBatas = useMemo(() => (base ? (base.B ? [base.A, base.B] : [base.A]) : NO_SOROT), [base]);
  if (!base || !moving || !benderaSiap) return null;
  const lift = 0.02 + 0.12 * Math.sin(Math.PI * k);
  if (mats.fill[0].map) aturKotak(mats.fill[0].map, moving.kotak);
  const berbenderaA = punyaBendera(base.A.a3);
  const [mx, my] = merc(moving.tengah.lon, moving.tengah.lat);
  const cB = base.B ? tengahNegara(base.B.g) : base.tB;
  const [bx, by] = merc(cB.lon, cB.lat);
  // tujuan berupa {lat,lon} → nama dari params.namaKe (dulu tampil "[object Object]"); tanpa nama = tanpa label tujuan
  const namaB = base.B ? (base.B.id ?? base.B.n) : params.namaKe ? String(params.namaKe) : typeof params.ke === "string" ? params.ke : typeof params.ke === "object" ? "" : "Afrika";
  const lab = params.label !== false;
  return (
    <GeoPanggung shots={shots} pal={pal} hud={params.hud} dur={dur} floor={-0.006} arahan={arahan} batasLihat={LIHAT_MERCATOR}>
      <PetaSatelit negara={base.negara} sorot={NO_SOROT} kecualiBatas={kecualiBatas} naik={0} accent={accent} proj={merc} mercator />
      {base.bFill ? <mesh geometry={base.bFill} material={mats.bBendera ?? mats.bFill} /> : null}
      {/* label hanya saat negara DIAM: A di asal sebelum digeser & di tujuan setelah mendarat; B sampai A mendarat */}
      {lab && namaB && !mats.bBendera ? <LabelNegara at={[bx, 0.05, -by]} nama={namaB} warna={warna[base.B?.a3 ?? "~ke"]} a3={base.B?.a3 ?? null} k={ramp(t, tTiba * 0.45, tTiba * 0.6) * (1 - ramp(t, tTiba - 0.25, tTiba))} /> : null}
      {lab && !berbenderaA ? <LabelNegara at={[mx, lift + 0.06, -my]} nama={base.A.id ?? base.A.n} warna={warna[base.A.a3]} a3={base.A.a3} k={k <= 0.0001 ? ramp(t, 0.15, 0.45) * (1 - ramp(t, 0.6, 0.85)) : k >= 0.9999 ? ramp(t, tTiba + 0.05, tTiba + 0.4) : 0} /> : null}
      {base.ghostFill ? <mesh geometry={base.ghostFill} material={mats.ghostFill} /> : null}
      <mesh geometry={moving.fill} material={mats.fill} position={[0, 0.025 + 0.12 * Math.sin(Math.PI * k), 0]} castShadow />
      <group position={[0, 0.026 + 0.12 * Math.sin(Math.PI * k), 0]}>
        {berbenderaA ? <GarisTepi ruas={moving.ruas} k={ramp(t, 0.15, 0.9)} /> : null}
        <JagaUtuh id={base.A.a3} titik={moving.jaga} />
      </group>
    </GeoPanggung>
  );
};

// =====================================================================================================
// 3. MANEKIN SEBAGAI SKALA (manekin raksasa di atas peta negara)
// =====================================================================================================
export const ManekinSkala: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const pal = palOf(params.palet);
  const st = useGeoAll(["negara-10m", "sungai-50m", "danau-50m", "kota"], async (d) => {
    const target = wajib(d[0] as Negara[], String(params.negara ?? "Vatikan"));
    return { target, dem: await loadDem(target, SKALA_SPAN) };
  });
  const aksi = (["jalan", "lari", "berdiri", "tunjuk"].includes(String(params.aksi)) ? params.aksi : "jalan") as Aksi;
  // v2.1 (pemilik 2026-12-17): tokoh kecil dibanding negara agar perbandingannya masuk akal (maks. 14 % lebar peta)
  // pemilik 2026-12-22: negara wajib utuh di layar sepanjang adegan → kamera tidak lagi menukik ke tokoh, jadi tokohnya sebesar batas atas
  const tinggi = Math.min(0.14, Math.max(0.12, Number(params.tinggi ?? 0.14)));
  const s = (6 * tinggi) / 1.8;
  const arah = params.arah === "kiri" ? -1 : 1;
  // bendera negara mengisi wilayahnya dulu, lalu tokoh muncul
  const pakaiLabel = params.label !== false;
  const mulai = pakaiLabel ? 1.5 : 0.6;
  const geo = useMemo(() => {
    if (!st) return null;
    const { P, inner: b } = projNegara(st.x.target, 6, SKALA_SPAN);
    const [x0, y0] = P(b.x0, b.y0);
    const [x1, y1] = P(b.x1, b.y1);
    const cx = (x0 + x1) / 2;
    const cz = -(y0 + y1) / 2;
    const jalan = Math.abs(pose(aksi, dur - mulai).frame.P.z) * s;
    const tg = tengahNegara(st.x.target.g);
    const [lx, ly] = P(tg.lon, tg.lat);
    return { cx, cz, W: x1 - x0, H: y1 - y0, jalan, labelAt: [lx, 0.05, -ly] as [number, number, number] };
  }, [st, aksi, dur, s]);
  const benderaSkala = useBendera(st ? [st.x.target.a3] : [], !!st);
  const shots = useMemo<CamKey[][]>(() => {
    if (!st || !geo) return [[{ t: 0, pos: [0, 6, 6], look: [0, 0, 0] }]];
    // v2.1: tokoh kecil → kamera mulai lebar (seluruh negara) lalu mendekat ke tokoh agar tetap terlihat
    const k0 = kameraNegara(st.x.target, "serong", 1.1, -0.15, 0, SKALA_SPAN);
    const k1 = kameraNegara(st.x.target, "serong", 0.55, 0.12, dur, SKALA_SPAN);
    const lift = 6 * tinggi * 0.45;
    // bidik ke arah tokoh berjalan (ujung lintasan), bukan pusat negara
    const fx = geo.cx + (aksi === "jalan" || aksi === "lari" ? arah * geo.jalan * 0.3 : 0);
    const fz = geo.cz + 0.15;
    const geser = (k: CamKey, u: number): CamKey => ({ ...k, pos: [k.pos[0] + (fx - k.look[0]) * u, k.pos[1], k.pos[2] + (fz - k.look[2]) * u] as V3, look: [k.look[0] + (fx - k.look[0]) * u, lift * u, k.look[2] + (fz - k.look[2]) * u] as V3 });
    return [[geser(k0, 0), { ...geser(k1, 1), t: Math.max(1.2, dur * 0.7) }, geser(k1, 1)]];
  }, [st, geo, dur, tinggi, aksi, arah]);
  const subjekMS = useMemo(() => {
    if (!st) return null;
    const { P } = projNegara(st.x.target, 6, SKALA_SPAN);
    return titikSubjek(intiNegara(st.x.target), (lon, lat) => {
      const [x, y] = P(lon, lat);
      return new THREE.Vector3(x, 0.04, -y);
    });
  }, [st]);
  // tokoh ikut dibingkai bersama negaranya (tidak menggantikan bingkai negara)
  const subjekTokoh = useMemo(() => {
    if (!geo) return null;
    const h = 6 * tinggi;
    const half = (aksi === "jalan" || aksi === "lari" ? geo.jalan : h * 0.6) / 2 + h * 0.8;
    const zc = geo.cz + 0.15;
    return [new THREE.Vector3(geo.cx - half, 0, zc - h * 0.6), new THREE.Vector3(geo.cx + half, 0, zc + h * 0.6), new THREE.Vector3(geo.cx, h * 1.1, zc), new THREE.Vector3(geo.cx - half, h, zc), new THREE.Vector3(geo.cx + half, h, zc)];
  }, [geo, tinggi, aksi]);
  const subjekGabung = useMemo(() => (subjekMS ? [...subjekMS, ...(subjekTokoh ?? [])] : null), [subjekMS, subjekTokoh]);
  const arahan = useArahan(subjekGabung, { jenis: "peta", hud: !!params.hud });
  if (!st || !geo || !benderaSkala) return null;
  const f = pose(aksi, t - mulai).frame;
  const yaw = aksi === "jalan" || aksi === "lari" ? (arah > 0 ? Math.PI / 2 : -Math.PI / 2) : 0.35;
  // pusatkan lintasan panggul di tengah negara
  const off = aksi === "jalan" || aksi === "lari" ? (-arah * geo.jalan) / 2 : 0;
  return (
    <GeoPanggung shots={shots} pal={pal} hud={params.hud} dur={dur} floor={-0.004} arahan={arahan} batasLihat={LIHAT_NEGARA}>
      <PetaNegara
        negara={st.d[0] as Negara[]}
        target={st.x.target}
        sungai={st.d[1] as Sungai[]}
        danau={st.d[2] as Danau[]}
        kota={st.d[3] as Kota[]}
        opt={{ relief: Math.min(1, Math.max(0, Number(params.relief ?? 0))), ibukota: false, minSpan: SKALA_SPAN }}
        naik={1}
        accent={PALETTES[pal].accent}
        t={t}
        dem={st.x.dem}
      />
      <group position={[geo.cx + off, 0.02, geo.cz + 0.15]} scale={s * ease(ramp(t, mulai - 0.15, mulai + 0.25))} visible={t >= mulai - 0.15}>
        <TokohUtama at={{ x: 0, z: 0, yaw }} frame={f} />
      </group>
    </GeoPanggung>
  );
};

// =====================================================================================================
// 4. GARIS RUTE BERGERAK & PENGUKUR JARAK PETA PENUH 1 FRAME (globe atau peta dunia)
// =====================================================================================================
/** Standar permanen (pemilik 2026-12-21): adegan jarak (`dim-jarak-peta`) WAJIB membidik penuh titik 0 → akhir dalam 1 frame. */
export const JARAK_BINGKAI_PENUH = true;

export const Rute: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const pal = palOf(params.palet);
  const accent = PALETTES[pal].accent;
  const st = useGeoAll(["negara-50m", "kota"], async () => null);
  const globe = params.tampilan !== "peta";
  const sorotNeg = useMemo(() => {
    if (!st) return NO_SOROT;
    const raw = Array.isArray(params.sorot) ? params.sorot : typeof params.sorot === "string" && params.sorot.trim() ? [params.sorot] : [];
    if (!raw.length) return NO_SOROT;
    const all = st.d[0] as Negara[];
    return raw.map((q) => cariNegara(all, String(q))).filter(Boolean) as Negara[];
  }, [st, params.sorot]);
  const warnaSorot = useWarnaNegara((st?.d[0] ?? []) as Negara[], sorotNeg.map((x) => x.a3), params.warna);
  const nilaiJarak = Number.isFinite(Number(params.nilai)) && Number(params.nilai) > 0 ? Number(params.nilai) : 0;
  const satuanJarak = typeof params.satuan === "string" && params.satuan.trim() ? params.satuan.trim().toUpperCase() : "KM";
  const subJarak = typeof params.subJarak === "string" && params.subJarak.trim() ? params.subJarak.trim() : typeof params.lokasi === "string" && params.lokasi.trim() ? params.lokasi.trim() : "";
  const isModeJarak = Boolean(JARAK_BINGKAI_PENUH && (nilaiJarak > 0 || params.bingkaiPenuh === true || params.andalan === "dim-jarak-peta"));
  const warnaGaris =
    typeof params.warnaGaris === "string" && /^#[0-9a-f]{6}$/i.test(params.warnaGaris.trim())
      ? params.warnaGaris.trim()
      : isModeJarak
        ? WARNA_GARIS_JARAK
        : TITIK;
  const warnaInti = isModeJarak ? "#ffe3e6" : "#e8feff";
  const pts = useMemo(() => {
    if (!st) return [] as LL[];
    const raw = Array.isArray(params.titik) ? params.titik : [];
    // Buku Visual: tanpa titik = peta/globe umum untuk kalimat tanpa nama tempat; 1 titik tidak bermakna
    if (raw.length === 1) throw new Error('templat rute butuh minimal 2 "titik" (atau kosong untuk peta umum)');
    return raw.map((q) => tempat(q, st.d[0] as Negara[], st.d[1] as Kota[]));
  }, [st, params.titik]);
  const R = 2.05;
  const lines = useMemo(() => {
    const out: { pos: number[]; ll: LL[] }[] = [];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const ang = unit(a).angleTo(unit(b));
      const N = 80;
      const ll: LL[] = [];
      const pos: number[] = [];
      for (let j = 0; j <= N; j++) {
        const u = j / N;
        const p = slerpLL(a, b, u);
        ll.push(p);
        const lift = Math.sin(Math.PI * u) * Math.min(0.35, ang * 0.22);
        if (globe) {
          const v = lonLatVec(p.lon, p.lat, R * (1 + lift));
          pos.push(v.x, v.y, v.z);
        } else {
          const [x, z] = worldXZ(p.lon, p.lat);
          pos.push(x, 0.02 + lift * 2.2, z);
        }
      }
      out.push({ pos, ll });
    }
    return out;
  }, [pts, globe]);
  const mid = useMemo(() => (pts.length ? toLL(pts.reduce((v, p) => v.add(unit(p)), new THREE.Vector3())) : { lat: 0, lon: 0 }), [pts]);
  const draw = ramp(t, 0.6, Math.max(1.4, dur * 0.8));
  const shots = useMemo<CamKey[][]>(() => {
    if (globe || pts.length < 2) return [[{ t: 0, pos: [0, 0.6, 14.5], look: [0, 0.1, 0], fov: 32 }, { t: dur, pos: [0, 0.5, 12.8], look: [0, 0.1, 0], fov: 32 }]];
    const xs = pts.map((p) => worldXZ(p.lon, p.lat));
    const x0 = Math.min(...xs.map((p) => p[0]));
    const x1 = Math.max(...xs.map((p) => p[0]));
    const z0 = Math.min(...xs.map((p) => p[1]));
    const z1 = Math.max(...xs.map((p) => p[1]));
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const d = Math.max((x1 - x0) * 2.7, (z1 - z0) * 1.35, 2.5) + 1.2;
    return [[{ t: 0, pos: [cx, d * 0.85, cz + d * 0.55], look: [cx, 0, cz], fov: 36 }, { t: dur, pos: [cx, d * 0.78, cz + d * 0.5], look: [cx, 0, cz], fov: 36 }]];
  }, [globe, pts, dur]);
  const gaya = gayaRute(params.gaya);
  const benihRute = useBenih();
  const namaTitik = useMemo(() => {
    const raw = Array.isArray(params.titik) ? params.titik : [];
    // titik boleh objek {"lat","lon","nama":"Sabang","negara":"Indonesia"} → label nama (+ bendera negara)
    return raw.map((q) => (typeof q === "string" ? q : q && typeof q === "object" && typeof (q as { nama?: unknown }).nama === "string" ? String((q as { nama: string }).nama) : ""));
  }, [params.titik]);
  const a3Titik = useMemo(() => {
    if (!st) return [];
    const raw = Array.isArray(params.titik) ? params.titik : [];
    return raw.map((q, i) => {
      const neg = q && typeof q === "object" ? (q as { negara?: unknown }).negara : undefined;
      const cari = typeof neg === "string" ? neg : namaTitik[i];
      return cari ? (cariNegara(st.d[0] as Negara[], cari)?.a3 ?? null) : null;
    });
  }, [st, namaTitik, params.titik]);
  const benderaSiap = useBendera([...(a3Titik.filter(Boolean) as string[]), ...sorotNeg.map((x) => x.a3)], !!st);
  const subjekRute = useMemo(() => {
    if (globe) return titikBola(R);
    const out: THREE.Vector3[] = [];
    for (const l of lines) for (let j = 0; j < l.pos.length; j += 9) out.push(new THREE.Vector3(l.pos[j], l.pos[j + 1], l.pos[j + 2]));
    // ruang lega untuk pin + label kota awal & akhir agar 100% utuh dalam 1 layar frame (tidak pernah terpotong kiri/kanan!)
    const spanX = out.length ? Math.max(...out.map((p) => p.x)) - Math.min(...out.map((p) => p.x)) : 1;
    const padX = isModeJarak ? Math.max(0.14, Math.min(0.28, spanX * 0.14)) : Math.max(0.08, Math.min(0.15, spanX * 0.11));
    const padZ = isModeJarak ? Math.max(0.12, Math.min(0.22, spanX * 0.14)) : Math.max(0.1, Math.min(0.18, spanX * 0.14));
    for (const p of pts) {
      const [x, z] = worldXZ(p.lon, p.lat);
      out.push(new THREE.Vector3(x, 0.03, z - padZ), new THREE.Vector3(x - padX, 0.03, z), new THREE.Vector3(x + padX, 0.03, z));
    }
    return out.length ? out : kotakUmum(benihRute);
  }, [globe, lines, pts, benihRute, isModeJarak]);
  // PEMISAHAN MODE JARAK vs RUTE PESAWAT (keputusan pemilik 2026-12-21):
  // - Mode JARAK (`dim-jarak-peta` / ada `params.nilai` / `bingkaiPenuh: true`): WAJIB bingkai PENUH 1 frame dari titik 0 sampai titik akhir
  //   sejak detik pertama sampai akhir (kamera meluncur 1 arah super halus, 0% memotong ujung, 0% patah-patah!).
  // - Mode RUTE PESAWAT (`rt-rute-peta` gaya pesawat tanpa `nilai`): tetap melacak pesawat secara mulus kontinu.
  const tSelesaiRute = Math.max(1.4, dur * 0.8);
  const subjekPadaRute = useMemo(() => {
    if (isModeJarak || globe || !lines.length || pts.length < 2) return null;
    const xs = subjekRute.map((p) => p.x);
    const zs = subjekRute.map((p) => p.z);
    const maxSpan = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
    // bila rutenya sangat pendek (< 0.9 unit peta), bingkai utuh saja agar tak terlalu zoom-in
    if (maxSpan < 0.9) return null;
    const rad = Math.max(0.55, Math.min(1.65, maxSpan * 0.36));
    const P3L = (l: { pos: number[] }, j: number) => new THREE.Vector3(l.pos[j * 3], l.pos[j * 3 + 1], l.pos[j * 3 + 2]);
    return (tt: number) => {
      const dNow = ramp(tt, 0.55, tSelesaiRute);
      const nS = lines.length;
      const f = Math.min(nS - 0.0001, Math.max(0, dNow) * nS);
      const li = lines[Math.floor(f)];
      const N = li.pos.length / 3 - 1;
      const jf = (f - Math.floor(f)) * N;
      const j = Math.min(N - 1, Math.floor(jf));
      const a = P3L(li, j);
      const b = P3L(li, j + 1);
      const p = a.clone().lerp(b, jf - j);
      const tan = b.clone().sub(a).setY(0);
      if (tan.lengthSq() > 1e-6) tan.normalize();
      const bidik = p.clone().addScaledVector(tan, rad * 0.25);
      return [
        new THREE.Vector3(bidik.x - rad, 0.03, bidik.z - rad * 0.85),
        new THREE.Vector3(bidik.x + rad, 0.03, bidik.z + rad * 0.85),
        new THREE.Vector3(bidik.x, 0.28, bidik.z),
      ];
    };
  }, [isModeJarak, globe, lines, pts.length, subjekRute, tSelesaiRute]);
  const subjekAwalRute = useMemo(() => (subjekPadaRute ? subjekPadaRute(0) : subjekRute), [subjekPadaRute, subjekRute]);
  const arahan = useArahan(subjekAwalRute, {
    jenis: globe ? "globe" : "peta",
    hud: !!params.hud,
    // mode jarak pakai gerak dorong-lembut 1 arah kontinu agar titik awal → akhir selalu penuh & kamera super mulus!
    gerak: isModeJarak && !globe ? "dorong" : undefined,
    isiKali: globe ? 1 : isModeJarak ? 0.86 : 0.9,
    batas: globe ? undefined : BATAS_DUNIA,
    subjekPada: subjekPadaRute,
    subjekAkhir: subjekPadaRute ? subjekRute : null,
    pindahMulai: 0.45,
    pindahSelesai: Math.min(dur - 0.15, tSelesaiRute + 0.55),
    isiTerbang: 0.12,
  });
  const pelatJarakPos = useMemo<[number, number, number] | null>(() => {
    if (!nilaiJarak || !lines.length) return null;
    const li = lines[Math.floor(lines.length / 2)];
    const midIdx = Math.floor(li.pos.length / 3 / 2);
    const x = li.pos[midIdx * 3];
    const y = li.pos[midIdx * 3 + 1];
    const z = li.pos[midIdx * 3 + 2];
    if (globe) {
      const v = new THREE.Vector3(x, y, z).multiplyScalar(1.03);
      return [v.x, v.y, v.z];
    }
    return [x, y + 0.07, z];
  }, [nilaiJarak, lines, globe]);
  if (!st || !benderaSiap) return null;
  const nSeg = lines.length;
  const P3 = (l: { pos: number[] }, j: number) => new THREE.Vector3(l.pos[j * 3], l.pos[j * 3 + 1], l.pos[j * 3 + 2]);
  const head = (() => {
    if (!nSeg) return null;
    const f = Math.min(nSeg - 0.0001, draw * nSeg);
    const li = lines[Math.floor(f)];
    const N = li.pos.length / 3 - 1;
    const jf = (f - Math.floor(f)) * N;
    const j = Math.min(N - 1, Math.floor(jf));
    const a = P3(li, j);
    const b = P3(li, j + 1);
    const p = a.clone().lerp(b, jf - j);
    return { p, arah: b.clone().sub(a), atas: globe ? p.clone().normalize() : new THREE.Vector3(0, 1, 0) };
  })();
  // label kota berdekatan (Kathmandu–Everest) tidak bertumpuk: sisi dipilih sekali per adegan
  const idxLabel = namaTitik.map((n, i) => (n ? i : -1)).filter((i) => i >= 0 && i < pts.length);
  const sisiKota =
    !globe && arahan && idxLabel.length > 1
      ? susunLabelAdegan(`rute:${JSON.stringify(params.titik)}:${benihRute}`, idxLabel.map((i) => ({ nama: namaTitik[i], a3: a3Titik[i], tinggiPx: 46, di: () => new THREE.Vector3(worldXZ(pts[i].lon, pts[i].lat)[0], 0.03, worldXZ(pts[i].lon, pts[i].lat)[1]) })), arahan as ArahanInti, dur)
      : null;
  const lebar = globe ? 1 : 1.2;
  // pesawat seukuran rute (rute pendek → pesawat kecil), maks. 0,4 satuan peta
  const ukuranPesawat = (() => {
    if (pts.length < 2) return 0.4;
    const xs = pts.map((p) => worldXZ(p.lon, p.lat));
    const span = Math.max(Math.max(...xs.map((p) => p[0])) - Math.min(...xs.map((p) => p[0])), Math.max(...xs.map((p) => p[1])) - Math.min(...xs.map((p) => p[1])));
    return Math.min(0.4, Math.max(0.1, span * 0.11));
  })();
  const routes = (
    <>
      {lines.map((l, i) => {
        const k = Math.min(1, Math.max(0, draw * nSeg - i));
        return (
          <React.Fragment key={i}>
            {gaya === "menyala" ? (
              <>
                <GarisRute pts={l.pos} k={k} color={warnaGaris} width={16 * lebar} opacity={0.3} additive />
                <GarisRute pts={l.pos} k={k} color={warnaInti} width={4.5 * lebar} />
              </>
            ) : isModeJarak ? (
              <>
                {/* Garis pengukur jarak merah putus-putus mengalir (kontras tinggi di laut/hutan/gurun/salju) */}
                <GarisRute pts={l.pos} k={k} color={warnaGaris} width={11 * lebar} opacity={0.26} additive />
                <GarisRute pts={l.pos} k={k} color={warnaGaris} width={5.4 * lebar} opacity={0.98} putus alir={t * (globe ? 0.1 : 0.2)} dash={globe ? 0.036 : 0.068} />
                <GarisRute pts={l.pos} k={k} color={warnaInti} width={1.8 * lebar} opacity={0.82} putus alir={t * (globe ? 0.1 : 0.2)} dash={globe ? 0.036 : 0.068} />
              </>
            ) : (
              <>
                {/* jejak tipis menyala + putus-putus mengalir di atasnya */}
                <GarisRute pts={l.pos} k={k} color={warnaGaris} width={10 * lebar} opacity={0.18} additive />
                <GarisRute pts={l.pos} k={k} color={warnaInti} width={4 * lebar} putus alir={t * (globe ? 0.12 : 0.25)} dash={globe ? 0.035 : 0.07} />
              </>
            )}
          </React.Fragment>
        );
      })}
      {head && draw < 1 && gaya === "pesawat" ? <Pesawat position={head.p} arah={head.arah} atas={head.atas} ukuran={globe ? 0.32 : ukuranPesawat} /> : null}
      {head && draw < 1 && gaya !== "pesawat" ? <TitikPin at={head.p} k={1} t={t} px={16} warna={warnaGaris} /> : null}
      {pts.map((p, i) => {
        const at = globe ? lonLatVec(p.lon, p.lat, R * 1.01) : (() => {
          const [x, z] = worldXZ(p.lon, p.lat);
          return new THREE.Vector3(x, 0.03, z);
        })();
        const onAsli = ramp(draw * nSeg, i - 0.15, i + 0.1);
        // mode jarak: titik 0 (awal) langsung menyala sejak detik awal, titik akhir sudah tampak lokasinya lalu menyala terang saat garis tiba!
        const on = isModeJarak ? (i === 0 ? ramp(t, 0.05, 0.35) : Math.max(0.55 * ramp(t, 0.15, 0.48), onAsli)) : onAsli;
        return (
          <React.Fragment key={`p${i}`}>
            <TitikPin at={at} k={on} t={t + i * 0.35} px={24} warna={warnaGaris} />
            {params.label !== false && namaTitik[i] ? <LabelNegara at={at} nama={namaTitik[i]} warna={warnaGaris} a3={a3Titik[i]} k={on} jangkar={sisiKota?.[idxLabel.indexOf(i)] ?? [0.5, -0.5]} /> : null}
          </React.Fragment>
        );
      })}
      {pelatJarakPos && nilaiJarak > 0 ? (
        <LabelJarak3D at={pelatJarakPos} teks={`↔ ${formatSkala(nilaiJarak, satuanJarak)}`} sub={subJarak} warna={warnaGaris} k={ramp(draw, 0.25, 0.62)} />
      ) : null}
    </>
  );
  return (
    <GeoPanggung shots={shots} pal={pal} hud={params.hud} dur={dur} floor={globe ? -3.2 : -0.005} arahan={arahan} radiusBola={R} batasLihat={globe ? null : LIHAT_DUNIA}>
      {globe ? (
        <GlobeFoto negara={st.d[0] as Negara[]} sorot={sorotNeg} warnaSorot={warnaSorot} label={false} fokus={mid} putar={(t - dur / 2) * 0.02} accent={accent} radius={R} angkat={0} periksa={lines.flatMap((l) => l.ll)}>
          {routes}
        </GlobeFoto>
      ) : (
        <>
          <PetaSatelit negara={st.d[0] as Negara[]} sorot={sorotNeg} warnaSorot={warnaSorot} label={params.label !== false} naik={sorotNeg.length ? ramp(t, 0.25, 1.0) : 0} accent={accent} />
          {routes}
        </>
      )}
    </GeoPanggung>
  );
};

// =====================================================================================================
// 5. PETA WARNA DATA (choropleth + tinggi batang 3D per negara)
// =====================================================================================================
const KD: Proj = (lon, lat) => [lon * 0.036, lat * 0.036];
export const PetaData: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const pal = palOf(params.palet);
  const accent = PALETTES[pal].accent;
  const st = useGeoAll(["negara-50m"], async () => null);
  const globe = params.tampilan === "globe";
  // BUKU VISUAL "dt-batang" (pemilik 2026-12-17): batang 3D tumbuh dari tengah tiap negara (negara sendiri tetap rata berwarna)
  const batang = params.bentuk === "batang" && !globe;
  const benihData = useBenih();
  const tinggi = params.tinggi !== false && !batang;
  const isi = useMemo(() => {
    if (!st) return null;
    const negara = st.d[0] as Negara[];
    const raw = (params.data && typeof params.data === "object" ? params.data : {}) as Record<string, number>;
    const rows = Object.entries(raw)
      .filter(([, v]) => Number.isFinite(Number(v)))
      .map(([q, v]) => ({ x: wajib(negara, q), v: Number(v) }));
    // Buku Visual: data kosong = peta umum (kalimat tanpa nama negara)
    const f = (v: number) => (params.log ? Math.log10(Math.max(1e-9, v)) : v);
    const lo = rows.length ? Math.min(...rows.map((r) => f(r.v))) : 0;
    const hi = rows.length ? Math.max(...rows.map((r) => f(r.v))) : 1;
    const c0 = new THREE.Color("#123447");
    const c1 = new THREE.Color(accent).multiplyScalar(0.8);
    const c2 = new THREE.Color(accent).lerp(new THREE.Color("#ffffff"), 0.25).multiplyScalar(0.9);
    const items = rows
      .map((r) => {
        const u = hi > lo ? (f(r.v) - lo) / (hi - lo) : 1;
        const col = u < 0.7 ? c0.clone().lerp(c1, u / 0.7) : c1.clone().lerp(c2, (u - 0.7) / 0.3);
        return { ...r, u, col: `#${col.getHexString()}` };
      })
      .sort((a, b) => a.u - b.u);
    const warna: Record<string, string> = {};
    for (const it of items) warna[it.x.a3] = it.col;
    // v2.1 (pemilik 2026-12-17): perbandingan = warna berbeda per negara/kelompok + label bendera & nama
    const label: { lon: number; lat: number; nama: string; warna: string; a3: string | null; x: number; z: number }[] = [];
    const kel = params.kelompok && typeof params.kelompok === "object" ? (params.kelompok as Record<string, string[]>) : null;
    const timpa = (params.warna && typeof params.warna === "object" ? params.warna : {}) as Record<string, string>;
    if (kel) {
      Object.entries(kel).forEach(([nama, anggota], gi) => {
        const xs = (Array.isArray(anggota) ? anggota : [anggota]).map((q) => wajib(negara, String(q)));
        const w = /^#[0-9a-f]{6}$/i.test(String(timpa[nama] ?? "")) ? String(timpa[nama]) : PALET_NEGARA[gi % PALET_NEGARA.length];
        for (const x of xs) warna[x.a3] = w;
        // label di negara anggota terbesar (wilayah daratan utama kelompok)
        const utama = xs.slice().sort((a, b) => (rows.find((r) => r.x.a3 === b.a3)?.v ?? 0) - (rows.find((r) => r.x.a3 === a.a3)?.v ?? 0))[0];
        // tengah kelompok = pusat luas tengah-tengah negara anggota (berbobot nilai data/luas)
        const bobot = (x: Negara) => Math.max(1e-6, rows.find((r) => r.x.a3 === x.a3)?.v ?? 1);
        const pusat = toLL(xs.reduce((v, x) => { const c = tengahNegara(x.g); return v.add(unit({ lat: c.lat, lon: c.lon }).multiplyScalar(xs.length > 1 ? bobot(x) : 1)); }, new THREE.Vector3()));
        void utama;
        const [x, z] = worldXZ(pusat.lon, pusat.lat);
        label.push({ lon: pusat.lon, lat: pusat.lat, nama, warna: w, a3: xs.length === 1 ? utama.a3 : null, x, z });
      });
    } else if (rows.length <= PALET_NEGARA.length) {
      rows.forEach((r, i) => {
        const w = /^#[0-9a-f]{6}$/i.test(String(timpa[r.x.id] ?? timpa[r.x.a3] ?? "")) ? String(timpa[r.x.id] ?? timpa[r.x.a3]) : PALET_NEGARA[i];
        warna[r.x.a3] = w;
        const c = tengahNegara(r.x.g);
        const [x, z] = worldXZ(c.lon, c.lat);
        label.push({ lon: c.lon, lat: c.lat, nama: r.x.id ?? r.x.n, warna: w, a3: r.x.a3, x, z });
      });
    }
    for (const it of items) it.col = warna[it.x.a3] ?? it.col;
    const samar = (s: string) => nrm(s);
    const pakaiBendera = kel
      ? Object.entries(kel).flatMap(([nama, anggota]) => {
          const xs = (Array.isArray(anggota) ? anggota : [anggota]).map((q) => wajib(negara, String(q)));
          return xs.length === 1 || xs.every((x) => samar(nama).includes(samar(x.id ?? x.n))) ? xs.map((x) => x.a3) : [];
        })
      : rows.length <= PALET_NEGARA.length
        ? rows.map((r) => r.x.a3)
        : [];
    const labelSisa = label.filter((l) => !(kel ? (kel[l.nama] ?? []) : [l.a3 ?? ""]).every((q) => pakaiBendera.includes(wajib(negara, String(q)).a3)));
    return { negara, items, warna, label, labelSisa, pakaiBendera, sorotBendera: items.filter((it) => pakaiBendera.includes(it.x.a3)).map((it) => it.x), lain: negara.filter((x) => !warna[x.a3]) };
  }, [st, params.data, params.log, params.kelompok, params.warna, accent]);
  const benderaSiap = useBendera(isi ? isi.items.map((it) => it.x.a3) : [], !!isi);
  /** negara satuan (≤ 8) atau kelompok yang namanya hanya daftar negara → diisi bendera, tanpa nama (pemilik 2026-12-22) */
  const berbendera = useMemo(() => new Set(isi?.pakaiBendera ?? []), [isi]);
  const maju = useKemajuan(0.5);
  const bars = useMemo(() => (isi && !globe ? isi.items.map((it) => ({ g: extrude(shapesOf(poligonUtuh(it.x), KD), 1), it })) : []), [isi, globe]);
  /** batang: posisi (tengah negara) + tinggi akhir; nilai terbesar = 1,25 satuan peta (±35° lintang) */
  const tiang = useMemo(() => {
    if (!isi || !batang) return [];
    const maks = Math.max(...isi.items.map((it) => it.v), 1e-9);
    return isi.items.map((it) => {
      const c = tengahNegara(it.x.g);
      const [x, z] = worldXZ(c.lon, c.lat);
      return { it, x, z, h: 0.1 + 1.15 * Math.max(0, it.v) / maks };
    });
  }, [isi, batang]);
  const tiangMat = useMemo(
    () => ({
      geo: new THREE.CylinderGeometry(0.075, 0.075, 1, 28, 1),
      tutup: new THREE.CylinderGeometry(0.088, 0.088, 0.018, 28, 1),
      cincin: new THREE.RingGeometry(0.1, 0.16, 40),
      putih: new THREE.MeshStandardMaterial({ color: "#fff6e8", emissive: "#fff6e8", emissiveIntensity: 0.25, roughness: 0.35 }),
      sinar: new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      warna: Object.fromEntries((isi?.items ?? []).map((it) => [it.x.a3, new THREE.MeshStandardMaterial({ color: it.col, emissive: it.col, emissiveIntensity: 0.28, roughness: 0.4, metalness: 0.05 })])) as Record<string, THREE.MeshStandardMaterial>,
    }),
    [isi],
  );
  const mats = useMemo(() => bars.map((b) => bahanNegara3D(b.it.col, { emissive: 0.28, roughness: 0.44, metalness: 0.06 })), [bars]);
  const fokus = useMemo(() => {
    if (!isi) return null;
    if (params.fokus) return pusatNegara(wajib(isi.negara, String(params.fokus)));
    if (!isi.items.length) return { lat: 15, lon: 15 };
    return toLL(isi.items.reduce((v, it) => v.add(unit({ lat: it.x.ly, lon: it.x.lx }).multiplyScalar(0.3 + it.u)), new THREE.Vector3()));
  }, [isi, params.fokus]);
  const shots = useMemo<CamKey[][]>(() => {
    if (globe || !isi || !fokus || !isi.items.length) return [[{ t: 0, pos: [0, 0.6, 14.5], look: [0, 0.1, 0], fov: 32 }, { t: dur, pos: [0, 0.5, 12.8], look: [0, 0.1, 0], fov: 32 }]];
    const xs = isi.items.map((it) => worldXZ(it.x.lx, it.x.ly));
    const x0 = Math.min(...xs.map((p) => p[0]));
    const x1 = Math.max(...xs.map((p) => p[0]));
    const z0 = Math.min(...xs.map((p) => p[1]));
    const z1 = Math.max(...xs.map((p) => p[1]));
    const [fx, fz] = params.fokus ? worldXZ(fokus.lon, fokus.lat) : [(x0 + x1) / 2, (z0 + z1) / 2];
    const d = Math.min(14, Math.max((x1 - x0) * 2.4, (z1 - z0) * 1.3, 2.6) + 1.5);
    return [[{ t: 0, pos: [fx - 0.4, d * 0.75, fz + d * 0.7], look: [fx, 0, fz], fov: 36 }, { t: dur, pos: [fx + 0.4, d * 0.68, fz + d * 0.62], look: [fx, 0, fz], fov: 36 }]];
  }, [globe, isi, fokus, dur, params.fokus]);
  const subjekData = useMemo(() => {
    if (!isi) return null;
    if (globe) return titikBola(2.05);
    if (!isi.items.length) return params.fokus ? subjekPetaAman([wajib(isi.negara, String(params.fokus))], null) : kotakUmum(benihData);
    // semua negara yang disebut (≤ 8) selalu utuh; data banyak negara → seluruh kelompok (fokus hanya bila > 8 & diisi)
    const xs = isi.items.length > 8 && params.fokus ? [wajib(isi.negara, String(params.fokus))] : isi.items.map((it) => it.x);
    const dasar = subjekPetaAman(xs, params.fokus ? wajib(isi.negara, String(params.fokus)) : xs[0], tinggi ? 0.22 : 0.05);
    // batang: puncak tiap batang (+ label di atasnya) ikut dibingkai utuh
    return batang ? [...dasar, ...tiang.flatMap((b) => [new THREE.Vector3(b.x, b.h + 0.22, b.z), new THREE.Vector3(b.x - 0.12, b.h, b.z), new THREE.Vector3(b.x + 0.12, b.h, b.z)])] : dasar;
  }, [isi, globe, params.fokus, tinggi, batang, tiang, benihData]);
  const arahan = useArahan(subjekData, { jenis: globe ? "globe" : "peta", hud: !!params.hud, batas: globe ? undefined : BATAS_DUNIA });
  if (!st || !isi || !benderaSiap) return null;
  const lab = params.label !== false;
  if (globe)
    return (
      <GeoPanggung shots={shots} pal={pal} hud={params.hud} dur={dur} floor={-3.2} arahan={arahan} radiusBola={2.05}>
        <GlobeFoto negara={isi.negara} sorot={isi.sorotBendera} fokus={fokus} putar={(t - dur / 2) * 0.02} accent={accent} radius={2.05} warna={isi.warna} angkat={0.1} label={false} labelEkstra={lab ? isi.labelSisa : []} muncul={ramp(t, 0.5, 1.1)} periksa={isi.items.flatMap((it) => intiNegara(it.x).flatMap((p) => p[0]).map(([lon, lat]) => ({ lon, lat })))} />
      </GeoPanggung>
    );
  const n = bars.length;
  // label puncak batang anti-tumpuk (bug 10): negara berdekatan → label bertingkat, tetap di atas batangnya sendiri
  // > 5 negara (mis. ASEAN): label lebih kecil + naik/turun bila bertumpuk
  const tinggiLabel = isi.label.length > 5 ? 30 : 46;
  const sisiBatang =
    lab && arahan
      ? susunLabelAdegan(
          `batang:${JSON.stringify(params.data)}:${benihData}`,
          isi.label.map((l) => {
            const b = tiang.find((x) => x.it.x.a3 === l.a3);
            return { nama: l.nama, a3: l.a3, tinggiPx: tinggiLabel, tegak: b ? true : ("tengah" as const), di: () => new THREE.Vector3(l.x, b ? b.h + 0.14 : tinggi ? 0.24 : 0.04, l.z) };
          }),
          arahan as ArahanInti,
          dur,
        )
      : null;
  return (
    <GeoPanggung shots={shots} pal={pal} hud={params.hud} dur={dur} floor={-0.005} arahan={arahan} batasLihat={LIHAT_DUNIA}>
      <PetaSatelit negara={isi.lain} sorot={NO_SOROT} naik={0} accent={accent} />
      {tiang.map((b, i) => {
        // tumbuh berurutan dari nilai terkecil ke terbesar
        const k = ease(ramp(t, 0.5 + (i / Math.max(1, tiang.length)) * Math.max(0.8, dur * 0.4), 1.3 + (i / Math.max(1, tiang.length)) * Math.max(0.8, dur * 0.4)));
        const h = Math.max(0.004, b.h * k);
        return (
          <group key={`b${i}`} position={[b.x, 0, b.z]}>
            <mesh geometry={tiangMat.geo} material={tiangMat.warna[b.it.x.a3]} position={[0, h / 2 + 0.02, 0]} scale={[1, h, 1]} />
            <mesh geometry={tiangMat.tutup} material={tiangMat.putih} position={[0, h + 0.03, 0]} />
            <mesh geometry={tiangMat.cincin} material={tiangMat.sinar} position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={0.8 + 0.4 * Math.sin(t * 3 + i)} />
          </group>
        );
      })}
      {bars.map((b, i) => {
        // naik berurutan dari nilai terkecil ke terbesar
        const k = ease(ramp(t, 0.5 + (i / Math.max(1, n)) * Math.max(0.8, dur * 0.45), 1.2 + (i / Math.max(1, n)) * Math.max(0.8, dur * 0.45)));
        const h = tinggi ? Math.max(0.01, (0.02 + 0.2 * b.it.u) * k) : 0.02;
        if (berbendera.has(b.it.x.a3) && punyaBendera(b.it.x.a3)) return <NegaraBendera key={i} x={b.it.x} geo={b.g} P={KD} tinggi={h} naik={1} skalaGeo={h} bendera={maju.bendera} tepi={maju.tepi} lencana={!batang} />;
        return <mesh key={i} geometry={b.g} material={mats[i]} scale={[1, h, 1]} castShadow />;
      })}
      {lab
        ? isi.label.map((l, i) => {
            const j = batang ? tiang.findIndex((x) => x.it.x.a3 === l.a3) : -1;
            if (j >= 0) {
              // label menempel di puncak batang dan muncul begitu batangnya selesai tumbuh
              const s0 = (j / Math.max(1, tiang.length)) * Math.max(0.8, dur * 0.4);
              const kb = ease(ramp(t, 0.5 + s0, 1.3 + s0));
              return <LabelNegara key={`l${i}`} at={[l.x, tiang[j].h * kb + 0.14, l.z]} nama={l.nama} warna={l.warna} a3={l.a3} k={ramp(t, 1.1 + s0, 1.5 + s0)} jangkar={sisiBatang?.[i]} tinggiPx={tinggiLabel} />;
            }
            if (!isi.labelSisa.includes(l)) return null;
            return <LabelNegara key={`l${i}`} at={[l.x, tinggi ? 0.24 : 0.04, l.z]} nama={l.nama} warna={l.warna} a3={l.a3} k={ramp(t, 0.8 + i * 0.25, 1.3 + i * 0.25)} jangkar={sisiBatang?.[i]} tinggiPx={tinggiLabel} />;
          })
        : null}
    </GeoPanggung>
  );
};
