/**
 * Program A · Siklus LARI prosedural untuk manekin (tanpa mocap). Beda nyata dengan jalan:
 * ada FASE MELAYANG (kedua kaki di udara), kaki menapak sebentar (±35 % siklus) tepat sedikit di depan panggul,
 * panggul TERENDAH saat menapak & tertinggi saat melayang, tumit kaki ayun naik tinggi ke belakang lalu lutut didorong
 * ke depan, badan condong ±8°, siku menekuk ±85° dan lengan berayun lebar berlawanan dengan kaki.
 * Tapak yang menapak DIAM di lantai (IK). Ruang lokal: +z depan, +x kiri, +y atas.
 */
import * as THREE from "three";
import type { ArmT, Frame, LegT } from "../actor.tsx";
import { MANNEQUIN as M } from "../manekin.tsx";

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const k = clamp01(x);
  return k * k * k * (k * (k * 6 - 15) + 10);
};

export const RUN = {
  /** detik per siklus (2 langkah) — ±2,8 langkah/dtk */
  T: 0.72,
  /** panjang satu langkah (m) */
  step: 0.95,
  /** porsi siklus menapak per kaki (sisanya melayang/ayun) */
  stance: 0.36,
  /** tapak mendarat di depan panggul (m) */
  land: 0.2,
  footX: 0.085,
  ankleY: 0.06,
  toe: 0.185,
  /** tinggi panggul saat melayang & naik-turun */
  hiY: 0.935,
  bob: 0.065,
  lean: 0.14,
  armSwing: 0.62,
  elbow: 1.45,
  ph: { l: 0, r: 0.5 },
};

export const runSpeed = () => (2 * RUN.step) / RUN.T;
export const runDist = (t: number) => runSpeed() * t;

const cr = (p0: number, p1: number, p2: number, p3: number, u: number) =>
  0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u);
/** Catmull-Rom melalui titik-titik (u 0..1 dibagi rata per ruas) */
const spline = (pts: number[], u: number) => {
  const n = pts.length - 1;
  const x = clamp01(u) * n;
  const i = Math.min(n - 1, Math.floor(x));
  const f = x - i;
  const g = (j: number) => pts[Math.max(0, Math.min(n, j))];
  return cr(g(i - 1), g(i), g(i + 1), g(i + 2), f);
};

export type RunFoot = { ankle: THREE.Vector3; dir: THREE.Vector3; planted: boolean; k: number };

/** keadaan satu kaki (z mengikuti dunia maju; badan di z = runDist(t)) */
export const runFootAt = (t: number, side: "l" | "r"): RunFoot => {
  const { T, stance } = RUN;
  const v = runSpeed();
  const ph = RUN.ph[side];
  const u = t / T - ph;
  const n = Math.floor(u);
  const c = u - n;
  const x = (side === "l" ? 1 : -1) * RUN.footX;
  const plantZ = (m: number) => v * (m + ph) * T + RUN.land;
  if (c < stance) {
    const k = c / stance;
    const z0 = plantZ(n);
    // mendarat di telapak tengah (rata), lalu tumit naik & menolak dari jari di 45 % akhir
    const roll = smooth((k - 0.55) / 0.45);
    if (roll > 0) {
      const p = 0.75 * roll;
      const dir = v3(0, -Math.sin(p), Math.cos(p));
      const toe = v3(x, RUN.ankleY, z0 + RUN.toe);
      return { ankle: toe.clone().addScaledVector(dir, -RUN.toe), dir, planted: true, k };
    }
    const up = 0.12 * (1 - smooth(k / 0.2));
    return { ankle: v3(x, RUN.ankleY, z0), dir: v3(0, Math.sin(up), Math.cos(up)), planted: true, k };
  }
  // ayun: posisi relatif terhadap panggul → tumit naik tinggi di belakang → lutut maju → mendarat
  const k = (c - stance) / (1 - stance);
  const tOff = (n + ph + stance) * T;
  const tOn = (n + 1 + ph) * T;
  const zP = runDist(t);
  const pEnd = 0.75;
  const offAnkle = v3(x, RUN.ankleY + RUN.toe * Math.sin(pEnd), plantZ(n) + RUN.toe - RUN.toe * Math.cos(pEnd));
  const rel0 = offAnkle.z - runDist(tOff);
  const rel3 = plantZ(n + 1) - runDist(tOn);
  const relZ = spline([rel0, -0.42, -0.12, 0.34, rel3], k);
  const y = spline([offAnkle.y, 0.42, 0.4, 0.2, RUN.ankleY], k);
  // ujung kaki: menunduk saat menolak → menunjuk ke belakang-bawah saat tumit naik → rata saat mendarat
  const pitch = spline([pEnd, 1.1, 0.9, 0.25, -0.1], k);
  return { ankle: v3(x, y, zP + relZ), dir: v3(0, -Math.sin(pitch), Math.cos(pitch)), planted: false, k };
};

const ik2 = (a: THREE.Vector3, t: THREE.Vector3, l1: number, l2: number, pole: THREE.Vector3) => {
  const d = t.clone().sub(a);
  const dist = THREE.MathUtils.clamp(d.length(), Math.abs(l1 - l2) + 1e-4, l1 + l2 - 1e-4);
  const dir = d.lengthSq() > 1e-10 ? d.normalize() : v3(0, -1, 0);
  const x = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const pp = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir)));
  if (pp.lengthSq() < 1e-8) pp.set(0, 0, 1);
  pp.normalize();
  return a.clone().add(dir.multiplyScalar(x)).add(pp.multiplyScalar(h));
};
const softMin = (a: number, b: number, k: number) => {
  const m = Math.min(a, b);
  return m - k * Math.log(Math.exp((m - a) / k) + Math.exp((m - b) / k));
};

export const runGait = (t: number, o: { look?: number } = {}): Frame => {
  const w = (2 * Math.PI * t) / RUN.T;
  const zB = runDist(t);
  const fl = runFootAt(t, "l");
  const fr = runFootAt(t, "r");
  // naik-turun: terendah di tengah fase menapak (dua kali per siklus)
  const mid = RUN.stance / 2;
  const bobY = RUN.hiY - RUN.bob * 0.5 * (1 + Math.cos(2 * Math.PI * 2 * (t / RUN.T - mid)));
  const sway = 0.012 * Math.sin(w + Math.PI / 2);
  const maxLeg = (M.thigh + M.shin) * 0.997;
  const reachY = (f: RunFoot, sd: number) => {
    if (!f.planted) return 9;
    const dx = sway + sd * M.hipHalf - f.ankle.x;
    const dz = zB - f.ankle.z;
    return f.ankle.y + M.hipDown + Math.sqrt(Math.max(0.05, maxLeg * maxLeg - dx * dx - dz * dz));
  };
  const Py = softMin(softMin(bobY, reachY(fl, 1), 0.008), reachY(fr, -1), 0.008);
  const P = v3(sway, Py, zB);
  const yaw = 0.12 * Math.cos(w);
  const L = v3(Math.cos(yaw), 0.02 * Math.sin(w), Math.sin(yaw)).normalize();
  const U = v3(0, 1, 0.06).normalize();
  const torso = v3(0.01 * Math.sin(w), Math.cos(RUN.lean), Math.sin(RUN.lean)).normalize();

  const legs = {} as Record<"l" | "r", LegT>;
  for (const [s, f] of [
    ["l", fl],
    ["r", fr],
  ] as const) {
    const sd = s === "l" ? 1 : -1;
    const hip = P.clone().addScaledVector(L, sd * M.hipHalf).addScaledVector(U, -M.hipDown);
    const kn = ik2(hip, f.ankle, M.thigh, M.shin, v3(sd * 0.05, 0.1, 1));
    const an = kn.clone().add(f.ankle.clone().sub(kn).normalize().multiplyScalar(M.shin));
    legs[s] = { thigh: kn.clone().sub(hip).normalize(), shin: an.sub(kn).normalize(), foot: f.dir.clone(), kw: 0 };
  }
  const arm = (s: "l" | "r"): ArmT => {
    const sd = s === "l" ? 1 : -1;
    const a = -sd * RUN.armSwing * Math.cos(w); // berlawanan dengan kaki sisi yang sama
    const el = RUN.elbow + 0.15 * Math.sin(w * sd);
    const upper = v3(sd * 0.12, -Math.cos(a), Math.sin(a)).normalize();
    const fore = v3(-sd * 0.1, -Math.cos(a + el), Math.sin(a + el)).normalize();
    return {
      upper,
      fore,
      hand: fore.clone().add(v3(-sd * 0.1, 0.05, 0)).normalize(),
      w: 0,
      pole: v3(sd * 0.3, 0, -1).normalize(),
      palm: v3(-sd, 0, 0),
      fingers: "fist",
      ear: 0,
    };
  };
  const look = o.look ?? 0;
  return {
    P,
    L,
    U,
    torso,
    neck: v3(0, 1, 0.02 + 0.3 * look).normalize(),
    head: v3(0, 1, -0.06 + 0.5 * look).normalize(),
    headYaw: 0,
    l: arm("l"),
    r: arm("r"),
    lLeg: legs.l,
    rLeg: legs.r,
    floorHands: { l: false, r: false },
  };
};
