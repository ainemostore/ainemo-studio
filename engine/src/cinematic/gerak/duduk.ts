/**
 * Program A · DUDUK ↔ BERDIRI prosedural untuk manekin (tanpa mocap).
 * Berdiri dari kursi, urutan nyata: (1) badan condong ke depan, tangan bertumpu di paha → (2) pantat terangkat,
 * panggul bergeser ke atas telapak → (3) lutut & pinggul meluruskan, badan tegak → (4) diam berdiri.
 * Duduk = kebalikannya (badan condong, panggul mundur & turun terkendali ke dudukan).
 * Telapak kaki DIAM di lantai sepanjang gerak (IK dua ruas). Ruang lokal: +z depan, +x kiri, +y atas.
 * Titik asal (0,0,0) = lantai di bawah panggul saat duduk; kursi diletakkan dengan `chairAt()`.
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

export const SIT = {
  /** tinggi dudukan kursi (m) — kursi makan/kantor standar */
  seatH: 0.44,
  /** pusat panggul di atas dudukan saat duduk */
  pelvisOnSeat: 0.085,
  /** tapak: di depan pinggul (sedikit di belakang lutut, posisi siap berdiri) */
  footZ: 0.37,
  footX: 0.12,
  ankleY: 0.06,
  /** durasi berdiri / duduk (dtk) */
  T: 1.9,
  /** condong badan maksimum (rad, ±43°) */
  lean: 0.75,
  /** tinggi panggul berdiri (lutut tidak terkunci) */
  standY: 0.945,
  /** lengan tergantung: komponen samping lengan atas / bawah */
  armOut: 0.1,
  foreOut: 0.06,
  /** jari-jari paha di pangkal / dekat lutut (tempat telapak bertumpu) */
  thighR0: 0.062,
  thighR1: 0.046,
  /** letak telapak di paha (0 = pangkal, 1 = lutut) + tambahan saat condong */
  handFrac: 0.42,
  handFracLean: 0.22,
  /** telapak sedikit ke sisi luar paha (0 = tepat di atas) */
  handOut: 0.34,
};
export type SitCfg = typeof SIT;
/** opsi tubuh lain: ukuran `d` + parameter duduk `c`; kosong = manekin (ACC, tidak berubah) */
export type SitOpt = { d?: ActorDims; c?: Partial<SitCfg> };
const scfg = (o: SitOpt) => ({ ...SIT, ...(o.c ?? {}) });

/** posisi & arah kursi (ruang lokal manekin): pusat dudukan & tinggi, kursi menghadap +z */
export const chairAt = (o: SitOpt = {}) => ({ x: 0, z: -0.05, seatH: scfg(o).seatH });

/** IK dua ruas (sama dengan ik2 di human.tsx) */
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

/**
 * Pose pada kemajuan berdiri u (0 = duduk, 1 = berdiri). Dipakai bersama oleh `standUp` & `sitDown`.
 * `sitting` = true memakai profil duduk (panggul mundur lebih awal, turun terkendali).
 */
export const sitStandPose = (u: number, o: { sitting?: boolean; look?: number } & SitOpt = {}): Frame => {
  const SIT = scfg(o);
  const M = o.d ?? MAN;
  const k = clamp01(u);
  // fase: condong 0–0,4 · pantat terangkat 0,3 · meluruskan 0,4–0,9
  const leanIn = smooth(k / 0.38);
  const leanOut = smooth((k - 0.45) / 0.45);
  const theta = lerp(0.06, SIT.lean, leanIn) * (1 - leanOut) + 0.05 * leanOut;
  const rise = smooth((k - 0.33) / 0.55);
  const fwd = o.sitting ? smooth((k - 0.15) / 0.55) : smooth((k - 0.22) / 0.5);
  const seatedY = SIT.seatH + SIT.pelvisOnSeat;
  // panggul: maju ke atas telapak, lalu naik
  const zEnd = SIT.footZ - 0.04;
  const P0 = v3(0, lerp(seatedY, SIT.standY, rise), lerp(0, zEnd, fwd));
  // batas jangkauan kaki: panggul tak boleh lebih tinggi dari yang bisa dicapai kaki
  const maxLeg = (M.thigh + M.shin) * 0.997;
  const footY = SIT.ankleY;
  let Py = P0.y;
  for (const sd of [1, -1]) {
    const dx = sd * M.hipHalf - sd * SIT.footX;
    const dz = P0.z - SIT.footZ;
    const h = Math.sqrt(Math.max(0.05, maxLeg * maxLeg - dx * dx - dz * dz));
    Py = Math.min(Py, footY + M.hipDown + h);
  }
  const P = v3(0, Py, P0.z);
  // panggul ikut miring sebagian bersama badan
  const pelvisTilt = theta * 0.45;
  const U = v3(0, Math.cos(pelvisTilt), Math.sin(pelvisTilt));
  const L = v3(1, 0, 0);
  const torso = v3(0, Math.cos(theta), Math.sin(theta));

  const legs = {} as Record<"l" | "r", LegT>;
  for (const s of ["l", "r"] as const) {
    const sd = s === "l" ? 1 : -1;
    const hip = P.clone().addScaledVector(L, sd * M.hipHalf).addScaledVector(U, -M.hipDown);
    const an = v3(sd * SIT.footX, footY, SIT.footZ);
    const kn = ik2(hip, an, M.thigh, M.shin, v3(sd * 0.12, 0.3, 1));
    const an2 = kn.clone().add(an.clone().sub(kn).normalize().multiplyScalar(M.shin));
    legs[s] = { thigh: kn.clone().sub(hip).normalize(), shin: an2.sub(kn).normalize(), foot: v3(0, 0, 1), kw: 0 };
  }

  // tangan: bertumpu di paha dekat lutut (mendorong), lepas setelah badan naik, lalu tergantung santai
  // tangan: tekan paha → angkat menjauhi paha (tetap IK) → baru lepas ke posisi tergantung (tak pernah menyapu paha)
  const liftOff = smooth((k - 0.44) / 0.12);
  const press = 1 - smooth((k - 0.54) / 0.2);
  const arm = (s: "l" | "r"): ArmT => {
    const sd = s === "l" ? 1 : -1;
    const leg = s === "l" ? legs.l : legs.r;
    const hip = P.clone().addScaledVector(L, sd * M.hipHalf).addScaledVector(U, -M.hipDown);
    // telapak REBAH di permukaan atas paha: dayung sejajar paha (mengarah ke lutut), telapak menghadap ke bawah,
    // pusat dayung = titik sumbu paha + normal atas × (jari-jari paha + setengah tebal dayung + celah)
    const frac = SIT.handFrac + SIT.handFracLean * leanIn;
    const axis = hip.clone().addScaledVector(leg.thigh, M.thigh * frac);
    const rThigh = (SIT.thighR0 + (SIT.thighR1 - SIT.thighR0) * frac) * (0.86 + 0.18 * Math.sin(Math.PI * frac));
    const up = v3(0, 1, 0).sub(leg.thigh.clone().multiplyScalar(leg.thigh.y)).normalize();
    const outward = v3(sd, 0, 0).sub(leg.thigh.clone().multiplyScalar(leg.thigh.x)).normalize();
    // sedikit ke sisi luar paha (seperti tangan memegang paha), tetap di atas permukaan
    const n = up.clone().multiplyScalar(0.94).addScaledVector(outward, SIT.handOut).normalize();
    const along = leg.thigh.clone().addScaledVector(n, -leg.thigh.dot(n)).normalize();
    const center = axis.clone().addScaledVector(n, rThigh + 0.015 + 0.012);
    const onThigh = center.clone().addScaledVector(along, -0.085).addScaledVector(n, 0.07 * liftOff).addScaledVector(outward, 0.06 * liftOff);
    const hang = 0.12 * (1 - press);
    const hangHand = v3(-sd * 0.05, -1, 0.1).normalize();
    return {
      upper: v3(sd * SIT.armOut, -Math.cos(hang), Math.sin(hang)).normalize(),
      fore: v3(sd * SIT.foreOut, -Math.cos(hang + 0.22), Math.sin(hang + 0.22)).normalize(),
      hand: hangHand.clone().lerp(along, press * (1 - 0.5 * liftOff)).normalize(),
      target: onThigh,
      w: press,
      pole: v3(sd * 0.7, -0.1, -1).normalize(),
      palm: press > 0.02 ? v3(-sd * 0.15, -1, 0).lerp(n.clone().negate(), press).normalize() : null,
      fingers: "relaxed",
      ear: 0,
    };
  };
  // kepala: pandangan tetap ke depan-datar (leher mengimbangi condong badan)
  const look = o.look ?? 0;
  const headPitch = Math.max(0, theta - 0.35) * 0.6 + 0.04 + 0.6 * look;
  return {
    P,
    L,
    U,
    torso,
    neck: v3(0, Math.cos(theta * 0.6), Math.sin(theta * 0.6)),
    head: v3(0, Math.cos(headPitch), Math.sin(headPitch)),
    headYaw: 0,
    l: arm("l"),
    r: arm("r"),
    lLeg: legs.l,
    rLeg: legs.r,
    floorHands: { l: false, r: false },
  };
};

/** berdiri dari duduk: t detik sejak mulai (0 = duduk diam, ≥ T = berdiri) */
export const standUp = (t: number, o: { T?: number; look?: number } & SitOpt = {}) => sitStandPose(t / (o.T ?? scfg(o).T), o);
/** duduk dari berdiri: t detik sejak mulai (0 = berdiri, ≥ T = duduk) */
export const sitDown = (t: number, o: { T?: number; look?: number } & SitOpt = {}) => sitStandPose(1 - t / (o.T ?? scfg(o).T), { ...o, sitting: true });
/** duduk diam */
export const seated = (o: { look?: number } & SitOpt = {}) => sitStandPose(0, o);
