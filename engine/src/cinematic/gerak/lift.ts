/**
 * Program A · gerak manekin untuk video "Posisi Tubuh Paling Aman Jika Lift Jatuh Bebas" (2026-12-14), prosedural tanpa mocap:
 * - `crouchFrame(k)`      berdiri → jongkok siap (lutut ditekuk, tapak diam), lengan di depan menyeimbangkan.
 * - `jumpMotion(t)`       jongkok → menolak → melayang (parabola); tapak diam selama menapak. → { frame, lift }
 * - `supineFrame(o)`      telentang rata di lantai (kepala ke −z lokal), lengan di sisi badan; `guard` 0..1 = kedua
 *                         lengan bawah menyilang di atas wajah (telapak rebah, tidak menembus kepala).
 * - `floatFrame(t)`       melayang tanpa bobot (postur netral astronaut: lutut & panggul menekuk, lengan mengambang).
 * - `grabRail(t, rail)`   dari melayang: tangan kanan meraih pegangan → genggam → menarik badan turun ke lantai. → { frame, lift }
 * Ruang lokal: +z depan, +x kiri, +y atas. Semua dari `t` (deterministik). Diperiksa dengan `checkMotion` (qa.ts).
 */
import * as THREE from "three";
import type { ArmT, Frame, LegT } from "../actor.tsx";
import { MANNEQUIN as M } from "../manekin.tsx";
import { STAND, standFrame } from "./tunjuk.ts";

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const k = clamp01(x);
  return k * k * k * (k * (k * 6 - 15) + 10);
};
const ramp = (t: number, a: number, b: number) => smooth((t - a) / (b - a));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const nl = (a: THREE.Vector3, b: THREE.Vector3, k: number) => a.clone().lerp(b, k).normalize();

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

/** kaki dengan IK: pergelangan di `an` (ruang lokal), lutut ke arah `pole` */
const legIK = (P: THREE.Vector3, L: THREE.Vector3, U: THREE.Vector3, sd: number, an: THREE.Vector3, pole: THREE.Vector3, foot: THREE.Vector3): LegT => {
  const hip = P.clone().addScaledVector(L, sd * M.hipHalf).addScaledVector(U, -M.hipDown);
  const kn = ik2(hip, an, M.thigh, M.shin, pole);
  const an2 = kn.clone().add(an.clone().sub(kn).normalize().multiplyScalar(M.shin));
  return { thigh: kn.clone().sub(hip).normalize(), shin: an2.sub(kn).normalize(), foot: foot.clone().normalize(), kw: 0 };
};

const arm = (sd: number, upper: THREE.Vector3, fore: THREE.Vector3, hand: THREE.Vector3, pole: THREE.Vector3, palm: THREE.Vector3 | null = null): ArmT => ({
  upper: upper.clone().normalize(),
  fore: fore.clone().normalize(),
  hand: hand.clone().normalize(),
  w: 0,
  pole: pole.clone().normalize(),
  palm,
  fingers: "relaxed",
  ear: 0,
});

// ============================================================================ jongkok siap
/** lengan untuk jongkok: maju-turun di luar lutut (tidak menyentuh paha) */
const crouchArm = (sd: number, k: number, swing: number) => {
  // swing −1 = diayun ke belakang (ancang-ancang), 0 = di depan, +1 = terangkat ke atas-depan (menolak)
  const back = v3(sd * 0.3, -0.85, -0.45);
  const front = v3(sd * 0.42, -0.55, 0.75);
  const up = v3(sd * 0.25, 0.75, 0.55);
  const hang = v3(sd * 0.1, -1, 0.04);
  let u = hang.clone().lerp(front, k);
  if (swing < 0) u = u.lerp(back, -swing);
  if (swing > 0) u = u.lerp(up, swing);
  const fore = u.clone().add(v3(0, 0.15, 0.25)).normalize();
  return arm(sd, u, fore, fore.clone().add(v3(0, 0, 0.1)), v3(sd * 0.3, -0.4, -1));
};

/** berdiri → jongkok siap. k 0..1 (1 = panggul turun 30 cm), `depth` mengatur dalamnya jongkok */
export const crouchFrame = (k: number, o: { depth?: number; swing?: number; lean?: number } = {}): Frame => {
  const depth = o.depth ?? 0.3;
  const f = standFrame();
  const P = v3(0, STAND.Py - depth * k, -0.1 * k);
  const L = v3(1, 0, 0);
  const U = nl(v3(0, 1, 0), v3(0, 0.8, 0.6), k * 0.55);
  const torso = nl(v3(0, 1, 0.04), v3(0, 0.75, 0.66), k * (o.lean ?? 0.85));
  const legs = (["l", "r"] as const).map((s) => {
    const sd = s === "l" ? 1 : -1;
    return legIK(P, L, U, sd, v3(sd * STAND.footX, STAND.ankleY, 0), v3(sd * 0.18, 0, 1), v3(sd * 0.12, 0, 1));
  });
  return {
    ...f,
    P,
    L,
    U,
    torso,
    neck: nl(v3(0, 1, 0.12), v3(0, 0.9, 0.45), k * 0.6),
    head: nl(v3(0, 1, 0.04), v3(0, 0.95, 0.3), k * 0.5),
    l: crouchArm(1, k, o.swing ?? 0),
    r: crouchArm(-1, k, o.swing ?? 0),
    lLeg: legs[0],
    rLeg: legs[1],
  };
};

// ============================================================================ lompat
export const JUMP = { down: [0.0, 0.55], push: [0.55, 0.78], T: 1.7, apex: 0.34 };
/** lompat vertikal. `lift` = tinggi tubuh di atas lantai (m) untuk `at.ground` */
export const jumpMotion = (t: number, o: { apex?: number } = {}): { frame: Frame; lift: number } => {
  const [d0, d1] = JUMP.down;
  const [p0, p1] = JUMP.push;
  const apex = o.apex ?? JUMP.apex;
  if (t < p0) {
    const k = ramp(t, d0, d1);
    return { frame: crouchFrame(k, { swing: -ramp(t, d0 + 0.1, d1) }), lift: 0 };
  }
  if (t < p1) {
    // menolak: panggul naik ke tinggi berdiri, lengan mengayun ke atas
    const k = 1 - ramp(t, p0, p1);
    return { frame: crouchFrame(k, { swing: lerp(-1, 1, ramp(t, p0, p1)) }), lift: 0 };
  }
  // melayang: parabola dari lepas landas (v0 dari tinggi puncak)
  const g = 9.81;
  const v0 = Math.sqrt(2 * g * apex);
  const ta = t - p1;
  const h = Math.max(0, v0 * ta - 0.5 * g * ta * ta);
  const f = crouchFrame(0, { swing: 1 });
  // di udara kaki sedikit menekuk & jari kaki menunjuk ke bawah
  const P = f.P.clone();
  const legs = (["l", "r"] as const).map((s) => {
    const sd = s === "l" ? 1 : -1;
    return legIK(P, f.L, f.U, sd, v3(sd * STAND.footX, STAND.ankleY + 0.04, -0.02), v3(sd * 0.15, 0, 1), v3(sd * 0.1, -0.6, 0.8));
  });
  return { frame: { ...f, lLeg: legs[0], rLeg: legs[1] }, lift: h };
};

// ============================================================================ telentang
export const SUPINE = { Py: 0.1 };
/** telentang rata: kepala ke −z, kaki ke +z; `guard` 0..1 lengan bawah menyilang di atas wajah */
export const supineFrame = (o: { guard?: number; breathe?: number } = {}): Frame => {
  const f = standFrame();
  const P = v3(0, SUPINE.Py, 0);
  const L = v3(1, 0, 0);
  const U = v3(0, 0.02, -1).normalize();
  const torso = v3(0, 0.02 + (o.breathe ?? 0) * 0.01, -1).normalize();
  const legs = (["l", "r"] as const).map((s) => {
    const sd = s === "l" ? 1 : -1;
    const hip = P.clone().addScaledVector(L, sd * M.hipHalf).addScaledVector(U, -M.hipDown);
    const an = v3(hip.x + sd * 0.05, 0.075, hip.z + M.thigh + M.shin - 0.02);
    return legIK(P, L, U, sd, an, v3(sd * 0.05, 1, 0), v3(sd * 0.25, 1, 0.25));
  });
  const side = (sd: number) => arm(sd, v3(sd * 0.38, -0.08, 1), v3(sd * 0.25, -0.08, 1), v3(sd * 0.12, -0.06, 1), v3(sd * 1, 0.3, 0), v3(0, -1, 0));
  let l = side(1);
  let r = side(-1);
  const g = clamp01(o.guard ?? 0);
  if (g > 0) {
    // kepala: pusat ≈ leher + 0,22 ke −z; wajah menghadap +y.
    // Lintasan melengkung ke luar & ke atas terlebih dahulu (sebelum masuk ke atas wajah) agar tidak menyapu panggul/dada.
    const base = P.clone().addScaledVector(U, M.spineUp);
    const neck = base.clone().addScaledVector(torso, M.spine);
    const headC = neck.clone().add(v3(0, 0.03, -0.21));
    const shOf = (sd: number) => base.clone().addScaledVector(torso, M.shoulderUp - M.spineUp).addScaledVector(L, sd * M.shoulderHalf);
    const guardArm = (sd: number): ArmT => {
      const sh = shOf(sd);
      const restWr = sh.clone().addScaledVector(v3(sd * 0.38, -0.08, 1).normalize(), M.upper).addScaledVector(v3(sd * 0.25, -0.08, 1).normalize(), M.fore);
      const midWr = sh.clone().add(v3(sd * 0.28, 0.34, 0.02));
      const endWr = headC.clone().add(v3(-sd * 0.09, 0.24 + (sd > 0 ? 0.028 : 0), -0.01));
      const g2 = smooth(g);
      // kurva kuadratik Bezier: restWr → midWr (melengkung ke atas-luar) → endWr (di atas wajah)
      const q1 = restWr.clone().lerp(midWr, g2);
      const q2 = midWr.clone().lerp(endWr, g2);
      const wr = q1.lerp(q2, g2);
      const handStart = v3(sd * 0.12, -0.06, 1).normalize();
      const handMid = v3(sd * 0.1, 0.6, -0.8).normalize();
      const handEnd = v3(-sd * 1, 0.06, -0.2).normalize();
      const hand = g2 < 0.5 ? nl(handStart, handMid, g2 * 2) : nl(handMid, handEnd, (g2 - 0.5) * 2);
      return {
        ...side(sd),
        target: wr,
        w: 1,
        hand,
        palm: v3(0, -1, 0),
        pole: v3(sd * 1, 0.55, 0.35).normalize(),
      };
    };
    l = guardArm(1);
    r = guardArm(-1);
  }
  return {
    ...f,
    P,
    L,
    U,
    torso,
    neck: v3(0, 0.22, -1).normalize(),
    head: v3(0, 0.18, -1).normalize(),
    l,
    r,
    lLeg: legs[0],
    rLeg: legs[1],
  };
};

// ============================================================================ melayang tanpa bobot
/** postur netral tanpa bobot (seperti astronaut): panggul & lutut menekuk ringan, lengan mengambang setinggi dada */
export const floatFrame = (t: number): Frame => {
  const f = standFrame();
  const b = Math.sin(t * 1.3);
  const P = v3(0, STAND.Py, 0);
  const L = v3(1, 0, 0);
  const U = v3(0, 1, -0.12).normalize();
  const torso = v3(0, 1, 0.08 + 0.03 * b).normalize();
  const legs = (["l", "r"] as const).map((s) => {
    const sd = s === "l" ? 1 : -1;
    const ph = s === "l" ? 0 : 1.1;
    const an = v3(sd * (0.15 + 0.02 * Math.sin(t * 1.1 + ph)), 0.2 + 0.03 * Math.sin(t * 0.9 + ph), -0.12 + 0.04 * Math.sin(t * 1.2 + ph));
    return legIK(P, L, U, sd, an, v3(sd * 0.2, 0.2, 1), v3(sd * 0.1, -0.45, 1));
  });
  const fl = (sd: number) => {
    const ph = sd > 0 ? 0 : 0.9;
    const u = v3(sd * 0.75, -0.25 + 0.1 * Math.sin(t * 1.4 + ph), 0.45).normalize();
    const fo = v3(sd * 0.35, 0.05 + 0.12 * Math.sin(t * 1.2 + ph), 1).normalize();
    return arm(sd, u, fo, v3(sd * 0.1, 0.1, 1), v3(sd * 0.4, -1, -0.2), v3(0, -1, 0.15).normalize());
  };
  return {
    ...f,
    P,
    L,
    U,
    torso,
    neck: v3(0, 1, 0.18).normalize(),
    head: v3(0, 1, 0.1 + 0.04 * Math.sin(t * 0.8)).normalize(),
    l: fl(1),
    r: fl(-1),
    lLeg: legs[0],
    rLeg: legs[1],
  };
};
/** tinggi ujung kaki terendah (m) relatif ruang lokal frame melayang (untuk menurunkan badan sampai menapak) */
export const FLOAT_FOOT = 0.2 - 0.03;

/** berdiri → jongkok lutut ditekuk dengan kedua lengan melindungi kepala (posisi brace alternatif fisikawan) */
export const braceFrame = (k: number): Frame => {
  const f = crouchFrame(k, { depth: 0.34, lean: 0.95 });
  const base = f.P.clone().addScaledVector(f.U, M.spineUp);
  const neck = base.clone().addScaledVector(f.torso, M.spine);
  const headC = neck.clone().addScaledVector(f.neck, 0.09).addScaledVector(f.head, 0.13);
  const mk = (sd: number): ArmT => {
    const wr = headC.clone().add(v3(sd * 0.2, 0.02, 0.11));
    return {
      ...(sd > 0 ? f.l : f.r),
      target: wr,
      w: smooth(k),
      hand: v3(-sd * 0.1, 0.95, 0.25).normalize(),
      palm: v3(-sd * 0.9, 0, -0.4).normalize(),
      pole: v3(sd * 0.85, -0.4, 0.45).normalize(),
      fingers: "flat",
    };
  };
  return { ...f, l: mk(1), r: mk(-1) };
};

// ============================================================================ meraih pegangan & menarik badan
export const GRAB = { reach: [0.15, 0.9], hold: 1.05, pull: [1.15, 2.25], T: 2.6, lift0: 0.26 };
/**
 * `rail` = titik tengah pegangan di ruang DUNIA-lokal kabin relatif posisi lantai manekin (x,z sama dengan ruang manekin,
 * y = tinggi pegangan dari lantai). Badan melayang setinggi `lift`, kedua tangan meraih pegangan → genggam → menarik badan
 * turun sampai kaki menapak lantai. Tangan tetap menempel di pegangan sepanjang tarikan (sasaran lokal = rail − lift).
 */
export const grabRail = (t: number, rail: THREE.Vector3): { frame: Frame; lift: number } => {
  const [r0, r1] = GRAB.reach;
  const [q0, q1] = GRAB.pull;
  const pull = ramp(t, q0, q1);
  const lift = lerp(GRAB.lift0, 0, pull);
  const f = floatFrame(t);
  const w = ramp(t, r0, r1);
  // saat badan ditarik turun ke lantai, pergelangan kaki ikut turun menapak lantai (y = 0.06)
  const legs = (["l", "r"] as const).map((s) => {
    const sd = s === "l" ? 1 : -1;
    const ph = s === "l" ? 0 : 1.1;
    const anFloat = v3(sd * (0.15 + 0.02 * Math.sin(t * 1.1 + ph)), 0.2 + 0.03 * Math.sin(t * 0.9 + ph), -0.12 + 0.04 * Math.sin(t * 1.2 + ph));
    const anLand = v3(sd * STAND.footX, STAND.ankleY, 0.02);
    const an = anFloat.lerp(anLand, pull);
    const foot = nl(v3(sd * 0.1, -0.45, 1), v3(sd * 0.12, 0, 1), pull);
    return legIK(f.P, f.L, f.U, sd, an, v3(sd * 0.2, 0.1, 1), foot);
  });
  const grabSide = (sd: number, baseArm: ArmT): ArmT => {
    const top = v3(rail.x + sd * 0.19, rail.y - lift + 0.035, rail.z);
    const handDir = v3(0, -0.15, 1).normalize();
    const wr = top.clone().addScaledVector(handDir, -0.085);
    return {
      ...baseArm,
      target: wr,
      w,
      hand: nl(baseArm.hand, handDir, w),
      palm: nl(baseArm.palm ?? v3(0, -1, 0), v3(0, -1, 0), w),
      pole: nl(baseArm.pole, v3(sd * 0.9, -0.6, -0.4), w),
      fingers: w > 0.6 ? "grip" : "relaxed",
    };
  };
  return { frame: { ...f, l: grabSide(1, f.l), r: grabSide(-1, f.r), lLeg: legs[0], rLeg: legs[1] }, lift };
};
