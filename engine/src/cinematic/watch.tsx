/**
 * Jam tangan mekanik prosedural (video "Cara Kerja Jam Tangan Mekanik", seri Membedah, 2026-12-12).
 * Satuan: 1 = diameter casing 40 mm. Dial menghadap +z.
 *
 *   <Watch clock={…} kin={escapement(tSim)} explode={…} xray={…} />    jam lengkap (casing baja, kaca safir, dial sunburst,
 *                                                                      jarum dauphine, mahkota bergerigi, tali kulit)
 *   <Movement kin={…} bridges={…} lid={…} wind={…} />                   mesin saja (pelat perlage, jembatan Côtes de Genève,
 *                                                                      sekrup biru, batu rubi, barel + pegas utama, roda gigi,
 *                                                                      roda pelepas club-tooth, garpu jangkar, roda keseimbangan +
 *                                                                      pegas rambut, rotor otomatis); sisi jembatan menghadap +z
 *
 * Kinematika escapement nyata (`escapement`): roda keseimbangan berayun sinus 4 Hz (8 ayunan/detik); tiap kali melewati
 * titik tengah, garpu berpindah sisi, roda pelepas maju setengah gigi lalu TERKUNCI (`lock` = kilat kunci), dan roda
 * keseimbangan menerima dorongan (`impulse`). Rangkaian roda gigi mengikuti roda pelepas dengan rasio nyata kira-kira.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { canvasTex, clamp01, rnd } from "./look.ts";
import { Glow, type V3 } from "./stage.tsx";
import { XRay } from "./xray.tsx";

type P2 = [number, number];

// ============================================================================================ tata letak mesin
/** posisi pusat tiap komponen di bidang mesin (x,y) + jari-jari */
export const MV = {
  R: 0.38,
  bar: [0.05, 0.14] as P2,
  barR: 0.11,
  cen: [0, 0] as P2,
  cenR: 0.075,
  thd: [-0.1, -0.04] as P2,
  thdR: 0.06,
  fth: [-0.07, -0.13] as P2,
  fthR: 0.055,
  esc: [0, -0.155] as P2,
  escR: 0.04,
  pal: [0.039, -0.207] as P2,
  bal: [0.09, -0.275] as P2,
  balR: 0.075,
};
/** ketinggian (z) tiap lapisan di atas pelat */
export const MZ = { cen: 0.012, fth: 0.02, thd: 0.03, esc: 0.032, pal: 0.034, bar: 0.034, bal: 0.058, hair: 0.068, bridge: 0.088, cock: 0.098, rotor: 0.135 };
/** arah garis escapement (roda pelepas → garpu → roda keseimbangan) */
const PAL_DIR = Math.atan2(MV.bal[1] - MV.pal[1], MV.bal[0] - MV.pal[0]);

// ============================================================================================ kinematika
export const BEAT_HZ = 4; // osilasi penuh per detik (28 800 ayunan/jam)
const FORK = 0.15; // sudut garpu tiap sisi (rad)
const ss = (a: number, b: number, x: number) => {
  const k = clamp01((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
export type Kin = { theta: number; fork: number; esc: number; lock: number; impulse: number; n: number };
/** keadaan escapement pada waktu simulasi `tSim` (detik nyata jam; perlambat dengan mengalikan waktu adegan) */
export const escapement = (tSim: number, amp = 4.3): Kin => {
  const phi = 2 * Math.PI * BEAT_HZ * tSim;
  const theta = amp * Math.sin(phi);
  const u = phi / Math.PI + 0.5;
  const n = Math.floor(u);
  const fr = u - n;
  const k = ss(0.42, 0.58, fr);
  const sign = ((n % 2) + 2) % 2 === 0 ? 1 : -1;
  return {
    theta,
    fork: FORK * sign * (1 - 2 * k),
    esc: -(n + k) * ((2 * Math.PI) / 30),
    lock: fr > 0.58 ? Math.exp(-(fr - 0.58) * 9) : 0,
    impulse: fr > 0.42 && fr < 0.58 ? Math.sin((Math.PI * (fr - 0.42)) / 0.16) : 0,
    n,
  };
};
/** waktu simulasi dari kecepatan yang berubah (integral numerik deterministik), `speed(t)` = faktor perlambatan */
export const simTime = (t: number, speed: (t: number) => number, t0 = 0) => {
  const dt = 1 / 120;
  let s = t0;
  for (let x = 0; x < t; x += dt) s += speed(Math.min(t, x + dt / 2)) * Math.min(dt, t - x);
  return s;
};
/** sudut roda-roda dari sudut roda pelepas (+ `spin` tambahan pada roda tengah, untuk adegan berputar bebas) */
const trainAngles = (esc: number, spin = 0) => {
  const fth = -esc / 8;
  const thd = -fth / 7.5;
  const cen = -thd / 8 + spin;
  const s = spin;
  return { esc: esc - s * 480, fth: fth + s * 60, thd: thd - s * 8, cen, bar: -cen / 6 };
};

// ============================================================================================ tekstur
const perlageTex = () =>
  canvasTex("w-perlage", 512, (ctx, s) => {
    ctx.fillStyle = "#b4b9c1";
    ctx.fillRect(0, 0, s, s);
    const step = 30;
    for (let row = -1; row < s / (step * 0.72) + 2; row++)
      for (let col = -1; col < s / (step * 0.8) + 2; col++) {
        const cx = col * step * 0.8 + (row % 2 ? step * 0.4 : 0);
        const cy = row * step * 0.72;
        for (let r = step * 0.62; r > 1; r -= 1.5) {
          const v = Math.round(170 + 50 * Math.sin(r * 0.8 + col * 1.3 + row * 2.1));
          ctx.strokeStyle = `rgb(${v},${v + 3},${v + 8})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
  });
const genevaTex = () =>
  canvasTex("w-geneva", 512, (ctx, s) => {
    const w = 46;
    for (let x = -w; x < s + w; x += w) {
      const g = ctx.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, "#a9afb7");
      g.addColorStop(0.42, "#e4e7eb");
      g.addColorStop(0.58, "#d2d6dc");
      g.addColorStop(1, "#a3a9b1");
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, w, s);
    }
    for (let i = 0; i < 1600; i++) {
      const x = rnd(i, 3) * s;
      ctx.strokeStyle = `rgba(255,255,255,${0.03 + 0.07 * rnd(i, 4)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + (rnd(i, 5) - 0.5) * 3, s);
      ctx.stroke();
    }
  });
const dialTex = () =>
  canvasTex("w-dial", 1024, (ctx, s) => {
    const c = s / 2;
    const g = ctx.createRadialGradient(c, c, 0, c, c, c);
    g.addColorStop(0, "#1e3f78");
    g.addColorStop(0.7, "#132a55");
    g.addColorStop(1, "#08142c");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    // sunburst: garis radial halus
    for (let i = 0; i < 1400; i++) {
      const a = (i / 1400) * Math.PI * 2;
      const k = 0.5 + 0.5 * Math.sin(a * 2 + 0.6);
      ctx.strokeStyle = `rgba(${150 + 80 * k},${190 + 50 * k},255,${0.035 + 0.06 * k * rnd(i, 9)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(c, c);
      ctx.lineTo(c + Math.cos(a) * c, c + Math.sin(a) * c);
      ctx.stroke();
    }
    // rel menit tercetak
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const big = i % 5 === 0;
      const r0 = c * (big ? 0.905 : 0.925);
      const r1 = c * 0.965;
      ctx.strokeStyle = "rgba(235,240,250,.9)";
      ctx.lineWidth = big ? 5 : 2.5;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0);
      ctx.lineTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(235,240,250,.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(c, c, c * 0.968, 0, Math.PI * 2);
    ctx.stroke();
    // tulisan kecil generik (tanpa merek)
    ctx.fillStyle = "rgba(235,240,250,.85)";
    ctx.textAlign = "center";
    ctx.font = "600 34px sans-serif";
    ctx.fillText("AUTOMATIC", c, c + c * 0.42);
    ctx.font = "500 22px sans-serif";
    ctx.fillText("25 JEWELS", c, c + c * 0.49);
  });
const leatherTex = () =>
  canvasTex(
    "w-leather",
    256,
    (ctx, s, h) => {
      ctx.fillStyle = "#5a3520";
      ctx.fillRect(0, 0, s, h);
      for (let i = 0; i < 9000; i++) {
        const v = rnd(i, 11);
        ctx.fillStyle = v > 0.5 ? `rgba(120,78,48,${0.25 * v})` : `rgba(28,14,6,${0.35 * (1 - v)})`;
        ctx.beginPath();
        ctx.arc(rnd(i, 12) * s, rnd(i, 13) * h, 0.6 + 2 * rnd(i, 14), 0, Math.PI * 2);
        ctx.fill();
      }
      // jahitan tepi
      ctx.strokeStyle = "rgba(225,205,170,.9)";
      ctx.lineWidth = 3;
      for (const x of [16, s - 16])
        for (let y = 4; y < h; y += 22) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + 12);
          ctx.stroke();
        }
      const g = ctx.createLinearGradient(0, 0, s, 0);
      g.addColorStop(0, "rgba(0,0,0,.45)");
      g.addColorStop(0.08, "rgba(0,0,0,0)");
      g.addColorStop(0.92, "rgba(0,0,0,0)");
      g.addColorStop(1, "rgba(0,0,0,.45)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, h);
    },
    1024,
  );
const knurlTex = () =>
  canvasTex("w-knurl", 256, (ctx, s) => {
    for (let x = 0; x < s; x += 8) {
      const g = ctx.createLinearGradient(x, 0, x + 8, 0);
      g.addColorStop(0, "#202020");
      g.addColorStop(0.5, "#ffffff");
      g.addColorStop(1, "#202020");
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, 8, s);
    }
  });
const brushTex = () =>
  canvasTex("w-brush", 512, (ctx, s) => {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 2600; i++) {
      const y = rnd(i, 21) * s;
      const v = Math.round(90 + 80 * rnd(i, 22));
      ctx.strokeStyle = `rgba(${v},${v},${v},.35)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(s, y + (rnd(i, 23) - 0.5) * 2);
      ctx.stroke();
    }
  });
const repeatTex = (t: THREE.Texture, r: number) => {
  const c = t.clone();
  c.wrapS = c.wrapT = THREE.RepeatWrapping;
  c.repeat.set(r, r);
  c.needsUpdate = true;
  return c;
};

// ============================================================================================ material
const makeMats = () => {
  const brushed = repeatTex(brushTex(), 3);
  brushed.colorSpace = THREE.NoColorSpace;
  return {
    steel: new THREE.MeshStandardMaterial({ color: "#d9dde3", metalness: 1, roughness: 0.3, bumpMap: brushed, bumpScale: 0.15 }),
    polish: new THREE.MeshStandardMaterial({ color: "#e6e9ee", metalness: 1, roughness: 0.18 }),
    plate: new THREE.MeshStandardMaterial({ color: "#ffffff", map: repeatTex(perlageTex(), 3.2), metalness: 1, roughness: 0.38 }),
    bridge: new THREE.MeshStandardMaterial({ color: "#d3d8df", map: repeatTex(genevaTex(), 3.4), metalness: 1, roughness: 0.4 }),
    barFloor: new THREE.MeshStandardMaterial({ color: "#f0cd86", map: repeatTex(perlageTex(), 6), metalness: 1, roughness: 0.34 }),
    gilt: new THREE.MeshStandardMaterial({ color: "#e3b866", metalness: 1, roughness: 0.3 }),
    gold: new THREE.MeshStandardMaterial({ color: "#f0c674", metalness: 1, roughness: 0.24 }),
    pinion: new THREE.MeshStandardMaterial({ color: "#cfd4da", metalness: 1, roughness: 0.22 }),
    blued: new THREE.MeshStandardMaterial({ color: "#2347b8", metalness: 1, roughness: 0.28 }),
    ruby: new THREE.MeshPhysicalMaterial({ color: "#c2102e", roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, emissive: "#5c0012", emissiveIntensity: 0.35, specularIntensity: 1 }),
    hole: new THREE.MeshStandardMaterial({ color: "#14070a", roughness: 0.4 }),
    spring: new THREE.MeshStandardMaterial({ color: "#e4e9ef", metalness: 1, roughness: 0.36, side: THREE.DoubleSide, emissive: "#1c2430", emissiveIntensity: 0.6 }),
    hair: new THREE.MeshStandardMaterial({ color: "#9cb2d8", metalness: 1, roughness: 0.25, side: THREE.DoubleSide }),
    dial: new THREE.MeshStandardMaterial({ map: dialTex(), metalness: 0.2, roughness: 0.42, envMapIntensity: 0.7 }),
    lume: new THREE.MeshStandardMaterial({ color: "#efe8cf", roughness: 0.5, emissive: "#a9f0d0", emissiveIntensity: 0.12 }),
    tip: new THREE.MeshStandardMaterial({ color: "#ff5a28", metalness: 0.3, roughness: 0.35 }),
    crystal: new THREE.MeshPhysicalMaterial({ color: "#ffffff", metalness: 0, roughness: 0.02, transparent: true, opacity: 0.16, clearcoat: 1, envMapIntensity: 2.2, depthWrite: false }),
    leather: new THREE.MeshStandardMaterial({ map: leatherTex(), roughness: 0.62, metalness: 0 }),
    knurl: new THREE.MeshStandardMaterial({ color: "#e0e3e8", metalness: 1, roughness: 0.3, bumpMap: knurlTex(), bumpScale: 1.5 }),
    rotor: new THREE.MeshStandardMaterial({ color: "#ffffff", map: repeatTex(genevaTex(), 1.6), metalness: 1, roughness: 0.3 }),
    rotorRim: new THREE.MeshStandardMaterial({ color: "#c79a4c", metalness: 1, roughness: 0.32 }),
  };
};
let MATS: ReturnType<typeof makeMats> | null = null;
export const watchMats = () => (MATS ??= makeMats());

// ============================================================================================ geometri
const gcache = new Map<string, THREE.BufferGeometry>();
const cached = (key: string, make: () => THREE.BufferGeometry) => {
  const hit = gcache.get(key);
  if (hit) return hit;
  const g = make();
  gcache.set(key, g);
  return g;
};

/** roda gigi pipih berjari (crossing) — `club` = gigi roda pelepas Swiss lever (ujung seperti stik golf) */
export const gearGeo = (r: number, teeth: number, o: { h?: number; spokes?: number; thick?: number; club?: boolean; hub?: number; rim?: number } = {}) => {
  const h = o.h ?? r * 0.075;
  const thick = o.thick ?? 0.006;
  const spokes = o.spokes ?? 4;
  const hub = o.hub ?? r * 0.2;
  const rim = o.rim ?? r * 0.13;
  return cached(`gear:${r}:${teeth}:${h}:${spokes}:${thick}:${o.club}:${hub}:${rim}`, () => {
    const sh = new THREE.Shape();
    if (teeth === 0) sh.absarc(0, 0, r, 0, Math.PI * 2, false);
    else {
      const p = (Math.PI * 2) / teeth;
      const rr = r - h;
      const pts: P2[] = [];
      for (let i = 0; i < teeth; i++) {
        const a = i * p;
        const prof: [number, number][] = o.club
          ? [[rr, 0], [r * 0.985, 0.42], [r, 0.5], [r * 0.965, 0.6], [rr, 0.68]]
          : [[rr, 0], [rr, 0.14], [r * 0.985, 0.32], [r, 0.4], [r * 0.985, 0.48], [rr, 0.68]];
        for (const [rad, f] of prof) pts.push([rad * Math.cos(a + f * p), rad * Math.sin(a + f * p)]);
      }
      sh.moveTo(pts[0][0], pts[0][1]);
      for (const q of pts.slice(1)) sh.lineTo(q[0], q[1]);
      sh.closePath();
    }
    const rIn = r - h - rim;
    if (spokes > 0 && rIn > hub * 1.3) {
      const sw = r * 0.06;
      for (let k = 0; k < spokes; k++) {
        const a0 = (k / spokes) * Math.PI * 2;
        const a1 = ((k + 1) / spokes) * Math.PI * 2;
        const di = Math.asin(Math.min(0.9, sw / 2 / hub));
        const dout = Math.asin(Math.min(0.9, sw / 2 / rIn));
        const path = new THREE.Path();
        path.moveTo(hub * Math.cos(a0 + di), hub * Math.sin(a0 + di));
        path.lineTo(rIn * Math.cos(a0 + dout), rIn * Math.sin(a0 + dout));
        path.absarc(0, 0, rIn, a0 + dout, a1 - dout, false);
        path.lineTo(hub * Math.cos(a1 - di), hub * Math.sin(a1 - di));
        path.absarc(0, 0, hub, a1 - di, a0 + di, true);
        sh.holes.push(path);
      }
    }
    const g = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: true, bevelThickness: thick * 0.18, bevelSize: Math.min(0.0012, r * 0.015), bevelSegments: 1, curveSegments: 20 });
    g.translate(0, 0, -thick / 2);
    return g;
  });
};

/** pita tebal di sepanjang polyline (bentuk jembatan) dengan ujung membulat */
const bandShape = (pts: P2[], w: number) => {
  const hw = w / 2;
  const L: P2[] = [];
  const R: P2[] = [];
  const nrm: P2[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const tx = b[0] - a[0];
    const ty = b[1] - a[1];
    const l = Math.hypot(tx, ty) || 1;
    const n: P2 = [-ty / l, tx / l];
    nrm.push(n);
    L.push([pts[i][0] + n[0] * hw, pts[i][1] + n[1] * hw]);
    R.push([pts[i][0] - n[0] * hw, pts[i][1] - n[1] * hw]);
  }
  const sh = new THREE.Shape();
  sh.moveTo(L[0][0], L[0][1]);
  for (const q of L.slice(1)) sh.lineTo(q[0], q[1]);
  const cap = (c: P2, n: P2) => {
    const a0 = Math.atan2(n[1], n[0]);
    for (let j = 1; j <= 10; j++) {
      const a = a0 - (Math.PI * j) / 10;
      sh.lineTo(c[0] + hw * Math.cos(a), c[1] + hw * Math.sin(a));
    }
  };
  const e = pts.length - 1;
  cap(pts[e], nrm[e]);
  for (let i = e - 1; i >= 0; i--) sh.lineTo(R[i][0], R[i][1]);
  cap(pts[0], [-nrm[0][0], -nrm[0][1]]);
  sh.closePath();
  return sh;
};
const bridgeGeo = (key: string, pts: P2[], w: number, thick = 0.02) =>
  cached(`bridge:${key}`, () => {
    const g = new THREE.ExtrudeGeometry(bandShape(pts, w), { depth: thick, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2, curveSegments: 12 });
    return g;
  });

/** spiral pita (pegas utama / pegas rambut) — posisi diperbarui per frame tanpa membuat geometri baru */
const makeSpiral = (n: number) => {
  const g = new THREE.BufferGeometry();
  const vpi = 6; // atas(2) + dinding luar(2) + dinding dalam(2)
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * vpi * 3), 3));
  g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(n * vpi * 3), 3));
  const idx: number[] = [];
  for (let i = 0; i < n - 1; i++)
    for (let f = 0; f < 3; f++) {
      const a = i * vpi + f * 2;
      const b = (i + 1) * vpi + f * 2;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 10);
  return g;
};
const setSpiral = (g: THREE.BufferGeometry, n: number, fn: (k: number) => [number, number], w: number, z0: number, z1: number) => {
  const P = g.getAttribute("position") as THREE.BufferAttribute;
  const N = g.getAttribute("normal") as THREE.BufferAttribute;
  for (let i = 0; i < n; i++) {
    const [r, a] = fn(i / (n - 1));
    const c = Math.cos(a);
    const s = Math.sin(a);
    const ri = r - w / 2;
    const ro = r + w / 2;
    const b = i * 6;
    // atas
    P.setXYZ(b, ri * c, ri * s, z1);
    P.setXYZ(b + 1, ro * c, ro * s, z1);
    N.setXYZ(b, 0, 0, 1);
    N.setXYZ(b + 1, 0, 0, 1);
    // dinding luar
    P.setXYZ(b + 2, ro * c, ro * s, z1);
    P.setXYZ(b + 3, ro * c, ro * s, z0);
    N.setXYZ(b + 2, c, s, 0);
    N.setXYZ(b + 3, c, s, 0);
    // dinding dalam
    P.setXYZ(b + 4, ri * c, ri * s, z0);
    P.setXYZ(b + 5, ri * c, ri * s, z1);
    N.setXYZ(b + 4, -c, -s, 0);
    N.setXYZ(b + 5, -c, -s, 0);
  }
  P.needsUpdate = true;
  N.needsUpdate = true;
};

// ============================================================================================ bagian kecil
const cylGeo = (r: number, h: number, seg = 32) => cached(`cyl:${r}:${h}:${seg}`, () => new THREE.CylinderGeometry(r, r, h, seg).rotateX(Math.PI / 2));

/** batu rubi bantalan: cincin rubi berkubah + lubang poros gelap */
export const Jewel: React.FC<{ at: P2; z: number; r?: number }> = ({ at, z, r = 0.011 }) => {
  const m = watchMats();
  return (
    <group position={[at[0], at[1], z]}>
      <mesh geometry={cylGeo(r, 0.004, 28)} material={m.ruby} position={[0, 0, 0.002]} />
      <mesh geometry={cached(`jdome:${r}`, () => new THREE.SphereGeometry(r * 0.82, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.35))} material={m.ruby} position={[0, 0, 0.004]} />
      <mesh geometry={cylGeo(r * 0.22, 0.0055, 12)} material={m.hole} position={[0, 0, 0.0035]} />
    </group>
  );
};
/** sekrup baja biru berkepala bulat dengan alur */
const Screw: React.FC<{ at: P2; z: number; r?: number; rot?: number }> = ({ at, z, r = 0.012, rot = 0 }) => {
  const m = watchMats();
  return (
    <group position={[at[0], at[1], z]} rotation={[0, 0, rot]}>
      <mesh geometry={cached(`screw:${r}`, () => new THREE.SphereGeometry(r, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.45))} material={m.blued} />
      <mesh geometry={cached(`slot:${r}`, () => new THREE.BoxGeometry(r * 2.1, r * 0.28, r * 0.5))} material={m.hole} position={[0, 0, r * 0.38]} />
    </group>
  );
};
/** roda + pinion + poros */
const Wheel: React.FC<{ at: P2; z: number; r: number; teeth: number; angle: number; mat?: THREE.Material; pin?: number; club?: boolean; spokes?: number; thick?: number }> = ({
  at,
  z,
  r,
  teeth,
  angle,
  mat,
  pin = 0.016,
  club,
  spokes = 4,
  thick = 0.006,
}) => {
  const m = watchMats();
  return (
    <group position={[at[0], at[1], 0]} rotation={[0, 0, angle]}>
      <mesh geometry={gearGeo(r, teeth, { club, spokes, thick })} material={mat ?? m.gilt} position={[0, 0, z]} castShadow receiveShadow />
      <mesh geometry={gearGeo(pin, 8, { spokes: 0, thick: 0.014, h: pin * 0.32 })} material={m.pinion} position={[0, 0, z - 0.01]} />
      <mesh geometry={cylGeo(0.0035, MZ.bridge - 0.002, 12)} material={m.pinion} position={[0, 0, MZ.bridge / 2]} />
      <mesh geometry={cylGeo(r * 0.24, thick * 1.6, 24)} material={m.pinion} position={[0, 0, z]} />
    </group>
  );
};

// ============================================================================================ komponen escapement
/** garpu jangkar: tuas + tanduk garpu + lengan palet dengan dua batu palet rubi. Titik asal = poros, +x ke roda keseimbangan */
const PalletFork: React.FC<{ angle: number; glow?: number }> = ({ angle }) => {
  const m = watchMats();
  const geo = useMemo(
    () =>
      cached("fork", () => {
        const sh = new THREE.Shape();
        // tuas + tanduk
        sh.moveTo(-0.012, 0.004);
        sh.lineTo(0.064, 0.0035);
        sh.lineTo(0.079, 0.008);
        sh.lineTo(0.081, 0.0045);
        sh.lineTo(0.0715, 0.0022);
        sh.lineTo(0.0715, -0.0022);
        sh.lineTo(0.081, -0.0045);
        sh.lineTo(0.079, -0.008);
        sh.lineTo(0.064, -0.0035);
        sh.lineTo(-0.012, -0.004);
        // lengan palet (jangkar) ke arah roda pelepas
        sh.lineTo(-0.022, -0.006);
        sh.lineTo(-0.04, -0.03);
        sh.lineTo(-0.046, -0.027);
        sh.lineTo(-0.03, -0.004);
        sh.lineTo(-0.03, 0.004);
        sh.lineTo(-0.046, 0.027);
        sh.lineTo(-0.04, 0.03);
        sh.lineTo(-0.022, 0.006);
        sh.closePath();
        const hole = new THREE.Path();
        hole.absarc(0, 0, 0.0025, 0, Math.PI * 2, true);
        sh.holes.push(hole);
        return new THREE.ExtrudeGeometry(sh, { depth: 0.005, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0007, bevelSegments: 1 });
      }),
    [],
  );
  return (
    <group position={[MV.pal[0], MV.pal[1], MZ.pal]} rotation={[0, 0, PAL_DIR + angle]}>
      <mesh geometry={geo} material={m.steel} castShadow />
      {/* batu palet masuk & keluar */}
      {[1, -1].map((sd) => (
        <mesh key={sd} geometry={cached("pstone", () => new THREE.BoxGeometry(0.012, 0.0045, 0.006))} material={m.ruby} position={[-0.047, 0.028 * sd, 0.0025]} rotation={[0, 0, sd * 0.5]} />
      ))}
      <mesh geometry={cylGeo(0.0028, 0.03, 12)} material={m.pinion} position={[0, 0, 0.002]} />
    </group>
  );
};

/** roda keseimbangan emas berjari 3 dengan sekrup penyeimbang, roller + pin impuls rubi */
const BalanceWheel: React.FC<{ theta: number }> = ({ theta }) => {
  const m = watchMats();
  const r = MV.balR;
  return (
    <group position={[MV.bal[0], MV.bal[1], MZ.bal]} rotation={[0, 0, theta]}>
      <mesh geometry={gearGeo(r, 0, { spokes: 3, thick: 0.007, rim: r * 0.1, hub: r * 0.16 })} material={m.gold} castShadow />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2 + 0.13;
        return <mesh key={i} geometry={cached("bscrew", () => new THREE.CylinderGeometry(0.0042, 0.0042, 0.006, 14).rotateZ(Math.PI / 2))} material={m.gold} position={[(r + 0.002) * Math.cos(a), (r + 0.002) * Math.sin(a), 0]} rotation={[0, 0, a]} />;
      })}
      <mesh geometry={cylGeo(0.0028, 0.06, 12)} material={m.pinion} position={[0, 0, -0.005]} />
      <mesh geometry={cylGeo(0.011, 0.004, 24)} material={m.pinion} position={[0, 0, -0.022]} />
      {/* pin impuls menghadap garpu saat diam */}
      <mesh geometry={cylGeo(0.0018, 0.007, 10)} material={m.ruby} position={[0.0085 * Math.cos(PAL_DIR + Math.PI), 0.0085 * Math.sin(PAL_DIR + Math.PI), -0.024]} />
    </group>
  );
};

// ============================================================================================ mesin
export type MoveProps = {
  kin: Kin;
  /** putaran tambahan roda tengah (rad) — rangkaian berputar bebas */
  spin?: number;
  /** pegas utama 0 = kendur, 1 = tergulung kencang */
  wind?: number;
  /** sudut poros barel/ratchet saat memutar kenop */
  windPhase?: number;
  /** tutup barel diangkat 0..1 (memperlihatkan pegas utama) */
  lid?: number;
  /** jembatan 1 = terpasang, 0 = diangkat & hilang */
  bridges?: number;
  /** sudut rotor otomatis; null = tanpa rotor */
  rotor?: number | null;
  /** tampilan meledak 0..1 (komponen naik ke +z berlapis) */
  explode?: number;
  /** tanpa pengatur (roda keseimbangan & garpu dilepas) 0..1 */
  noReg?: number;
  /** sorotan cahaya per bagian */
  hl?: Partial<Record<"bar" | "train" | "esc" | "pal" | "bal" | "hair" | "jewel", number>>;
  hlColor?: string;
};

export const Movement: React.FC<MoveProps> = ({ kin, spin = 0, wind = 0.8, windPhase = 0, lid = 0, bridges = 1, rotor = null, explode = 0, noReg = 0, hl = {}, hlColor = "#ffb547" }) => {
  const m = watchMats();
  const a = trainAngles(kin.esc, spin);
  const ex = explode;
  const mainGeo = useMemo(() => makeSpiral(720), []);
  const hairGeo = useMemo(() => makeSpiral(640), []);
  // pegas utama: kendur = menempel dinding barel, kencang = melilit poros
  const w = clamp01(wind);
  const rIn = 0.064 + (0.021 - 0.064) * w;
  const rOut = 0.095 + (0.06 - 0.095) * w;
  setSpiral(mainGeo, 720, (k) => [rIn + (rOut - rIn) * k, windPhase + a.bar + k * Math.PI * 2 * 9], 0.0028, 0.012, 0.05);
  // pegas rambut "bernapas": ujung dalam ikut sudut roda keseimbangan, ujung luar tetap di stud
  const th = kin.theta * (1 - noReg);
  setSpiral(hairGeo, 640, (k) => [0.011 + 0.038 * k, 0.4 + k * Math.PI * 2 * 12 + th * (1 - k)], 0.0007, 0, 0.0035);
  const lift = (k: number) => k * ex;
  const bShow = clamp01(bridges);
  const bLift = (1 - bShow) * 0.35;
  const reg = 1 - clamp01(noReg);
  return (
    <group>
      {/* pelat utama perlage + lubang rubi */}
      <mesh geometry={cylGeo(MV.R, 0.035, 96)} material={m.plate} position={[0, 0, -0.0175]} receiveShadow castShadow />
      <mesh geometry={cached("plateEdge", () => new THREE.TorusGeometry(MV.R, 0.004, 8, 96))} material={m.polish} position={[0, 0, 0]} />
      {[MV.cen, MV.thd, MV.fth, MV.esc, MV.pal, MV.bal].map((p, i) => (
        <Jewel key={i} at={p} z={0} r={0.009} />
      ))}

      {/* barel + pegas utama */}
      <group position={[0, 0, lift(0.32)]}>
        <group position={[MV.bar[0], MV.bar[1], 0]} rotation={[0, 0, a.bar]}>
          <mesh geometry={gearGeo(MV.barR, 80, { spokes: 0, thick: 0.006 })} material={m.gilt} position={[0, 0, 0.012]} castShadow />
          <mesh geometry={cached("barWall", () => new THREE.CylinderGeometry(MV.barR - 0.008, MV.barR - 0.008, 0.042, 72, 1, true).rotateX(Math.PI / 2))} material={m.gilt} position={[0, 0, 0.032]} />
          <mesh geometry={cylGeo(MV.barR - 0.008, 0.003, 72)} material={m.barFloor} position={[0, 0, 0.0135]} />
          <mesh geometry={cylGeo(0.018, 0.05, 24)} material={m.pinion} position={[0, 0, 0.032]} />
          {/* tutup barel */}
          <group position={[lid * 0.28, lid * 0.14, 0.056 + lid * 0.04]} rotation={[0, lid * 0.6, 0]} scale={lid > 0.98 ? 0.0001 : 1}>
            <mesh geometry={cylGeo(MV.barR - 0.006, 0.004, 72)} material={m.gilt} />
            <mesh geometry={cached("barRing", () => new THREE.TorusGeometry(0.06, 0.0018, 8, 72))} material={m.gold} position={[0, 0, 0.002]} />
          </group>
        </group>
        <mesh geometry={mainGeo} material={m.spring} position={[MV.bar[0], MV.bar[1], 0]} castShadow />
        <Glow at={[MV.bar[0], MV.bar[1], 0.05]} size={0.34} color={hlColor} opacity={0.55 * (hl.bar ?? 0)} />
      </group>

      {/* rangkaian roda gigi */}
      <group position={[0, 0, lift(0.12)]}>
        <Wheel at={MV.cen} z={MZ.cen} r={MV.cenR} teeth={64} angle={a.cen} />
      </group>
      <group position={[0, 0, lift(0.2)]}>
        <Wheel at={MV.thd} z={MZ.thd} r={MV.thdR} teeth={60} angle={a.thd} />
      </group>
      <group position={[0, 0, lift(0.16)]}>
        <Wheel at={MV.fth} z={MZ.fth} r={MV.fthR} teeth={56} angle={a.fth} />
      </group>
      <group position={[0, 0, lift(0.26)]}>
        <Wheel at={MV.esc} z={MZ.esc} r={MV.escR} teeth={15} angle={a.esc} club mat={m.steel} spokes={5} thick={0.005} pin={0.009} />
        <Glow at={[MV.esc[0], MV.esc[1], 0.04]} size={0.14} color={hlColor} opacity={0.6 * (hl.esc ?? 0)} />
      </group>
      {[
        { p: MV.cen, k: hl.train },
        { p: MV.thd, k: hl.train },
        { p: MV.fth, k: hl.train },
      ].map((g, i) => (
        <Glow key={i} at={[g.p[0], g.p[1], 0.04]} size={0.18} color={hlColor} opacity={0.45 * (g.k ?? 0)} />
      ))}

      {/* pengatur: garpu + roda keseimbangan + pegas rambut (bisa dilepas) */}
      <group position={[0, 0, lift(0.3) + (1 - reg) * 0.4]} scale={reg > 0.001 ? 1 : 0.0001}>
        <PalletFork angle={kin.fork * reg} />
        <Glow at={[MV.pal[0], MV.pal[1], 0.04]} size={0.14} color={hlColor} opacity={0.6 * (hl.pal ?? 0)} />
      </group>
      <group position={[0, 0, lift(0.48) + (1 - reg) * 0.6]} scale={reg > 0.001 ? 1 : 0.0001}>
        <BalanceWheel theta={th} />
        <mesh geometry={hairGeo} material={m.hair} position={[MV.bal[0], MV.bal[1], MZ.hair]} />
        {/* stud pegas rambut */}
        <mesh geometry={cylGeo(0.004, 0.012, 12)} material={m.polish} position={[MV.bal[0] + 0.049 * Math.cos(0.4), MV.bal[1] + 0.049 * Math.sin(0.4), MZ.hair + 0.004]} />
        <Glow at={[MV.bal[0], MV.bal[1], 0.07]} size={0.26} color={hlColor} opacity={0.5 * (hl.bal ?? 0)} />
        <Glow at={[MV.bal[0], MV.bal[1], 0.075]} size={0.14} color={hlColor} opacity={0.5 * (hl.hair ?? 0)} />
      </group>

      {/* jembatan Côtes de Genève + rubi + sekrup biru */}
      {bShow > 0.001 ? (
        <group position={[0, 0, lift(0.62) + bLift]} scale={[1, 1, 1]}>
          <Bridges opacity={bShow} jewelGlow={hl.jewel ?? 0} hlColor={hlColor} ratchet={a.bar + windPhase} />
        </group>
      ) : null}
      {bShow > 0.001 ? (
        <group position={[0, 0, lift(0.78) + bLift]}>
          <BalanceCock />
        </group>
      ) : null}

      {/* rotor otomatis */}
      {rotor !== null ? (
        <group position={[0, 0, MZ.rotor + lift(0.95)]} rotation={[0, 0, rotor]}>
          <Rotor />
        </group>
      ) : null}
    </group>
  );
};

const TRAIN_BRIDGE: P2[] = [[-0.34, 0.03], [-0.1, -0.04], [-0.07, -0.13], [0, -0.155], [0.1, -0.12], [0.27, -0.1]];
const BARREL_BRIDGE: P2[] = [[-0.3, 0.2], [MV.bar[0], MV.bar[1]], [0.32, 0.12]];
const PALLET_BRIDGE: P2[] = [[MV.pal[0], MV.pal[1]], [0.15, -0.2]];
const COCK: P2[] = [[MV.bal[0], MV.bal[1]], [0.2, -0.27], [0.29, -0.215]];

const Bridges: React.FC<{ opacity: number; jewelGlow: number; hlColor: string; ratchet: number }> = ({ jewelGlow, hlColor, ratchet }) => {
  const m = watchMats();
  const z = MZ.bridge;
  return (
    <group>
      <mesh geometry={bridgeGeo("train", TRAIN_BRIDGE, 0.07)} material={m.bridge} position={[0, 0, z]} castShadow receiveShadow />
      <mesh geometry={bridgeGeo("barrel", BARREL_BRIDGE, 0.12)} material={m.bridge} position={[0, 0, z + 0.004]} castShadow receiveShadow />
      <mesh geometry={bridgeGeo("pallet", PALLET_BRIDGE, 0.03)} material={m.bridge} position={[0, 0, z - 0.01]} castShadow receiveShadow />
      {/* roda ratchet baja bermotif matahari di atas barel */}
      <group position={[MV.bar[0], MV.bar[1], z + 0.03]} rotation={[0, 0, ratchet]}>
        <mesh geometry={gearGeo(0.07, 48, { spokes: 0, thick: 0.006, h: 0.006 })} material={m.steel} />
        <Screw at={[0, 0]} z={0.004} r={0.014} />
      </group>
      <mesh geometry={gearGeo(0.036, 30, { spokes: 0, thick: 0.006, h: 0.004 })} material={m.steel} position={[0.2, 0.08, z + 0.028]} />
      {/* rubi di setiap poros jembatan */}
      {[MV.thd, MV.fth, MV.esc, MV.pal].map((p, i) => (
        <Jewel key={i} at={p} z={z + 0.022} r={0.0115} />
      ))}
      {[MV.thd, MV.fth, MV.esc, MV.pal].map((p, i) => (
        <Glow key={`g${i}`} at={[p[0], p[1], z + 0.03]} size={0.07} color={hlColor} opacity={0.7 * jewelGlow} />
      ))}
      {[[-0.3, 0.02], [0.24, -0.1], [-0.26, 0.19], [0.29, 0.12], [0.135, -0.2]].map((p, i) => (
        <Screw key={i} at={p as P2} z={z + 0.023} r={0.012} rot={i * 0.9} />
      ))}
    </group>
  );
};

const BalanceCock: React.FC = () => {
  const m = watchMats();
  const z = MZ.cock;
  return (
    <group>
      <mesh geometry={bridgeGeo("cock", COCK, 0.045, 0.012)} material={m.bridge} position={[0, 0, z]} castShadow />
      <mesh geometry={cylGeo(0.02, 0.006, 32)} material={m.bridge} position={[MV.bal[0], MV.bal[1], z + 0.012]} />
      <Jewel at={MV.bal} z={z + 0.014} r={0.01} />
      {/* peredam kejut (pegas lira emas) */}
      <mesh geometry={cached("lyre", () => new THREE.TorusGeometry(0.014, 0.0012, 6, 24, Math.PI * 1.4))} material={m.gold} position={[MV.bal[0], MV.bal[1], z + 0.02]} rotation={[0, 0, -0.4]} />
      <Screw at={[0.275, -0.225]} z={z + 0.012} r={0.011} />
      {/* regulator (penyetel) */}
      <mesh geometry={bridgeGeo("reg", [[MV.bal[0], MV.bal[1]], [0.04, -0.21]], 0.008, 0.004)} material={m.polish} position={[0, 0, z + 0.013]} />
    </group>
  );
};

const Rotor: React.FC = () => {
  const m = watchMats();
  const geo = useMemo(
    () =>
      cached("rotor", () => {
        const sh = new THREE.Shape();
        sh.moveTo(0.36, 0);
        sh.absarc(0, 0, 0.36, 0, Math.PI, false);
        sh.lineTo(-0.05, 0);
        sh.absarc(0, 0, 0.05, Math.PI, 0, true);
        sh.closePath();
        return new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2, curveSegments: 48 });
      }),
    [],
  );
  const rim = useMemo(
    () =>
      cached("rotorRim", () => {
        const sh = new THREE.Shape();
        sh.moveTo(0.37, 0);
        sh.absarc(0, 0, 0.37, 0, Math.PI, false);
        sh.lineTo(-0.3, 0);
        sh.absarc(0, 0, 0.3, Math.PI, 0, true);
        sh.closePath();
        return new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2, curveSegments: 48 });
      }),
    [],
  );
  return (
    <group>
      <mesh geometry={geo} material={m.rotor} castShadow />
      <mesh geometry={rim} material={m.rotorRim} position={[0, 0, -0.006]} castShadow />
      <mesh geometry={cylGeo(0.05, 0.016, 48)} material={m.polish} position={[0, 0, 0.004]} />
      <Screw at={[0, 0]} z={0.012} r={0.016} />
      {Array.from({ length: 3 }, (_, i) => (
        <Screw key={i} at={[0.035 * Math.cos(i * 2.1 + 0.5), 0.035 * Math.sin(i * 2.1 + 0.5)]} z={0.012} r={0.006} />
      ))}
    </group>
  );
};

// ============================================================================================ jam lengkap
const caseGeo = () =>
  cached("case", () => {
    const prof: [number, number][] = [
      [0.41, -0.12],
      [0.47, -0.125],
      [0.497, -0.1],
      [0.506, -0.02],
      [0.502, 0.06],
      [0.488, 0.095],
      [0.46, 0.118],
      [0.432, 0.128],
      [0.425, 0.128],
      [0.425, 0.09],
      [0.405, 0.085],
      [0.405, -0.12],
    ];
    const pts = prof.map(([x, y]) => new THREE.Vector2(x, y));
    pts.push(pts[0].clone());
    return new THREE.LatheGeometry(pts, 128).rotateX(Math.PI / 2);
  });
const backGeo = () =>
  cached("caseback", () => {
    const prof: [number, number][] = [
      [0.3, 0.0],
      [0.3, -0.012],
      [0.4, -0.012],
      [0.43, 0.0],
      [0.44, 0.02],
      [0.4, 0.02],
      [0.3, 0.0],
    ];
    return new THREE.LatheGeometry(
      prof.map(([x, y]) => new THREE.Vector2(x, y)),
      128,
    ).rotateX(Math.PI / 2);
  });
const handGeo = (key: string, len: number, w: number, tail: number) =>
  cached(`hand:${key}`, () => {
    const sh = new THREE.Shape();
    sh.moveTo(0, -tail);
    sh.lineTo(w, 0);
    sh.lineTo(w * 0.35, len * 0.94);
    sh.lineTo(0, len);
    sh.lineTo(-w * 0.35, len * 0.94);
    sh.lineTo(-w, 0);
    sh.closePath();
    if (tail > 0.01) {
      const hole = new THREE.Path();
      hole.absarc(0, 0, 0.006, 0, Math.PI * 2, true);
      sh.holes.push(hole);
    }
    return new THREE.ExtrudeGeometry(sh, { depth: 0.003, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelSegments: 1 });
  });
const strapGeo = (sign: 1 | -1) =>
  cached(`strap:${sign}`, () => {
    const pts = [
      [0, 0.56, -0.03],
      [0, 0.8, -0.05],
      [0, 1.05, -0.13],
      [0, 1.3, -0.3],
      [0, 1.5, -0.55],
      [0, 1.62, -0.85],
    ].map(([x, y, z]) => new THREE.Vector3(x, y * sign, z));
    const curve = new THREE.CatmullRomCurve3(pts);
    const N = 60;
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const th = 0.04;
    // 4 sisi: atas, bawah, kiri, kanan — tiap sisi punya titik sendiri agar normal tegas
    const sides = 4;
    for (let sd = 0; sd < sides; sd++)
      for (let i = 0; i <= N; i++) {
        const k = i / N;
        const p = curve.getPointAt(k);
        const t = curve.getTangentAt(k);
        const b = new THREE.Vector3(1, 0, 0);
        const n = new THREE.Vector3().crossVectors(t, b).normalize().multiplyScalar(sign);
        const w = (0.2 - 0.03 * k) * 1;
        const corners = [
          [-w, th / 2],
          [w, th / 2],
          [w, -th / 2],
          [-w, -th / 2],
        ];
        const c0 = corners[sd];
        const c1 = corners[(sd + 1) % 4];
        for (const c of [c0, c1]) {
          const v = p.clone().addScaledVector(b, c[0]).addScaledVector(n, c[1]);
          pos.push(v.x, v.y, v.z);
          uv.push(c === c0 ? 0 : 1, k * 4);
        }
      }
    for (let sd = 0; sd < sides; sd++)
      for (let i = 0; i < N; i++) {
        const a = (sd * (N + 1) + i) * 2;
        const b = a + 2;
        if (sign > 0) idx.push(a, b, a + 1, a + 1, b, b + 1);
        else idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  });

export type WatchProps = Omit<MoveProps, "explode"> & {
  /** detik jam (waktu yang ditunjukkan jarum); default 10:09:30 */
  clock?: number;
  /** jarum detik bergerak 8 langkah/detik (sweep) */
  explode?: number;
  /** sinar-X casing, kaca, dial (luar → dalam) */
  xray?: number;
  /** sinar-X tutup belakang */
  xrayBack?: number;
  strap?: boolean;
  crown?: number;
  /** dial & jarum disembunyikan (melihat ke mesin dari depan) */
  noDial?: boolean;
};

const CLOCK0 = 10 * 3600 + 9 * 60 + 30;

export const Watch: React.FC<WatchProps> = ({ clock = CLOCK0, explode = 0, xray = 0, xrayBack = 0, strap = true, crown = 0, noDial = false, ...mv }) => {
  const m = watchMats();
  const ex = explode;
  const sec = Math.floor(clock * 8) / 8;
  const aS = -((sec % 60) / 60) * Math.PI * 2;
  const aM = -(((clock / 60) % 60) / 60) * Math.PI * 2;
  const aH = -(((clock / 3600) % 12) / 12) * Math.PI * 2;
  const indices = useMemo(() => Array.from({ length: 12 }, (_, i) => i), []);
  const idxGeo = cached("idx", () => new RoundedBoxGeometry(0.024, 0.075, 0.012, 2, 0.004));
  const idxLume = cached("idxLume", () => new RoundedBoxGeometry(0.01, 0.055, 0.004, 1, 0.002));
  return (
    <group>
      {/* casing + mahkota + lug (dibungkus sinar-X) */}
      <XRayGroup amount={xray}>
        <mesh geometry={caseGeo()} material={m.steel} castShadow receiveShadow />
        {[
          [0.28, 0.48, 1],
          [-0.28, 0.48, 1],
          [0.28, -0.48, -1],
          [-0.28, -0.48, -1],
        ].map(([x, y, s], i) => (
          <mesh key={i} geometry={cached("lug", () => new RoundedBoxGeometry(0.085, 0.2, 0.11, 3, 0.03))} material={m.steel} position={[x, y, -0.03]} rotation={[0.22 * s, 0, 0]} castShadow />
        ))}
        <group position={[0.53, 0, -0.01]} rotation={[crown, 0, 0]}>
          <mesh geometry={cached("crownTube", () => new THREE.CylinderGeometry(0.028, 0.028, 0.05, 24).rotateZ(Math.PI / 2))} material={m.polish} position={[-0.02, 0, 0]} />
          <mesh geometry={cached("crown", () => new THREE.CylinderGeometry(0.062, 0.062, 0.07, 64).rotateZ(Math.PI / 2))} material={m.knurl} position={[0.03, 0, 0]} />
          <mesh geometry={cached("crownCap", () => new THREE.SphereGeometry(0.058, 32, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2).scale(0.3, 1, 1))} material={m.polish} position={[0.065, 0, 0]} />
        </group>
      </XRayGroup>

      {/* kaca safir */}
      <group position={[0, 0, 0.8 * ex]}>
        <XRayGroup amount={xray}>
          <mesh geometry={cached("crystal", () => new THREE.SphereGeometry(3, 96, 8, 0, Math.PI * 2, 0, 0.1438).rotateX(Math.PI / 2))} material={m.crystal} position={[0, 0, 0.128 - 3 * Math.cos(0.1438)]} renderOrder={12} />
        </XRayGroup>
      </group>

      {/* jarum */}
      {!noDial ? (
        <>
          <group position={[0, 0, 0.094 + 0.52 * ex]} rotation={[0, 0, aH]}>
            <XRayGroup amount={xray * 0.6}>
              <mesh geometry={handGeo("h", 0.22, 0.019, 0.04)} material={m.polish} castShadow />
              <mesh geometry={handGeo("hl", 0.15, 0.007, -0.04)} material={m.lume} position={[0, 0.02, 0.0035]} />
            </XRayGroup>
          </group>
          <group position={[0, 0, 0.1 + 0.6 * ex]} rotation={[0, 0, aM]}>
            <XRayGroup amount={xray * 0.6}>
              <mesh geometry={handGeo("m", 0.33, 0.015, 0.045)} material={m.polish} castShadow />
              <mesh geometry={handGeo("ml", 0.24, 0.0055, -0.05)} material={m.lume} position={[0, 0.03, 0.0035]} />
            </XRayGroup>
          </group>
          <group position={[0, 0, 0.107 + 0.68 * ex]} rotation={[0, 0, aS]}>
            <XRayGroup amount={xray * 0.6}>
              <mesh geometry={cached("sec", () => new THREE.BoxGeometry(0.0045, 0.46, 0.002).translate(0, 0.14, 0))} material={m.polish} />
              <mesh geometry={cached("secTip", () => new THREE.BoxGeometry(0.0046, 0.07, 0.0022).translate(0, 0.335, 0))} material={m.tip} />
              <mesh geometry={cylGeo(0.016, 0.003, 28)} material={m.polish} position={[0, -0.065, 0]} />
              <mesh geometry={cylGeo(0.011, 0.006, 28)} material={m.polish} />
            </XRayGroup>
          </group>
          {/* dial + indeks terpasang */}
          <group position={[0, 0, 0.085 + 0.4 * ex]}>
            <XRayGroup amount={xray}>
              <mesh geometry={cached("dial", () => new THREE.CircleGeometry(0.425, 96))} material={m.dial} receiveShadow />
              {indices.map((i) => {
                const a = (i / 12) * Math.PI * 2;
                const r = 0.335;
                const dbl = i === 0;
                return (
                  <group key={i} position={[r * Math.sin(a), r * Math.cos(a), 0.006]} rotation={[0, 0, -a]}>
                    {(dbl ? [-0.017, 0.017] : [0]).map((dx) => (
                      <group key={dx} position={[dx, 0, 0]}>
                        <mesh geometry={idxGeo} material={m.polish} castShadow />
                        <mesh geometry={idxLume} material={m.lume} position={[0, 0, 0.006]} />
                      </group>
                    ))}
                  </group>
                );
              })}
            </XRayGroup>
          </group>
        </>
      ) : null}

      {/* mesin: sisi jembatan menghadap belakang */}
      <group position={[0, 0, -0.03 - 0.25 * ex]} rotation={[0, Math.PI, 0]}>
        <Movement {...mv} explode={ex} />
      </group>

      {/* tutup belakang + jendela safir */}
      <group position={[0, 0, -0.125 - 1.32 * ex]} rotation={[Math.PI, 0, 0]}>
        <XRayGroup amount={Math.max(xray, xrayBack)}>
          <mesh geometry={backGeo()} material={m.steel} castShadow />
          <mesh geometry={cached("backGlass", () => new THREE.CircleGeometry(0.3, 96))} material={m.crystal} position={[0, 0, 0.004]} renderOrder={12} />
        </XRayGroup>
      </group>

      {/* tali kulit */}
      {strap ? (
        <group scale={1 - ex}>
          <mesh geometry={strapGeo(1)} material={m.leather} castShadow receiveShadow />
          <mesh geometry={strapGeo(-1)} material={m.leather} castShadow receiveShadow />
        </group>
      ) : null}
    </group>
  );
};

/** pembungkus sinar-X: tanpa biaya bila amount 0 */
const XRayGroup: React.FC<{ amount: number; children: React.ReactNode }> = ({ amount, children }) => (amount > 0.001 ? <XRay amount={amount} color="#7fd8ff">{children}</XRay> : <group>{children}</group>);

/** titik di bidang mesin → V3 (untuk aliran energi / label) */
export const mvPoint = (p: P2, z = 0.05): V3 => [p[0], p[1], z];
