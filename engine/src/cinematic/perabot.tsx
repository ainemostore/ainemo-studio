/**
 * Perabot nyata untuk adegan manekin (program A/B). Protokol realisme: proporsi & material asli, tepi dibulatkan halus.
 * Kursi: kursi makan kayu walnut — dudukan, 4 kaki meruncing, kaki belakang naik jadi sandaran miring, rel & 3 bilah, palang.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { canvasTex, fbm, rnd } from "./look.ts";

const walnutTex = () =>
  canvasTex("perabot-walnut", 512, (ctx, s) => {
    const img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const k = (y * s + x) * 4;
        const warp = fbm(x / 140, y / 50, 7.7, 3) * 2.6;
        const ring = 0.5 + 0.5 * Math.sin(x / 9 + warp);
        const fine = (fbm(x / 2.2, y / 36, 3.1, 2) - 0.5) * 0.2 + (rnd(x * 733 + y, 5) - 0.5) * 0.05;
        const v = 0.78 + 0.12 * ring + fine * 0.6;
        img.data[k] = Math.min(255, 128 * v);
        img.data[k + 1] = Math.min(255, 84 * v);
        img.data[k + 2] = Math.min(255, 52 * v);
        img.data[k + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
  });

const useWood = () =>
  useMemo(() => {
    const t = walnutTex();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35 });
  }, []);

const gc = new Map<string, THREE.BufferGeometry>();
/** kotak membulat (cache per ukuran) */
const rb = (w: number, h: number, d: number, r: number) => {
  const k = `${w}|${h}|${d}|${r}`;
  let g = gc.get(k);
  if (!g) {
    g = new RoundedBoxGeometry(w, h, d, 3, r);
    gc.set(k, g);
  }
  return g;
};

/** kaki meruncing (pangkal atas lebih tebal) */
const Leg: React.FC<{ from: THREE.Vector3; to: THREE.Vector3; r0: number; r1: number; m: THREE.Material }> = ({ from, to, r0, r1, m }) => {
  const geo = useMemo(() => {
    const g = new THREE.CylinderGeometry(r1, r0, 1, 4, 1);
    g.rotateY(Math.PI / 4);
    return g;
  }, [r0, r1]);
  const d = to.clone().sub(from);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  return <mesh geometry={geo} material={m} position={from.clone().add(to).multiplyScalar(0.5)} quaternion={q} scale={[1, d.length(), 1]} castShadow receiveShadow />;
};

/** kursi makan kayu. `at` = titik lantai di bawah pusat dudukan, `yaw` = arah hadap (kursi menghadap +z lokal). */
export const Kursi: React.FC<{ at: [number, number, number]; yaw?: number; seatH?: number; w?: number; backTop?: number }> = ({ at, yaw = 0, seatH = 0.44, w = 0.44, backTop: bt = 0.92 }) => {
  const m = useWood();
  const W = w;
  const D = 0.42;
  const th = 0.035;
  const y = seatH - th / 2;
  const hx = W / 2 - 0.03;
  const hz = D / 2 - 0.03;
  const v = (x: number, yy: number, z: number) => new THREE.Vector3(x, yy, z);
  const backTop = bt;
  const rake = 0.07; // sandaran miring ke belakang
  return (
    <group position={at} rotation={[0, yaw, 0]}>
      {/* dudukan */}
      <mesh geometry={rb(W, th, D, 0.012)} material={m} position={[0, y, 0]} castShadow receiveShadow />
      {/* rangka bawah dudukan */}
      {[-1, 1].map((s) => (
        <mesh key={`r${s}`} geometry={rb(0.022, 0.06, D - 0.06, 0.006)} material={m} position={[s * hx, y - 0.045, 0]} castShadow />
      ))}
      <mesh geometry={rb(W - 0.06, 0.06, 0.022, 0.006)} material={m} position={[0, y - 0.045, hz]} castShadow />
      {/* kaki depan */}
      {[-1, 1].map((s) => (
        <Leg key={`f${s}`} from={v(s * hx, 0, hz)} to={v(s * hx, y, hz)} r0={0.026} r1={0.02} m={m} />
      ))}
      {/* kaki belakang naik jadi tiang sandaran */}
      {[-1, 1].map((s) => (
        <group key={`b${s}`}>
          <Leg from={v(s * hx, 0, -hz - 0.02)} to={v(s * hx, y, -hz)} r0={0.026} r1={0.022} m={m} />
          <Leg from={v(s * hx, y, -hz)} to={v(s * hx * 0.96, backTop, -hz - rake)} r0={0.022} r1={0.018} m={m} />
        </group>
      ))}
      {/* rel atas sandaran & tiga bilah */}
      <mesh geometry={rb(W - 0.02, 0.07, 0.024, 0.01)} material={m} position={[0, backTop - 0.06, -hz - rake + 0.008]} rotation={[-0.08, 0, 0]} castShadow />
      {[-0.08, 0, 0.08].map((x) => (
        <mesh key={x} geometry={rb(0.04, 0.3, 0.016, 0.006)} material={m} position={[x, y + 0.22, -hz - rake * 0.55]} rotation={[-0.08, 0, 0]} castShadow />
      ))}
      {/* palang antar kaki */}
      {[-1, 1].map((s) => (
        <Leg key={`p${s}`} from={v(s * hx, 0.16, -hz - 0.01)} to={v(s * hx, 0.16, hz)} r0={0.011} r1={0.011} m={m} />
      ))}
      <Leg from={v(-hx, 0.22, 0)} to={v(hx, 0.22, 0)} r0={0.01} r1={0.01} m={m} />
    </group>
  );
};

// ------------------------------------------------------------------ kardus
const cardboardTex = () =>
  canvasTex("perabot-kardus", 512, (ctx, s) => {
    const img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const k = (y * s + x) * 4;
        // serat kertas + jalur gelombang karton samar
        const fib = (fbm(x / 3, y / 40, 2.3, 2) - 0.5) * 0.12 + (rnd(x * 977 + y * 13, 9) - 0.5) * 0.05;
        const flute = 0.015 * Math.sin((x / s) * Math.PI * 2 * 60);
        const blot = (fbm(x / 90, y / 90, 5.5, 3) - 0.5) * 0.12;
        const v = 0.9 + fib + flute + blot;
        img.data[k] = Math.min(255, 196 * v);
        img.data[k + 1] = Math.min(255, 150 * v);
        img.data[k + 2] = Math.min(255, 98 * v);
        img.data[k + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
  });

const useCardboard = () =>
  useMemo(() => {
    const t = cardboardTex();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return {
      card: new THREE.MeshStandardMaterial({ map: t, roughness: 0.92, metalness: 0 }),
      edge: new THREE.MeshStandardMaterial({ color: "#8a6440", roughness: 0.95 }),
      tape: new THREE.MeshPhysicalMaterial({ color: "#c89a5a", roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2, transparent: true, opacity: 0.92 }),
    };
  }, []);

/** kardus karton bergelombang tertutup selotip. `c` = pusat (dunia), ukuran penuh w (x), h (y), d (z). */
export const Kardus: React.FC<{ c: [number, number, number]; yaw?: number; w?: number; h?: number; d?: number }> = ({ c, yaw = 0, w = 0.34, h = 0.32, d = 0.28 }) => {
  const m = useCardboard();
  return (
    <group position={c} rotation={[0, yaw, 0]}>
      <mesh geometry={rb(w, h, d, 0.008)} material={m.card} castShadow receiveShadow />
      {/* garis pertemuan dua tutup atas & lipatan */}
      <mesh geometry={rb(0.004, 0.002, d * 0.98, 0.001)} material={m.edge} position={[0, h / 2 + 0.0005, 0]} />
      {/* selotip melintang tutup atas, turun ke sisi depan & belakang */}
      <mesh geometry={rb(0.05, 0.0025, d + 0.004, 0.001)} material={m.tape} position={[0, h / 2 + 0.0015, 0]} />
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={rb(0.05, 0.07, 0.0025, 0.001)} material={m.tape} position={[0, h / 2 - 0.035, s * (d / 2 + 0.0013)]} />
      ))}
      {/* lipatan tutup samping (garis tipis) */}
      {[-1, 1].map((s) => (
        <mesh key={`f${s}`} geometry={rb(w * 0.98, 0.003, 0.003, 0.001)} material={m.edge} position={[0, h / 2 - 0.004, s * (d / 2 - 0.004)]} />
      ))}
    </group>
  );
};

// ------------------------------------------------------------------ peti kayu (didorong / ditarik)
const pineTex = () =>
  canvasTex("perabot-pinus", 512, (ctx, s) => {
    const img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const k = (y * s + x) * 4;
        const warp = fbm(x / 120, y / 40, 3.3, 3) * 2.2;
        const ring = 0.5 + 0.5 * Math.sin(y / 7 + warp);
        const fine = (fbm(x / 40, y / 2.5, 8.1, 2) - 0.5) * 0.16 + (rnd(x * 389 + y * 7, 4) - 0.5) * 0.05;
        const knot = Math.max(0, 1 - Math.hypot(((x + 140) % 256) - 128, ((y + 60) % 256) - 128) / 14) * 0.35;
        const v = 0.86 + 0.1 * ring + fine - knot;
        img.data[k] = Math.min(255, 214 * v);
        img.data[k + 1] = Math.min(255, 168 * v);
        img.data[k + 2] = Math.min(255, 112 * v);
        img.data[k + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
  });

const usePine = () =>
  useMemo(() => {
    const t = pineTex();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return {
      wood: new THREE.MeshStandardMaterial({ map: t, roughness: 0.78 }),
      dark: new THREE.MeshStandardMaterial({ color: "#2a1d12", roughness: 1 }),
      steel: new THREE.MeshStandardMaterial({ color: "#9a9ea3", metalness: 1, roughness: 0.38 }),
    };
  }, []);

/** batang logam melintang (cache per panjang) */
const bar = (len: number) => {
  const k = `bar${len}`;
  let g = gc.get(k);
  if (!g) {
    g = new THREE.CylinderGeometry(0.013, 0.013, len, 16).rotateZ(Math.PI / 2);
    gc.set(k, g);
  }
  return g;
};

/**
 * Peti kayu besar: inti gelap + papan mendatar bercelah di keempat sisi + tiang sudut + papan tutup.
 * `c` = pusat (dunia). Sisi DEKAT manekin = −z lokal. `handle` = batang pegangan logam di sisi dekat (mode tarik),
 * `hy`/`standoff` dari state gerak (tinggi & jarak batang dari papan).
 */
export const Peti: React.FC<{ c: [number, number, number]; yaw?: number; w?: number; h?: number; d?: number; handle?: { y: number; standoff: number; len: number } | null }> = ({ c, yaw = 0, w = 0.7, h = 1.2, d = 0.55, handle = null }) => {
  const m = usePine();
  const nPl = Math.round(h / 0.15);
  const ph = h / nPl;
  const post = 0.06;
  return (
    <group position={c} rotation={[0, yaw, 0]}>
      {/* inti (terlihat gelap di celah papan) */}
      <mesh geometry={rb(w - 0.03, h - 0.02, d - 0.03, 0.005)} material={m.dark} />
      {/* papan mendatar: sisi depan/belakang (z) & kiri/kanan (x) */}
      {Array.from({ length: nPl }, (_, i) => {
        const y = -h / 2 + ph * (i + 0.5);
        return (
          <group key={i}>
            {[-1, 1].map((s) => (
              <mesh key={`z${s}`} geometry={rb(w - post * 1.2, ph - 0.012, 0.022, 0.004)} material={m.wood} position={[0, y, s * (d / 2 - 0.011)]} castShadow receiveShadow />
            ))}
            {[-1, 1].map((s) => (
              <mesh key={`x${s}`} geometry={rb(0.022, ph - 0.012, d - post * 1.2, 0.004)} material={m.wood} position={[s * (w / 2 - 0.011), y, 0]} castShadow receiveShadow />
            ))}
          </group>
        );
      })}
      {/* tiang sudut */}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => <mesh key={`p${sx}${sz}`} geometry={rb(post, h, post, 0.008)} material={m.wood} position={[sx * (w / 2 - post / 2), 0, sz * (d / 2 - post / 2)]} castShadow receiveShadow />),
      )}
      {/* tutup atas: papan sejajar z */}
      {Array.from({ length: 5 }, (_, i) => (
        <mesh key={`t${i}`} geometry={rb(w / 5 - 0.01, 0.022, d, 0.004)} material={m.wood} position={[-w / 2 + (w / 5) * (i + 0.5), h / 2 + 0.011, 0]} castShadow receiveShadow />
      ))}
      {/* pegangan logam di sisi dekat */}
      {handle ? (
        <group position={[0, handle.y - c[1], -d / 2 - handle.standoff]}>
          <mesh geometry={bar(handle.len)} material={m.steel} castShadow />
          {[-1, 1].map((s) => (
            <mesh key={s} geometry={rb(0.03, 0.03, handle.standoff + 0.02, 0.006)} material={m.steel} position={[s * (handle.len / 2 - 0.02), 0, (handle.standoff + 0.02) / 2]} castShadow />
          ))}
        </group>
      ) : null}
    </group>
  );
};
