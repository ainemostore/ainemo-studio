/**
 * Program A · JONGKOK + MENGANGKAT BENDA (kardus) prosedural untuk manekin — teknik angkat yang benar:
 * kaki dibuka selebar bahu, jongkok dengan punggung lurus & lutut membuka ke samping (benda di antara lutut),
 * tangan mendekat dari sisi luar lalu MENJEPIT sisi kardus (telapak rebah di sisi, tidak menembus),
 * berdiri dengan dorongan kaki sambil kardus tetap dekat badan, lalu dibawa setinggi pinggang.
 * Telapak kaki diam di lantai (IK). Ruang lokal: +z depan, +x kiri, +y atas. Asal = lantai di antara kedua kaki.
 * `liftBox(t)` mengembalikan `{ frame, box }` — box = pusat & ukuran kardus untuk digambar adegan.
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
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ramp = (t: number, a: number, b: number) => smooth((t - a) / (b - a));

export const LIFT = {
  /** ukuran kardus (m): lebar x, tinggi y, dalam z */
  box: { w: 0.34, h: 0.32, d: 0.28 },
  /** pusat kardus di lantai (z) — di depan, di antara lutut saat jongkok */
  boxZ: 0.36,
  /** posisi bawa: pusat kardus setinggi pinggang, dekat badan */
  carry: { y: 0.98, z: 0.27 },
  footX: 0.2,
  ankleY: 0.06,
  standY: 0.945,
  /** panggul saat jongkok (turun & mundur) */
  squat: { y: 0.4, z: -0.14 },
  /** condong badan maksimum saat jongkok (rad) — punggung tetap lurus */
  lean: 0.95,
  /** jadwal (dtk): mulai jongkok, tangan menjepit, mulai berdiri, selesai berdiri */
  tl: { down: 0.25, grip: 1.25, up: 1.6, top: 2.8 },
  /** total durasi klip (dtk) */
  T: 3.4,
  /** lengan tergantung: komponen samping lengan atas / bawah */
  armOut: 0.1,
  foreOut: 0.06,
  /** kapsul tubuh yang tak boleh dimasuki kardus: paha, betis, panggul, perut (jari-jari m) */
  thighR: [0.062, 0.046] as [number, number],
  shinR: [0.044, 0.03] as [number, number],
  pelvisR: 0.085,
  pelvisHalf: 0.07,
  bellyFwd: 0.13,
  bellyR: 0.08,
  bellyHalf: 0.04,
  /** jarak pusat telapak dari sisi kardus (setengah tebal tangan + celah) */
  handGap: 0.019,
};
export type LiftCfg = typeof LIFT;
/** opsi tubuh lain: ukuran `d` + parameter angkat `c`; kosong = manekin (ACC, tidak berubah) */
export type LiftOpt = { d?: ActorDims; c?: Partial<LiftCfg> };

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

const LIFT0 = LIFT;
export type LiftState = { frame: Frame; box: { c: THREE.Vector3; w: number; h: number; d: number }; held: boolean };

export const liftBox = (t: number, o: LiftOpt = {}): LiftState => {
  const LIFT = { ...LIFT0, ...(o.c ?? {}) };
  const M = o.d ?? MAN;
  const { tl, box } = LIFT;
  const down = ramp(t, tl.down, tl.grip - 0.1); // 0 berdiri → 1 jongkok
  const up = ramp(t, tl.up, tl.top); // 0 jongkok → 1 berdiri lagi
  const squatK = down * (1 - up);
  const grip = ramp(t, tl.grip - 0.35, tl.grip); // tangan masuk menjepit
  const held = t >= tl.grip;

  // panggul & badan
  const body = (sq: number, upK: number) => {
    const ln = lerp(0.05, LIFT.lean, sq) * (1 - upK) + lerp(0.05, -0.02, upK) * upK;
    const P0 = v3(0, lerp(LIFT.standY, LIFT.squat.y, sq), lerp(0, LIFT.squat.z, sq));
    const maxLeg = (M.thigh + M.shin) * 0.997;
    let Py = P0.y;
    for (const sd of [1, -1]) {
      const dx = sd * M.hipHalf - sd * LIFT.footX;
      const h = Math.sqrt(Math.max(0.02, maxLeg * maxLeg - dx * dx - P0.z * P0.z));
      Py = Math.min(Py, LIFT.ankleY + M.hipDown + h);
    }
    const P = v3(0, Py, P0.z);
    const tilt = ln * 0.5;
    const U = v3(0, Math.cos(tilt), Math.sin(tilt));
    const torso = v3(0, Math.cos(ln), Math.sin(ln));
    const fwd = v3().crossVectors(v3(1, 0, 0), torso).normalize();
    // titik tengah kedua bahu
    const S = P.clone().addScaledVector(U, M.spineUp).addScaledVector(torso, M.shoulderUp - M.spineUp);
    return { lean: ln, P, U, torso, fwd, S };
  };
  const B = body(squatK, up);
  const { lean, P, U, torso } = B;
  const L = v3(1, 0, 0);

  // kaki: telapak diam, ujung kaki sedikit membuka; lutut membuka ke samping (searah jari kaki)
  const legs = {} as Record<"l" | "r", LegT>;
  for (const s of ["l", "r"] as const) {
    const sd = s === "l" ? 1 : -1;
    const hip = P.clone().addScaledVector(L, sd * M.hipHalf).addScaledVector(U, -M.hipDown);
    const an = v3(sd * LIFT.footX, LIFT.ankleY, 0);
    const kn = ik2(hip, an, M.thigh, M.shin, v3(sd * 0.75, 0.15, 1));
    const an2 = kn.clone().add(an.clone().sub(kn).normalize().multiplyScalar(M.shin));
    legs[s] = { thigh: kn.clone().sub(hip).normalize(), shin: an2.sub(kn).normalize(), foot: v3(sd * 0.28, 0, 1).normalize(), kw: 0 };
  }

  // kardus: diam di lantai sampai dijepit; lalu ikut badan dengan konfigurasi lengan saat menjepit (tangan tak pernah
  // lepas), dan setelah kaki hampir lurus ditarik ke posisi bawa setinggi pinggang
  const floorC = v3(0, box.h / 2, LIFT.boxZ);
  const G = body(1, 0);
  // lengan tergantung dari bahu: kardus mengikuti bahu (arah dunia tetap), jadi naik lurus & tetap dekat badan
  const rel = floorC.clone().sub(G.S);
  const onBody = B.S.clone().add(rel);
  const carryK = ramp(t, tl.top - 0.55, tl.top + 0.25);
  const boxC = held ? onBody.lerp(v3(0, LIFT.carry.y, LIFT.carry.z), carryK) : floorC;
  if (boxC.y < box.h / 2) boxC.y = box.h / 2;
  // kardus tak boleh masuk ke paha/panggul: dorong ke depan sampai sisi dalamnya di depan permukaan tubuh (+1,5 cm)
  if (held) {
    let front = -9;
    const consider = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number) => {
      for (let i = 0; i <= 12; i++) {
        const k = i / 12;
        const p = a.clone().lerp(b, k);
        const r = r0 + (r1 - r0) * k;
        if (p.y + r > boxC.y - box.h / 2 && p.y - r < boxC.y + box.h / 2 && Math.abs(p.x) - r < box.w / 2) front = Math.max(front, p.z + r);
      }
    };
    for (const s of ["l", "r"] as const) {
      const sd = s === "l" ? 1 : -1;
      const hip = P.clone().addScaledVector(L, sd * M.hipHalf).addScaledVector(U, -M.hipDown);
      const kn = hip.clone().addScaledVector(legs[s].thigh, M.thigh);
      consider(hip, kn, LIFT.thighR[0], LIFT.thighR[1]);
      consider(kn, kn.clone().addScaledVector(legs[s].shin, M.shin), LIFT.shinR[0], LIFT.shinR[1]);
    }
    const pl = P.clone().addScaledVector(U, -0.01);
    consider(pl.clone().addScaledVector(L, LIFT.pelvisHalf), pl.clone().addScaledVector(L, -LIFT.pelvisHalf), LIFT.pelvisR, LIFT.pelvisR);
    const belly = P.clone().addScaledVector(U, M.spineUp).addScaledVector(torso, LIFT.bellyFwd);
    consider(belly.clone().addScaledVector(L, LIFT.bellyHalf), belly.clone().addScaledVector(L, -LIFT.bellyHalf), LIFT.bellyR, LIFT.bellyR);
    boxC.z = Math.max(boxC.z, front + box.d / 2 + 0.015);
  }

  // tangan: telapak menghadap sisi kardus, dayung tegak menurun sepanjang sisi; pusat dayung = sisi + tebal/2 + celah
  const reachK = ramp(t, tl.down + 0.3, tl.grip - 0.3); // tangan mulai menuju kardus
  const arm = (s: "l" | "r"): ArmT => {
    const sd = s === "l" ? 1 : -1;
    const sideX = sd * (box.w / 2 + LIFT.handGap);
    const out = (1 - grip) * 0.08; // mendekat dari luar
    const lift = (1 - grip) * 0.05;
    const center = boxC.clone().add(v3(sideX + sd * out, 0.02 + lift, 0));
    const hand = v3(0, -1, 0.12).normalize();
    const wrist = center.clone().addScaledVector(hand, -0.085);
    const hang = 0.1;
    return {
      upper: v3(sd * LIFT.armOut, -Math.cos(hang), Math.sin(hang)).normalize(),
      fore: v3(sd * LIFT.foreOut, -Math.cos(hang + 0.2), Math.sin(hang + 0.2)).normalize(),
      hand: v3(-sd * 0.05, -1, 0.1).normalize().lerp(hand, reachK).normalize(),
      target: wrist,
      w: reachK,
      // siku: keluar saat menjepit di lantai, turun & merapat ke badan saat membawa
      pole: v3(sd * 1, -0.25, -0.35).lerp(v3(sd * 0.3, -1, -0.45), carryK).normalize(),
      palm: reachK > 0.02 ? v3(-sd, 0, 0) : null,
      fingers: held ? "grip" : "relaxed",
      ear: 0,
    };
  };
  // kepala: menatap kardus saat jongkok, lalu ke depan
  const headA = lean * 0.7 + 0.3 * squatK;
  const frame: Frame = {
    P,
    L,
    U,
    torso,
    neck: v3(0, Math.cos(lean * 0.7), Math.sin(lean * 0.7)),
    head: v3(0, Math.cos(headA), Math.sin(headA)),
    headYaw: 0,
    l: arm("l"),
    r: arm("r"),
    lLeg: legs.l,
    rLeg: legs.r,
    floorHands: { l: false, r: false },
  };
  return { frame, box: { c: boxC, w: box.w, h: box.h, d: box.d }, held };
};
