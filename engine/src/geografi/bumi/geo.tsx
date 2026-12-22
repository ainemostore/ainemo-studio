/**
 * Paket visual GEOGRAFI (2026-12-15): data Natural Earth (domain publik) di engine/public/geo/.
 *  - <PetaDunia>    peta dunia datar berbatas negara; negara disorot terangkat & menyala
 *  - <GlobeNegara>  bola dunia bertekstur batas negara, otomatis menghadapkan negara fokus ke kamera, pin titik/ibu kota
 *  - <PetaNegara>   satu negara mana pun (1:10m) + relief medan ASLI (Terrain Tiles AWS, kredit wajib di paket unggah),
 *                   sungai & danau asli, ibu kota, negara tetangga redup, laut
 * Nama negara boleh bahasa Indonesia ("Jepang"), Inggris ("Japan"), atau kode ISO-3 ("JPN").
 * Semua dihitung sekali (useMemo) dan dianimasikan dari prop turunan useCurrentFrame; data dimuat dengan delayRender.
 */
import { useThree } from "@react-three/fiber";
import { lookGelap, perdalamWarna } from "../panggung/look-geo.ts";
import React, { useEffect, useMemo, useState } from "react";
import { cancelRender, continueRender, delayRender, staticFile } from "remotion";
import * as THREE from "three";
import { GURUN, rampWarna, satSampler, siangTex, useSiangImg, teksturLaut } from "./citra-bumi.ts";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { bboxOf, cariNegara, DEM_CREDIT, demPath, demTiles, intiNegara, lat2ty, lon2tx, satBox, satPath, satTiles, tengahNegara, viewBox, type Negara } from "./geo-core.ts";
import { daftarkanNama, LabelNegara, pilihTersebar, SebaranIkon, TitikPin, type SebaranOpt } from "../negara/gaya-geo.tsx";
import { GarisTepi, gambarBenderaBola, JagaUtuh, punyaBendera, ruasTepi, titikJaga, useKemajuan } from "../negara/bendera-negara.tsx";
import { ramp } from "../../cinematic/look.ts";

export { bboxOf, cariNegara, DEM_CREDIT, intiNegara, viewBox, type Negara };

// ------------------------------------------------------------------ data
export type Sungai = { n: string; r: number; g: number[][][] };
export type Danau = { n: string; g: number[][][][] };
export type Kota = { n: string; a3: string; cap: boolean; lat: number; lon: number; pop: number };
export type GeoFile = "negara-50m" | "negara-10m" | "sungai-50m" | "danau-50m" | "kota";

const cache = new Map<string, Promise<unknown>>();
export const load = (f: GeoFile) => {
  let p = cache.get(f);
  if (!p) {
    const ambil = async () => {
      let err: unknown = null;
      for (let i = 1; i <= 3; i++) {
        try {
          const r = await fetch(staticFile(`geo/${f}.json`));
          if (!r.ok) throw new Error(`data peta geo/${f}.json belum ada — jalankan: npm run ainemo -- geo-data`);
          const isi = ((await r.json()) as { f: unknown }).f;
          if (f.startsWith("negara")) daftarkanNama(isi as Negara[]);
          return isi;
        } catch (e) {
          err = e;
          if (i < 3) await new Promise((ok) => setTimeout(ok, 250 * i));
        }
      }
      throw err;
    };
    p = ambil().catch((e) => {
      cache.delete(f);
      throw e;
    });
    cache.set(f, p);
  }
  return p;
};
/** memuat beberapa berkas data peta; render ditahan sampai semuanya siap (gagal = error, bukan diam-diam kosong) */
export const useGeo = <T extends GeoFile[]>(...files: T) => {
  const [data, setData] = useState<unknown[] | null>(null);
  const [h] = useState(() => delayRender(`memuat data peta ${files.join(", ")}`, { timeoutInMilliseconds: 120000 }));
  useEffect(() => {
    Promise.all(files.map(load))
      .then((d) => {
        setData(d);
        continueRender(h);
      })
      .catch((e) => cancelRender(e));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return data;
};

// ------------------------------------------------------------------ geometri bidang
export type Proj = (lon: number, lat: number) => [number, number];
export const shapesOf = (g: number[][][][], P: Proj) =>
  g
    .filter((poly) => poly[0]?.length >= 4)
    .map((poly) => {
      const sh = new THREE.Shape(poly[0].map(([x, y]) => new THREE.Vector2(...P(x, y))));
      for (const hole of poly.slice(1)) if (hole.length >= 4) sh.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(...P(x, y)))));
      return sh;
    });
/** bidang datar (x,y peta → x,−z dunia) */
export const flat = (shapes: THREE.Shape[], y = 0) => {
  if (!shapes.length) return null;
  const g = new THREE.ShapeGeometry(shapes, 1);
  g.rotateX(-Math.PI / 2);
  g.translate(0, y, 0);
  return g;
};
export const extrude = (shapes: THREE.Shape[], depth: number) => {
  const g = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: false, curveSegments: 1 });
  g.rotateX(-Math.PI / 2);
  return g;
};
/** Standar visual Geografi 3D permanen (pemilik 2026-12-21): ZERO garis putih melayang pada negara 3D yang diwarnai. */
export const GARIS_PUTIH_NEGARA = false;
/**
 * Material 2-nada untuk poligon negara 3D (`ExtrudeGeometry`):
 * - index 0 (permukaan atas): warna cerah padat bersih
 * - index 1 (dinding samping): ~38% lebih gelap agar volume 3D langsung terbaca tajam TANPA garis putih!
 */
export const bahanNegara3D = (
  warnaHex: string,
  opts: { emissive?: number; roughness?: number; metalness?: number; polygonOffset?: boolean } = {},
): [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial] => {
  // UJI COBA look A: warna jenuh (bukan pastel), emisi rendah agar tidak pudar, dinding lebih gelap → volume tegas
  const gelapA = lookGelap();
  if (gelapA) {
    // rona tetap, tapi jenuh & tidak terlalu terang (lampu peta + ACES membuat warna terang jadi pastel)
    const c = new THREE.Color(perdalamWarna(warnaHex));
    const hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    if (hsl.s > 0.25) c.setHSL(hsl.h, Math.max(hsl.s, 0.82), Math.min(hsl.l, 0.5));
    warnaHex = `#${c.getHexString()}`;
  }
  const e = gelapA ? Math.min(opts.emissive ?? 0.28, 0.1) : (opts.emissive ?? 0.28);
  const r = gelapA ? 0.34 : (opts.roughness ?? 0.42);
  const m = gelapA ? 0.12 : (opts.metalness ?? 0.05);
  const sisi = new THREE.Color(warnaHex).multiplyScalar(gelapA ? 0.42 : 0.62);
  const base: THREE.MeshStandardMaterialParameters = {
    roughness: r,
    metalness: m,
    ...(opts.polygonOffset ? { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 } : {}),
  };
  return [
    new THREE.MeshStandardMaterial({ ...base, color: warnaHex, emissive: warnaHex, emissiveIntensity: e }),
    new THREE.MeshStandardMaterial({ ...base, color: sisi, emissive: sisi, emissiveIntensity: e * 0.45, roughness: Math.min(0.76, r + 0.14) }),
  ];
};
/** garis batas (LineSegments, 1 px) dari cincin poligon */
export const borderGeo = (polys: number[][][][][], P: Proj, y: number, maxJump = 5) => {
  const pts: number[] = [];
  for (const g of polys)
    for (const poly of g)
      for (const ring of poly)
        for (let i = 1; i < ring.length; i++) {
          const [ax, az] = P(ring[i - 1][0], ring[i - 1][1]);
          const [bx, bz] = P(ring[i][0], ring[i][1]);
          if (Math.abs(ax - bx) > maxJump) continue; // lompatan antimeridian
          pts.push(ax, y, -az, bx, y, -bz);
        }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  return g;
};
/** garis tebal (px) yang tetap terbaca di 1080p */
export const ThickLine: React.FC<{ pts: number[]; color: string; width: number; opacity?: number }> = ({ pts, color, width, opacity = 1 }) => {
  const size = useThree((s) => s.size);
  const obj = useMemo(() => {
    const g = new LineGeometry();
    g.setPositions(pts);
    const m = new LineMaterial({ color, linewidth: width, transparent: opacity < 1, opacity, depthWrite: false });
    const l = new Line2(g, m);
    l.computeLineDistances();
    return l;
  }, [pts, color, width, opacity]);
  (obj.material as LineMaterial).resolution.set(size.width, size.height);
  return <primitive object={obj} />;
};

/** pola titik halus ala peta digital untuk daratan datar (agar bidang luas tidak polos) */
let dotTex: THREE.CanvasTexture | null = null;
export const titikTex = (rep: number) => {
  if (!dotTex) {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 64;
    const c = cv.getContext("2d")!;
    c.fillStyle = "#ffffff";
    c.fillRect(0, 0, 64, 64);
    c.fillStyle = "#9fb4cc";
    c.beginPath();
    c.arc(16, 16, 5, 0, Math.PI * 2);
    c.arc(48, 48, 5, 0, Math.PI * 2);
    c.fill();
    dotTex = new THREE.CanvasTexture(cv);
    dotTex.wrapS = dotTex.wrapT = THREE.RepeatWrapping;
    dotTex.colorSpace = THREE.SRGBColorSpace;
  }
  const t = dotTex.clone();
  t.repeat.set(rep, rep);
  t.needsUpdate = true;
  return t;
};

// ------------------------------------------------------------------ PETA DUNIA
export const WORLD_K = 0.036;
export const worldProj: Proj = (lon, lat) => [lon * WORLD_K, lat * WORLD_K];
/** titik dunia (x,z) dari lon/lat pada peta dunia */
export const worldXZ = (lon: number, lat: number): [number, number] => [lon * WORLD_K, -lat * WORLD_K];

export const PetaDunia: React.FC<{ negara: Negara[]; sorot: Negara[]; naik: number; accent: string }> = ({ negara, sorot, naik, accent }) => {
  const set = new Set(sorot.map((x) => x.a3 + x.n));
  const mats = useMemo(
    () => ({
      land: new THREE.MeshStandardMaterial({ color: "#2a6a80", map: titikTex(14), roughness: 0.8, metalness: 0.1 }),
      hi: bahanNegara3D(accent, { emissive: 0.16, roughness: 0.5 }),
      border: new THREE.LineBasicMaterial({ color: "#081726", transparent: true, opacity: 0.28, depthWrite: false }),
      sea: new THREE.MeshStandardMaterial({ color: "#061a30", roughness: 0.35, metalness: 0.4 }),
    }),
    [accent],
  );
  const land = useMemo(() => {
    const gs = negara.filter((x) => !set.has(x.a3 + x.n)).map((x) => flat(shapesOf(x.g, worldProj))).filter(Boolean) as THREE.BufferGeometry[];
    return mergeGeometries(gs.map((g) => g.toNonIndexed()));
  }, [negara, sorot]); // eslint-disable-line react-hooks/exhaustive-deps
  const borders = useMemo(() => borderGeo(negara.filter((x) => !set.has(x.a3 + x.n)).map((x) => x.g), worldProj, 0.004), [negara, sorot]); // eslint-disable-line react-hooks/exhaustive-deps
  const hi = useMemo(() => sorot.map((x) => extrude(shapesOf(x.g, worldProj), 0.05)), [sorot]);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={mats.sea} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[30, 18]} />
      </mesh>
      <mesh geometry={land} material={mats.land} receiveShadow />
      <lineSegments geometry={borders} material={mats.border} />
      {hi.map((g, i) => (
        <mesh key={i} geometry={g} material={mats.hi} scale={[1, Math.max(0.02, naik), 1]} castShadow />
      ))}
    </group>
  );
};

// ------------------------------------------------------------------ GLOBE
/** arah titik lon/lat pada SphereGeometry three (u=0 di lon −180, lon 0 di +x, lon 90 di −z) */
export const lonLatVec = (lon: number, lat: number, r = 1) => {
  const phi = ((lon + 180) * Math.PI) / 180;
  const th = ((90 - lat) * Math.PI) / 180;
  return new THREE.Vector3(-r * Math.cos(phi) * Math.sin(th), r * Math.cos(th), r * Math.sin(phi) * Math.sin(th));
};
const globeTexCache = new Map<string, THREE.CanvasTexture>();
const globeTex = (negara: Negara[], sorot: Negara[], accent: string, warna?: Record<string, string>) => {
  const key = `${accent}|${sorot.map((x) => x.a3 + x.n).join(",")}|${warna ? JSON.stringify(warna) : ""}`;
  const hit = globeTexCache.get(key);
  if (hit) return hit;
  const W = 4096;
  const H = 2048;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#071a33");
  g.addColorStop(0.5, "#0a2748");
  g.addColorStop(1, "#071a33");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // pola titik laut + garis lintang/bujur halus tiap 5° (agar laut tidak polos saat kamera mendekat)
  ctx.fillStyle = "rgba(140,210,255,0.16)";
  for (let y = 4; y < H; y += 12) for (let x = (y / 12) % 2 ? 4 : 10; x < W; x += 12) ctx.fillRect(x, y, 2.4, 2.4);
  ctx.strokeStyle = "rgba(111,211,255,0.07)";
  ctx.lineWidth = 1.5;
  for (let lon = -180; lon <= 180; lon += 5) {
    ctx.beginPath();
    ctx.moveTo(((lon + 180) / 360) * W, 0);
    ctx.lineTo(((lon + 180) / 360) * W, H);
    ctx.stroke();
  }
  for (let lat = -85; lat <= 85; lat += 5) {
    ctx.beginPath();
    ctx.moveTo(0, ((90 - lat) / 180) * H);
    ctx.lineTo(W, ((90 - lat) / 180) * H);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(111,211,255,0.12)";
  ctx.lineWidth = 2;
  for (let lon = -180; lon <= 180; lon += 15) {
    ctx.beginPath();
    ctx.moveTo(((lon + 180) / 360) * W, 0);
    ctx.lineTo(((lon + 180) / 360) * W, H);
    ctx.stroke();
  }
  for (let lat = -75; lat <= 75; lat += 15) {
    ctx.beginPath();
    ctx.moveTo(0, ((90 - lat) / 180) * H);
    ctx.lineTo(W, ((90 - lat) / 180) * H);
    ctx.stroke();
  }
  const X = (lon: number) => ((lon + 180) / 360) * W;
  const Y = (lat: number) => ((90 - lat) / 180) * H;
  const path = (x: Negara) => {
    ctx.beginPath();
    for (const poly of x.g)
      for (const ring of poly)
        ring.forEach(([lon, lat], i) => {
          if (i === 0 || Math.abs(lon - ring[i - 1][0]) > 180) ctx.moveTo(X(lon), Y(lat));
          else ctx.lineTo(X(lon), Y(lat));
        });
  };
  const hiSet = new Set(sorot.map((x) => x.a3 + x.n));
  // pola titik untuk daratan (bidang benua luas tidak polos)
  const pc = document.createElement("canvas");
  pc.width = pc.height = 14;
  const pctx = pc.getContext("2d")!;
  pctx.fillStyle = "rgba(255,255,255,0.13)";
  pctx.fillRect(3, 3, 3, 3);
  pctx.fillRect(10, 10, 3, 3);
  const dots = ctx.createPattern(pc, "repeat")!;
  for (const x of negara) {
    path(x);
    const diwarnai = hiSet.has(x.a3 + x.n) || Boolean(warna?.[x.a3]);
    ctx.fillStyle = warna?.[x.a3] ?? (hiSet.has(x.a3 + x.n) ? accent : warna ? "#1c4656" : "#24647a");
    ctx.fill("evenodd");
    ctx.fillStyle = dots;
    ctx.fill("evenodd");
    // GARIS_PUTIH_NEGARA = false: negara yang diwarnai/disorot 100% bersih tanpa garis putih!
    if (!diwarnai) {
      ctx.strokeStyle = "rgba(8,22,42,0.34)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  globeTexCache.set(key, t);
  return t;
};

export const GlobeNegara: React.FC<{
  negara: Negara[];
  sorot: Negara[];
  fokus: { lon: number; lat: number } | null;
  putar: number;
  titik?: { lon: number; lat: number }[];
  accent: string;
  radius?: number;
  warna?: Record<string, string>;
  /** sudut fokus di atas tengah layar (radian) */
  angkat?: number;
  children?: React.ReactNode;
}> = ({ negara, sorot, fokus, putar, titik = [], accent, radius = 2, warna, angkat = 0.12, children }) => {
  const tex = useMemo(() => globeTex(negara, sorot, accent, warna), [negara, sorot, accent, warna]);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: "#ffffff", emissiveIntensity: 0.35, roughness: 0.6, metalness: 0.1 }), [tex]);
  const atmo = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { c: { value: new THREE.Color(accent) } },
        vertexShader: "varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }",
        fragmentShader: "uniform vec3 c; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.6); gl_FragColor = vec4(c, f*0.9); }",
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.BackSide,
      }),
    [accent],
  );
  const pinMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffffff" }), []);
  const glowMat = useMemo(() => new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }), [accent]);
  // hadapkan negara fokus ke kamera (+z), sedikit miring ke atas agar belahan terlihat
  // putar di sumbu kutub agar bujur fokus menghadap kamera (+z), lalu miringkan sesuai lintang — utara tetap di atas
  const v = fokus ? lonLatVec(fokus.lon, 0) : new THREE.Vector3(0, 0, 1);
  const yaw = -Math.atan2(v.x, v.z) + putar;
  const tilt = fokus ? (fokus.lat * Math.PI) / 180 - angkat : 0.25;
  const rot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), tilt).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw));
  return (
    <group quaternion={rot}>
      <mesh material={mat} castShadow>
        <sphereGeometry args={[radius, 128, 96]} />
      </mesh>
      {titik.map((p, i) => {
        const v = lonLatVec(p.lon, p.lat, radius);
        const n = v.clone().normalize();
        const qq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
        return (
          <group key={i} position={v} quaternion={qq}>
            <mesh material={pinMat} position={[0, radius * 0.045, 0]}>
              <cylinderGeometry args={[radius * 0.006, radius * 0.006, radius * 0.09, 8]} />
            </mesh>
            <mesh material={glowMat} position={[0, radius * 0.095, 0]}>
              <sphereGeometry args={[radius * 0.018, 14, 10]} />
            </mesh>
          </group>
        );
      })}
      {children}
      <mesh material={atmo} scale={1.12}>
        <sphereGeometry args={[radius, 64, 48]} />
      </mesh>
    </group>
  );
};

// ------------------------------------------------------------------ PETA NEGARA + RELIEF ASLI
export type PetaNegaraOpt = { relief?: number; sungai?: boolean; danau?: boolean; tetangga?: boolean; ibukota?: boolean; ukuran?: number; minSpan?: number };
/** proyeksi lokal ekuirektangular berpusat di kotak tampilan, skala agar sisi terpanjang negara = `ukuran` satuan */
export const projNegara = (x: Negara, ukuran = 6, minSpan?: number) => {
  const { inner, view } = viewBox(x, minSpan);
  const lat0 = (inner.y0 + inner.y1) / 2;
  const lon0 = (inner.x0 + inner.x1) / 2;
  const cl = Math.cos((lat0 * Math.PI) / 180);
  const k = ukuran / Math.max((inner.x1 - inner.x0) * cl, inner.y1 - inner.y0);
  const P: Proj = (lon, lat) => [(lon - lon0) * cl * k, (lat - lat0) * k];
  const inv = (px: number, py: number): [number, number] => [lon0 + px / (cl * k), lat0 + py / k];
  return { P, inv, inner, view, k, lon0, lat0, cl };
};

/** mosaik citra Sentinel-2 cloudless 2016 (Web Mercator) yang menutup kotak sekitar negara */
export type SatMosaik = { cv: HTMLCanvasElement; z: number; tx0: number; ty0: number; nx: number; ny: number };
export type Dem = { z: number; tx0: number; ty0: number; w: number; h: number; px: Uint8ClampedArray; sat?: SatMosaik };
const muatUbin = (ctx: CanvasRenderingContext2D, src: string, x: number, y: number, fallback: "dem" | "transparan") =>
  new Promise<void>((ok) => {
    let n = 0;
    const coba = () => {
      n++;
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, x, y);
        ok();
      };
      img.onerror = () => {
        if (n < 3) setTimeout(coba, 200 * n);
        else {
          if (fallback === "dem") {
            // Terrarium 0 m (R=128, G=0, B=0) agar peta negara tetap tampil mulus tanpa crash bila 1 tile gagal
            ctx.fillStyle = "rgb(128,0,0)";
            ctx.fillRect(x, y, 256, 256);
          }
          // untuk satelit Sentinel-2: biarkan transparan sehingga otomatis menyatu ke citra Blue Marble NASA lokal di bawahnya
          ok();
        }
      };
      img.src = n === 1 ? src : `${src}${src.includes("?") ? "&" : "?"}r=${n}`;
    };
    coba();
  });
/**
 * gambar ketinggian (Terrarium) + citra satelit Sentinel-2 cloudless 2016 yang menutup kotak tampilan negara — dimuat
 * bersama data peta (satu delayRender)
 */
export const loadDem = (target: Negara, minSpan?: number): Promise<Dem> => {
  const vb = viewBox(target, minSpan).view;
  const t = demTiles(vb);
  const cv = document.createElement("canvas");
  cv.width = (t.tx1 - t.tx0 + 1) * 256;
  cv.height = (t.ty1 - t.ty0 + 1) * 256;
  const ctx = cv.getContext("2d", { willReadFrequently: true })!;
  const jobs: Promise<void>[] = [];
  for (let x = t.tx0; x <= t.tx1; x++)
    for (let y = t.ty0; y <= t.ty1; y++) {
      const wx = ((x % 2 ** t.z) + 2 ** t.z) % 2 ** t.z;
      jobs.push(muatUbin(ctx, staticFile(demPath(t.z, wx, y)), (x - t.tx0) * 256, (y - t.ty0) * 256, "dem"));
    }
  // citra satelit detail (keputusan pemilik 2026-12-17: Sentinel-2 cloudless 2016, gratis komersial, CC BY 4.0)
  const st = satTiles(satBox(vb));
  const scv = document.createElement("canvas");
  scv.width = (st.tx1 - st.tx0 + 1) * 256;
  scv.height = (st.ty1 - st.ty0 + 1) * 256;
  const sctx = scv.getContext("2d")!;
  for (let x = st.tx0; x <= st.tx1; x++)
    for (let y = st.ty0; y <= st.ty1; y++) {
      const wx = ((x % 2 ** st.z) + 2 ** st.z) % 2 ** st.z;
      jobs.push(muatUbin(sctx, staticFile(satPath(st.z, wx, y)), (x - st.tx0) * 256, (y - st.ty0) * 256, "transparan"));
    }
  return Promise.all(jobs).then(() => {
    // tepi mosaik memudar ke transparan → menyatu dengan citra NASA di bawahnya (tanpa garis/coretan di tepi)
    const fx = Math.round(scv.width * 0.06);
    const fy = Math.round(scv.height * 0.06);
    sctx.globalCompositeOperation = "destination-out";
    const pudar = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number) => {
      const g = sctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, "rgba(0,0,0,1)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      sctx.fillStyle = g;
      sctx.fillRect(rx, ry, rw, rh);
    };
    pudar(0, 0, fx, 0, 0, 0, fx, scv.height);
    pudar(scv.width, 0, scv.width - fx, 0, scv.width - fx, 0, fx, scv.height);
    pudar(0, 0, 0, fy, 0, 0, scv.width, fy);
    pudar(0, scv.height, 0, scv.height - fy, 0, scv.height - fy, scv.width, fy);
    sctx.globalCompositeOperation = "source-over";
    return {
    z: t.z,
    tx0: t.tx0,
    ty0: t.ty0,
    w: cv.width,
    h: cv.height,
    px: ctx.getImageData(0, 0, cv.width, cv.height).data,
    sat: { cv: scv, z: st.z, tx0: st.tx0, ty0: st.ty0, nx: st.tx1 - st.tx0 + 1, ny: st.ty1 - st.ty0 + 1 },
    };
  });
};
/** UV lon/lat → mosaik satelit (CanvasTexture flipY: v = 1 di atas) */
const uvSat = (m: SatMosaik, lon: number, lat: number): [number, number] => [(lon2tx(lon, m.z) - m.tx0) / m.nx, 1 - (lat2ty(lat, m.z) - m.ty0) / m.ny];


export const PetaNegara: React.FC<{
  negara: Negara[];
  target: Negara;
  sungai?: Sungai[];
  danau?: Danau[];
  kota?: Kota[];
  opt?: PetaNegaraOpt;
  naik: number;
  accent: string;
  t: number;
  dem: Dem;
  /** pin tambahan (mis. kota tujuan zoom) */
  titikEkstra?: { lat: number; lon: number } | null;
  /** Geografi v2.1: warna negara sasaran (garis pantai & label), label bendera + nama, sebaran ikon */
  warna?: string;
  label?: boolean;
  sebaran?: Required<SebaranOpt> | null;
  /** label pengganti: nama kerajaan (tanpa bendera negara modern) atau nama negara + masa */
  labelLain?: { nama: string; bendera: boolean };
  /** detik bendera mulai memudar masuk (zoom-angkasa: setelah menukik) */
  mulaiBendera?: number;
}> = ({ negara, target, sungai = [], danau = [], kota = [], opt = {}, naik, accent, t, dem, titikEkstra = null, warna, label = false, sebaran = null, labelLain, mulaiBendera = 0.9 }) => {
  const wn = warna ?? accent;
  const { relief = 0.6, tetangga = true, ibukota = true, ukuran = 6 } = opt;
  // Geografi v2 (2026-12-17): warna relief gurun emas + citra satelit
  const siang = useSiangImg();
  const berbendera = punyaBendera(target.a3) && !(labelLain && !labelLain.bendera);
  const maju = useKemajuan(mulaiBendera);
  const showRiver = opt.sungai !== false;
  const showLake = opt.danau !== false;
  const geo = useMemo(() => {
    if (!dem || !siang) return null;
    const { P, inv, view, k } = projNegara(target, ukuran, opt.minSpan);
    const sat = satSampler(siang, view);
    const [ax, ay] = P(view.x0, view.y0);
    const [bx, by] = P(view.x1, view.y1);
    const W = bx - ax;
    const H = by - ay;
    const inV = (g: number[][][][], f = 1) => {
      const q = bboxOf(g);
      const mx = (view.x1 - view.x0) * (f - 1);
      const my = (view.y1 - view.y0) * (f - 1);
      return !(q.x1 < view.x0 - mx || q.x0 > view.x1 + mx || q.y1 < view.y0 - my || q.y0 > view.y1 + my);
    };
    const others = tetangga ? negara.filter((x) => x.a3 !== target.a3 && inV(x.g, 2.5)) : [];
    // topeng darat: R = negara sasaran, G = negara lain
    const RES = 1024;
    const cw = W >= H ? RES : Math.round((RES * W) / H);
    const ch = W >= H ? Math.round((RES * H) / W) : RES;
    const cv = document.createElement("canvas");
    cv.width = cw;
    cv.height = ch;
    const ctx = cv.getContext("2d", { willReadFrequently: true })!;
    const toPx = (lon: number, lat: number): [number, number] => {
      const [x, y] = P(lon, lat);
      return [((x - ax) / W) * cw, ch - ((y - ay) / H) * ch];
    };
    const fillG = (g: number[][][][]) => {
      ctx.beginPath();
      for (const poly of g)
        for (const ring of poly)
          ring.forEach(([lon, lat], i) => {
            const [px, py] = toPx(lon, lat);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
      ctx.fill("evenodd");
    };
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = "#00ff00";
    for (const x of others) if (inV(x.g)) fillG(x.g);
    ctx.fillStyle = "#ff0000";
    fillG(target.g);
    const mask = ctx.getImageData(0, 0, cw, ch).data;
    const maskAt = (u: number, v: number, c: number) => mask[(Math.min(ch - 1, Math.max(0, Math.round(v * (ch - 1)))) * cw + Math.min(cw - 1, Math.max(0, Math.round(u * (cw - 1))))) * 4 + c] > 127;
    // ketinggian asli (meter) dari tile Terrarium, bilinear
    const elev = (lon: number, lat: number) => {
      const fx = (lon2tx(lon, dem.z) - dem.tx0) * 256;
      const fy = (lat2ty(lat, dem.z) - dem.ty0) * 256;
      const x0 = Math.max(0, Math.min(dem.w - 2, Math.floor(fx)));
      const y0 = Math.max(0, Math.min(dem.h - 2, Math.floor(fy)));
      const dx = Math.min(1, Math.max(0, fx - x0));
      const dy = Math.min(1, Math.max(0, fy - y0));
      const e = (x: number, y: number) => {
        const i = (y * dem.w + x) * 4;
        return dem.px[i] * 256 + dem.px[i + 1] + dem.px[i + 2] / 256 - 32768;
      };
      return (e(x0, y0) * (1 - dx) + e(x0 + 1, y0) * dx) * (1 - dy) + (e(x0, y0 + 1) * (1 - dx) + e(x0 + 1, y0 + 1) * dx) * dy;
    };
    const SX = W >= H ? 360 : Math.round((360 * W) / H);
    const SZ = W >= H ? Math.round((360 * H) / W) : 360;
    const plane = new THREE.PlaneGeometry(W, H, SX, SZ);
    plane.rotateX(-Math.PI / 2);
    plane.translate(ax + W / 2, 0, -(ay + H / 2));
    const pos = plane.attributes.position as THREE.BufferAttribute;
    const meters = new Float32Array(pos.count);
    const kind = new Uint8Array(pos.count); // 0 laut, 1 sasaran, 2 tetangga
    let maxT = 1;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const u = (x - ax) / W;
      const v = 1 - (-z - ay) / H;
      const [lon, lat] = inv(x, -z);
      kind[i] = maskAt(u, v, 0) ? 1 : maskAt(u, v, 1) ? 2 : 0;
      meters[i] = Math.max(0, elev(lon, lat));
      if (kind[i] === 1) maxT = Math.max(maxT, meters[i]);
    }
    // skala tegak: dilebihkan (6×–50×) agar relief terbaca, dibatasi supaya puncak tertinggi ≤ 13 % lebar peta
    // relief 0 = peta datar (mis. manekin-skala di negara mungil, tempat ketinggian tidak bermakna)
    const ex = relief <= 0.001 ? 0 : Math.min(6 + 44 * relief, (0.13 * Math.max(W, H)) / ((maxT * k) / 111000));
    const vs = (k / 111000) * ex;
    const col = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    const sc = new THREE.Color();
    const heights = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      // v2.1 (2026-12-17): hanya negara sasaran yang berelief; laut & tetangga tidak ikut di mesh relief (tanpa "kotak")
      const h = kind[i] === 1 ? 0.006 + meters[i] * vs : -0.012;
      heights[i] = h;
      pos.setY(i, h);
    }
    // warna: palet gurun emas + citra satelit, oklusi lereng dari kelengkungan; tetangga lebih gelap & redup
    for (let iz = 0; iz <= SZ; iz++)
      for (let ix = 0; ix <= SX; ix++) {
        const i = iz * (SX + 1) + ix;
        const [lon, lat] = inv(pos.getX(i), -pos.getZ(i));
        rampWarna(GURUN, meters[i], c);
        if (dem.sat) c.lerp(sc.setRGB(1, 1, 1), 0.72); // detail dari tekstur Sentinel-2; rona emas tipis tetap
        else c.lerp(sat(lon, lat, sc).multiplyScalar(1.1), 0.45);
        const hh = (jx: number, jz: number) => heights[Math.min(SZ, Math.max(0, jz)) * (SX + 1) + Math.min(SX, Math.max(0, jx))];
        const lap = (hh(ix - 2, iz) + hh(ix + 2, iz) + hh(ix, iz - 2) + hh(ix, iz + 2)) / 4 - heights[i];
        c.multiplyScalar(Math.min(1.15, Math.max(0.72, 1 - lap * 140)));
        if (kind[i] === 2) {
          const l = c.r * 0.3 + c.g * 0.55 + c.b * 0.15;
          c.lerp(sc.setRGB(l, l, l), 0.25).multiplyScalar(0.66);
        } else if (kind[i] === 0) c.set("#0b2048");
        col[i * 3] = c.r;
        col[i * 3 + 1] = c.g;
        col[i * 3 + 2] = c.b;
      }
    plane.setAttribute("color", new THREE.BufferAttribute(col, 3));
    let satTex: THREE.CanvasTexture | null = null;
    if (dem.sat) {
      const m = dem.sat;
      const uvp = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        const [lon, lat] = inv(pos.getX(i), -pos.getZ(i));
        const [u, v] = uvSat(m, lon, lat);
        uvp[i * 2] = u;
        uvp[i * 2 + 1] = v;
      }
      plane.setAttribute("uv", new THREE.BufferAttribute(uvp, 2));
      satTex = new THREE.CanvasTexture(m.cv);
      satTex.colorSpace = THREE.SRGBColorSpace;
      satTex.anisotropy = 8;
      satTex.wrapS = satTex.wrapT = THREE.ClampToEdgeWrapping;
    }
    // buang segitiga yang tidak menyentuh negara sasaran: laut & tetangga digambar oleh bidang laut + citra satelit datar
    {
      const idx = plane.index!.array;
      const keep: number[] = [];
      for (let j = 0; j < idx.length; j += 3) if (kind[idx[j]] === 1 || kind[idx[j + 1]] === 1 || kind[idx[j + 2]] === 1) keep.push(idx[j], idx[j + 1], idx[j + 2]);
      plane.setIndex(keep);
    }
    plane.computeVertexNormals();
    const hAt = (x: number, z: number) => {
      const ix = Math.min(SX, Math.max(0, Math.round(((x - ax) / W) * SX)));
      const iz = Math.min(SZ, Math.max(0, Math.round(((z + ay + H) / H) * SZ)));
      return Math.max(0, heights[iz * (SX + 1) + ix] ?? 0);
    };
    /** garis di atas permukaan, dipotong menjadi beberapa ruas bila keluar kotak tampilan */
    const line = (ring: number[][], lift: number) => {
      const segs: number[][] = [];
      let cur: number[] = [];
      for (const [lon, lat] of ring) {
        const [px, py] = P(lon, lat);
        if (px < ax || px > ax + W || py < ay || py > ay + H) {
          if (cur.length >= 6) segs.push(cur);
          cur = [];
          continue;
        }
        cur.push(px, hAt(px, -py) + lift, -py);
      }
      if (cur.length >= 6) segs.push(cur);
      return segs;
    };
    const riverLines = showRiver ? sungai.flatMap((r) => r.g.flatMap((l) => line(l, 0.012))) : [];
    const coast = target.g.flatMap((poly) => poly.flatMap((r) => line(r, 0.01)));
    const lakes = showLake ? (danau.filter((d) => inV(d.g)).map((d) => flat(shapesOf(d.g, P), 0.01)).filter(Boolean) as THREE.BufferGeometry[]) : [];
    // daratan sekitar di luar kotak relief (datar) agar tidak tampak "kotak di tengah laut"
    const ctxShapes = others.flatMap((x) => shapesOf(x.g, P));
    const around = ctxShapes.length ? flat(ctxShapes, -0.003) : null;
    // daratan sekitar dibungkus citra satelit (UV = lon/lat) agar menyatu dengan relief, tanpa sambungan polos
    if (around) {
      const ap = around.attributes.position as THREE.BufferAttribute;
      const uv = new Float32Array(ap.count * 2);
      for (let i = 0; i < ap.count; i++) {
        const [lon, lat] = inv(ap.getX(i), -ap.getZ(i));
        uv[i * 2] = (lon + 180) / 360;
        uv[i * 2 + 1] = (lat + 90) / 180;
      }
      around.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    }
    // lapisan Sentinel-2 di atas daratan sekitar (tepi mosaik memudar ke citra NASA)
    let aroundSat: THREE.BufferGeometry | null = null;
    if (around && dem.sat) {
      aroundSat = around.clone();
      aroundSat.translate(0, 0.0025, 0);
      const ap = aroundSat.attributes.position as THREE.BufferAttribute;
      const uv = new Float32Array(ap.count * 2);
      for (let i = 0; i < ap.count; i++) {
        const [lon, lat] = inv(ap.getX(i), -ap.getZ(i));
        const [u, v] = uvSat(dem.sat, lon, lat);
        uv[i * 2] = u;
        uv[i * 2 + 1] = v;
      }
      aroundSat.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    }
    // lapisan bendera di atas relief (pemilik 2026-12-22): UV = kotak tampilan, terpotong rapi mengikuti batas negara
    let lapis: THREE.BufferGeometry | null = null;
    let lapisTex: THREE.CanvasTexture | null = null;
    if (berbendera) {
      lapis = plane.clone();
      const uv = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        uv[i * 2] = (pos.getX(i) - ax) / W;
        uv[i * 2 + 1] = (-pos.getZ(i) - ay) / H;
      }
      lapis.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      const lcv = document.createElement("canvas");
      lcv.width = W >= H ? 2048 : Math.round((2048 * W) / H);
      lcv.height = W >= H ? Math.round((2048 * H) / W) : 2048;
      // kanvas bola berukuran dunia digeser sehingga kotak tampilan mengisi kanvas
      const sx = lcv.width / (view.x1 - view.x0);
      const sy = lcv.height / (view.y1 - view.y0);
      const lc = lcv.getContext("2d")!;
      lc.translate(-(view.x0 + 180) * sx, -(90 - view.y1) * sy);
      gambarBenderaBola(lc, target, 360 * sx, 180 * sy);
      lapisTex = new THREE.CanvasTexture(lcv);
      lapisTex.colorSpace = THREE.SRGBColorSpace;
      lapisTex.anisotropy = 8;
    }
    const keLokal = (lo: number, la: number): [number, number, number] => {
      const [px, py] = P(lo, la);
      return [px, hAt(px, -py) + 0.012, -py];
    };
    const tepi = berbendera ? ruasTepi(target.g, keLokal, 60) : null;
    const jaga = titikJaga(target, keLokal);
    const caps = [...(ibukota ? kota.filter((q) => q.cap && q.a3 === target.a3).map((q) => P(q.lon, q.lat)) : []), ...(titikEkstra ? [P(titikEkstra.lon, titikEkstra.lat)] : [])];
    const aroundBorders = borderGeo(others.map((x) => x.g), P, 0.003, 1e9);
    // kandidat titik sebaran: verteks daratan negara sasaran
    const kand: [number, number, number][] = [];
    for (let i = 0; i < pos.count; i += 3) if (kind[i] === 1) kand.push([pos.getX(i), heights[i], pos.getZ(i)]);
    const tg = tengahNegara(target.g);
    const [lx, ly] = P(tg.lon, tg.lat);
    return { plane, riverLines, coast, lakes, around, aroundBorders, caps, W, H, cx: ax + W / 2, cz: -(ay + H / 2), hAt, kand, labelAt: [lx, -ly] as [number, number], satTex, aroundSat, lapis, lapisTex, tepi, jaga };
  }, [dem, siang, negara, target, sungai, danau, kota, relief, showRiver, showLake, ibukota, ukuran, tetangga, titikEkstra?.lat, titikEkstra?.lon, opt.minSpan, berbendera]);

  const mats = useMemo(
    () => ({
      // citra Sentinel-2 hutan tropis gelap → diangkat (warna material > 1) agar daratan terbaca cerah seperti peta modern
      terrain: teksturLaut(new THREE.MeshStandardMaterial({ vertexColors: true, map: geo?.satTex ?? null, color: new THREE.Color().setScalar(geo?.satTex ? 2.6 : 1), roughness: 0.88, metalness: 0.02 }), { skala: 4 }),
      around: teksturLaut(new THREE.MeshStandardMaterial({ map: siang ? siangTex(siang) : null, color: "#9a8f80", roughness: 0.95 }), { skala: 4 }),
      aroundSat: new THREE.MeshStandardMaterial({ map: geo?.satTex ?? null, color: new THREE.Color().setScalar(1.5), roughness: 0.95, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      sea: teksturLaut(new THREE.MeshStandardMaterial({ color: "#0d2a5a", emissive: "#061a3d", emissiveIntensity: 0.6, roughness: 0.35, metalness: 0.1 }), { paksa: true, skala: 4, cerah: 0.8 }),
      lapis: new THREE.MeshStandardMaterial({ map: geo?.lapisTex ?? null, roughness: 0.9, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      lake: new THREE.MeshStandardMaterial({ color: "#0e3b4a", roughness: 0.12, metalness: 0.2 }),
      border: new THREE.LineBasicMaterial({ color: "#081726", transparent: true, opacity: 0.22, depthWrite: false }),
    }),
    [accent, ukuran, siang, geo],
  );
  const sebar = useMemo(() => {
    if (!geo || !sebaran) return [];
    const ox = sebaran.dari === "timur" ? -1 : sebaran.dari === "barat" ? 1 : 0;
    const oz = sebaran.dari === "utara" ? 1 : sebaran.dari === "selatan" ? -1 : 0;
    return pilihTersebar(geo.kand, sebaran.jumlah, (p) => (ox || oz ? p[0] * ox + p[2] * oz : (p[0] - geo.labelAt[0]) ** 2 + (p[2] - geo.labelAt[1]) ** 2));
  }, [geo, sebaran?.jumlah, sebaran?.dari]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!geo) return null;
  mats.lapis.opacity = 0.8 * maju.bendera;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[geo.cx, -0.008, geo.cz]} material={mats.sea} receiveShadow>
        <planeGeometry args={[geo.W * 6, geo.H * 6]} />
      </mesh>
      {geo.around ? <mesh geometry={geo.around} material={mats.around} receiveShadow /> : null}
      {geo.aroundSat ? <mesh geometry={geo.aroundSat} material={mats.aroundSat} renderOrder={1} /> : null}
      <lineSegments geometry={geo.aroundBorders} material={mats.border} />
      <group scale={[1, Math.max(0.02, naik), 1]}>
        <mesh geometry={geo.plane} material={mats.terrain} castShadow receiveShadow />
        {geo.lakes.map((g, i) => (
          <mesh key={i} geometry={g} material={mats.lake} />
        ))}
        {naik > 0.6 ? geo.riverLines.map((p, i) => <ThickLine key={`r${i}`} pts={p} color="#4fb8ff" width={2.2} />) : null}
        {geo.lapis ? <mesh geometry={geo.lapis} material={mats.lapis} renderOrder={3} /> : null}
        {geo.tepi ? <GarisTepi ruas={geo.tepi} k={maju.tepi} /> : geo.coast.map((p, i) => <ThickLine key={`c${i}`} pts={p} color={wn} width={2.6} opacity={0.95} />)}
        <JagaUtuh id={target.a3} titik={geo.jaga} aktif={naik > 0.9} />
      </group>
      {geo.caps.map(([x, y], i) => (
        <TitikPin key={i} at={[x, geo.hAt(x, -y) * naik + 0.02, -y]} k={naik} t={t + i * 0.4} px={26} />
      ))}
      {sebaran && sebar.length ? <SebaranIkon pts={sebar.map((p) => [p[0], p[1] * naik, p[2]] as [number, number, number])} opt={sebaran} t={t} ukuran={Math.max(geo.W, geo.H) / 52} /> : null}
      {/* negara berbendera tidak diberi nama; masa ("1945") & kerajaan tetap tertulis */}
      {label && (!berbendera || (labelLain && labelLain.nama.includes("·"))) ? (
        <LabelNegara
          at={[geo.labelAt[0], geo.hAt(geo.labelAt[0], geo.labelAt[1]) * naik + 0.05, geo.labelAt[1]]}
          nama={berbendera ? labelLain!.nama.split("·").pop()!.trim() : (labelLain?.nama ?? target.id ?? target.n)}
          warna={wn}
          a3={berbendera || (labelLain && !labelLain.bendera) ? null : target.a3}
          k={ramp(t, 0.6, 1.2)}
        />
      ) : null}
    </group>
  );
};
