/**
 * Siklus merangkak prosedural untuk manekin (tanpa mocap). Pola nyata "tangan & lutut":
 * urutan tapak tangan kanan → lutut kiri → tangan kiri → lutut kanan (pasangan diagonal hampir bersamaan).
 * Tiap tapak DIAM di lantai selama fase tumpu, lalu terangkat & dipindah ke depan (fase ayun).
 * Ruang lokal manekin: +z = depan, +x = kiri, +y = atas. Semua dihitung dari waktu t (deterministik).
 */
import * as THREE from "three";
import type { ActorDims, ArmT, Frame, LegT } from "./actor.tsx";
import { MANNEQUIN as MAN } from "./manekin.tsx";

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const smooth = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * k * (k * (k * 6 - 15) + 10);
};

export const GAIT = {
  /** detik per siklus penuh (4 tapak) */
  T: 1.2,
  /** jarak maju per siklus (m) */
  S: 0.26,
  swHand: 0.27,
  swKnee: 0.3,
  /** fase: tangan kanan, lutut kiri, tangan kiri, lutut kanan */
  ph: { rh: 0, lk: 0.1, lh: 0.5, rk: 0.6 },
  /** tinggi pusat lutut & pergelangan kaki di lantai, jarak samping lutut */
  kneeY: 0.055,
  ankleY: 0.045,
  kneeX: 0.115,
  /** kemiringan badan (komponen naik per 1 maju) */
  torsoUp: 0.09,
  /** telapak tangan: geser ke samping dari bahu, tinggi pergelangan, angkatan saat diayun */
  handOut: 0.03,
  handY: 0.022,
  handLift: 0.05,
  /** arah atas leher & kepala (komponen naik per 1 maju) */
  neckUp: 0.4,
  headUp: 0.3,
};
export type GaitCfg = typeof GAIT;
/** opsi tubuh lain: ukuran `d` + parameter `c`; kosong = manekin (tidak berubah) */
export type CrawlOpt = { d?: ActorDims; c?: Partial<GaitCfg> };
const GAIT0 = GAIT;

/** posisi tapak relatif terhadap titik netralnya (m, sumbu z) + angkatan 0..1 */
const limb = (t: number, phase: number, sw: number, GAIT: GaitCfg = GAIT0) => {
  const u = t / GAIT.T - phase;
  const c = u - Math.floor(u);
  const swing = c < sw;
  const s = swing ? smooth(c / sw) : 1;
  return { rel: GAIT.S * (s - c - (0.5 - sw / 2)), lift: swing ? Math.sin((Math.PI * c) / sw) : 0 };
};

/** jarak maju badan pada waktu t (m) */
export const crawlDist = (t: number, o: CrawlOpt = {}) => (({ ...GAIT0, ...(o.c ?? {}) }).S * t) / ({ ...GAIT0, ...(o.c ?? {}) }).T;

export const crawlGait = (t: number, o: { look?: number } & CrawlOpt = {}): Frame => {
  const GAIT = { ...GAIT0, ...(o.c ?? {}) };
  const M = o.d ?? MAN;
  const w = (2 * Math.PI * t) / GAIT.T;
  const zB = crawlDist(t);
  const twist = 0.05 * Math.sin(w);
  const torso = v3(Math.sin(twist) * 0.3, GAIT.torsoUp, 1).normalize();
  const L = v3(1, 0.035 * Math.sin(w + Math.PI / 2), -0.3 * Math.sin(twist)).normalize();
  const U = torso.clone();
  // lutut: tapak di bawah pinggul
  const kL = limb(t, GAIT.ph.lk, GAIT.swKnee, GAIT);
  const kR = limb(t, GAIT.ph.rk, GAIT.swKnee, GAIT);
  const sway = 0.016 * Math.sin(w);
  const dzMax = Math.max(Math.abs(kL.rel), Math.abs(kR.rel)) + 0.01;
  const hipY = GAIT.kneeY + Math.sqrt(M.thigh * M.thigh - dzMax * dzMax);
  const P = v3(sway, hipY + M.hipDown * U.y, zB);
  const legs = {} as Record<"l" | "r", LegT>;
  for (const [s, k] of [
    ["l", kL],
    ["r", kR],
  ] as const) {
    const sd = s === "l" ? 1 : -1;
    const hip = P.clone().addScaledVector(L, sd * M.hipHalf).addScaledVector(U, -M.hipDown);
    const kt = v3(sd * GAIT.kneeX, GAIT.kneeY + 0.05 * k.lift, hip.z + k.rel - 0.02);
    const thigh = kt.clone().sub(hip).normalize();
    const kn = hip.clone().addScaledVector(thigh, M.thigh);
    const knY = Math.max(GAIT.kneeY, kn.y);
    const ankY = GAIT.ankleY + 0.035 * k.lift;
    const dy = ankY - knY;
    const shin = v3(0, dy, -Math.sqrt(Math.max(0, M.shin * M.shin - dy * dy))).normalize();
    legs[s] = { thigh, shin, foot: v3(0, -0.35, -1).normalize(), kw: 0 };
  }
  // tangan: tapak di bawah bahu, dayung rata ke lantai
  const hL = limb(t, GAIT.ph.lh, GAIT.swHand, GAIT);
  const hR = limb(t, GAIT.ph.rh, GAIT.swHand, GAIT);
  const shZ = P.z + M.shoulderUp * torso.z;
  const arm = (s: "l" | "r", h: { rel: number; lift: number }): ArmT => {
    const sd = s === "l" ? 1 : -1;
    const out = 0.2;
    return {
      upper: v3(0, -1, 0),
      fore: v3(0, -1, 0),
      hand: v3(sd * Math.sin(out), -0.35 * h.lift, Math.cos(out)).normalize(),
      target: v3(sd * (M.shoulderHalf + GAIT.handOut), GAIT.handY + GAIT.handLift * h.lift, shZ - 0.02 + h.rel),
      w: 1,
      pole: v3(sd * 0.5, 0, -1).normalize(),
      palm: v3(0, -1, 0),
      fingers: "flat",
      ear: 0,
    };
  };
  const look = o.look ?? 0;
  return {
    P,
    L,
    U,
    torso,
    neck: v3(0, GAIT.neckUp + 0.2 * look, 1).normalize(),
    head: v3(0.06 * Math.sin(w * 0.5), GAIT.headUp + 0.35 * look, 1).normalize(),
    headYaw: 0,
    l: arm("l", hL),
    r: arm("r", hR),
    lLeg: legs.l,
    rLeg: legs.r,
    floorHands: { l: hL.lift === 0, r: hR.lift === 0 },
  };
};
