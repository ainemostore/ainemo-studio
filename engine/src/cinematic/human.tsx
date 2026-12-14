/**
 * Karakter manusia nyata dari model rigged (Sketchfab CC BY, mis. Renderpeople), digerakkan dengan `Pose` yang sama
 * dengan manekin (`car.tsx`). Retarget berbasis ARAH: kerangka acuan manekin dihitung FK, lalu tiap tulang model diputar
 * agar arah ruasnya (sendi → sendi anak) sama dengan arah ruas acuan. Tidak bergantung pada sumbu lokal tulang rig.
 *
 *   <Human src={HUMANS.eric} pose={SEATED} position={DRIVER_HIP} rotation={[0, Math.PI / 2, 0]} />
 *
 * Titik asal = panggul (sama dengan Dummy), menghadap +z, tinggi badan `height` meter.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { SEATED, type Pose } from "./car.tsx";
import { useGltf } from "./model.tsx";
import type { V3 } from "./stage.tsx";

/** model manusia Renderpeople — FILE MODELNYA SUDAH DIHAPUS (2026-12-15); adegan lama yang memakainya tidak bisa dirender ulang */
export const HUMANS = {
  eric: "assets/models/skf-a46bc9f67aaa415bb4f3241eef900e7f/scene.gltf",
  nathan: "assets/models/skf-143a2b1ea5eb4385ae90a73657aca3bc/scene.gltf",
  carla: "assets/models/skf-acf520f450d14dd799f98a6fede3edf5/scene.gltf",
} as const;

// ------------------------------------------------------------------ kerangka acuan (FK identik dengan Dummy)
type Ref = { root: THREE.Object3D; j: Record<string, THREE.Object3D> };
const node = (parent: THREE.Object3D, name: string, pos: V3 = [0, 0, 0]) => {
  const o = new THREE.Object3D();
  o.name = name;
  o.position.set(...pos);
  parent.add(o);
  return o;
};
const makeRef = (): Ref => {
  const root = new THREE.Object3D();
  const j: Record<string, THREE.Object3D> = {};
  j.pelvis = node(root, "pelvis");
  j.spine = node(root, "spine", [0, 0.08, 0]);
  j.chest = node(j.spine, "chest", [0, 0.42, 0]);
  j.neck = node(j.spine, "neck", [0, 0.5, 0]);
  j.head = node(j.spine, "head", [0, 0.55, 0]);
  j.headTop = node(j.head, "headTop", [0, 0.22, 0.02]);
  for (const [s, sd] of [["l", 1], ["r", -1]] as const) {
    j[`${s}Shoulder`] = node(j.spine, `${s}Shoulder`, [0.215 * sd, 0.43, 0]);
    j[`${s}Elbow`] = node(j[`${s}Shoulder`], `${s}Elbow`, [0, -0.3, 0]);
    j[`${s}Wrist`] = node(j[`${s}Elbow`], `${s}Wrist`, [0, -0.26, 0]);
    j[`${s}HandTip`] = node(j[`${s}Wrist`], `${s}HandTip`, [0, -0.1, 0.01]);
    j[`${s}Hip`] = node(root, `${s}Hip`, [0.1 * sd, -0.03, 0]);
    j[`${s}Knee`] = node(j[`${s}Hip`], `${s}Knee`, [0, -0.43, 0]);
    j[`${s}Ankle`] = node(j[`${s}Knee`], `${s}Ankle`, [0, -0.42, 0]);
    j[`${s}Toe`] = node(j[`${s}Ankle`], `${s}Toe`, [0, -0.05, 0.16]);
  }
  return { root, j };
};
const poseRef = (r: Ref, p: Pose) => {
  r.j.spine.rotation.set(p.spine, p.twist, 0);
  r.j.head.rotation.set(p.head[0], p.head[1], 0);
  for (const s of ["l", "r"] as const) {
    const a = s === "l" ? p.lArm : p.rArm;
    const g = s === "l" ? p.lLeg : p.rLeg;
    r.j[`${s}Shoulder`].rotation.set(a[0], a[1], a[2]);
    r.j[`${s}Elbow`].rotation.set(a[3], 0, 0);
    r.j[`${s}Hip`].rotation.set(g[0], g[1], g[2]);
    r.j[`${s}Knee`].rotation.set(g[3], 0, 0);
  }
  r.root.updateMatrixWorld(true);
};
const wpos = (o: THREE.Object3D) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);

// ------------------------------------------------------------------ peta tulang rig → ruas acuan
/**
 * Ruas rig → ruas acuan: [tulang, tulang tujuan arah, sendi acuan dari, sendi acuan ke].
 * Nama dasar rig Renderpeople/UE (akhiran angka glTF dibuang): hip, spine_01..03, neck, head, upperarm_l, lowerarm_l…
 */
const SEGS: [string, string, string, string][] = [
  ["spine_01", "neck", "spine", "neck"],
  ["neck", "head", "neck", "head"],
  ["head", "head_end", "head", "headTop"],
];
for (const s of ["l", "r"] as const)
  SEGS.push(
    [`upperarm_${s}`, `lowerarm_${s}`, `${s}Shoulder`, `${s}Elbow`],
    [`lowerarm_${s}`, `hand_${s}`, `${s}Elbow`, `${s}Wrist`],
    [`hand_${s}`, `middle_01_${s}`, `${s}Wrist`, `${s}HandTip`],
    [`upperleg_${s}`, `lowerleg_${s}`, `${s}Hip`, `${s}Knee`],
    [`lowerleg_${s}`, `foot_${s}`, `${s}Knee`, `${s}Ankle`],
    [`foot_${s}`, `ball_${s}`, `${s}Ankle`, `${s}Toe`],
  );
/** nama dasar tulang: akhiran angka glTF dibuang, awalan rig (mis. "rp_nathan_..._") dibuang bila berakhiran nama tulang dikenal */
const KNOWN = [...new Set(["hip", ...SEGS.flatMap(([a, b]) => [a, b])])].sort((a, b) => b.length - a.length);
const base = (n: string) => {
  const s = n.replace(/_\d+$/, "").toLowerCase();
  for (const k of KNOWN) if (s === k || s.endsWith(`_${k}`)) return k;
  return s;
};

/** ukuran tubuh model (meter, setelah skala `height`) — dipakai resep gerak (`motion.ts`) agar tangan/lutut menapak tepat */
export type Dims = {
  thigh: number;
  shin: number;
  ankleH: number;
  upper: number;
  fore: number;
  hand: number;
  hipHalf: number;
  hipDown: number;
  spine: number;
  shoulderUp: number;
  shoulderHalf: number;
  standH: number;
};
export type ArmSpec = { wrist: V3; pole: V3; hand: V3; twist?: number };
export type LegSpec = { thigh: V3; shin: V3; foot: V3 };
/**
 * Pose tubuh berbasis sasaran (ruang induk `Human`, satuan meter): panggul + arah ruas tubuh/kaki + sasaran IK pergelangan.
 * `pelvisPitch` memiringkan panggul ke depan, `headTwist` menoleh (rad, + = ke kiri karakter).
 */
export type BodySpec = {
  pelvis: V3;
  yaw: number;
  pelvisPitch: number;
  torso: V3;
  neck: V3;
  head: V3;
  headTwist?: number;
  l: ArmSpec;
  r: ArmSpec;
  lLeg: LegSpec;
  rLeg: LegSpec;
};

type Rig = {
  root: THREE.Object3D;
  segs: { b: THREE.Bone; key: string; from: string; to: string; rest: THREE.Quaternion; childLocal: THREE.Vector3 }[];
  hip: THREE.Bone;
  hipRest: THREE.Quaternion;
  dims: Dims;
  scale: number;
  offset: THREE.Vector3;
  flip: boolean;
  ref: Ref;
};

const buildRig = (scene: THREE.Object3D, height: number): Rig => {
  const root = cloneSkinned(scene);
  root.updateMatrixWorld(true);
  const bones = new Map<string, THREE.Bone>();
  root.traverse((o) => {
    if ((o as THREE.Bone).isBone) bones.set(base(o.name), o as THREE.Bone);
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
    }
  });
  const need = (n: string) => {
    const b = bones.get(n);
    if (!b) throw new Error(`Human: tulang "${n}" tidak ada di rig (${[...bones.keys()].slice(0, 40).join(", ")})`);
    return b;
  };
  const hips = need("hip");
  const segs: Rig["segs"] = SEGS.map(([bn, cn, from, to]) => {
    const b = need(bn);
    const c = need(cn);
    const childLocal = b.worldToLocal(new THREE.Vector3().setFromMatrixPosition(c.matrixWorld));
    return { b, key: bn, from, to, rest: b.quaternion.clone(), childLocal };
  });
  const depth = (o: THREE.Object3D) => {
    let d = 0;
    for (let q = o.parent; q; q = q.parent) d++;
    return d;
  };
  segs.sort((x, y) => depth(x.b) - depth(y.b));
  const box = new THREE.Box3().setFromObject(root);
  const h = box.max.y - box.min.y || 1;
  // hadap model: lengan kiri (_l) di +x bila menghadap +z
  const rootInv = root.matrixWorld.clone().invert();
  const lx = new THREE.Vector3().setFromMatrixPosition(need("upperarm_l").matrixWorld).applyMatrix4(rootInv).x;
  const hipW = new THREE.Vector3().setFromMatrixPosition(hips.matrixWorld).applyMatrix4(rootInv);
  const sc = height / h;
  const P = (n: string) => new THREE.Vector3().setFromMatrixPosition(need(n).matrixWorld).applyMatrix4(rootInv);
  const D = (a: string, b: string) => P(a).distanceTo(P(b)) * sc;
  const hipP = P("hip");
  const ul = P("upperleg_l");
  const ua = P("upperarm_l");
  const thigh = D("upperleg_l", "lowerleg_l");
  const shin = D("lowerleg_l", "foot_l");
  const ankleH = Math.max(0.05, (P("foot_l").y - box.min.y) * sc);
  const hipDown = (hipP.y - ul.y) * sc;
  const dims: Dims = {
    thigh,
    shin,
    ankleH,
    upper: D("upperarm_l", "lowerarm_l"),
    fore: D("lowerarm_l", "hand_l"),
    hand: D("hand_l", "middle_01_l"),
    hipHalf: Math.abs(ul.x - hipP.x) * sc,
    hipDown,
    spine: D("spine_01", "neck"),
    shoulderUp: (ua.y - hipP.y) * sc,
    shoulderHalf: Math.abs(ua.x - hipP.x) * sc,
    standH: thigh + shin + ankleH + hipDown,
  };
  const offset = hipW.multiplyScalar(-1);
  root.position.add(offset);
  root.updateMatrixWorld(true);
  return { root, segs, scale: sc, offset: root.position.clone(), flip: lx < 0, ref: makeRef(), hip: hips, hipRest: hips.quaternion.clone(), dims };
};

const qA = new THREE.Quaternion();
const qB = new THREE.Quaternion();
const vA = new THREE.Vector3();
const vB = new THREE.Vector3();

/** terapkan pose acuan ke rig (dalam ruang akar model; arah acuan dipetakan lewat skala seragam → arah sama) */
const applyPose = (rig: Rig, pose: Pose) => {
  poseRef(rig.ref, pose);
  for (const s of rig.segs) s.b.quaternion.copy(s.rest);
  rig.root.updateMatrixWorld(true);
  const rootInv = qB.copy(rig.root.getWorldQuaternion(new THREE.Quaternion())).invert();
  for (const s of rig.segs) {
    const parent = s.b.parent as THREE.Object3D;
    parent.updateWorldMatrix(true, false);
    s.b.updateWorldMatrix(false, false);
    // arah ruas sekarang (ruang akar model)
    const bw = s.b.getWorldQuaternion(new THREE.Quaternion());
    const cur = vA.copy(s.childLocal).applyQuaternion(bw).applyQuaternion(rootInv).normalize();
    // arah acuan
    const want = vB.copy(wpos(rig.ref.j[s.to])).sub(wpos(rig.ref.j[s.from])).normalize();
    // model asli menghadap -z: arah acuan diputar 180° ke ruang asli model (grup induk memutarnya kembali)
    if (rig.flip) want.set(-want.x, want.y, -want.z);
    const delta = qA.setFromUnitVectors(cur, want);
    // delta dalam ruang akar → ruang dunia: rootQ * delta * rootQ^-1
    const rootQ = rig.root.getWorldQuaternion(new THREE.Quaternion());
    const dW = rootQ.clone().multiply(delta).multiply(rootQ.clone().invert());
    const newW = dW.multiply(bw);
    const pW = parent.getWorldQuaternion(new THREE.Quaternion());
    s.b.quaternion.copy(pW.invert().multiply(newW));
    s.b.updateWorldMatrix(false, true);
  }
};

/** manusia nyata berpose. Titik asal = panggul, menghadap +z. */
export const Human: React.FC<{
  src: string;
  pose?: Pose;
  /** pose berbasis sasaran (IK) dari motion.ts — bila diisi, `pose`/`position`/`rotation` diabaikan */
  body?: (d: Dims) => BodySpec;
  /** benda di tangan kiri/kanan (mode `body`): diletakkan di sasaran pergelangan, sumbu +y = arah jari */
  lHand?: React.ReactNode;
  rHand?: React.ReactNode;
  height?: number;
  position?: V3;
  rotation?: V3;
  scale?: number;
  tint?: string;
}> = ({
  src,
  pose = SEATED,
  body,
  lHand,
  rHand,
  height = 1.75,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
}) => {
  const gltf = useGltf(src);
  const rig = useMemo(() => (gltf ? buildRig(gltf.scene, height) : null), [gltf, height]);
  if (!rig) return null;
  if (body) {
    const spec = body(rig.dims);
    const held = (a: ArmSpec, node: React.ReactNode) => {
      if (!node) return null;
      const dir = new THREE.Vector3(...a.hand).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      const p = new THREE.Vector3(...a.wrist).addScaledVector(dir, rig.dims.hand * 0.55);
      return (
        <group position={p} quaternion={q}>
          {node}
        </group>
      );
    };
    return (
      <>
        <group position={spec.pelvis} rotation={[0, spec.yaw, 0]}>
          <group scale={rig.scale} rotation={[0, rig.flip ? Math.PI : 0, 0]}>
            <BodyApplier rig={rig} spec={spec} />
          </group>
        </group>
        {held(spec.l, lHand)}
        {held(spec.r, rHand)}
      </>
    );
  }
  // rig dipasang di dalam grup ber-skala; pose diterapkan setelah grup terpasang (urutan dunia benar)
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <group scale={rig.scale} rotation={[0, rig.flip ? Math.PI : 0, 0]}>
        <PoseApplier rig={rig} pose={pose} />
      </group>
    </group>
  );
};
const PoseApplier: React.FC<{ rig: Rig; pose: Pose }> = ({ rig, pose }) => {
  applyPose(rig, pose);
  return <primitive object={rig.root} position={rig.offset} />;
};

const REF_SHARED = makeRef();
/** posisi sendi acuan (mis. "rWrist") untuk pose tertentu, dalam ruang lokal karakter (panggul = 0, menghadap +z) */
export const refJoint = (pose: Pose, joint: string): V3 => {
  poseRef(REF_SHARED, pose);
  const v = wpos(REF_SHARED.j[joint]);
  return [v.x, v.y, v.z];
};

// ------------------------------------------------------------------ pose berbasis sasaran (IK) — lihat motion.ts
const Y_AXIS = new THREE.Vector3(0, 1, 0);
/** IK dua ruas: titik siku/lutut dari pangkal a ke sasaran t (panjang l1, l2), ditekuk ke arah `pole` */
export const ik2 = (a: THREE.Vector3, t: THREE.Vector3, l1: number, l2: number, pole: THREE.Vector3) => {
  const d = t.clone().sub(a);
  const dist = THREE.MathUtils.clamp(d.length(), Math.abs(l1 - l2) + 1e-4, l1 + l2 - 1e-4);
  const dir = d.lengthSq() > 1e-10 ? d.normalize() : new THREE.Vector3(0, -1, 0);
  const x = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const pp = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir)));
  if (pp.lengthSq() < 1e-8) pp.set(0, 0, -1);
  pp.normalize();
  return a.clone().add(dir.multiplyScalar(x)).add(pp.multiplyScalar(h));
};

const applyBody = (rig: Rig, spec: BodySpec) => {
  const R = new THREE.Quaternion().setFromAxisAngle(Y_AXIS, -spec.yaw);
  const pel = new THREE.Vector3(...spec.pelvis);
  const toInner = (v: THREE.Vector3) => {
    v.divideScalar(rig.scale);
    if (rig.flip) v.set(-v.x, v.y, -v.z);
    return v;
  };
  const pos = (p: V3) => toInner(new THREE.Vector3(...p).sub(pel).applyQuaternion(R));
  const dir = (d: V3) => toInner(new THREE.Vector3(...d).normalize().applyQuaternion(R)).normalize();
  for (const s of rig.segs) s.b.quaternion.copy(s.rest);
  rig.hip.quaternion.copy(rig.hipRest);
  rig.root.updateMatrixWorld(true);
  const parent = rig.root.parent;
  if (parent) parent.updateWorldMatrix(true, false);
  const innerInv = parent ? parent.matrixWorld.clone().invert() : new THREE.Matrix4();
  const bpos = (b: THREE.Object3D) => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld).applyMatrix4(innerInv);
  const rootQ = rig.root.getWorldQuaternion(new THREE.Quaternion());
  const rootQi = rootQ.clone().invert();
  // panggul miring ke depan (sumbu x karakter)
  {
    const axis = new THREE.Vector3(rig.flip ? -1 : 1, 0, 0);
    const qP = new THREE.Quaternion().setFromAxisAngle(axis, spec.pelvisPitch);
    const dW = rootQ.clone().multiply(qP).multiply(rootQi);
    const hw = rig.hip.getWorldQuaternion(new THREE.Quaternion());
    const pW = (rig.hip.parent as THREE.Object3D).getWorldQuaternion(new THREE.Quaternion());
    rig.hip.quaternion.copy(pW.invert().multiply(dW.multiply(hw)));
    rig.hip.updateWorldMatrix(false, true);
  }
  const d = rig.dims;
  const tgt: Record<string, THREE.Vector3> = {};
  for (const s of rig.segs) {
    const parentB = s.b.parent as THREE.Object3D;
    parentB.updateWorldMatrix(true, false);
    s.b.updateWorldMatrix(false, false);
    const side = s.key.endsWith("_r") ? "r" : "l";
    const arm = side === "l" ? spec.l : spec.r;
    const leg = side === "l" ? spec.lLeg : spec.rLeg;
    let want: THREE.Vector3;
    let twist = 0;
    const k = s.key.replace(/_[lr]$/, "");
    if (s.key === "spine_01") want = dir(spec.torso);
    else if (s.key === "neck") want = dir(spec.neck);
    else if (s.key === "head") {
      want = dir(spec.head);
      twist = spec.headTwist ?? 0;
    } else if (k === "upperarm") {
      const a = bpos(s.b);
      const t = pos(arm.wrist);
      tgt[side] = t;
      const mid = ik2(a, t, d.upper / rig.scale, d.fore / rig.scale, dir(arm.pole));
      want = mid.sub(a);
    } else if (k === "lowerarm") want = tgt[side].clone().sub(bpos(s.b));
    else if (k === "hand") {
      want = dir(arm.hand);
      twist = arm.twist ?? 0;
    } else if (k === "upperleg") want = dir(leg.thigh);
    else if (k === "lowerleg") want = dir(leg.shin);
    else if (k === "foot") want = dir(leg.foot);
    else continue;
    want.normalize();
    const bw = s.b.getWorldQuaternion(new THREE.Quaternion());
    const cur = new THREE.Vector3().copy(s.childLocal).applyQuaternion(bw).applyQuaternion(rootQi).normalize();
    const delta = new THREE.Quaternion().setFromUnitVectors(cur, want);
    const dW = rootQ.clone().multiply(delta).multiply(rootQi);
    let newW = dW.multiply(bw);
    if (twist) {
      const ax = want.clone().applyQuaternion(rootQ).normalize();
      newW = new THREE.Quaternion().setFromAxisAngle(ax, rig.flip ? -twist : twist).multiply(newW);
    }
    const pW = parentB.getWorldQuaternion(new THREE.Quaternion());
    s.b.quaternion.copy(pW.invert().multiply(newW));
    s.b.updateWorldMatrix(false, true);
  }
};
const BodyApplier: React.FC<{ rig: Rig; spec: BodySpec }> = ({ rig, spec }) => {
  applyBody(rig, spec);
  return <primitive object={rig.root} position={rig.offset} />;
};
