/**
 * Program A · MENUNJUK prosedural untuk manekin (tanpa mocap): berdiri, lalu mengangkat satu lengan dan mengarahkan
 * dayung tangan tepat ke sasaran (titik di ruang manekin), badan & panggul ikut berputar sedikit ke arah sasaran,
 * kepala menghadap sasaran; dua kali tekanan kecil ("lihat itu!"), lalu lengan turun. Telapak kaki diam (IK).
 * Ruang lokal: +z depan, +x kiri, +y atas. `pointAt(t, target, { side })` → Frame.
 * Juga `standFrame()` = berdiri diam santai (dasar gerak tangan lain).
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
const ramp = (t: number, a: number, b: number) => smooth((t - a) / (b - a));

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

export const STAND = { footX: 0.12, ankleY: 0.06, Py: 0.945 };

/** lengan tergantung santai */
const hangArm = (sd: number): ArmT => ({
  upper: v3(sd * 0.1, -1, 0.04).normalize(),
  fore: v3(sd * 0.06, -0.97, 0.2).normalize(),
  hand: v3(-sd * 0.05, -1, 0.1).normalize(),
  w: 0,
  pole: v3(sd * 0.3, 0, -1).normalize(),
  palm: null,
  fingers: "relaxed",
  ear: 0,
});

/** berdiri diam; `yaw` memutar panggul & badan (rad, + = ke kiri), telapak tetap di tempat */
export const standFrame = (o: { yaw?: number; sway?: number } = {}): Frame => {
  const yaw = o.yaw ?? 0;
  const P = v3(o.sway ?? 0, STAND.Py, 0);
  const L = v3(Math.cos(yaw), 0, -Math.sin(yaw));
  const U = v3(0, 1, 0);
  const legs = {} as Record<"l" | "r", LegT>;
  for (const s of ["l", "r"] as const) {
    const sd = s === "l" ? 1 : -1;
    const hip = P.clone().addScaledVector(L, sd * M.hipHalf).addScaledVector(U, -M.hipDown);
    const an = v3(sd * STAND.footX, STAND.ankleY, 0);
    const kn = ik2(hip, an, M.thigh, M.shin, v3(sd * 0.1, 0, 1));
    const an2 = kn.clone().add(an.clone().sub(kn).normalize().multiplyScalar(M.shin));
    legs[s] = { thigh: kn.clone().sub(hip).normalize(), shin: an2.sub(kn).normalize(), foot: v3(sd * 0.12, 0, 1).normalize(), kw: 0 };
  }
  return {
    P,
    L,
    U,
    torso: v3(0, 1, 0.04).normalize(),
    neck: v3(0, 1, 0.12).normalize(),
    head: v3(0, 1, 0.04).normalize(),
    headYaw: 0,
    l: hangArm(1),
    r: hangArm(-1),
    lLeg: legs.l,
    rLeg: legs.r,
    floorHands: { l: false, r: false },
  };
};

export const POINT = {
  /** jadwal (dtk): angkat lengan → tunjuk tertahan (2 tekanan) → turun */
  tl: { up: 0.3, on: 0.9, pump: 1.2, down: 2.7, off: 3.3 },
  T: 3.6,
};

/** menunjuk sasaran `target` (ruang manekin) dengan lengan `side` (default: lengan di sisi sasaran) */
export const pointAt = (t: number, target: THREE.Vector3, o: { side?: "l" | "r" } = {}): Frame => {
  const { tl } = POINT;
  const k = ramp(t, tl.up, tl.on) * (1 - ramp(t, tl.down, tl.off));
  // badan berputar ±30 % ke arah sasaran (maks 0,35 rad)
  const yawT = Math.atan2(target.x, Math.max(0.2, target.z));
  const yaw = THREE.MathUtils.clamp(yawT * 0.3, -0.35, 0.35) * k;
  const f = standFrame({ yaw });
  const side = o.side ?? (target.x >= 0 ? "l" : "r");
  const sd = side === "l" ? 1 : -1;
  // bahu (sama dengan FK manekin)
  const torso = f.torso.clone().normalize();
  const L = f.L.clone();
  const Lt = L.clone().sub(torso.clone().multiplyScalar(L.dot(torso))).normalize();
  const sh = f.P.clone().addScaledVector(f.U, M.spineUp).addScaledVector(torso, M.shoulderUp - M.spineUp).addScaledVector(Lt, sd * M.shoulderHalf);
  const dir = target.clone().sub(sh).normalize();
  // tekanan kecil: lengan maju-mundur 4 cm dua kali
  const pump = Math.sin(Math.max(0, Math.min(1, (t - tl.pump) / 0.9)) * Math.PI * 2) * 0.04 * k;
  const reach = 0.52 + pump; // lengan hampir lurus (siku sedikit menekuk)
  const wrist = sh.clone().addScaledVector(dir, reach);
  const pointArm: ArmT = {
    ...hangArm(sd),
    hand: v3(-sd * 0.05, -1, 0.1).normalize().lerp(dir, k).normalize(),
    target: wrist,
    w: k,
    pole: v3(sd * 0.4, -1, -0.3).normalize(),
    // telapak menghadap ke bawah-dalam (tangan terbuka menunjuk)
    palm: k > 0.02 ? v3(0, -1, 0).sub(dir.clone().multiplyScalar(-dir.y)).normalize().lerp(v3(-sd, 0, 0), 0.25).normalize() : null,
    fingers: "flat",
  };
  // kepala & leher menghadap sasaran (menengadah / menunduk)
  const neckPt = f.P.clone().addScaledVector(f.U, M.spineUp).addScaledVector(torso, M.spine);
  const look = target.clone().sub(neckPt).normalize();
  const pitch = Math.asin(THREE.MathUtils.clamp(look.y, -0.8, 0.8)) * 0.6 * k;
  return {
    ...f,
    neck: v3(0, Math.cos(-pitch * 0.5), Math.sin(-pitch * 0.5) + 0.1).normalize(),
    head: v3(look.x * 0.15 * k, Math.cos(-pitch), Math.sin(-pitch) + 0.04).normalize(),
    l: side === "l" ? pointArm : f.l,
    r: side === "r" ? pointArm : f.r,
  };
};
