/**
 * Kit pembuatan objek: cache material & geometri sadar-gaya, komponen <P> (part),
 * dan konteks gaya. Semua objek gabungan di props/ dibangun dari sini.
 */
import React, { createContext, useContext, useMemo } from "react";
import * as THREE from "three";
import type { StyleName } from "../scene/catalog.ts";
import { STYLE_DEFS, type MatKind, type StyleDef } from "./styles.ts";
import { grade } from "./textures.ts";

// Gaya modern: color management sRGB → linear aktif (pencahayaan fisik + tone mapping di SceneCanvas).
THREE.ColorManagement.enabled = true;

// ---------- material ----------
const matCache = new Map<string, THREE.Material>();
export const getMat = (colorIn: string, kind: MatKind, opacityIn = 1): THREE.Material => {
  const color = grade(colorIn);
  // kuantisasi agar opacity dinamis per frame tidak membuat material tanpa batas
  const opacity = Math.round(Math.min(1, Math.max(0, opacityIn)) * 20) / 20;
  const key = `${color}|${kind}|${opacity}`;
  const hit = matCache.get(key);
  if (hit) return hit;
  let m: THREE.Material;
  if (kind === "sky") {
    // benda langit: unlit & kebal fog
    m = new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, fog: false });
  } else if (kind === "basic") {
    m = new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
  } else {
    m = new THREE.MeshStandardMaterial({
      color,
      roughness: kind === "flat" ? 0.9 : kind === "gloss" ? 0.32 : kind === "glass" ? 0.1 : 0.62,
      metalness: 0,
      flatShading: kind === "flat",
      emissive: kind === "glow" ? new THREE.Color(color) : new THREE.Color("#000000"),
      emissiveIntensity: kind === "glow" ? 0.6 : 0,
      transparent: kind === "glass" || opacity < 1,
      opacity: kind === "glass" ? Math.min(opacity, 0.85) : opacity,
      depthWrite: !(kind === "glass" || opacity < 1),
    });
  }
  matCache.set(key, m);
  return m;
};

// ---------- geometri ----------
const geoCache = new Map<string, THREE.BufferGeometry>();
const cached = (key: string, make: () => THREE.BufferGeometry) => {
  const hit = geoCache.get(key);
  if (hit) return hit;
  const g = make();
  geoCache.set(key, g);
  return g;
};

export const roundedRectShape = (w: number, h: number, r: number) => {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  r = Math.min(r, w / 2, h / 2);
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
};

export type Geo = ReturnType<typeof makeGeo>;
/** Factory geometri. lo=true → segmen rendah (faset low-poly). */
export const makeGeo = (lo: boolean) => {
  const k = lo ? "lo" : "hi";
  const seg = (hi: number, low: number) => (lo ? low : hi);
  return {
    lo,
    sphere: (r: number, ws = seg(28, 8), hs = seg(20, 6)) =>
      cached(`sph${k}${r},${ws},${hs}`, () => new THREE.SphereGeometry(r, ws, hs)),
    hemi: (r: number) =>
      cached(`hemi${k}${r}`, () => new THREE.SphereGeometry(r, seg(28, 8), seg(14, 4), 0, Math.PI * 2, 0, Math.PI / 2)),
    /** tudung bola (rambut): thetaLen dalam kelipatan PI */
    cap: (r: number, thetaLen: number) =>
      cached(`capb${k}${r},${thetaLen}`, () =>
        new THREE.SphereGeometry(r, seg(28, 8), seg(20, 5), 0, Math.PI * 2, 0, Math.PI * thetaLen),
      ),
    capsule: (r: number, l: number) =>
      cached(`cap${k}${r},${l}`, () => new THREE.CapsuleGeometry(r, l, seg(6, 2), seg(14, 6))),
    cyl: (rt: number, rb: number, h: number, s?: number, open = false) =>
      cached(`cyl${k}${rt},${rb},${h},${s},${open}`, () =>
        new THREE.CylinderGeometry(rt, rb, h, s ?? seg(28, 7), 1, open),
      ),
    cone: (r: number, h: number, s?: number, open = false) =>
      cached(`cone${k}${r},${h},${s},${open}`, () => new THREE.ConeGeometry(r, h, s ?? seg(24, 7), 1, open)),
    box: (w: number, h: number, d: number) => cached(`box${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)),
    /** kotak membulat (clay); low-poly → bevel 1 segmen */
    rbox: (w: number, h: number, d: number, r = 0.06) =>
      cached(`rbox${k}${w},${h},${d},${r}`, () => {
        const b = Math.min(r * 0.6, w / 3, h / 3, d / 3);
        const g = new THREE.ExtrudeGeometry(roundedRectShape(w - 2 * b, h - 2 * b, r * 0.5), {
          depth: Math.max(d - 2 * b, 0.001),
          bevelEnabled: true,
          bevelThickness: b,
          bevelSize: b,
          bevelSegments: lo ? 1 : 3,
          curveSegments: lo ? 2 : 6,
        });
        g.center();
        return g;
      }),
    torus: (R: number, t: number, arc = Math.PI * 2) =>
      cached(`tor${k}${R},${t},${arc}`, () => new THREE.TorusGeometry(R, t, seg(10, 4), seg(28, 10), arc)),
    ico: (r: number, detail = 0) => cached(`ico${r},${detail}`, () => new THREE.IcosahedronGeometry(r, detail)),
    dodeca: (r: number) => cached(`dod${r}`, () => new THREE.DodecahedronGeometry(r, 0)),
    plane: (w: number, h: number) => cached(`pl${w},${h}`, () => new THREE.PlaneGeometry(w, h)),
    circle: (r: number) => cached(`cir${k}${r}`, () => new THREE.CircleGeometry(r, seg(40, 10))),
    ring: (ri: number, ro: number) => cached(`ring${k}${ri},${ro}`, () => new THREE.RingGeometry(ri, ro, seg(40, 10))),
    /** irisan pai */
    pie: (r: number, h: number, a0: number, a: number) =>
      cached(`pie${k}${r},${h},${a0},${a}`, () => new THREE.CylinderGeometry(r, r, h, seg(40, 10), 1, false, a0, a)),
    heart: (depth = 0.12) =>
      cached(`heart${k}${depth}`, () => {
        const s = new THREE.Shape();
        s.moveTo(0.25, 0.25);
        s.bezierCurveTo(0.25, 0.25, 0.2, 0, 0, 0);
        s.bezierCurveTo(-0.3, 0, -0.3, 0.35, -0.3, 0.35);
        s.bezierCurveTo(-0.3, 0.55, -0.1, 0.77, 0.25, 0.95);
        s.bezierCurveTo(0.6, 0.77, 0.8, 0.55, 0.8, 0.35);
        s.bezierCurveTo(0.8, 0.35, 0.8, 0, 0.5, 0);
        s.bezierCurveTo(0.35, 0, 0.25, 0.25, 0.25, 0.25);
        const g = new THREE.ExtrudeGeometry(s, {
          depth,
          bevelEnabled: true,
          bevelThickness: 0.06,
          bevelSize: 0.05,
          bevelSegments: lo ? 1 : 3,
          curveSegments: lo ? 4 : 12,
        });
        g.center();
        g.rotateZ(Math.PI);
        return g;
      }),
    star: (ro: number, ri: number, depth: number, n = 5) =>
      cached(`star${k}${ro},${ri},${depth},${n}`, () => {
        const s = new THREE.Shape();
        for (let i = 0; i < n * 2; i++) {
          const r = i % 2 ? ri : ro;
          const a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2;
          if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        s.closePath();
        const g = new THREE.ExtrudeGeometry(s, {
          depth,
          bevelEnabled: true,
          bevelThickness: depth * 0.35,
          bevelSize: depth * 0.3,
          bevelSegments: lo ? 1 : 3,
        });
        g.center();
        return g;
      }),
    /** ekstrusi bentuk bebas dari titik 2D (untuk petir, perisai, dll.) */
    extrude: (key: string, pts: [number, number][], depth: number, bevel = 0.03) =>
      cached(`ext${k}${key}`, () => {
        const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
        const g = new THREE.ExtrudeGeometry(s, {
          depth,
          bevelEnabled: bevel > 0,
          bevelThickness: bevel,
          bevelSize: bevel,
          bevelSegments: lo ? 1 : 3,
          curveSegments: lo ? 4 : 16,
        });
        g.center();
        return g;
      }),
    lathe: (key: string, pts: [number, number][], s?: number) =>
      cached(`lathe${k}${key}`, () =>
        new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), s ?? seg(32, 8)),
      ),
    tube: (key: string, pts: [number, number, number][], r: number) =>
      cached(`tube${k}${key}`, () => {
        const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
        return new THREE.TubeGeometry(c, seg(48, 16), r, seg(10, 5), false);
      }),
  };
};

// ---------- konteks gaya ----------
type StyleCtxValue = { def: StyleDef; geo: Geo; geoHi: Geo };
const StyleCtx = createContext<StyleCtxValue | null>(null);

export const StyleProvider: React.FC<{ style: StyleName; children: React.ReactNode }> = ({ style, children }) => {
  const value = useMemo(() => {
    const def = STYLE_DEFS[style];
    return { def, geo: makeGeo(def.lowSeg), geoHi: makeGeo(false) };
  }, [style]);
  return <StyleCtx.Provider value={value}>{children}</StyleCtx.Provider>;
};

export const useStyleDef = () => {
  const v = useContext(StyleCtx);
  if (!v) throw new Error("useStyleDef harus di dalam <StyleProvider>");
  return v;
};

export type Role = "prop" | "char" | "icon";
/** g = geometri, m(color, kind?) = material sesuai peran objek dalam gaya aktif */
export const useKit = (role: Role = "prop") => {
  const { def, geo, geoHi } = useStyleDef();
  const kind = def[role];
  // faset low-poly hanya untuk alam/props; karakter & ikon selalu halus (tampilan modern)
  const g = role === "prop" ? geo : geoHi;
  const m = (color: string, k?: MatKind, opacity?: number) => getMat(color, k ?? kind, opacity);
  return { g, m, def, kind };
};

// ---------- part ----------
type PartProps = {
  g: THREE.BufferGeometry;
  m: THREE.Material;
  p?: [number, number, number];
  r?: [number, number, number];
  s?: number | [number, number, number];
  shadow?: boolean;
  children?: React.ReactNode;
};
/** Satu bagian mesh. Primitif hanya dipakai lewat ini, di dalam objek gabungan. */
export const P: React.FC<PartProps> = ({ g, m, p, r, s, shadow = true, children }) => (
  <mesh
    geometry={g}
    material={m}
    position={p}
    rotation={r}
    scale={typeof s === "number" ? [s, s, s] : s}
    castShadow={shadow}
    receiveShadow
  >
    {children}
  </mesh>
);

export const PI = Math.PI;
export const deg = (d: number) => (d * PI) / 180;
