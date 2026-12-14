/**
 * Mobil, kabin, manekin uji tabrak, dan air — untuk video "Cara Selamat Jika Mobil Tenggelam" (2026-12-12), bisa dipakai
 * ulang di topik otomotif/keselamatan lain.
 *  - `Sedan`: sedan prosedural (cat metalik clearcoat, kaca gelap, velg palang, lampu, spion, garis pintu, blok mesin
 *    di depan untuk sinar-X).
 *  - `Cabin`: interior (dasbor + panel instrumen, setir, jok kain bertekstur, konsol, panel pintu + tombol jendela
 *    listrik, kaca samping yang bisa turun, kaca depan, plafon, pilar) + `Seatbelt` yang bisa dilepas + gesper.
 *  - `Dummy`: manekin uji tabrak bersendi (dewasa/anak) dengan pose sudut sendi.
 *  - Air: `WaterSurface` (riak normal-map tileable), `WaterVolume` (kotak keruh), `LightShafts`, `Bubbles`, `Splash`.
 *  - `PressureArrows`, `GlassBreaker` (alat pegas + pemotong sabuk), `Cracks` (retak menjalar dari titik), `Shards`
 *    (butiran kaca tempered), `LaminatedSection`, `GlassLabel` (stiker kode kaca), `Phone`.
 * Satuan meter. Mobil: +x = depan, +y = atas, kemudi kanan (sisi -z, khas Indonesia).
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { canvasTex, clamp01, fbm, glowTex, rnd } from "./look.ts";
import { Dots, Smoke, type V3 } from "./stage.tsx";
import { XRay } from "./xray.tsx";

export const CAR = { floor: 0.32, belt: 0.97, roof: 1.41 };
export const DRIVER_Z = 0.38;
/** kaca samping pengemudi (bidang z tetap): tepi belakang x0, tepi depan bawah x1, tepi depan atas xTop */
export const WIN = { x0: -0.48, x1: 0.74, xTop: 0.36, y0: 0.975, y1: 1.35, z: 0.865, drop: 0.4 };
/** pusat duduk (panggul) pengemudi dan penumpang belakang */
export const DRIVER_HIP: V3 = [-0.14, 0.64, DRIVER_Z];
export const REAR_HIP: V3 = [-0.98, 0.62, 0.38];

// ------------------------------------------------------------------ cache geometri (ukuran tetap; animasi lewat transform)
const GEO = new Map<string, THREE.BufferGeometry>();
const geo = <T extends THREE.BufferGeometry>(key: string, make: () => T): T => {
  let g = GEO.get(key) as T | undefined;
  if (!g) {
    g = make();
    GEO.set(key, g);
  }
  return g;
};
const rbox = (w: number, h: number, d: number, r = 0.02, seg = 3) => geo(`rb${w}|${h}|${d}|${r}`, () => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3)));
const cyl = (rt: number, rb: number, h: number, n = 24) => geo(`cy${rt}|${rb}|${h}|${n}`, () => new THREE.CylinderGeometry(rt, rb, h, n));
const sph = (r: number, n = 24) => geo(`sp${r}|${n}`, () => new THREE.SphereGeometry(r, n, Math.round(n * 0.7)));
const cap = (r: number, len: number) => geo(`ca${r}|${len}`, () => new THREE.CapsuleGeometry(r, len, 6, 16));
const tor = (r: number, t: number) => geo(`to${r}|${t}`, () => new THREE.TorusGeometry(r, t, 14, 48));

// ------------------------------------------------------------------ tekstur prosedural
const dataTex = (t: THREE.Texture, repeat = 1) => {
  if (!t.userData.ready) {
    t.colorSpace = THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.needsUpdate = true;
    t.userData.ready = true;
  }
  t.repeat.set(repeat, repeat);
  return t;
};
/** peta normal riak air yang tileable (jumlah gelombang sinus berbilangan bulat) */
const waterNormal = () =>
  dataTex(
    canvasTex("water-normal", 256, (ctx, s) => {
      const H = (x: number, y: number) => {
        let h = 0;
        for (let k = 0; k < 9; k++) {
          const a = rnd(k, 41) * Math.PI * 2;
          const f = 1 + Math.floor(rnd(k, 42) * 6);
          const kx = Math.round(Math.cos(a) * f);
          const ky = Math.round(Math.sin(a) * f);
          h += Math.sin(((kx * x + ky * y) / s) * Math.PI * 2 + rnd(k, 43) * 6.28) / (1 + f * 0.5);
        }
        return h;
      };
      const img = ctx.createImageData(s, s);
      for (let y = 0; y < s; y++)
        for (let x = 0; x < s; x++) {
          const dx = H(x + 1, y) - H(x - 1, y);
          const dy = H(x, y + 1) - H(x, y - 1);
          const n = new THREE.Vector3(-dx * 2.2, -dy * 2.2, 1).normalize();
          const i = (y * s + x) * 4;
          img.data[i] = (n.x * 0.5 + 0.5) * 255;
          img.data[i + 1] = (n.y * 0.5 + 0.5) * 255;
          img.data[i + 2] = (n.z * 0.5 + 0.5) * 255;
          img.data[i + 3] = 255;
        }
      ctx.putImageData(img, 0, 0);
    }),
  );
/** kain jok: anyaman halus + noise */
const fabricTex = () => {
  const t = canvasTex("car-fabric", 256, (ctx, s) => {
    const img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const weave = ((x >> 1) + (y >> 1)) % 2 ? 1 : 0.86;
        const n = 0.8 + 0.4 * fbm(x / 24, y / 24, 2.2, 3);
        const v = Math.min(255, 255 * weave * n * 0.85);
        const i = (y * s + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  return t;
};
/** plastik interior bertekstur kulit jeruk (bump) */
const grainTex = () =>
  dataTex(
    canvasTex("car-grain", 256, (ctx, s) => {
      const img = ctx.createImageData(s, s);
      for (let y = 0; y < s; y++)
        for (let x = 0; x < s; x++) {
          const v = 128 + (fbm(x / 3.5, y / 3.5, 7.1, 3) - 0.5) * 160;
          const i = (y * s + x) * 4;
          img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
          img.data[i + 3] = 255;
        }
      ctx.putImageData(img, 0, 0);
    }),
    4,
  );
/** anyaman sabuk pengaman (garis memanjang) */
const strapTex = () => {
  const t = canvasTex("car-strap", 128, (ctx, s) => {
    ctx.fillStyle = "#2a2d31";
    ctx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 4) {
      ctx.fillStyle = x % 8 ? "#1b1d20" : "#34383d";
      ctx.fillRect(x, 0, 2, s);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 12);
  return t;
};
/** kepala manekin: kuning + penanda target hitam-kuning di sisi kepala */
const dummyHeadTex = (suit: string) =>
  canvasTex(`dummy-head-${suit}`, 512, (ctx, s, h) => {
    ctx.fillStyle = suit;
    ctx.fillRect(0, 0, s, h);
    const target = (cx: number, cy: number, r: number) => {
      ctx.fillStyle = "#151515";
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = suit;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, 0, Math.PI / 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, Math.PI, Math.PI * 1.5);
      ctx.fill();
      ctx.strokeStyle = "#151515";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    };
    // sisi kiri & kanan kepala (u = 0.25 / 0.75 pada sphere UV)
    target(s * 0.0, h * 0.42, 34);
    target(s * 0.5, h * 0.42, 34);
    target(s * 1.0, h * 0.42, 34);
    ctx.fillStyle = "rgba(0,0,0,.25)";
    for (let i = 0; i < 400; i++) ctx.fillRect(rnd(i, 3) * s, rnd(i, 4) * h, 1.5, 1.5);
  }, 256);

// ------------------------------------------------------------------ material (sekali per modul)
const makeMats = () => {
  const grain = grainTex();
  return {
    paint: new THREE.MeshPhysicalMaterial({ color: "#a7b1ba", metalness: 0.62, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.07 }),
    black: new THREE.MeshStandardMaterial({ color: "#121417", roughness: 0.5, metalness: 0.2 }),
    trim: new THREE.MeshStandardMaterial({ color: "#2a2e33", roughness: 0.42, metalness: 0.4 }),
    chrome: new THREE.MeshStandardMaterial({ color: "#c9d1d8", roughness: 0.32, metalness: 1 }),
    rim: new THREE.MeshStandardMaterial({ color: "#8d959c", roughness: 0.36, metalness: 1 }),
    rubber: new THREE.MeshStandardMaterial({ color: "#161616", roughness: 0.92 }),
    glass: new THREE.MeshPhysicalMaterial({ color: "#16252e", roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.38, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
    cabinGlass: new THREE.MeshPhysicalMaterial({ color: "#9fc6d6", roughness: 0.04, metalness: 0, transparent: true, opacity: 0.16, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
    head: new THREE.MeshStandardMaterial({ color: "#eaf4ff", emissive: "#cfe6ff", emissiveIntensity: 0.45, roughness: 0.2 }),
    tail: new THREE.MeshStandardMaterial({ color: "#5a0710", emissive: "#ff2030", emissiveIntensity: 0.4, roughness: 0.3 }),
    fabric: new THREE.MeshStandardMaterial({ color: "#454b54", roughness: 0.95, map: fabricTex() }),
    plastic: new THREE.MeshStandardMaterial({ color: "#26292e", roughness: 0.62, metalness: 0.05, bumpMap: grain, bumpScale: 0.6 }),
    plasticLight: new THREE.MeshStandardMaterial({ color: "#5d6168", roughness: 0.66, metalness: 0.03, bumpMap: grain, bumpScale: 0.4 }),
    headliner: new THREE.MeshStandardMaterial({ color: "#8f9196", roughness: 0.96 }),
    carpet: new THREE.MeshStandardMaterial({ color: "#1a1c1f", roughness: 1 }),
    red: new THREE.MeshStandardMaterial({ color: "#d4202c", roughness: 0.4 }),
    strap: new THREE.MeshStandardMaterial({ color: "#26292d", roughness: 0.82, map: strapTex() }),
    gauge: new THREE.MeshStandardMaterial({ color: "#06121a", emissive: "#3fb6ff", emissiveIntensity: 0.35, roughness: 0.3 }),
    screen: new THREE.MeshStandardMaterial({ color: "#05080c", emissive: "#2a6f9a", emissiveIntensity: 0.25, roughness: 0.15 }),
    metal: new THREE.MeshStandardMaterial({ color: "#7b8188", roughness: 0.45, metalness: 1 }),
  };
};
let MATS: ReturnType<typeof makeMats> | null = null;
export const carMats = () => (MATS ??= makeMats());

// ------------------------------------------------------------------ bentuk bodi (profil samping, diekstrusi selebar mobil)
const bodyGeo = () =>
  geo("car-body", () => {
    const s = new THREE.Shape();
    const ar = 0.42;
    s.moveTo(-2.22, 0.34);
    s.lineTo(-1.35 - ar, 0.34);
    s.absarc(-1.35, 0.33, ar, Math.PI, 0, true);
    s.lineTo(1.35 - ar, 0.34);
    s.absarc(1.35, 0.33, ar, Math.PI, 0, true);
    s.lineTo(2.2, 0.34);
    s.quadraticCurveTo(2.34, 0.4, 2.33, 0.58);
    s.lineTo(2.3, 0.7);
    s.quadraticCurveTo(2.22, 0.8, 1.9, 0.83);
    s.lineTo(1.05, 0.95);
    s.lineTo(-1.25, 0.98);
    s.lineTo(-1.98, 0.97);
    s.quadraticCurveTo(-2.28, 0.95, -2.31, 0.8);
    s.lineTo(-2.31, 0.5);
    s.quadraticCurveTo(-2.29, 0.36, -2.22, 0.34);
    const g = new THREE.ExtrudeGeometry(s, { depth: 1.62, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.07, bevelSegments: 6, curveSegments: 28 });
    g.translate(0, 0, -0.81);
    return g;
  });
const greenhouseGeo = () =>
  geo("car-greenhouse", () => {
    const s = new THREE.Shape();
    s.moveTo(1.08, 0.95);
    s.quadraticCurveTo(0.62, 1.27, 0.22, 1.405);
    s.lineTo(-0.72, 1.415);
    s.quadraticCurveTo(-1.12, 1.3, -1.44, 0.97);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 1.28, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.05, bevelSegments: 5, curveSegments: 24 });
    g.translate(0, 0, -0.64);
    return g;
  });
const roofGeo = () =>
  geo("car-roof", () => {
    const s = new THREE.Shape();
    s.moveTo(0.44, 1.3);
    s.quadraticCurveTo(0.33, 1.41, 0.2, 1.44);
    s.lineTo(-0.72, 1.448);
    s.quadraticCurveTo(-0.92, 1.42, -1.0, 1.3);
    s.lineTo(-0.92, 1.3);
    s.quadraticCurveTo(-0.82, 1.4, -0.7, 1.41);
    s.lineTo(0.18, 1.405);
    s.quadraticCurveTo(0.3, 1.38, 0.37, 1.3);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 1.3, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.035, bevelSegments: 4, curveSegments: 20 });
    g.translate(0, 0, -0.65);
    return g;
  });

const Wheel: React.FC<{ at: V3; side: 1 | -1 }> = ({ at, side }) => {
  const m = carMats();
  return (
    <group position={at} rotation={[Math.PI / 2, 0, 0]}>
      <mesh geometry={cyl(0.32, 0.32, 0.22, 40)} material={m.rubber} castShadow />
      <mesh geometry={tor(0.3, 0.035)} material={m.rubber} position={[0, 0.11 * side, 0]} rotation={[Math.PI / 2, 0, 0]} />
      <mesh geometry={cyl(0.215, 0.215, 0.226, 40)} material={m.black} />
      <group position={[0, 0.115 * side, 0]}>
        <mesh geometry={cyl(0.205, 0.205, 0.012, 40)} material={m.rim} />
        {Array.from({ length: 5 }, (_, i) => (
          <mesh key={i} geometry={rbox(0.04, 0.02, 0.19, 0.008)} material={m.rim} rotation={[0, (i / 5) * Math.PI * 2, 0]} position={[Math.sin((i / 5) * Math.PI * 2) * 0.1, 0.012 * side, Math.cos((i / 5) * Math.PI * 2) * 0.1]} />
        ))}
        <mesh geometry={cyl(0.05, 0.05, 0.03, 24)} material={m.chrome} position={[0, 0.015 * side, 0]} />
        <mesh geometry={tor(0.2, 0.012)} material={m.chrome} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.012 * side, 0]} />
      </group>
    </group>
  );
};

/** blok mesin di ruang mesin depan (terlihat saat sinar-X); `glow` = sorotan "paling berat" */
export const Engine: React.FC<{ glow?: number; color?: string }> = ({ glow = 0, color = "#ffb547" }) => {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#6d737a", roughness: 0.42, metalness: 0.9, emissive: new THREE.Color(color) }), [color]);
  mat.emissiveIntensity = glow * 0.55;
  const m = carMats();
  return (
    <group position={[1.62, 0.6, 0]}>
      <mesh geometry={rbox(0.62, 0.42, 0.66, 0.05)} material={mat} castShadow />
      <mesh geometry={rbox(0.5, 0.12, 0.6, 0.03)} material={mat} position={[0, 0.27, 0]} />
      {[-0.2, -0.07, 0.07, 0.2].map((z) => (
        <mesh key={z} geometry={cyl(0.03, 0.03, 0.12)} material={m.black} position={[0.0, 0.38, z]} />
      ))}
      <mesh geometry={cyl(0.13, 0.13, 0.08, 32)} material={m.metal} position={[0.33, 0.0, 0.22]} rotation={[0, 0, Math.PI / 2]} />
      <mesh geometry={rbox(0.22, 0.3, 0.12, 0.03)} material={m.black} position={[-0.1, 0.05, -0.42]} />
    </group>
  );
};

/** sedan lengkap. `xray` membuat bodi tembus pandang (mesin tetap padat). */
export const Sedan: React.FC<{ xray?: number; xrayColor?: string; engineGlow?: number; lights?: number; children?: React.ReactNode }> = ({ xray = 0, xrayColor = "#7fe3ff", engineGlow = 0, lights = 1, children }) => {
  const m = carMats();
  return (
    <group>
      <XRayShell amount={xray} color={xrayColor}>
        <mesh geometry={bodyGeo()} material={m.paint} castShadow receiveShadow />
        <mesh geometry={greenhouseGeo()} material={m.glass} />
        <mesh geometry={roofGeo()} material={m.paint} castShadow />
        {[1, -1].map((sd) => (
          <group key={sd}>
            {/* pilar B hitam + bingkai jendela */}
            <mesh geometry={rbox(0.09, 0.43, 0.02, 0.008)} material={m.black} position={[-0.3, 1.18, 0.705 * sd]} rotation={[0.1 * sd, 0, 0]} />
            {/* garis pintu & handel */}
            {[1.02, -0.3, -1.22].map((x) => (
              <mesh key={x} geometry={rbox(0.006, 0.56, 0.006, 0.002)} material={m.black} position={[x, 0.66, 0.9 * sd]} />
            ))}
            {[0.42, -0.82].map((x) => (
              <mesh key={x} geometry={rbox(0.15, 0.025, 0.02, 0.008)} material={m.chrome} position={[x, 0.86, 0.905 * sd]} />
            ))}
            {/* spion */}
            <mesh geometry={rbox(0.12, 0.09, 0.2, 0.03)} material={m.paint} position={[0.86, 1.03, 0.95 * sd]} />
            <mesh geometry={rbox(0.02, 0.07, 0.16, 0.01)} material={m.chrome} position={[0.8, 1.03, 0.97 * sd]} />
            {/* lampu */}
            <mesh geometry={rbox(0.08, 0.08, 0.36, 0.03)} material={m.head} position={[2.27, 0.68, 0.6 * sd]} rotation={[0, 0.18 * sd, 0]} />
            <mesh geometry={rbox(0.06, 0.09, 0.38, 0.025)} material={m.tail} position={[-2.3, 0.82, 0.6 * sd]} />
            {/* pelapis lengkung roda */}
            {[1.35, -1.35].map((x) => (
              <mesh key={x} geometry={tor(0.42, 0.035)} material={m.black} position={[x, 0.33, 0.83 * sd]} />
            ))}
          </group>
        ))}
        <mesh geometry={rbox(0.05, 0.16, 0.86, 0.02)} material={m.black} position={[2.33, 0.5, 0]} />
        <mesh geometry={rbox(0.04, 0.05, 1.5, 0.02)} material={m.black} position={[2.36, 0.36, 0]} />
        <mesh geometry={rbox(0.04, 0.05, 1.5, 0.02)} material={m.black} position={[-2.37, 0.4, 0]} />
        <mesh geometry={rbox(0.02, 0.12, 0.34, 0.01)} material={m.trim} position={[-2.36, 0.62, 0]} />
      </XRayShell>
      <Wheel at={[1.35, 0.32, 0.79]} side={1} />
      <Wheel at={[-1.35, 0.32, 0.79]} side={1} />
      <Wheel at={[1.35, 0.32, -0.79]} side={-1} />
      <Wheel at={[-1.35, 0.32, -0.79]} side={-1} />
      {xray > 0.05 ? <Engine glow={engineGlow} /> : null}
      {lights > 0 ? <pointLight position={[2.6, 0.68, 0]} intensity={2.2 * lights} distance={5} color="#d8ecff" /> : null}
      {children}
    </group>
  );
};

// sinar-X sederhana untuk cangkang mobil (memakai xray.tsx)
const XRayShell: React.FC<{ amount: number; color: string; children: React.ReactNode }> = ({ amount, color, children }) =>
  amount > 0.001 ? (
    <XRay amount={amount} color={color}>
      {children}
    </XRay>
  ) : (
    <group>{children}</group>
  );

// ------------------------------------------------------------------ kabin
const dashGeo = () =>
  geo("car-dash", () => {
    const s = new THREE.Shape();
    s.moveTo(0.58, 0.93);
    s.quadraticCurveTo(0.66, 1.0, 0.82, 1.0);
    s.lineTo(1.02, 0.99);
    s.lineTo(1.06, 0.9);
    s.lineTo(1.02, 0.52);
    s.lineTo(0.82, 0.52);
    s.quadraticCurveTo(0.7, 0.66, 0.66, 0.78);
    s.quadraticCurveTo(0.6, 0.84, 0.58, 0.93);
    const g = new THREE.ExtrudeGeometry(s, { depth: 1.54, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 3, curveSegments: 16 });
    g.translate(0, 0, -0.77);
    return g;
  });
const winGeo = () =>
  geo("car-win", () => {
    const s = new THREE.Shape();
    s.moveTo(WIN.x0, WIN.y0);
    s.lineTo(WIN.x1, WIN.y0);
    s.quadraticCurveTo((WIN.x1 + WIN.xTop) / 2 - 0.04, (WIN.y0 + WIN.y1) / 2 + 0.04, WIN.xTop, WIN.y1);
    s.lineTo(WIN.x0 + 0.04, WIN.y1);
    s.quadraticCurveTo(WIN.x0, WIN.y1, WIN.x0, WIN.y1 - 0.04);
    s.closePath();
    return new THREE.ShapeGeometry(s, 16);
  });
const rearWinGeo = () =>
  geo("car-win-rear", () => {
    const s = new THREE.Shape();
    s.moveTo(-1.38, 0.98);
    s.lineTo(-0.6, 0.98);
    s.lineTo(-0.6, 1.33);
    s.lineTo(-1.0, 1.33);
    s.quadraticCurveTo(-1.25, 1.2, -1.38, 0.98);
    return new THREE.ShapeGeometry(s, 12);
  });

const Seat: React.FC<{ at: V3; width?: number; recline?: number }> = ({ at, width = 0.5, recline = 0.2 }) => {
  const m = carMats();
  return (
    <group position={at}>
      <mesh geometry={rbox(0.52, 0.13, width, 0.05)} material={m.fabric} position={[0.02, -0.04, 0]} castShadow />
      <mesh geometry={rbox(0.5, 0.06, width + 0.04, 0.02)} material={m.plastic} position={[0.02, -0.14, 0]} />
      <group position={[-0.24, 0.02, 0]} rotation={[0, 0, recline]}>
        <mesh geometry={rbox(0.13, 0.64, width, 0.05)} material={m.fabric} position={[0, 0.32, 0]} castShadow />
        {width < 0.6
          ? [1, -1].map((sd) => <mesh key={sd} geometry={rbox(0.16, 0.5, 0.07, 0.03)} material={m.fabric} position={[0.03, 0.3, (width / 2 - 0.02) * sd]} />)
          : null}
        {(width < 0.6 ? [0] : [-0.42, 0, 0.42]).map((z) => (
          <group key={z} position={[0, 0.76, z]}>
            <mesh geometry={rbox(0.11, 0.18, 0.27, 0.05)} material={m.fabric} position={[0, 0.06, 0]} />
            <mesh geometry={cyl(0.008, 0.008, 0.12)} material={m.chrome} position={[0, -0.07, 0.07]} />
            <mesh geometry={cyl(0.008, 0.008, 0.12)} material={m.chrome} position={[0, -0.07, -0.07]} />
          </group>
        ))}
      </group>
    </group>
  );
};

/** panel pintu bagian dalam; `switchPress` 0..1 menekan tombol jendela, `spark` → percikan korslet */
const DoorPanel: React.FC<{ x: number; len: number; side: 1 | -1; switches?: boolean; switchPress?: number }> = ({ x, len, side, switches = false, switchPress = 0 }) => {
  const m = carMats();
  const z = 0.84 * side;
  return (
    <group>
      <mesh geometry={rbox(len, 0.66, 0.07, 0.03)} material={m.plasticLight} position={[x, 0.64, z]} receiveShadow />
      <mesh geometry={rbox(len - 0.08, 0.2, 0.02, 0.01)} material={m.fabric} position={[x, 0.82, z - 0.04 * side]} />
      <mesh geometry={rbox(len, 0.05, 0.12, 0.02)} material={m.plastic} position={[x, 0.97, z + 0.01 * side]} />
      <mesh geometry={rbox(len * 0.48, 0.07, 0.13, 0.03)} material={m.plastic} position={[x - len * 0.06, 0.73, z - 0.07 * side]} />
      <mesh geometry={rbox(0.12, 0.03, 0.02, 0.01)} material={m.chrome} position={[x + len * 0.28, 0.87, z - 0.04 * side]} />
      <mesh geometry={cyl(0.075, 0.075, 0.02, 32)} material={m.black} position={[x + len * 0.3, 0.46, z - 0.04 * side]} rotation={[Math.PI / 2, 0, 0]} />
      {switches ? (
        <group position={[x + len * 0.1, 0.772, z - 0.08 * side]}>
          <mesh geometry={rbox(0.16, 0.02, 0.07, 0.008)} material={m.trim} />
          {[0.045, -0.015].map((dx, i) => (
            <mesh key={dx} geometry={rbox(0.035, 0.014, 0.024, 0.005)} material={m.black} position={[dx, 0.015, 0]} rotation={[0, 0, i === 0 ? -0.35 * switchPress : 0]} />
          ))}
        </group>
      ) : null}
    </group>
  );
};

export type CabinProps = {
  /** kaca pengemudi turun 0..1 */
  windowDown?: number;
  /** sembunyikan kaca pengemudi (sudah pecah) */
  windowGone?: boolean;
  switchPress?: number;
  rearWindowDown?: number;
  /** tampilkan jok belakang & panel pintu belakang */
  rear?: boolean;
  /** potongan (cutaway): sisi penumpang (-z) dibuka agar kabin terlihat dari samping, tepi potong bercahaya */
  cut?: boolean;
  cutColor?: string;
};
export const Cabin: React.FC<CabinProps> = ({ windowDown = 0, windowGone = false, switchPress = 0, rearWindowDown = 0, rear = true, cut = true, cutColor = "#2fe0c0" }) => {
  const m = carMats();
  const edge = useMemo(() => new THREE.MeshBasicMaterial({ color: cutColor, toneMapped: false }), [cutColor]);
  const pillar = (a: [number, number], b: [number, number], z: number, key: string) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    return <mesh key={key} geometry={rbox(0.08, len, 0.07, 0.025)} material={m.plasticLight} position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z]} rotation={[0, 0, Math.atan2(-dx, dy)]} />;
  };
  const sides: (1 | -1)[] = cut ? [1] : [1, -1];
  // garis tepi potongan (profil bodi pada bidang z = -0.86)
  const rim: [number, number][] = [[1.0, 0.34], [-1.55, 0.34], [-1.55, 0.98], [-1.42, 0.98], [-1.0, 1.36], [-0.72, 1.45], [0.22, 1.44], [0.62, 1.27], [1.08, 0.96], [1.0, 0.34]];
  return (
    <group>
      {/* lantai & plafon */}
      <mesh geometry={rbox(2.7, 0.05, 1.7, 0.02)} material={m.carpet} position={[-0.2, CAR.floor, 0]} receiveShadow />
      <mesh geometry={rbox(2.7, 0.06, 1.78, 0.02)} material={m.paint} position={[-0.2, CAR.floor - 0.06, 0]} />
      <mesh geometry={rbox(2.3, 0.03, 1.66, 0.01)} material={m.headliner} position={[-0.25, CAR.roof, 0]} />
      <mesh geometry={rbox(2.0, 0.04, 1.74, 0.015)} material={m.paint} position={[-0.25, CAR.roof + 0.035, 0]} />
      {/* dasbor */}
      <mesh geometry={dashGeo()} material={m.plastic} castShadow receiveShadow />
      <mesh geometry={rbox(0.16, 0.08, 0.44, 0.04)} material={m.plastic} position={[0.76, 1.0, DRIVER_Z]} />
      <mesh geometry={rbox(0.01, 0.1, 0.32, 0.005)} material={m.gauge} position={[0.69, 0.93, DRIVER_Z]} />
      <mesh geometry={rbox(0.02, 0.15, 0.25, 0.01)} material={m.screen} position={[0.67, 0.86, 0.02]} rotation={[0, 0, 0.25]} />
      {[-0.68, -0.18, 0.18, 0.62].map((z) => (
        <mesh key={z} geometry={rbox(0.03, 0.05, 0.12, 0.01)} material={m.black} position={[0.66, 0.9, z]} />
      ))}
      {/* setir */}
      <group position={[0.47, 0.93, DRIVER_Z]} rotation={[0, 0, -0.42]}>
        <mesh geometry={cyl(0.025, 0.03, 0.34)} material={m.plastic} position={[0.17, 0, 0]} rotation={[0, 0, Math.PI / 2]} />
        <group rotation={[0, Math.PI / 2, 0]}>
          <mesh geometry={tor(0.185, 0.022)} material={m.plastic} castShadow />
          <mesh geometry={cyl(0.07, 0.075, 0.06, 32)} material={m.plastic} rotation={[Math.PI / 2, 0, 0]} />
          {[0, 2.2, -2.2].map((a) => (
            <mesh key={a} geometry={rbox(0.15, 0.028, 0.02, 0.008)} material={m.plastic} rotation={[0, 0, a + Math.PI / 2]} position={[Math.cos(a + Math.PI / 2) * 0.1, Math.sin(a + Math.PI / 2) * 0.1, 0]} />
          ))}
        </group>
      </group>
      {/* konsol tengah & tuas */}
      <mesh geometry={rbox(0.85, 0.24, 0.22, 0.04)} material={m.plastic} position={[0.18, 0.44, 0]} />
      <mesh geometry={cyl(0.012, 0.016, 0.14)} material={m.chrome} position={[0.3, 0.62, 0]} />
      <mesh geometry={sph(0.03)} material={m.black} position={[0.3, 0.7, 0]} />
      {/* jok */}
      <Seat at={[-0.12, 0.52, DRIVER_Z]} />
      {!cut ? <Seat at={[-0.12, 0.52, -DRIVER_Z]} /> : null}
      {rear ? <Seat at={[-0.98, 0.5, 0]} width={1.4} recline={0.24} /> : null}
      {/* panel pintu */}
      <DoorPanel x={0.12} len={1.2} side={1} switches switchPress={switchPress} />
      {!cut ? <DoorPanel x={0.12} len={1.2} side={-1} /> : null}
      {rear ? <DoorPanel x={-0.98} len={0.82} side={1} /> : null}
      {rear && !cut ? <DoorPanel x={-0.98} len={0.82} side={-1} /> : null}
      {/* pilar & rel atap */}
      {sides.map((sd) => (
        <group key={sd}>
          {pillar([WIN.x1 + 0.04, WIN.y0], [WIN.xTop - 0.04, CAR.roof], 0.8 * sd, "a")}
          {pillar([WIN.x0 - 0.06, WIN.y0], [WIN.x0 - 0.1, CAR.roof], 0.8 * sd, "b")}
          <mesh geometry={rbox(2.1, 0.06, 0.08, 0.02)} material={m.plasticLight} position={[-0.3, CAR.roof - 0.02, 0.8 * sd]} />
        </group>
      ))}
      {/* kaca: pengemudi (bisa turun), penumpang, belakang, depan */}
      {!windowGone ? <mesh geometry={winGeo()} material={m.cabinGlass} position={[0, -WIN.drop * clamp01(windowDown), WIN.z]} /> : null}
      {!cut ? <mesh geometry={winGeo()} material={m.cabinGlass} position={[0, 0, -WIN.z]} /> : null}
      {rear ? <mesh geometry={rearWinGeo()} material={m.cabinGlass} position={[0, -0.36 * clamp01(rearWindowDown), WIN.z]} /> : null}
      {rear && !cut ? <mesh geometry={rearWinGeo()} material={m.cabinGlass} position={[0, 0, -WIN.z]} /> : null}
      <mesh geometry={geo("car-windshield", () => new THREE.PlaneGeometry(1.62, 0.78))} material={m.cabinGlass} position={[0.69, 1.19, 0]} rotation={[0, Math.PI / 2, 0.98]} />
      {/* kulit bodi sisi pengemudi (luar pintu) */}
      <mesh geometry={rbox(1.3, 0.62, 0.03, 0.01)} material={m.paint} position={[0.12, 0.66, 0.9]} />
      {rear ? <mesh geometry={rbox(0.92, 0.62, 0.03, 0.01)} material={m.paint} position={[-0.98, 0.66, 0.9]} /> : null}
      {/* tepi potongan bercahaya */}
      {cut
        ? rim.slice(1).map((b, i) => {
            const a = rim[i];
            const dx = b[0] - a[0];
            const dy = b[1] - a[1];
            return <mesh key={`rim${i}`} geometry={rbox(0.006, Math.hypot(dx, dy) + 0.006, 0.006, 0.0025)} material={edge} position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, -0.86]} rotation={[0, 0, Math.atan2(-dx, dy)]} />;
          })
        : null}
    </group>
  );
};

/** tanggul jalan di seberang sungai: jalan, pagar pembatas (sebagian jebol), lampu jalan, siluet pohon */
export const Embankment: React.FC<{ z: number; y?: number; broken?: number; side?: 1 | -1 }> = ({ z, y = 0, broken = 0, side = -1 }) => {
  const mats = useMemo(
    () => ({
      soil: new THREE.MeshStandardMaterial({ color: "#16211c", roughness: 1 }),
      road: new THREE.MeshStandardMaterial({ color: "#1c1f24", roughness: 0.85 }),
      rail: new THREE.MeshStandardMaterial({ color: "#9aa3aa", roughness: 0.35, metalness: 0.9 }),
      post: new THREE.MeshStandardMaterial({ color: "#4a5056", roughness: 0.6, metalness: 0.5 }),
      tree: new THREE.MeshStandardMaterial({ color: "#0b1612", roughness: 1 }),
      lamp: new THREE.MeshStandardMaterial({ color: "#ffe2b0", emissive: "#ffcf8a", emissiveIntensity: 1.2 }),
    }),
    [],
  );
  const glow = useMemo(() => new THREE.SpriteMaterial({ map: glowTex(), color: "#ffcf8a", transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending }), []);
  const dz = side; // arah menjauh dari kamera
  return (
    <group position={[0, y, z]}>
      {/* lereng tanggul */}
      <mesh material={mats.soil} position={[0, 0.9, 1.6 * dz]} rotation={[0.42 * dz, 0, 0]}>
        <boxGeometry args={[60, 0.4, 5]} />
      </mesh>
      <mesh material={mats.road} position={[0, 1.95, 4.2 * dz]}>
        <boxGeometry args={[60, 0.2, 3]} />
      </mesh>
      {/* pagar pembatas: tiang + rel bergelombang, celah jebol di tengah */}
      {Array.from({ length: 31 }, (_, i) => {
        const x = (i - 15) * 1.6;
        const gap = Math.abs(x) < 2.4;
        return (
          <group key={i} position={[x, 2.05, 2.9 * dz]}>
            {!gap ? <mesh material={mats.post} position={[0, 0.3, 0]}><boxGeometry args={[0.08, 0.6, 0.08]} /></mesh> : null}
            {!gap ? <mesh material={mats.rail} position={[0.8, 0.5, -0.06 * dz]}><boxGeometry args={[1.6, 0.18, 0.04]} /></mesh> : null}
            {gap && x < 0 ? <mesh material={mats.rail} position={[0.5, 0.35, -0.5 * dz]} rotation={[0, 0.7 * broken * dz, -0.4 * broken]}><boxGeometry args={[1.4, 0.18, 0.04]} /></mesh> : null}
          </group>
        );
      })}
      {/* lampu jalan */}
      {[-18, -9, 0, 9, 18].map((x) => (
        <group key={x} position={[x + 4, 2.05, 5.4 * dz]}>
          <mesh material={mats.post} position={[0, 2.2, 0]}><cylinderGeometry args={[0.05, 0.07, 4.4, 8]} /></mesh>
          <mesh material={mats.post} position={[0, 4.35, -0.5 * dz]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.035, 0.035, 1.0, 8]} /></mesh>
          <mesh material={mats.lamp} position={[0, 4.28, -0.95 * dz]}><boxGeometry args={[0.35, 0.08, 0.18]} /></mesh>
          <sprite material={glow} position={[0, 4.2, -0.95 * dz]} scale={[2.4, 2.4, 2.4]} />
          <pointLight position={[0, 4.0, -1.0 * dz]} intensity={3} distance={9} color="#ffcf8a" />
        </group>
      ))}
      {/* siluet pohon */}
      {Array.from({ length: 26 }, (_, i) => {
        const x = (rnd(i, 131) - 0.5) * 56;
        const h = 3 + rnd(i, 132) * 4;
        return (
          <group key={`t${i}`} position={[x, 2.0, (7 + rnd(i, 133) * 4) * dz]}>
            <mesh material={mats.tree} position={[0, h * 0.25, 0]}><cylinderGeometry args={[0.08, 0.14, h * 0.5, 6]} /></mesh>
            <mesh material={mats.tree} position={[0, h * 0.62, 0]} scale={[1, 1.2, 1]}><icosahedronGeometry args={[h * 0.32, 1]} /></mesh>
          </group>
        );
      })}
    </group>
  );
};

/** dasar sungai: batu & rumput air, terlihat samar menembus air keruh */
export const Riverbed: React.FC<{ y: number; center?: V3; size?: number }> = ({ y, center = [0, 0, 0], size = 16 }) => {
  const mats = useMemo(
    () => ({
      bed: new THREE.MeshStandardMaterial({ color: "#1d2b26", roughness: 1 }),
      rock: new THREE.MeshStandardMaterial({ color: "#36423f", roughness: 0.9 }),
      weed: new THREE.MeshStandardMaterial({ color: "#2c5a3a", roughness: 0.8 }),
    }),
    [],
  );
  return (
    <group position={[center[0], y, center[2]]}>
      <mesh material={mats.bed} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[size * 3, size * 3]} />
      </mesh>
      {Array.from({ length: 70 }, (_, i) => (
        <mesh key={i} material={mats.rock} position={[(rnd(i, 141) - 0.5) * size * 2, 0.05, (rnd(i, 142) - 0.5) * size * 2]} scale={[0.2 + rnd(i, 143) * 0.7, 0.12 + rnd(i, 144) * 0.35, 0.2 + rnd(i, 145) * 0.6]}>
          <dodecahedronGeometry args={[1, 1]} />
        </mesh>
      ))}
      {Array.from({ length: 140 }, (_, i) => (
        <mesh key={`w${i}`} material={mats.weed} position={[(rnd(i, 151) - 0.5) * size * 2, 0.4, (rnd(i, 152) - 0.5) * size * 2]} rotation={[(rnd(i, 153) - 0.5) * 0.5, 0, (rnd(i, 154) - 0.5) * 0.5]}>
          <cylinderGeometry args={[0.006, 0.02, 0.8 + rnd(i, 155) * 0.8, 4]} />
        </mesh>
      ))}
    </group>
  );
};

// ------------------------------------------------------------------ sabuk pengaman
const BELT_ANCHOR: V3 = [-0.47, 1.2, 0.74];
const BELT_ON: V3[] = [BELT_ANCHOR, [-0.3, 1.2, 0.62], [-0.12, 1.1, 0.52], [0.0, 0.9, 0.38], [0.0, 0.74, 0.22], [-0.1, 0.64, 0.13]];
const LAP_ON: V3[] = [[-0.1, 0.64, 0.13], [0.0, 0.76, 0.28], [0.0, 0.76, 0.5], [-0.16, 0.6, 0.66]];
const BELT_OFF: V3[] = [BELT_ANCHOR, [-0.47, 1.12, 0.74], [-0.47, 1.04, 0.74], [-0.46, 0.96, 0.74], [-0.45, 0.88, 0.75], [-0.44, 0.8, 0.75]];
const LAP_OFF: V3[] = [[-0.44, 0.8, 0.75], [-0.4, 0.68, 0.74], [-0.3, 0.6, 0.72], [-0.16, 0.6, 0.66]];
const lerp3 = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const Strap: React.FC<{ pts: V3[] }> = ({ pts }) => {
  const m = carMats();
  const g = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 48, 0.018, 6, false), [pts]);
  return <mesh geometry={g} material={m.strap} scale={[1, 1, 1]} />;
};
/**
 * Sabuk 3 titik pengemudi. `on` 1 = terpasang, 0 = tergulung ke pilar. `press` 0..1 menekan tombol merah.
 * Geometri sabuk dibuat ulang per frame selama bergerak (bentuk berubah) — hanya saat 0<on<1 (beberapa detik).
 */
export const Seatbelt: React.FC<{ on: number; press?: number; glow?: number }> = ({ on, press = 0, glow = 0 }) => {
  const m = carMats();
  const k = clamp01(on);
  const q = Math.round(k * 40) / 40; // kuantisasi → maksimal 41 geometri
  const sh = useMemo(() => BELT_ON.map((p, i) => lerp3(BELT_OFF[i], p, q)), [q]);
  const lap = useMemo(() => LAP_ON.map((p, i) => lerp3(LAP_OFF[i], p, q)), [q]);
  const tongue = sh[sh.length - 1];
  const glowMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#2fe0c0", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), []);
  glowMat.opacity = 0.5 * glow;
  return (
    <group>
      <Strap pts={sh} />
      <Strap pts={lap} />
      {/* ring-D di pilar */}
      <mesh geometry={rbox(0.05, 0.08, 0.02, 0.01)} material={m.chrome} position={BELT_ANCHOR} />
      {/* lidah logam */}
      <mesh geometry={rbox(0.05, 0.07, 0.012, 0.006)} material={m.chrome} position={tongue} rotation={[0, -0.6, 0.3]} />
      {/* gesper + tombol merah */}
      <group position={[-0.1, 0.58, 0.1]} rotation={[0, -0.6, 0.2]}>
        <mesh geometry={rbox(0.06, 0.1, 0.04, 0.015)} material={m.black} />
        <mesh geometry={rbox(0.035, 0.02, 0.03, 0.006)} material={m.red} position={[0, 0.052 - 0.008 * press, 0]} />
      </group>
      {glow > 0.01 ? <mesh geometry={geo("belt-glow", () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(BELT_ON.map((p) => new THREE.Vector3(...p))), 48, 0.03, 6, false))} material={glowMat} /> : null}
    </group>
  );
};

// ------------------------------------------------------------------ manekin uji tabrak
/** [sendi x, y, z (rad), siku/lutut (rad)] */
export type Limb = [number, number, number, number];
export type Pose = { spine: number; twist: number; head: [number, number]; lArm: Limb; rArm: Limb; lLeg: Limb; rLeg: Limb };
export const SEATED: Pose = {
  spine: -0.22,
  twist: 0,
  head: [0.12, 0],
  lArm: [-1.25, 0, 0.12, -0.7],
  rArm: [-1.25, 0, -0.12, -0.7],
  lLeg: [-1.25, 0, 0.06, 1.25],
  rLeg: [-1.25, 0, -0.06, 1.25],
};
export const posePart = (p: Partial<Pose>): Pose => ({ ...SEATED, ...p });
export const mixPose = (a: Pose, b: Pose, k: number): Pose => {
  const l = (x: number, y: number) => x + (y - x) * k;
  const L = (x: Limb, y: Limb): Limb => [l(x[0], y[0]), l(x[1], y[1]), l(x[2], y[2]), l(x[3], y[3])];
  return { spine: l(a.spine, b.spine), twist: l(a.twist, b.twist), head: [l(a.head[0], b.head[0]), l(a.head[1], b.head[1])], lArm: L(a.lArm, b.lArm), rArm: L(a.rArm, b.rArm), lLeg: L(a.lLeg, b.lLeg), rLeg: L(a.rLeg, b.rLeg) };
};
const dummyMats = (suit: string) => ({
  suit: new THREE.MeshStandardMaterial({ color: suit, roughness: 0.5, metalness: 0.05 }),
  joint: new THREE.MeshStandardMaterial({ color: "#1a1b1d", roughness: 0.55, metalness: 0.3 }),
  head: new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.45, map: dummyHeadTex(suit) }),
});
const DM = new Map<string, ReturnType<typeof dummyMats>>();

const Arm: React.FC<{ limb: Limb; side: 1 | -1; mats: ReturnType<typeof dummyMats> }> = ({ limb, side, mats }) => (
  <group position={[0.215 * side, 0.43, 0]} rotation={[limb[0], limb[1], limb[2]]}>
    <mesh geometry={sph(0.055)} material={mats.joint} />
    <mesh geometry={cap(0.046, 0.2)} material={mats.suit} position={[0, -0.15, 0]} castShadow />
    <group position={[0, -0.3, 0]} rotation={[limb[3], 0, 0]}>
      <mesh geometry={sph(0.043)} material={mats.joint} />
      <mesh geometry={cap(0.04, 0.17)} material={mats.suit} position={[0, -0.14, 0]} castShadow />
      <mesh geometry={cyl(0.034, 0.034, 0.03)} material={mats.joint} position={[0, -0.26, 0]} />
      <mesh geometry={rbox(0.065, 0.1, 0.035, 0.015)} material={mats.suit} position={[0, -0.32, 0.005]} castShadow />
      <mesh geometry={rbox(0.022, 0.06, 0.03, 0.01)} material={mats.suit} position={[0.03 * side, -0.29, 0.03]} rotation={[0.5, 0, 0.3 * side]} />
    </group>
  </group>
);
const Leg: React.FC<{ limb: Limb; side: 1 | -1; mats: ReturnType<typeof dummyMats> }> = ({ limb, side, mats }) => (
  <group position={[0.1 * side, -0.03, 0]} rotation={[limb[0], limb[1], limb[2]]}>
    <mesh geometry={sph(0.075)} material={mats.joint} />
    <mesh geometry={cap(0.07, 0.28)} material={mats.suit} position={[0, -0.22, 0]} castShadow />
    <group position={[0, -0.43, 0]} rotation={[limb[3], 0, 0]}>
      <mesh geometry={sph(0.06)} material={mats.joint} />
      <mesh geometry={cap(0.055, 0.28)} material={mats.suit} position={[0, -0.21, 0]} castShadow />
      <mesh geometry={rbox(0.1, 0.07, 0.24, 0.03)} material={mats.joint} position={[0, -0.43, 0.06]} castShadow />
    </group>
  </group>
);
/** manekin uji tabrak (tinggi ±1,75 m; `child` ±1,1 m). Lokal: panggul di titik asal, menghadap +z. */
/** material manekin hologram simulasi (kaca teal tembus + sendi bercahaya) */
const holoDummyMats = () => ({
  suit: new THREE.MeshStandardMaterial({ color: "#0e3f45", emissive: "#2fe0c0", emissiveIntensity: 0.32, roughness: 0.25, metalness: 0.3, transparent: true, opacity: 0.6 }),
  joint: new THREE.MeshStandardMaterial({ color: "#bffaf0", emissive: "#2fe0c0", emissiveIntensity: 0.9, roughness: 0.3 }),
  head: new THREE.MeshStandardMaterial({ color: "#0e3f45", emissive: "#2fe0c0", emissiveIntensity: 0.38, roughness: 0.25, metalness: 0.3, transparent: true, opacity: 0.62 }),
});
export const Dummy: React.FC<{ pose?: Pose; child?: boolean; position?: V3; rotation?: V3; glow?: number; holo?: boolean }> = ({ pose = SEATED, child = false, position = [0, 0, 0], rotation = [0, 0, 0], holo = false }) => {
  const suit = holo ? "holo" : child ? "#ee7a22" : "#e8b51b";
  let mats = DM.get(suit);
  if (!mats) {
    mats = holo ? holoDummyMats() : dummyMats(suit);
    DM.set(suit, mats);
  }
  return (
    <group position={position} rotation={rotation} scale={child ? 0.62 : 1}>
      <mesh geometry={rbox(0.34, 0.16, 0.22, 0.06)} material={mats.suit} castShadow />
      <mesh geometry={rbox(0.36, 0.04, 0.23, 0.015)} material={mats.joint} position={[0, 0.07, 0]} />
      <Leg limb={pose.lLeg} side={1} mats={mats} />
      <Leg limb={pose.rLeg} side={-1} mats={mats} />
      <group position={[0, 0.08, 0]} rotation={[pose.spine, pose.twist, 0]}>
        <mesh geometry={cyl(0.11, 0.12, 0.14, 24)} material={mats.joint} position={[0, 0.08, 0]} />
        <mesh geometry={rbox(0.38, 0.3, 0.22, 0.07)} material={mats.suit} position={[0, 0.3, 0]} castShadow />
        {[0.24, 0.31, 0.38].map((y) => (
          <mesh key={y} geometry={rbox(0.3, 0.012, 0.01, 0.004)} material={mats.joint} position={[0, y, 0.112]} />
        ))}
        <mesh geometry={cyl(0.038, 0.045, 0.09)} material={mats.joint} position={[0, 0.5, 0]} />
        <group position={[0, 0.55, 0]} rotation={[pose.head[0], pose.head[1], 0]}>
          <mesh geometry={sph(0.1, 32)} material={mats.head} position={[0, 0.1, 0]} scale={[1, 1.24, 1.08]} rotation={[0, -Math.PI / 2, 0]} castShadow />
          <mesh geometry={sph(0.02)} material={mats.suit} position={[0, 0.09, 0.105]} scale={[1, 1.3, 1]} />
          <mesh geometry={rbox(0.12, 0.05, 0.06, 0.02)} material={mats.suit} position={[0, 0.0, 0.05]} />
        </group>
        <Arm limb={pose.lArm} side={1} mats={mats} />
        <Arm limb={pose.rArm} side={-1} mats={mats} />
      </group>
    </group>
  );
};

// ------------------------------------------------------------------ air
/** permukaan air beriak (normal map bergulir dari waktu). Terlihat dari atas maupun bawah. */
export const WaterSurface: React.FC<{ y: number; size?: number; time: number; color?: string; opacity?: number; center?: V3; tile?: number }> = ({
  y,
  size = 60,
  time,
  color = "#1f4f57",
  opacity = 0.86,
  center = [0, 0, 0],
  tile = 26,
}) => {
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.16,
        metalness: 0.0,
        transparent: true,
        opacity,
        normalMap: waterNormal().clone(),
        normalScale: new THREE.Vector2(1.3, 1.3),
        side: THREE.DoubleSide,
        depthWrite: false,
        envMapIntensity: 0.32,
      }),
    [color, opacity],
  );
  const nm = mat.normalMap as THREE.Texture;
  nm.wrapS = nm.wrapT = THREE.RepeatWrapping;
  nm.repeat.set(tile, tile);
  nm.offset.set(time * 0.035, time * 0.022);
  nm.needsUpdate = nm.version === 0;
  return (
    <mesh position={[center[0], y, center[2]]} rotation={[-Math.PI / 2, 0, 0]} material={mat} renderOrder={6}>
      <planeGeometry args={[size, size]} />
    </mesh>
  );
};
/** kotak air keruh (dari `bottom` sampai `top`); mewarnai benda yang terendam bila dilihat dari luar air */
export const WaterVolume: React.FC<{ top: number; bottom: number; w: number; d: number; at?: V3; color?: string; opacity?: number; inside?: boolean }> = ({ top, bottom, w, d, at = [0, 0, 0], color = "#123f45", opacity = 0.45, inside = false }) => {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color, transparent: true, opacity, roughness: 0.95, envMapIntensity: 0.08, depthWrite: false, side: inside ? THREE.BackSide : THREE.FrontSide }), [color, opacity, inside]);
  const h = Math.max(0.001, top - bottom);
  return <mesh geometry={geo("unit-box", () => new THREE.BoxGeometry(1, 1, 1))} material={mat} position={[at[0], bottom + h / 2, at[2]]} scale={[w, h, d]} renderOrder={5} />;
};
/** berkas cahaya bulan menembus air dari permukaan, bergoyang pelan */
export const LightShafts: React.FC<{ y: number; time: number; count?: number; spread?: number; color?: string; opacity?: number; center?: V3 }> = ({ y, time, count = 9, spread = 6, color = "#9ee8e0", opacity = 0.12, center = [0, 0, 0] }) => {
  const tex = useMemo(
    () =>
      canvasTex("shaft", 64, (ctx, s, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, "rgba(255,255,255,1)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, s, h);
        const g2 = ctx.createLinearGradient(0, 0, s, 0);
        g2.addColorStop(0, "rgba(0,0,0,1)");
        g2.addColorStop(0.5, "rgba(0,0,0,0)");
        g2.addColorStop(1, "rgba(0,0,0,1)");
        ctx.globalCompositeOperation = "destination-out";
        ctx.fillStyle = g2;
        ctx.fillRect(0, 0, s, h);
      }, 256),
    [],
  );
  const mats = useMemo(() => Array.from({ length: count }, () => new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })), [count, tex, color]);
  return (
    <group position={center}>
      {mats.map((m, i) => {
        const x = (rnd(i, 61) - 0.5) * spread;
        const z = (rnd(i, 62) - 0.5) * spread;
        m.opacity = opacity * (0.5 + 0.5 * Math.sin(time * 0.6 + i * 1.9));
        const w = 0.4 + rnd(i, 63) * 0.9;
        return (
          <mesh key={i} material={m} position={[x, y - 3, z]} rotation={[0.18 * Math.sin(time * 0.3 + i), (i / count) * Math.PI, 0.12 + 0.05 * Math.sin(time * 0.4 + i)]} scale={[w, 6, 1]}>
            <planeGeometry args={[1, 1]} />
          </mesh>
        );
      })}
    </group>
  );
};
/** gelembung naik dari sumber (kotak `box` di sekitar `from`) */
export const Bubbles: React.FC<{ from: V3; box?: V3; count?: number; rise?: number; time: number; size?: number; opacity?: number; speed?: number; top?: number }> = ({
  from,
  box = [0.4, 0.05, 0.4],
  count = 80,
  rise = 1.2,
  time,
  size = 0.03,
  opacity = 0.7,
  speed = 0.5,
  top = 1e9,
}) => (
  <Dots
    count={count}
    color="#d9fbff"
    order={9}
    fn={(i) => {
      const life = rise / (speed * (0.6 + 0.8 * rnd(i, 71)));
      const ph = (((time + rnd(i, 72) * life) % life) + life) % life;
      const k = ph / life;
      const y = Math.min(top, from[1] + (rnd(i, 73) - 0.5) * box[1] + k * rise);
      return {
        p: [from[0] + (rnd(i, 74) - 0.5) * box[0] + Math.sin(ph * 6 + i) * 0.02, y, from[2] + (rnd(i, 75) - 0.5) * box[2] + Math.cos(ph * 5 + i) * 0.02],
        size: size * (0.5 + rnd(i, 76) * 1.2),
        alpha: opacity * Math.sin(Math.PI * k) * (y >= top ? 0 : 1),
      };
    }}
  />
);
/** cipratan saat benda menghantam air: butir terlempar parabola + kabut semprot */
export const Splash: React.FC<{ at: V3; t: number; count?: number; power?: number }> = ({ at, t, count = 260, power = 1 }) => (
  <>
    <Dots
      count={count}
      color="#e6fbff"
      order={9}
      fn={(i) => {
        const a = rnd(i, 81) * Math.PI * 2;
        const sp = (1.2 + rnd(i, 82) * 3.2) * power;
        const up = (2 + rnd(i, 83) * 4.5) * power;
        const tt = Math.max(0, t - rnd(i, 84) * 0.15);
        const y = at[1] + up * tt - 4.9 * tt * tt;
        return {
          p: [at[0] + Math.cos(a) * sp * tt * 1.1, Math.max(at[1], y), at[2] + Math.sin(a) * sp * tt * 0.8],
          size: 0.05 + rnd(i, 85) * 0.08,
          alpha: t <= 0 ? 0 : y < at[1] ? 0 : 0.85 * Math.max(0, 1 - tt / 1.4),
        };
      }}
    />
    {t > 0 ? <Smoke from={at} count={18} life={2.2} rise={1.6 * power} spread={1.4} size={1.3} color="#e3f4f6" opacity={0.35 * Math.max(0, 1 - t / 2.4)} start={0} /> : null}
  </>
);

// ------------------------------------------------------------------ panah tekanan air
/**
 * Panah tekanan menekan bidang (mis. pintu) dari luar: kisi `nx`×`ny` di persegi (pusat `at`, lebar `w`, tinggi `h`)
 * pada bidang ⟂ `dir` (sumbu x atau z). Panjang ∝ kedalaman di bawah permukaan `level`; di atas air tak tampak.
 */
export const PressureArrows: React.FC<{ at: V3; w: number; h: number; level: number; dir: "x" | "z"; sign?: 1 | -1; scale?: number; color?: string; nx?: number; ny?: number; pulse?: number }> = ({
  at,
  w,
  h,
  level,
  dir,
  sign = 1,
  scale = 1,
  color = "#55c8ff",
  nx = 5,
  ny = 4,
  pulse = 0,
}) => {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.45, roughness: 0.35, transparent: true, opacity: 0.92 }), [color]);
  const items: React.ReactNode[] = [];
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++) {
      const u = (i + 0.5) / nx - 0.5;
      const v = (j + 0.5) / ny - 0.5;
      const y = at[1] + v * h;
      const depth = level - y;
      if (depth <= 0.02) continue;
      const len = (0.12 + depth * 0.9) * scale * (1 + 0.06 * Math.sin(pulse + i + j));
      const off = 0.04 + len;
      const pos: V3 = dir === "z" ? [at[0] + u * w, y, at[2] + sign * off] : [at[0] + sign * off, y, at[2] + u * w];
      const rot: V3 = dir === "z" ? [sign > 0 ? Math.PI / 2 : -Math.PI / 2, 0, 0] : [0, 0, sign > 0 ? -Math.PI / 2 : Math.PI / 2];
      items.push(
        <group key={`${i}-${j}`} position={pos} rotation={rot}>
          <mesh geometry={cyl(0.016, 0.016, 1, 10)} material={mat} position={[0, 0, 0]} scale={[1, len, 1]} />
          <mesh geometry={cyl(0, 0.05, 0.11, 14)} material={mat} position={[0, -len / 2 - 0.05, 0]} rotation={[Math.PI, 0, 0]} />
        </group>,
      );
    }
  return <group>{items}</group>;
};

// ------------------------------------------------------------------ alat & kaca
/** alat pemecah kaca pegas (badan oranye beralur, ujung baja runcing, pengait pemotong sabuk). Lokal: ujung di +y. */
export const GlassBreaker: React.FC<{ fire?: number }> = ({ fire = 0 }) => {
  const m = carMats();
  const body = useMemo(() => new THREE.MeshStandardMaterial({ color: "#ff6a13", roughness: 0.45, metalness: 0.05, bumpMap: grainTex(), bumpScale: 0.3 }), []);
  return (
    <group>
      <mesh geometry={cap(0.017, 0.085)} material={body} castShadow />
      {[-0.03, -0.012, 0.006, 0.024].map((y) => (
        <mesh key={y} geometry={tor(0.0175, 0.003)} material={m.black} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} />
      ))}
      <mesh geometry={cyl(0.012, 0.016, 0.02)} material={m.black} position={[0, 0.058, 0]} />
      <mesh geometry={cyl(0.0035, 0.008, 0.016)} material={m.chrome} position={[0, 0.074 + 0.006 * fire, 0]} />
      <mesh geometry={cyl(0, 0.0035, 0.008)} material={m.chrome} position={[0, 0.086 + 0.006 * fire, 0]} />
      <group position={[0.018, -0.03, 0]}>
        <mesh geometry={rbox(0.02, 0.05, 0.012, 0.005)} material={body} />
        <mesh geometry={rbox(0.006, 0.03, 0.004, 0.001)} material={m.chrome} position={[0.006, 0, 0]} rotation={[0, 0, 0.4]} />
      </group>
    </group>
  );
};

/** pola retakan: garis radial bercabang + lingkar laba-laba dari `origin` (2D lokal bidang), terungkap sesuai `progress` */
export const Cracks: React.FC<{ origin: [number, number]; radius: number; progress: number; seed?: number; rings?: number; color?: string; opacity?: number; clip?: (x: number, y: number) => boolean }> = ({
  origin,
  radius,
  progress,
  seed = 1,
  rings = 4,
  color = "#eaf8ff",
  opacity = 0.9,
  clip,
}) => {
  const { g, order } = useMemo(() => {
    const segs: { a: [number, number]; b: [number, number]; d: number }[] = [];
    const N = 14;
    const angles: number[] = [];
    for (let i = 0; i < N; i++) angles.push((i / N) * Math.PI * 2 + (rnd(i, seed) - 0.5) * 0.4);
    const radial: [number, number][][] = angles.map((a, i) => {
      const pts: [number, number][] = [[origin[0], origin[1]]];
      let r = 0;
      let ang = a;
      while (r < radius) {
        r += radius * (0.08 + 0.08 * rnd(pts.length + i * 31, seed + 2));
        ang += (rnd(pts.length + i * 17, seed + 3) - 0.5) * 0.35;
        pts.push([origin[0] + Math.cos(ang) * r, origin[1] + Math.sin(ang) * r]);
      }
      return pts;
    });
    radial.forEach((pts) => {
      for (let k = 1; k < pts.length; k++) segs.push({ a: pts[k - 1], b: pts[k], d: Math.hypot(pts[k][0] - origin[0], pts[k][1] - origin[1]) });
    });
    for (let ring = 1; ring <= rings; ring++) {
      const rr = (ring / (rings + 1)) * radius;
      for (let i = 0; i < N; i++) {
        const pa = radial[i];
        const pb = radial[(i + 1) % N];
        const pick = (pts: [number, number][]) => pts.reduce((best, p) => (Math.abs(Math.hypot(p[0] - origin[0], p[1] - origin[1]) - rr) < Math.abs(Math.hypot(best[0] - origin[0], best[1] - origin[1]) - rr) ? p : best), pts[0]);
        if (rnd(i + ring * 7, seed + 5) < 0.75) segs.push({ a: pick(pa), b: pick(pb), d: rr });
      }
    }
    const kept = clip ? segs.filter((s) => clip(s.a[0], s.a[1]) && clip(s.b[0], s.b[1])) : segs;
    kept.sort((x, y) => x.d - y.d);
    const arr = new Float32Array(kept.length * 6);
    kept.forEach((s, i) => arr.set([s.a[0], s.a[1], 0, s.b[0], s.b[1], 0], i * 6));
    const gg = new THREE.BufferGeometry();
    gg.setAttribute("position", new THREE.BufferAttribute(arr, 3));
    return { g: gg, order: kept.map((s) => s.d) };
  }, [origin, radius, seed, rings, clip]);
  const mat = useMemo(() => new THREE.LineBasicMaterial({ color, transparent: true, depthWrite: false }), [color]);
  mat.opacity = opacity;
  const R = progress * radius * 1.05;
  let n = 0;
  while (n < order.length && order[n] <= R) n++;
  g.setDrawRange(0, n * 2);
  return <lineSegments geometry={g} material={mat} renderOrder={12} />;
};

/** butiran kaca tempered: kubus kecil di bidang kaca (2D lokal, persegi panjang), berhamburan saat `burst` 0→1 */
export const Shards: React.FC<{ rect: [number, number, number, number]; burst: number; count?: number; inward?: number; seed?: number; clip?: (x: number, y: number) => boolean }> = ({ rect, burst, count = 260, inward = 1, seed = 3, clip }) => {
  const mesh = useMemo(() => {
    const mm = new THREE.InstancedMesh(geo("shard", () => new RoundedBoxGeometry(1, 1, 1, 1, 0.12)), new THREE.MeshPhysicalMaterial({ color: "#cfe9f2", roughness: 0.1, metalness: 0, transparent: true, opacity: 0.75, clearcoat: 1 }), count);
    mm.frustumCulled = false;
    return mm;
  }, [count]);
  const o = useMemo(() => new THREE.Object3D(), []);
  for (let i = 0; i < count; i++) {
    let x = rect[0] + rnd(i, seed) * (rect[2] - rect[0]);
    let y = rect[1] + rnd(i, seed + 1) * (rect[3] - rect[1]);
    if (clip && !clip(x, y)) {
      x = (rect[0] + rect[2]) / 2;
      y = rect[1] + 0.02;
    }
    const k = clamp01(burst);
    const delay = rnd(i, seed + 2) * 0.25;
    const kk = clamp01((k - delay) / (1 - delay));
    o.position.set(x + (rnd(i, seed + 3) - 0.5) * 0.25 * kk, y - 0.5 * kk * kk * (0.6 + rnd(i, seed + 4)), (0.15 + 0.5 * rnd(i, seed + 5)) * kk * inward);
    o.rotation.set(kk * 6 * rnd(i, seed + 6), kk * 5 * rnd(i, seed + 7), kk * 4);
    const s = 0.012 + 0.012 * rnd(i, seed + 8);
    o.scale.set(s, s, 0.006);
    if (k <= 0) o.scale.setScalar(0);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  return <primitive object={mesh} />;
};

/** penampang kaca laminasi: kaca – film PVB – kaca, `apart` 0..1 memisahkan lapisan */
export const LaminatedSection: React.FC<{ apart: number; w?: number; h?: number }> = ({ apart, w = 1.6, h = 1.0 }) => {
  const glassM = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#a8dcea", roughness: 0.08, metalness: 0, transparent: true, opacity: 0.42, clearcoat: 1, emissive: "#14404c", emissiveIntensity: 0.6 }), []);
  const pvb = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#ffd77a", roughness: 0.35, transparent: true, opacity: 0.7, emissive: "#6a4a10", emissiveIntensity: 0.25 }), []);
  const gap = 0.02 + 0.32 * apart;
  return (
    <group>
      <mesh geometry={rbox(w, h, 0.05, 0.012)} material={glassM} position={[0, 0, gap]} castShadow />
      <mesh geometry={rbox(w * 0.995, h * 0.995, 0.014, 0.005)} material={pvb} />
      <mesh geometry={rbox(w, h, 0.05, 0.012)} material={glassM} position={[0, 0, -gap]} castShadow />
    </group>
  );
};

/** stiker kode kaca (cetak sandblast putih di sudut bawah jendela) */
export const GlassLabel: React.FC<{ kind: "TEMPERED" | "LAMINATED"; size?: number; glow?: number; color?: string }> = ({ kind, size = 0.3, glow = 0, color = "#ffffff" }) => {
  const tex = useMemo(
    () =>
      canvasTex(`glass-label-${kind}`, 512, (ctx, s, h) => {
        ctx.clearRect(0, 0, s, h);
        ctx.fillStyle = "rgba(235,245,250,.92)";
        ctx.strokeStyle = "rgba(235,245,250,.92)";
        ctx.lineWidth = 5;
        ctx.strokeRect(14, 14, s - 28, h - 28);
        ctx.font = "800 44px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("SAFETY GLASS", s / 2, 74);
        ctx.font = "900 82px sans-serif";
        ctx.fillText(kind, s / 2, 168);
        ctx.font = "600 34px monospace";
        ctx.fillText(kind === "TEMPERED" ? "AS2  M-T  43R-001" : "AS1  M-L  43R-002", s / 2, 222);
        ctx.font = "600 30px monospace";
        ctx.fillText("· · · ·  DOT 0000  · · ·", s / 2, 262);
      }, 300),
    [kind],
  );
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }), [tex]);
  mat.color.set(color).multiplyScalar(0.85 + 0.6 * glow);
  return (
    <mesh material={mat} renderOrder={13}>
      <planeGeometry args={[size, size * (300 / 512)]} />
    </mesh>
  );
};

/** ponsel (kaca hitam, bingkai logam, layar panggilan darurat 112) */
export const Phone: React.FC<{ screen?: number }> = ({ screen = 1 }) => {
  const m = carMats();
  const tex = useMemo(
    () =>
      canvasTex("phone-call", 256, (ctx, s, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, "#14324a");
        g.addColorStop(1, "#06121c");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, s, h);
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.font = "600 26px sans-serif";
        ctx.fillText("Memanggil…", s / 2, 120);
        ctx.font = "800 72px sans-serif";
        ctx.fillText("112", s / 2, 200);
        ctx.fillStyle = "#e5303c";
        ctx.beginPath();
        ctx.arc(s / 2, h - 90, 34, 0, Math.PI * 2);
        ctx.fill();
      }, 520),
    [],
  );
  const scr = useMemo(() => new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), [tex]);
  scr.color.setScalar(0.25 + 0.75 * screen);
  return (
    <group>
      <mesh geometry={rbox(0.074, 0.152, 0.009, 0.008)} material={m.chrome} castShadow />
      <mesh geometry={rbox(0.07, 0.148, 0.0095, 0.007)} material={m.black} />
      <mesh material={scr} position={[0, 0, 0.0052]}>
        <planeGeometry args={[0.064, 0.138]} />
      </mesh>
    </group>
  );
};

/** busa/riak putih di garis air sekeliling benda (elips rx×rz di ketinggian y) */
export const Foam: React.FC<{ at: V3; rx: number; rz: number; time: number; count?: number; opacity?: number }> = ({ at, rx, rz, time, count = 420, opacity = 0.7 }) => (
  <Dots
    count={count}
    color="#e8fbff"
    order={8}
    fn={(i) => {
      const a = rnd(i, 161) * Math.PI * 2;
      const spread = 1 + 0.35 * rnd(i, 162) + 0.12 * Math.sin(time * 1.5 + i);
      return {
        p: [at[0] + Math.cos(a) * rx * spread, at[1] + 0.01, at[2] + Math.sin(a) * rz * spread],
        size: 0.04 + 0.08 * rnd(i, 163),
        alpha: opacity * (0.4 + 0.6 * rnd(i, 164)) * (0.6 + 0.4 * Math.sin(time * 2 + i * 1.3)),
      };
    }}
  />
);
