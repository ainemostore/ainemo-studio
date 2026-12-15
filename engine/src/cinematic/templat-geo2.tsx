/**
 * Templat GEOGRAFI lanjutan (2026-12-15, ide 1–5 disetujui pemilik) — semua lewat scene.json:
 *  1 zoom-angkasa  { "negara": "Jepang", "titik": "Tokyo" | {"lat":35.7,"lon":139.7}, "relief": 0.6, "lamaGlobe": 2.6 }
 *  2 ukuran-asli   { "negara": "Greenland", "ke": "Afrika" | "Brasil" | {"lat":0,"lon":20} }
 *  3 manekin-skala { "negara": "Vatikan", "aksi": "jalan" | "lari" | "berdiri" | "tunjuk", "tinggi": 0.35, "arah": "kanan" }
 *  4 rute          { "titik": ["Jakarta","Tokyo","Sydney"], "tampilan": "globe" | "peta" }
 *  5 peta-data     { "data": {"Indonesia": 278, "Jepang": 125}, "tampilan": "peta" | "globe", "tinggi": true, "log": false }
 * Tanpa teks di layar (aturan pemilik); angka & nama dibacakan narasi. Data peta Natural Earth (domain publik),
 * relief Terrain Tiles AWS (kredit otomatis di paket unggah) untuk zoom-angkasa & manekin-skala.
 */
import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, cancelRender, continueRender, delayRender, interpolate } from "remotion";
import * as THREE from "three";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";
import { LineMaterial as LM } from "three/examples/jsm/lines/LineMaterial.js";
import { useThree } from "@react-three/fiber";
import {
  borderGeo,
  cariNegara,
  extrude,
  flat,
  GlobeNegara,
  load,
  loadDem,
  lonLatVec,
  PetaDunia,
  PetaNegara,
  projNegara,
  shapesOf,
  titikTex,
  worldXZ,
  type Danau,
  type Kota,
  type Negara,
  type Proj,
  type Sungai,
} from "./geo.tsx";
import { ramp } from "./look.ts";
import { TokohUtama } from "./kapsul.tsx";
import { GridWall, useSec, type CamKey, type V3 } from "./stage.tsx";
import { GeoPanggung, palOf, wajib } from "./templat-geo.tsx";
import { pose, type Aksi } from "./templat-manekin.tsx";
import { PALETTES, type CineProps } from "./templates.tsx";

const ease = (x: number) => x * x * (3 - 2 * x);
const NO_SOROT: Negara[] = [];
/** manekin-skala: peta seukuran negara aslinya (sama dengan scripts/lib/geo-data.ts) */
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
    const a0: CamKey = { t: 0, pos: [0, 0.6, 15], look: [0, 0.2, 0], fov: 32 };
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
  if (!st) return null;
  const { target, dem } = st.x;
  const negara50 = st.d[0] as Negara[];
  const g50 = cariNegara(negara50, target.a3) ?? cariNegara(negara50, target.en) ?? target;
  const flash = interpolate(t, [ts - 0.35, ts, ts + 0.45], [0, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const titik = params.titik !== undefined ? tempat(params.titik, st.d[1] as Negara[], st.d[4] as Kota[]) : null;
  return (
    <GeoPanggung shots={shots} pal={pal} floor={t < ts ? -3.2 : -0.004} extra={<AbsoluteFill style={{ background: "radial-gradient(circle at 50% 45%, rgba(255,255,255,0.95), rgba(190,230,255,0.75) 60%, rgba(120,190,255,0.5))", opacity: flash, pointerEvents: "none" }} />}>
      {t < ts ? (
        <GlobeNegara negara={negara50} sorot={[g50]} fokus={{ lon: target.lx, lat: target.ly }} putar={(t - ts) * 0.05} accent={PALETTES[pal].accent} radius={2} angkat={0} />
      ) : (
        <PetaNegara
          negara={st.d[1] as Negara[]}
          target={target}
          sungai={st.d[2] as Sungai[]}
          danau={st.d[3] as Danau[]}
          kota={st.d[4] as Kota[]}
          opt={{ relief: Math.min(1, Math.max(0, Number(params.relief ?? 0.6))) }}
          naik={ramp(t, ts + 0.2, ts + 1.4)}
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
  const l = Math.max(-82, Math.min(82, lat));
  return [lon * MK, (Math.log(Math.tan(Math.PI / 4 + (l * Math.PI) / 360)) * 180) / Math.PI * MK];
};
export const UkuranAsli: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const pal = palOf(params.palet);
  const accent = PALETTES[pal].accent;
  const st = useGeoAll(["negara-50m", "kota"], async () => null);
  const base = useMemo(() => {
    if (!st) return null;
    const negara = st.d[0] as Negara[];
    const A = wajib(negara, String(params.negara ?? "Greenland"));
    const tB = tempat(params.ke ?? "Afrika", negara, st.d[1] as Kota[]);
    const B = typeof params.ke === "string" ? cariNegara(negara, params.ke) : null;
    const land = negara.map((x) => flat(shapesOf(x.g, merc))).filter(Boolean) as THREE.BufferGeometry[];
    const borders = borderGeo(
      negara.map((x) => x.g),
      merc,
      0.004,
    );
    const ghost = borderGeo([A.g], merc, 0.02);
    const bOutline = B ? borderGeo([B.g], merc, 0.02) : null;
    const vA = unit({ lat: A.ly, lon: A.lx });
    const vB = unit(tB);
    const q = new THREE.Quaternion().setFromUnitVectors(vA, vB);
    const [ax, ay] = merc(A.lx, A.ly);
    const [bx, by] = merc(tB.lon, tB.lat);
    return { negara, A, land, borders, ghost, bOutline, q, a: [ax, -ay], b: [bx, -by] };
  }, [st, params.negara, params.ke]);
  const k = ease(ramp(t, 0.9, Math.max(1.6, dur * 0.72)));
  const moving = useMemo(() => {
    if (!base) return null;
    const qk = new THREE.Quaternion().slerp(base.q, k);
    const g = base.A.g.map((poly) =>
      poly.map((ring) =>
        ring.map(([lon, lat]) => {
          const ll = toLL(unit({ lat, lon }).applyQuaternion(qk));
          return [ll.lon, ll.lat];
        }),
      ),
    );
    // cincin yang terbelah antimeridian setelah digeser dibuang dari isi (garis tetap)
    const shapes = shapesOf(
      g.filter((poly) => {
        const xs = poly[0].map((p) => p[0]);
        return Math.max(...xs) - Math.min(...xs) < 180;
      }),
      merc,
    );
    return { fill: extrude(shapes, 0.03), line: borderGeo([g], merc, 0.035) };
  }, [base, k]);
  const mats = useMemo(
    () => ({
      land: new THREE.MeshStandardMaterial({ color: "#2a6a80", map: titikTex(14), roughness: 0.85 }),
      sea: new THREE.MeshStandardMaterial({ color: "#061a30", roughness: 0.35, metalness: 0.4 }),
      border: new THREE.LineBasicMaterial({ color: "#7fd8ff", transparent: true, opacity: 0.45 }),
      ghost: new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.55 }),
      target: new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.85 }),
      fill: new THREE.MeshStandardMaterial({ color: "#ffb547", emissive: "#ff8a1f", emissiveIntensity: 0.18, transparent: true, opacity: 0.9, roughness: 0.5 }),
      line: new THREE.LineBasicMaterial({ color: "#ffffff" }),
    }),
    [accent],
  );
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
  if (!base || !moving) return null;
  return (
    <GeoPanggung shots={shots} pal={pal} floor={-0.006}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} material={mats.sea}>
        <planeGeometry args={[40, 40]} />
      </mesh>
      {base.land.map((g, i) => (
        <mesh key={i} geometry={g} material={mats.land} receiveShadow />
      ))}
      <lineSegments geometry={base.borders} material={mats.border} />
      {base.bOutline ? <lineSegments geometry={base.bOutline} material={mats.target} /> : null}
      <lineSegments geometry={base.ghost} material={mats.ghost} />
      <mesh geometry={moving.fill} material={mats.fill} position={[0, 0.02 + 0.12 * Math.sin(Math.PI * k), 0]} castShadow />
      <lineSegments geometry={moving.line} material={mats.line} position={[0, 0.02 + 0.12 * Math.sin(Math.PI * k), 0]} />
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
  const tinggi = Math.min(0.8, Math.max(0.1, Number(params.tinggi ?? 0.35)));
  const s = (6 * tinggi) / 1.8;
  const arah = params.arah === "kiri" ? -1 : 1;
  const mulai = 0.6;
  const geo = useMemo(() => {
    if (!st) return null;
    const { P, inner: b } = projNegara(st.x.target, 6, SKALA_SPAN);
    const [x0, y0] = P(b.x0, b.y0);
    const [x1, y1] = P(b.x1, b.y1);
    const cx = (x0 + x1) / 2;
    const cz = -(y0 + y1) / 2;
    const jalan = Math.abs(pose(aksi, dur - mulai).frame.P.z) * s;
    return { cx, cz, W: x1 - x0, H: y1 - y0, jalan };
  }, [st, aksi, dur, s]);
  const shots = useMemo<CamKey[][]>(() => {
    if (!st || !geo) return [[{ t: 0, pos: [0, 6, 6], look: [0, 0, 0] }]];
    const k0 = kameraNegara(st.x.target, "serong", 1.15, -0.15, 0, SKALA_SPAN);
    const k1 = kameraNegara(st.x.target, "serong", 1.05, 0.15, dur, SKALA_SPAN);
    const lift = 6 * tinggi * 0.45;
    return [
      [
        { ...k0, look: [k0.look[0], lift, k0.look[2]] as V3 },
        { ...k1, look: [k1.look[0], lift, k1.look[2]] as V3 },
      ],
    ];
  }, [st, geo, dur, tinggi]);
  if (!st || !geo) return null;
  const f = pose(aksi, t - mulai).frame;
  const yaw = aksi === "jalan" || aksi === "lari" ? (arah > 0 ? Math.PI / 2 : -Math.PI / 2) : 0.35;
  // pusatkan lintasan panggul di tengah negara
  const off = aksi === "jalan" || aksi === "lari" ? (-arah * geo.jalan) / 2 : 0;
  return (
    <GeoPanggung shots={shots} pal={pal} floor={-0.004}>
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
      {/* grid ukur tipis di atas peta (tema skala) */}
      <GridWall at={[geo.cx, 0.02, geo.cz]} rot={[-Math.PI / 2, 0, 0]} size={Math.max(geo.W, geo.H) * 3} color={PALETTES[pal].grid} />
      <group position={[geo.cx + off, 0.02, geo.cz + 0.15]} scale={s}>
        <TokohUtama at={{ x: 0, z: 0, yaw }} frame={f} />
      </group>
    </GeoPanggung>
  );
};

// =====================================================================================================
// 4. GARIS RUTE BERGERAK (globe atau peta dunia)
// =====================================================================================================
/** garis tebal yang digambar bertahap: `k` 0..1 = bagian yang sudah tergambar */
const RuteLine: React.FC<{ pts: number[]; k: number; color: string; width: number }> = ({ pts, k, color, width }) => {
  const size = useThree((x) => x.size);
  const obj = useMemo(() => {
    const g = new LineGeometry();
    g.setPositions(pts);
    const m = new LM({ color, linewidth: width, transparent: true, opacity: 0.95, depthWrite: false });
    return new Line2(g, m);
  }, [pts, color, width]);
  const segs = pts.length / 3 - 1;
  (obj.geometry as LineGeometry & { instanceCount: number }).instanceCount = Math.max(0, Math.round(segs * k));
  (obj.material as LM).resolution.set(size.width, size.height);
  return <primitive object={obj} />;
};

export const Rute: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const pal = palOf(params.palet);
  const accent = PALETTES[pal].accent;
  const st = useGeoAll(["negara-50m", "kota"], async () => null);
  const globe = params.tampilan !== "peta";
  const pts = useMemo(() => {
    if (!st) return [] as LL[];
    const raw = Array.isArray(params.titik) ? params.titik : [];
    if (raw.length < 2) throw new Error('templat rute butuh minimal 2 "titik"');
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
    if (globe) return [[{ t: 0, pos: [0, 0.6, 14.5], look: [0, 0.1, 0], fov: 32 }, { t: dur, pos: [0, 0.5, 12.8], look: [0, 0.1, 0], fov: 32 }]];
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
  if (!st) return null;
  const nSeg = lines.length;
  const head = (() => {
    if (!nSeg) return null;
    const f = Math.min(nSeg - 0.0001, draw * nSeg);
    const li = lines[Math.floor(f)];
    const j = Math.round((f - Math.floor(f)) * (li.pos.length / 3 - 1));
    return [li.pos[j * 3], li.pos[j * 3 + 1], li.pos[j * 3 + 2]] as V3;
  })();
  const routes = (
    <>
      {lines.map((l, i) => (
        <RuteLine key={i} pts={l.pos} k={Math.min(1, Math.max(0, draw * nSeg - i))} color={accent} width={4} />
      ))}
      {head && draw < 1 ? (
        <mesh position={head}>
          <sphereGeometry args={[globe ? 0.05 : 0.06, 16, 12]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      ) : null}
      {!globe
        ? pts.map((p, i) => {
            const [x, z] = worldXZ(p.lon, p.lat);
            const on = draw * nSeg >= i - 0.02;
            return on ? (
              <group key={i} position={[x, 0, z]}>
                <mesh position={[0, 0.12, 0]}>
                  <cylinderGeometry args={[0.012, 0.012, 0.24, 8]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
                <mesh position={[0, 0.26, 0]}>
                  <sphereGeometry args={[0.045, 14, 10]} />
                  <meshBasicMaterial color={accent} />
                </mesh>
              </group>
            ) : null;
          })
        : null}
    </>
  );
  return (
    <GeoPanggung shots={shots} pal={pal} floor={globe ? -3.2 : -0.005}>
      {globe ? (
        <GlobeNegara negara={st.d[0] as Negara[]} sorot={NO_SOROT} fokus={mid} putar={(t - dur / 2) * 0.02} titik={pts} accent={accent} radius={R} angkat={0}>
          {routes}
        </GlobeNegara>
      ) : (
        <>
          <PetaDunia negara={st.d[0] as Negara[]} sorot={NO_SOROT} naik={0} accent={accent} />
          {routes}
        </>
      )}
    </GeoPanggung>
  );
};

// =====================================================================================================
// 5. PETA WARNA DATA (choropleth + tinggi batang 3D per negara)
// =====================================================================================================
export const PetaData: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const pal = palOf(params.palet);
  const accent = PALETTES[pal].accent;
  const st = useGeoAll(["negara-50m"], async () => null);
  const globe = params.tampilan === "globe";
  const tinggi = params.tinggi !== false;
  const isi = useMemo(() => {
    if (!st) return null;
    const negara = st.d[0] as Negara[];
    const raw = (params.data && typeof params.data === "object" ? params.data : {}) as Record<string, number>;
    const rows = Object.entries(raw)
      .filter(([, v]) => Number.isFinite(Number(v)))
      .map(([q, v]) => ({ x: wajib(negara, q), v: Number(v) }));
    if (!rows.length) throw new Error('templat peta-data butuh "data": {"Negara": angka, ...}');
    const f = (v: number) => (params.log ? Math.log10(Math.max(1e-9, v)) : v);
    const lo = Math.min(...rows.map((r) => f(r.v)));
    const hi = Math.max(...rows.map((r) => f(r.v)));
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
    return { negara, items, warna, lain: negara.filter((x) => !warna[x.a3]) };
  }, [st, params.data, params.log, accent]);
  const bars = useMemo(() => (isi && !globe ? isi.items.map((it) => ({ g: extrude(shapesOf(it.x.g, (lon, lat) => [lon * 0.036, lat * 0.036]), 1), it })) : []), [isi, globe]);
  const mats = useMemo(() => bars.map((b) => new THREE.MeshStandardMaterial({ color: b.it.col, map: titikTex(14), roughness: 0.85, metalness: 0.05 })), [bars]);
  const fokus = useMemo(() => {
    if (!isi) return null;
    if (params.fokus) {
      const x = wajib(isi.negara, String(params.fokus));
      return { lat: x.ly, lon: x.lx };
    }
    return toLL(isi.items.reduce((v, it) => v.add(unit({ lat: it.x.ly, lon: it.x.lx }).multiplyScalar(0.3 + it.u)), new THREE.Vector3()));
  }, [isi, params.fokus]);
  const shots = useMemo<CamKey[][]>(() => {
    if (globe || !isi || !fokus) return [[{ t: 0, pos: [0, 0.6, 14.5], look: [0, 0.1, 0], fov: 32 }, { t: dur, pos: [0, 0.5, 12.8], look: [0, 0.1, 0], fov: 32 }]];
    const xs = isi.items.map((it) => worldXZ(it.x.lx, it.x.ly));
    const x0 = Math.min(...xs.map((p) => p[0]));
    const x1 = Math.max(...xs.map((p) => p[0]));
    const z0 = Math.min(...xs.map((p) => p[1]));
    const z1 = Math.max(...xs.map((p) => p[1]));
    const [fx, fz] = params.fokus ? worldXZ(fokus.lon, fokus.lat) : [(x0 + x1) / 2, (z0 + z1) / 2];
    const d = Math.min(14, Math.max((x1 - x0) * 2.4, (z1 - z0) * 1.3, 2.6) + 1.5);
    return [[{ t: 0, pos: [fx - 0.4, d * 0.75, fz + d * 0.7], look: [fx, 0, fz], fov: 36 }, { t: dur, pos: [fx + 0.4, d * 0.68, fz + d * 0.62], look: [fx, 0, fz], fov: 36 }]];
  }, [globe, isi, fokus, dur, params.fokus]);
  if (!st || !isi) return null;
  if (globe)
    return (
      <GeoPanggung shots={shots} pal={pal} floor={-3.2}>
        <GlobeNegara negara={isi.negara} sorot={NO_SOROT} fokus={fokus} putar={(t - dur / 2) * 0.05} accent={accent} radius={2.05} warna={isi.warna} angkat={0.1} />
      </GeoPanggung>
    );
  const n = bars.length;
  return (
    <GeoPanggung shots={shots} pal={pal} floor={-0.005}>
      <PetaDunia negara={isi.lain} sorot={NO_SOROT} naik={0} accent={accent} />
      {bars.map((b, i) => {
        // naik berurutan dari nilai terkecil ke terbesar
        const k = ease(ramp(t, 0.5 + (i / Math.max(1, n)) * Math.max(0.8, dur * 0.45), 1.2 + (i / Math.max(1, n)) * Math.max(0.8, dur * 0.45)));
        const h = tinggi ? Math.max(0.01, (0.02 + 0.2 * b.it.u) * k) : 0.02;
        return <mesh key={i} geometry={b.g} material={mats[i]} scale={[1, h, 1]} castShadow />;
      })}
    </GeoPanggung>
  );
};
