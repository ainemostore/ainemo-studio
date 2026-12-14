/**
 * Anatomi & benda adegan sinematik: tubuh kaca (hologram), otak bergyrus, paru + cabang bronkus,
 * jantung + aorta, sel darah merah bikonkaf, molekul, rokok realistis.
 * Geometri dibuat sekali (useMemo, noise deterministik); animasi lewat props dari frame.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { fbm, makeHolo, makeOrgan, rnd } from "./look.ts";
import { Glow, Smoke, type V3 } from "./stage.tsx";

const deform = (geo: THREE.BufferGeometry, fn: (v: THREE.Vector3) => void) => {
  geo.deleteAttribute("uv");
  geo.deleteAttribute("normal");
  const g = mergeVertices(geo, 1e-5);
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    fn(v);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
};


/** gabung geometri: samakan atribut (posisi + normal saja) lalu merge; gagal = error, bukan diam-diam kosong */
const merge = (list: THREE.BufferGeometry[]) => {
  const norm = list.map((g) => {
    const x = g.index ? g.toNonIndexed() : g.clone();
    for (const k of Object.keys(x.attributes)) if (k !== "position" && k !== "normal") x.deleteAttribute(k);
    if (!x.getAttribute("normal")) x.computeVertexNormals();
    return x;
  });
  const m = mergeGeometries(norm);
  if (!m) throw new Error("mergeGeometries gagal (atribut tidak cocok)");
  return m;
};

const tube = (pts: V3[], r: number, seg = 48, rad = 14) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, rad, false);

// ------------------------------------------------------------------ tubuh kaca
const bustGeo = () => {
  const prof: [number, number][] = [
    [0.001, 2.12], [0.16, 2.1], [0.3, 2.03], [0.39, 1.91], [0.43, 1.76], [0.42, 1.6], [0.38, 1.47], [0.31, 1.37],
    [0.21, 1.29], [0.17, 1.17], [0.18, 1.02], [0.3, 0.9], [0.62, 0.83], [0.86, 0.73], [0.98, 0.53], [1.0, 0.2],
    [0.96, -0.3], [0.9, -0.9], [0.86, -1.7],
  ];
  const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 96);
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const zs = y > 1.25 ? 1.08 : y < 0.95 ? 0.56 : 0.56 + ((y - 0.95) / 0.3) * 0.52;
    pos.setZ(i, pos.getZ(i) * zs);
  }
  g.computeVertexNormals();
  const nose = new THREE.SphereGeometry(0.075, 24, 16).scale(0.8, 1.5, 1).translate(0, 1.62, 0.45);
  const earL = new THREE.SphereGeometry(0.07, 20, 14).scale(0.5, 1.3, 1).translate(0.42, 1.66, -0.02);
  const earR = earL.clone().translate(-0.84, 0, 0);
  return merge([g, nose, earL, earR]);
};

export const GlassBody: React.FC<{ opacity?: number; color?: string; time: number }> = ({ opacity = 1, color = "#7fd8ff", time }) => {
  const geo = useMemo(bustGeo, []);
  const mat = useMemo(() => makeHolo(color, { power: 2.2, base: 0.03 }), [color]);
  mat.uniforms.uOpacity.value = opacity;
  mat.uniforms.uTime.value = time;
  return <mesh geometry={geo} material={mat} renderOrder={6} />;
};

// ------------------------------------------------------------------ otak
const brainGeo = () => {
  const hemi = (side: number) =>
    deform(new THREE.SphereGeometry(1, 160, 120), (v) => {
      const n = v.clone();
      const w = fbm(n.x * 1.7 + side * 5.3, n.y * 1.7, n.z * 1.7, 3) * 11;
      const ridge = 1 - Math.abs(2 * (w - Math.floor(w)) - 1);
      v.multiplyScalar(1 + 0.055 * ridge * ridge);
      v.x *= 0.47;
      v.y *= 0.6;
      v.z *= 0.86;
      if (v.x * side < 0) v.x *= 0.5;
      if (v.y < -0.15) v.z *= 0.93;
      v.y -= v.z * v.z * 0.1;
      v.x += side * 0.27;
    });
  const cereb = deform(new THREE.SphereGeometry(1, 96, 64), (v) => {
    v.multiplyScalar(1 + 0.035 * Math.sin(v.y * 40));
    v.set(v.x * 0.68, v.y * 0.32, v.z * 0.4);
    v.y -= 0.43;
    v.z -= 0.52;
  });
  const stem = tube([[0, -0.4, -0.22], [0, -0.7, -0.3], [0, -1.0, -0.32]], 0.12, 24, 16);
  return merge([hemi(1), hemi(-1), cereb, stem]);
};

export const Brain: React.FC<{ glow?: number; desat?: number; opacity?: number }> = ({ glow = 0, desat = 0, opacity = 1 }) => {
  const geo = useMemo(brainGeo, []);
  const mat = useMemo(() => makeOrgan({ color: "#f3b2c1", deep: "#a84d6c", rim: "#ffd6e4", scale: 4.2, vein: 0.2, spec: 0.5 }), []);
  mat.uniforms.uGlow.value = glow;
  mat.uniforms.uDesat.value = desat;
  mat.uniforms.uOpacity.value = opacity;
  return <mesh geometry={geo} material={mat} />;
};

// ------------------------------------------------------------------ paru-paru
const lungGeo = () => {
  const lobe = (side: number) =>
    deform(new THREE.SphereGeometry(1, 120, 90), (v) => {
      const y = v.y;
      const taper = 1 - 0.55 * Math.max(0, y) ** 1.4;
      const n = 1 + 0.035 * (fbm(v.x * 3 + side, v.y * 3, v.z * 3) - 0.5);
      v.x *= 0.56 * taper * n * (side < 0 ? 0.92 : 1);
      v.z *= 0.46 * taper * n;
      if (v.x * side < 0) v.x *= 0.45;
      if (y < -0.6) v.y += (0.6 + y) * -0.15;
      v.x += side * 0.52;
    });
  return merge([lobe(1), lobe(-1)]);
};

const bronchiGeo = () => {
  const parts: THREE.BufferGeometry[] = [tube([[0, 1.25, 0], [0, 0.9, 0.02], [0, 0.55, 0]], 0.075, 24, 14)];
  const branch = (from: THREE.Vector3, dir: THREE.Vector3, len: number, r: number, depth: number, seed: number) => {
    const bend = new THREE.Vector3(rnd(seed, 1) - 0.5, rnd(seed, 2) - 0.5, rnd(seed, 3) - 0.5).multiplyScalar(len * 0.35);
    const mid = from.clone().addScaledVector(dir, len * 0.5).add(bend);
    const end = from.clone().addScaledVector(dir, len);
    parts.push(tube([from.toArray() as V3, mid.toArray() as V3, end.toArray() as V3], r, 12, 8));
    if (depth === 0) return;
    for (let k = 0; k < 2; k++) {
      const ang = (k === 0 ? 1 : -1) * (0.45 + rnd(seed, 4 + k) * 0.35);
      const nd = dir.clone().applyAxisAngle(new THREE.Vector3(rnd(seed, 6) - 0.5, 0, 1).normalize(), ang).normalize();
      branch(end, nd, len * 0.72, r * 0.68, depth - 1, seed * 3 + k + 1);
    }
  };
  for (const side of [1, -1]) branch(new THREE.Vector3(0, 0.55, 0), new THREE.Vector3(side * 0.8, -0.6, 0).normalize(), 0.42, 0.05, 4, side > 0 ? 11 : 23);
  return merge(parts);
};

export const Lungs: React.FC<{ tar?: number; breath?: number; opacity?: number; bronchiGlow?: number; desat?: number; glow?: number }> = ({ tar = 0, breath = 0, opacity = 1, bronchiGlow = 0, desat = 0, glow = 0 }) => {
  const geo = useMemo(lungGeo, []);
  const bro = useMemo(bronchiGeo, []);
  const mat = useMemo(() => makeOrgan({ color: "#f19aa3", deep: "#9c3a50", rim: "#ffd0d6", scale: 3.4, vein: 0.45, spec: 0.4 }), []);
  const bmat = useMemo(() => makeOrgan({ color: "#f6d4cc", deep: "#c98d8a", rim: "#ffffff", scale: 6, vein: 0.1 }), []);
  mat.uniforms.uTar.value = tar;
  mat.uniforms.uOpacity.value = opacity;
  mat.uniforms.uDesat.value = desat;
  mat.uniforms.uGlow.value = glow;
  bmat.uniforms.uDesat.value = desat;
  bmat.uniforms.uGlow.value = bronchiGlow;
  bmat.uniforms.uTar.value = tar * 0.6;
  const s = 1 + breath * 0.05;
  return (
    <group>
      <mesh geometry={geo} material={mat} scale={[s, 1 + breath * 0.03, s]} />
      <mesh geometry={bro} material={bmat} />
    </group>
  );
};

// ------------------------------------------------------------------ jantung
const heartGeo = () => {
  const body = deform(new THREE.SphereGeometry(1, 120, 90), (v) => {
    const y = v.y;
    const k = y < 0 ? 1 + y * 0.62 : 1 - y * y * 0.12;
    const n = 1 + 0.04 * (fbm(v.x * 2.5, v.y * 2.5, v.z * 2.5) - 0.5);
    v.x *= 0.8 * k * n;
    v.z *= 0.64 * k * n;
    v.y *= 0.96;
    if (y > 0.25) v.y += 0.1 * Math.abs(Math.sin(Math.atan2(v.z, v.x)));
    v.applyAxisAngle(new THREE.Vector3(0, 0, 1), -0.38);
  });
  const aorta = tube([[0.12, 0.6, 0.02], [0.15, 1.15, 0.05], [-0.05, 1.42, -0.05], [-0.38, 1.3, -0.12], [-0.46, 0.75, -0.2]], 0.17, 48, 18);
  const branches = [
    tube([[0.02, 1.38, -0.04], [0.05, 1.75, -0.04]], 0.065, 12, 10),
    tube([[-0.14, 1.42, -0.06], [-0.16, 1.8, -0.06]], 0.06, 12, 10),
    tube([[-0.28, 1.38, -0.09], [-0.36, 1.72, -0.1]], 0.06, 12, 10),
  ];
  const pulm = tube([[-0.18, 0.55, 0.3], [-0.12, 0.98, 0.34], [0.12, 1.1, 0.22], [0.42, 1.0, 0.1]], 0.13, 32, 16);
  const vena = tube([[0.55, 0.2, -0.05], [0.62, 0.75, -0.08], [0.6, 1.3, -0.1]], 0.12, 24, 14);
  return {
    body,
    vessels: merge([aorta, ...branches, pulm, vena]),
  };
};

export const Heart: React.FC<{ beat?: number; glow?: number; strain?: number; desat?: number }> = ({ beat = 0, glow = 0, strain = 0, desat = 0 }) => {
  const { body, vessels } = useMemo(heartGeo, []);
  const mat = useMemo(() => makeOrgan({ color: "#d22a40", deep: "#6a0b1b", rim: "#ff9b9b", scale: 3, vein: 0.55, spec: 0.3 }), []);
  const vmat = useMemo(() => makeOrgan({ color: "#c73a4c", deep: "#5e0d1a", rim: "#ffb0b0", scale: 4, vein: 0.25, spec: 0.3 }), []);
  mat.uniforms.uGlow.value = glow + strain * 0.25 * beat;
  mat.uniforms.uDesat.value = desat;
  vmat.uniforms.uDesat.value = desat;
  const s = 1 + beat * (0.07 + strain * 0.04);
  return (
    <group>
      <mesh geometry={body} material={mat} scale={[s, 1 + beat * 0.04, s]} />
      <mesh geometry={vessels} material={vmat} />
    </group>
  );
};

/** denyut jantung 0..1 (dua puncak lub-dub) pada detik t dengan periode `period` */
export const heartbeat = (t: number, period: number) => {
  const ph = (t % period) / period;
  const p1 = Math.exp(-(((ph - 0.08) / 0.05) ** 2));
  const p2 = 0.6 * Math.exp(-(((ph - 0.26) / 0.05) ** 2));
  return p1 + p2;
};

// ------------------------------------------------------------------ sel darah merah
export const bloodCellGeo = () => {
  const pts: THREE.Vector2[] = [];
  const N = 28;
  const h = (r: number) => 0.5 * Math.sqrt(Math.max(0, 1 - r * r)) * (0.207 + 2.003 * r * r - 1.123 * r ** 4);
  for (let i = 0; i <= N; i++) {
    const r = Math.sin((i / N) * (Math.PI / 2));
    pts.push(new THREE.Vector2(Math.max(0.001, r), h(r) + 0.004));
  }
  for (let i = N; i >= 0; i--) {
    const r = Math.sin((i / N) * (Math.PI / 2));
    pts.push(new THREE.Vector2(Math.max(0.001, r), -h(r) - 0.004));
  }
  const g = new THREE.LatheGeometry(pts, 48);
  g.computeVertexNormals();
  return g;
};

// ------------------------------------------------------------------ molekul
export const Molecule: React.FC<{ kind: "O2" | "CO"; at: V3; scale?: number; rot?: number; opacity?: number; glow?: number }> = ({ kind, at, scale = 1, rot = 0, opacity = 1, glow = 1 }) => {
  const mats = useMemo(() => {
    const m = (c: string, e: string, ei: number) =>
      new THREE.MeshStandardMaterial({ color: c, emissive: e, emissiveIntensity: ei, roughness: 0.25, metalness: 0.05, transparent: true });
    return kind === "O2" ? [m("#29b6ff", "#1a9cff", 0.35), m("#29b6ff", "#1a9cff", 0.35)] : [m("#2a2d33", "#000000", 0), m("#7e7f86", "#4a4b55", 0.3)];
  }, [kind]);
  for (const m of mats) m.opacity = opacity;
  const r = kind === "O2" ? [0.16, 0.16] : [0.17, 0.14];
  return (
    <group position={at} scale={scale} rotation={[rot * 0.7, rot, rot * 0.3]}>
      <mesh material={mats[0]} position={[-0.13, 0, 0]}>
        <sphereGeometry args={[r[0], 32, 24]} />
      </mesh>
      <mesh material={mats[1]} position={[0.13, 0, 0]}>
        <sphereGeometry args={[r[1], 32, 24]} />
      </mesh>
      <Glow at={[0, 0, 0]} size={0.9} color={kind === "O2" ? "#4cd2ff" : "#8f86a8"} opacity={0.55 * opacity * glow} />
    </group>
  );
};

// ------------------------------------------------------------------ rokok
const filterTex = () => {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D tidak tersedia");
  ctx.fillStyle = "#d39a5c";
  ctx.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rnd(i, 3) > 0.5 ? "rgba(120,70,30,.35)" : "rgba(255,230,190,.35)";
    ctx.fillRect(rnd(i, 1) * 256, rnd(i, 2) * 64, 2, 1.5);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

/**
 * Rokok di sepanjang sumbu +X (bara di +X). `burn` 0..1 memendekkan batang, `dissolve` 0..1 membuat kertas
 * menjadi kaca (untuk memperlihatkan isinya).
 */
export const Cigarette: React.FC<{ length?: number; burn?: number; dissolve?: number; ember?: number; smoke?: boolean; time: number; smokeOpacity?: number; part?: "whole" | "filter" | "tip" }> = ({
  length = 2.4,
  burn = 0,
  dissolve = 0,
  ember = 1,
  smoke = true,
  time,
  smokeOpacity = 0.3,
  part = "whole",
}) => {
  const r = 0.1;
  const fl = 0.62;
  const pl = (length - fl) * (1 - burn * 0.6);
  const mats = useMemo(
    () => ({
      paper: new THREE.MeshStandardMaterial({ color: "#f4f2ec", roughness: 0.75, transparent: true }),
      filter: new THREE.MeshStandardMaterial({ map: filterTex(), roughness: 0.8, transparent: true }),
      band: new THREE.MeshStandardMaterial({ color: "#c9a85a", roughness: 0.35, metalness: 0.6, transparent: true }),
      ash: new THREE.MeshStandardMaterial({ color: "#5d5853", roughness: 1 }),
      ember: new THREE.MeshStandardMaterial({ color: "#ff5a1f", emissive: "#ff4a10", emissiveIntensity: 2.2, roughness: 0.9 }),
      tobacco: new THREE.MeshStandardMaterial({ color: "#6e4a2a", roughness: 1 }),
    }),
    [],
  );
  const op = 1 - dissolve * 0.88;
  mats.paper.opacity = op;
  mats.filter.opacity = op;
  mats.band.opacity = op;
  mats.paper.depthWrite = op > 0.95;
  mats.ember.emissiveIntensity = 0.05 + ember * (2.8 + 0.5 * Math.sin(time * 5));
  mats.ember.color.set(ember > 0.3 ? "#ff5a1f" : "#4a4440");
  const x0 = -length / 2;
  const flick = 0.85 + 0.15 * Math.sin(time * 7.3) * Math.sin(time * 3.1);
  const pa = x0 + fl;
  const pb = x0 + fl + pl;
  const split = pa + pl * 0.42;
  const seg = (a: number, b: number, key: string) => (
    <mesh key={key} material={mats.paper} position={[(a + b) / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[r, r, b - a, 48]} />
    </mesh>
  );
  const torn = (x: number) => (
    <mesh material={mats.tobacco} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[r * 0.97, r * 0.97, 0.012, 32]} />
    </mesh>
  );
  const showFilter = part !== "tip";
  const showTip = part !== "filter";
  return (
    <group>
      {showFilter ? (
        <>
          <mesh material={mats.filter} position={[x0 + fl / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[r, r, fl, 48]} />
          </mesh>
          <mesh material={mats.band} position={[x0 + fl + 0.02, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[r * 1.005, r * 1.005, 0.035, 48]} />
          </mesh>
        </>
      ) : null}
      {part === "whole" ? seg(pa, pb, "p") : part === "filter" ? seg(pa, split, "p") : seg(split, pb, "p")}
      {part === "filter" ? torn(split) : part === "tip" ? torn(split) : null}
      {showTip ? (
        <>
          <mesh material={mats.ember} position={[pb + 0.04, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[r * 0.96, r, 0.08, 48]} />
          </mesh>
          <mesh material={mats.ash} position={[pb + 0.1, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[r * 0.8, r * 0.95, 0.06, 32]} />
          </mesh>
          <Glow at={[pb + 0.08, 0, 0]} size={0.9 * ember * flick} color="#ff6a1a" opacity={0.95 * ember} />
          <Glow at={[pb + 0.08, 0, 0]} size={2.4 * ember} color="#ff4010" opacity={0.25 * ember} />
          {smoke ? <Smoke from={[pb + 0.16, 0.05, 0]} count={22} life={4.2} rise={2.1} spread={0.45} size={0.55} opacity={smokeOpacity} /> : null}
        </>
      ) : null}
    </group>
  );
};
