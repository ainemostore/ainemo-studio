/**
 * Actor — lapisan logika gerak manusia (2026-12-13, rencana utama pemilik): DASAR gerak dari rekaman manusia nyata
 * (mocap CMU, `mocap/cmu-clips.json`) + LOGIKA koreksi tubuh:
 *  • orientasi penuh tiap tulang (arah + puntiran), panggul & dada ikut basis rekaman
 *  • telapak DIUKUR dari tulang jari asli (bukan ditebak); puntiran dibagi lengan bawah ↔ tangan
 *  • kontak terkunci: tangan/lutut yang ditandai rekaman "di lantai" dikunci di titiknya, telapak rata menghadap lantai
 *  • pose jari (rata / rileks / genggam) — jari ditekuk ke arah telapak; benda di tangan menempel di telapak asli
 *  • sasaran khusus: telinga (dari tulang kepala asli) untuk telepon; sentuh dengan PUNGGUNG tangan
 *  • anti tembus: sasaran tangan didorong keluar dari kapsul badan; siku ditekuk keluar
 *  • QA: pelanggaran (telapak melayang/miring, tembus lantai/badan) dicatat `QA!` di log render
 * Ruang "karakter": titik lantai Place (x,z) & yaw, satuan meter, menghadap +z, kiri karakter = +x.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import CLIPS_JSON from "./mocap/cmu-clips.json";
import { useGltf } from "./model.tsx";
import type { V3 } from "./stage.tsx";

// ===================================================================================== data mocap
type ClipRaw = { id: string; fps: number; n: number; thigh: number; shin: number; hips: string; dirs: string; flags: string };
export type ClipName = "crawl" | "kneelReach" | "phone" | "phoneR";
type Clip = { fps: number; n: number; thigh: number; shin: number; hips: Float32Array; dirs: Float32Array; flags: Uint8Array; runs: [number, number][][] };
const SEGS = ["torso", "neck", "head", "lUpper", "lFore", "lHand", "rUpper", "rFore", "rHand", "lThigh", "lShin", "lFoot", "rThigh", "rShin", "rFoot"] as const;
type SegName = (typeof SEGS)[number];
const NV = 2 + SEGS.length; // vektor per frame: L, U, segmen
export const FLAG = { lHand: 0, rHand: 1, lKnee: 2, rKnee: 3, lToe: 4, rToe: 5 } as const;

const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const unOct = (a: number, b: number, out: Float32Array, o: number) => {
  let u = (a / 255) * 2 - 1;
  let w = (b / 255) * 2 - 1;
  const y = 1 - Math.abs(u) - Math.abs(w);
  if (y < 0) {
    const nu = (1 - Math.abs(w)) * Math.sign(u || 1);
    const nw = (1 - Math.abs(u)) * Math.sign(w || 1);
    u = nu;
    w = nw;
  }
  const l = Math.hypot(u, y, w) || 1;
  out[o] = u / l;
  out[o + 1] = y / l;
  out[o + 2] = w / l;
};
const clipCache = new Map<string, Clip>();
export const getClip = (name: ClipName): Clip => {
  const hit = clipCache.get(name);
  if (hit) return hit;
  const raw = (CLIPS_JSON as unknown as { clips: Record<string, ClipRaw> }).clips[name];
  if (!raw) throw new Error(`klip mocap tidak ada: ${name}`);
  const hb = b64(raw.hips);
  const h16 = new Int16Array(hb.buffer, hb.byteOffset, hb.byteLength / 2);
  const hips = Float32Array.from(h16, (v) => v / 1000);
  const db = b64(raw.dirs);
  const dirs = new Float32Array(raw.n * NV * 3);
  for (let i = 0; i < raw.n * NV; i++) unOct(db[i * 2], db[i * 2 + 1], dirs, i * 3);
  const flags = b64(raw.flags);
  // rentang kontak per bit (indeks frame awal..akhir)
  const runs: [number, number][][] = [];
  for (let bit = 0; bit < 6; bit++) {
    const r: [number, number][] = [];
    let s = -1;
    for (let i = 0; i <= raw.n; i++) {
      const on = i < raw.n && (flags[i] & (1 << bit)) !== 0;
      if (on && s < 0) s = i;
      if (!on && s >= 0) {
        if (i - s >= 3) r.push([s, i - 1]); // abaikan kontak < 0,15 dtk (derau)
        s = -1;
      }
    }
    runs.push(r);
  }
  const c: Clip = { fps: raw.fps, n: raw.n, thigh: raw.thigh, shin: raw.shin, hips, dirs, flags, runs };
  clipCache.set(name, c);
  return c;
};
export const clipDur = (name: ClipName) => {
  const c = getClip(name);
  return (c.n - 1) / c.fps;
};

// ===================================================================================== vektor kecil
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const lerpV = (a: THREE.Vector3, b: THREE.Vector3, k: number) => a.clone().lerp(b, k);
const nlerp = (a: THREE.Vector3, b: THREE.Vector3, k: number) => a.clone().lerp(b, k).normalize();
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const k = clamp01(x);
  return k * k * (3 - 2 * k);
};

// ===================================================================================== ukuran tubuh
export type ActorDims = {
  thigh: number;
  shin: number;
  ankleH: number;
  upper: number;
  fore: number;
  hand: number;
  hipHalf: number;
  hipDown: number;
  spine: number;
  spineUp: number;
  shoulderUp: number;
  shoulderHalf: number;
  foot: number;
  palmH: number;
};

// ===================================================================================== frame target
export type FingerPose = "flat" | "relaxed" | "grip" | "fist" | "touch";
const FINGER_CURL: Record<FingerPose, { f: [number, number, number]; thumb: [number, number, number] }> = {
  flat: { f: [0.0, 0.02, 0.02], thumb: [0.05, 0.05, 0.0] },
  relaxed: { f: [0.25, 0.35, 0.25], thumb: [0.15, 0.2, 0.1] },
  touch: { f: [0.06, 0.08, 0.05], thumb: [0.08, 0.06, 0.02] },
  grip: { f: [0.75, 0.95, 0.55], thumb: [0.45, 0.5, 0.35] },
  fist: { f: [1.25, 1.5, 1.0], thumb: [0.6, 0.7, 0.6] },
};
export type ArmT = {
  upper: THREE.Vector3;
  fore: THREE.Vector3;
  hand: THREE.Vector3;
  /** sasaran pergelangan (ruang karakter) & bobot */
  target?: THREE.Vector3;
  w: number;
  pole: THREE.Vector3;
  /** normal telapak yang diinginkan (ruang karakter); null = biarkan dari rekaman */
  palm: THREE.Vector3 | null;
  fingers: FingerPose;
  /** sasaran telinga (dihitung dari tulang kepala asli), bobot 0..1 */
  ear: number;
};
export type LegT = { thigh: THREE.Vector3; shin: THREE.Vector3; foot: THREE.Vector3; knee?: THREE.Vector3; kw: number };
export type Frame = {
  P: THREE.Vector3;
  L: THREE.Vector3;
  U: THREE.Vector3;
  torso: THREE.Vector3;
  neck: THREE.Vector3;
  head: THREE.Vector3;
  headYaw: number;
  /** putaran dada/bahu terhadap panggul (rad, sumbu tulang punggung) — opsional, dipakai siklus jalan */
  chestYaw?: number;
  l: ArmT;
  r: ArmT;
  lLeg: LegT;
  rLeg: LegT;
  /** ditandai untuk QA: kontak lantai yang wajib */
  floorHands: { l: boolean; r: boolean };
  /** bukaan mulut 0..1 (suap, kunyah, minum — perakit gerak 2026-12-19); kosong = tertutup */
  mulut?: number;
};

const sampleRaw = (c: Clip, t: number) => {
  const x = Math.min(c.n - 1, Math.max(0, t * c.fps));
  const i0 = Math.floor(x);
  const i1 = Math.min(c.n - 1, i0 + 1);
  const k = x - i0;
  const vec = (j: number) => {
    const a = (i0 * NV + j) * 3;
    const b = (i1 * NV + j) * 3;
    return v3(c.dirs[a], c.dirs[a + 1], c.dirs[a + 2]).lerp(v3(c.dirs[b], c.dirs[b + 1], c.dirs[b + 2]), k).normalize();
  };
  const hip = v3(c.hips[i0 * 3], c.hips[i0 * 3 + 1], c.hips[i0 * 3 + 2]).lerp(v3(c.hips[i1 * 3], c.hips[i1 * 3 + 1], c.hips[i1 * 3 + 2]), k);
  const seg = {} as Record<SegName, THREE.Vector3>;
  SEGS.forEach((s, j) => (seg[s] = vec(2 + j)));
  return { hip, L: vec(0), U: vec(1), seg, i: Math.round(x) };
};

/** perkiraan posisi sendi dari frame (ukuran tubuh model) — untuk menapak & mengunci kontak */
export const fkApprox = (f: Frame, d: ActorDims) => {
  const Lt = f.L.clone().sub(f.torso.clone().multiplyScalar(f.L.dot(f.torso))).normalize();
  const base = f.P.clone().addScaledVector(f.U, d.spineUp);
  const out: Record<string, THREE.Vector3> = {};
  for (const [s, sd] of [
    ["l", 1],
    ["r", -1],
  ] as const) {
    const hipJ = f.P.clone().addScaledVector(f.L, sd * d.hipHalf).addScaledVector(f.U, -d.hipDown);
    const leg = s === "l" ? f.lLeg : f.rLeg;
    const knee = hipJ.clone().addScaledVector(leg.thigh, d.thigh);
    const ankle = knee.clone().addScaledVector(leg.shin, d.shin);
    const toe = ankle.clone().addScaledVector(leg.foot, d.foot);
    const arm = s === "l" ? f.l : f.r;
    const sh = base.clone().addScaledVector(f.torso, d.shoulderUp - d.spineUp).addScaledVector(Lt, sd * d.shoulderHalf);
    const elbow = sh.clone().addScaledVector(arm.upper, d.upper);
    const wrist = elbow.clone().addScaledVector(arm.fore, d.fore);
    Object.assign(out, { [`${s}Hip`]: hipJ, [`${s}Knee`]: knee, [`${s}Ankle`]: ankle, [`${s}Toe`]: toe, [`${s}Sh`]: sh, [`${s}Wrist`]: wrist });
  }
  out.neck = base.clone().addScaledVector(f.torso, d.spine);
  return out;
};

export const KNEE_R = 0.06;
/**
 * Jangkar klip: hadap & posisi panggul dinormalkan pada detik aksi (bukan detik 0) — orang di rekaman bisa berputar/bergeser
 * sebelum beraksi. Pada detik jangkar: panggul di titik asal (x,z) & badan menghadap +z.
 */
export const ANCHOR: Record<ClipName, number> = { crawl: 4.0, kneelReach: 3.0, phone: 4.0, phoneR: 2.5 };
const anchorCache = new Map<ClipName, { q: THREE.Quaternion; hip: THREE.Vector3 }>();
const anchorOf = (name: ClipName) => {
  const hit = anchorCache.get(name);
  if (hit) return hit;
  const c = getClip(name);
  const s = sampleRaw(c, ANCHOR[name]);
  const F = v3().crossVectors(s.L, s.U);
  const yaw = Math.atan2(F.x, F.z);
  const a = { q: new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), -yaw), hip: v3(s.hip.x, 0, s.hip.z) };
  anchorCache.set(name, a);
  return a;
};
/** posisi panggul klip setelah jangkar (perkiraan skala tubuh `k`) — untuk membidik kamera */
export const clipHip = (name: ClipName, t: number, k = 1.2): V3 => {
  const c = getClip(name);
  const a = anchorOf(name);
  const h = sampleRaw(c, t).hip.sub(a.hip).applyQuaternion(a.q).multiplyScalar(k);
  return [h.x, h.y, h.z];
};
/** frame mentah dari klip (diskalakan ke tubuh model, dijangkar, belum menapak) */
const rawFrame = (name: ClipName, t: number, d: ActorDims): Frame => {
  const c = getClip(name);
  const s0 = sampleRaw(c, t);
  const an = anchorOf(name);
  const R = (v: THREE.Vector3) => v.applyQuaternion(an.q);
  const seg0 = {} as Record<SegName, THREE.Vector3>;
  for (const k2 of SEGS) seg0[k2] = R(s0.seg[k2]);
  const s = { hip: R(s0.hip.clone().sub(an.hip)), L: R(s0.L), U: R(s0.U), seg: seg0 };
  const k = (d.thigh + d.shin) / (c.thigh + c.shin);
  const arm = (u: SegName, fo: SegName, h: SegName, sd: number): ArmT => ({ upper: s.seg[u], fore: s.seg[fo], hand: s.seg[h], w: 0, pole: v3(sd * 0.8, -0.3, -0.5).normalize(), palm: null, fingers: "relaxed", ear: 0 });
  return {
    P: s.hip.clone().multiplyScalar(k),
    L: s.L,
    U: s.U,
    torso: s.seg.torso,
    neck: s.seg.neck,
    head: s.seg.head,
    headYaw: 0,
    l: arm("lUpper", "lFore", "lHand", 1),
    r: arm("rUpper", "rFore", "rHand", -1),
    lLeg: { thigh: s.seg.lThigh, shin: s.seg.lShin, foot: s.seg.lFoot, kw: 0 },
    rLeg: { thigh: s.seg.rThigh, shin: s.seg.rShin, foot: s.seg.rFoot, kw: 0 },
    floorHands: { l: false, r: false },
  };
};
const flagAt = (c: Clip, i: number, bit: number) => (c.flags[Math.min(c.n - 1, Math.max(0, i))] & (1 << bit)) !== 0;
/** offset tinggi agar titik tumpu menapak lantai (0) */
const groundLift = (name: ClipName, t: number, d: ActorDims) => {
  const c = getClip(name);
  const f = rawFrame(name, t, d);
  const p = fkApprox(f, d);
  const i = Math.round(t * c.fps);
  const lows: number[] = [];
  if (flagAt(c, i, FLAG.lKnee)) lows.push(p.lKnee.y - KNEE_R);
  if (flagAt(c, i, FLAG.rKnee)) lows.push(p.rKnee.y - KNEE_R);
  if (flagAt(c, i, FLAG.lHand)) lows.push(p.lWrist.y - d.palmH);
  if (flagAt(c, i, FLAG.rHand)) lows.push(p.rWrist.y - d.palmH);
  const feet = Math.min(p.lAnkle.y - d.ankleH, p.rAnkle.y - d.ankleH, p.lToe.y - 0.02, p.rToe.y - 0.02);
  if (!lows.length) lows.push(feet);
  else lows.push(Math.max(feet, Math.min(...lows) - 0.5)); // kaki tak boleh tembus saat bertumpu lutut
  return -Math.min(...lows);
};
const lift = (name: ClipName, t: number, d: ActorDims) => {
  const c = getClip(name);
  const dt = 1 / c.fps;
  let s = 0;
  let n = 0;
  for (let k = -2; k <= 2; k++) {
    s += groundLift(name, t + k * dt, d) * (k === 0 ? 2 : 1);
    n += k === 0 ? 2 : 1;
  }
  return s / n;
};

/**
 * Frame siap pakai dari klip mocap: menapak lantai + kontak terkunci (tangan rata di lantai, lutut di lantai).
 * `edge` = detik transisi masuk/keluar kontak.
 */
export const clipFrame = (name: ClipName, t: number, d: ActorDims, edge = 0.12): Frame => {
  const c = getClip(name);
  const f = rawFrame(name, t, d);
  f.P.y += lift(name, t, d);
  const x = t * c.fps;
  const lock = (bit: number) => {
    for (const [a, b] of c.runs[bit]) {
      if (x < a - edge * c.fps || x > b + edge * c.fps) continue;
      const mid = (a + b) / 2 / c.fps;
      const fm = rawFrame(name, mid, d);
      fm.P.y += lift(name, mid, d);
      const pm = fkApprox(fm, d);
      const w = Math.min(smooth((x - a) / (edge * c.fps) + 1), smooth((b - x) / (edge * c.fps) + 1));
      return { pm, w };
    }
    return null;
  };
  for (const [side, bit] of [
    ["l", FLAG.lHand],
    ["r", FLAG.rHand],
  ] as const) {
    const L = lock(bit);
    if (!L) continue;
    const arm = side === "l" ? f.l : f.r;
    const wp = side === "l" ? L.pm.lWrist : L.pm.rWrist;
    arm.target = v3(wp.x, d.palmH, wp.z);
    arm.w = L.w;
    const flatDir = v3(arm.hand.x, 0, arm.hand.z);
    if (flatDir.lengthSq() < 1e-4) flatDir.set(0, 0, 1);
    arm.hand = nlerp(arm.hand, flatDir.normalize().add(v3(0, -0.03, 0)).normalize(), L.w);
    arm.palm = v3(0, -1, 0);
    arm.fingers = "flat";
    f.floorHands[side] = L.w > 0.99;
  }
  // tangan mendekati lantai (fase ayun/mendarat): telapak mulai rata & jari terbuka, tak boleh di bawah lantai
  {
    const pn = fkApprox(f, d);
    for (const side of ["l", "r"] as const) {
      const arm = side === "l" ? f.l : f.r;
      if (arm.w >= 0.99) continue;
      const wp = side === "l" ? pn.lWrist : pn.rWrist;
      const k = 1 - smooth((wp.y - 0.06) / 0.16);
      if (k <= 0.01) continue;
      const flatDir = v3(arm.hand.x, 0, arm.hand.z);
      if (flatDir.lengthSq() < 1e-4) flatDir.set(0, 0, 1);
      arm.hand = nlerp(arm.hand, flatDir.normalize().add(v3(0, -0.2, 0)).normalize(), k);
      arm.palm = arm.palm ? nlerp(arm.palm, v3(0, -1, 0), k) : v3(0, -1, 0);
      if (k > 0.35) arm.fingers = "flat";
      if (wp.y < d.palmH) {
        const tgt = v3(wp.x, d.palmH, wp.z);
        arm.target = arm.target ? lerpV(arm.target, tgt, 1 - arm.w) : tgt;
        arm.w = Math.max(arm.w, 1);
      }
    }
  }
  for (const [side, bit] of [
    ["l", FLAG.lKnee],
    ["r", FLAG.rKnee],
  ] as const) {
    const L = lock(bit);
    if (!L) continue;
    const leg = side === "l" ? f.lLeg : f.rLeg;
    const kp = side === "l" ? L.pm.lKnee : L.pm.rKnee;
    leg.knee = v3(kp.x, KNEE_R, kp.z);
    leg.kw = L.w;
  }
  return f;
};


/**
 * Logika jangkauan (berlaku untuk SEMUA sasaran tangan: lantai, pintu, gagang): bila lengan tak sampai, badan dicondongkan
 * ke depan-bawah sedikit demi sedikit sampai sasaran terjangkau — seperti orang sungguhan. Dipanggil otomatis oleh <Actor>.
 */
export const fitReach = (f: Frame, d: ActorDims): Frame => {
  // lengan tak sampai ke titik tumpu? turunkan dada (badan condong ke depan-bawah) sampai telapak menempel
  {
    const reachMax = (d.upper + d.fore) * 0.97;
    let tilt = 0;
    for (let it = 0; it < 14; it++) {
      const pa = fkApprox(f, d);
      let short = 0;
      for (const side of ["l", "r"] as const) {
        const arm = side === "l" ? f.l : f.r;
        if (!arm.target || arm.w < 0.5) continue;
        const sh = side === "l" ? pa.lSh : pa.rSh;
        short = Math.max(short, (sh.distanceTo(arm.target) - reachMax) * arm.w);
      }
      if (short <= 0.004 || tilt > 0.75) break;
      const a = Math.min(0.08, short / Math.max(0.2, d.shoulderUp) + 0.01);
      tilt += a;
      const axis = f.L.clone().normalize();
      f.torso.applyAxisAngle(axis, a).normalize();
      f.neck.applyAxisAngle(axis, a * 0.8).normalize();
      f.head.applyAxisAngle(axis, a * 0.6).normalize();
    }
  }
  return f;
};

// ===================================================================================== penimpa aksi (logika per adegan)
/** campur dua frame */
export const mixFrame = (a: Frame, b: Frame, k: number): Frame => {
  const A = (x: ArmT, y: ArmT): ArmT => ({
    upper: nlerp(x.upper, y.upper, k),
    fore: nlerp(x.fore, y.fore, k),
    hand: nlerp(x.hand, y.hand, k),
    target: x.target || y.target ? lerpV(x.target ?? y.target ?? v3(), y.target ?? x.target ?? v3(), k) : undefined,
    w: x.w + (y.w - x.w) * k,
    pole: nlerp(x.pole, y.pole, k),
    palm: x.palm && y.palm ? nlerp(x.palm, y.palm, k) : k < 0.5 ? x.palm : y.palm,
    fingers: k < 0.5 ? x.fingers : y.fingers,
    ear: x.ear + (y.ear - x.ear) * k,
  });
  const G = (x: LegT, y: LegT): LegT => ({
    thigh: nlerp(x.thigh, y.thigh, k),
    shin: nlerp(x.shin, y.shin, k),
    foot: nlerp(x.foot, y.foot, k),
    knee: x.knee || y.knee ? lerpV(x.knee ?? y.knee ?? v3(), y.knee ?? x.knee ?? v3(), k) : undefined,
    kw: x.kw + (y.kw - x.kw) * k,
  });
  return {
    P: lerpV(a.P, b.P, k),
    L: nlerp(a.L, b.L, k),
    U: nlerp(a.U, b.U, k),
    torso: nlerp(a.torso, b.torso, k),
    neck: nlerp(a.neck, b.neck, k),
    head: nlerp(a.head, b.head, k),
    chestYaw: (a.chestYaw ?? 0) + ((b.chestYaw ?? 0) - (a.chestYaw ?? 0)) * k,
    headYaw: a.headYaw + (b.headYaw - a.headYaw) * k,
    mulut: (a.mulut ?? 0) + ((b.mulut ?? 0) - (a.mulut ?? 0)) * k,
    l: A(a.l, b.l),
    r: A(a.r, b.r),
    lLeg: G(a.lLeg, b.lLeg),
    rLeg: G(a.rLeg, b.rLeg),
    floorHands: k < 0.5 ? a.floorHands : b.floorHands,
  };
};
export type Side = "l" | "r";
/**
 * Raih sasaran (ruang karakter). `back` = sentuh dengan PUNGGUNG tangan pada permukaan bernormal `surface`
 * (normal permukaan menghadap karakter): telapak menghadap menjauhi permukaan, pergelangan digeser setebal tangan.
 */
export const reach = (
  f: Frame,
  side: Side,
  target: V3,
  w: number,
  o: { back?: boolean; surface?: V3; hand?: V3; palm?: V3; fingers?: FingerPose; pole?: V3 } = {},
): Frame => {
  if (w <= 0) return f;
  const arm = side === "l" ? f.l : f.r;
  const tgt = v3(...target);
  let palm = o.palm ? v3(...o.palm).normalize() : arm.palm;
  if (o.back && o.surface) {
    const n = v3(...o.surface).normalize();
    tgt.addScaledVector(n, 0.03); // punggung tangan di permukaan → pergelangan setebal tangan di depannya
    palm = n.clone(); // telapak menghadap karakter = punggung menghadap permukaan
  }
  const sd = side === "l" ? 1 : -1;
  const next: ArmT = {
    ...arm,
    target: arm.target ? lerpV(arm.target, tgt, w) : tgt,
    w: Math.max(arm.w, w),
    hand: nlerp(arm.hand, v3(...(o.hand ?? [0, 1, 0.2])).normalize(), w),
    palm: palm,
    fingers: w > 0.5 ? (o.fingers ?? (o.back ? "touch" : "relaxed")) : arm.fingers,
    pole: nlerp(arm.pole, v3(...(o.pole ?? [sd * 1, -0.6, -0.3])).normalize(), w),
  };
  return { ...f, [side]: next, floorHands: { ...f.floorHands, [side]: false } };
};
/** tangan memegang telepon di telinga (sasaran dari tulang kepala asli) */
export const phoneToEar = (f: Frame, side: Side, w: number): Frame => {
  if (w <= 0) return f;
  const arm = side === "l" ? f.l : f.r;
  const sd = side === "l" ? 1 : -1;
  return { ...f, [side]: { ...arm, ear: w, fingers: w > 0.3 ? "grip" : arm.fingers, pole: nlerp(arm.pole, v3(sd, -1, 0.1).normalize(), w) } };
};
/** tangan menggenggam (mis. kartu/kain) tanpa mengubah lintasan */
export const grip = (f: Frame, side: Side, fingers: FingerPose = "grip"): Frame => ({ ...f, [side]: { ...(side === "l" ? f.l : f.r), fingers } });

// ===================================================================================== rig
const KNOWN = [
  "hip",
  "spine_01",
  "spine_02",
  "spine_03",
  "neck",
  "head",
  "head_end",
  ...["l", "r"].flatMap((s) => [
    `upperarm_${s}`,
    `lowerarm_${s}`,
    `hand_${s}`,
    `upperleg_${s}`,
    `lowerleg_${s}`,
    `foot_${s}`,
    `ball_${s}`,
    ...["thumb", "index", "middle", "ring", "pinky"].flatMap((f) => [`${f}_01_${s}`, `${f}_02_${s}`, `${f}_03_${s}`, `${f}_end_${s}`]),
  ]),
].sort((a, b) => b.length - a.length);
const baseName = (n: string) => {
  const s = n.replace(/_\d+$/, "").toLowerCase();
  for (const k of KNOWN) if (s === k || s.endsWith(`_${k}`)) return k;
  return s;
};
type Rig = {
  root: THREE.Object3D;
  B: Record<string, THREE.Bone>;
  rest: Map<THREE.Bone, THREE.Quaternion>;
  childLocal: Map<string, THREE.Vector3>;
  scale: number;
  flip: boolean;
  offset: THREE.Vector3;
  dims: ActorDims;
  palmSign: { l: number; r: number };
  headAxes: { left: THREE.Vector3; up: THREE.Vector3; fwd: THREE.Vector3 };
};
const FINGERS = ["thumb", "index", "middle", "ring", "pinky"] as const;
const buildRig = (scene: THREE.Object3D, height: number): Rig => {
  const root = cloneSkinned(scene);
  root.updateMatrixWorld(true);
  const B: Record<string, THREE.Bone> = {};
  root.traverse((o) => {
    if ((o as THREE.Bone).isBone) {
      const k = baseName(o.name);
      if (!B[k]) B[k] = o as THREE.Bone;
    }
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
    }
  });
  const need = ["hip", "spine_01", "neck", "head", "head_end", "upperarm_l", "lowerarm_l", "hand_l", "middle_01_l", "index_01_l", "pinky_01_l", "upperleg_l", "lowerleg_l", "foot_l", "ball_l"];
  for (const n of need) if (!B[n] || !B[n.replace(/_l$/, "_r")]) throw new Error(`Actor: tulang "${n}" tidak ada di rig`);
  const rootInv = root.matrixWorld.clone().invert();
  const P = (n: string) => v3().setFromMatrixPosition(B[n].matrixWorld).applyMatrix4(rootInv);
  const box = new THREE.Box3().setFromObject(root);
  if (box.isEmpty()) for (const bn of Object.values(B)) box.expandByPoint(v3().setFromMatrixPosition(bn.matrixWorld).applyMatrix4(root.matrixWorld.clone().invert()));
  const sc = height / (box.max.y - box.min.y || 1);
  const flip = P("upperarm_l").x < 0;
  const hipP = P("hip");
  const D = (a: string, b: string) => P(a).distanceTo(P(b)) * sc;
  const thigh = D("upperleg_l", "lowerleg_l");
  const shin = D("lowerleg_l", "foot_l");
  const ankleH = Math.max(0.05, (P("foot_l").y - box.min.y) * sc);
  const dims: ActorDims = {
    thigh,
    shin,
    ankleH,
    upper: D("upperarm_l", "lowerarm_l"),
    fore: D("lowerarm_l", "hand_l"),
    hand: D("hand_l", "middle_01_l") + (B.middle_end_l ? D("middle_01_l", "middle_end_l") : 0.08),
    hipHalf: Math.abs(P("upperleg_l").x - hipP.x) * sc,
    hipDown: (hipP.y - P("upperleg_l").y) * sc,
    spine: D("spine_01", "neck"),
    spineUp: (P("spine_01").y - hipP.y) * sc,
    shoulderUp: (P("upperarm_l").y - hipP.y) * sc,
    shoulderHalf: Math.abs(P("upperarm_l").x - hipP.x) * sc,
    foot: D("foot_l", "ball_l") + 0.05,
    palmH: 0.03,
  };
  const offset = hipP.clone().multiplyScalar(-1);
  root.position.add(offset);
  root.updateMatrixWorld(true);
  const rest = new Map<THREE.Bone, THREE.Quaternion>();
  for (const b of Object.values(B)) rest.set(b, b.quaternion.clone());
  const childLocal = new Map<string, THREE.Vector3>();
  const W = (b: THREE.Object3D) => v3().setFromMatrixPosition(b.matrixWorld);
  const seg = (a: string, c: string) => {
    if (B[a] && B[c]) childLocal.set(a, B[a].worldToLocal(W(B[c])));
  };
  seg("spine_01", "neck");
  seg("neck", "head");
  seg("head", "head_end");
  for (const s of ["l", "r"]) {
    seg(`upperarm_${s}`, `lowerarm_${s}`);
    seg(`lowerarm_${s}`, `hand_${s}`);
    seg(`hand_${s}`, `middle_01_${s}`);
    seg(`upperleg_${s}`, `lowerleg_${s}`);
    seg(`lowerleg_${s}`, `foot_${s}`);
    seg(`foot_${s}`, `ball_${s}`);
    for (const f of FINGERS) {
      seg(`${f}_01_${s}`, `${f}_02_${s}`);
      seg(`${f}_02_${s}`, `${f}_03_${s}`);
      seg(`${f}_03_${s}`, `${f}_end_${s}`);
    }
  }
  // sisi telapak dikalibrasi dari lengkung jari saat istirahat (jari selalu sedikit menekuk ke telapak)
  const palmSign = { l: 1, r: 1 };
  for (const s of ["l", "r"] as const) {
    const dir = W(B[`middle_01_${s}`]).sub(W(B[`hand_${s}`])).normalize();
    const across = W(B[`index_01_${s}`]).sub(W(B[`pinky_01_${s}`])).normalize();
    const n = v3().crossVectors(dir, across).normalize();
    let curl = v3();
    for (const f of ["index", "middle", "ring"]) {
      if (!B[`${f}_end_${s}`]) continue;
      const a = W(B[`${f}_02_${s}`]).sub(W(B[`${f}_01_${s}`])).normalize();
      const b = W(B[`${f}_end_${s}`]).sub(W(B[`${f}_03_${s}`])).normalize();
      curl = curl.add(b.sub(a));
    }
    if (curl.lengthSq() < 1e-6) {
      // cadangan: telapak menghadap ke tengah badan saat istirahat
      const medial = v3(s === "l" ? -1 : 1, 0, 0);
      if (flip) medial.x *= -1;
      curl = medial;
    }
    palmSign[s] = n.dot(curl) >= 0 ? 1 : -1;
  }
  // simetri: telapak kiri wajib cermin telapak kanan (acuan: kanan) — memperbaiki kalibrasi sisi yang terbalik
  {
    const raw = (s: "l" | "r") => {
      const dir = W(B[`middle_01_${s}`]).sub(W(B[`hand_${s}`])).normalize();
      const across = W(B[`index_01_${s}`]).sub(W(B[`pinky_01_${s}`])).normalize();
      return v3().crossVectors(dir, across).normalize().multiplyScalar(palmSign[s]);
    };
    const nl = raw("l");
    const nr = raw("r");
    if (nl.dot(v3(-nr.x, nr.y, nr.z)) < 0) palmSign.l *= -1;
  }
  // sumbu kepala (ruang lokal tulang kepala) untuk telinga & arah wajah
  const hq = B.head.getWorldQuaternion(new THREE.Quaternion()).invert();
  const fl = (x: number, y: number, z: number) => (flip ? v3(-x, y, -z) : v3(x, y, z));
  const headAxes = { left: fl(1, 0, 0).applyQuaternion(hq), up: fl(0, 1, 0).applyQuaternion(hq), fwd: fl(0, 0, 1).applyQuaternion(hq) };
  return { root, B, rest, childLocal, scale: sc, flip, offset: root.position.clone(), dims, palmSign, headAxes };
};

// ===================================================================================== penerapan frame ke rig
type QaOut = { label: string; t: number };
const applyFrame = (rig: Rig, f: Frame, qa: QaOut | null) => {
  const flipV = (v: THREE.Vector3) => (rig.flip ? v.set(-v.x, v.y, -v.z) : v);
  const toI = (p: THREE.Vector3) => flipV(p.clone().divideScalar(rig.scale));
  const dirI = (d: THREE.Vector3) => flipV(d.clone()).normalize();
  const toChar = (p: THREE.Vector3) => flipV(p.clone()).multiplyScalar(rig.scale);
  for (const [b, q] of rig.rest) b.quaternion.copy(q);
  rig.root.position.copy(rig.offset).add(toI(f.P));
  rig.root.updateMatrixWorld(true);
  const parent = rig.root.parent;
  if (parent) parent.updateWorldMatrix(true, false);
  const innerInv = parent ? parent.matrixWorld.clone().invert() : new THREE.Matrix4();
  const rootQ = rig.root.getWorldQuaternion(new THREE.Quaternion());
  const rootQi = rootQ.clone().invert();
  const B = rig.B;
  const pos = (b: THREE.Object3D) => v3().setFromMatrixPosition(b.matrixWorld).applyMatrix4(innerInv);
  const rotI = (b: THREE.Bone, qI: THREE.Quaternion) => {
    const bw = b.getWorldQuaternion(new THREE.Quaternion());
    const dW = rootQ.clone().multiply(qI).multiply(rootQi);
    const pW = (b.parent as THREE.Object3D).getWorldQuaternion(new THREE.Quaternion());
    b.quaternion.copy(pW.invert().multiply(dW.multiply(bw)));
    b.updateWorldMatrix(false, true);
  };
  const segDirI = (name: string) => {
    const b = B[name];
    const cl = rig.childLocal.get(name);
    if (!b || !cl) return v3(0, 1, 0);
    return cl.clone().applyQuaternion(b.getWorldQuaternion(new THREE.Quaternion())).applyQuaternion(rootQi).normalize();
  };
  const aim = (name: string, wantI: THREE.Vector3) => {
    const b = B[name];
    if (!b || !rig.childLocal.get(name)) return;
    rotI(b, new THREE.Quaternion().setFromUnitVectors(segDirI(name), wantI.clone().normalize()));
  };
  const twistTo = (name: string, axisI: THREE.Vector3, curI: THREE.Vector3, wantI: THREE.Vector3, frac = 1) => {
    const a = axisI.clone().normalize();
    const c = curI.clone().sub(a.clone().multiplyScalar(curI.dot(a)));
    const w = wantI.clone().sub(a.clone().multiplyScalar(wantI.dot(a)));
    if (c.lengthSq() < 1e-8 || w.lengthSq() < 1e-8) return 0;
    c.normalize();
    w.normalize();
    const ang = Math.atan2(v3().crossVectors(c, w).dot(a), c.dot(w)) * frac;
    rotI(B[name], new THREE.Quaternion().setFromAxisAngle(a, ang));
    return ang;
  };
  const basis = (L: THREE.Vector3, U: THREE.Vector3) => {
    const x = L.clone().normalize();
    const y = U.clone().sub(x.clone().multiplyScalar(U.dot(x))).normalize();
    const z = v3().crossVectors(x, y);
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  };
  // ---- panggul: basis rekaman
  {
    const Lr = pos(B.upperleg_l).sub(pos(B.upperleg_r));
    const Ur = pos(B.spine_01).sub(pos(B.hip));
    const q = basis(dirI(f.L), dirI(f.U)).multiply(basis(Lr, Ur).invert());
    rotI(B.hip, q);
  }
  // ---- tulang belakang + puntir bahu searah panggul
  aim("spine_01", dirI(f.torso));
  {
    const ax = dirI(f.torso);
    const sh = pos(B.upperarm_l).sub(pos(B.upperarm_r));
    twistTo("spine_01", ax, sh, dirI(f.L));
  }
  aim("neck", dirI(f.neck));
  aim("head", dirI(f.head));
  // wajah menghadap depan badan (+ menoleh)
  {
    const hq = B.head.getWorldQuaternion(new THREE.Quaternion()).premultiply(rootQi);
    const ax = segDirI("head");
    const fwdNow = rig.headAxes.fwd.clone().applyQuaternion(hq);
    const fwdBody = dirI(v3().crossVectors(f.L, f.torso).normalize());
    const want = fwdBody.applyAxisAngle(ax, rig.flip ? -f.headYaw : f.headYaw);
    twistTo("head", ax, fwdNow, want);
  }
  const hqNow = B.head.getWorldQuaternion(new THREE.Quaternion()).premultiply(rootQi);
  const headP = pos(B.head);
  const hLeft = rig.headAxes.left.clone().applyQuaternion(hqNow).normalize();
  const hUp = rig.headAxes.up.clone().applyQuaternion(hqNow).normalize();
  const hFwd = rig.headAxes.fwd.clone().applyQuaternion(hqNow).normalize();
  const neckP = pos(B.neck);
  const hipP = pos(B.hip);
  // ---- lengan
  const palmN = (s: Side) => {
    const dir = pos(B[`middle_01_${s}`]).sub(pos(B[`hand_${s}`])).normalize();
    const across = pos(B[`index_01_${s}`]).sub(pos(B[`pinky_01_${s}`])).normalize();
    return v3().crossVectors(dir, across).normalize().multiplyScalar(rig.palmSign[s]);
  };
  const segLenI = (a: string, b: string) => pos(B[a]).distanceTo(pos(B[b]));
  for (const s of ["l", "r"] as const) {
    const arm = s === "l" ? f.l : f.r;
    const sd = s === "l" ? 1 : -1;
    const shP = pos(B[`upperarm_${s}`]);
    const l1 = segLenI(`upperarm_${s}`, `lowerarm_${s}`);
    const l2 = segLenI(`lowerarm_${s}`, `hand_${s}`);
    // arah rekaman
    let upperI = dirI(arm.upper);
    let foreI = dirI(arm.fore);
    let handI = dirI(arm.hand);
    let palmI = arm.palm ? dirI(arm.palm) : null;
    // sasaran: telinga (dari tulang kepala) atau pergelangan
    let tgtI: THREE.Vector3 | null = null;
    let w = 0;
    if (arm.ear > 0) {
      const ear = headP.clone().addScaledVector(hUp, 0.075 / rig.scale).addScaledVector(hLeft, (sd * 0.08) / rig.scale);
      const wrist = ear.clone().addScaledVector(hLeft, (sd * 0.035) / rig.scale).addScaledVector(hUp, -0.105 / rig.scale).addScaledVector(hFwd, 0.035 / rig.scale);
      tgtI = wrist;
      w = arm.ear;
      handI = nlerp(handI, hUp.clone().multiplyScalar(0.85).addScaledVector(hFwd, 0.35).normalize(), w);
      palmI = hLeft.clone().multiplyScalar(-sd); // telapak menghadap kepala
    } else if (arm.target && arm.w > 0) {
      tgtI = toI(arm.target);
      w = arm.w;
    }
    if (tgtI && w > 0) {
      // anti tembus: dorong sasaran keluar dari kapsul badan (panggul→leher, r 0,14 m)
      const ax = neckP.clone().sub(hipP);
      const u = clamp01(tgtI.clone().sub(hipP).dot(ax) / ax.lengthSq());
      const onAx = hipP.clone().addScaledVector(ax, u);
      const off = tgtI.clone().sub(onAx);
      const rMin = 0.17 / rig.scale;
      if (arm.ear <= 0 && off.length() < rMin) tgtI = onAx.add(off.lengthSq() > 1e-8 ? off.normalize().multiplyScalar(rMin) : v3(sd * rMin, 0, 0));
      // IK dua ruas (siku ke arah pole)
      const dV = tgtI.clone().sub(shP);
      const dist = THREE.MathUtils.clamp(dV.length(), Math.abs(l1 - l2) + 1e-4, (l1 + l2) * 0.999);
      const dn = dV.lengthSq() > 1e-10 ? dV.normalize() : v3(0, -1, 0);
      const xa = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
      const h = Math.sqrt(Math.max(0, l1 * l1 - xa * xa));
      const poleI = dirI(arm.pole);
      const pp = poleI.sub(dn.clone().multiplyScalar(poleI.dot(dn)));
      if (pp.lengthSq() < 1e-8) pp.set(0, -1, 0);
      pp.normalize();
      const elbow = shP.clone().addScaledVector(dn, xa).addScaledVector(pp, h);
      const end = shP.clone().addScaledVector(dn, dist);
      upperI = nlerp(upperI, elbow.clone().sub(shP).normalize(), w);
      foreI = nlerp(foreI, end.clone().sub(elbow).normalize(), w);
    }
    aim(`upperarm_${s}`, upperI);
    aim(`lowerarm_${s}`, foreI);
    // lantai & badan (ukur tulang ASLI): pergelangan tak boleh di bawah lantai / di dalam badan → angkat/dorong dengan IK
    {
      const wristI = pos(B[`hand_${s}`]);
      let fix: THREE.Vector3 | null = null;
      const wy = toChar(wristI).y;
      if (wy < rig.dims.palmH - 0.003) {
        fix = wristI.clone();
        fix.y += (rig.dims.palmH - wy) / rig.scale;
      }
      if (arm.ear <= 0) {
        const ax = neckP.clone().sub(hipP);
        const p0 = fix ?? wristI;
        const u = clamp01(p0.clone().sub(hipP).dot(ax) / ax.lengthSq());
        const onAx = hipP.clone().addScaledVector(ax, u);
        const off = p0.clone().sub(onAx);
        const rMin = 0.15 / rig.scale;
        if (off.length() < rMin) fix = onAx.add(off.lengthSq() > 1e-10 ? off.normalize().multiplyScalar(rMin) : v3(sd * rMin, 0, 0));
      }
      if (fix) {
        const dV = fix.clone().sub(shP);
        const dist = THREE.MathUtils.clamp(dV.length(), Math.abs(l1 - l2) + 1e-4, (l1 + l2) * 0.999);
        const dn = dV.normalize();
        const xa = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
        const h = Math.sqrt(Math.max(0, l1 * l1 - xa * xa));
        const poleI = dirI(arm.pole);
        const pp = poleI.sub(dn.clone().multiplyScalar(poleI.dot(dn)));
        if (pp.lengthSq() < 1e-8) pp.set(0, -1, 0);
        pp.normalize();
        const elbow = shP.clone().addScaledVector(dn, xa).addScaledVector(pp, h);
        aim(`upperarm_${s}`, elbow.clone().sub(shP).normalize());
        aim(`lowerarm_${s}`, shP.clone().addScaledVector(dn, dist).sub(elbow).normalize());
      }
    }
    // batas pergelangan: 75° umumnya; saat telapak bertumpu di lantai pergelangan menekuk ke belakang ±95° (seperti orang merangkak)
    const foreNow = segDirI(`lowerarm_${s}`);
    const ang = foreNow.angleTo(handI);
    const lim = arm.palm && arm.palm.y < -0.8 && arm.w > 0.5 ? 1.66 : 1.31;
    if (ang > lim) handI = nlerp(foreNow, handI, lim / ang);
    aim(`hand_${s}`, handI);
    if (palmI) {
      // puntiran: separuh di lengan bawah, sisanya di tangan (agar kulit lengan tidak terpelintir)
      const ax = segDirI(`lowerarm_${s}`);
      twistTo(`lowerarm_${s}`, ax, palmN(s), palmI, 0.5);
      aim(`hand_${s}`, handI);
      twistTo(`hand_${s}`, segDirI(`hand_${s}`), palmN(s), palmI, 1);
    }
    // jari: diatur ABSOLUT — tiap ruas mulai dari arah lurus sejajar telapak, lalu ditekuk tepat sebesar pose
    // (model scan beristirahat dengan jari sudah menekuk; menambah tekukan di atasnya membuat tangan "mencakar")
    const pose = FINGER_CURL[arm.fingers];
    const N = palmN(s);
    const handDirNow = segDirI(`hand_${s}`);
    for (const fg of FINGERS) {
      const c = fg === "thumb" ? pose.thumb : pose.f;
      let prev: THREE.Vector3 | null = null;
      for (let j = 0; j < 3; j++) {
        const bn = `${fg}_0${j + 1}_${s}`;
        if (!B[bn] || !rig.childLocal.get(bn)) continue;
        let base: THREE.Vector3;
        if (fg === "thumb") {
          // ibu jari: arah istirahat dipertahankan (sudut alami), hanya ditekuk
          base = segDirI(bn);
          const k = v3().crossVectors(base, N);
          if (k.lengthSq() > 1e-8) rotI(B[bn], new THREE.Quaternion().setFromAxisAngle(k.normalize(), c[j]));
          continue;
        }
        if (prev) base = prev.clone();
        else {
          // ruas pangkal: arah jari diproyeksikan ke bidang telapak, dicampur arah tangan (jari lurus ke depan)
          const fd = segDirI(bn);
          const flat = fd.clone().sub(N.clone().multiplyScalar(fd.dot(N)));
          base = (flat.lengthSq() > 1e-8 ? flat.normalize() : handDirNow.clone()).lerp(handDirNow, 0.5).normalize();
          base.sub(N.clone().multiplyScalar(base.dot(N))).normalize();
        }
        const k = v3().crossVectors(base, N);
        const want = k.lengthSq() > 1e-8 ? base.clone().applyAxisAngle(k.normalize(), c[j]) : base;
        aim(bn, want);
        prev = want;
      }
    }
  }
  // ---- ujung jari tak boleh menembus lantai: putar tangan ke atas secukupnya (jari ikut)
  for (const s of ["l", "r"] as const) {
    const tips = ["middle_end", "index_end", "ring_end", "pinky_end"].map((n) => B[`${n}_${s}`]).filter(Boolean);
    for (let it = 0; it < 3; it++) {
      const minY = Math.min(...tips.map((b) => toChar(pos(b)).y));
      if (minY >= 0.004) break;
      const hd = segDirI(`hand_${s}`);
      const k = v3().crossVectors(hd, v3(0, 1, 0));
      if (k.lengthSq() < 1e-8) break;
      const ang = Math.asin(Math.min(0.9, (0.006 - minY) / Math.max(0.12, rig.dims.hand)));
      rotI(B[`hand_${s}`], new THREE.Quaternion().setFromAxisAngle(k.normalize(), ang));
    }
  }
  // ---- kaki
  for (const s of ["l", "r"] as const) {
    const leg = s === "l" ? f.lLeg : f.rLeg;
    let thighI = dirI(leg.thigh);
    if (leg.knee && leg.kw > 0) {
      const kt = toI(leg.knee);
      thighI = nlerp(thighI, kt.sub(pos(B[`upperleg_${s}`])).normalize(), leg.kw);
    }
    aim(`upperleg_${s}`, thighI);
    // tulang kering tak boleh menembus lantai
    let shinI = dirI(leg.shin);
    const kneeC = toChar(pos(B[`lowerleg_${s}`]));
    const shinC = toChar(pos(B[`lowerleg_${s}`]).add(shinI.clone().multiplyScalar(segLenI(`lowerleg_${s}`, `foot_${s}`)))).sub(kneeC);
    if (kneeC.y + shinC.y < 0.045) {
      const fix = shinC.clone();
      fix.y = 0.045 - kneeC.y;
      shinI = dirI(fix.normalize());
    }
    aim(`lowerleg_${s}`, shinI);
    aim(`foot_${s}`, dirI(leg.foot));
  }
  // ---- QA: ukur tulang asli
  if (qa) {
    const msg: string[] = [];
    for (const s of ["l", "r"] as const) {
      if (f.floorHands[s]) {
        const palmC = toChar(pos(B[`hand_${s}`]).lerp(pos(B[`middle_01_${s}`]), 0.6));
        const nC = flipV(palmN(s).clone());
        if (Math.abs(palmC.y - 0.02) > 0.022) msg.push(`${s} telapak tinggi ${palmC.y.toFixed(3)}`);
        if (nC.y > -0.8) msg.push(`${s} telapak miring n.y=${nC.y.toFixed(2)}`);
      }
      for (const bn of [`hand_${s}`, `middle_end_${s}`, `index_end_${s}`, `lowerleg_${s}`, `ball_${s}`]) {
        if (!B[bn]) continue;
        const y = toChar(pos(B[bn])).y;
        if (y < -0.02) msg.push(`${bn} tembus lantai ${y.toFixed(3)}`);
      }
      // tangan masuk badan
      const ax = neckP.clone().sub(hipP);
      for (const bn of [`hand_${s}`, `middle_end_${s}`]) {
        if (!B[bn]) continue;
        const p = pos(B[bn]);
        const u = clamp01(p.clone().sub(hipP).dot(ax) / ax.lengthSq());
        const dd = p.distanceTo(hipP.clone().addScaledVector(ax, u)) * rig.scale;
        if (dd < 0.1) msg.push(`${bn} masuk badan ${dd.toFixed(3)}`);
      }
    }
    if (msg.length) console.warn(`QA! ${qa.label} t=${qa.t.toFixed(2)} ${msg.join("; ")}`);
  }
  return { palmN, pos, rig };
};

// ===================================================================================== komponen
export type Place = { x: number; z: number; yaw: number; ground?: number };
export type Held = { side: Side; node: React.ReactNode; offset?: V3 };
/**
 * Manusia nyata bergerak dengan logika: `frame(d)` membangun target (biasanya `clipFrame` + penimpa aksi).
 * `held` = benda yang menempel di TELAPAK asli (sumbu benda: +y = arah jari, +z = keluar dari telapak).
 */
export const Actor: React.FC<{ src: string; height?: number; at: Place; frame: (d: ActorDims) => Frame; held?: Held[]; qa?: QaOut | null }> = ({ src, height = 1.78, at, frame, held = [], qa = null }) => {
  const gltf = useGltf(src);
  const rig = useMemo(() => (gltf ? buildRig(gltf.scene, height) : null), [gltf, height]);
  if (!rig) return null;
  return (
    <group position={[at.x, at.ground ?? 0, at.z]} rotation={[0, at.yaw, 0]}>
      <group scale={rig.scale} rotation={[0, rig.flip ? Math.PI : 0, 0]}>
        <ActorBody rig={rig} f={fitReach(frame(rig.dims), rig.dims)} held={held} qa={qa} />
      </group>
    </group>
  );
};
const ActorBody: React.FC<{ rig: Rig; f: Frame; held: Held[]; qa: QaOut | null }> = ({ rig, f, held, qa }) => {
  const r = applyFrame(rig, f, qa);
  return (
    <>
      <primitive object={rig.root} position={rig.root.position.clone()} />
      {held.map((h, i) => {
        const s = h.side;
        const hp = r.pos(rig.B[`hand_${s}`]);
        const mp = r.pos(rig.B[`middle_01_${s}`]);
        const ip = r.pos(rig.B[`index_01_${s}`]);
        const pp = r.pos(rig.B[`pinky_01_${s}`]);
        const y = mp.clone().sub(hp).normalize();
        const z = r.palmN(s);
        const x = v3().crossVectors(y, z).normalize();
        const zz = v3().crossVectors(x, y).normalize();
        const c = hp.clone().lerp(mp, 0.75).lerp(ip.clone().lerp(pp, 0.5), 0.2).addScaledVector(zz, 0.022 / rig.scale);
        const m = new THREE.Matrix4().makeBasis(x, y, zz).setPosition(c);
        const o = h.offset ?? [0, 0, 0];
        return (
          <group key={i} matrix={m} matrixAutoUpdate={false}>
            <group scale={1 / rig.scale} position={[o[0] / rig.scale, o[1] / rig.scale, o[2] / rig.scale]}>
              {h.node}
            </group>
          </group>
        );
      })}
    </>
  );
};

/** untuk alat QA angka (tanpa render): scripts/qa-gerak */
export const __qa = { buildRig, applyFrame };
