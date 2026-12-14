/** Panggung (midground), latar jauh (background), dan objek alam. */
import React, { useMemo } from "react";
import { random } from "remotion";
import * as THREE from "three";
import type { ObjectSpec } from "../../scene/schema.ts";
import { useT } from "../anim.ts";
import { P, PI, useKit } from "../kit.tsx";
import { grade, patternTexture, shade } from "../textures.ts";

export type PropFC = React.FC<{ o: ObjectSpec }>;
/** warna ke-i: colors[i] → (i=0: color) → default */
export const col = (o: ObjectSpec, i: number, d: string) => o.colors?.[i] ?? (i === 0 ? o.color : undefined) ?? d;

// ================= alam kecil =================
export const Tree: PropFC = ({ o }) => {
  const { g, m } = useKit();
  const lo = g.lo;
  return (
    <group>
      <P g={g.cyl(0.05, 0.08, 0.45, lo ? 6 : 12)} m={m(col(o, 1, "#6f5442"))} p={[0, 0.22, 0]} />
      <P g={g.cone(0.42, 0.85, lo ? 6 : 28)} m={m(col(o, 0, "#4e7a5a"))} p={[0, 0.78, 0]} />
      <P g={g.cone(0.31, 0.65, lo ? 6 : 28)} m={m(col(o, 2, "#5f8c68"))} p={[0, 1.2, 0]} />
      <P g={g.cone(0.19, 0.42, lo ? 6 : 28)} m={m(col(o, 0, "#4e7a5a"))} p={[0, 1.55, 0]} />
    </group>
  );
};

export const RoundTree: PropFC = ({ o }) => {
  const { g, m } = useKit();
  const leaf = m(col(o, 0, "#6f9a68"));
  const leaf2 = m(col(o, 2, "#86ab79"));
  const blob = (r: number) => (g.lo ? g.ico(r, 0) : g.sphere(r, 28, 20));
  return (
    <group>
      <P g={g.cyl(0.05, 0.08, 0.75, g.lo ? 7 : 12)} m={m(col(o, 1, "#6f5442"))} p={[0, 0.37, 0]} />
      <P g={blob(0.45)} m={leaf} p={[0, 1.05, 0]} s={[1, 1.12, 1]} />
      <P g={blob(0.3)} m={leaf2} p={[0.27, 0.9, 0.12]} />
      <P g={blob(0.28)} m={leaf2} p={[-0.24, 1.2, -0.1]} />
    </group>
  );
};

export const Palm: PropFC = ({ o }) => {
  const { g, m } = useKit();
  const trunk = m(col(o, 1, "#b0814f"));
  const leaf = m(col(o, 0, "#3fae6a"));
  const segs = [0, 1, 2, 3, 4, 5];
  return (
    <group>
      {segs.map((i) => (
        <P key={i} g={g.cyl(0.085 - i * 0.006, 0.1 - i * 0.006, 0.34, 7)} m={trunk} p={[i * i * 0.012, 0.17 + i * 0.32, 0]} r={[0, 0, -0.06 * i]} />
      ))}
      <group position={[0.42, 2.02, 0]}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <group key={i} rotation={[0, (i / 6) * PI * 2, 0]}>
            <P g={g.capsule(0.09, 0.75)} m={leaf} p={[0.42, -0.12, 0]} r={[0, 0, 1.15]} s={[1, 1, 0.35]} />
          </group>
        ))}
        {[0, 1, 2].map((i) => (
          <P key={i} g={g.sphere(0.08)} m={m("#6d4c41")} p={[Math.cos(i * 2.1) * 0.1, -0.12, Math.sin(i * 2.1) * 0.1]} />
        ))}
      </group>
    </group>
  );
};

export const Bush: PropFC = ({ o }) => {
  const { g, m } = useKit();
  const a = m(col(o, 0, "#5d8760"));
  const b = m(col(o, 1, "#789f6f"));
  const d = g.lo ? 0 : 3;
  return (
    <group>
      <P g={g.ico(0.32, d)} m={a} p={[0, 0.25, 0]} />
      <P g={g.ico(0.24, d)} m={b} p={[0.3, 0.18, 0.05]} />
      <P g={g.ico(0.22, d)} m={b} p={[-0.28, 0.16, 0.08]} />
      <P g={g.ico(0.16, d)} m={a} p={[0.05, 0.14, 0.28]} />
    </group>
  );
};

export const Rocks: PropFC = ({ o }) => {
  const { g, m } = useKit();
  const a = m(col(o, 0, "#9aa3ad"));
  const b = m(col(o, 1, "#7e8792"));
  return (
    <group>
      <P g={g.dodeca(0.32)} m={a} p={[0, 0.2, 0]} r={[0.3, 0.5, 0]} s={[1, 0.75, 1]} />
      <P g={g.dodeca(0.2)} m={b} p={[0.38, 0.12, 0.1]} r={[0.6, 0.2, 0.3]} />
      <P g={g.ico(0.14)} m={a} p={[-0.3, 0.09, 0.18]} />
    </group>
  );
};

export const Flowers: PropFC = ({ o }) => {
  const { g, m } = useKit();
  const petals = [col(o, 0, "#e3a3ab"), col(o, 1, "#ecd08a"), col(o, 2, "#f4f1ea")];
  const stem = m("#5d8760");
  const pts: [number, number, number][] = [
    [0, 0.42, 0],
    [0.22, 0.32, 0.12],
    [-0.2, 0.36, 0.1],
    [0.08, 0.28, -0.2],
  ];
  return (
    <group>
      {pts.map((p, i) => (
        <group key={i} position={[p[0], 0, p[2]]}>
          <P g={g.cyl(0.015, 0.015, p[1], 5)} m={stem} p={[0, p[1] / 2, 0]} />
          <P g={g.capsule(0.03, 0.1)} m={stem} p={[0.05, p[1] * 0.4, 0]} r={[0, 0, -1]} s={[1, 1, 0.4]} />
          <group position={[0, p[1], 0]}>
            {[0, 1, 2, 3, 4].map((k) => (
              <P key={k} g={g.sphere(0.05, 10, 8)} m={m(petals[i % 3])} p={[Math.cos(k * 1.256) * 0.06, 0, Math.sin(k * 1.256) * 0.06]} s={[1, 0.5, 1]} />
            ))}
            <P g={g.sphere(0.035, 10, 8)} m={m("#f4a261")} p={[0, 0.02, 0]} />
          </group>
        </group>
      ))}
    </group>
  );
};

export const Grass: PropFC = ({ o }) => {
  const { g, m } = useKit();
  const a = m(col(o, 0, "#86a874"));
  const b = m(col(o, 1, "#6a8f62"));
  return (
    <group>
      {Array.from({ length: 7 }).map((_, i) => {
        const x = (random(`gr${i}`) - 0.5) * 0.5;
        const z = (random(`gz${i}`) - 0.5) * 0.4;
        const h = 0.25 + random(`gh${i}`) * 0.2;
        return <P key={i} g={g.cone(0.035, h, 4)} m={i % 2 ? a : b} p={[x, h / 2, z]} r={[0, 0, (x / 0.25) * 0.25]} />;
      })}
    </group>
  );
};

export const Cloud: PropFC = ({ o }) => {
  const { g, m } = useKit();
  const w = m(col(o, 0, "#f7f8fa"), g.lo ? "flat" : "clay");
  const puff = (r: number) => (g.lo ? g.ico(r, 0) : g.sphere(r, 24, 16));
  return (
    <group>
      {(
        [
          [0, 0, 0, 0.5],
          [0.5, -0.08, 0.05, 0.38],
          [-0.5, -0.1, 0, 0.36],
          [0.2, 0.2, -0.1, 0.34],
        ] as const
      ).map((a, i) => (
        <P key={i} g={puff(a[3])} m={w} p={[a[0], a[1], a[2]]} s={[1, 0.82, 1]} shadow={false} />
      ))}
    </group>
  );
};

// ================= panggung =================
export const Island: PropFC = ({ o }) => {
  const { g, m } = useKit();
  const bare = o.variant === "bare";
  const flat = (c: string) => m(c, "flat");
  return (
    <group>
      <P g={g.rbox(4.4, 0.35, 4.4, 0.18)} m={m(col(o, 0, "#a9c294"), "clay")} />
      <P g={g.rbox(4.2, 0.45, 4.2, 0.12)} m={m(col(o, 1, "#d9c4a3"), "clay")} p={[0, -0.38, 0]} />
      <P g={g.cone(2.7, 2.4, 7)} m={flat(col(o, 2, "#b48a64"))} p={[0, -1.8, 0]} r={[PI, 0, 0]} />
      <P g={g.cone(1.2, 1.2, 6)} m={flat("#9c7553")} p={[0.9, -1.6, 0.6]} r={[PI, 0, 0]} />
      {[...Array(10)].map((_, i) => {
        const a2 = (i / 10) * PI * 2 + 0.3;
        const rr = 1.75 + (i % 3) * 0.12;
        return (
          <P key={`t${i}`} g={g.cone(0.07, 0.22, 4)} m={flat(shade(col(o, 0, "#a9c294"), 0.78))} p={[Math.sin(a2) * rr, 0.27, Math.cos(a2) * rr]} shadow={false} />
        );
      })}
      {bare ? null : (
        <>
          {[
            [-0.2, 1.4],
            [0.3, 0.7],
            [0.75, 0],
            [1.25, -0.6],
          ].map((a, i) => (
            <P key={i} g={g.rbox(0.42, 0.05, 0.42, 0.04)} m={m("#e4ddd0", "clay")} p={[a[0], 0.19, a[1]]} r={[0, 0.3 * i, 0]} />
          ))}
          {(
            [
              [1.6, 1.2, 0.28],
              [-1.3, 1.7, 0.2],
              [1.85, 0.3, 0.18],
            ] as const
          ).map((a, i) => (
            <P key={i} g={g.ico(a[2], 0)} m={flat("#a7b0ba")} p={[a[0], 0.17 + a[2] * 0.5, a[1]]} />
          ))}
        </>
      )}
    </group>
  );
};

export const IslandRound: PropFC = ({ o }) => {
  const { g, m } = useKit();
  const f = (c: string) => m(c, "flat");
  return (
    <group>
      <P g={g.cyl(2.45, 1.5, 1.3, 9)} m={f(col(o, 1, "#b9875a"))} p={[0, -0.15, 0]} />
      <P g={g.cyl(2.55, 2.45, 0.32, 9)} m={f(col(o, 0, "#7cc46a"))} p={[0, 0.66, 0]} />
      <P g={g.cone(1.4, 1.5, 7)} m={f("#a5764c")} p={[0.3, -1.5, 0.2]} r={[PI, 0, 0]} />
      {(
        [
          [0.8, 1.3, 0.3],
          [-0.3, 1.6, 0.22],
          [1.2, 0.2, 0.25],
        ] as const
      ).map((a, i) => (
        <P key={i} g={g.ico(a[2], 0)} m={f("#9aa3ad")} p={[a[0], 0.82 + a[2] * 0.6, a[1]]} />
      ))}
    </group>
  );
};

/**
 * Ruang isometrik. Sudut ruangan tetap di (-3,-3); dinding 24 panjang & 11 tinggi supaya layar atas selalu
 * tertutup dinding (bukan langit kosong), lantai 24×24 bertekstur papan.
 */
export const Room: PropFC = ({ o }) => {
  const { g, m } = useKit("prop");
  const C = (c: string) => m(c, "clay");
  const floorC = col(o, 0, "#cfb592");
  const wallA = col(o, 1, "#ece8e1");
  const wallB = col(o, 2, "#d9d2c6");
  const floorTex = patternTexture("planks", [floorC, shade(floorC, 0.93), shade(floorC, 0.8)], [10, 10]);
  // dinding belakang plester halus, dinding kiri panel bilah kayu (fluted)
  const wallTexA = patternTexture("plaster", [wallA], [6, 3]);
  const wallTexB = patternTexture("slats", [wallB, shade(wallB, 0.95), shade(wallB, 0.9)], [48, 1]);
  const L = 24;
  const Hh = 11;
  const c0 = -3 + L / 2;
  return (
    <group>
      <mesh geometry={g.box(L, 0.3, L)} position={[c0, -0.15, c0]} receiveShadow>
        <meshStandardMaterial map={floorTex} roughness={0.85} />
      </mesh>
      <mesh geometry={g.box(L, Hh, 0.25)} position={[c0, Hh / 2, -3.12]} receiveShadow>
        <meshStandardMaterial map={wallTexA} roughness={0.9} />
      </mesh>
      <mesh geometry={g.box(0.25, Hh, L)} position={[-3.12, Hh / 2, c0]} receiveShadow>
        <meshStandardMaterial map={wallTexB} roughness={0.9} />
      </mesh>
      <P g={g.box(L, 0.18, 0.08)} m={C("#d6deea")} p={[c0, 0.09, -2.98]} />
      <P g={g.box(0.08, 0.18, L)} m={C("#d6deea")} p={[-2.98, 0.09, c0]} />
      <P g={g.box(L, 0.14, 0.1)} m={C(shade(wallA, 0.86))} p={[c0, 1.3, -2.97]} />
      <P g={g.box(0.1, 0.14, L)} m={C(shade(wallB, 0.86))} p={[-2.97, 1.3, c0]} />
      {o.variant === "nowindow" ? null : (
        <group position={[1.3, 2.5, -2.98]}>
          <P g={g.box(1.8, 1.3, 0.08)} m={C("#ffffff")} />
          <P g={g.box(1.6, 1.1, 0.06)} m={C("#9fd0f0")} p={[0, 0, 0.03]} />
          <P g={g.box(0.06, 1.1, 0.08)} m={C("#ffffff")} p={[0, 0, 0.05]} />
          <P g={g.box(1.9, 0.08, 0.2)} m={C("#ffffff")} p={[0, -0.68, 0.08]} />
        </group>
      )}
    </group>
  );
};

export const StageDisk: PropFC = ({ o }) => {
  const { g, m } = useKit();
  const top = col(o, 0, "#eef0fb");
  const rim = col(o, 1, "#d7dcf5");
  return (
    <group>
      <P g={g.cyl(2.6, 2.6, 0.06, 64)} m={m(top, "clay")} p={[0, 0.03, 0]} />
      {/* alur konsentris + titik lampu di tepi: panggung tidak tampil polos */}
      {[0.7, 1.3, 1.9].map((r, i) => (
        <P key={r} g={g.torus(r, 0.022)} m={m(i % 2 ? rim : shade(top, 0.9), "clay")} p={[0, 0.062, 0]} r={[PI / 2, 0, 0]} shadow={false} />
      ))}
      <P g={g.torus(2.6, 0.05)} m={m(rim, "clay")} p={[0, 0.06, 0]} r={[PI / 2, 0, 0]} />
      <P g={g.cyl(3.1, 3.2, 0.04, 64)} m={m(rim, "clay")} p={[0, 0.0, 0]} />
      {Array.from({ length: 16 }).map((_, i) => {
        const a2 = (i / 16) * PI * 2;
        return <P key={i} g={g.sphere(0.06, 10, 8)} m={m("#fff3c4", "glow")} p={[Math.sin(a2) * 2.85, 0.05, Math.cos(a2) * 2.85]} shadow={false} />;
      })}
    </group>
  );
};

// ---------- tanah luas low-poly berpetak (tidak pernah polos) ----------
const terrainCache = new Map<string, THREE.BufferGeometry>();
const terrainGeo = (colors: string[], faceted: boolean) => {
  const key = `${colors.join(",")}|${faceted}`;
  const hit = terrainCache.get(key);
  if (hit) return hit;
  const SIZE = 96;
  const SEG = 160;
  const plane = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  plane.rotateX(-PI / 2);
  const pos = plane.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    // datar di tengah (panggung), bergelombang lembut di luar
    const k = Math.min(1, Math.max(0, (r - 2.6) / 4));
    const wave = Math.sin(x * 0.31) * Math.cos(z * 0.27) * 0.12 + (faceted ? (random(`tg${i}`) - 0.5) * 0.09 : 0);
    pos.setY(i, -0.03 + wave * k);
  }
  // warna per titik grid → bercampur halus antar-segitiga (bukan petak berwarna ala blok)
  const palette = colors.map((c) => new THREE.Color(grade(c)));
  const cols = new Float32Array(pos.count * 3);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const n = (Math.sin(x * 0.13 + 1.3) + Math.sin(z * 0.17 - 0.7) + Math.sin((x + z) * 0.071)) / 3; // -1..1
    const u = Math.max(0, Math.min(1, n * 0.5 + 0.5));
    if (u < 0.5) tmp.copy(palette[1 % palette.length]).lerp(palette[0], u * 2);
    else tmp.copy(palette[0]).lerp(palette[2 % palette.length], (u - 0.5) * 2);
    tmp.toArray(cols, i * 3);
  }
  plane.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  plane.computeVertexNormals();
  const geo = faceted ? plane.toNonIndexed() : plane;
  if (faceted) {
    plane.dispose();
    geo.computeVertexNormals();
  }
  terrainCache.set(key, geo);
  return geo;
};

export const Terrain: PropFC = ({ o }) => {
  const { g } = useKit();
  const colors = [col(o, 0, "#9db58a"), col(o, 1, "#8aa678"), col(o, 2, "#b4c79f")];
  const geo = useMemo(() => terrainGeo(colors, g.lo), [colors.join(","), g.lo]); // eslint-disable-line react-hooks/exhaustive-deps
  const grass = patternTexture("grass", ["#ffffff"], [40, 40]);
  return (
    <mesh geometry={geo} receiveShadow>
      {g.lo ? <meshStandardMaterial vertexColors flatShading roughness={0.95} /> : <meshStandardMaterial vertexColors map={grass} roughness={0.92} />}
    </mesh>
  );
};

/** tanah luas — sama dengan `terrain` (berpetak, tidak pernah polos) dengan palet hijau lebih terang */
export const Ground: PropFC = ({ o }) => <Terrain o={{ ...o, colors: o.colors ?? [col(o, 0, "#a3bb8e"), "#90ab7d", col(o, 1, "#b9cba3")] }} />;

export const Ocean: PropFC = ({ o }) => {
  const { t } = useT();
  const water = col(o, 0, "#4f93b5");
  const { geo, base, mat } = useMemo(() => {
    // laut luas (melampaui bidang pandang semua gaya), segmen rapat, warna per segitiga bervariasi:
    // dekat kamera pun tetap berfaset & tidak tampil sebagai bidang biru polos
    const plane = new THREE.PlaneGeometry(110, 110, 96, 96);
    plane.rotateX(-PI / 2);
    const gg = plane.toNonIndexed();
    plane.dispose();
    const p = gg.attributes.position;
    const b = new Float32Array(p.count);
    // jitter tinggi per titik grid (bukan per indeks) agar sudut segitiga yang berimpit tetap menyatu
    for (let i = 0; i < p.count; i++) b[i] = (random(`oc${Math.round(p.getX(i) * 10)}_${Math.round(p.getZ(i) * 10)}`) - 0.5) * 0.22;
    const cols = new Float32Array(p.count * 3);
    const c0 = new THREE.Color(grade(water));
    const tmp = new THREE.Color();
    for (let tri = 0; tri < p.count / 3; tri++) {
      const k = random(`ow${tri}`);
      tmp.copy(c0).multiplyScalar(0.86 + k * 0.24);
      if (k > 0.97) tmp.lerp(new THREE.Color("#ffffff"), 0.55);
      for (let v = 0; v < 3; v++) tmp.toArray(cols, (tri * 3 + v) * 3);
    }
    gg.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    const mt = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.6 });
    return { geo: gg, base: b, mat: mt };
  }, [water]);
  // posisi vertex diturunkan dari frame (bukan clock) → deterministik
  const p = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    p.setY(i, base[i] + Math.sin(t * 1.4 + p.getX(i) * 0.8 + p.getZ(i) * 0.5) * 0.07);
  }
  p.needsUpdate = true;
  geo.computeVertexNormals();
  return <mesh geometry={geo} material={mat} position={[0, -0.35, 0]} receiveShadow />;
};

export const Road: PropFC = ({ o }) => {
  const { g, m } = useKit();
  return (
    <group>
      <P g={g.box(2.2, 0.06, 20)} m={m(col(o, 0, "#4a4f5c"))} p={[0, 0.03, 0]} />
      {[-1.15, 1.15].map((x) => (
        <P key={x} g={g.box(0.12, 0.1, 20)} m={m("#d9dde8")} p={[x, 0.05, 0]} />
      ))}
      {Array.from({ length: 10 }).map((_, i) => (
        <P key={i} g={g.box(0.1, 0.02, 0.9)} m={m("#ffd166")} p={[0, 0.07, -9 + i * 2]} shadow={false} />
      ))}
    </group>
  );
};

// ================= latar jauh =================
export const Mountains: PropFC = ({ o }) => {
  const { g, m } = useKit();
  const peaks = [
    [-7, 4.5, 3],
    [-3.2, 6, 3.6],
    [1, 5, 3.2],
    [5, 6.5, 3.8],
    [8.5, 4.2, 2.8],
  ] as const;
  const c0 = col(o, 0, "#6f8fa8");
  const c1 = col(o, 1, "#84a3b9");
  const snow = m(col(o, 2, "#f4f7fb"), "flat");
  const pine = [m("#4f7d5c", "flat"), m("#3f6b4c", "flat")];
  // bahu gunung + sabuk pinus di kaki: muka gunung tidak tampil sebagai bidang besar polos
  return (
    <group>
      {peaks.map(([x, h, r], i) => {
        const side = i % 2 ? -1 : 1;
        return (
          <group key={i} position={[x, 0, (i % 2) * -1.5]}>
            <P g={g.cone(r, h, 5)} m={m(i % 2 ? c0 : c1, "flat")} p={[0, h / 2, 0]} r={[0, i, 0]} />
            <P g={g.cone(r * 0.62, h * 0.6, 5)} m={m(shade(i % 2 ? c1 : c0, 0.94), "flat")} p={[side * r * 0.55, h * 0.3, r * 0.3]} r={[0, i + 0.6, 0]} />
            <P g={g.cone(r * 0.3, h * 0.3, 5)} m={snow} p={[0, h * 0.86, 0]} r={[0, i, 0]} />
            <P g={g.cone(r * 0.17, h * 0.17, 5)} m={snow} p={[side * r * 0.55, h * 0.52, r * 0.3]} r={[0, i + 0.6, 0]} />
            {Array.from({ length: 7 }).map((_, k) => {
              const a = (-70 + k * 23 + i * 7) * (PI / 180);
              const rr = r * (1.02 + (k % 2) * 0.12);
              const sc = 0.8 + ((k * 37 + i * 11) % 10) / 22;
              return (
                <group key={k} position={[Math.sin(a) * rr, 0, Math.cos(a) * rr]} scale={sc}>
                  <P g={g.cone(0.42, 0.9, 5)} m={pine[k % 2]} p={[0, 0.55, 0]} />
                  <P g={g.cone(0.3, 0.7, 5)} m={pine[(k + 1) % 2]} p={[0, 1.05, 0]} />
                </group>
              );
            })}
          </group>
        );
      })}
    </group>
  );
};

export const Hills: PropFC = ({ o }) => {
  const { g, m } = useKit();
  const hs = [
    [-6, 0, 5, col(o, 0, "#9fd68a")],
    [0, -2, 6.5, col(o, 1, "#86c96f")],
    [6.5, 0, 5.5, col(o, 0, "#9fd68a")],
    [-2.5, 2, 4, col(o, 2, "#b5e3a2")],
  ] as const;
  return (
    <group>
      {hs.map(([x, z, r, c], i) => (
        <P key={i} g={g.hemi(r)} m={m(c)} p={[x, -0.2, z]} s={[1, 0.45, 0.7]} shadow={false} />
      ))}
    </group>
  );
};

export const Sun: PropFC = ({ o }) => {
  const { g, m } = useKit();
  const c = col(o, 0, "#ffd166");
  return (
    <group>
      <P g={g.sphere(1)} m={m(c, "sky")} shadow={false} />
      <P g={g.circle(1.6)} m={m(c, "sky", 0.3)} p={[0, 0, -0.2]} shadow={false} />
      <P g={g.circle(2.3)} m={m(c, "sky", 0.15)} p={[0, 0, -0.3]} shadow={false} />
    </group>
  );
};

export const Moon: PropFC = ({ o }) => {
  const { g, m } = useKit();
  return (
    <group>
      <P g={g.sphere(0.9)} m={m(col(o, 0, "#fff3c4"), "sky")} shadow={false} />
      <P g={g.sphere(0.8)} m={m(col(o, 1, "#2b3366"), "sky")} p={[0.45, 0.25, 0.35]} shadow={false} />
      {Array.from({ length: 14 }).map((_, i) => (
        <P
          key={i}
          g={g.ico(0.06 + random(`ms${i}`) * 0.06, 0)}
          m={m("#ffffff", "sky")}
          p={[(random(`mx${i}`) - 0.5) * 12, (random(`my${i}`) - 0.3) * 6, -1 - random(`mz${i}`)]}
          shadow={false}
        />
      ))}
    </group>
  );
};

export const Cityline: PropFC = ({ o }) => {
  const { g, m } = useKit();
  const bs = Array.from({ length: 9 }).map((_, i) => ({
    x: -8 + i * 2 + (random(`cx${i}`) - 0.5) * 0.6,
    h: 2.5 + random(`ch${i}`) * 4,
    w: 1.2 + random(`cw${i}`) * 0.6,
  }));
  const win = m(col(o, 1, "#ffe9a8"), "glow");
  return (
    <group>
      {bs.map((b, i) => (
        <group key={i} position={[b.x, 0, (i % 3) * -0.8]}>
          <P g={g.box(b.w, b.h, 1)} m={m(i % 2 ? col(o, 0, "#5b6b8c") : col(o, 2, "#7083a6"))} p={[0, b.h / 2, 0]} />
          {Array.from({ length: Math.floor(b.h / 0.7) }).map((_, r) => (
            <P key={r} g={g.plane(b.w * 0.7, 0.22)} m={win} p={[0, 0.5 + r * 0.7, 0.505]} shadow={false} />
          ))}
        </group>
      ))}
    </group>
  );
};

/** dinding studio melengkung berwallpaper + panel bawah + bentuk dekoratif melayang */
export const Backdrop: PropFC = ({ o }) => {
  const { g } = useKit();
  const base = col(o, 0, "#e4e0d8");
  // modern: panel bilah kayu/fluted (default), plester ("plaster"), atau pola lama ("dots"/"stripes")
  const kind = o.variant === "dots" || o.variant === "stripes" || o.variant === "plaster" ? o.variant : "slats";
  const paper = patternTexture(kind, [base, shade(base, 0.93), shade(base, 0.86)], kind === "slats" ? [36, 1] : [18, 6]);
  const wains = grade(shade(base, 0.8));
  return (
    <group>
      <mesh geometry={g.cyl(9, 9, 12, 64, true)} position={[0, 5, 0]} rotation={[0, PI, 0]} receiveShadow>
        <meshStandardMaterial attach="material" map={paper} side={THREE.BackSide} roughness={0.85} />
      </mesh>
      <mesh geometry={g.cyl(8.94, 8.94, 1.0, 64, true)} position={[0, 0.5, 0]} rotation={[0, PI, 0]}>
        <meshStandardMaterial attach="material" color={wains} side={THREE.BackSide} roughness={0.8} />
      </mesh>
      <mesh geometry={g.cyl(8.9, 8.9, 0.06, 64, true)} position={[0, 1.02, 0]} rotation={[0, PI, 0]}>
        <meshStandardMaterial attach="material" color={grade(shade(base, 0.62))} side={THREE.BackSide} roughness={0.6} />
      </mesh>
    </group>
  );
};

export const Forest: PropFC = ({ o }) => {
  const { g, m } = useKit();
  return (
    <group>
      {Array.from({ length: 16 }).map((_, i) => {
        const x = -10 + i * 1.3 + (random(`fx${i}`) - 0.5) * 0.6;
        const s = 1 + random(`fs${i}`) * 0.9;
        const z = (random(`fz${i}`) - 0.5) * 1.6;
        return (
          <group key={i} position={[x, 0, z]} scale={s}>
            <P g={g.cyl(0.08, 0.1, 0.5, 5)} m={m("#7a5236")} p={[0, 0.25, 0]} />
            <P g={g.cone(0.55, 1.6, 6)} m={m(i % 2 ? col(o, 0, "#3f8a55") : col(o, 1, "#4f9e62"), "flat")} p={[0, 1.2, 0]} />
          </group>
        );
      })}
    </group>
  );
};
