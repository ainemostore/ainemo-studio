/**
 * Resep gerak manusia (prosedural, berbasis sasaran) untuk `Human body={…}` — gerak buatan sendiri tanpa klip mocap.
 * Prinsip animasi yang dihitung otomatis: kontak tangan/lutut terkunci di lantai (IK + fase tumpu/ayun), berat badan
 * (panggul turun-naik & bergeser ke tumpuan), antisipasi & overlap (kepala menyusul), napas, puntiran telapak/kepala.
 * Semua posisi di ruang induk `Human` (meter, lantai = `ground`), arah hadap `yaw` (0 = +z, π/2 = +x, -π/2 = -x).
 * Video pertama: "Cara Bertahan di Dalam Ruangan Penuh Asap Kebakaran" (2026-12-13).
 */
import type { ArmSpec, BodySpec, Dims, LegSpec } from "./human.tsx";
import type { V3 } from "./stage.tsx";

// ------------------------------------------------------------------ util vektor kecil
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (x: number) => {
  const k = clamp01(x);
  return k * k * (3 - 2 * k);
};
/** putar vektor ruang-karakter (hadap +z) ke ruang induk sesuai yaw */
const rot = (v: V3, yaw: number): V3 => {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
};

/** kerangka badan di ruang karakter (panggul = 0): semua resep menulis di sini, lalu `place` memindahkannya ke ruang induk */
type Local = {
  pelvisY: number;
  pelvisZ: number;
  pelvisX?: number;
  pitch: number;
  torso: V3;
  neck: V3;
  head: V3;
  headTwist: number;
  l: ArmSpec;
  r: ArmSpec;
  lLeg: LegSpec;
  rLeg: LegSpec;
};
export type Place = { x: number; z: number; yaw: number; ground?: number };
/** pindahkan pose lokal ke ruang induk. Sasaran pergelangan lokal relatif titik lantai di bawah panggul awal. */
const place = (L: Local, at: Place): BodySpec => {
  const g = at.ground ?? 0;
  const o: V3 = [at.x, g, at.z];
  const P = (p: V3) => add(o, rot(p, at.yaw));
  const D = (d: V3) => rot(norm(d), at.yaw);
  const arm = (a: ArmSpec): ArmSpec => ({ wrist: P(a.wrist), pole: D(a.pole), hand: D(a.hand), twist: a.twist });
  const leg = (a: LegSpec): LegSpec => ({ thigh: D(a.thigh), shin: D(a.shin), foot: D(a.foot) });
  return {
    pelvis: P([L.pelvisX ?? 0, L.pelvisY, L.pelvisZ]),
    yaw: at.yaw,
    pelvisPitch: L.pitch,
    torso: D(L.torso),
    neck: D(L.neck),
    head: D(L.head),
    headTwist: L.headTwist,
    l: arm(L.l),
    r: arm(L.r),
    lLeg: leg(L.lLeg),
    rLeg: leg(L.rLeg),
  };
};
/** campur dua pose lokal (k 0→1) */
export const mixLocal = (a: Local, b: Local, k: number): Local => {
  const A = (x: ArmSpec, y: ArmSpec): ArmSpec => ({
    wrist: lerp3(x.wrist, y.wrist, k),
    pole: norm(lerp3(x.pole, y.pole, k)),
    hand: norm(lerp3(x.hand, y.hand, k)),
    twist: lerp(x.twist ?? 0, y.twist ?? 0, k),
  });
  const G = (x: LegSpec, y: LegSpec): LegSpec => ({ thigh: norm(lerp3(x.thigh, y.thigh, k)), shin: norm(lerp3(x.shin, y.shin, k)), foot: norm(lerp3(x.foot, y.foot, k)) });
  return {
    pelvisY: lerp(a.pelvisY, b.pelvisY, k),
    pelvisZ: lerp(a.pelvisZ, b.pelvisZ, k),
    pelvisX: lerp(a.pelvisX ?? 0, b.pelvisX ?? 0, k),
    pitch: lerp(a.pitch, b.pitch, k),
    torso: norm(lerp3(a.torso, b.torso, k)),
    neck: norm(lerp3(a.neck, b.neck, k)),
    head: norm(lerp3(a.head, b.head, k)),
    headTwist: lerp(a.headTwist, b.headTwist, k),
    l: A(a.l, b.l),
    r: A(a.r, b.r),
    lLeg: G(a.lLeg, b.lLeg),
    rLeg: G(a.rLeg, b.rLeg),
  };
};

/** telapak menghadap lantai (pronasi) — dicek di still model Renderpeople */
export const PALM_DOWN = { l: 1.35, r: 1.35 };
/** arah tegak lurus ruas badan dari sudut condong θ (0 = tegak, π/2 = mendatar ke depan) */
const lean = (th: number): V3 => [0, Math.cos(th), Math.sin(th)];
/** perkiraan posisi bahu & kepala lokal (untuk sasaran tangan ke wajah/kepala) */
const shoulderAt = (d: Dims, L: Pick<Local, "pelvisY" | "pelvisZ" | "torso">, side: 1 | -1): V3 => {
  const up = d.shoulderUp;
  return [side * d.shoulderHalf, L.pelvisY + L.torso[1] * up, L.pelvisZ + L.torso[2] * up];
};
export const mouthAt = (d: Dims, L: Pick<Local, "pelvisY" | "pelvisZ" | "torso" | "head">): V3 => {
  const n = d.shoulderUp + 0.1;
  return [0, L.pelvisY + L.torso[1] * n + L.head[1] * 0.12 + 0.02, L.pelvisZ + L.torso[2] * n + L.head[2] * 0.12 + 0.11];
};

// ------------------------------------------------------------------ BERDIRI (napas, menoleh, lengan bebas)
export type StandOpts = { t?: number; look?: number; nod?: number; lean?: number; arms?: "hang" | "guard"; sway?: number };
export const standLocal = (d: Dims, o: StandOpts = {}): Local => {
  const t = o.t ?? 0;
  const br = Math.sin(t * 2.1) * 0.012; // napas
  const sway = (o.sway ?? 1) * Math.sin(t * 0.9) * 0.015;
  const th = (o.lean ?? 0.04) + br;
  const torso = norm([sway, Math.cos(th), Math.sin(th)]);
  const L: Local = {
    pelvisY: d.standH - 0.012 + br * 0.3,
    pelvisZ: 0,
    pelvisX: sway * 0.5,
    pitch: 0.02,
    torso,
    neck: norm([0, 1, 0.1 + (o.nod ?? 0)]),
    head: norm([0, 1, 0.06 + (o.nod ?? 0)]),
    headTwist: o.look ?? 0,
    l: { wrist: [0, 0, 0], pole: [0.2, 0, -1], hand: [0.05, -1, 0.15], twist: 0 },
    r: { wrist: [0, 0, 0], pole: [-0.2, 0, -1], hand: [-0.05, -1, 0.15], twist: 0 },
    lLeg: { thigh: [0.02, -1, 0.01], shin: [0.01, -1, -0.02], foot: [0.08, -0.38, 1] },
    rLeg: { thigh: [-0.02, -1, 0.01], shin: [-0.01, -1, -0.02], foot: [-0.08, -0.38, 1] },
  };
  for (const side of [1, -1] as const) {
    const sh = shoulderAt(d, L, side);
    const arm = side === 1 ? L.l : L.r;
    const reach = d.upper + d.fore;
    arm.wrist =
      o.arms === "guard"
        ? [side * 0.14, sh[1] - 0.18, sh[2] + 0.3] // tangan melindungi wajah
        : [sh[0] + side * 0.05, sh[1] - reach * 0.97, sh[2] + 0.06 + br];
    arm.pole = o.arms === "guard" ? [side * 0.6, -1, -0.2] : arm.pole;
    arm.hand = o.arms === "guard" ? [side * -0.3, 0.8, 0.4] : arm.hand;
  }
  return L;
};

// ------------------------------------------------------------------ BERLUTUT (k 0 = berdiri, 1 = berlutut tegak, lutut di lantai)
export const KNEE_R = 0.065;
export const kneelLocal = (d: Dims, k: number, t = 0): Local => {
  const e = smooth(k);
  const st = standLocal(d, { t, arms: "hang" });
  // pergelangan kaki tetap di lantai; tulang kering berputar ke belakang, panggul turun & maju
  const b = 1.5 * e; // tulang kering dari vertikal
  const a = 0.16 * Math.sin(Math.PI * Math.min(1, k * 1.1)) + 0.06 * e; // paha condong
  const ank = lerp(d.ankleH, 0.055, e);
  const pelvisY = ank + d.shin * Math.cos(b) + d.thigh * Math.cos(a) + d.hipDown;
  const pelvisZ = d.shin * Math.sin(b) - d.thigh * Math.sin(a);
  // antisipasi: badan condong ke depan saat turun lalu tegak lagi
  const th = 0.05 + 0.45 * Math.sin(Math.PI * Math.min(1, k * 1.05)) + 0.12 * e;
  const fa = 0.34 + (Math.PI - 0.15 - 0.34) * e; // kaki: datar → jinjit → punggung kaki di lantai
  const foot: V3 = [0, -Math.sin(fa), Math.cos(fa)];
  const L: Local = {
    ...st,
    pelvisY,
    pelvisZ,
    pitch: 0.02 + 0.35 * e,
    torso: lean(th),
    neck: lean(th * 0.6),
    head: lean(th * 0.3 - 0.05),
    lLeg: { thigh: [0.03, -Math.cos(a), Math.sin(a)], shin: [0, -Math.cos(b), -Math.sin(b)], foot },
    rLeg: { thigh: [-0.03, -Math.cos(a), Math.sin(a)], shin: [0, -Math.cos(b), -Math.sin(b)], foot },
  };
  // tangan: dari tergantung → bertumpu di paha
  for (const side of [1, -1] as const) {
    const sh = shoulderAt(d, L, side);
    const arm = side === 1 ? L.l : L.r;
    const hang: V3 = [sh[0] + side * 0.06, sh[1] - (d.upper + d.fore) * 0.95, sh[2] + 0.12];
    const knee: V3 = [side * 0.13, KNEE_R + d.thigh * 0.55, pelvisZ + d.thigh * 0.45];
    arm.wrist = lerp3(hang, knee, smooth((k - 0.3) / 0.7));
  }
  return L;
};

// ------------------------------------------------------------------ MERANGKAK (fase dalam siklus; maju sepanjang +z lokal)
export type CrawlOpts = { stride?: number; duty?: number; look?: number; headUp?: number; low?: number };
/** offset fase tiap tumpuan: pola diagonal (tangan kiri + lutut kanan berdekatan) */
const PHASE = { lh: 0.0, rk: 0.12, rh: 0.5, lk: 0.62 };
const gait = (phase: number, off: number, duty: number, stride: number, neutral: number) => {
  const u = phase + off;
  const n = Math.floor(u);
  const c = u - n;
  const plant = (m: number) => stride * (m - off + duty / 2) + neutral;
  if (c < duty) return { z: plant(n), lift: 0, swing: 0 };
  const s = smooth((c - duty) / (1 - duty));
  return { z: lerp(plant(n), plant(n + 1), s), lift: Math.sin(Math.PI * s), swing: s };
};
export const crawlLocal = (d: Dims, phase: number, o: CrawlOpts = {}): Local => {
  const stride = o.stride ?? 0.3;
  const duty = o.duty ?? 0.66;
  const bodyZ = stride * phase;
  const reach = d.upper + d.fore;
  // lutut
  const kneeX = d.hipHalf + 0.03;
  const lk = gait(phase, PHASE.lk, duty, stride, -0.02);
  const rk = gait(phase, PHASE.rk, duty, stride, -0.02);
  const lh = gait(phase, PHASE.lh, duty, stride, 0);
  const rh = gait(phase, PHASE.rh, duty, stride, 0);
  // berat badan: panggul sedikit bergeser ke sisi tumpuan & naik-turun dua kali per siklus
  const bob = 0.012 * Math.cos(phase * Math.PI * 4);
  const shiftX = 0.018 * Math.sin(phase * Math.PI * 2);
  // tinggi panggul agar lutut tepat menyentuh lantai (paha sedikit condong ke depan)
  const pitch = 1.05;
  const hipY = d.hipDown * Math.cos(pitch);
  const dz = 0.06;
  const pelvisY = KNEE_R + Math.sqrt(Math.max(0.01, d.thigh * d.thigh - dz * dz)) + hipY + bob;
  // badan: bahu setinggi jangkauan lengan (siku sedikit tertekuk)
  const wristH = 0.055;
  const sy = wristH + reach * (o.low ?? 0.74);
  const cth = Math.max(-0.2, Math.min(0.9, (sy - pelvisY) / d.shoulderUp));
  const th = Math.acos(cth);
  const torso = lean(th);
  const shoulderZ = d.shoulderUp * Math.sin(th);
  const handNeutral = shoulderZ + 0.04;
  const L: Local = {
    pelvisY,
    pelvisZ: bodyZ + dz,
    pelvisX: shiftX,
    pitch,
    torso,
    neck: lean(th - 0.5 - (o.headUp ?? 0)),
    head: lean(th - 0.95 - (o.headUp ?? 0)),
    headTwist: o.look ?? 0,
    l: {
      wrist: [d.shoulderHalf + 0.03, wristH + 0.07 * lh.lift, lh.z + handNeutral],
      pole: [0.35, 0.1, -1],
      hand: [0.05, -0.28 + 0.5 * lh.lift, 1],
      twist: PALM_DOWN.l,
    },
    r: {
      wrist: [-(d.shoulderHalf + 0.03), wristH + 0.07 * rh.lift, rh.z + handNeutral],
      pole: [-0.35, 0.1, -1],
      hand: [-0.05, -0.28 + 0.5 * rh.lift, 1],
      twist: PALM_DOWN.r,
    },
    lLeg: { thigh: [0, 0, 0], shin: [0, -0.06 + 0.12 * lk.lift, -1], foot: [0.05, -0.18, -1] },
    rLeg: { thigh: [0, 0, 0], shin: [0, -0.06 + 0.12 * rk.lift, -1], foot: [-0.05, -0.18, -1] },
  };
  // paha: dari sendi pinggul ke titik lutut (lutut ayun sedikit terangkat)
  for (const [leg, g, side] of [
    [L.lLeg, lk, 1],
    [L.rLeg, rk, -1],
  ] as const) {
    const hip: V3 = [side * d.hipHalf + shiftX, pelvisY - hipY, L.pelvisZ];
    const knee: V3 = [side * kneeX, KNEE_R + 0.035 * g.lift, g.z];
    leg.thigh = norm([knee[0] - hip[0], knee[1] - hip[1], knee[2] - hip[2]]);
  }
  return L;
};

// ------------------------------------------------------------------ penyesuaian tangan (menimpa satu lengan)
/** tangan kiri menahan kain basah di hidung & mulut */
export const withCloth = (d: Dims, L: Local, k: number): Local => {
  if (k <= 0) return L;
  const m = mouthAt(d, L);
  const target: V3 = [m[0] + 0.02, m[1] - 0.05, m[2] + 0.02];
  return {
    ...L,
    l: {
      wrist: lerp3(L.l.wrist, target, smooth(k)),
      pole: norm(lerp3(L.l.pole, [1, -0.6, -0.2], smooth(k))),
      hand: norm(lerp3(L.l.hand, [-0.85, 0.45, 0.25], smooth(k))),
      twist: lerp(L.l.twist ?? 0, -0.2, smooth(k)),
    },
    head: norm(lerp3(L.head, lean(0.2), smooth(k) * 0.5)),
  };
};
/** tangan kanan meraih titik lokal (mis. permukaan pintu / gagang) — punggung tangan menghadap sasaran */
export const reachRight = (L: Local, target: V3, k: number, hand: V3 = [0, 1, 0.15], twist = -1.6, pole: V3 = [-1, -0.4, -0.3]): Local => {
  if (k <= 0) return L;
  const e = smooth(k);
  return {
    ...L,
    r: { wrist: lerp3(L.r.wrist, target, e), pole: norm(lerp3(L.r.pole, pole, e)), hand: norm(lerp3(L.r.hand, hand, e)), twist: lerp(L.r.twist ?? 0, twist, e) },
  };
};
export const reachLeft = (L: Local, target: V3, k: number, hand: V3 = [0, 1, 0.15], twist = 1.6, pole: V3 = [1, -0.4, -0.3]): Local => {
  if (k <= 0) return L;
  const e = smooth(k);
  return {
    ...L,
    l: { wrist: lerp3(L.l.wrist, target, e), pole: norm(lerp3(L.l.pole, pole, e)), hand: norm(lerp3(L.l.hand, hand, e)), twist: lerp(L.l.twist ?? 0, twist, e) },
  };
};
/** condongkan badan (tambah sudut) & geser panggul */
export const leanBy = (L: Local, dth: number, dz = 0): Local => {
  const th = Math.atan2(L.torso[2], L.torso[1]) + dth;
  return { ...L, torso: lean(th), neck: lean(th - 0.3), head: lean(th - 0.55), pelvisZ: L.pelvisZ + dz };
};

// ------------------------------------------------------------------ BERLUTUT DEPAN PINTU (badan agak condong, tangan kiri bertumpu lantai)
export const kneelReadyLocal = (d: Dims, t = 0): Local => {
  const L = kneelLocal(d, 1, t);
  const th = 0.55 + Math.sin(t * 2.1) * 0.012;
  const out: Local = { ...L, torso: lean(th), neck: lean(th - 0.45), head: lean(th - 0.8), pitch: 0.55 };
  const sh = shoulderAt(d, out, 1);
  out.l = { wrist: [sh[0] + 0.02, 0.055, sh[2] + 0.12], pole: [0.4, 0, -1], hand: [0.05, -0.28, 1], twist: PALM_DOWN.l };
  const shr = shoulderAt(d, out, -1);
  out.r = { wrist: [shr[0] - 0.02, 0.055, shr[2] + 0.1], pole: [-0.4, 0, -1], hand: [-0.05, -0.28, 1], twist: PALM_DOWN.r };
  return out;
};

// ------------------------------------------------------------------ API utama: bungkus jadi fungsi `body` untuk <Human>
export const body = (fn: (d: Dims) => Local, at: Place) => (d: Dims) => place(fn(d), at);
export { add, mul, lerp, lerp3, norm, rot };
export type { Local };

/** geser pose lokal sepanjang z (menyambung posisi antar-resep) */
export const shiftLocal = (L: Local, dz: number, dx = 0): Local => ({
  ...L,
  pelvisZ: L.pelvisZ + dz,
  pelvisX: (L.pelvisX ?? 0) + dx,
  l: { ...L.l, wrist: [L.l.wrist[0] + dx, L.l.wrist[1], L.l.wrist[2] + dz] },
  r: { ...L.r, wrist: [L.r.wrist[0] + dx, L.r.wrist[1], L.r.wrist[2] + dz] },
});
/** ubah titik ruang induk → ruang lokal sebuah Place */
export const toLocal = (p: V3, at: Place): V3 => rot([p[0] - at.x, p[1] - (at.ground ?? 0), p[2] - at.z], -at.yaw);
export const toWorld = (p: V3, at: Place): V3 => add([at.x, at.ground ?? 0, at.z], rot(p, at.yaw));
