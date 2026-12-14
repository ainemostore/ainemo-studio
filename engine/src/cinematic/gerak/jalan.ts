/**
 * Program A · Siklus JALAN prosedural untuk manekin (tanpa mocap), pola sama dengan `merangkak.ts`.
 * Langkah nyata: tumit menapak → telapak rata (tapak DIAM di lantai) → tumit naik, bertumpu di jari → kaki terangkat
 * dan diayun ke depan → tumit menapak lagi. Kaki kiri & kanan berselang setengah siklus; lengan berayun berlawanan
 * dengan kaki di sisinya; pinggul naik-turun & bergeser ke atas kaki tumpu.
 * Ruang lokal manekin: +z = depan, +x = kiri, +y = atas. Semua dihitung dari waktu t (deterministik).
 * Kaki memakai IK dua ruas (pinggul → pergelangan) agar tapak tumpu tidak meluncur.
 */
import * as THREE from "three";
import type { ActorDims, ArmT, Frame, LegT } from "../actor.tsx";
import { MANNEQUIN as MAN } from "../manekin.tsx";

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const k = clamp01(x);
  return k * k * k * (k * (k * 6 - 15) + 10);
};

export const WALK = {
  /** detik per siklus penuh (2 langkah) */
  T: 1.2,
  /** panjang satu langkah (m): jarak tapak kiri → tapak kanan berikutnya */
  step: 0.5,
  /** porsi siklus saat kaki menapak (sisanya diayun) */
  stance: 0.6,
  /** porsi akhir fase tumpu saat tumit naik (bertumpu di jari) */
  heelOff: 0.25,
  /** tinggi angkat kaki ayun (m) */
  lift: 0.05,
  /** jarak samping tapak dari garis tengah (m) */
  footX: 0.1,
  /** tinggi pergelangan saat telapak rata (dasar telapak menyentuh lantai) */
  ankleY: 0.06,
  /** pergelangan → ujung jari (titik tumpu saat tumit naik) */
  toe: 0.185,
  /** fase tumit menapak: kiri 0, kanan 0,5 */
  ph: { l: 0, r: 0.5 },
  /** ayunan lengan (rad) */
  armSwing: 0.32,
  /** lengan menjauh ke samping (komponen samping arah lengan atas / bawah) */
  armOut: 0.1,
  foreOut: 0.06,
  /** geser samping panggul ke atas kaki tumpu (m) */
  sway: 0.022,
};
export type WalkCfg = typeof WALK;
/** opsi gerak jalan: tubuh lain memberi ukuran `d` + parameter langkah `w`; kosong = manekin (ACC, tidak berubah) */
export type WalkOpt = { step?: number; T?: number; w?: Partial<WalkCfg>; d?: ActorDims };
const cfg = (o: WalkOpt) => ({ ...WALK, ...(o.w ?? {}) });

/** kecepatan maju (m/dtk) */
export const walkSpeed = (o: WalkOpt = {}) => (2 * (o.step ?? cfg(o).step)) / (o.T ?? cfg(o).T);
/** jarak maju badan pada waktu t (m) */
export const walkDist = (t: number, o: WalkOpt = {}) => walkSpeed(o) * t;

export type FootState = {
  /** posisi pergelangan (ruang manekin, z mengikuti dunia maju) */
  ankle: THREE.Vector3;
  /** arah telapak (pergelangan → jari) */
  dir: THREE.Vector3;
  /** sedang menapak (tapak diam) */
  planted: boolean;
  /** 0..1 di dalam fase (tumpu atau ayun) */
  k: number;
};

/** keadaan satu kaki pada waktu t. Posisi z dalam ruang "dunia berjalan" (badan di z = walkDist). */
export const footAt = (t: number, side: "l" | "r", o: WalkOpt = {}): FootState => {
  const WALK = cfg(o);
  const T = o.T ?? WALK.T;
  const step = o.step ?? WALK.step;
  const v = (2 * step) / T;
  const ph = WALK.ph[side];
  const u = t / T - ph;
  const n = Math.floor(u);
  const c = u - n;
  const sd = side === "l" ? 1 : -1;
  // tapak ke-n menapak di waktu (n+ph)T, di depan pinggul sejauh setengah jarak tempuh selama fase tumpu
  const travel = v * WALK.stance * T;
  const plantZ = (m: number) => v * (m + ph) * T + travel / 2;
  const x = sd * WALK.footX;
  const flatDir = v3(0, 0, 1);
  if (c < WALK.stance) {
    const k = c / WALK.stance;
    const z0 = plantZ(n);
    // awal tumpu: jari sedikit terangkat lalu rata (tumit = poros, pergelangan diam)
    const strike = 1 - smooth(k / 0.15);
    // akhir tumpu: tumit naik, jari jadi poros
    const roll = smooth((k - (1 - WALK.heelOff)) / WALK.heelOff);
    if (roll > 0) {
      const p = 0.42 * roll; // sudut telapak menunduk
      const dir = v3(0, -Math.sin(p), Math.cos(p));
      const toe = v3(x, WALK.ankleY, z0 + WALK.toe);
      return { ankle: toe.clone().addScaledVector(dir, -WALK.toe), dir, planted: true, k };
    }
    const up = 0.22 * strike;
    return { ankle: v3(x, WALK.ankleY, z0), dir: v3(0, Math.sin(up), Math.cos(up)), planted: true, k };
  }
  // fase ayun: dari posisi jari-tumpu tapak n ke tapak n+1
  const k = (c - WALK.stance) / (1 - WALK.stance);
  const pFrom = 0.42;
  const pTo = -0.22;
  const p = pFrom + (pTo - pFrom) * smooth(k * 1.15);
  const dir = v3(0, -Math.sin(p), Math.cos(p));
  const zStart = plantZ(n) + WALK.toe - WALK.toe * Math.cos(pFrom);
  const yStart = WALK.ankleY + WALK.toe * Math.sin(pFrom);
  const zEnd = plantZ(n + 1);
  const yEnd = WALK.ankleY;
  const lift = WALK.lift * Math.sin(Math.PI * Math.min(1, k * 1.1));
  return {
    ankle: v3(x, yStart + (yEnd - yStart) * smooth(k * 1.6) + lift, zStart + (zEnd - zStart) * (0.55 * k * (2 - k) + 0.45 * smooth(k))),
    dir: dir.length() > 0 ? dir.normalize() : flatDir,
    planted: false,
    k,
  };
};

/** IK dua ruas (sama dengan ik2 di human.tsx; disalin agar modul gerak bebas impor berat) */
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

/** minimum halus (tanpa patahan gerak) */
const softMin = (a: number, b: number, k: number) => {
  const m = Math.min(a, b);
  return m - k * Math.log(Math.exp((m - a) / k) + Math.exp((m - b) / k));
};

/** tinggi pusat panggul tertinggi yang masih menjangkau kedua tapak (kaki hampir lurus, tidak pernah terkunci) */
const reachY = (ankle: THREE.Vector3, P: { x: number; z: number }, sd: number, maxLeg: number, M: ActorDims) => {
  const dx = P.x + sd * M.hipHalf - ankle.x;
  const dz = P.z - ankle.z;
  const h2 = maxLeg * maxLeg - dx * dx - dz * dz;
  return ankle.y + M.hipDown + Math.sqrt(Math.max(0.05, h2));
};

/**
 * Frame jalan pada waktu t. `look` 0..1 menunduk/menengok ke depan-bawah, `arms` false = lengan tidak diayun
 * (mis. tangan memegang benda lewat `reach`).
 */
export const walkGait = (t: number, o: { look?: number; arms?: boolean } & WalkOpt = {}): Frame => {
  const WALK = cfg(o);
  const M = o.d ?? MAN;
  const T = o.T ?? WALK.T;
  const w = (2 * Math.PI * t) / T; // 0 = tumit kiri menapak
  const zB = walkDist(t, o);
  const fl = footAt(t, "l", o);
  const fr = footAt(t, "r", o);
  // geser samping ke atas kaki tumpu (kiri tumpu di awal siklus)
  const sway = WALK.sway * Math.sin(w + Math.PI / 2);
  // tinggi panggul: setinggi mungkin, dibatasi jangkauan kedua kaki (memberi naik-turun alami)
  const maxLeg = (M.thigh + M.shin) * 0.997;
  const P0 = { x: sway, z: zB };
  // lutut selalu sedikit menekuk (tidak pernah lurus terkunci) → naik-turun panggul ±4 cm seperti jalan manusia
  const nominal = WALK.ankleY + M.hipDown + maxLeg * 0.999;
  // hanya kaki yang menapak yang membatasi tinggi panggul (kaki ayun bebas menekuk)
  const yL = fl.planted ? reachY(fl.ankle, P0, 1, maxLeg, M) : 9;
  const yR = fr.planted ? reachY(fr.ankle, P0, -1, maxLeg, M) : 9;
  const Py = softMin(softMin(nominal, yL, 0.008), yR, 0.008);
  const P = v3(sway, Py, zB);
  // putaran panggul: sisi kaki depan ikut maju; panggul sisi kaki ayun sedikit turun
  const yaw = 0.07 * Math.cos(w);
  const drop = 0.035 * Math.sin(w);
  const L = v3(Math.cos(yaw), drop, Math.sin(yaw)).normalize();
  const U = v3(-drop * 0.5, 1, 0).normalize();
  const torso = v3(0.015 * Math.sin(w), 1, 0.07).normalize();

  const legs = {} as Record<"l" | "r", LegT>;
  for (const [s, f] of [
    ["l", fl],
    ["r", fr],
  ] as const) {
    const sd = s === "l" ? 1 : -1;
    const hip = P.clone().addScaledVector(L, sd * M.hipHalf).addScaledVector(U, -M.hipDown);
    const kn = ik2(hip, f.ankle, M.thigh, M.shin, v3(sd * 0.08, 0, 1));
    const an = kn.clone().add(f.ankle.clone().sub(kn).normalize().multiplyScalar(M.shin));
    legs[s] = { thigh: kn.clone().sub(hip).normalize(), shin: an.sub(kn).normalize(), foot: f.dir.clone(), kw: 0 };
  }

  const swingOn = o.arms ?? true;
  const arm = (s: "l" | "r"): ArmT => {
    const sd = s === "l" ? 1 : -1;
    // lengan kiri maju saat kaki kanan maju (fase 0,5)
    const a = swingOn ? -sd * WALK.armSwing * Math.cos(w) : 0;
    const elbow = 0.22 + 0.18 * Math.max(0, a);
    const upper = v3(sd * WALK.armOut, -Math.cos(a), Math.sin(a)).normalize();
    const fore = v3(sd * WALK.foreOut, -Math.cos(a + elbow), Math.sin(a + elbow)).normalize();
    return {
      upper,
      fore,
      hand: fore.clone().add(v3(-sd * 0.08, 0, 0.05)).normalize(),
      w: 0,
      pole: v3(sd * 0.3, 0, -1).normalize(),
      palm: null,
      fingers: "relaxed",
      ear: 0,
    };
  };
  const look = o.look ?? 0;
  return {
    P,
    L,
    U,
    torso,
    neck: v3(0, 1, 0.14 + 0.35 * look).normalize(),
    head: v3(-0.02 * Math.sin(w), 1, 0.04 + 0.6 * look).normalize(),
    headYaw: 0,
    l: arm("l"),
    r: arm("r"),
    lLeg: legs.l,
    rLeg: legs.r,
    floorHands: { l: false, r: false },
  };
};

/** QA (program D): posisi tapak yang menapak pada waktu t — dipakai pemeriksa "kaki meluncur" */
export const walkContacts = (t: number, o: WalkOpt = {}) =>
  (["l", "r"] as const).map((s) => ({ side: s, ...footAt(t, s, o) }));
