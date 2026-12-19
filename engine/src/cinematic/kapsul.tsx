/**
 * Karakter kartun 3D kapsul — KARAKTER TAMBAHAN channel (disetujui pemilik 2026-12-16).
 * Manekin kayu tetap HANYA untuk karakter utama; semua tokoh lain (ibu-ibu, bapak-bapak, warga, penjual, pejabat, dll.)
 * memakai komponen ini. Gaya: kepala bola warna kulit + wajah kartun, badan & tungkai kapsul membulat berbalut satu warna
 * pakaian, tangan bulat tanpa jari, shading lembut tanpa tekstur rumit. Tanpa papan nama bertulisan (aturan logo + subtitle).
 *
 * Rangka & gerak = rangka manekin (`solveMannequin` + `MANNEQUIN`), jadi seluruh pustaka gerak yang sudah di-ACC
 * (walkGait, standFrame, pointAt, sitDown, liftBox, pushPull, …) langsung bisa dipakai tanpa gerak baru.
 *
 *   <Kapsul at={{ x, z, yaw }} frame={walkGait(t)} jenis="bapak" />
 *   <Kapsul at={...} frame={standFrame()} jenis="ibu" rambut="kerudung" baju="#7a3b5c" />
 *   <Kapsul at={...} frame={walkGait(t)} jenis="cowok" />   <Kapsul ... jenis="cewek" rambut="panjang" | "kerudung" />
 */
import React, { useEffect, useMemo } from "react";
import { useCurrentFrame } from "remotion";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Frame } from "./actor.tsx";
import { qaLive } from "./gerak/qa.ts";
import { solveMannequin } from "./manekin.tsx";

/** bapak/ibu = dewasa paruh baya; cowok/cewek = anak muda ±24 tahun (disetujui pemilik 2026-12-16) */
export type JenisKapsul = "bapak" | "ibu" | "cowok" | "cewek";
const PEREMPUAN = (j: JenisKapsul) => j === "ibu" || j === "cewek";
const MUDA = (j: JenisKapsul) => j === "cowok" || j === "cewek";
export type KapsulProps = {
  at: { x: number; z: number; yaw: number; ground?: number };
  frame: Frame;
  jenis?: JenisKapsul;
  /** warna pakaian (terusan bapak / daster ibu / kaos anak muda) */
  baju?: string;
  /** warna celana; bawaan = warna baju (terusan) */
  celana?: string;
  kulit?: string;
  /** ibu: sanggul | kerudung · cewek: panjang | kerudung · cowok: jambul (bawaan) | crop (gaya tokoh utama) */
  rambut?: "sanggul" | "panjang" | "kerudung" | "jambul" | "crop";
  /** lengan baju; bawaan: pendek untuk cowok/cewek (kaos), panjang untuk bapak/ibu */
  lengan?: "pendek" | "panjang";
  /** warna rambut (bawaan hitam kecokelatan) */
  warnaRambut?: string;
  /** warna sepatu (bawaan: sneakers putih untuk anak muda, gelap untuk bapak/ibu) */
  sepatu?: string;
  /** warna kerudung */
  kerudung?: string;
  /** perut buncit 0..1 (bawaan bapak 1, ibu 0.4) */
  perut?: number;
  held?: { side: "l" | "r"; node: React.ReactNode }[];
};

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Y = v3(0, 1, 0);

const gc = new Map<string, THREE.BufferGeometry>();
const G = (k: string, f: () => THREE.BufferGeometry) => {
  let g = gc.get(k);
  if (!g) {
    g = f();
    gc.set(k, g);
  }
  return g;
};
const sph = (r: number) => G(`ks${r}`, () => new THREE.SphereGeometry(r, 36, 26));
const cap = (r: number, len: number) => G(`kc${r}|${len}`, () => new THREE.CapsuleGeometry(r, Math.max(0.001, len), 10, 24));
const rbox = (w: number, h: number, d: number, r: number) => G(`kb${w}|${h}|${d}|${r}`, () => new RoundedBoxGeometry(w, h, d, 4, r));
/** tudung bola (rambut pendek): setengah atas bola */
const capHair = (r: number, k: number) => G(`kh${r}|${k}`, () => new THREE.SphereGeometry(r, 36, 20, 0, Math.PI * 2, 0, Math.PI * k));
/** badan satu potong (sumbu +y dari pinggul ke leher, panjang 1): pinggul → perut → pinggang → dada → bahu membulat */
const torsoGeo = (rHip: number, rBelly: number, rChest: number) =>
  G(`kt${rHip}|${rBelly}|${rChest}`, () => {
    const pts: THREE.Vector2[] = [];
    const n = 28;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      // profil halus: pinggul (u .1) → perut (u .35) → dada (u .72) → bahu ditutup bulat (u 1)
      const base = u < 0.35 ? rHip + (rBelly - rHip) * Math.sin(((u / 0.35) * Math.PI) / 2) : u < 0.72 ? rBelly + (rChest - rBelly) * (0.5 - 0.5 * Math.cos(((u - 0.35) / 0.37) * Math.PI)) : rChest;
      const bot = u < 0.1 ? Math.sqrt(Math.max(0, 1 - Math.pow(1 - u / 0.1, 2))) : 1;
      const top = u > 0.82 ? Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.82) / 0.18, 2))) : 1;
      pts.push(new THREE.Vector2(Math.max(0.002, base * Math.min(bot, top) * (u > 0.82 ? 1 : 1)), u));
    }
    return new THREE.LatheGeometry(pts, 40);
  });
/** cangkang kerudung: bola tanpa bukaan oval di depan (wajah) */
const kerudungGeo = (r: number) =>
  G(`kk${r}`, () => {
    const g = new THREE.SphereGeometry(r, 160, 120);
    const pos = g.getAttribute("position");
    const idx = g.getIndex()!;
    const keep: number[] = [];
    const open = (i: number) => {
      const x = pos.getX(i) / r;
      const y = pos.getY(i) / r;
      const z = pos.getZ(i) / r;
      return z > 0.35 && (x / 0.62) ** 2 + ((y + 0.06) / 0.72) ** 2 < 1;
    };
    for (let t = 0; t < idx.count; t += 3) {
      const a = idx.getX(t);
      const b = idx.getX(t + 1);
      const c = idx.getX(t + 2);
      if (!(open(a) && open(b) && open(c))) keep.push(a, b, c);
    }
    g.setIndex(keep);
    return g;
  });
/** rok/daster melebar (sumbu +y, pangkal atas di y=0, menjuntai ke −y) */
const skirtGeo = (r0: number, r1: number, h: number) =>
  G(`kr${r0}|${r1}|${h}`, () => {
    const pts: THREE.Vector2[] = [];
    const n = 12;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      pts.push(new THREE.Vector2(r0 + (r1 - r0) * Math.pow(u, 0.8) + 0.012 * Math.sin(Math.PI * u), -h * u));
    }
    pts.push(new THREE.Vector2(r1 - 0.02, -h - 0.012));
    pts.reverse(); // urutan bawah → atas agar normal menghadap keluar
    return new THREE.LatheGeometry(pts, 36);
  });

const basisQ = (x: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
const ortho = (dir: THREE.Vector3, ref: THREE.Vector3) => {
  const y = dir.clone().normalize();
  let z = ref.clone().sub(y.clone().multiplyScalar(ref.dot(y)));
  if (z.lengthSq() < 1e-6) z = Math.abs(y.x) < 0.9 ? v3(1, 0, 0) : v3(0, 0, 1);
  z.normalize();
  const x = v3().crossVectors(y, z).normalize();
  return { x, y, z };
};

const useMats = (baju: string, celana: string, kulit: string, kerudung: string, jenis: JenisKapsul, rambut: string, sepatu: string) =>
  useMemo(
    () => ({
      baju: new THREE.MeshStandardMaterial({ color: baju, roughness: 0.72 }),
      celana: new THREE.MeshStandardMaterial({ color: celana, roughness: 0.74 }),
      kulit: new THREE.MeshPhysicalMaterial({ color: kulit, roughness: 0.5, sheen: 0.3, sheenColor: new THREE.Color("#ffd9c0") }),
      rambut: new THREE.MeshStandardMaterial({ color: rambut, roughness: 0.55 }),
      kerudung: new THREE.MeshStandardMaterial({ color: kerudung, roughness: 0.8 }),
      putih: new THREE.MeshStandardMaterial({ color: "#f7f5f0", roughness: 0.35 }),
      hitam: new THREE.MeshStandardMaterial({ color: "#16120f", roughness: 0.3 }),
      alis: new THREE.MeshStandardMaterial({ color: "#2a1d15", roughness: 0.7 }),
      bibir: new THREE.MeshStandardMaterial({ color: PEREMPUAN(jenis) ? "#b4474f" : "#7a3b33", roughness: 0.5 }),
      rongga: new THREE.MeshStandardMaterial({ color: "#3a1414", roughness: 0.8 }),
      sepatu: new THREE.MeshStandardMaterial({ color: sepatu, roughness: 0.55 }),
      sol: new THREE.MeshStandardMaterial({ color: sepatu === "#f1efea" ? "#f4f2ee" : "#141416", roughness: 0.6 }),
      // fade samping: rambut cukur sangat tipis = campuran warna rambut & kulit
      fade: new THREE.MeshStandardMaterial({ color: new THREE.Color(rambut).lerp(new THREE.Color(kulit), 0.22), roughness: 0.9 }),
    }),
    [baju, celana, kulit, kerudung, jenis, rambut, sepatu],
  );

/** kapsul di antara dua titik */
const Cap: React.FC<{ a: THREE.Vector3; b: THREE.Vector3; r: number; m: THREE.Material }> = ({ a, b, r, m }) => {
  const d = b.clone().sub(a);
  const len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(Y, d.normalize());
  return <mesh geometry={cap(r, Math.round(len * 100) / 100)} material={m} position={a.clone().lerp(b, 0.5)} quaternion={q} castShadow receiveShadow />;
};

/** wajah kartun di ruang kepala (x = kiri, y = atas, z = depan; jari-jari kepala R). Fitur ditempel di permukaan bola. */
const Wajah: React.FC<{ R: number; jenis: JenisKapsul; mats: ReturnType<typeof useMats>; mulut?: number }> = ({ R, jenis, mats, mulut = 0 }) => {
  // titik permukaan bola pada (x, y) (satuan R) + dorongan keluar d (satuan R)
  const on = (x: number, y: number, d = 0): [number, number, number] => {
    const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
    const k = 1 + d;
    return [x * R * k, y * R * k, z * R * k];
  };
  const tilt = (x: number, y: number) => {
    const n = new THREE.Vector3(...on(x, y)).normalize();
    return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
  };
  const bapak = jenis === "bapak";
  const pr = PEREMPUAN(jenis);
  const muda = MUDA(jenis);
  return (
    <group>
      {[1, -1].map((s) => (
        <group key={s}>
          {/* mata putih + pupil sedikit ke tengah */}
          <mesh geometry={sph(R * 0.19)} material={mats.putih} position={on(s * 0.3, 0.1, -0.02)} quaternion={tilt(s * 0.3, 0.1)} scale={[1, 1.18, 0.42]} />
          <mesh geometry={sph(R * 0.1)} material={mats.hitam} position={on(s * 0.27, 0.08, 0.06)} quaternion={tilt(s * 0.27, 0.08)} scale={[1, 1.12, 0.45]} />
          {/* alis tebal */}
          <group position={on(s * 0.31, bapak ? 0.36 : 0.34, 0.03)} quaternion={tilt(s * 0.31, 0.36)}>
            <mesh geometry={rbox(R * (muda ? 0.3 : 0.34), R * (bapak ? 0.1 : pr ? 0.05 : 0.075), R * 0.07, R * (bapak ? 0.035 : 0.022))} material={mats.alis} rotation={[0, 0, s * (bapak ? -0.18 : pr ? 0.12 : -0.05)]} />
          </group>
          {/* pipi kemerahan halus (ibu) */}
          {/* bulu mata (cewek) */}
          {jenis === "cewek" ? (
            <group position={on(s * 0.42, 0.2, 0.0)} quaternion={tilt(s * 0.42, 0.2)}>
              <mesh geometry={rbox(R * 0.1, R * 0.035, R * 0.04, R * 0.015)} material={mats.hitam} rotation={[0, 0, s * 0.6]} />
            </group>
          ) : null}
          {pr ? <mesh geometry={sph(R * 0.12)} material={mats.bibir} position={on(s * 0.47, -0.15, -0.04)} quaternion={tilt(s * 0.47, -0.15)} scale={[1, 0.6, 0.22]} /> : null}
        </group>
      ))}
      {/* hidung bulat */}
      <mesh geometry={sph(R * 0.15)} material={mats.kulit} position={on(0, -0.08, 0.06)} scale={[0.95, 0.85, 0.85]} />
      {/* kumis tebal menyatu (bapak) */}
      {bapak ? (
        <group position={on(0, -0.3, 0.02)} quaternion={tilt(0, -0.3)}>
          {[1, -1].map((s) => (
            <mesh key={s} geometry={sph(R * 0.17)} material={mats.alis} position={[s * R * 0.16, -R * 0.02, 0]} rotation={[0, 0, s * 0.3]} scale={[1.35, 0.52, 0.5]} />
          ))}
        </group>
      ) : null}
      {/* mulut */}
      <group position={on(0, bapak ? -0.5 : -0.42, 0)} quaternion={tilt(0, bapak ? -0.5 : -0.42)}>
        <mesh geometry={rbox(R * (bapak ? 0.22 : muda ? 0.22 : 0.26), R * 0.055, R * 0.06, R * 0.025)} material={mats.bibir} rotation={[0, 0, 0]} scale={[1 - 0.25 * mulut, 1 + 1.6 * mulut, 1]} />
        {/* rongga mulut terbuka (suap/kunyah/minum): oval gelap di balik bibir */}
        {mulut > 0.02 ? <mesh geometry={sph(R * 0.1)} material={mats.rongga} position={[0, 0, -R * 0.012]} scale={[1.05 - 0.2 * mulut, 0.22 + 0.75 * mulut, 0.35]} /> : null}
      </group>
    </group>
  );
};

/** cangkang fade: hanya samping & belakang kepala (garis depan di belakang pelipis, bawah sampai tengkuk) */
const fadeGeo = (r: number) =>
  G(`kf${r}`, () => {
    const g = new THREE.SphereGeometry(r, 240, 180);
    const pos = g.getAttribute("position");
    const idx = g.getIndex()!;
    const keep: number[] = [];
    const ok = (i: number) => {
      const y = pos.getY(i) / r;
      const z = pos.getZ(i) / r;
      // garis bawah halus: tengkuk (y −0,5) naik ke atas telinga (y ±0) menuju depan
      const k = Math.min(1, Math.max(0, (z + 0.45) / 0.7));
      if (y < -0.5 + 0.55 * k * k) return false;
      // garis depan miring halus: di belakang pelipis bawah, maju ke pelipis atas
      if (z > 0.32 + 0.28 * Math.max(0, y)) return false;
      return true;
    };
    for (let t = 0; t < idx.count; t += 3) {
      const a = idx.getX(t);
      const b = idx.getX(t + 1);
      const c = idx.getX(t + 2);
      if (ok(a) && ok(b) && ok(c)) keep.push(a, b, c);
    }
    g.setIndex(keep);
    return g;
  });
/**
 * Rambut "textured crop" + skin fade (gaya rambut tokoh utama, mengikuti foto rujukan pemilik 2026-12-16):
 * samping & belakang dicukur tipis (fade, kulit kepala samar terlihat, makin tipis ke bawah), atas lebih panjang dan
 * bertekstur, poni pendek jatuh ke depan sedikit di atas dahi; garis rambut depan rapi.
 */
const RambutCrop: React.FC<{ R: number; mats: ReturnType<typeof useMats> }> = ({ R, mats }) => {
  // tekstur atas: tonjolan kecil deterministik (bukan acak) agar tiap frame sama
  const bumps: [number, number, number, number][] = [
    [-0.42, 0.9, 0.28, 0.2],
    [-0.12, 0.98, 0.38, 0.22],
    [0.2, 0.96, 0.32, 0.21],
    [0.45, 0.88, 0.18, 0.19],
    [-0.3, 1.0, -0.05, 0.22],
    [0.05, 1.05, 0.05, 0.23],
    [0.35, 0.98, -0.12, 0.2],
    [-0.15, 0.95, -0.38, 0.2],
    [0.18, 0.92, -0.45, 0.19],
  ];
  // poni pendek bertekstur di depan (ujung sedikit turun ke dahi, agak tidak rata)
  const fringe: [number, number, number, number][] = [
    [-0.4, 0.7, 0.68, -0.3],
    [-0.2, 0.76, 0.74, 0.15],
    [0.02, 0.73, 0.78, -0.1],
    [0.22, 0.77, 0.72, 0.22],
    [0.4, 0.7, 0.66, -0.15],
    [-0.1, 0.86, 0.6, 0.3],
    [0.14, 0.88, 0.58, -0.25],
  ];
  return (
    <group>
      {/* fade: lapisan tipis samping & belakang, garis depan naik (dahi terbuka) */}
      <mesh geometry={fadeGeo(R * 1.012)} material={mats.fade} />
      {/* massa rambut atas: lebih tebal, sedikit lebih sempit dari kepala (samping tetap tipis) */}
      <mesh geometry={sph(R * 0.98)} material={mats.rambut} position={[0, R * 0.68, -R * 0.08]} scale={[0.86, 0.52, 0.98]} castShadow />
      {bumps.map(([x, y, z, r], i) => (
        <mesh key={`b${i}`} geometry={sph(R * r)} material={mats.rambut} position={[x * R, y * R, z * R]} scale={[1.05, 0.75, 1.05]} castShadow />
      ))}
      {fringe.map(([x, y, z, rz], i) => (
        <mesh key={`f${i}`} geometry={sph(R * 0.2)} material={mats.rambut} position={[x * R, y * R, z * R]} rotation={[-0.35, 0, rz]} scale={[0.95, 0.5, 1.1]} castShadow />
      ))}
    </group>
  );
};

/** karakter tambahan kartun kapsul di Place (rangka = manekin, gerak = pustaka gerak yang sudah di-ACC) */
const BAWAAN: Record<JenisKapsul, { baju: string; celana?: string; sepatu: string; rambut: string }> = {
  bapak: { baju: "#24304f", sepatu: "#2b2522", rambut: "#1b1714" },
  ibu: { baju: "#9a4a63", sepatu: "#2b2522", rambut: "#241a16" },
  // anak muda ±24 th: kaos + jeans / kulot, sneakers putih
  cowok: { baju: "#56664a", celana: "#3a5683", sepatu: "#f1efea", rambut: "#1c1612" },
  cewek: { baju: "#e7c9cf", celana: "#cdb89a", sepatu: "#f1efea", rambut: "#3a2418" },
};
export const Kapsul: React.FC<KapsulProps> = ({ at, frame, jenis = "bapak", baju, celana, kulit = "#e8b48c", rambut, kerudung = "#3d6f73", perut, lengan, warnaRambut, sepatu, held = [] }) => {
  const d = BAWAAN[jenis];
  const bj = baju ?? d.baju;
  const mats = useMats(bj, celana ?? d.celana ?? bj, kulit, kerudung, jenis, warnaRambut ?? d.rambut, sepatu ?? d.sepatu);
  const muda = MUDA(jenis);
  const pr = PEREMPUAN(jenis);
  const gaya = rambut ?? (jenis === "cewek" ? "panjang" : "sanggul");
  const kerudungOn = pr && gaya === "kerudung";
  const pendek = (lengan ?? (muda ? "pendek" : "panjang")) === "pendek";
  const p = solveMannequin(frame);
  const fNo = useCurrentFrame();
  useEffect(() => {
    const m = qaLive(frame);
    if (m.length) console.warn(`[QA] f${fNo} kapsul ${m.join("; ")}`);
  }, [fNo]); // eslint-disable-line react-hooks/exhaustive-deps

  const buncit = perut ?? (jenis === "bapak" ? 1 : 0);
  const ibu = jenis === "ibu";
  const chestQ = basisQ(p.Lt, p.torso, p.fwd);
  const pelvisF = v3().crossVectors(p.L, p.U).normalize();
  const pelvisQ = basisQ(p.L, p.U, pelvisF);
  const hd = ortho(p.headDir, p.fwd);
  const headQ = basisQ(hd.x, hd.y, hd.z);
  const R = 0.15; // kepala besar khas kartun
  const headC = p.headC.clone().addScaledVector(p.headDir, 0.02);
  const torsoLen = p.neck.distanceTo(p.base);
  const rArm = pr ? 0.05 : muda ? 0.055 : 0.06;
  const rLeg = pr ? (muda ? 0.062 : 0.066) : muda ? 0.068 : 0.075;
  return (
    <group position={[at.x, at.ground ?? 0, at.z]} rotation={[0, at.yaw, 0]}>
      {/* panggul (tertutup badan/daster) */}
      <mesh geometry={sph(0.15)} material={mats.celana} position={p.P.clone().addScaledVector(p.U, -0.01)} quaternion={pelvisQ} scale={muda ? [0.92, 0.7, 0.78] : [1.08, 0.8, 0.9]} castShadow receiveShadow />
      {/* badan satu potong dari pinggul sampai bahu: perut membulat menyatu, tanpa tumpukan */}
      <group position={p.base.clone().addScaledVector(p.torso, muda ? -0.19 : -0.2)} quaternion={chestQ}>
        <mesh geometry={muda ? torsoGeo(0.15, pr ? 0.138 : 0.15, pr ? 0.15 : 0.172) : torsoGeo(0.165, (ibu ? 0.175 : 0.18) + 0.045 * buncit, ibu ? 0.17 : 0.18)} material={mats.baju} scale={[muda ? (pr ? 1.02 : 1.1) : ibu ? 1.06 : 1.1, torsoLen + (muda ? 0.24 : 0.25), muda ? 0.8 : 0.86 + 0.1 * buncit]} castShadow receiveShadow />
              </group>
      {/* daster ibu: rok melebar dari pinggang */}
      {ibu ? (
        <mesh geometry={skirtGeo(0.175, 0.27, 0.68)} material={mats.baju} position={p.P.clone().addScaledVector(p.U, 0.04)} quaternion={pelvisQ} castShadow receiveShadow />
      ) : null}
      {/* leher pendek */}
      <Cap a={p.neck.clone().addScaledVector(p.torso, -0.05)} b={headC.clone().addScaledVector(p.headDir, -0.1)} r={0.05} m={mats.kulit} />
      {/* kepala + wajah + rambut/kerudung */}
      <group position={headC} quaternion={headQ}>
        <mesh geometry={sph(R)} material={mats.kulit} scale={[1, 1.05, 0.98]} castShadow />
        {[1, -1].map((s) => (
          <mesh key={s} geometry={sph(R * 0.22)} material={mats.kulit} position={[s * R * 0.98, -R * 0.05, -R * 0.05]} scale={[0.5, 1, 0.8]} visible={!kerudungOn} />
        ))}
        {kerudungOn ? (
          <>
            {/* kerudung: cangkang kepala dengan bukaan wajah di depan + jubah kecil menutup leher & bahu */}
            <mesh geometry={kerudungGeo(R * 1.1)} material={mats.kerudung} castShadow />
            <mesh geometry={skirtGeo(R * 0.78, R * 1.75, R * 1.25)} material={mats.kerudung} position={[0, -R * 0.62, -R * 0.08]} castShadow />
            <Wajah R={R} jenis={jenis} mats={mats} mulut={frame.mulut ?? 0} />
          </>
        ) : (
          <>
            {jenis === "cewek" ? (
              <>
                {/* rambut panjang: tudung + poni samping + rambut belakang sampai punggung atas + helai pembingkai wajah */}
                <mesh geometry={capHair(R * 1.05, 0.52)} material={mats.rambut} position={[0, R * 0.05, -R * 0.04]} rotation={[-0.28, 0, 0]} castShadow />
                <mesh geometry={sph(R * 0.5)} material={mats.rambut} position={[R * 0.32, R * 0.62, R * 0.55]} rotation={[0.4, 0, -0.5]} scale={[1.2, 0.42, 0.6]} castShadow />
                <mesh geometry={cap(R * 0.82, R * 1.3)} material={mats.rambut} position={[0, -R * 0.55, -R * 0.42]} scale={[1.12, 1, 0.55]} castShadow />
                {[1, -1].map((s) => (
                  <mesh key={s} geometry={cap(R * 0.2, R * 1.25)} material={mats.rambut} position={[s * R * 0.86, -R * 0.55, R * 0.05]} rotation={[0.08, 0, s * 0.06]} castShadow />
                ))}
              </>
            ) : jenis === "cowok" && gaya === "crop" ? (
              <RambutCrop R={R} mats={mats} />
            ) : jenis === "cowok" ? (
              <>
                {/* rambut pendek rapi gaya anak muda: tipis di samping, jambul ke atas-depan */}
                <mesh geometry={capHair(R * 1.03, 0.42)} material={mats.rambut} position={[0, R * 0.08, -R * 0.07]} rotation={[-0.3, 0, 0]} castShadow />
                <mesh geometry={sph(R * 0.55)} material={mats.rambut} position={[-R * 0.08, R * 0.82, R * 0.3]} rotation={[0.35, 0, 0.15]} scale={[1.45, 0.5, 1.05]} castShadow />
              </>
            ) : ibu ? (
              <>
                <mesh geometry={capHair(R * 1.04, 0.5)} material={mats.rambut} position={[0, R * 0.06, -R * 0.06]} rotation={[-0.35, 0, 0]} castShadow />
                <mesh geometry={sph(R * 0.42)} material={mats.rambut} position={[0, R * 0.55, -R * 0.85]} castShadow />
              </>
            ) : (
              <mesh geometry={capHair(R * 1.03, 0.4)} material={mats.rambut} position={[0, R * 0.08, -R * 0.08]} rotation={[-0.3, 0, 0]} castShadow />
            )}
            <Wajah R={R} jenis={jenis} mats={mats} mulut={frame.mulut ?? 0} />
          </>
        )}
      </group>
      {(["l", "r"] as const).map((s) => {
        const a = p.arms[s];
        const lg = p.legs[s];
        const handQ = (() => {
          const o = ortho(a.hand, a.palm);
          return basisQ(o.x, o.y, o.z);
        })();
        const footQ = (() => {
          const o = ortho(lg.foot, Y);
          return basisQ(o.x, o.y, o.z);
        })();
        return (
          <group key={s}>
            {/* lengan berlengan baju sampai pergelangan */}
            <mesh geometry={sph(rArm * 1.25)} material={mats.baju} position={a.sh} castShadow />
            {pendek ? (
              <>
                {/* kaos lengan pendek: lengan baju sampai separuh lengan atas, sisanya kulit */}
                <Cap a={a.sh} b={a.sh.clone().lerp(a.el, 0.55)} r={rArm * 1.12} m={mats.baju} />
                <Cap a={a.sh.clone().lerp(a.el, 0.4)} b={a.el} r={rArm * 0.82} m={mats.kulit} />
                <mesh geometry={sph(rArm * 0.8)} material={mats.kulit} position={a.el} />
                <Cap a={a.el} b={a.wr} r={rArm * 0.74} m={mats.kulit} />
              </>
            ) : (
              <>
                <Cap a={a.sh} b={a.el} r={rArm} m={mats.baju} />
                <mesh geometry={sph(rArm * 0.98)} material={mats.baju} position={a.el} />
                <Cap a={a.el} b={a.wr} r={rArm * 0.92} m={mats.baju} />
              </>
            )}
            {/* tangan bulat tanpa jari */}
            <group position={a.wr} quaternion={handQ}>
              <mesh geometry={sph(0.058)} material={mats.kulit} position={[0, 0.055, 0]} scale={[0.92, 1.15, 0.7]} castShadow />
              <mesh geometry={sph(0.024)} material={mats.kulit} position={[(s === "l" ? -1 : 1) * 0.045, 0.04, 0.012]} scale={[1, 1.4, 1]} castShadow />
              {held
                .filter((h) => h.side === s)
                .map((h, i) => (
                  <group key={i} position={[0, 0.07, 0.03]}>
                    {h.node}
                  </group>
                ))}
            </group>
            {/* kaki: celana (bapak) / betis kulit di bawah daster (ibu) */}
            <Cap a={lg.hip} b={lg.kn} r={rLeg} m={mats.celana} />
            <mesh geometry={sph(rLeg * 0.97)} material={ibu ? mats.kulit : mats.celana} position={lg.kn} />
            {/* cewek: celana kulot melebar ke bawah */}
            <Cap a={lg.kn} b={lg.an.clone().addScaledVector(Y, jenis === "cewek" ? 0.02 : 0)} r={rLeg * (jenis === "cewek" ? 1.12 : 0.86)} m={ibu ? mats.kulit : mats.celana} />
            {/* sepatu/sandal bulat */}
            <group position={lg.an} quaternion={footQ}>
              <mesh geometry={sph(0.058)} material={mats.sepatu} position={[0, 0.075, -0.015]} scale={[1.05, 1.9, 0.72]} castShadow />
              {/* sol sneakers (anak muda) */}
              {muda ? <mesh geometry={sph(0.06)} material={mats.sol} position={[0, 0.075, -0.04]} scale={[1.1, 1.95, 0.3]} /> : null}
            </group>
          </group>
        );
      })}
    </group>
  );
};

/**
 * TOKOH UTAMA channel (keputusan pemilik 2026-12-16, menggantikan manekin kayu): cowok ±24 tahun, rambut textured crop
 * + fade warna hitam kecokelatan, kaos hitam lengan pendek, celana levis (denim biru), sepatu hitam.
 * Tampilan dikunci di sini agar sama di semua video; karakter tambahan memakai `Kapsul` dengan tampilan lain.
 */
export const TOKOH_UTAMA = { jenis: "cowok", rambut: "crop", warnaRambut: "#2e2119", baju: "#1b1b1d", celana: "#3f5f8f", sepatu: "#1a1a1c", lengan: "pendek" } as const;
export const TokohUtama: React.FC<Pick<KapsulProps, "at" | "frame" | "held">> = (p) => <Kapsul {...TOKOH_UTAMA} {...p} />;
