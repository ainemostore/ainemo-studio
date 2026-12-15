/**
 * Program D · Pemeriksa otomatis gerak manekin (tanpa render): TANGAN/LENGAN MENEMBUS badan, paha, panggul, kepala.
 * Meniru FK `solveMannequin` (manekin.tsx) secara murni matematis, lalu mengukur kedalaman tembus titik-titik
 * dayung tangan & lengan bawah ke kapsul tubuh. Lolos = tidak ada titik yang masuk lebih dari `tol` (default 4 mm).
 * Jaga sinkron dengan manekin.tsx bila ukuran/rumus FK di sana berubah.
 */
import * as THREE from "three";
import type { Frame } from "../actor.tsx";
import { MANNEQUIN as M } from "../manekin.tsx";

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const ik2 = (a: THREE.Vector3, t: THREE.Vector3, l1: number, l2: number, pole: THREE.Vector3) => {
  const d = t.clone().sub(a);
  const dist = THREE.MathUtils.clamp(d.length(), Math.abs(l1 - l2) + 1e-4, l1 + l2 - 1e-4);
  const dir = d.lengthSq() > 1e-10 ? d.normalize() : v3(0, -1, 0);
  const x = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const pp = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir)));
  if (pp.lengthSq() < 1e-8) pp.set(0, 0, -1);
  pp.normalize();
  return a.clone().add(dir.multiplyScalar(x)).add(pp.multiplyScalar(h));
};

/** salinan FK manekin.tsx (lengan & kaki) */
export const fk = (f: Frame) => {
  const d = M;
  const L = f.L.clone().normalize();
  const U = f.U.clone().normalize();
  const torso = f.torso.clone().normalize();
  const Lt = L.clone().sub(torso.clone().multiplyScalar(L.dot(torso))).normalize();
  if (f.chestYaw) Lt.applyAxisAngle(torso, f.chestYaw).normalize();
  const fwd = v3().crossVectors(Lt, torso).normalize();
  const P = f.P.clone();
  const base = P.clone().addScaledVector(U, d.spineUp);
  const neck = base.clone().addScaledVector(torso, d.spine);
  const headDir = f.head.clone().normalize();
  const headC = neck.clone().addScaledVector(f.neck.clone().normalize(), 0.09).addScaledVector(headDir, 0.13);
  const arms = {} as Record<"l" | "r", { sh: THREE.Vector3; el: THREE.Vector3; wr: THREE.Vector3; hand: THREE.Vector3; palm: THREE.Vector3 }>;
  for (const s of ["l", "r"] as const) {
    const sd = s === "l" ? 1 : -1;
    const arm = s === "l" ? f.l : f.r;
    const sh = base.clone().addScaledVector(torso, d.shoulderUp - d.spineUp).addScaledVector(Lt, sd * d.shoulderHalf);
    let el = sh.clone().addScaledVector(arm.upper, d.upper);
    let wr = el.clone().addScaledVector(arm.fore, d.fore);
    let palm = arm.palm ? arm.palm.clone().normalize() : null;
    let hand = arm.hand.clone().normalize();
    const solve = (t: THREE.Vector3, k: number) => {
      const e2 = ik2(sh, t, d.upper, d.fore, arm.pole.clone().normalize());
      const w2 = e2.clone().add(t.clone().sub(e2).normalize().multiplyScalar(d.fore));
      el = el.clone().lerp(e2, k);
      wr = el.clone().add(wr.clone().lerp(w2, k).sub(el).normalize().multiplyScalar(d.fore));
    };
    if (arm.target && arm.w > 0) solve(arm.target.clone(), arm.w);
    if (wr.y < d.palmH) solve(v3(wr.x, d.palmH, wr.z), 1);
    const near = 1 - Math.min(1, Math.max(0, (wr.y - 0.05) / 0.15));
    if (near > 0) {
      const flat = v3(hand.x, 0, hand.z);
      if (flat.lengthSq() < 1e-4) flat.copy(fwd);
      hand = hand.lerp(flat.normalize(), near).normalize();
      palm = (palm ?? v3(0, -1, 0)).lerp(v3(0, -1, 0), near).normalize();
    }
    if (!palm) palm = Lt.clone().multiplyScalar(-sd);
    arms[s] = { sh, el, wr, hand, palm };
  }
  const legs = {} as Record<"l" | "r", { hip: THREE.Vector3; kn: THREE.Vector3; an: THREE.Vector3 }>;
  for (const s of ["l", "r"] as const) {
    const sd = s === "l" ? 1 : -1;
    const leg = s === "l" ? f.lLeg : f.rLeg;
    const hip = P.clone().addScaledVector(L, sd * d.hipHalf).addScaledVector(U, -d.hipDown);
    const kn = hip.clone().addScaledVector(leg.thigh.clone().normalize(), d.thigh);
    if (kn.y < 0.055) kn.y = 0.055;
    const an = kn.clone().addScaledVector(leg.shin.clone().normalize(), d.shin);
    legs[s] = { hip, kn, an };
  }
  return { P, U, L, Lt, torso, fwd, base, neck, headC, arms, legs };
};

type Cap = { name: string; a: THREE.Vector3; b: THREE.Vector3; r0: number; r1: number };
/** jarak titik ke kapsul meruncing, negatif = di dalam */
const capDepth = (p: THREE.Vector3, c: Cap) => {
  const ab = c.b.clone().sub(c.a);
  const k = THREE.MathUtils.clamp(p.clone().sub(c.a).dot(ab) / ab.lengthSq(), 0, 1);
  const q = c.a.clone().addScaledVector(ab, k);
  return p.distanceTo(q) - (c.r0 + (c.r1 - c.r0) * k);
};

/** bentuk tubuh (tanpa lengan) sebagai kapsul — ukuran dari geometri manekin.tsx */
const bodyCaps = (s: ReturnType<typeof fk>): Cap[] => {
  const caps: Cap[] = [];
  for (const side of ["l", "r"] as const) {
    const g = s.legs[side];
    caps.push({ name: `paha-${side}`, a: g.hip, b: g.kn, r0: 0.062, r1: 0.046 });
    caps.push({ name: `betis-${side}`, a: g.kn, b: g.an, r0: 0.044, r1: 0.03 });
  }
  // panggul (kotak 0.25×0.16×0.17) & dada (0.3×0.2×0.17) didekati kapsul melintang
  const pl = s.P.clone().addScaledVector(s.U, -0.01);
  caps.push({ name: "panggul", a: pl.clone().addScaledVector(s.L, 0.07), b: pl.clone().addScaledVector(s.L, -0.07), r0: 0.075, r1: 0.075 });
  const waist = s.base.clone().addScaledVector(s.torso, 0.13);
  caps.push({ name: "pinggang", a: waist.clone().addScaledVector(s.Lt, 0.04), b: waist.clone().addScaledVector(s.Lt, -0.04), r0: 0.07, r1: 0.07 });
  const chest = s.base.clone().addScaledVector(s.torso, 0.3);
  caps.push({ name: "dada", a: chest.clone().addScaledVector(s.Lt, 0.08), b: chest.clone().addScaledVector(s.Lt, -0.08), r0: 0.08, r1: 0.08 });
  caps.push({ name: "kepala", a: s.headC.clone().addScaledVector(s.torso, -0.04), b: s.headC.clone().addScaledVector(s.torso, 0.04), r0: 0.1, r1: 0.1 });
  return caps;
};

/** titik sampel dayung tangan (0.075 × 0.15 × 0.03) & lengan bawah */
const armSamples = (s: ReturnType<typeof fk>, side: "l" | "r") => {
  const a = s.arms[side];
  const y = a.hand.clone().normalize();
  let z = a.palm.clone().sub(y.clone().multiplyScalar(a.palm.dot(y)));
  if (z.lengthSq() < 1e-6) z = v3(0, 0, 1);
  z.normalize();
  const x = v3().crossVectors(y, z).normalize();
  const pts: { p: THREE.Vector3; part: string }[] = [];
  for (const u of [0.02, 0.06, 0.1, 0.14, 0.16])
    for (const w of [-0.035, 0, 0.035])
      for (const h of [-0.015, 0.015]) pts.push({ p: a.wr.clone().addScaledVector(y, u).addScaledVector(x, w).addScaledVector(z, h), part: "tangan" });
  for (const k of [0.2, 0.4, 0.6, 0.8]) {
    const c = a.el.clone().lerp(a.wr, k);
    const r = 0.032 + (0.026 - 0.032) * k;
    for (const ang of [0, 1.57, 3.14, 4.71]) {
      const dir = v3(Math.cos(ang), Math.sin(ang), 0.3).normalize();
      pts.push({ p: c.clone().addScaledVector(dir, r * 0.8), part: "lengan-bawah" });
    }
  }
  for (const k of [0.35, 0.6, 0.85]) pts.push({ p: a.sh.clone().lerp(a.el, k), part: "lengan-atas" });
  return pts;
};

export type Hit = { t: number; side: "l" | "r"; part: string; into: string; mm: number };

/** periksa satu frame → daftar tembus terdalam per (lengan, bagian tubuh) */
/** benda kotak (sejajar sumbu ruang manekin): pusat & ukuran penuh */
export type QBox = { name?: string; c: THREE.Vector3; w: number; h: number; d: number };
/** jarak bertanda titik → kotak (negatif = di dalam) */
const boxSdf = (p: THREE.Vector3, b: QBox) => {
  const q = v3(Math.abs(p.x - b.c.x) - b.w / 2, Math.abs(p.y - b.c.y) - b.h / 2, Math.abs(p.z - b.c.z) - b.d / 2);
  const outside = v3(Math.max(q.x, 0), Math.max(q.y, 0), Math.max(q.z, 0)).length();
  return outside + Math.min(Math.max(q.x, q.y, q.z), 0);
};

export const checkFrame = (f: Frame, t = 0, tol = 0.004, boxes: QBox[] = []): Hit[] => {
  const s = fk(f);
  const caps = bodyCaps(s);
  const hits = new Map<string, Hit>();
  for (const side of ["l", "r"] as const)
    for (const { p, part } of armSamples(s, side))
      for (const c of caps) {
        // lengan atas menempel di bahu/dada: lewati dada untuk sampel lengan atas
        if (part === "lengan-atas" && (c.name === "dada" || c.name === "pinggang")) continue;
        const dpt = capDepth(p, c);
        if (dpt < -tol) {
          const key = `${side}|${part}|${c.name}`;
          const mm = Math.round(-dpt * 1000);
          if (!hits.has(key) || hits.get(key)!.mm < mm) hits.set(key, { t, side, part, into: c.name, mm });
        }
      }
  // badan (dada/perut bagian depan-bawah) tidak boleh masuk ke paha saat condong
  const front = [0.06, 0.14, 0.22].flatMap((h) =>
    [-0.1, 0, 0.1].map((w) => s.base.clone().addScaledVector(s.torso, h).addScaledVector(s.Lt, w).addScaledVector(s.fwd, 0.075)),
  );
  for (const p of front)
    for (const c of caps.filter((c) => c.name.startsWith("paha"))) {
      const dpt = capDepth(p, c);
      if (dpt < -tol) {
        const key = `badan|${c.name}`;
        const mm = Math.round(-dpt * 1000);
        if (!hits.has(key) || hits.get(key)!.mm < mm) hits.set(key, { t, side: "l", part: "badan", into: c.name, mm });
      }
    }
  // benda: tangan/lengan & seluruh tubuh tidak boleh masuk ke kotak
  for (const b of boxes) {
    const nm = b.name ?? "benda";
    const add = (side: "l" | "r", part: string, depth: number) => {
      if (depth >= -tol) return;
      const key = `${side}|${part}|${nm}`;
      const mm = Math.round(-depth * 1000);
      if (!hits.has(key) || hits.get(key)!.mm < mm) hits.set(key, { t, side, part, into: nm, mm });
    };
    for (const side of ["l", "r"] as const) for (const { p, part } of armSamples(s, side)) add(side, part, boxSdf(p, b));
    for (const c of caps)
      for (let i = 0; i <= 10; i++) {
        const k = i / 10;
        add("l", c.name, boxSdf(c.a.clone().lerp(c.b, k), b) - (c.r0 + (c.r1 - c.r0) * k));
      }
  }
  return [...hits.values()];
};

/**
 * Pemeriksaan per frame untuk render (dipanggil Mannequin): tembus + kepala/leher lepas → pesan siap dicatat.
 * Tidak mengubah gambar; hanya mengembalikan teks.
 */
export const qaLive = (f: Frame, tol = 0.006): string[] => {
  const out: string[] = [];
  const hits = checkFrame(f, 0, tol);
  if (hits.length) out.push(`tembus: ${hits.map((h) => `${h.side === "l" ? "kiri" : "kanan"} ${h.part}→${h.into} ${h.mm}mm`).join(", ")}`);
  const s = fk(f);
  const gap = s.headC.distanceTo(s.neck);
  if (gap < 0.12 || gap > 0.27) out.push(`kepala/leher lepas: jarak ${(gap * 100).toFixed(1)} cm`);
  return out;
};

/** kaki meluncur: pergelangan setinggi tapak (y ≤ 6,25 cm) tidak boleh bergeser > `mm` (5 mm) antar-frame 30 fps.
 *  (≤ 5 mm = kaki ayun yang sedang mendarat, tidak terlihat; tapak tumpu yang benar = 0 mm) */
export const footSlip = (f: (t: number) => Frame, dur: number, mm = 5) => {
  const bad: { t: number; side: "l" | "r"; mm: number }[] = [];
  let prev: ReturnType<typeof fk> | null = null;
  for (let i = 0; i <= Math.round(dur * 30); i++) {
    const s = fk(f(i / 30));
    if (prev)
      for (const side of ["l", "r"] as const) {
        const a = s.legs[side].an;
        const b = prev.legs[side].an;
        if (a.y < 0.0625 && b.y < 0.0625) {
          const d = Math.hypot(a.x - b.x, a.z - b.z) * 1000;
          if (d > mm) bad.push({ t: i / 30, side, mm: Math.round(d) });
        }
      }
    prev = s;
  }
  return bad;
};

/** periksa rangkaian gerak: f(t) untuk t = 0..dur (langkah 1/30 dtk) */
export const checkMotion = (f: (t: number) => Frame, dur: number, tol = 0.004, boxes?: (t: number) => QBox[]) => {
  const all: Hit[] = [];
  for (let i = 0; i <= Math.round(dur * 30); i++) all.push(...checkFrame(f(i / 30), i / 30, tol, boxes ? boxes(i / 30) : []));
  const frames = new Set(all.map((h) => h.t)).size;
  const worst = all.reduce<Hit | null>((m, h) => (!m || h.mm > m.mm ? h : m), null);
  return { ok: all.length === 0, frames, worst, hits: all };
};
