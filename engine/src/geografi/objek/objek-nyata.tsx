/**
 * PUSTAKA OBJEK REALISTIS (pemilik 2026-12-22): bangunan & tumbuhan siap pakai untuk adegan kustom semua topik.
 * Bahannya dari bahan-nyata.ts. Tumbuhan digambar sekaligus (InstancedMesh) → ribuan batang tetap ringan. Tanpa Math.random & tanpa file luar.
 *   PohonKurma · Hutan (rimbun | cemara | bakau) · RumputTinggi · BatuLepas · GunungApi · KuilMesir
 *   Perakit bangunan: kotak (tepi aus) · putaran (tiang, kubah, vas, menara) · bola · menaraPilon · TIANG · gabung lewat mergeGeometries.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { bahanMedan, bahanNyata, reliefKuil } from "../bahan/bahan-nyata.ts";
import { fbm2, ridge2 } from "../alam/geo-skala.tsx";
import { rnd } from "../../cinematic/look.ts";

/** benda tegak: x,y,z = pangkal; h = tinggi; s = lebar tajuk */
export type Tegak = { x: number; y: number; z: number; h: number; s: number };
const WARNA_RUMPUT: [string, string] = ["#8a8f56", "#5a6b3e"];

// ------------------------------------------------------------------ tumbuhan
/** satu pelepah kurma: tulang melengkung + ±60 anak daun lancip menjuntai, panjang ±2,2 satuan ke arah +x */
const geoPelepah = (lengkung: number, benih: number) => {
  const pos: number[] = [];
  const nor: number[] = [];
  const L = 2.3;
  const N = 34;
  const P = (u: number) => new THREE.Vector3(L * u * (1 - 0.12 * lengkung * u), L * (0.34 * u - lengkung * 0.62 * u * u), 0);
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    if (n.y < 0) n.negate();
    for (const v of [a, b, c]) {
      pos.push(v.x, v.y, v.z);
      nor.push(n.x, n.y, n.z);
    }
  };
  for (let i = 0; i < N; i++) {
    const u = 0.1 + (0.9 * i) / N;
    const p = P(u);
    const t = P(Math.min(1, u + 0.02)).sub(P(u - 0.02)).normalize();
    // tulang daun
    const w = 0.028 * (1 - u) + 0.006;
    const q = P(u + 0.9 / N);
    tri(p.clone().add(new THREE.Vector3(0, 0, -w)), p.clone().add(new THREE.Vector3(0, 0, w)), q);
    for (const s of [-1, 1]) {
      const pj = 0.62 * Math.sin(Math.PI * Math.min(1, 0.16 + u * 0.8)) * (0.85 + 0.3 * rnd(i * 2 + (s > 0 ? 1 : 0), benih));
      const arah = t.clone().multiplyScalar(0.72).add(new THREE.Vector3(0, -0.12 - 0.42 * u + 0.16 * (rnd(i, benih + s) - 0.5), s * 0.86)).normalize();
      const lb = t.clone().multiplyScalar(0.026);
      const tengah = p.clone().addScaledVector(arah, pj * 0.55).add(new THREE.Vector3(0, -0.015, 0));
      const ujung = p.clone().addScaledVector(arah, pj).add(new THREE.Vector3(0, -0.1 * pj, 0));
      tri(p.clone().sub(lb), p.clone().add(lb), tengah.clone().add(lb));
      tri(p.clone().sub(lb), tengah.clone().add(lb), tengah.clone().sub(lb));
      tri(tengah.clone().sub(lb), tengah.clone().add(lb), ujung);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  return g;
};
/** kurma/kelapa: `tempat` = posisi pangkal batang di dunia (konstanta modul atau useMemo, jangan array baru tiap frame) */
export const PohonKurma: React.FC<{ tempat: Tegak[]; matBatang?: THREE.Material; matDaun?: THREE.Material }> = ({ tempat: daftar, matBatang: mb, matDaun: md }) => {
  const matBatang = useMemo(() => mb ?? bahanNyata("batang-kurma", { color: "#94775a" }), [mb]);
  const matDaun = useMemo(() => md ?? bahanNyata("daun", { color: "#ffffff", roughness: 0.62, side: THREE.DoubleSide }), [md]);
  const NP = 34;
  const isi = useMemo(() => {
    const batang = new THREE.CylinderGeometry(0.13, 0.2, 1, 14, 26);
    batang.translate(0, 0.5, 0);
    const p = batang.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const k = 1 + 0.55 * Math.pow(1 - y, 8) + 0.35 * Math.pow(y, 14) + 0.05 * Math.sin(y * 107);
      p.setX(i, p.getX(i) * k + 0.32 * y * y); // batang sedikit melengkung
      p.setZ(i, p.getZ(i) * k);
    }
    batang.computeVertexNormals();
    const mB = new THREE.InstancedMesh(batang, matBatang, daftar.length);
    const daun = [0.45, 0.8, 1.2].map((l, i) => new THREE.InstancedMesh(geoPelepah(l, 20 + i), matDaun, daftar.length * NP));
    const n = [0, 0, 0];
    const kurma = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.17, 1), new THREE.MeshStandardMaterial({ color: "#a8571c", roughness: 0.7 }), daftar.length * 5);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const c = new THREE.Color();
    daftar.forEach((o, i) => {
      const dasar = new THREE.Vector3(o.x, o.y - 0.12, o.z);
      e.set((rnd(i, 7) - 0.5) * 0.08, rnd(i, 6) * 6.28, (rnd(i, 8) - 0.5) * 0.1);
      const qb = new THREE.Quaternion().setFromEuler(e);
      m.compose(dasar, qb, new THREE.Vector3(o.s, o.h, o.s));
      mB.setMatrixAt(i, m);
      const puncak = new THREE.Vector3(0.32 * o.s, o.h * 0.99, 0).applyQuaternion(qb).add(dasar);
      for (let k = 0; k < NP; k++) {
        const u = k / NP; // 0 = pucuk tegak, 1 = pelepah tua menggantung
        const jenis = u < 0.35 ? 0 : u < 0.74 ? 1 : 2;
        e.set((rnd(k, i + 40) - 0.5) * 0.5, k * 2.39996 + rnd(i, 9) * 6, 1.12 - 1.95 * Math.pow(u, 0.85) + (rnd(k, i) - 0.5) * 0.2, "YXZ");
        q.setFromEuler(e);
        const sk = o.s * (0.78 + 0.3 * rnd(k, i + 3)) * (u < 0.15 ? 0.75 : 1);
        m.compose(puncak, q, new THREE.Vector3(sk, sk, sk));
        const nn = n[jenis]++;
        daun[jenis].setMatrixAt(nn, m);
        // muda hijau segar, tua kelabu-cokelat kering
        c.set("#74854a").lerp(new THREE.Color("#4b5f38"), rnd(k, i + 11)).lerp(new THREE.Color("#a08552"), u > 0.86 ? 0.85 : 0);
        daun[jenis].setColorAt(nn, c);
      }
      for (let k = 0; k < 5; k++) {
        const a = k * 1.26 + i;
        m.compose(puncak.clone().add(new THREE.Vector3(Math.cos(a) * 0.36 * o.s, -0.42 * o.s, Math.sin(a) * 0.36 * o.s)), q, new THREE.Vector3(o.s, o.s * 1.9, o.s));
        kurma.setMatrixAt(i * 5 + k, m);
      }
    });
    daun.forEach((d, i) => (d.count = n[i]));
    for (const x of [mB, kurma, ...daun]) {
      x.castShadow = true;
      x.receiveShadow = true;
      x.frustumCulled = false;
    }
    return [mB, kurma, ...daun];
  }, [matBatang, matDaun, daftar]);
  return <>{isi.map((x, i) => <primitive key={i} object={x} />)}</>;
};
/** alang-alang & rumput tinggi (tepi sungai, rawa, sabana) */
export const RumputTinggi: React.FC<{ tempat: { x: number; y: number; z: number; s?: number }[]; mat?: THREE.Material; warna?: [string, string] }> = ({ tempat, mat: m0, warna = WARNA_RUMPUT }) => {
  const mat = useMemo(() => m0 ?? bahanNyata("daun", { color: "#ffffff", side: THREE.DoubleSide }), [m0]);
  const isi = useMemo(() => {
    const pos: number[] = [];
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const r = 0.05 + 0.1 * rnd(i, 61);
      const h = 0.5 + 0.5 * rnd(i, 62);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      pos.push(x - 0.018, 0, z, x + 0.018, 0, z, x + Math.cos(a) * 0.22 * h, h, z + Math.sin(a) * 0.2 * h);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0.12)), 3));
    const N = tempat.length;
    const im = new THREE.InstancedMesh(g, mat, N);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      const o = tempat[i];
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd(i, 53) * 6.28);
      const k = (0.55 + 0.75 * rnd(i, 54)) * (o.s ?? 1);
      m.compose(new THREE.Vector3(o.x, o.y - 0.05, o.z), q, new THREE.Vector3(k, k, k));
      im.setMatrixAt(i, m);
      im.setColorAt(i, c.set(warna[0]).lerp(new THREE.Color(warna[1]), rnd(i, 55)));
    }
    im.frustumCulled = false;
    im.receiveShadow = true;
    return im;
  }, [mat, tempat, warna]);
  return <primitive object={isi} />;
};

/** tajuk pohon: ratusan helai daun menghadap keluar dari beberapa gumpal (bukan bola polos) */
const geoTajuk = (jenis: "rimbun" | "cemara" | "bakau", dekat: boolean) => {
  const pos: number[] = [];
  const nor: number[] = [];
  const N = (jenis === "cemara" ? 900 : 760) * (dekat ? 7 : 1);
  const kD = dekat ? 0.42 : 1; // daun lebih kecil & lebih banyak untuk pohon di depan kamera
  const gumpal = Array.from({ length: 9 }, (_, i) => new THREE.Vector3(Math.cos(i * 2.4) * 0.27 * Math.sqrt(i / 3), 0.62 + 0.3 * rnd(i, 91) - 0.02 * i, Math.sin(i * 2.4) * 0.27 * Math.sqrt(i / 3)));
  for (let i = 0; i < N; i++) {
    const p = new THREE.Vector3();
    const n = new THREE.Vector3();
    let b = 0.05;
    if (jenis === "cemara") {
      const u = Math.floor(rnd(i, 92) * 15) / 15; // ruas dahan bertingkat
      const a = rnd(i, 93) * 6.283;
      const r = (1 - u) * 0.27 * Math.sqrt(rnd(i, 94)) + 0.012;
      p.set(Math.cos(a) * r, 0.14 + u * 0.86 - r * 0.42, Math.sin(a) * r);
      n.set(Math.cos(a), 0.55, Math.sin(a)).normalize();
      b = 0.05 * (1.15 - u * 0.6);
    } else {
      const g = gumpal[i % 9];
      const a = rnd(i, 95) * 6.283;
      const c = rnd(i, 96) * 1.7 - 0.7;
      const s = Math.sqrt(Math.max(0, 1 - c * c));
      n.set(Math.cos(a) * s, c, Math.sin(a) * s).normalize();
      const r = (jenis === "bakau" ? 0.19 : 0.2) * (0.72 + 0.28 * rnd(i, 97));
      p.copy(g).addScaledVector(n, r);
    }
    const t = new THREE.Vector3(rnd(i, 98) - 0.5, rnd(i, 99) - 0.5, rnd(i, 100) - 0.5).cross(n).normalize();
    const w = n.clone().cross(t);
    for (const [q, k] of [[0, 1], [2.1, 0.8], [4.2, 0.9]] as const) {
      const v = p.clone().addScaledVector(t, Math.cos(q) * b * k * kD).addScaledVector(w, Math.sin(q) * b * k * kD);
      pos.push(v.x, v.y, v.z);
      nor.push(n.x, n.y, n.z);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  return g;
};
const geoBatang = (jenis: "rimbun" | "cemara" | "bakau") => {
  const b: THREE.BufferGeometry[] = [];
  const tb = new THREE.CylinderGeometry(jenis === "cemara" ? 0.006 : 0.018, jenis === "cemara" ? 0.022 : 0.036, jenis === "cemara" ? 0.95 : 0.7, 9, 6);
  tb.translate(0, jenis === "cemara" ? 0.47 : jenis === "bakau" ? 0.5 : 0.35, 0);
  b.push(lepasIndex(tb));
  // dahan (rimbun) atau akar tunjang melengkung ke lumpur (bakau)
  const n = jenis === "rimbun" ? 5 : jenis === "bakau" ? 11 : 0;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4;
    const d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const kur =
      jenis === "bakau"
        ? new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.2 + 0.12 * rnd(i, 101), 0), d.clone().multiplyScalar(0.13).setY(0.24), d.clone().multiplyScalar(0.2 + 0.08 * rnd(i, 102)).setY(-0.03))
        : new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.4, 0), d.clone().multiplyScalar(0.1).setY(0.52), d.clone().multiplyScalar(0.28).setY(0.7));
    b.push(lepasIndex(new THREE.TubeGeometry(kur, 8, jenis === "bakau" ? 0.009 : 0.011, 5)));
  }
  return mergeGeometries(b)!;
};
const WARNA_HUTAN = { rimbun: ["#4c6b2a", "#7d8f3c"], cemara: ["#2c4a34", "#4c6a45"], bakau: ["#3d5a2c", "#6d7f3a"] } as const;
/** hutan & pohon: rimbun (tropis/taman), cemara (pegunungan/salju), bakau (rawa & pantai lumpur) */
export const Hutan: React.FC<{ jenis: "rimbun" | "cemara" | "bakau"; tempat: Tegak[]; salju?: boolean; /** pohon besar di depan kamera (≤ 30 batang): daun 7× lebih rapat */ dekat?: boolean }> = ({ jenis, tempat, salju = false, dekat = false }) => {
  const isi = useMemo(() => {
    const daun = new THREE.InstancedMesh(geoTajuk(jenis, dekat), bahanNyata("daun", { color: "#ffffff", roughness: 0.8, side: THREE.DoubleSide }), tempat.length);
    const batang = new THREE.InstancedMesh(geoBatang(jenis), bahanNyata("kulit-kayu", { color: jenis === "bakau" ? "#5d4a38" : "#6f573f" }), tempat.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const c = new THREE.Color();
    tempat.forEach((o, i) => {
      q.setFromEuler(new THREE.Euler((rnd(i, 103) - 0.5) * 0.1, rnd(i, 104) * 6.28, (rnd(i, 105) - 0.5) * 0.1));
      m.compose(new THREE.Vector3(o.x, o.y - 0.02 * o.h, o.z), q, new THREE.Vector3(o.h * o.s, o.h, o.h * o.s));
      daun.setMatrixAt(i, m);
      batang.setMatrixAt(i, m);
      c.set(WARNA_HUTAN[jenis][0]).lerp(new THREE.Color(WARNA_HUTAN[jenis][1]), rnd(i, 106));
      if (salju) c.lerp(new THREE.Color("#e8f0f6"), 0.35 + 0.4 * rnd(i, 107));
      daun.setColorAt(i, c);
    });
    for (const x of [daun, batang]) {
      x.castShadow = true;
      x.receiveShadow = true;
      x.frustumCulled = false;
    }
    return [daun, batang];
  }, [jenis, tempat, salju, dekat]);
  return <>{isi.map((x, i) => <primitive key={i} object={x} />)}</>;
};
/** bongkah batu tak beraturan (tepi sungai, kaki tebing, dasar laut) */
export const BatuLepas: React.FC<{ tempat: { x: number; y: number; z: number; s: number }[]; warna?: string }> = ({ tempat, warna = "#857c70" }) => {
  const isi = useMemo(() => {
    const g = new THREE.IcosahedronGeometry(1, 4);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i));
      const k = 0.72 + 0.5 * fbm2(v.x * 1.3 + 5, v.y * 1.3 + v.z * 1.7, 61, 4);
      v.multiplyScalar(k);
      // bidang patah: potong rata di beberapa arah
      for (const [a, b, c, d] of [[0.8, 0.5, 0.2, 0.78], [-0.6, 0.6, 0.5, 0.74], [0.1, 0.95, -0.3, 0.7], [-0.3, 0.2, -0.93, 0.8]]) {
        const e = v.x * a + v.y * b + v.z * c - d;
        if (e > 0) v.add(new THREE.Vector3(-a * e, -b * e, -c * e));
      }
      p.setXYZ(i, v.x, v.y * 0.72, v.z);
    }
    g.computeVertexNormals();
    const im = new THREE.InstancedMesh(g, bahanNyata("granit", { color: warna, roughness: 0.92 }), tempat.length);
    const m = new THREE.Matrix4();
    tempat.forEach((o, i) => {
      m.compose(new THREE.Vector3(o.x, o.y + o.s * 0.2, o.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(i, 111) * 0.5, rnd(i, 112) * 6.28, rnd(i, 113) * 0.5)), new THREE.Vector3(o.s * (0.8 + 0.5 * rnd(i, 114)), o.s, o.s));
      im.setMatrixAt(i, m);
    });
    im.castShadow = true;
    im.receiveShadow = true;
    im.frustumCulled = false;
    return im;
  }, [tempat, warna]);
  return <primitive object={isi} />;
};
let kerucutApi: THREE.BufferGeometry | null = null;
/** kerucut gunung api beralur erosi dengan kawah cekung (jari-jari 1, tinggi 1; skalakan) */
export const geoGunungApi = () => {
  if (kerucutApi) return kerucutApi;
  const NA = 160;
  const NR = 70;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= NR; j++)
    for (let i = 0; i <= NA; i++) {
      const a = ((i % NA) / NA) * Math.PI * 2;
      const d = j / NR;
      const u = 1 - d;
      const alur = ridge2(Math.cos(a) * 3 + 5, Math.sin(a) * 3 + 5 + d * 0.8, 71, 4);
      const lereng = (q: number) => 0.4 * q + 0.6 * q ** 2.6;
      const y = (d < 0.12 ? lereng(0.88) - 0.16 * (1 - (d / 0.12) ** 2) : lereng(u) * (1 - 0.12 * alur * Math.sin(Math.PI * u))) - 0.02;
      const r = d * (1 + 0.06 * (alur - 0.5));
      pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
    }
  for (let j = 0; j < NR; j++)
    for (let i = 0; i < NA; i++) {
      const a = j * (NA + 1) + i;
      idx.push(a, a + 1, a + NA + 1, a + 1, a + NA + 2, a + NA + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return (kerucutApi = g);
};
/** satu gunung api; `nyala` 0..1 = danau lava di kawah */
export const GunungApi: React.FC<{ x: number; y: number; z: number; r: number; h: number; nyala?: number }> = ({ x, y, z, r, h, nyala = 0 }) => {
  const mat = useMemo(() => bahanMedan("vulkanik", { y0: y, y1: y + h, skala: 2.5 / Math.max(0.4, r / 2) }), [y, h, r]);
  return (
    <group position={[x, y, z]}>
      <mesh geometry={geoGunungApi()} material={mat} scale={[r, h, r]} castShadow receiveShadow />
      {nyala > 0 ? (
        <mesh position={[0, h * 0.655, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[r * 0.085, 24]} />
          <meshStandardMaterial color="#3a0a02" emissive="#ff5a14" emissiveIntensity={2.2 * nyala} />
        </mesh>
      ) : null}
    </group>
  );
};

// ------------------------------------------------------------------ bangunan
export const lepasIndex = (g: THREE.BufferGeometry) => {
  const o = g.index ? g.toNonIndexed() : g;
  for (const n of Object.keys(o.attributes)) if (n !== "position" && n !== "normal") o.deleteAttribute(n);
  return o;
};
/** menara pilon: dinding miring, ceruk tiang bendera, lis bulat + cornice melengkung, tepi & puncak gompal */
export const menaraPilon = (w: number, d: number, h: number, benih: number, gompal: number) => {
  const NX = 120;
  const ND = 24;
  const NY = 96;
  const kel = 2 * (NX + ND);
  const pos: number[] = [];
  const idx: number[] = [];
  const hC = h + 0.95;
  for (let j = 0; j <= NY; j++) {
    const y = (j / NY) * hC;
    const v = Math.min(1, y / h);
    let luar = -0.075 * y; // dinding miring ke dalam
    if (y > h - 0.32 && y <= h) luar += 0.16 * Math.sin(((y - (h - 0.32)) / 0.32) * Math.PI); // lis bulat
    if (y > h) luar = -0.075 * h + 0.5 * Math.pow((y - h) / 0.75, 1.8) * (y < h + 0.75 ? 1 : 0) + (y >= h + 0.75 ? 0.5 : 0); // cornice
    for (let i = 0; i < kel; i++) {
      let x: number;
      let z: number;
      const hw = w / 2;
      const hd = d / 2;
      if (i < NX) [x, z] = [-hw + (w * i) / NX, hd];
      else if (i < NX + ND) [x, z] = [hw, hd - (d * (i - NX)) / ND];
      else if (i < 2 * NX + ND) [x, z] = [hw - (w * (i - NX - ND)) / NX, -hd];
      else [x, z] = [-hw, -hd + (d * (i - 2 * NX - ND)) / ND];
      const kx = (hw + luar) / hw;
      const kz = (hd + luar * 0.8) / hd;
      let X = x * kx;
      let Z = z * kz;
      // dua ceruk tegak tempat tiang bendera (ciri pilon Luxor) + jendela kecil di atasnya
      if (i < NX && y > 0.5 && y < h * 0.8) for (const c of [-0.24, 0.2]) if (Math.abs(x / w - c) < 0.037) Z -= 0.55;
      if (i < NX && y > h * 0.84 && y < h * 0.9) for (const c of [-0.24, 0.2]) if (Math.abs(x / w - c) < 0.02) Z -= 0.4;
      // aus oleh cuaca
      const n = fbm2(X * 0.8 + benih, y * 0.8 + Z, 21, 4) - 0.5;
      const tepi = Math.pow(Math.max(Math.abs(x) / hw, 0), 18);
      X -= Math.sign(x) * tepi * Math.max(0, fbm2(y * 1.3, benih, 23, 3) - 0.42) * 0.9;
      Z += n * 0.09 * Math.sign(z || 1);
      const turun = Math.max(0, fbm2(X * 0.42 + benih * 3, 1.7, 29, 4) - 0.5 + gompal) * 2.6 * Math.pow(v, 20) * (y / hC);
      pos.push(X, y - turun, Z);
    }
  }
  for (let j = 0; j < NY; j++)
    for (let i = 0; i < kel; i++) {
      const a = j * kel + i;
      const b = j * kel + ((i + 1) % kel);
      idx.push(a, b, a + kel, b, b + kel, a + kel);
    }
  // tutup atas
  const pusat = pos.length / 3;
  pos.push(0, hC - 0.5, 0);
  for (let i = 0; i < kel; i++) idx.push(NY * kel + i, NY * kel + ((i + 1) % kel), pusat);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const o = g.toNonIndexed();
  o.computeVertexNormals();
  return o;
};
export const kotak = (w: number, h: number, d: number, x: number, y: number, z: number, lancip = 1) => {
  const g = new THREE.BoxGeometry(w, h, d, 6, 12, 6);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const u = p.getY(i) / h + 0.5;
    const k = 1 + (lancip - 1) * u;
    const n = (rnd(Math.round(p.getX(i) * 40 + p.getY(i) * 90 + p.getZ(i) * 170), 77) - 0.5) * 0.02;
    p.setX(i, p.getX(i) * k + n);
    p.setZ(i, p.getZ(i) * k + n);
  }
  g.translate(x, y + h / 2, z);
  const o = lepasIndex(g);
  o.computeVertexNormals();
  return o;
};
export const putaran = (profil: [number, number][], x: number, y: number, z: number, seg = 28, s = 1) => {
  const g = new THREE.LatheGeometry(profil.map(([r, h]) => new THREE.Vector2(r * s, h * s)), seg);
  g.translate(x, y, z);
  return lepasIndex(g);
};
/** tiang papirus kuncup tertutup: badan berombak, pinggang terikat, kepala menggembung */
export const TIANG: [number, number][] = [[0.62, 0], [0.62, 0.22], [0.42, 0.24], [0.52, 0.9], [0.5, 2.4], [0.43, 3.9], [0.4, 4.0], [0.45, 4.05], [0.4, 4.1], [0.45, 4.16], [0.4, 4.22], [0.6, 4.6], [0.55, 5.1], [0.42, 5.55], [0.42, 5.75], [0, 5.75]];
export const bola = (r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
  const g = new THREE.SphereGeometry(r, 24, 18);
  g.scale(sx, sy, sz);
  g.translate(x, y, z);
  return lepasIndex(g);
};
/** patung firaun duduk (bentuk umum: singgasana, tangan di paha, kain kepala, mahkota) */
export const patungDuduk = (x: number, z: number) => {
  const g = [
    kotak(2.0, 0.5, 2.6, 0, 0, 0.1),
    kotak(1.55, 1.55, 1.5, 0, 0.5, -0.35),
    kotak(1.5, 1.6, 0.35, 0, 2.0, -0.95),
    kotak(0.52, 1.55, 0.5, -0.36, 0.5, 0.72, 0.92),
    kotak(0.52, 1.55, 0.5, 0.36, 0.5, 0.72, 0.92),
    kotak(1.35, 0.5, 1.45, 0, 1.95, 0.25),
    kotak(1.05, 1.5, 0.72, 0, 2.3, -0.4, 1.28),
    bola(0.34, -0.72, 3.6, -0.4, 0.9, 1, 1),
    bola(0.34, 0.72, 3.6, -0.4, 0.9, 1, 1),
    kotak(0.34, 1.35, 0.42, -0.74, 2.35, -0.32),
    kotak(0.34, 1.35, 0.42, 0.74, 2.35, -0.32),
    kotak(0.3, 0.26, 1.2, -0.42, 2.42, 0.35),
    kotak(0.3, 0.26, 1.2, 0.42, 2.42, 0.35),
    bola(0.4, 0, 4.22, -0.28, 0.88, 1.1, 0.95),
    kotak(1.02, 0.95, 0.5, 0, 3.72, -0.45, 0.62),
    putaran([[0.4, 0], [0.46, 0.35], [0.36, 0.85], [0.17, 1.2], [0.14, 1.34], [0, 1.4]], 0, 4.5, -0.32, 20),
    kotak(0.14, 0.4, 0.14, 0, 3.6, 0.02),
  ];
  const m = mergeGeometries(g)!;
  m.translate(x, 0, z);
  return m;
};
/** kuil Mesir kuno ala Luxor: dua menara pilon, gerbang, obelisk, patung duduk, barisan tiang (lebar ±45, tinggi ±10,5 satuan) */
export const KuilMesir: React.FC<{ posisi: [number, number, number]; putar?: number }> = ({ posisi, putar = 0 }) => {
  const { mat, matGelap, matObelisk, matPatung } = useMemo(
    () => ({
      mat: bahanNyata("batu-pasir", { color: "#c9b192" }, { relief: reliefKuil() }),
      matObelisk: bahanNyata("granit", { color: "#b58a76", roughness: 0.6 }, { relief: reliefKuil() }),
      matPatung: bahanNyata("granit", { color: "#8f8880", roughness: 0.65 }),
      matGelap: new THREE.MeshStandardMaterial({ color: "#1d150f", roughness: 1 }),
    }),
    [],
  );
  const geo = useMemo(() => {
    const L = 7.55;
    const kiri = menaraPilon(11.2, 3.2, 9.4, 3, -0.02);
    kiri.translate(-L, 0, 0);
    const kanan = menaraPilon(11.2, 3.2, 9.4, 11, 0.07);
    kanan.translate(L, 0, 0);
    const bagian = [kiri, kanan];
    // gerbang: dua kusen + ambang + cornice (lebih rendah dari menara)
    bagian.push(kotak(1.0, 6.2, 2.6, -1.9, 0, 0.1), kotak(1.0, 6.2, 2.6, 1.9, 0, 0.1), kotak(4.9, 1.0, 2.7, 0, 6.2, 0.1), kotak(5.2, 0.35, 3.0, 0, 7.2, 0.1, 1.06));
    // halaman dalam: tiang papirus terlihat lewat gerbang dan di belakang menara
    for (let r = 0; r < 7; r++)
      for (const s of [-1, 1]) {
        bagian.push(putaran(TIANG, s * 1.35, 0, -4.5 - r * 1.8, 24, 0.9));
        if (r % 2 === 0) bagian.push(kotak(0.95, 0.6, 3.9, s * 1.35, 5.15, -5.4 - r * 1.8));
      }
    for (let c = 0; c < 7; c++) bagian.push(putaran(TIANG, 15.2 + c * 1.9, 0, -9, 24, 1), putaran(TIANG, -15.6 - c * 1.9, 0, -9, 24, 1));
    bagian.push(kotak(13.5, 0.8, 1.2, 20.9, 5.75, -9), kotak(13.5, 0.8, 1.2, -21.3, 5.75, -9));
    // pelataran + anak tangga + reruntuhan balok
    bagian.push(kotak(34, 0.35, 9, 0, -0.3, 1.5), kotak(5, 0.16, 6, 0, 0.02, 3.2));
    for (let i = 0; i < 16; i++) {
      const x = -13 + i * 1.75 + rnd(i, 81);
      if (Math.abs(x) < 3.4) continue;
      const b = kotak(0.5 + 0.7 * rnd(i, 82), 0.3 + 0.35 * rnd(i, 83), 0.5 + 0.4 * rnd(i, 84), 0, 0, 0);
      b.rotateY(rnd(i, 85) * 3);
      b.translate(x, 0.02, 5.6 + rnd(i, 86) * 1.6);
      bagian.push(b);
    }
    const batu = mergeGeometries(bagian)!;
    // obelisk granit: alas + badan lancip + piramidion
    const ob = mergeGeometries([kotak(1.7, 0.55, 1.7, 0, 0, 0), kotak(1.3, 0.5, 1.3, 0, 0.55, 0), kotak(0.92, 8.35, 0.92, 0, 1.05, 0, 0.66), kotak(0.62, 0.75, 0.62, 0, 9.4, 0, 0.02)])!;
    const patung = mergeGeometries([patungDuduk(-2.75, 3.5), patungDuduk(2.75, 3.5)])!;
    return { batu, patung, ob, lubang: new THREE.BoxGeometry(2.9, 6.2, 0.3) };
  }, []);
  return (
    <group position={posisi} rotation={[0, putar, 0]}>
      <mesh geometry={geo.batu} material={mat} position={[0, 0.3, 0]} castShadow receiveShadow />
      <mesh geometry={geo.lubang} material={matGelap} position={[0, 3.4, -18]} />
      <mesh geometry={geo.patung} material={matPatung} position={[0, 0.3, 0]} castShadow receiveShadow />
      {/* obelisk di kiri gerbang (pucuknya dibidik momen "dekat") */}
      <mesh geometry={geo.ob} material={matObelisk} position={[-4.9, 0.3, 4.85]} castShadow receiveShadow />
    </group>
  );
};
