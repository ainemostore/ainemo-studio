/**
 * Latar siap pakai untuk templat manekin-aksi (audit langkah 3, 2026-12-15): RUMAH · DAPUR · LORONG · STUDIO.
 * Rumah & dapur = ruangan cutaway (dinding belakang + kiri, sisi depan & kanan terbuka) di panggung gelap bergradien
 * + grid pemindai + bokeh (pola kamar kos video "Buka Pintu Kulkas", yang lolos cek layar penuh).
 * Area aksi manekin: x −1,6…+1,8, z 0…0,8 (bebas perabot). Lantai diperpanjang ke depan agar bawah layar selalu terisi.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { Fridge } from "./fridge.tsx";
import { Hall } from "./hall.tsx";
import { HALL_D, useHotelMats } from "./hotel.tsx";
import { Hud } from "./labels.tsx";
import { canvasTex, fbm, rnd } from "./look.ts";
import { Backdrop, Bokeh, Camera, CineCanvas, GridWall, type CamKey, type V3 } from "./stage.tsx";
import { PALETTES } from "./templates.tsx";

export type LatarId = "rumah" | "dapur" | "lorong" | "studio";
export const LATAR_IDS: LatarId[] = ["rumah", "dapur", "lorong", "studio"];
/** rentang x lantai yang boleh dilalui manekin + pusat area aksi */
export const LATAR_AREA: Record<LatarId, { x0: number; x1: number; z: number }> = {
  rumah: { x0: -1.6, x1: 1.9, z: 0.35 },
  dapur: { x0: -1.6, x1: 1.9, z: 0.35 },
  lorong: { x0: -7.0, x1: 7.0, z: 0.15 },
  studio: { x0: -4.5, x1: 4.5, z: 0.3 },
};

const ROOM_W = 4.6;
const ROOM_D = 3.6;
const CEIL = 2.65;
const Z_BACK = -ROOM_D / 2;
const X_LEFT = -ROOM_W / 2;

// ------------------------------------------------------------------ geometri ber-cache
const geoCache = new Map<string, THREE.BufferGeometry>();
const G = (k: string, fn: () => THREE.BufferGeometry) => {
  let g = geoCache.get(k);
  if (!g) {
    g = fn();
    geoCache.set(k, g);
  }
  return g;
};
const rb = (w: number, h: number, d: number, r = 0.01) =>
  G(`rb${w}|${h}|${d}|${r}`, () => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)));
const cyl = (rt: number, rbot: number, h: number, seg = 24) => G(`cy${rt}|${rbot}|${h}|${seg}`, () => new THREE.CylinderGeometry(rt, rbot, h, seg));
const sph = (r: number, seg = 20) => G(`sp${r}|${seg}`, () => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.65)));

// ------------------------------------------------------------------ tekstur prosedural
const pix = (key: string, size: number, fn: (x: number, y: number) => [number, number, number]) =>
  canvasTex(key, size, (ctx, s) => {
    const img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const k = (y * s + x) * 4;
        const [r, g, b] = fn(x, y);
        img.data[k] = Math.min(255, r);
        img.data[k + 1] = Math.min(255, g);
        img.data[k + 2] = Math.min(255, b);
        img.data[k + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
  });

const floorWood = () =>
  pix("lt-floor", 512, (x, y) => {
    const plank = Math.floor(y / 64);
    const shift = (plank * 137) % 512;
    const seam = y % 64 < 2 || (x + shift) % 256 < 2;
    const v = seam ? 0.55 : 0.82 + 0.16 * fbm((x + shift) / 70, y / 7, plank * 1.7 + 2.1, 3) + (rnd(plank, 3) - 0.5) * 0.08;
    return [112 * v, 84 * v, 62 * v];
  });
const plaster = () =>
  pix("lt-wall", 512, (x, y) => {
    const n = 0.86 + 0.2 * fbm(x / 18, y / 18, 4.1, 4) + (rnd(x * 313 + y, 7) - 0.5) * 0.06;
    return [92 * n, 98 * n, 112 * n];
  });
const tiles = () =>
  pix("lt-tiles", 512, (x, y) => {
    const grout = x % 64 < 3 || y % 64 < 3;
    const n = grout ? 0.55 : 0.92 + 0.08 * fbm(x / 30, y / 30, 1.3, 3);
    return [196 * n, 206 * n, 210 * n];
  });
const woodGrain = () =>
  pix("lt-wood", 512, (x, y) => {
    const ring = 0.5 + 0.5 * Math.sin(x / 8 + fbm(x / 85, y / 28, 5.2, 3) * 2.5);
    const v = 0.72 + 0.22 * ring + (fbm(x / 3, y / 38, 2.7, 2) - 0.5) * 0.22;
    return [134 * v, 92 * v, 64 * v];
  });
const fabric = () =>
  pix("lt-fabric", 512, (x, y) => {
    const weave = ((x >> 2) + (y >> 2)) % 2 === 0 ? 1.04 : 0.94;
    const n = (0.9 + 0.1 * fbm(x / 24, y / 24, 2.7, 3)) * weave;
    return [70 * n, 98 * n, 128 * n];
  });
const daySky = () =>
  canvasTex("lt-sky", 512, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, "#3f7fc4");
    g.addColorStop(0.6, "#8cc0e8");
    g.addColorStop(1, "#d6ecf7");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    for (let i = 0; i < 6; i++) ctx.fillRect(20 + i * 80, 40 + (i % 3) * 36, 100, 14);
    for (let i = 0; i < 11; i++) {
      const bx = i * 48 - 10;
      const bh = 110 + (i % 4) * 46;
      ctx.fillStyle = i % 2 === 0 ? "#41566e" : "#51677f";
      ctx.fillRect(bx, s - bh, 42, bh);
      ctx.fillStyle = "#a9c6de";
      for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) ctx.fillRect(bx + 6 + c * 11, s - bh + 12 + r * 20, 6, 10);
    }
  });

const rep = (t: THREE.Texture, x: number, y: number) => {
  const c = t.clone();
  c.wrapS = c.wrapT = THREE.RepeatWrapping;
  c.repeat.set(x, y);
  c.needsUpdate = true;
  return c;
};

export const useLatarMats = () =>
  useMemo(
    () => ({
      floor: new THREE.MeshStandardMaterial({ map: rep(floorWood(), 4, 4), roughness: 0.62, metalness: 0.05 }),
      wall: new THREE.MeshStandardMaterial({ map: rep(plaster(), 3, 2), roughness: 0.9 }),
      tiles: new THREE.MeshStandardMaterial({ map: rep(tiles(), 5, 3), roughness: 0.35 }),
      trim: new THREE.MeshStandardMaterial({ color: "#2d2520", roughness: 0.55 }),
      wood: new THREE.MeshStandardMaterial({ map: woodGrain(), color: "#8a684e", roughness: 0.52 }),
      woodLight: new THREE.MeshStandardMaterial({ map: woodGrain(), color: "#d8b892", roughness: 0.5 }),
      fabric: new THREE.MeshStandardMaterial({ map: rep(fabric(), 2, 2), roughness: 0.92 }),
      cushion: new THREE.MeshStandardMaterial({ color: "#c9b48a", roughness: 0.9 }),
      rug: new THREE.MeshStandardMaterial({ color: "#7a3b33", roughness: 0.95 }),
      brass: new THREE.MeshStandardMaterial({ color: "#caa256", metalness: 1, roughness: 0.34 }),
      steel: new THREE.MeshStandardMaterial({ color: "#c2c9d2", metalness: 0.9, roughness: 0.32 }),
      darkMetal: new THREE.MeshStandardMaterial({ color: "#22262e", metalness: 0.65, roughness: 0.42 }),
      counter: new THREE.MeshStandardMaterial({ color: "#e9e4da", roughness: 0.3, metalness: 0.05 }),
      cabinet: new THREE.MeshStandardMaterial({ color: "#3d5a66", roughness: 0.55 }),
      plastic: new THREE.MeshStandardMaterial({ color: "#e8ecf0", roughness: 0.42 }),
      leaf: new THREE.MeshStandardMaterial({ color: "#3f7d45", roughness: 0.7 }),
      pot: new THREE.MeshStandardMaterial({ color: "#b5643e", roughness: 0.8 }),
      book: [
        new THREE.MeshStandardMaterial({ color: "#a2403a", roughness: 0.7 }),
        new THREE.MeshStandardMaterial({ color: "#2f5d8a", roughness: 0.7 }),
        new THREE.MeshStandardMaterial({ color: "#d9a441", roughness: 0.7 }),
      ],
      glass: new THREE.MeshPhysicalMaterial({ color: "#cde4f5", roughness: 0.08, transparent: true, opacity: 0.3, clearcoat: 1 }),
      sky: new THREE.MeshBasicMaterial({ map: daySky() }),
      lampGlow: new THREE.MeshStandardMaterial({ color: "#fff2d6", emissive: "#ffd9a0", emissiveIntensity: 1.6 }),
      flame: new THREE.MeshBasicMaterial({ color: "#4fa3ff", transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
      edge: new THREE.MeshBasicMaterial({ color: "#6fd3ff", transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }),
    }),
    [],
  );
type Mats = ReturnType<typeof useLatarMats>;

// ------------------------------------------------------------------ cangkang ruangan cutaway
const Jendela: React.FC<{ m: Mats; x: number; w: number; y0: number; y1: number }> = ({ m, x, w, y0, y1 }) => (
  <group>
    <mesh position={[x, (y0 + y1) / 2, Z_BACK - 0.35]}>
      <planeGeometry args={[w + 0.6, y1 - y0 + 0.5]} />
      <primitive object={m.sky} attach="material" />
    </mesh>
    <mesh geometry={rb(w + 0.08, 0.05, 0.14, 0.006)} material={m.trim} position={[x, y0, Z_BACK + 0.02]} />
    <mesh geometry={rb(w + 0.08, 0.05, 0.14, 0.006)} material={m.trim} position={[x, y1, Z_BACK + 0.02]} />
    <mesh geometry={rb(w, y1 - y0, 0.02, 0.004)} material={m.glass} position={[x, (y0 + y1) / 2, Z_BACK]} />
    <mesh geometry={rb(0.032, y1 - y0, 0.04, 0.004)} material={m.trim} position={[x, (y0 + y1) / 2, Z_BACK + 0.02]} />
    <mesh geometry={rb(w, 0.028, 0.04, 0.004)} material={m.trim} position={[x, (y0 + y1) / 2, Z_BACK + 0.02]} />
  </group>
);

const Ruangan: React.FC<{ m: Mats; wallMat: THREE.Material; win: { x: number; w: number; y0: number; y1: number }; wainscot?: boolean; children?: React.ReactNode }> = ({
  m,
  wallMat,
  win,
  wainscot = true,
  children,
}) => {
  const { x: wx, w: ww, y0: wy0, y1: wy1 } = win;
  return (
    <group>
      {/* lantai memanjang keluar cutaway agar tepi bawah layar selalu terisi */}
      <mesh geometry={rb(ROOM_W + 4.0, 0.04, ROOM_D + 5.5, 0.005)} material={m.floor} position={[0.6, -0.02, 1.6]} receiveShadow />
      <mesh geometry={rb(ROOM_W + 0.4, 0.06, ROOM_D + 0.4, 0.005)} material={m.wall} position={[0, CEIL + 0.03, 0]} />
      {/* dinding belakang berlubang jendela */}
      <mesh geometry={rb(wx - ww / 2 + ROOM_W / 2, CEIL, 0.1, 0.005)} material={wallMat} position={[(-ROOM_W / 2 + wx - ww / 2) / 2, CEIL / 2, Z_BACK]} receiveShadow />
      <mesh geometry={rb(ROOM_W / 2 - (wx + ww / 2), CEIL, 0.1, 0.005)} material={wallMat} position={[(ROOM_W / 2 + wx + ww / 2) / 2, CEIL / 2, Z_BACK]} receiveShadow />
      <mesh geometry={rb(ww, wy0, 0.1, 0.005)} material={wallMat} position={[wx, wy0 / 2, Z_BACK]} receiveShadow />
      <mesh geometry={rb(ww, CEIL - wy1, 0.1, 0.005)} material={wallMat} position={[wx, (CEIL + wy1) / 2, Z_BACK]} receiveShadow />
      <Jendela m={m} x={wx} w={ww} y0={wy0} y1={wy1} />
      {/* dinding kiri + pintu berpanel */}
      <mesh geometry={rb(0.1, CEIL, ROOM_D, 0.005)} material={m.wall} position={[X_LEFT, CEIL / 2, 0]} receiveShadow />
      <group position={[X_LEFT + 0.06, 0, 0.9]} rotation={[0, Math.PI / 2, 0]}>
        <mesh geometry={rb(0.84, 2.02, 0.04, 0.006)} material={m.wood} position={[0, 1.03, 0]} castShadow receiveShadow />
        {[0.58, 1.44].map((py) => (
          <group key={py} position={[0, py, 0.022]}>
            <mesh geometry={rb(0.58, 0.62, 0.014, 0.004)} material={m.trim} />
            <mesh geometry={rb(0.5, 0.54, 0.018, 0.004)} material={m.wood} position={[0, 0, 0.004]} />
          </group>
        ))}
        <mesh geometry={rb(0.96, 0.07, 0.06, 0.005)} material={m.trim} position={[0, 2.07, 0]} />
        {[-0.45, 0.45].map((sx) => (
          <mesh key={sx} geometry={rb(0.07, 2.08, 0.06, 0.005)} material={m.trim} position={[sx, 1.04, 0]} />
        ))}
        <mesh geometry={cyl(0.028, 0.028, 0.03, 18)} material={m.brass} position={[0.32, 0.98, 0.032]} rotation={[Math.PI / 2, 0, 0]} />
      </group>
      {wainscot ? (
        <>
          <mesh geometry={rb(ROOM_W, 0.88, 0.025, 0.004)} material={m.wood} position={[0, 0.44, Z_BACK + 0.052]} receiveShadow />
          <mesh geometry={rb(ROOM_W, 0.045, 0.04, 0.004)} material={m.trim} position={[0, 0.89, Z_BACK + 0.058]} />
          <mesh geometry={rb(0.025, 0.88, ROOM_D, 0.004)} material={m.wood} position={[X_LEFT + 0.052, 0.44, 0]} receiveShadow />
        </>
      ) : null}
      {/* tepi cahaya potongan cutaway */}
      <mesh geometry={rb(0.025, CEIL, 0.03, 0.004)} material={m.edge} position={[ROOM_W / 2, CEIL / 2, Z_BACK + 0.04]} />
      <mesh geometry={rb(0.025, CEIL, 0.03, 0.004)} material={m.edge} position={[X_LEFT + 0.04, CEIL / 2, ROOM_D / 2]} />
      {children}
    </group>
  );
};

const Tanaman: React.FC<{ m: Mats; at: V3; s?: number }> = ({ m, at, s = 1 }) => (
  <group position={at} scale={s}>
    <mesh geometry={cyl(0.16, 0.12, 0.32, 20)} material={m.pot} position={[0, 0.16, 0]} castShadow />
    {Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * Math.PI * 2;
      return <mesh key={i} geometry={sph(0.11, 12)} material={m.leaf} position={[Math.cos(a) * 0.12, 0.42 + (i % 3) * 0.1, Math.sin(a) * 0.12]} scale={[1, 1.5, 0.6]} rotation={[0, -a, 0.4]} castShadow />;
    })}
  </group>
);

const RakBuku: React.FC<{ m: Mats; at: V3; w?: number }> = ({ m, at, w = 0.7 }) => (
  <group position={at}>
    <mesh geometry={rb(w, 0.032, 0.18, 0.005)} material={m.trim} castShadow />
    {Array.from({ length: Math.round(w / 0.1) }, (_, i) => (
      <mesh key={i} geometry={rb(0.055, 0.17 + (i % 3) * 0.035, 0.13, 0.004)} material={m.book[i % 3]} position={[-w / 2 + 0.07 + i * 0.1, 0.1 + (i % 3) * 0.017, 0]} castShadow />
    ))}
  </group>
);

const JamDinding: React.FC<{ m: Mats; at: V3 }> = ({ m, at }) => (
  <group position={at}>
    <mesh geometry={cyl(0.16, 0.16, 0.03, 28)} material={m.trim} rotation={[Math.PI / 2, 0, 0]} />
    <mesh geometry={cyl(0.138, 0.138, 0.034, 28)} material={m.plastic} rotation={[Math.PI / 2, 0, 0]} />
    <mesh geometry={rb(0.012, 0.09, 0.01, 0.002)} material={m.darkMetal} position={[0, 0.035, 0.02]} />
    <mesh geometry={rb(0.07, 0.01, 0.01, 0.002)} material={m.darkMetal} position={[0.03, 0, 0.02]} />
  </group>
);

const LampuGantung: React.FC<{ m: Mats; at: V3; power?: number }> = ({ m, at, power = 1.5 }) => (
  <group position={at}>
    <mesh geometry={cyl(0.006, 0.006, 0.5, 6)} material={m.darkMetal} position={[0, 0.25, 0]} />
    <mesh geometry={cyl(0.08, 0.22, 0.18, 24)} material={m.darkMetal} position={[0, -0.04, 0]} />
    <mesh geometry={sph(0.06, 14)} material={m.lampGlow} position={[0, -0.1, 0]} />
    <pointLight position={[0, -0.2, 0]} intensity={power} distance={8} decay={1.6} color="#ffe6c8" />
  </group>
);

/** ruang tamu: sofa, meja kopi, karpet, rak buku, jam, tanaman, lampu gantung */
export const LatarRumah: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const m = useLatarMats();
  return (
    <Ruangan m={m} wallMat={m.wall} win={{ x: 0.2, w: 1.3, y0: 0.95, y1: 2.15 }}>
      {/* sofa tiga dudukan di kanan belakang */}
      <group position={[1.45, 0, -1.25]}>
        <mesh geometry={rb(1.7, 0.42, 0.78, 0.06)} material={m.fabric} position={[0, 0.21, 0]} castShadow receiveShadow />
        <mesh geometry={rb(1.7, 0.5, 0.2, 0.06)} material={m.fabric} position={[0, 0.63, -0.3]} castShadow />
        {[-1, 1].map((s) => (
          <mesh key={s} geometry={rb(0.18, 0.3, 0.78, 0.06)} material={m.fabric} position={[s * 0.85, 0.5, 0]} castShadow />
        ))}
        {[-0.5, 0.05, 0.6].map((x) => (
          <mesh key={x} geometry={rb(0.5, 0.12, 0.56, 0.05)} material={m.cushion} position={[x, 0.47, 0.06]} castShadow />
        ))}
      </group>
      {/* meja kopi + karpet */}
      <mesh geometry={rb(2.4, 0.012, 1.6, 0.004)} material={m.rug} position={[0.9, 0.006, -0.35]} receiveShadow />
      <group position={[1.4, 0, -0.45]}>
        <mesh geometry={rb(0.9, 0.04, 0.5, 0.01)} material={m.woodLight} position={[0, 0.4, 0]} castShadow receiveShadow />
        {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <mesh key={`${sx}${sz}`} geometry={cyl(0.02, 0.016, 0.38, 10)} material={m.wood} position={[sx * 0.4, 0.19, sz * 0.2]} castShadow />))}
        <mesh geometry={cyl(0.05, 0.04, 0.1, 16)} material={m.plastic} position={[-0.2, 0.47, 0.05]} castShadow />
      </group>
      {/* lemari rendah kiri belakang + rak + jam + tanaman */}
      <mesh geometry={rb(1.1, 0.7, 0.42, 0.012)} material={m.wood} position={[-1.35, 0.35, Z_BACK + 0.28]} castShadow receiveShadow />
      <RakBuku m={m} at={[-1.35, 1.55, Z_BACK + 0.14]} w={0.8} />
      <JamDinding m={m} at={[1.45, 1.9, Z_BACK + 0.065]} />
      <Tanaman m={m} at={[-0.55, 0, Z_BACK + 0.35]} />
      <Tanaman m={m} at={[2.05, 0, -1.65]} s={0.8} />
      <LampuGantung m={m} at={[0.3, 2.2, -0.2]} />
      {children}
    </Ruangan>
  );
};

/** dapur: meja dapur berlemari + kompor + bak cuci + lemari gantung + tudung asap + kulkas */
export const LatarDapur: React.FC<{ children?: React.ReactNode; kulkas?: number }> = ({ children, kulkas = 0 }) => {
  const m = useLatarMats();
  const cz = Z_BACK + 0.36;
  return (
    <Ruangan m={m} wallMat={m.tiles} wainscot={false} win={{ x: -0.55, w: 1.0, y0: 1.2, y1: 2.05 }}>
      {/* lemari bawah + meja dapur memanjang */}
      <mesh geometry={rb(3.3, 0.86, 0.6, 0.01)} material={m.cabinet} position={[-0.6, 0.43, cz]} castShadow receiveShadow />
      {Array.from({ length: 6 }, (_, i) => (
        <group key={i} position={[-2.05 + i * 0.55, 0.46, cz + 0.305]}>
          <mesh geometry={rb(0.5, 0.74, 0.02, 0.004)} material={m.cabinet} />
          <mesh geometry={rb(0.12, 0.016, 0.02, 0.004)} material={m.steel} position={[0, 0.3, 0.02]} />
        </group>
      ))}
      <mesh geometry={rb(3.36, 0.05, 0.64, 0.008)} material={m.counter} position={[-0.6, 0.885, cz]} castShadow receiveShadow />
      {/* bak cuci di bawah jendela */}
      <group position={[-0.55, 0.91, cz]}>
        <mesh geometry={rb(0.62, 0.02, 0.42, 0.01)} material={m.steel} />
        <mesh geometry={cyl(0.012, 0.012, 0.28, 10)} material={m.steel} position={[0, 0.14, -0.18]} />
        <mesh geometry={cyl(0.012, 0.012, 0.18, 10)} material={m.steel} position={[0, 0.27, -0.1]} rotation={[Math.PI / 2, 0, 0]} />
      </group>
      {/* kompor dua tungku + panci */}
      <group position={[0.55, 0.91, cz]}>
        <mesh geometry={rb(0.62, 0.05, 0.44, 0.01)} material={m.darkMetal} />
        {[-0.15, 0.15].map((x) => (
          <group key={x} position={[x, 0.03, 0]}>
            <mesh geometry={cyl(0.08, 0.08, 0.012, 20)} material={m.steel} />
            <mesh geometry={cyl(0.06, 0.06, 0.006, 20)} material={m.flame} position={[0, 0.01, 0]} />
          </group>
        ))}
        <mesh geometry={cyl(0.12, 0.11, 0.14, 24)} material={m.steel} position={[0.15, 0.11, 0]} castShadow />
      </group>
      {/* lemari gantung + tudung asap */}
      <mesh geometry={rb(1.0, 0.62, 0.34, 0.01)} material={m.cabinet} position={[-1.7, 1.85, Z_BACK + 0.22]} castShadow />
      <mesh geometry={rb(0.6, 0.62, 0.34, 0.01)} material={m.cabinet} position={[0.55 - 0.8, 1.85, Z_BACK + 0.22]} castShadow />
      <mesh geometry={rb(0.7, 0.18, 0.46, 0.01)} material={m.steel} position={[0.55, 1.7, Z_BACK + 0.28]} castShadow />
      <mesh geometry={rb(0.22, 0.8, 0.2, 0.01)} material={m.steel} position={[0.55, 2.2, Z_BACK + 0.16]} />
      {/* rak bumbu */}
      <group position={[-1.7, 1.3, Z_BACK + 0.12]}>
        <mesh geometry={rb(0.8, 0.025, 0.12, 0.004)} material={m.trim} />
        {[-0.3, -0.15, 0, 0.15, 0.3].map((x, i) => (
          <mesh key={x} geometry={cyl(0.03, 0.03, 0.12, 12)} material={m.book[i % 3]} position={[x, 0.07, 0]} />
        ))}
      </group>
      {/* kulkas di kanan */}
      <group position={[1.75, 0, Z_BACK + 0.42]}>
        <Fridge door={kulkas} contents light={kulkas > 0.05 ? 0.6 : 0} />
      </group>
      <Tanaman m={m} at={[2.05, 0, 0.2]} s={0.75} />
      <LampuGantung m={m} at={[-0.2, 2.2, -0.1]} power={1.7} />
      {children}
    </Ruangan>
  );
};

/** panggung gelap sinematik untuk ruangan cutaway (rumah / dapur) */
export const PanggungRuang: React.FC<{ shots: CamKey[][]; children: React.ReactNode; hud?: string }> = ({ shots, children, hud = "#8fdcff" }) => (
  <CineCanvas bg="#05070e" exposure={0.95} overlay={<Hud opacity={0.3} color={hud} />}>
    <Camera shots={shots} shake={0.5} />
    <ambientLight intensity={0.36} />
    <directionalLight position={[3.2, 5.2, 4.5]} intensity={1.55} color="#fff2e2" castShadow />
    <directionalLight position={[-3.5, 2.8, 2.5]} intensity={0.85} color="#7dc4ff" />
    <Backdrop top="#0b1a34" bottom="#03050a" glow="#1a4a82" />
    <GridWall at={[0, 1.2, -3.8]} size={14} color="#3fa6ff" />
    <Bokeh color="#9ad2ff" center={[0, 1.4, -4.2]} radius={3.0} count={380} alpha={0.42} size={0.12} />
    {children}
  </CineCanvas>
);

/** studio netral: lantai mengilap + grid pemindai dinding & lantai + bokeh, warna mengikuti palet */
export const PanggungStudio: React.FC<{ shots: CamKey[][]; palet?: keyof typeof PALETTES; children: React.ReactNode }> = ({ shots, palet = "blue", children }) => {
  const p = PALETTES[palet] ?? PALETTES.blue;
  const floor = useMemo(() => new THREE.MeshStandardMaterial({ color: "#0b0f18", metalness: 0.3, roughness: 0.55 }), []);
  const ring = useMemo(() => new THREE.MeshBasicMaterial({ color: p.accent, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }), [p.accent]);
  return (
    <CineCanvas bg="#03060d" exposure={1.05} overlay={<Hud opacity={0.32} color={p.hud} />}>
      <Camera shots={shots} shake={0.5} />
      <ambientLight intensity={0.4} />
      <directionalLight position={[3, 5, 4]} intensity={2.0} color="#fff4e8" castShadow />
      <directionalLight position={[-4, 3, -4]} intensity={0.9} color={p.accent} />
      <Backdrop top={p.top} bottom={p.bottom} glow={p.glow} />
      <GridWall at={[0, 1.4, -4.2]} size={16} color={p.grid} />
      <GridWall at={[0, 0.002, 0]} rot={[-Math.PI / 2, 0, 0]} size={18} color={p.grid} />
      <mesh geometry={rb(22, 0.04, 14, 0.005)} material={floor} position={[0, -0.022, 1.5]} receiveShadow />
      {[2.2, 3.4].map((r) => (
        <mesh key={r} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, -0.2]} material={ring}>
          <ringGeometry args={[r, r + 0.03, 96]} />
        </mesh>
      ))}
      {/* tiang cahaya di kejauhan agar latar belakang tidak kosong */}
      {[-5, -3, 3, 5].map((x) => (
        <mesh key={x} geometry={rb(0.08, 3.2, 0.08, 0.01)} position={[x, 1.6, -3.6]} material={ring} />
      ))}
      {/* bokeh hanya di belakang area aksi (jauh dari lensa) */}
      <Bokeh color={p.bokeh} center={[0, 1.4, -4.5]} radius={3.2} count={360} alpha={0.42} size={0.11} />
      {children}
    </CineCanvas>
  );
};

/** lorong: karpet bermotif diteruskan ke depan potongan + cahaya isi, agar lantai dekat kamera tidak gelap polos */
const KarpetDepan: React.FC = () => {
  const m = useHotelMats();
  return (
    <>
      <mesh geometry={rb(18, 0.04, 3.6, 0.005)} material={m.carpet} position={[0, -0.012, HALL_D + 0.15 + 1.8]} receiveShadow />
      <pointLight position={[0, 1.6, 2.6]} intensity={1.1} distance={6} decay={1.6} color="#ffe2c4" />
    </>
  );
};

/** satu pintu untuk keempat latar */
export const Latar: React.FC<{
  id: LatarId;
  shots: CamKey[][];
  t: number;
  palet?: keyof typeof PALETTES;
  asap?: number;
  api?: number;
  kulkas?: number;
  children: React.ReactNode;
}> = ({ id, shots, t, palet, asap = 0, api = 0, kulkas = 0, children }) => {
  if (id === "lorong")
    return (
      <Hall t={t + 30} shots={shots} smoke={2.6 - 1.2 * asap} density={0.3 + 0.45 * asap} fire={api}>
        <KarpetDepan />
        {children}
      </Hall>
    );
  if (id === "studio")
    return (
      <PanggungStudio shots={shots} palet={palet}>
        {children}
      </PanggungStudio>
    );
  return (
    <PanggungRuang shots={shots}>
      {id === "dapur" ? <LatarDapur kulkas={kulkas}>{children}</LatarDapur> : <LatarRumah>{children}</LatarRumah>}
    </PanggungRuang>
  );
};

