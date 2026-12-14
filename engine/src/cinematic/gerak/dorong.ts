/**
 * Program A · MENDORONG & MENARIK benda berat (peti di lantai) — prosedural, memakai siklus jalan yang sudah di-ACC.
 * DORONG: kuda-kuda (satu kaki di depan), badan condong ke depan ±25°, kedua telapak REBAH di sisi depan peti setinggi
 *   dada-perut, lalu melangkah pendek & lambat (langkah 0,32 m) — peti meluncur bersama badan.
 * TARIK: badan condong ke belakang ±15°, kedua tangan menggenggam pegangan peti setinggi pinggang, melangkah MUNDUR
 *   (siklus jalan dibalik waktunya) — peti ikut tertarik.
 * Mulai & berhenti dengan percepatan halus (waktu langkah τ dihaluskan), jadi tapak tidak pernah meluncur.
 * Ruang lokal: +z depan, +x kiri, +y atas. `pushPull(t, mode)` → `{ frame, box }` (pusat & ukuran peti).
 */
import * as THREE from "three";
import type { ActorDims, ArmT, Frame, LegT } from "../actor.tsx";
import { MANNEQUIN as MAN } from "../manekin.tsx";
import { footAt, walkDist, walkGait, type WalkCfg } from "./jalan.ts";

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const k = clamp01(x);
  return k * k * k * (k * (k * 6 - 15) + 10);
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


export const PUSH = {
  /** peti kayu (m) */
  box: { w: 0.7, h: 1.2, d: 0.55 },
  gait: { step: 0.32, T: 1.5 },
  /** jarak sisi depan peti dari panggul (dorong) / sisi belakang pegangan (tarik) */
  faceDorong: 0.47,
  faceTarik: 0.4,
  leanDorong: 0.42,
  leanTarik: -0.15,
  /** jadwal (dtk): tangan menempel → mulai melangkah → berhenti */
  tl: { touch: 0.6, go: 0.8, ramp: 0.7, stop: 3.6 },
  T: 4.4,
  /** tinggi pegangan tarik (ujung jari) */
  handleY: 0.98,
  /** lengan tergantung: komponen samping lengan atas / bawah */
  armOut: 0.1,
  foreOut: 0.06,
  /** dorong: jarak pusat telapak dari sisi peti, pergelangan → pusat telapak, jarak samping telapak */
  pushGap: 0.019,
  palmLen: 0.085,
  pushX: 0.2,
  /** dorong: telapak di bawah titik tengah bahu sejauh ini (m) */
  pushDrop: 0.28,
  /** tarik: pergelangan → ujung jari, jarak samping, letak batang dari ujung jari (mundur, turun) */
  handTip: 0.16,
  pullX: 0.17,
  barBack: 0.075,
  barDown: 0.039,
};
export type PushCfg = typeof PUSH;
/** opsi tubuh lain: ukuran `d`, parameter `c`, langkah `w`; kosong = manekin (ACC, tidak berubah) */
export type PushOpt = { d?: ActorDims; c?: Partial<PushCfg>; w?: Partial<WalkCfg> };
const PUSH0 = PUSH;

/** waktu langkah τ: 0 saat diam, naik halus ke kecepatan penuh, lalu melambat sampai diam (tapak tetap terkunci) */
const stepTime = (t: number, PUSH: PushCfg) => {
  const { go, ramp, stop } = PUSH.tl;
  const integ = (x: number) => {
    // ∫ kecepatan; kecepatan = smooth naik di [go, go+ramp], smooth turun di [stop-ramp, stop]
    let acc = 0;
    const n = 60;
    for (let i = 0; i < n; i++) {
      const u = go + ((x - go) * (i + 0.5)) / n;
      const vUp = smooth((u - go) / ramp);
      const vDn = 1 - smooth((u - (stop - ramp)) / ramp);
      acc += Math.min(vUp, vDn) * ((x - go) / n);
    }
    return acc;
  };
  return t <= go ? 0 : integ(Math.min(t, stop + 1));
};

export type PushState = {
  frame: Frame;
  box: { c: THREE.Vector3; w: number; h: number; d: number };
  /** batang pegangan (mode tarik): pusat, panjang, jarak dari sisi peti */
  handle: { c: THREE.Vector3; len: number; standoff: number } | null;
};

export const pushPull = (t: number, mode: "dorong" | "tarik" = "dorong", o: PushOpt = {}): PushState => {
  const PUSH = { ...PUSH0, ...(o.c ?? {}) };
  const M = o.d ?? MAN;
  const HANDLE_Y = PUSH.handleY;
  const pull = mode === "tarik";
  const g = { ...PUSH.gait, w: o.w, d: o.d };
  // fase awal siklus: kaki kiri di depan (kuda-kuda), 0,25 siklus = tumit kanan sedang di belakang
  const tau0 = 0.12 * g.T;
  const tau = tau0 + stepTime(t, PUSH) * (pull ? -1 : 1);
  const base = walkGait(tau, { ...g, arms: false });
  const zB = walkDist(tau, g);

  // badan: condong maju (dorong) atau mundur (tarik), masuk perlahan saat tangan menempel
  const k = smooth(t / PUSH.tl.touch);
  const lean = (pull ? PUSH.leanTarik : PUSH.leanDorong) * k + 0.07 * (1 - k);
  const torso = v3(base.torso.x, Math.cos(lean), Math.sin(lean)).normalize();
  // panggul sedikit turun & ikut condong (posisi kuat)
  const P = base.P.clone().add(v3(0, -0.03 * k, (pull ? 0.02 : -0.03) * k));
  const tilt = lean * 0.35;
  const U = v3(0, Math.cos(tilt), Math.sin(tilt));
  // kaki dihitung ulang dari tapak yang sama (panggul baru) → tapak tetap terkunci
  const legs = {} as Record<"l" | "r", LegT>;
  for (const s of ["l", "r"] as const) {
    const sd = s === "l" ? 1 : -1;
    const f = footAt(tau, s, g);
    const hip = P.clone().addScaledVector(base.L, sd * M.hipHalf).addScaledVector(U, -M.hipDown);
    const kn = ik2(hip, f.ankle, M.thigh, M.shin, v3(sd * 0.08, 0, 1));
    const an = kn.clone().add(f.ankle.clone().sub(kn).normalize().multiplyScalar(M.shin));
    legs[s] = { thigh: kn.clone().sub(hip).normalize(), shin: an.sub(kn).normalize(), foot: f.dir.clone(), kw: 0 };
  }

  // peti: diam sampai badan mulai melangkah, lalu meluncur bersama panggul
  const box = PUSH.box;
  const face = pull ? PUSH.faceTarik : PUSH.faceDorong;
  const boxC = v3(0, box.h / 2, zB + face + box.d / 2);

  // titik tengah bahu (untuk menentukan tinggi tangan)
  const S = P.clone().addScaledVector(U, M.spineUp).addScaledVector(torso, M.shoulderUp - M.spineUp);
  const arm = (s: "l" | "r"): ArmT => {
    const sd = s === "l" ? 1 : -1;
    const reach = smooth((t - 0.1) / (PUSH.tl.touch - 0.1));
    let wrist: THREE.Vector3;
    let hand: THREE.Vector3;
    let palm: THREE.Vector3;
    if (!pull) {
      // telapak rebah di sisi depan peti (normal −z), jari ke atas; pusat dayung = sisi + 1,5 cm + 4 mm
      hand = v3(sd * 0.12, 1, -0.05).normalize();
      palm = v3(0, 0, 1);
      const y = Math.min(box.h - 0.1, S.y - PUSH.pushDrop);
      const center = v3(sd * PUSH.pushX, y, boxC.z - box.d / 2 - PUSH.pushGap);
      wrist = center.addScaledVector(hand, -PUSH.palmLen);
    } else {
      // menggenggam pegangan batang di sisi dekat peti setinggi pinggang: telapak menghadap bawah, jari melingkar
      hand = v3(0, -0.2, 1).normalize();
      palm = v3(0, -1, -0.2).normalize();
      // ujung dayung berhenti 1,2 cm sebelum sisi peti; batang pegangan berada di bawah telapak
      const tip = v3(sd * PUSH.pullX, HANDLE_Y, boxC.z - box.d / 2 - 0.012);
      wrist = tip.addScaledVector(hand, -PUSH.handTip);
    }
    // sebelum menempel: tangan diangkat dari posisi tergantung menuju sasaran (sedikit di depan-atas, lalu menempel)
    wrist = wrist.add(v3(0, 0.06 * (1 - reach), -0.12 * (1 - reach)));
    return {
      upper: v3(sd * PUSH.armOut, -1, 0.05).normalize(),
      fore: v3(sd * PUSH.foreOut, -0.97, 0.25).normalize(),
      hand: v3(-sd * 0.05, -1, 0.1).normalize().lerp(hand, reach).normalize(),
      target: wrist,
      w: reach,
      pole: pull ? v3(sd * 0.5, -1, -0.2).normalize() : v3(sd * 0.6, -1, -0.3).normalize(),
      palm: reach > 0.02 ? palm : null,
      fingers: pull ? "grip" : "flat",
      ear: 0,
    };
  };
  const headA = lean * 0.6 - (pull ? 0 : 0.1);
  const frame: Frame = {
    ...base,
    P,
    U,
    torso,
    neck: v3(0, Math.cos(lean * 0.7), Math.sin(lean * 0.7)),
    head: v3(0, Math.cos(headA), Math.sin(headA)),
    l: arm("l"),
    r: arm("r"),
    lLeg: legs.l,
    rLeg: legs.r,
  };
  // batang pegangan: di bawah pusat telapak (pusat dayung − telapak × (1,5 cm + 1,2 cm))
  const hd = v3(0, -0.2, 1).normalize();
  const pd = v3(0, -1, -0.2).normalize();
  const cTip = v3(0, HANDLE_Y, boxC.z - box.d / 2 - 0.012);
  const hc = cTip.addScaledVector(hd, -PUSH.barBack).addScaledVector(pd, PUSH.barDown);
  const handle = pull ? { c: hc, len: 0.5, standoff: boxC.z - box.d / 2 - hc.z } : null;
  return { frame, box: { c: boxC, w: box.w, h: box.h, d: box.d }, handle };
};
