/**
 * Pustaka objek seri "Membedah Kulkas" (2026-12-12). Kulkas dua pintu prosedural yang realistis: bodi baja inox
 * bertekstur brushed dengan tepi membulat, pintu tebal + karet gasket bermagnet, rak kaca, laci sayur, freezer atas,
 * lampu dalam. Mesin pendingin lengkap: kompresor hermetik hitam (bisa dipotong/cutaway: stator, piston), kondensor
 * pipa berliku + kawat di punggung, filter drier, pipa kapiler tembaga bergulung, evaporator aluminium berembun,
 * jalur hisap. Aliran refrigeran berwarna suhu di sepanjang sirkuit, molekul isobutana, manometer, kenop termostat,
 * bakteri. Satuan: 1 unit = 1 meter. Alas kulkas di y = 0, muka pintu menghadap +z, engsel di sisi +x.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { canvasTex, fbm, rnd } from "./look.ts";
import { Dots, type V3 } from "./stage.tsx";
import { XRay } from "./xray.tsx";

/** ukuran kulkas (meter) */
export const FR = { w: 0.62, d: 0.66, h: 1.72, wall: 0.04, split: 1.2, doorT: 0.06 };
const HW = FR.w / 2;
const HD = FR.d / 2;

// ================================================================================================ tekstur
const inoxTex = () =>
  canvasTex("fr-inox", 512, (ctx, s) => {
    const img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const n = 0.87 + 0.13 * fbm(x / 1.7, y / 110, 0.4, 3);
        const i = (y * s + x) * 4;
        const v = Math.min(255, n * 238);
        img.data[i] = v;
        img.data[i + 1] = v;
        img.data[i + 2] = Math.min(255, v * 1.02);
        img.data[i + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
  });
const grimeTex = () =>
  canvasTex("fr-grime", 256, (ctx, s) => {
    const img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const n = 0.8 + 0.2 * fbm(x / 22, y / 22, 1.3, 4);
        const i = (y * s + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.min(255, n * 255);
        img.data[i + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
  });
const grilleTex = () =>
  canvasTex("fr-grille", 512, (ctx, s) => {
    ctx.fillStyle = "#26292d";
    ctx.fillRect(0, 0, s, s);
    for (let r = 0; r < 6; r++)
      for (let c = 0; c < 22; c++) {
        ctx.fillStyle = "#050607";
        ctx.fillRect(14 + c * 22.5, 40 + r * 75, 15, 40);
      }
  });
const frostTex = () =>
  canvasTex("fr-frost", 256, (ctx, s) => {
    const img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const n = fbm(x / 9, y / 9, 2.1, 4);
        const sp = rnd(x * 257 + y, 9) > 0.985 ? 0.6 : 0;
        const i = (y * s + x) * 4;
        img.data[i] = 240;
        img.data[i + 1] = 248;
        img.data[i + 2] = 255;
        img.data[i + 3] = Math.min(255, (0.25 + 0.75 * n * n + sp) * 255);
      }
    ctx.putImageData(img, 0, 0);
  });
const windingTex = () =>
  canvasTex("fr-winding", 256, (ctx, s) => {
    for (let y = 0; y < s; y += 4) {
      ctx.fillStyle = y % 8 ? "#a8582a" : "#d98c4f";
      ctx.fillRect(0, y, s, 4);
    }
  });
const gaugeTex = () =>
  canvasTex("fr-gauge", 512, (ctx, s) => {
    const c = s / 2;
    ctx.fillStyle = "#f2f3f0";
    ctx.beginPath();
    ctx.arc(c, c, c, 0, Math.PI * 2);
    ctx.fill();
    const a0 = Math.PI * 0.75;
    const span = Math.PI * 1.5;
    // pita warna: biru (rendah) → hijau → merah (tinggi)
    const bands: [number, number, string][] = [
      [0, 0.3, "#2f8fe0"],
      [0.3, 0.7, "#3fb46a"],
      [0.7, 1, "#e0453a"],
    ];
    for (const [f0, f1, col] of bands) {
      ctx.strokeStyle = col;
      ctx.lineWidth = 26;
      ctx.beginPath();
      ctx.arc(c, c, c * 0.78, a0 + f0 * span, a0 + f1 * span);
      ctx.stroke();
    }
    for (let i = 0; i <= 50; i++) {
      const a = a0 + (i / 50) * span;
      const big = i % 5 === 0;
      ctx.strokeStyle = "#1b1d20";
      ctx.lineWidth = big ? 6 : 2.5;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * c * (big ? 0.6 : 0.66), c + Math.sin(a) * c * (big ? 0.6 : 0.66));
      ctx.lineTo(c + Math.cos(a) * c * 0.72, c + Math.sin(a) * c * 0.72);
      ctx.stroke();
    }
    ctx.fillStyle = "#c9ccd0";
    ctx.fillRect(c - 70, c + 95, 140, 26);
  });
const dialTex = () =>
  canvasTex("fr-dial", 256, (ctx, s) => {
    ctx.fillStyle = "#e9edf0";
    ctx.fillRect(0, 0, s, s);
    const c = s / 2;
    for (let i = 0; i <= 7; i++) {
      const a = Math.PI * 0.8 + (i / 7) * Math.PI * 1.4;
      ctx.strokeStyle = "#3d4650";
      ctx.lineWidth = 4 + i * 1.6;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * 78, c + Math.sin(a) * 78);
      ctx.lineTo(c + Math.cos(a) * 112, c + Math.sin(a) * 112);
      ctx.stroke();
    }
    const g = ctx.createLinearGradient(30, 0, s - 30, 0);
    g.addColorStop(0, "#9fd8ff");
    g.addColorStop(1, "#1f6fd0");
    ctx.strokeStyle = g;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(c, c, 120, Math.PI * 0.8, Math.PI * 2.2);
    ctx.stroke();
  });

// ================================================================================================ material
const makeMats = () => {
  const brushed = inoxTex();
  brushed.wrapS = brushed.wrapT = THREE.RepeatWrapping;
  const grime = grimeTex();
  return {
    inox: new THREE.MeshPhysicalMaterial({ color: "#d3d8dd", metalness: 0.82, roughness: 0.36, map: brushed, clearcoat: 0.3, clearcoatRoughness: 0.35 }),
    handle: new THREE.MeshStandardMaterial({ color: "#a4abb2", metalness: 1, roughness: 0.3, map: brushed }),
    backSteel: new THREE.MeshStandardMaterial({ color: "#6a7178", metalness: 0.55, roughness: 0.55, map: grime }),
    liner: new THREE.MeshStandardMaterial({ color: "#eef2f5", roughness: 0.42 }),
    linerShade: new THREE.MeshStandardMaterial({ color: "#dbe2e8", roughness: 0.5 }),
    gasket: new THREE.MeshStandardMaterial({ color: "#80868d", roughness: 0.78 }),
    magnet: new THREE.MeshStandardMaterial({ color: "#26292d", roughness: 0.55, metalness: 0.3 }),
    glass: new THREE.MeshPhysicalMaterial({ color: "#d6eef5", roughness: 0.05, transparent: true, opacity: 0.3, clearcoat: 1, depthWrite: false }),
    clear: new THREE.MeshPhysicalMaterial({ color: "#e6f3fa", roughness: 0.18, transparent: true, opacity: 0.38, clearcoat: 0.8, depthWrite: false }),
    black: new THREE.MeshStandardMaterial({ color: "#17191c", metalness: 0.45, roughness: 0.48, map: grime }),
    grille: new THREE.MeshStandardMaterial({ color: "#ffffff", map: grilleTex(), roughness: 0.6, metalness: 0.3 }),
    copper: new THREE.MeshStandardMaterial({ color: "#c47a46", metalness: 1, roughness: 0.34 }),
    steelBlack: new THREE.MeshStandardMaterial({ color: "#1e2125", metalness: 0.55, roughness: 0.45 }),
    alu: new THREE.MeshStandardMaterial({ color: "#c2cad2", metalness: 1, roughness: 0.42 }),
    rubber: new THREE.MeshStandardMaterial({ color: "#0e0f10", roughness: 0.9 }),
    iron: new THREE.MeshStandardMaterial({ color: "#595e63", metalness: 0.8, roughness: 0.5, map: grime }),
    winding: new THREE.MeshStandardMaterial({ color: "#ffffff", map: windingTex(), metalness: 0.9, roughness: 0.35 }),
    sticker: new THREE.MeshStandardMaterial({ color: "#7d848b", roughness: 0.6 }),
    white: new THREE.MeshStandardMaterial({ color: "#f3f4f2", roughness: 0.55 }),
    carton: new THREE.MeshStandardMaterial({ color: "#f4f1ea", roughness: 0.7 }),
    cartonTop: new THREE.MeshStandardMaterial({ color: "#2f7ad0", roughness: 0.6 }),
    bottle: new THREE.MeshPhysicalMaterial({ color: "#9fd4ff", roughness: 0.08, transparent: true, opacity: 0.55, clearcoat: 1, depthWrite: false }),
    cap: new THREE.MeshStandardMaterial({ color: "#1f63c4", roughness: 0.5 }),
    jam: new THREE.MeshPhysicalMaterial({ color: "#a3202e", roughness: 0.25, clearcoat: 0.8 }),
    lid: new THREE.MeshStandardMaterial({ color: "#c8a03e", metalness: 0.9, roughness: 0.35 }),
    apple: new THREE.MeshPhysicalMaterial({ color: "#c8262c", roughness: 0.35, clearcoat: 0.6 }),
    lime: new THREE.MeshPhysicalMaterial({ color: "#4ea33a", roughness: 0.45, clearcoat: 0.3 }),
    orange: new THREE.MeshPhysicalMaterial({ color: "#f08a24", roughness: 0.55, clearcoat: 0.2 }),
    food: new THREE.MeshStandardMaterial({ color: "#d4733a", roughness: 0.65 }),
    ice: new THREE.MeshPhysicalMaterial({ color: "#dff4ff", roughness: 0.1, transparent: true, opacity: 0.65, clearcoat: 1, depthWrite: false }),
    brass: new THREE.MeshStandardMaterial({ color: "#c9a24a", metalness: 1, roughness: 0.32 }),
    chrome: new THREE.MeshStandardMaterial({ color: "#e4e8ec", metalness: 1, roughness: 0.22 }),
    gaugeFace: new THREE.MeshStandardMaterial({ map: gaugeTex(), roughness: 0.5 }),
    dialFace: new THREE.MeshStandardMaterial({ map: dialTex(), roughness: 0.5 }),
    needle: new THREE.MeshStandardMaterial({ color: "#d42a24", roughness: 0.4 }),
    frost: new THREE.MeshStandardMaterial({ map: frostTex(), transparent: true, roughness: 0.95, depthWrite: false }),
    carbon: new THREE.MeshPhysicalMaterial({ color: "#2a2e35", roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1 }),
    hydrogen: new THREE.MeshPhysicalMaterial({ color: "#eef1f5", roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1 }),
    bond: new THREE.MeshStandardMaterial({ color: "#8a9099", metalness: 0.6, roughness: 0.35 }),
  };
};
type Mats = ReturnType<typeof makeMats>;
let MATS: Mats | null = null;
export const frMats = (): Mats => {
  if (!MATS) MATS = makeMats();
  return MATS;
};

// ================================================================================================ geometri (di-cache)
const geos = new Map<string, THREE.BufferGeometry>();
const cached = (key: string, make: () => THREE.BufferGeometry) => {
  let g = geos.get(key);
  if (!g) {
    g = make();
    geos.set(key, g);
  }
  return g;
};
const rb = (w: number, h: number, d: number, r = 0.008) =>
  cached(`rb${w}|${h}|${d}|${r}`, () => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)));
const cyl = (rt: number, rbot: number, h: number, seg = 28) => cached(`cy${rt}|${rbot}|${h}|${seg}`, () => new THREE.CylinderGeometry(rt, rbot, h, seg));
const sph = (r: number, seg = 24) => cached(`sp${r}|${seg}`, () => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.6)));
const hemi = (r: number, top: boolean) => cached(`he${r}|${top}`, () => new THREE.SphereGeometry(r, 36, 14, 0, Math.PI * 2, top ? 0 : Math.PI / 2, Math.PI / 2));
const tor = (r: number, tube: number) => cached(`to${r}|${tube}`, () => new THREE.TorusGeometry(r, tube, 10, 48));
const tube = (key: string, pts: V3[], r: number, seg?: number) =>
  cached(`tu${key}|${r}`, () => {
    const c = new THREE.CatmullRomCurve3(
      pts.map((p) => new THREE.Vector3(...p)),
      false,
      "centripetal",
    );
    return new THREE.TubeGeometry(c, seg ?? Math.max(24, pts.length * 6), r, 8, false);
  });

type MP = { g: THREE.BufferGeometry; m: THREE.Material; p?: V3; r?: V3; s?: V3 | number; shadow?: boolean };
const P: React.FC<MP> = ({ g, m, p, r, s, shadow = true }) => <mesh geometry={g} material={m} position={p} rotation={r} scale={s} castShadow={shadow} receiveShadow={shadow} />;

// ================================================================================================ jalur pipa
/** pipa berliku (serpentine) horizontal: baris bergantian arah, disambung busur setengah lingkaran */
const serp = (xa: number, xb: number, y0: number, dy: number, rows: number, z: number): V3[] => {
  const out: V3[] = [];
  const R = Math.abs(dy) / 2;
  for (let r = 0; r < rows; r++) {
    const y = y0 + r * dy;
    const [s, e] = r % 2 === 0 ? [xa, xb] : [xb, xa];
    out.push([s, y, z], [e, y, z]);
    if (r < rows - 1) {
      const dir = Math.sign(e - s);
      for (let k = 1; k < 8; k++) {
        const a = -Math.PI / 2 + (k / 8) * Math.PI;
        out.push([e + dir * Math.cos(a) * R, y + dy / 2 + Math.sin(a) * (dy / 2), z]);
      }
    }
  }
  return out;
};
const helix = (cx: number, cz: number, r: number, y0: number, y1: number, turns: number): V3[] =>
  Array.from({ length: Math.round(turns * 16) + 1 }, (_, i) => {
    const k = i / (turns * 16);
    const a = k * turns * Math.PI * 2;
    return [cx + Math.cos(a) * r, y0 + (y1 - y0) * k, cz + Math.sin(a) * r] as V3;
  });

/** posisi kompresor di ceruk bawah-belakang */
export const COMP_AT: V3 = [0.06, 0, -0.21];

/** enam ruas sirkuit refrigeran (koordinat lokal kulkas), urut arah aliran */
export const SEG_NAMES = ["buang", "kondensor", "drier", "kapiler", "evaporator", "hisap"] as const;
const COND_ROWS = 10;
export const CIRCUIT: V3[][] = [
  // 0 pipa buang kompresor → kondensor
  [
    [0.09, 0.19, -0.21],
    [0.09, 0.27, -0.21],
    [0.17, 0.31, -0.34],
    [0.24, 0.34, -0.375],
  ],
  // 1 kondensor berliku di punggung kulkas
  serp(0.24, -0.24, 0.34, 0.135, COND_ROWS, -0.375),
  // 2 filter drier
  [
    [0.24, 0.34 + 0.135 * (COND_ROWS - 1), -0.375],
    [0.272, 1.58, -0.375],
    [0.285, 1.54, -0.37],
    [0.285, 1.4, -0.37],
  ],
  // 3 pipa kapiler bergulung → naik ke freezer
  [...helix(0.285, -0.37, 0.024, 1.38, 1.02, 7), [0.262, 0.99, -0.352], [0.24, 1.2, -0.345], [0.225, 1.5, -0.34], [0.22, 1.6, -0.32], [0.22, 1.6, -0.278]],
  // 4 evaporator di dinding belakang freezer
  serp(0.22, -0.22, 1.6, -0.075, 5, -0.278),
  // 5 jalur hisap kembali ke kompresor
  [
    [-0.22, 1.3, -0.278],
    [-0.25, 1.28, -0.33],
    [-0.275, 1.22, -0.35],
    [-0.275, 0.42, -0.35],
    [-0.2, 0.31, -0.31],
    [-0.03, 0.24, -0.22],
    [0.03, 0.19, -0.21],
  ],
];
const SEG_R = [0.0045, 0.005, 0.0035, 0.0022, 0.0055, 0.0065];

/** polyline dengan parameter panjang busur */
type Poly = { pts: THREE.Vector3[]; cum: number[]; len: number };
const poly = (pts: V3[]): Poly => {
  const v = pts.map((p) => new THREE.Vector3(...p));
  const cum = [0];
  for (let i = 1; i < v.length; i++) cum.push(cum[i - 1] + v[i].distanceTo(v[i - 1]));
  return { pts: v, cum, len: cum[cum.length - 1] };
};
const polyAt = (pl: Poly, s: number, out: THREE.Vector3) => {
  const x = Math.min(pl.len, Math.max(0, s));
  let i = 1;
  while (i < pl.cum.length - 1 && pl.cum[i] < x) i++;
  const a = pl.cum[i - 1];
  const b = pl.cum[i];
  return out.copy(pl.pts[i - 1]).lerp(pl.pts[i], b > a ? (x - a) / (b - a) : 0);
};
let POLYS: Poly[] | null = null;
const polys = () => {
  if (!POLYS) POLYS = CIRCUIT.map(poly);
  return POLYS;
};
/** titik di ruas `seg` pada fraksi f (0..1), koordinat lokal kulkas */
export const circuitPoint = (seg: number, f: number): V3 => {
  const pl = polys()[seg];
  const v = polyAt(pl, f * pl.len, new THREE.Vector3());
  return [v.x, v.y, v.z];
};

// warna suhu refrigeran
export const HOT = "#ff5a1f";
export const HOT_RED = "#ff2b3d";
export const WARM = "#ffa23a";
export const LIQ = "#ffc56b";
export const ICE = "#58c8ff";
export const ICE_BLUE = "#24b8ff";
export const COLD = "#8fe6ff";
const C_HOT = new THREE.Color(HOT);
const C_HOT_RED = new THREE.Color(HOT_RED);
const C_LIQ = new THREE.Color(LIQ);
const C_ICE = new THREE.Color(ICE);
const C_ICE_BLUE = new THREE.Color(ICE_BLUE);
const C_COLD = new THREE.Color(COLD);
const C_RET = new THREE.Color("#a7c4ff");
const segColor = (seg: number, f: number, out: THREE.Color, vivid = false) => {
  const hot = vivid ? C_HOT_RED : C_HOT;
  const warmEnd = vivid ? C_HOT : C_LIQ;
  const ice = vivid ? C_ICE_BLUE : C_ICE;
  switch (seg) {
    case 0:
      return out.copy(hot);
    case 1:
      return out.copy(hot).lerp(warmEnd, Math.min(1, f * 1.15));
    case 2:
      return out.copy(warmEnd);
    case 3:
      return out.copy(warmEnd).lerp(ice, Math.min(1, Math.max(0, (f - 0.3) * 2.6)));
    case 4:
      return out.copy(ice).lerp(C_COLD, f);
    default:
      return out.copy(C_COLD).lerp(C_RET, f);
  }
};
const SEG_SIZE = [1.25, 1.1, 0.75, 0.6, 0.95, 1.2];

/**
 * Aliran refrigeran: titik cahaya bergerak sepanjang seluruh sirkuit, warnanya mengikuti suhu (jingga/merah panas → biru es).
 * `focus` = ruas yang disorot (ruas lain meredup). `vivid` = merah panas tajam → biru dingin tajam di katup ekspansi.
 */
export const RefrigerantFlow: React.FC<{
  time: number;
  speed?: number;
  count?: number;
  size?: number;
  opacity?: number;
  focus?: number[] | null;
  onTop?: boolean;
  vivid?: boolean;
}> = ({ time, speed = 0.45, count = 260, size = 0.022, opacity = 1, focus = null, onTop = false, vivid = false }) => {
  const pl = polys();
  const total = pl.reduce((a, p) => a + p.len, 0);
  const v = useMemo(() => new THREE.Vector3(), []);
  const cols = useMemo(() => Array.from({ length: count }, () => new THREE.Color()), [count]);
  return (
    <Dots
      count={count}
      color={vivid ? HOT_RED : HOT}
      onTop={onTop}
      order={16}
      fn={(i) => {
        let s = (((i / count) * total + time * speed) % total + total) % total;
        let seg = 0;
        while (seg < pl.length - 1 && s > pl[seg].len) {
          s -= pl[seg].len;
          seg++;
        }
        const f = s / pl[seg].len;
        polyAt(pl[seg], s, v);
        const c = segColor(seg, f, cols[i], vivid);
        const dim = focus && !focus.includes(seg) ? 0.12 : 1;
        const head = 0.55 + 0.45 * rnd(i, 3);
        return { p: [v.x, v.y, v.z], size: size * SEG_SIZE[seg] * head, alpha: opacity * dim * (0.55 + 0.45 * head), color: c };
      }}
    />
  );
};

/** pipa-pipa sirkuit; `glow` per ruas (0..1) memberi pendar suhu, `offsets` per ruas untuk tampilan meledak */
export const CircuitPipes: React.FC<{ glow?: number[]; offsets?: V3[]; heat?: number; frost?: number }> = ({ glow = [], offsets = [], heat = 0, frost = 0 }) => {
  const M = frMats();
  const segMats = useMemo(
    () =>
      [M.copper, M.steelBlack, M.copper, M.copper, M.alu, M.copper].map((m, i) => {
        const c = m.clone();
        c.emissive = new THREE.Color(i < 2 ? HOT : i === 2 ? LIQ : ICE);
        return c;
      }),
    [M],
  );
  segMats.forEach((m, i) => {
    const g = Math.max(glow[i] ?? 0, i === 1 ? heat : 0, i === 0 ? heat * 0.8 : 0);
    m.emissiveIntensity = 0.5 * g;
  });
  const rods = useMemo(() => Array.from({ length: 15 }, (_, k) => -0.21 + k * 0.03), []);
  const condTop = 0.34 + 0.135 * (COND_ROWS - 1);
  return (
    <group>
      {CIRCUIT.map((pts, i) => (
        <group key={i} position={offsets[i]}>
          <P g={tube(`seg${i}`, pts, SEG_R[i], i === 3 ? 260 : undefined)} m={segMats[i]} />
          {i === 1 ? (
            <group>
              {rods.map((x) => (
                <group key={x}>
                  <P g={cyl(0.0012, 0.0012, condTop - 0.3 + 0.06, 6)} m={M.steelBlack} p={[x, (condTop + 0.3) / 2, -0.382]} shadow={false} />
                  <P g={cyl(0.0012, 0.0012, condTop - 0.3 + 0.06, 6)} m={M.steelBlack} p={[x, (condTop + 0.3) / 2, -0.368]} shadow={false} />
                </group>
              ))}
              {[0.3, condTop + 0.03].map((y) => (
                <P key={y} g={rb(0.5, 0.02, 0.012, 0.003)} m={M.steelBlack} p={[0, y, -0.36]} />
              ))}
            </group>
          ) : null}
          {i === 2 ? <P g={cyl(0.0095, 0.0095, 0.13, 20)} m={M.copper} p={[0.285, 1.47, -0.37]} /> : null}
          {i === 4 ? (
            <group>
              <P g={rb(0.5, 0.36, 0.006, 0.003)} m={M.alu} p={[0, 1.45, -0.284]} />
              <mesh geometry={rb(0.52, 0.38, 0.02, 0.008)} material={M.frost} position={[0, 1.45, -0.276]} scale={[1, 1, 0.2 + 0.8 * frost]} visible={frost > 0.01} renderOrder={9} />
            </group>
          ) : null}
        </group>
      ))}
    </group>
  );
};

// ================================================================================================ kompresor
/**
 * Kompresor hermetik: tabung baja hitam lonjong dengan kampuh las, pelat dudukan + karet peredam, kotak terminal,
 * tiga pipa tembaga. `inner` menampilkan isi (stator berlilitan tembaga, rotor, poros engkol, blok silinder, piston);
 * `phase` (putaran) menggerakkan piston; `xray` membuat cangkang tembus. Tinggi ±0,21 m, alas di y = 0.
 */
export const PISTON = { y: 0.152, x0: 0.004, stroke: 0.022, bore: 0.017, head: 0.064 };
export const pistonX = (phase: number) => PISTON.x0 + PISTON.stroke * (0.5 - 0.5 * Math.cos(phase * Math.PI * 2));
export const Compressor: React.FC<{ xray?: number; xrayColor?: string; inner?: boolean; phase?: number; shake?: number; glow?: number }> = ({
  xray = 0,
  xrayColor = "#ffb06a",
  inner = false,
  phase = 0,
  shake = 0,
  glow = 0,
}) => {
  const M = frMats();
  const shell = useMemo(() => {
    const c = M.black.clone();
    c.emissive = new THREE.Color("#ff6a2a");
    return c;
  }, [M]);
  shell.emissiveIntensity = 0.35 * glow;
  const jit = shake * 0.0018 * Math.sin(phase * Math.PI * 2 * 3);
  const jitY = shake > 1 ? (shake - 1) * 0.0012 * Math.cos(phase * Math.PI * 2 * 5) : 0;
  const px = pistonX(phase);
  const crank = phase * Math.PI * 2;
  return (
    <group position={[jit, jitY, -jit * 0.65]} rotation={[0, 0, shake > 1 ? jit * 1.4 : 0]}>
      <P g={rb(0.21, 0.012, 0.16, 0.004)} m={M.black} p={[0, 0.006, 0]} />
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <group key={`${sx}${sz}`}>
            <P g={cyl(0.013, 0.013, 0.018, 16)} m={M.rubber} p={[sx * 0.085, 0.018, sz * 0.062]} />
            <P g={cyl(0.004, 0.004, 0.03, 8)} m={M.iron} p={[sx * 0.085, 0.022, sz * 0.062]} />
          </group>
        )),
      )}
      <XRay amount={xray} color={xrayColor}>
        <group scale={[1, 1, 0.84]}>
          <P g={cyl(0.085, 0.085, 0.09, 40)} m={shell} p={[0, 0.075, 0]} />
          <P g={hemi(0.085, true)} m={shell} p={[0, 0.12, 0]} s={[1, 0.62, 1]} />
          <P g={hemi(0.085, false)} m={shell} p={[0, 0.03, 0]} s={[1, 0.3, 1]} />
          <mesh geometry={tor(0.0858, 0.0028)} material={M.iron} position={[0, 0.12, 0]} rotation={[Math.PI / 2, 0, 0]} />
        </group>
        <P g={rb(0.03, 0.05, 0.05, 0.006)} m={M.black} p={[0.088, 0.09, 0]} />
        <P g={rb(0.05, 0.03, 0.002, 0.001)} m={M.sticker} p={[0, 0.085, 0.0725]} />
      </XRay>
      {/* pipa: buang, hisap, servis */}
      <P g={cyl(0.0045, 0.0045, 0.06, 12)} m={M.copper} p={[0.03, 0.17, 0]} />
      <P g={cyl(0.006, 0.006, 0.055, 12)} m={M.copper} p={[-0.03, 0.17, 0]} />
      <P g={cyl(0.003, 0.003, 0.05, 10)} m={M.copper} p={[0, 0.165, -0.035]} />
      {inner ? (
        <group>
          <P g={cyl(0.062, 0.062, 0.05, 36)} m={M.winding} p={[0, 0.075, 0]} />
          <P g={cyl(0.066, 0.066, 0.014, 36)} m={M.iron} p={[0, 0.047, 0]} />
          <group rotation={[0, crank, 0]}>
            <P g={cyl(0.034, 0.034, 0.056, 24)} m={M.iron} p={[0, 0.075, 0]} />
            <P g={cyl(0.008, 0.008, 0.08, 12)} m={M.chrome} p={[0, 0.12, 0]} />
          </group>
          <P g={rb(0.11, 0.035, 0.06, 0.006)} m={M.iron} p={[0.01, PISTON.y, 0]} />
          {/* silinder (lubang) + kepala katup */}
          <P g={cyl(PISTON.bore + 0.003, PISTON.bore + 0.003, 0.05, 24)} m={M.alu} p={[0.04, PISTON.y, 0]} r={[0, 0, Math.PI / 2]} />
          <P g={rb(0.012, 0.045, 0.045, 0.004)} m={M.iron} p={[PISTON.head + 0.006, PISTON.y, 0]} />
          <P g={cyl(PISTON.bore, PISTON.bore, 0.02, 24)} m={M.chrome} p={[px + 0.01, PISTON.y, 0]} r={[0, 0, Math.PI / 2]} />
          <P g={rb(Math.max(0.01, 0.05), 0.006, 0.008, 0.002)} m={M.chrome} p={[px - 0.02, PISTON.y, 0]} />
        </group>
      ) : null}
    </group>
  );
};

// ================================================================================================ isi kulkas
const bottleGeo = () =>
  cached("bottle", () => {
    const pts = [
      [0, 0],
      [0.03, 0],
      [0.032, 0.01],
      [0.032, 0.15],
      [0.026, 0.18],
      [0.012, 0.21],
      [0.011, 0.23],
      [0, 0.23],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(pts, 28);
  });
const jarGeo = () =>
  cached("jar", () => {
    const pts = [
      [0, 0],
      [0.034, 0],
      [0.037, 0.01],
      [0.037, 0.08],
      [0.032, 0.09],
      [0.032, 0.095],
      [0, 0.095],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(pts, 28);
  });
const Bottle: React.FC<{ p: V3; s?: number }> = ({ p, s = 1 }) => {
  const M = frMats();
  return (
    <group position={p} scale={s}>
      <P g={bottleGeo()} m={M.bottle} shadow={false} />
      <P g={cyl(0.013, 0.013, 0.018, 16)} m={M.cap} p={[0, 0.235, 0]} />
    </group>
  );
};
/** posisi makanan (lokal kulkas) — dipakai adegan untuk aliran panas */
export const FOOD: Record<string, V3> = {
  wadah: [0.05, 0.55, 0.02],
  susu: [-0.17, 0.62, -0.05],
  botol: [0.17, 0.53, -0.08],
  apel: [-0.08, 0.22, 0.08],
  daging: [-0.1, 1.27, 0.0],
  es: [0.12, 1.26, 0.06],
};
const Contents: React.FC = () => {
  const M = frMats();
  return (
    <group>
      {/* rak kaca + bibir plastik */}
      {[0.5, 0.82].map((y) => (
        <group key={y}>
          <P g={rb(0.53, 0.007, 0.44, 0.002)} m={M.glass} p={[0, y, -0.01]} shadow={false} />
          <P g={rb(0.535, 0.018, 0.012, 0.004)} m={M.clear} p={[0, y, 0.212]} shadow={false} />
        </group>
      ))}
      {/* laci sayur */}
      <P g={rb(0.52, 0.15, 0.42, 0.012)} m={M.clear} p={[0, 0.235, 0]} shadow={false} />
      <P g={rb(0.53, 0.012, 0.44, 0.004)} m={M.glass} p={[0, 0.32, 0]} shadow={false} />
      {[
        [-0.08, 0.2, 0.08, "apple"],
        [0.02, 0.2, 0.14, "lime"],
        [0.1, 0.2, 0.02, "orange"],
        [-0.16, 0.2, -0.04, "lime"],
        [0.17, 0.2, 0.12, "apple"],
      ].map(([x, y, z, k], i) => (
        <P key={i} g={sph(0.036, 20)} m={M[k as "apple" | "lime" | "orange"]} p={[x as number, y as number, z as number]} s={[1, 0.92, 1]} />
      ))}
      {/* susu karton */}
      <group position={[-0.17, 0.51, -0.05]}>
        <P g={rb(0.07, 0.19, 0.07, 0.004)} m={M.carton} p={[0, 0.095, 0]} />
        <P g={rb(0.07, 0.035, 0.05, 0.003)} m={M.cartonTop} p={[0, 0.2, 0]} r={[0.55, 0, 0]} />
        <P g={rb(0.072, 0.04, 0.072, 0.003)} m={M.cartonTop} p={[0, 0.06, 0]} />
      </group>
      <Bottle p={[0.17, 0.505, -0.08]} />
      <Bottle p={[0.1, 0.505, -0.13]} s={0.92} />
      {/* wadah makanan */}
      <group position={[0.04, 0.505, 0.06]}>
        <P g={rb(0.16, 0.06, 0.12, 0.012)} m={M.clear} p={[0, 0.03, 0]} shadow={false} />
        <P g={rb(0.15, 0.035, 0.11, 0.01)} m={M.food} p={[0, 0.022, 0]} />
        <P g={rb(0.165, 0.01, 0.125, 0.004)} m={M.cap} p={[0, 0.064, 0]} />
      </group>
      <group position={[-0.05, 0.825, -0.02]}>
        <P g={jarGeo()} m={M.jam} />
        <P g={cyl(0.034, 0.034, 0.014, 24)} m={M.lid} p={[0, 0.1, 0]} />
      </group>
      <group position={[0.14, 0.825, 0.02]}>
        <P g={rb(0.12, 0.08, 0.1, 0.01)} m={M.white} p={[0, 0.04, 0]} />
      </group>
      {/* freezer: daging beku + cetakan es */}
      <P g={rb(0.17, 0.05, 0.13, 0.01)} m={M.food} p={[-0.1, 1.27, 0.0]} />
      <P g={rb(0.17, 0.005, 0.135, 0.002)} m={M.ice} p={[-0.1, 1.297, 0.0]} shadow={false} />
      <P g={rb(0.12, 0.03, 0.22, 0.006)} m={M.ice} p={[0.12, 1.258, 0.06]} shadow={false} />
      <P g={rb(0.13, 0.04, 0.1, 0.012)} m={M.lime} p={[-0.12, 1.265, 0.17]} />
      <P g={cyl(0.05, 0.045, 0.08, 28)} m={M.white} p={[0.14, 1.28, -0.14]} />
      <P g={cyl(0.052, 0.052, 0.012, 28)} m={M.cartonTop} p={[0.14, 1.326, -0.14]} />
      <P g={rb(0.1, 0.035, 0.08, 0.01)} m={M.jam} p={[0.0, 1.258, 0.2]} />
    </group>
  );
};

// ================================================================================================ pintu
const Door: React.FC<{ y0: number; height: number; open: number; bins?: boolean; gasket?: THREE.Material }> = ({ y0, height, open, bins = false, gasket }) => {
  const M = frMats();
  const G = gasket ?? M.gasket;
  const t = FR.doorT;
  const gz = -t / 2 - 0.011;
  return (
    <group position={[HW, y0, HD + 0.02]} rotation={[0, open * 1.85, 0]}>
      <group position={[-HW, height / 2, t / 2]}>
        <P g={rb(FR.w - 0.004, height - 0.006, t, 0.02)} m={M.inox} />
        {/* pegangan vertikal di sisi bukaan */}
        <group position={[-HW + 0.045, 0, t / 2]}>
          <P g={rb(0.022, Math.min(0.32, height * 0.6), 0.022, 0.009)} m={M.handle} p={[0, 0, 0.032]} />
          {[-1, 1].map((k) => (
            <P key={k} g={rb(0.016, 0.02, 0.034, 0.005)} m={M.handle} p={[0, k * Math.min(0.32, height * 0.6) * 0.42, 0.014]} />
          ))}
        </group>
        {/* karet gasket bermagnet */}
        <P g={rb(FR.w - 0.03, 0.024, 0.022, 0.009)} m={G} p={[0, height / 2 - 0.02, gz]} />
        <P g={rb(FR.w - 0.03, 0.024, 0.022, 0.009)} m={G} p={[0, -height / 2 + 0.02, gz]} />
        <P g={rb(0.024, height - 0.04, 0.022, 0.009)} m={G} p={[-HW + 0.02, 0, gz]} />
        <P g={rb(0.024, height - 0.04, 0.022, 0.009)} m={G} p={[HW - 0.02, 0, gz]} />
        <P g={rb(FR.w - 0.09, height - 0.09, 0.028, 0.01)} m={M.liner} p={[0, 0, -t / 2 - 0.012]} />
        {bins
          ? [-0.18, 0.06, 0.3].map((by, i) => (
              <group key={by} position={[0, by, -t / 2 - 0.065]}>
                <P g={rb(FR.w - 0.12, 0.065, 0.075, 0.008)} m={M.clear} shadow={false} />
                {i === 0 ? <Bottle p={[-0.12, -0.03, 0]} s={0.9} /> : null}
                {i === 0 ? <Bottle p={[-0.05, -0.03, 0]} s={0.9} /> : null}
                {i === 1 ? (
                  <group position={[0.1, -0.03, 0]}>
                    <P g={jarGeo()} m={M.jam} />
                  </group>
                ) : null}
              </group>
            ))
          : null}
      </group>
    </group>
  );
};

// ================================================================================================ kulkas utuh
export type FridgeProps = {
  /** pintu bawah (ruang pendingin) 0 = tertutup, 1 = terbuka ±105° */
  door?: number;
  /** pintu atas (freezer) */
  freezerDoor?: number;
  /** sinar-X cangkang (bodi, pintu, dinding dalam) */
  xray?: number;
  xrayColor?: string;
  /** pendar panas kondensor + pipa buang */
  heat?: number;
  /** pendar per ruas sirkuit */
  glow?: number[];
  /** lampu dalam 0..1 (otomatis ikut pintu bila tidak diisi) */
  light?: number;
  /** embun beku di evaporator */
  frost?: number;
  contents?: boolean;
  /** tampilan meledak 0..1 */
  explode?: number;
  /** putaran kompresor (untuk getar/piston) */
  phase?: number;
  compressorGlow?: number;
  compressorShake?: number;
  compressorXray?: number;
  compressorInner?: boolean;
  /** pendar magnet pada karet gasket pintu */
  gasketGlow?: number;
};

export const Fridge: React.FC<FridgeProps> = ({
  door = 0,
  freezerDoor = 0,
  xray = 0,
  xrayColor = "#7fe3ff",
  heat = 0,
  glow,
  light,
  frost = 0.6,
  contents = true,
  explode = 0,
  phase = 0,
  compressorGlow = 0,
  compressorShake,
  compressorXray = 0,
  compressorInner = false,
  gasketGlow = 0,
}) => {
  const M = frMats();
  const gasket = useMemo(() => {
    const c = M.gasket.clone();
    c.emissive = new THREE.Color("#46d8ff");
    return c;
  }, [M]);
  gasket.emissiveIntensity = 0.9 * gasketGlow;
  const e = explode;
  const lit = light ?? Math.min(1, Math.max(door, freezerDoor) * 3);
  const w2 = FR.w - 2 * FR.wall;
  const backH = FR.h - 0.32;
  const offsets: V3[] = [
    [0.12 * e, -0.05 * e, -0.5 * e],
    [0, 0.05 * e, -0.62 * e],
    [0.42 * e, 0.12 * e, -0.4 * e],
    [0.5 * e, 0, -0.25 * e],
    [0, 0.62 * e, 0.12 * e],
    [-0.45 * e, 0, -0.3 * e],
  ];
  return (
    <group>
      <XRay amount={xray} color={xrayColor}>
        {/* kabinet luar */}
        {[-1, 1].map((k) => (
          <P key={k} g={rb(FR.wall, FR.h - 0.012, FR.d, 0.012)} m={M.inox} p={[k * (HW - FR.wall / 2), (FR.h - 0.012) / 2 + 0.012, 0]} />
        ))}
        <P g={rb(FR.w, FR.wall, FR.d, 0.014)} m={M.inox} p={[0, FR.h - FR.wall / 2, 0]} />
        <P g={rb(w2, backH, 0.012, 0.003)} m={M.backSteel} p={[0, 0.32 + backH / 2, -HD + 0.006]} />
        <P g={rb(w2, 0.012, 0.23, 0.003)} m={M.backSteel} p={[0, 0.32, -HD + 0.115]} />
        {/* alas + kisi depan + kaki */}
        <P g={rb(w2, 0.02, FR.d - 0.24, 0.004)} m={M.backSteel} p={[0, 0.13, 0.1]} />
        <P g={rb(w2, 0.1, 0.016, 0.004)} m={M.grille} p={[0, 0.065, HD - 0.03]} />
        {[-1, 1].map((sx) =>
          [-1, 1].map((sz) => <P key={`${sx}${sz}`} g={cyl(0.018, 0.02, 0.016, 16)} m={M.rubber} p={[sx * (HW - 0.05), 0.008, sz * (HD - 0.06)]} />),
        )}
        {/* dinding dalam (liner) ruang pendingin + freezer */}
        {[
          [0.14, FR.split - 0.04],
          [FR.split + 0.04, FR.h - FR.wall],
        ].map(([y0, y1], i) => (
          <group key={i}>
            {[-1, 1].map((k) => (
              <P key={k} g={rb(0.006, y1 - y0, FR.d - FR.wall - 0.01, 0.002)} m={M.liner} p={[k * (HW - FR.wall - 0.003), (y0 + y1) / 2, FR.wall / 2 - 0.005]} />
            ))}
            <P g={rb(w2 - 0.01, y1 - y0, 0.006, 0.002)} m={M.linerShade} p={[0, (y0 + y1) / 2, -HD + FR.wall + 0.003]} />
          </group>
        ))}
        <P g={rb(w2, 0.012, FR.d - FR.wall - 0.02, 0.003)} m={M.liner} p={[0, 0.146, FR.wall / 2]} />
        <P g={rb(w2 - 0.004, 0.08, FR.d - FR.wall - 0.012, 0.012)} m={M.liner} p={[0, FR.split, FR.wall / 2 - 0.004]} />
        {/* punuk ceruk kompresor di dasar belakang */}
        <P g={rb(w2 - 0.01, 0.012, 0.19, 0.004)} m={M.linerShade} p={[0, 0.34, -0.195]} />
        <P g={rb(w2 - 0.01, 0.2, 0.012, 0.004)} m={M.linerShade} p={[0, 0.24, -0.1]} />
        {/* lampu LED di plafon */}
        <mesh geometry={rb(0.16, 0.012, 0.03, 0.005)} position={[0, FR.split - 0.05, 0.18]}>
          <meshStandardMaterial color="#fffaf0" emissive="#fff3dc" emissiveIntensity={0.15 + 0.6 * lit} />
        </mesh>
        <Door y0={0.13} height={FR.split - 0.13 + 0.005} open={door + 0.25 * e} bins gasket={gasket} />
        <group position={[0, 0.2 * e, 0.0]}>
          <Door y0={FR.split + 0.008} height={FR.h - FR.split - 0.012} open={freezerDoor + 0.2 * e} gasket={gasket} />
        </group>
      </XRay>
      {lit > 0.01 ? <pointLight position={[0, FR.split - 0.12, 0.12]} intensity={1.6 * lit} distance={1.4} decay={2} color="#fff1dc" /> : null}
      {contents ? <Contents /> : null}
      <CircuitPipes glow={glow} heat={heat} frost={frost} offsets={offsets} />
      <group position={[COMP_AT[0] + offsets[0][0] * 1.2, COMP_AT[1] + offsets[0][1], COMP_AT[2] + offsets[0][2] * 1.1]}>
        <Compressor phase={phase} shake={compressorShake ?? (compressorGlow > 0 ? 1 : 0.4)} glow={compressorGlow} xray={compressorXray} inner={compressorInner} />
      </group>
    </group>
  );
};

// ================================================================================================ molekul isobutana
const TET = [new THREE.Vector3(0, 1, 0), ...[0, 1, 2].map((k) => new THREE.Vector3(Math.sqrt(8 / 9) * Math.cos((k * 2 * Math.PI) / 3), -1 / 3, Math.sqrt(8 / 9) * Math.sin((k * 2 * Math.PI) / 3)))];
type Atom = { p: THREE.Vector3; c: boolean };
type Bond = { a: THREE.Vector3; b: THREE.Vector3 };
let ISO: { atoms: Atom[]; bonds: Bond[] } | null = null;
const isobutane = () => {
  if (ISO) return ISO;
  const atoms: Atom[] = [{ p: new THREE.Vector3(), c: true }];
  const bonds: Bond[] = [];
  const CC = 1.54;
  const CH = 1.09;
  // H pada karbon pusat
  const h0 = TET[0].clone().multiplyScalar(CH);
  atoms.push({ p: h0, c: false });
  bonds.push({ a: atoms[0].p, b: h0 });
  for (let k = 1; k < 4; k++) {
    const u = TET[k].clone();
    const cm = u.clone().multiplyScalar(CC);
    atoms.push({ p: cm, c: true });
    bonds.push({ a: atoms[0].p, b: cm });
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), u.clone().negate());
    const twist = new THREE.Quaternion().setFromAxisAngle(u, k * 0.7);
    for (let j = 1; j < 4; j++) {
      const hp = TET[j].clone().applyQuaternion(q).applyQuaternion(twist).multiplyScalar(CH).add(cm);
      atoms.push({ p: hp, c: false });
      bonds.push({ a: cm, b: hp });
    }
  }
  ISO = { atoms, bonds };
  return ISO;
};
/** molekul isobutana C4H10 (bola-batang), satuan ±1,5 per ikatan C–C; skala lewat group */
export const Isobutane: React.FC<{ glow?: number; glowColor?: string }> = ({ glow = 0, glowColor = "#ffb06a" }) => {
  const M = frMats();
  const { atoms, bonds } = isobutane();
  const cMat = useMemo(() => {
    const c = M.carbon.clone();
    c.emissive = new THREE.Color(glowColor);
    return c;
  }, [M, glowColor]);
  cMat.emissiveIntensity = 0.45 * glow;
  const up = new THREE.Vector3(0, 1, 0);
  return (
    <group>
      {atoms.map((a, i) => (
        <P key={i} g={sph(a.c ? 0.42 : 0.27, 28)} m={a.c ? cMat : M.hydrogen} p={[a.p.x, a.p.y, a.p.z]} />
      ))}
      {bonds.map((b, i) => {
        const mid = b.a.clone().add(b.b).multiplyScalar(0.5);
        const dir = b.b.clone().sub(b.a);
        const q = new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize());
        const e = new THREE.Euler().setFromQuaternion(q);
        return <P key={`b${i}`} g={cyl(0.09, 0.09, 1, 14)} m={M.bond} p={[mid.x, mid.y, mid.z]} r={[e.x, e.y, e.z]} s={[1, dir.length(), 1]} />;
      })}
    </group>
  );
};

// ================================================================================================ manometer
/** manometer: rumah krom, muka berskala dengan pita biru-hijau-merah, jarum, kaca, sambungan kuningan. `value` 0..1 */
export const Manometer: React.FC<{ value: number }> = ({ value }) => {
  const M = frMats();
  const a = Math.PI * 0.75 + Math.min(1, Math.max(0, value)) * Math.PI * 1.5;
  return (
    <group>
      <P g={cyl(0.52, 0.52, 0.16, 48)} m={M.chrome} r={[Math.PI / 2, 0, 0]} />
      <mesh geometry={tor(0.5, 0.045)} material={M.chrome} position={[0, 0, 0.08]} />
      <mesh position={[0, 0, 0.082]}>
        <circleGeometry args={[0.47, 64]} />
        <primitive object={M.gaugeFace} attach="material" />
      </mesh>
      {/* jarum: sudut kanvas searah jarum jam dari +x → di 3D dibalik */}
      <group position={[0, 0, 0.1]} rotation={[0, 0, -a]}>
        <P g={rb(0.4, 0.022, 0.008, 0.004)} m={M.needle} p={[0.15, 0, 0]} />
      </group>
      <P g={cyl(0.04, 0.04, 0.03, 20)} m={M.needle} p={[0, 0, 0.1]} r={[Math.PI / 2, 0, 0]} />
      <mesh position={[0, 0, 0.12]}>
        <circleGeometry args={[0.48, 64]} />
        <meshPhysicalMaterial color="#ffffff" transparent opacity={0.12} roughness={0.02} clearcoat={1} depthWrite={false} />
      </mesh>
      <P g={cyl(0.07, 0.07, 0.16, 20)} m={M.brass} p={[0, -0.58, 0]} />
      <P g={cyl(0.1, 0.1, 0.06, 6)} m={M.brass} p={[0, -0.67, 0]} />
    </group>
  );
};

// ================================================================================================ termostat
/** kotak termostat di plafon kulkas: rumah plastik putih, muka berskala, kenop bergerigi, LED status */
export const Thermostat: React.FC<{ knob: number; on: number }> = ({ knob, on }) => {
  const M = frMats();
  const led = useMemo(() => new THREE.MeshStandardMaterial({ color: "#1a2a1e", emissive: new THREE.Color("#3dff7a"), roughness: 0.3 }), []);
  led.emissiveIntensity = 1.4 * on;
  led.color.set(on > 0.5 ? "#9dffb8" : "#1a2a1e");
  return (
    <group>
      <P g={rb(0.34, 0.2, 0.08, 0.02)} m={M.white} />
      <mesh position={[-0.04, 0, 0.041]}>
        <circleGeometry args={[0.085, 48]} />
        <primitive object={M.dialFace} attach="material" />
      </mesh>
      <group position={[-0.04, 0, 0.05]} rotation={[0, 0, -knob]}>
        <P g={cyl(0.055, 0.058, 0.035, 36)} m={M.white} r={[Math.PI / 2, 0, 0]} />
        {Array.from({ length: 18 }, (_, i) => {
          const a = (i / 18) * Math.PI * 2;
          return <P key={i} g={rb(0.008, 0.012, 0.033, 0.002)} m={M.linerShade} p={[Math.cos(a) * 0.057, Math.sin(a) * 0.057, 0]} r={[0, 0, a]} />;
        })}
        <P g={rb(0.08, 0.016, 0.012, 0.005)} m={M.linerShade} p={[0, 0, 0.02]} />
        <P g={rb(0.012, 0.03, 0.004, 0.002)} m={M.cartonTop} p={[0, 0.035, 0.026]} />
      </group>
      <mesh geometry={sph(0.012, 16)} material={led} position={[0.1, 0.04, 0.04]} />
      {[0.1, 0.12, 0.14].map((x) => (
        <P key={x} g={rb(0.006, 0.05, 0.004, 0.002)} m={M.linerShade} p={[x, -0.04, 0.041]} />
      ))}
    </group>
  );
};

// ================================================================================================ bakteri
/**
 * Bakteri batang dengan flagela. `clock` = waktu efektif yang sudah diintegrasikan adegan (makin dingin makin lambat,
 * tanpa loncatan posisi); `activity` 1 = lincah, 0 = nyaris diam (amplitudo goyang). Posisi deterministik per indeks.
 */
export const Bacteria: React.FC<{ count?: number; clock: number; activity: number; spread?: number; color?: string }> = ({ count = 26, clock, activity, spread = 1.6, color = "#7ad36a" }) => {
  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, transparent: true, opacity: 0.92, clearcoat: 0.8, sheen: 0.6, sheenColor: new THREE.Color("#d9ffd0") }), [color]);
  const flag = useMemo(() => new THREE.MeshStandardMaterial({ color: "#b9e8a8", roughness: 0.6, transparent: true, opacity: 0.7 }), []);
  const body = cached("bact", () => new THREE.CapsuleGeometry(0.06, 0.2, 6, 16));
  const tail = tube(
    "flag",
    Array.from({ length: 14 }, (_, i) => [Math.sin(i * 0.9) * 0.025, -0.16 - i * 0.025, Math.cos(i * 0.9) * 0.02] as V3),
    0.005,
    60,
  );
  return (
    <group>
      {Array.from({ length: count }, (_, i) => {
        const tt = clock + rnd(i, 1) * 20;
        const base: V3 = [(rnd(i, 2) - 0.5) * spread * 2, (rnd(i, 3) - 0.5) * spread * 1.6, (rnd(i, 4) - 0.5) * spread];
        const p: V3 = [base[0] + Math.sin(tt * 0.9 + i) * 0.25, base[1] + Math.cos(tt * 0.7 + i * 1.3) * 0.2, base[2] + Math.sin(tt * 0.5 + i * 2.1) * 0.15];
        const wig = Math.sin(tt * 9 + i) * 0.25 * (0.15 + activity);
        return (
          <group key={i} position={p} rotation={[rnd(i, 5) * 3 + tt * 0.3, rnd(i, 6) * 3, rnd(i, 7) * 3 + wig]}>
            <mesh geometry={body} material={mat} />
            <mesh geometry={tail} material={flag} rotation={[0, tt * 6, wig]} />
          </group>
        );
      })}
    </group>
  );
};

// ================================================================================================ aliran panas
/**
 * Aliran panas/dingin: titik bercahaya terbang dari `from(i)` ke `to(i)` lewat lengkung (diangkat `lift`), warna berubah
 * `color` → `toColor`. Dipakai untuk "panas makanan dibuang", "panas dilepas ke udara", "menyerap panas".
 */
export const HeatFlow: React.FC<{
  count: number;
  time: number;
  from: (i: number) => V3;
  to: (i: number) => V3;
  lift?: number;
  speed?: number;
  color: string;
  toColor?: string;
  size?: number;
  opacity?: number;
  onTop?: boolean;
}> = ({ count, time, from, to, lift = 0.2, speed = 0.4, color, toColor, size = 0.03, opacity = 1, onTop = false }) => {
  const c0 = useMemo(() => new THREE.Color(color), [color]);
  const c1 = useMemo(() => new THREE.Color(toColor ?? color), [toColor, color]);
  const cols = useMemo(() => Array.from({ length: count }, () => new THREE.Color()), [count]);
  return (
    <Dots
      count={count}
      color={color}
      onTop={onTop}
      order={17}
      fn={(i) => {
        const u = (rnd(i, 1) + time * speed * (0.7 + 0.6 * rnd(i, 2))) % 1;
        const a = from(i);
        const b = to(i);
        const m: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + lift, (a[2] + b[2]) / 2];
        const q = 1 - u;
        const p: V3 = [q * q * a[0] + 2 * q * u * m[0] + u * u * b[0], q * q * a[1] + 2 * q * u * m[1] + u * u * b[1], q * q * a[2] + 2 * q * u * m[2] + u * u * b[2]];
        return { p, size: size * (0.5 + rnd(i, 3)), alpha: opacity * Math.sin(Math.PI * u), color: cols[i].copy(c0).lerp(c1, u) };
      }}
    />
  );
};
