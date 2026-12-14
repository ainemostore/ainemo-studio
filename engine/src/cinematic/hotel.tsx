/**
 * Set hotel terbakar (video "Cara Bertahan di Dalam Ruangan Penuh Asap Kebakaran", 2026-12-13).
 * Lorong hotel potongan (cutaway: dinding depan dibuka, tepi bercahaya) sepanjang sumbu x — lantai y=0, plafon CEIL,
 * dinding belakang z=-HALL_D. Isi: karpet bermotif, wallpaper + wainscot kayu, pintu kamar bernomor (gagang tuas, kuningan),
 * lampu dinding, lampu plafon, pintu darurat tangga (kaca berkawat, batang dorong, tanda EXIT), lift baja, kamar hotel.
 * Asap: `SmokeLayer` (lapisan sprite gelap yang turun dari plafon, tepi bawah bergulung), `FireGlow` (cahaya api berkedip).
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { canvasTex, fbm, glowTex, rnd, smokeTex } from "./look.ts";
import { Glow, type V3 } from "./stage.tsx";

export const CEIL = 2.6;
export const HALL_D = 0.85;
export const HALL_X: [number, number] = [-9, 9];
/** pintu kamar di dinding belakang (pusat x) + nomor */
export const ROOM_DOORS: { x: number; n: string }[] = [
  { x: -5.6, n: "708" },
  { x: -3.0, n: "710" },
  { x: -0.4, n: "712" },
  { x: 2.2, n: "714" },
  { x: 4.8, n: "716" },
];
/** pintu darurat tangga: bidang x = STAIR_X, menghadap +x */
export const STAIR_X = -7.6;
export const LIFT_X = 7.2;
export const DOOR_W = 0.92;
export const DOOR_H = 2.1;

const gcache = new Map<string, THREE.BufferGeometry>();
const geo = (k: string, f: () => THREE.BufferGeometry) => {
  let g = gcache.get(k);
  if (!g) {
    g = f();
    gcache.set(k, g);
  }
  return g;
};
const box = (w: number, h: number, d: number) => geo(`b${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d));
const rbox = (w: number, h: number, d: number, r = 0.01) => geo(`rb${w}|${h}|${d}|${r}`, () => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3)));
const cyl = (r1: number, r2: number, h: number, s = 20) => geo(`c${r1}|${r2}|${h}|${s}`, () => new THREE.CylinderGeometry(r1, r2, h, s));

// ------------------------------------------------------------------ tekstur
const carpetTex = () => {
  const t = canvasTex("hotel-carpet", 512, (ctx, s) => {
    ctx.fillStyle = "#4a1c1e";
    ctx.fillRect(0, 0, s, s);
    // motif belah ketupat klasik hotel + serat
    ctx.strokeStyle = "rgba(196,150,86,.55)";
    ctx.lineWidth = 3;
    const n = 4;
    const c = s / n;
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= n; j++) {
        const x = i * c;
        const y = j * c;
        ctx.beginPath();
        ctx.moveTo(x, y - c * 0.32);
        ctx.lineTo(x + c * 0.32, y);
        ctx.lineTo(x, y + c * 0.32);
        ctx.lineTo(x - c * 0.32, y);
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = "rgba(30,40,70,.5)";
        ctx.beginPath();
        ctx.arc(x + c / 2, y + c / 2, c * 0.08, 0, Math.PI * 2);
        ctx.fill();
      }
    const img = ctx.getImageData(0, 0, s, s);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const k = (y * s + x) * 4;
        const v = (fbm(x / 6, y / 6, 3.1, 3) - 0.5) * 34 + (rnd(x * 977 + y, 4) - 0.5) * 18;
        img.data[k] = Math.max(0, Math.min(255, img.data[k] + v));
        img.data[k + 1] = Math.max(0, Math.min(255, img.data[k + 1] + v * 0.8));
        img.data[k + 2] = Math.max(0, Math.min(255, img.data[k + 2] + v * 0.7));
      }
    ctx.putImageData(img, 0, 0);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
const wallTex = () => {
  const t = canvasTex("hotel-wall", 512, (ctx, s) => {
    ctx.fillStyle = "#cbb89a";
    ctx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 32) {
      ctx.fillStyle = x % 64 ? "rgba(120,96,62,.10)" : "rgba(255,248,230,.10)";
      ctx.fillRect(x, 0, 16, s);
    }
    const img = ctx.getImageData(0, 0, s, s);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const k = (y * s + x) * 4;
        const v = (fbm(x / 22, y / 22, 7.7, 3) - 0.5) * 16;
        for (let c = 0; c < 3; c++) img.data[k + c] = Math.max(0, Math.min(255, img.data[k + c] + v));
      }
    ctx.putImageData(img, 0, 0);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
const woodTex = () => {
  const t = canvasTex("hotel-wood", 512, (ctx, s) => {
    const img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const k = (y * s + x) * 4;
        const g = Math.sin(x / 7 + fbm(x / 60, y / 9, 2.2, 4) * 9) * 0.5 + 0.5;
        const v = 0.55 + 0.25 * g + (fbm(x / 3, y / 40, 5.5, 2) - 0.5) * 0.2;
        img.data[k] = 92 * v;
        img.data[k + 1] = 56 * v;
        img.data[k + 2] = 34 * v;
        img.data[k + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
const brushedTex = () => {
  const t = canvasTex("hotel-brushed", 256, (ctx, s) => {
    ctx.fillStyle = "#8d949b";
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 900; i++) {
      ctx.strokeStyle = `rgba(${rnd(i, 1) > 0.5 ? "255,255,255" : "20,24,30"},${0.04 + 0.06 * rnd(i, 2)})`;
      const y = rnd(i, 3) * s;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(s, y + (rnd(i, 4) - 0.5) * 3);
      ctx.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
const signTex = (key: string, text: string, bg: string, fg: string, w = 512, h = 192, arrow = false) =>
  canvasTex(
    key,
    w,
    (ctx, s, hh) => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, s, hh);
      ctx.fillStyle = fg;
      ctx.font = `800 ${Math.round(hh * 0.5)}px "Plus Jakarta Sans", Inter, Arial`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, s / 2 + (arrow ? s * 0.08 : 0), hh / 2 + 4);
      if (arrow) {
        ctx.beginPath();
        ctx.moveTo(s * 0.08, hh / 2);
        ctx.lineTo(s * 0.2, hh * 0.22);
        ctx.lineTo(s * 0.2, hh * 0.78);
        ctx.closePath();
        ctx.fill();
      }
    },
    h,
  );

/** cat pintu darurat: merah dengan butiran cat, goresan & noda halus (realistis, tidak polos) */
const paintTex = () => {
  const t = canvasTex("door-paint", 512, (ctx, s) => {
    const img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const k = (y * s + x) * 4;
        const n = fbm(x / 40, y / 40, 9.1, 4) - 0.5;
        const g = (rnd(x * 733 + y * 19, 21) - 0.5) * 34;
        const v = 1 + n * 0.35;
        img.data[k] = Math.max(0, Math.min(255, 139 * v + g));
        img.data[k + 1] = Math.max(0, Math.min(255, 43 * v + g * 0.4));
        img.data[k + 2] = Math.max(0, Math.min(255, 37 * v + g * 0.35));
        img.data[k + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
    for (let i = 0; i < 70; i++) {
      ctx.strokeStyle = `rgba(${rnd(i, 3) > 0.5 ? "230,200,190" : "40,10,8"},${0.1 + 0.15 * rnd(i, 4)})`;
      ctx.lineWidth = 0.6 + rnd(i, 5);
      const x = rnd(i, 6) * s;
      const y = rnd(i, 7) * s;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rnd(i, 8) - 0.5) * 60, y + (rnd(i, 9) - 0.5) * 18);
      ctx.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};

// ------------------------------------------------------------------ material bersama
export const useHotelMats = () =>
  useMemo(() => {
    const carpet = carpetTex().clone();
    carpet.repeat.set(9, 1.0);
    carpet.needsUpdate = true;
    const wall = wallTex().clone();
    wall.repeat.set(6, 1);
    wall.needsUpdate = true;
    const wood = woodTex();
    const brushed = brushedTex();
    return {
      carpet: new THREE.MeshStandardMaterial({ map: carpet, roughness: 0.95, color: "#ffffff" }),
      wall: new THREE.MeshStandardMaterial({ map: wall, roughness: 0.85 }),
      ceil: new THREE.MeshStandardMaterial({ color: "#d9d2c4", roughness: 0.9 }),
      wain: new THREE.MeshStandardMaterial({ map: wood, roughness: 0.55, color: "#c8a07a" }),
      trim: new THREE.MeshStandardMaterial({ color: "#efe8da", roughness: 0.5 }),
      door: new THREE.MeshStandardMaterial({ map: wood, roughness: 0.45, color: "#8a5a3a" }),
      frame: new THREE.MeshStandardMaterial({ map: wood, roughness: 0.5, color: "#5a3622" }),
      brass: new THREE.MeshStandardMaterial({ color: "#c9a25a", metalness: 1, roughness: 0.32 }),
      steel: new THREE.MeshStandardMaterial({ map: brushed, color: "#d7dce2", metalness: 1, roughness: 0.38 }),
      dark: new THREE.MeshStandardMaterial({ color: "#20232a", roughness: 0.6 }),
      fireDoor: new THREE.MeshStandardMaterial({ map: paintTex(), color: "#ffffff", roughness: 0.45, metalness: 0.3 }),
      glass: new THREE.MeshPhysicalMaterial({ color: "#9fb7c4", roughness: 0.12, metalness: 0, transparent: true, opacity: 0.45, clearcoat: 1 }),
      lampOn: new THREE.MeshStandardMaterial({ color: "#fff1d6", emissive: "#ffd9a0", emissiveIntensity: 0.45, roughness: 0.4 }),
      shade: new THREE.MeshStandardMaterial({ color: "#f3e3c3", emissive: "#ffcf8a", emissiveIntensity: 0.25, roughness: 0.7, side: THREE.DoubleSide }),
      exit: new THREE.MeshStandardMaterial({ map: signTex("sign-exit", "EXIT", "#0f8a43", "#eafff1", 512, 192, true), emissive: "#ffffff", emissiveMap: signTex("sign-exit", "EXIT", "#0f8a43", "#eafff1", 512, 192, true), emissiveIntensity: 0.55, roughness: 0.4 }),
      stairSign: new THREE.MeshStandardMaterial({ map: signTex("sign-tangga", "TANGGA DARURAT", "#0f8a43", "#eafff1", 768, 128), emissive: "#ffffff", emissiveMap: signTex("sign-tangga", "TANGGA DARURAT", "#0f8a43", "#eafff1", 768, 128), emissiveIntensity: 0.4, roughness: 0.4 }),
      floorOut: new THREE.MeshStandardMaterial({ map: carpet, roughness: 0.95, color: "#7a6a66" }),
      halo: new THREE.MeshBasicMaterial({ map: glowTex(), color: "#ffc98a", transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending }),
      edge: new THREE.MeshBasicMaterial({ color: "#ffb36b", transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
    };
  }, []);
type Mats = ReturnType<typeof useHotelMats>;

const LED = new THREE.MeshBasicMaterial({ color: "#36ff8a" });
const numberTex = (n: string) =>
  canvasTex(`room-${n}`, 256, (ctx, s, h) => {
    ctx.fillStyle = "#1c1a17";
    ctx.fillRect(0, 0, s, h);
    ctx.fillStyle = "#e7c886";
    ctx.font = `700 ${Math.round(h * 0.62)}px "Plus Jakarta Sans", Inter, Arial`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(n, s / 2, h / 2 + 3);
  }, 112);

// ------------------------------------------------------------------ gagang tuas pintu (rosette + tuas + leher)
export const Lever: React.FC<{ m: Mats; side?: 1 | -1; turn?: number; mat?: THREE.Material }> = ({ m, side = 1, turn = 0, mat }) => (
  <group>
    <mesh geometry={cyl(0.034, 0.034, 0.012, 28)} material={mat ?? m.brass} rotation={[Math.PI / 2, 0, 0]} />
    <mesh geometry={cyl(0.011, 0.011, 0.05, 14)} material={mat ?? m.brass} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.03]} />
    <group position={[0, 0, 0.055]} rotation={[0, 0, -turn * side]}>
      <mesh geometry={rbox(0.13, 0.022, 0.018, 0.008)} material={mat ?? m.brass} position={[side * 0.06, 0, 0]} castShadow />
    </group>
  </group>
);

// ------------------------------------------------------------------ pintu kamar hotel (di dinding belakang, menghadap +z)
export const RoomDoor: React.FC<{ m: Mats; x: number; n: string; open?: number; heat?: number }> = ({ m, x, n, open = 0 }) => {
  const numMat = useMemo(() => new THREE.MeshStandardMaterial({ map: numberTex(n), roughness: 0.4, metalness: 0.2 }), [n]);
  const z = -HALL_D;
  return (
    <group position={[x, 0, z]}>
      {/* kusen */}
      <mesh geometry={box(0.08, DOOR_H + 0.08, 0.06)} material={m.frame} position={[-DOOR_W / 2 - 0.04, (DOOR_H + 0.08) / 2, 0.03]} />
      <mesh geometry={box(0.08, DOOR_H + 0.08, 0.06)} material={m.frame} position={[DOOR_W / 2 + 0.04, (DOOR_H + 0.08) / 2, 0.03]} />
      <mesh geometry={box(DOOR_W + 0.16, 0.08, 0.06)} material={m.frame} position={[0, DOOR_H + 0.04, 0.03]} />
      {/* daun pintu berengsel kiri */}
      <group position={[-DOOR_W / 2, 0, 0.01]} rotation={[0, open * 1.2, 0]}>
        <mesh geometry={rbox(DOOR_W, DOOR_H, 0.045, 0.006)} material={m.door} position={[DOOR_W / 2, DOOR_H / 2, 0]} castShadow receiveShadow />
        {/* panel timbul */}
        {[0.62, 1.48].map((y) => (
          <mesh key={y} geometry={rbox(DOOR_W - 0.24, 0.62, 0.012, 0.004)} material={m.frame} position={[DOOR_W / 2, y, 0.026]} />
        ))}
        <mesh geometry={box(0.14, 0.06, 0.006)} material={numMat} position={[DOOR_W / 2, 1.62, 0.036]} />
        <mesh geometry={cyl(0.008, 0.008, 0.01, 12)} material={m.brass} rotation={[Math.PI / 2, 0, 0]} position={[DOOR_W / 2, 1.5, 0.03]} />
        {/* pembaca kartu + gagang */}
        <mesh geometry={rbox(0.05, 0.13, 0.02, 0.006)} material={m.dark} position={[DOOR_W - 0.1, 1.12, 0.032]} />
        <mesh geometry={box(0.02, 0.01, 0.004)} material={LED} position={[DOOR_W - 0.1, 1.16, 0.043]} />
        <group position={[DOOR_W - 0.1, 0.98, 0.022]}>
          <Lever m={m} side={-1} />
        </group>
      </group>
    </group>
  );
};

// ------------------------------------------------------------------ pintu darurat tangga (bidang x = STAIR_X, menghadap +x); heat 0..1 panas, cool 0..1 dingin
/** gagang tuas pintu tangga (pintu tertutup), ruang dunia */
export const STAIR_HANDLE: V3 = [STAIR_X + 0.11, 1.0, 0.305];
export const StairDoor: React.FC<{ m: Mats; open?: number; heat?: number; cool?: number; t?: number }> = ({ m, open = 0, heat = 0, cool = 0, t = 0 }) => {
  const doorMat = useMemo(() => m.fireDoor.clone(), [m]);
  const hot = new THREE.Color("#ff4a1c");
  const cold = new THREE.Color("#2fb7ff");
  doorMat.emissive.copy(hot).lerp(cold, cool / Math.max(1e-3, heat + cool));
  doorMat.emissiveIntensity = 0.55 * heat * (0.85 + 0.15 * Math.sin(t * 9)) + 0.28 * cool;
  const glassMat = useMemo(() => m.glass.clone(), [m]);
  return (
    <group position={[STAIR_X, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
      {/* dinding ujung lorong */}
      <mesh geometry={box(HALL_D * 2 + 0.4, CEIL, 0.12)} material={m.wall} position={[0, CEIL / 2, -0.07]} receiveShadow />
      {/* kusen baja */}
      <mesh geometry={box(DOOR_W + 0.16, DOOR_H + 0.08, 0.08)} material={m.dark} position={[0, (DOOR_H + 0.08) / 2, -0.02]} />
      {/* daun pintu: engsel di +x lokal (z dunia +), membuka ke arah lorong */}
      <group position={[DOOR_W / 2, 0, 0.02]} rotation={[0, -open * 1.25, 0]}>
        <mesh geometry={rbox(DOOR_W, DOOR_H - 0.01, 0.05, 0.008)} material={doorMat} position={[-DOOR_W / 2, DOOR_H / 2, 0]} castShadow receiveShadow />
        {/* jendela kaca berkawat */}
        <mesh geometry={box(0.22, 0.62, 0.052)} material={glassMat} position={[-DOOR_W / 2 + 0.18, 1.45, 0]} />
        {/* batang dorong panik */}
        <mesh geometry={rbox(DOOR_W - 0.22, 0.06, 0.05, 0.02)} material={m.steel} position={[-DOOR_W / 2, 1.0, 0.055]} />
        <group position={[-DOOR_W + 0.155, 1.0, 0.03]}>
          <Lever m={m} side={1} mat={m.steel} />
        </group>
        <mesh geometry={box(0.42, 0.07, 0.004)} material={m.stairSign} position={[-DOOR_W / 2, 1.78, 0.028]} />
      </group>
      {/* tanda EXIT di atas pintu */}
      <mesh geometry={rbox(0.42, 0.16, 0.05, 0.01)} material={m.dark} position={[0, DOOR_H + 0.22, 0.03]} />
      <mesh geometry={box(0.38, 0.13, 0.004)} material={m.exit} position={[0, DOOR_H + 0.22, 0.057]} />
      {/* cahaya panas dari celah bawah pintu */}
      {heat > 0.01 ? <Glow at={[0, 0.02, 0.12]} size={1.2 * heat} color="#ff5a1f" opacity={0.85 * heat} /> : null}
    </group>
  );
};

// ------------------------------------------------------------------ lift (pintu baja di dinding belakang)
export const Lift: React.FC<{ m: Mats; x?: number }> = ({ m, x = LIFT_X }) => {
  const floorMat = useMemo(() => new THREE.MeshStandardMaterial({ map: signTex("lift-7", "7", "#0a0a0a", "#ff6a3a", 256, 160), emissive: "#ffffff", emissiveMap: signTex("lift-7", "7", "#0a0a0a", "#ff6a3a", 256, 160), emissiveIntensity: 0.6 }), []);
  return (
    <group position={[x, 0, -HALL_D]}>
      <mesh geometry={box(1.5, 2.45, 0.05)} material={m.steel} position={[0, 1.225, 0.02]} />
      <mesh geometry={box(0.6, 2.1, 0.02)} material={m.steel} position={[-0.305, 1.05, 0.055]} castShadow />
      <mesh geometry={box(0.6, 2.1, 0.02)} material={m.steel} position={[0.305, 1.05, 0.055]} castShadow />
      <mesh geometry={box(0.008, 2.1, 0.03)} material={m.dark} position={[0, 1.05, 0.06]} />
      <mesh geometry={box(0.22, 0.13, 0.01)} material={floorMat} position={[0, 2.28, 0.05]} />
      <group position={[0.95, 1.1, 0.02]}>
        <mesh geometry={rbox(0.12, 0.28, 0.02, 0.01)} material={m.steel} />
        <mesh geometry={cyl(0.022, 0.022, 0.02, 20)} material={m.lampOn} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.05, 0.012]} />
        <mesh geometry={cyl(0.022, 0.022, 0.02, 20)} material={m.lampOn} rotation={[Math.PI / 2, 0, 0]} position={[0, -0.05, 0.012]} />
      </group>
    </group>
  );
};

// ------------------------------------------------------------------ lorong lengkap
export const Corridor: React.FC<{ m: Mats; doors?: boolean; stair?: React.ReactNode; lift?: boolean; edge?: number; x0?: number; x1?: number }> = ({ m, doors = true, stair, lift = true, edge = 1, x0 = HALL_X[0], x1 = HALL_X[1] }) => {
  const len = x1 - x0;
  const cx = (x0 + x1) / 2;
  const sconces = useMemo(() => ROOM_DOORS.slice(0, -1).map((d, i) => (d.x + ROOM_DOORS[i + 1].x) / 2), []);
  return (
    <group>
      {/* lantai karpet + plafon */}
      <mesh geometry={box(len, 0.04, HALL_D * 2 + 0.3)} material={m.carpet} position={[cx, -0.02, 0]} receiveShadow />
      {/* lantai lanjut ke depan potongan (agar tepi bawah layar tidak hitam) */}
      <mesh geometry={box(len, 0.04, 4.5)} material={m.floorOut} position={[cx, -0.025, HALL_D + 0.15 + 2.25]} receiveShadow />
      <mesh geometry={box(len, 0.06, HALL_D * 2 + 0.3)} material={m.ceil} position={[cx, CEIL + 0.03, 0]} />
      {/* dinding belakang: wallpaper atas, wainscot kayu bawah, list */}
      <mesh geometry={box(len, CEIL, 0.1)} material={m.wall} position={[cx, CEIL / 2, -HALL_D - 0.05]} receiveShadow />
      <mesh geometry={box(len, 0.95, 0.03)} material={m.wain} position={[cx, 0.475, -HALL_D + 0.012]} receiveShadow />
      <mesh geometry={box(len, 0.05, 0.05)} material={m.trim} position={[cx, 0.97, -HALL_D + 0.02]} />
      <mesh geometry={box(len, 0.12, 0.04)} material={m.trim} position={[cx, 0.06, -HALL_D + 0.025]} />
      <mesh geometry={box(len, 0.1, 0.1)} material={m.trim} position={[cx, CEIL - 0.05, -HALL_D + 0.03]} />
      {/* lampu plafon tanam */}
      {Array.from({ length: Math.ceil(len / 1.6) }, (_, i) => x0 + 0.8 + i * 1.6).map((x) => (
        <mesh key={x} geometry={cyl(0.09, 0.09, 0.02, 24)} material={m.lampOn} position={[x, CEIL - 0.005, 0]} />
      ))}
      {/* pendar lampu plafon menembus asap */}
      {Array.from({ length: Math.ceil(len / 1.6) }, (_, i) => x0 + 0.8 + i * 1.6).map((x) => (
        <mesh key={`h${x}`} material={m.halo} position={[x, CEIL - 0.16, HALL_D - 0.05]}>
          <planeGeometry args={[1.1, 0.75]} />
        </mesh>
      ))}
      {doors ? ROOM_DOORS.map((d) => <RoomDoor key={d.n} m={m} x={d.x} n={d.n} />) : null}
      {/* lampu dinding di antara pintu */}
      {sconces.map((x) => (
        <group key={x} position={[x, 1.75, -HALL_D + 0.08]}>
          <mesh geometry={cyl(0.07, 0.1, 0.18, 24)} material={m.shade} />
          <mesh geometry={box(0.03, 0.12, 0.06)} material={m.brass} position={[0, -0.12, -0.03]} />
        </group>
      ))}
      {lift ? <Lift m={m} /> : null}
      {stair}
      {/* tepi potongan bercahaya (dinding depan dibuka) */}
      {edge > 0 ? (
        <group>
          <mesh geometry={box(len, 0.012, 0.012)} material={m.edge} position={[cx, 0.006, HALL_D + 0.15]} />
          <mesh geometry={box(len, 0.012, 0.012)} material={m.edge} position={[cx, CEIL, HALL_D + 0.15]} />
        </group>
      ) : null}
    </group>
  );
};

// ------------------------------------------------------------------ lapisan asap (turun dari plafon)
/**
 * Lapisan asap pekat: sprite gelap berjajar di antara `bottom` dan plafon, hanyut ke arah `drift` (m/dtk, sumbu x),
 * tepi bawah bergelombang. `density` 0..1. Warna mendekati hitam kecokelatan; sisi bawah sedikit diterangi api.
 */
export const SmokeLayer: React.FC<{ t: number; bottom: number; top?: number; x0?: number; x1?: number; density?: number; drift?: number; color?: string; count?: number; z0?: number; z1?: number; seed?: number }> = ({
  t,
  bottom,
  top = CEIL,
  x0 = -6,
  x1 = 6,
  density = 1,
  drift = -0.18,
  color = "#1b1612",
  count = 150,
  z0 = -HALL_D + 0.1,
  z1 = HALL_D + 0.1,
  seed = 1,
}) => {
  const mats = useMemo(() => Array.from({ length: count }, (_, i) => new THREE.SpriteMaterial({ map: smokeTex(), color: new THREE.Color(color).multiplyScalar(0.85 + 0.35 * rnd(i, seed + 7)), depthWrite: false, transparent: true })), [count, color, seed]);
  const span = x1 - x0;
  return (
    <group>
      {mats.map((mat, i) => {
        const u = rnd(i, seed);
        const v = rnd(i, seed + 1);
        const w = rnd(i, seed + 2);
        const x = x0 + ((((u * span + drift * t * (0.7 + 0.6 * w)) % span) + span) % span);
        const h = Math.max(0.1, top - bottom);
        // lebih rapat di atas, tepi bawah bergulung
        const yy = bottom + h * (0.15 + 0.85 * Math.pow(v, 0.7)) + 0.12 * Math.sin(t * 0.7 + i * 1.7);
        const z = z0 + (z1 - z0) * w;
        const edge = v < 0.25 ? 1 : 0;
        const sc = (0.9 + 0.9 * rnd(i, seed + 3)) * (edge ? 0.9 : 1.3);
        mat.opacity = Math.min(1, density) * (edge ? 0.5 : 0.62) * Math.min(1, (yy - bottom + 0.3) / 0.5);
        mat.rotation = i * 1.1 + t * 0.12 * (i % 2 ? 1 : -1);
        return <sprite key={i} material={mat} position={[x, yy, z]} scale={[sc, sc * 0.75, sc]} />;
      })}
    </group>
  );
};

/** lembar asap bertekstur: noise fbm silinder (tersambung mulus arah x), tepi bawah bergulung transparan, makin pekat ke atas */
const smokeSheetTex = (seed: number) => {
  const t = canvasTex(`smoke-sheet-${seed}`, 512, (ctx, s, h) => {
    const img = ctx.createImageData(s, h);
    const R = 2.2;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < s; x++) {
        const ang = (x / s) * Math.PI * 2;
        const cx = Math.cos(ang) * R + seed * 3.1;
        const cz = Math.sin(ang) * R;
        const n = fbm(cx, y / 60 + seed, cz, 5);
        const n2 = fbm(cx * 2.3 + 5, y / 26, cz * 2.3, 4);
        const up = 1 - y / h; // 0 = bawah, 1 = atas
        const edge = 0.08 + 0.32 * (n - 0.35);
        const a = Math.min(1, Math.max(0, (up - edge) / 0.3)) * (0.5 + 0.65 * n2);
        const k = (y * s + x) * 4;
        // gumpalan bergradasi: inti gelap, sisi gumpal tersorot (kontras cukup agar terbaca sebagai asap bervolume)
        const grain = (rnd(x * 613 + y * 7919, seed + 11) - 0.5) * 0.55; // butiran jelaga halus
        const v = Math.max(0.05, 0.28 + 1.9 * n * n + 0.9 * Math.max(0, n2 - 0.52) + grain);
        const warm = Math.max(0, 1 - up * 2.6); // sisi bawah diterangi api
        img.data[k] = Math.min(255, (30 + 46 * warm) * v);
        img.data[k + 1] = Math.min(255, (25 + 20 * warm) * v);
        img.data[k + 2] = Math.min(255, (22 + 8 * warm) * v);
        img.data[k + 3] = Math.min(255, a * 255);
      }
    ctx.putImageData(img, 0, 0);
  });
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
};
const SLAB_Z = [-0.75, -0.38, 0.0, 0.38, 0.78];
/**
 * Lapisan asap pekat (lembar-lembar bertekstur berjajar dalam kedalaman lorong, hanyut pelan ke -x). Tepi bawah di `bottom`,
 * pekat sampai plafon. MeshBasicMaterial transparan (jalur yang aman untuk PostFX).
 */
export const SmokeSlab: React.FC<{ t: number; bottom: number; density?: number; x0?: number; x1?: number; zs?: number[]; top?: number }> = ({
  t,
  bottom,
  density = 1,
  x0 = -9,
  x1 = 9,
  zs = SLAB_Z,
  top = CEIL,
}) => {
  const len = x1 - x0;
  const mats = useMemo(
    () =>
      zs.map((_, i) => {
        const tex = smokeSheetTex(i % 3).clone();
        tex.repeat.set(len / 5.5, 1);
        tex.needsUpdate = true;
        return new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
      }),
    [zs, len],
  );
  const y0 = Math.max(0, bottom - 0.35);
  const h = top - y0;
  return (
    <group>
      {mats.map((m, i) => {
        (m.map as THREE.Texture).offset.set(0.31 * i + t * (0.018 + 0.006 * i), 0);
        m.opacity = Math.min(1, density * (i === zs.length - 1 ? 0.75 : 0.9));
        return (
          <mesh key={i} material={m} position={[(x0 + x1) / 2, y0 + h / 2, zs[i]]} scale={[len, h, 1]} frustumCulled={false}>
            <planeGeometry args={[1, 1]} />
          </mesh>
        );
      })}
    </group>
  );
};

/**
 * Bara & abu melayang (InstancedMesh + MeshBasicMaterial aditif — jalur aman PostFX). Hanyut ke -x dan naik pelan,
 * berkelip; sebagian abu gelap kecil. Deterministik per indeks.
 */
export const Embers: React.FC<{ t: number; count?: number; x0?: number; x1?: number; y0?: number; y1?: number; z0?: number; z1?: number; power?: number }> = ({
  t,
  count = 260,
  x0 = -9,
  x1 = 9,
  y0 = 0.5,
  y1 = 2.5,
  z0 = -0.8,
  z1 = 0.9,
  power = 1,
}) => {
  const mesh = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.MeshBasicMaterial({ map: glowTex(), color: "#ffffff", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: false });
    const im = new THREE.InstancedMesh(g, mat, count);
    im.frustumCulled = false;
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
    return im;
  }, [count]);
  const o = useMemo(() => new THREE.Object3D(), []);
  const col = useMemo(() => new THREE.Color(), []);
  const span = x1 - x0;
  for (let i = 0; i < count; i++) {
    const sp = 0.12 + 0.25 * rnd(i, 31);
    const x = x0 + ((((rnd(i, 32) * span - sp * t) % span) + span) % span);
    const life = 5 + 4 * rnd(i, 33);
    const ph = (((t / life + rnd(i, 34)) % 1) + 1) % 1;
    const y = y0 + (y1 - y0) * ((rnd(i, 35) + ph * 0.35) % 1) + 0.05 * Math.sin(t * 1.3 + i);
    const z = z0 + (z1 - z0) * rnd(i, 36);
    const ember = rnd(i, 37) < 0.55;
    const flick = 0.55 + 0.45 * Math.sin(t * (6 + 5 * rnd(i, 38)) + i * 2.1);
    const sz = (ember ? 0.022 : 0.016) * (0.6 + 0.8 * rnd(i, 39)) * Math.sin(Math.PI * ph);
    o.position.set(x, y, z);
    o.scale.setScalar(Math.max(1e-4, sz));
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    if (ember) col.setRGB(1.0 * flick * power, 0.45 * flick * power, 0.12 * flick * power);
    else col.setRGB(0.25 * power, 0.22 * power, 0.2 * power);
    mesh.setColorAt(i, col);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return <primitive object={mesh} />;
};

/** cahaya api berkedip (titik cahaya oranye + halo) */
export const FireGlow: React.FC<{ at: V3; t: number; power?: number }> = ({ at, t, power = 1 }) => {
  const f = 0.75 + 0.15 * Math.sin(t * 11.3) + 0.1 * Math.sin(t * 23.1 + 1.3) + 0.08 * Math.sin(t * 5.7);
  return (
    <group>
      <pointLight position={at} intensity={14 * power * f} distance={9} decay={1.6} color="#ff7a2a" />
      <Glow at={at} size={2.4 * power} color="#ff6a1a" opacity={0.55 * f * power} />
    </group>
  );
};

// ------------------------------------------------------------------ benda kecil
/** kain/handuk basah (lembar melengkung) — ditempel ke tangan */
export const Cloth: React.FC<{ color?: string; w?: number; h?: number; wet?: boolean }> = ({ color = "#e8eef2", w = 0.24, h = 0.2, wet = true }) => {
  const g = useMemo(() => {
    const p = new THREE.PlaneGeometry(w, h, 12, 10);
    const a = p.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i);
      const y = a.getY(i);
      a.setZ(i, 0.03 * Math.sin(x * 18 + y * 7) + 0.05 * (x / w) ** 2 * 4 - 0.02 * Math.cos(y * 11));
    }
    p.computeVertexNormals();
    return p;
  }, [w, h]);
  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({ color, roughness: wet ? 0.45 : 0.9, clearcoat: wet ? 0.5 : 0, side: THREE.DoubleSide }), [color, wet]);
  return <mesh geometry={g} material={mat} castShadow />;
};
/** handuk tergulung (disumbat ke celah bawah pintu) */
export const RolledTowel: React.FC<{ len?: number; color?: string }> = ({ len = 0.9, color = "#f2f4f6" }) => {
  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({ color, roughness: 0.55, clearcoat: 0.4, sheen: 1, sheenRoughness: 0.8 }), [color]);
  return (
    <group rotation={[0, 0, Math.PI / 2]}>
      <mesh geometry={cyl(0.045, 0.05, len, 24)} material={mat} castShadow />
      {[-0.3, 0, 0.3].map((y) => (
        <mesh key={y} geometry={geo("towel-ring", () => new THREE.TorusGeometry(0.048, 0.006, 8, 24))} material={mat} position={[0, y * len * 0.9, 0]} rotation={[Math.PI / 2, 0, 0]} />
      ))}
    </group>
  );
};
/** kartu kunci kamar hotel */
export const KeyCard: React.FC = () => {
  const tex = useMemo(
    () =>
      canvasTex("keycard", 512, (ctx, s, h) => {
        const g = ctx.createLinearGradient(0, 0, s, h);
        g.addColorStop(0, "#0f2c4a");
        g.addColorStop(1, "#1f5d8a");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, s, h);
        ctx.strokeStyle = "rgba(231,200,134,.9)";
        ctx.lineWidth = 6;
        ctx.strokeRect(18, 18, s - 36, h - 36);
        ctx.fillStyle = "#e7c886";
        ctx.font = `700 54px "Plus Jakarta Sans", Inter, Arial`;
        ctx.fillText("HOTEL", 46, 96);
        ctx.font = `800 120px "Plus Jakarta Sans", Inter, Arial`;
        ctx.fillText("712", 46, 250);
      }, 322),
    [],
  );
  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.3, clearcoat: 1 }), [tex]);
  return <mesh geometry={rbox(0.0856, 0.054, 0.0012, 0.0006)} material={mat} castShadow />;
};

// ------------------------------------------------------------------ kamar hotel potongan (jendela di dinding belakang z=-1.6, pintu di dinding kiri x=-1.6)
export const ROOM = { w: 3.2, d: 3.2, door: { x: -1.6, z: 0.3 }, win: { x: 0.55, y: 1.45 } };
export const HotelRoom: React.FC<{ m: Mats; t: number; towel?: number; smokeIn?: number }> = ({ m, t, towel = 1 }) => {
  const city = useMemo(() => {
    const tx = canvasTex("city-night", 512, (ctx, s, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#050a16");
      g.addColorStop(1, "#1a1c2c");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, h);
      for (let i = 0; i < 26; i++) {
        const bx = rnd(i, 1) * s;
        const bw = 24 + rnd(i, 2) * 50;
        const bh = h * (0.3 + rnd(i, 3) * 0.6);
        ctx.fillStyle = `rgb(${12 + rnd(i, 4) * 14},${14 + rnd(i, 4) * 14},${24 + rnd(i, 4) * 20})`;
        ctx.fillRect(bx, h - bh, bw, bh);
        for (let k = 0; k < 40; k++) if (rnd(i * 50 + k, 5) > 0.5) {
          ctx.fillStyle = rnd(i * 50 + k, 6) > 0.3 ? "rgba(255,214,150,.85)" : "rgba(180,220,255,.7)";
          ctx.fillRect(bx + 4 + (k % 4) * (bw / 4.2), h - bh + 8 + Math.floor(k / 4) * 14, 5, 6);
        }
      }
    }, 512);
    return new THREE.MeshBasicMaterial({ map: tx });
  }, []);
  const sheet = useMemo(() => new THREE.MeshStandardMaterial({ color: "#f4f1ea", roughness: 0.85 }), []);
  const blanket = useMemo(() => new THREE.MeshStandardMaterial({ color: "#3b4a63", roughness: 0.9 }), []);
  const curtain = useMemo(() => new THREE.MeshStandardMaterial({ color: "#8a7458", roughness: 0.9, side: THREE.DoubleSide }), []);
  const W = ROOM.w;
  const D = ROOM.d;
  return (
    <group>
      <mesh geometry={box(W, 0.04, D)} material={m.carpet} position={[0, -0.02, 0]} receiveShadow />
      <mesh geometry={box(W, 0.06, D)} material={m.ceil} position={[0, CEIL + 0.03, 0]} />
      {/* dinding belakang dengan bukaan jendela (4 potong) */}
      {(() => {
        const wx = ROOM.win.x;
        const ww = 1.3;
        const wy0 = 0.85;
        const wy1 = 2.25;
        const z = -D / 2;
        return (
          <group>
            <mesh geometry={box(wx - ww / 2 + W / 2, CEIL, 0.1)} material={m.wall} position={[(-W / 2 + wx - ww / 2) / 2, CEIL / 2, z]} />
            <mesh geometry={box(W / 2 - (wx + ww / 2), CEIL, 0.1)} material={m.wall} position={[(W / 2 + wx + ww / 2) / 2, CEIL / 2, z]} />
            <mesh geometry={box(ww, wy0, 0.1)} material={m.wall} position={[wx, wy0 / 2, z]} />
            <mesh geometry={box(ww, CEIL - wy1, 0.1)} material={m.wall} position={[wx, (CEIL + wy1) / 2, z]} />
            <mesh geometry={box(ww, wy1 - wy0, 0.02)} material={m.glass} position={[wx, (wy0 + wy1) / 2, z + 0.02]} />
            <mesh geometry={box(ww, wy1 - wy0, 0.01)} material={city} position={[wx, (wy0 + wy1) / 2, z - 0.6]} />
            <mesh geometry={box(ww + 0.1, 0.05, 0.16)} material={m.trim} position={[wx, wy0, z + 0.06]} />
            {/* gorden */}
            {[-1, 1].map((sd) => (
              <mesh key={sd} geometry={geo("curtain", () => {
                const p = new THREE.PlaneGeometry(0.42, 2.3, 16, 2);
                const a = p.attributes.position;
                for (let i = 0; i < a.count; i++) a.setZ(i, 0.04 * Math.sin(a.getX(i) * 40));
                p.computeVertexNormals();
                return p;
              })} material={curtain} position={[wx + sd * (ww / 2 + 0.22), 1.3, z + 0.12]} />
            ))}
          </group>
        );
      })()}
      {/* dinding kiri dengan pintu kamar */}
      <mesh geometry={box(0.1, CEIL, D)} material={m.wall} position={[-W / 2, CEIL / 2, 0]} />
      <group position={[-W / 2 + 0.06, 0, ROOM.door.z]} rotation={[0, Math.PI / 2, 0]}>
        <mesh geometry={rbox(DOOR_W, DOOR_H, 0.045, 0.006)} material={m.door} position={[0, DOOR_H / 2, 0]} />
        <mesh geometry={box(DOOR_W + 0.16, 0.08, 0.06)} material={m.frame} position={[0, DOOR_H + 0.04, 0]} />
        <group position={[DOOR_W / 2 - 0.1, 0.98, 0.03]}>
          <Lever m={m} side={-1} />
        </group>
        {/* handuk basah di celah bawah */}
        <group position={[0, 0.045, 0.08 + 0.4 * (1 - towel)]} scale={[1, 1, 1]}>
          {towel > 0.01 ? <RolledTowel len={DOOR_W * 0.95} /> : null}
        </group>
      </group>
      {/* ranjang */}
      <group position={[0.75, 0, 0.75]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh geometry={rbox(1.6, 0.42, 2.0, 0.04)} material={m.frame} position={[0, 0.21, 0]} />
        <mesh geometry={rbox(1.56, 0.22, 1.96, 0.08)} material={sheet} position={[0, 0.53, 0]} />
        <mesh geometry={rbox(1.6, 0.06, 1.2, 0.03)} material={blanket} position={[0, 0.66, 0.38]} />
        <mesh geometry={rbox(1.7, 1.1, 0.08, 0.02)} material={m.wain} position={[0, 0.85, -1.02]} />
      </group>
      {/* lampu meja */}
      <group position={[-0.5, 0, -1.1]}>
        <mesh geometry={rbox(0.45, 0.55, 0.4, 0.02)} material={m.frame} position={[0, 0.275, 0]} />
        <mesh geometry={cyl(0.1, 0.14, 0.2, 24)} material={m.shade} position={[0, 0.85, 0]} />
        <mesh geometry={cyl(0.015, 0.015, 0.3, 10)} material={m.brass} position={[0, 0.65, 0]} />
        <pointLight position={[0, 0.85, 0.1]} intensity={0.9 + 0.05 * Math.sin(t)} distance={4} color="#ffcf8a" />
      </group>
    </group>
  );
};
