/**
 * Manekin kayu — KARAKTER UTAMA channel (disetujui pemilik 2026-12-13, menggantikan Renderpeople).
 * Ruas kayu kaku + sendi bola bersekrup, tangan dayung tanpa jari. Digerakkan data gerak manusia nyata (mocap CMU, actor.tsx:
 * clipFrame/fitReach/reach) dengan FK sendiri: setiap ruas diletakkan di antara dua sendi, jadi tidak ada kulit yang bisa
 * terpelintir. Logika: kontak terkunci, telapak rata di lantai, tak menembus lantai, punggung tangan untuk sentuh.
 * Ruang: titik lantai Place (x,z) & yaw; karakter menghadap +z, kiri = +x. Tinggi ±1,78 m.
 */
import React, { useEffect, useMemo } from "react";
import { useCurrentFrame } from "remotion";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { ActorDims, Frame } from "./actor.tsx";
import { ik2 } from "./human.tsx";
import { canvasTex, fbm, rnd } from "./look.ts";
import { qaLive } from "./gerak/qa.ts";
import type { V3 } from "./stage.tsx";

/** ukuran tubuh manekin (dipakai juga oleh clipFrame agar kunci kontak cocok persis dengan FK di sini) */
export const MANNEQUIN: ActorDims = {
  thigh: 0.43,
  shin: 0.42,
  ankleH: 0.075,
  upper: 0.29,
  fore: 0.26,
  hand: 0.17,
  hipHalf: 0.095,
  hipDown: 0.05,
  spine: 0.44,
  spineUp: 0.12,
  shoulderUp: 0.5,
  shoulderHalf: 0.19,
  foot: 0.2,
  palmH: 0.022,
};

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Y = v3(0, 1, 0);

// ------------------------------------------------------------------ material kayu & logam
const woodTex = () =>
  canvasTex("mannequin-wood", 512, (ctx, s) => {
    const img = ctx.createImageData(s, s);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const k = (y * s + x) * 4;
        const warp = fbm(x / 160, y / 60, 4.2, 3) * 2.2;
        const ring = 0.5 + 0.5 * Math.sin(x / 11 + warp);
        const fine = (fbm(x / 2.5, y / 40, 9.3, 2) - 0.5) * 0.18 + (rnd(x * 911 + y, 3) - 0.5) * 0.05;
        const v = 0.86 + 0.07 * ring + fine * 0.6;
        img.data[k] = Math.min(255, 228 * v);
        img.data[k + 1] = Math.min(255, 172 * v);
        img.data[k + 2] = Math.min(255, 112 * v);
        img.data[k + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
  });
const useMats = () =>
  useMemo(() => {
    const t = woodTex();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return {
      wood: new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.48, clearcoat: 0.18, clearcoatRoughness: 0.45 }),
      joint: new THREE.MeshPhysicalMaterial({ map: t, color: "#d8bd98", roughness: 0.5, clearcoat: 0.12, clearcoatRoughness: 0.5 }),
      metal: new THREE.MeshStandardMaterial({ color: "#b9bcc0", metalness: 1, roughness: 0.32 }),
      slot: new THREE.MeshStandardMaterial({ color: "#3a3a3c", metalness: 0.6, roughness: 0.5 }),
    };
  }, []);

const gc = new Map<string, THREE.BufferGeometry>();
const G = (k: string, f: () => THREE.BufferGeometry) => {
  let g = gc.get(k);
  if (!g) {
    g = f();
    gc.set(k, g);
  }
  return g;
};
/** ruas meruncing (sumbu +y, panjang 1, pangkal di y=0) */
const limbGeo = (r0: number, r1: number) =>
  G(`limb${r0}|${r1}`, () => {
    const pts: THREE.Vector2[] = [];
    const n = 14;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const r = r0 + (r1 - r0) * u;
      const rr = r * (0.86 + 0.18 * Math.sin(Math.PI * u)); // menggembung di tengah, ujung tertutup sendi bola
      pts.push(new THREE.Vector2(Math.max(0.002, rr), u));
    }
    return new THREE.LatheGeometry(pts, 28);
  });
const sph = (r: number) => G(`s${r}`, () => new THREE.SphereGeometry(r, 28, 20));
const rbox = (w: number, h: number, d: number, r: number) => G(`rb${w}|${h}|${d}|${r}`, () => new RoundedBoxGeometry(w, h, d, 4, r));
const cyl = (r: number, h: number) => G(`c${r}|${h}`, () => new THREE.CylinderGeometry(r, r, h, 20));

/** ruas di antara dua titik */
const Seg: React.FC<{ a: THREE.Vector3; b: THREE.Vector3; r0: number; r1: number; m: THREE.Material }> = ({ a, b, r0, r1, m }) => {
  const d = b.clone().sub(a);
  const len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(Y, d.normalize());
  return <mesh geometry={limbGeo(r0, r1)} material={m} position={a} quaternion={q} scale={[1, len, 1]} castShadow receiveShadow />;
};
/** sendi bola + sekrup logam menghadap ke samping (sumbu `side`) */
const Joint: React.FC<{ p: THREE.Vector3; r: number; side: THREE.Vector3; mats: ReturnType<typeof useMats> }> = ({ p, r, side, mats }) => {
  const q = new THREE.Quaternion().setFromUnitVectors(Y, side.clone().normalize());
  return (
    <group position={p}>
      <mesh geometry={sph(r)} material={mats.joint} castShadow />
      {[1, -1].map((s) => (
        <group key={s} quaternion={q}>
          <mesh geometry={cyl(r * 0.32, 0.004)} material={mats.metal} position={[0, s * r * 0.97, 0]} />
          <mesh geometry={rbox(r * 0.42, 0.0025, r * 0.07, 0.0005)} material={mats.slot} position={[0, s * (r * 0.97 + 0.002), 0]} />
        </group>
      ))}
    </group>
  );
};
/** benda berorientasi basis (x, y, z) di titik p */
const basisQ = (x: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
const ortho = (dir: THREE.Vector3, ref: THREE.Vector3) => {
  const y = dir.clone().normalize();
  let z = ref.clone().sub(y.clone().multiplyScalar(ref.dot(y)));
  if (z.lengthSq() < 1e-6) z = Math.abs(y.x) < 0.9 ? v3(1, 0, 0) : v3(0, 0, 1);
  z.normalize();
  const x = v3().crossVectors(y, z).normalize();
  return { x, y, z };
};

/** hasil FK manekin (ruang karakter) — juga dipakai adegan untuk menempel benda / membidik kamera */
export type ManPose = ReturnType<typeof solveMannequin>;
export const solveMannequin = (f: Frame, d: ActorDims = MANNEQUIN) => {
  const L = f.L.clone().normalize();
  const U = f.U.clone().normalize();
  const torso = f.torso.clone().normalize();
  const Lt = L.clone().sub(torso.clone().multiplyScalar(L.dot(torso))).normalize();
  if (f.chestYaw) Lt.applyAxisAngle(torso, f.chestYaw).normalize();
  const fwd = v3().crossVectors(Lt, torso).normalize();
  const P = f.P.clone();
  const base = P.clone().addScaledVector(U, d.spineUp);
  const neck = base.clone().addScaledVector(torso, d.spine);
  const headDir = f.head.clone().normalize();
  const headC = neck.clone().addScaledVector(f.neck.clone().normalize(), 0.09).addScaledVector(headDir, 0.13);
  const side = { l: 1, r: -1 } as const;
  const arms = {} as Record<"l" | "r", { sh: THREE.Vector3; el: THREE.Vector3; wr: THREE.Vector3; hand: THREE.Vector3; palm: THREE.Vector3 }>;
  for (const s of ["l", "r"] as const) {
    const sd = side[s];
    const arm = s === "l" ? f.l : f.r;
    const sh = base.clone().addScaledVector(torso, d.shoulderUp - d.spineUp).addScaledVector(Lt, sd * d.shoulderHalf);
    let el = sh.clone().addScaledVector(arm.upper, d.upper);
    let wr = el.clone().addScaledVector(arm.fore, d.fore);
    let tgt: THREE.Vector3 | null = null;
    let w = 0;
    let palm = arm.palm ? arm.palm.clone().normalize() : null;
    let hand = arm.hand.clone().normalize();
    if (arm.ear > 0) {
      // telinga dari kepala; dayung menekan benda ke telinga, telapak menghadap kepala
      tgt = headC.clone().addScaledVector(Lt, sd * 0.13).addScaledVector(torso, -0.07).addScaledVector(fwd, 0.03);
      w = arm.ear;
      hand = hand.lerp(torso.clone().multiplyScalar(0.9).addScaledVector(fwd, 0.3), w).normalize();
      palm = Lt.clone().multiplyScalar(-sd);
    } else if (arm.target && arm.w > 0) {
      tgt = arm.target.clone();
      w = arm.w;
    }
    const solve = (t: THREE.Vector3, k: number) => {
      const pole = arm.pole.clone().normalize();
      const e2 = ik2(sh, t, d.upper, d.fore, pole);
      const w2 = e2.clone().add(t.clone().sub(e2).normalize().multiplyScalar(d.fore));
      el = el.clone().lerp(e2, k);
      wr = el.clone().add(wr.clone().lerp(w2, k).sub(el).normalize().multiplyScalar(d.fore));
    };
    if (tgt && w > 0) solve(tgt, w);
    // lantai: pergelangan tak boleh di bawah ketebalan dayung
    if (wr.y < d.palmH) solve(v3(wr.x, d.palmH, wr.z), 1);
    // dayung dekat lantai: rata menghadap lantai
    const near = 1 - Math.min(1, Math.max(0, (wr.y - 0.05) / 0.15));
    if (near > 0) {
      const flat = v3(hand.x, 0, hand.z);
      if (flat.lengthSq() < 1e-4) flat.copy(fwd);
      hand = hand.lerp(flat.normalize(), near).normalize();
      palm = (palm ?? v3(0, -1, 0)).lerp(v3(0, -1, 0), near).normalize();
    }
    if (!palm) palm = Lt.clone().multiplyScalar(-sd); // telapak menghadap ke tengah badan
    arms[s] = { sh, el, wr, hand, palm };
  }
  const legs = {} as Record<"l" | "r", { hip: THREE.Vector3; kn: THREE.Vector3; an: THREE.Vector3; foot: THREE.Vector3 }>;
  for (const s of ["l", "r"] as const) {
    const sd = side[s];
    const leg = s === "l" ? f.lLeg : f.rLeg;
    const hip = P.clone().addScaledVector(L, sd * d.hipHalf).addScaledVector(U, -d.hipDown);
    let th = leg.thigh.clone().normalize();
    if (leg.knee && leg.kw > 0) th = th.lerp(leg.knee.clone().sub(hip).normalize(), leg.kw).normalize();
    const kn = hip.clone().addScaledVector(th, d.thigh);
    if (kn.y < 0.055) kn.y = 0.055;
    let sh = leg.shin.clone().normalize();
    const an0 = kn.clone().addScaledVector(sh, d.shin);
    if (an0.y < 0.045) {
      sh = an0.setY(0.045).sub(kn).normalize();
    }
    const an = kn.clone().addScaledVector(sh, d.shin);
    let foot = leg.foot.clone().normalize();
    const toe = an.clone().addScaledVector(foot, d.foot * 0.8);
    if (toe.y < 0.02) foot = toe.setY(0.02).sub(an).normalize();
    legs[s] = { hip, kn, an, foot };
  }
  return { P, L, U, torso, Lt, fwd, base, neck, headC, headDir, arms, legs };
};

/** manekin kayu di Place; `frame(d)` biasanya clipFrame/fitReach dengan MANNEQUIN */
export const Mannequin: React.FC<{ at: { x: number; z: number; yaw: number; ground?: number }; frame: Frame; held?: { side: "l" | "r"; node: React.ReactNode }[] }> = ({ at, frame, held = [] }) => {
  const mats = useMats();
  const p = solveMannequin(frame);
  // program D: pemeriksa tembus & kepala/leher per frame → konsol "[QA]" (dibaca still/render), gambar tidak berubah
  const fNo = useCurrentFrame();
  useEffect(() => {
    const m = qaLive(frame);
    if (m.length) console.warn(`[QA] f${fNo} manekin ${m.join("; ")}`);
  }, [fNo]); // eslint-disable-line react-hooks/exhaustive-deps
  const chestQ = basisQ(p.Lt, p.torso, p.fwd);
  const pelvisF = v3().crossVectors(p.L, p.U).normalize();
  const pelvisQ = basisQ(p.L, p.U, pelvisF);
  const hd = ortho(p.headDir, p.fwd);
  const mid = (a: THREE.Vector3, b: THREE.Vector3, k = 0.5) => a.clone().lerp(b, k);
  return (
    <group position={[at.x, at.ground ?? 0, at.z]} rotation={[0, at.yaw, 0]}>
      {/* panggul & pinggang */}
      <mesh geometry={rbox(0.25, 0.16, 0.17, 0.055)} material={mats.wood} position={p.P.clone().addScaledVector(p.U, -0.01)} quaternion={pelvisQ} castShadow receiveShadow />
      <Joint p={mid(p.P, p.base, 0.85)} r={0.06} side={p.L} mats={mats} />
      {/* dada meruncing ke pinggang */}
      <group position={p.base.clone().addScaledVector(p.torso, 0.03)} quaternion={chestQ}>
        <mesh geometry={rbox(0.2, 0.17, 0.15, 0.05)} material={mats.wood} position={[0, 0.1, 0]} castShadow />
        <mesh geometry={rbox(0.3, 0.2, 0.17, 0.06)} material={mats.wood} position={[0, 0.27, 0]} castShadow />
      </group>
      {/* leher & kepala telur */}
      <Seg a={p.neck.clone().addScaledVector(p.torso, -0.04)} b={p.headC.clone().addScaledVector(p.headDir, -0.1)} r0={0.034} r1={0.03} m={mats.joint} />
      <mesh geometry={sph(0.1)} material={mats.wood} position={p.headC} quaternion={basisQ(hd.x, hd.y, hd.z)} scale={[0.95, 1.38, 1.05]} castShadow />
      {(["l", "r"] as const).map((s) => {
        const a = p.arms[s];
        const lg = p.legs[s];
        const handQ = (() => {
          const o = ortho(a.hand, a.palm);
          return basisQ(o.x, o.y, o.z);
        })();
        const sideAx = p.Lt;
        return (
          <group key={s}>
            <Joint p={a.sh} r={0.05} side={sideAx} mats={mats} />
            <Seg a={a.sh} b={a.el} r0={0.04} r1={0.034} m={mats.wood} />
            <Joint p={a.el} r={0.034} side={sideAx} mats={mats} />
            <Seg a={a.el} b={a.wr} r0={0.032} r1={0.026} m={mats.wood} />
            <Joint p={a.wr} r={0.025} side={sideAx} mats={mats} />
            {/* dayung tangan: pipih, sisi telapak = +z basis */}
            <group position={a.wr} quaternion={handQ}>
              <mesh geometry={rbox(0.075, 0.15, 0.03, 0.014)} material={mats.wood} position={[0, 0.085, 0]} castShadow />
              <mesh geometry={rbox(0.026, 0.06, 0.024, 0.011)} material={mats.wood} position={[(s === "l" ? -1 : 1) * 0.045, 0.045, 0.006]} rotation={[0, 0, (s === "l" ? 1 : -1) * 0.45]} castShadow />
              {held
                .filter((h) => h.side === s)
                .map((h, i) => (
                  <group key={i} position={[0, 0.085, 0.024]}>
                    {h.node}
                  </group>
                ))}
            </group>
            <Joint p={lg.hip} r={0.06} side={p.L} mats={mats} />
            <Seg a={lg.hip} b={lg.kn} r0={0.062} r1={0.046} m={mats.wood} />
            <Joint p={lg.kn} r={0.048} side={p.L} mats={mats} />
            <Seg a={lg.kn} b={lg.an} r0={0.044} r1={0.03} m={mats.wood} />
            <Joint p={lg.an} r={0.032} side={p.L} mats={mats} />
            <group position={lg.an} quaternion={(() => {
              const o = ortho(lg.foot, Y);
              return basisQ(o.x, o.y, o.z);
            })()}>
              <mesh geometry={sph(0.05)} material={mats.wood} position={[0, 0.08, -0.02]} scale={[0.9, 2.1, 0.75]} castShadow />
            </group>
          </group>
        );
      })}
    </group>
  );
};

/** titik lokal → dunia untuk Place */
export const manToWorld = (p: THREE.Vector3, at: { x: number; z: number; yaw: number }): V3 => {
  const c = Math.cos(at.yaw);
  const s = Math.sin(at.yaw);
  return [at.x + p.x * c + p.z * s, p.y, at.z - p.x * s + p.z * c];
};
