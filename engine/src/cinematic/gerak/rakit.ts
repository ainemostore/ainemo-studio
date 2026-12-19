/**
 * PERAKIT GERAK DASAR (Pabrik Adegan tahap 1, pemilik 2026-12-19 — CLAUDE.md cara kerja no. 12d).
 * Aksi APA PUN dirakit dari gerak dasar di atas dua pose dasar yang sudah di-ACC (berdiri `standFrame`, duduk `seated`):
 * setiap gerak tangan = jalur titik sasaran pergelangan + arah tangan + arah telapak + pose jari; IK lengan yang sudah ada
 * (solveMannequin) menekuk bahu & siku. Contoh: makan = duduk → ambil sendok → raih piring → suap → kunyah;
 * merokok = ambil rokok → suap (isap) → turun.
 *
 * GERAK DASAR: berdiri · duduk (dasar) · raih · ambil · letakkan · lepas · suap · kunyah · minum · tuang · tekan · putar ·
 *              lempar · lambai · tunjuk · angguk · lihat · turun
 * Ruang manekin: +z depan, +x kiri tubuh, +y atas, lantai y = 0.
 * `rakitGerak(t, rencana)` → { frame, benda, mulut } — murni dari waktu (tanpa useFrame / random).
 */
import * as THREE from "three";
import type { FingerPose, Frame } from "../actor.tsx";
import { MANNEQUIN as M, solveMannequin } from "../manekin.tsx";
import { seated } from "./duduk.ts";
import { standFrame } from "./tunjuk.ts";

export { BUTUH_BENDA, GERAK_DASAR, GERAK_KEPALA, GERAK_TANGAN, JEDA_MAKS_DTK, LAMA_GERAK, lengkapiPulang } from "./daftar-gerak.ts";
export type { GerakKepala, GerakTangan } from "./daftar-gerak.ts";
import { GERAK_TANGAN, LAMA_GERAK, lengkapiPulang, type GerakKepala, type GerakTangan } from "./daftar-gerak.ts";
type P3 = [number, number, number];
type V = THREE.Vector3;

export type Langkah = {
  gerak: GerakTangan | GerakKepala;
  /** detik mulai (sejak awal adegan) */
  mulai: number;
  lama?: number;
  /** tangan pelaku (bawaan kanan) */
  tangan?: "l" | "r";
  /** id benda yang diambil / dipakai */
  benda?: string;
  /** titik sasaran (ruang manekin) — atau id benda sebagai sasaran lewat `ke` */
  sasaran?: P3;
  ke?: string;
};
export type BendaAwal = { id: string; pos: P3; /** tinggi titik pegang di atas pos (m) */ pegang?: number };
export type Rencana = { dasar: "berdiri" | "duduk"; langkah: Langkah[]; benda?: BendaAwal[]; /** putar badan ke kiri (+) rad */ yaw?: number };
export type BendaState = { tangan: "l" | "r" | null; pos: V; miring: number; putar: number; terbang: boolean };

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const k = clamp01(x);
  return k * k * k * (k * (k * 6 - 15) + 10);
};
const seg = (u: number, a: number, b: number) => smooth((u - a) / Math.max(1e-6, b - a));
/** jarak ujung benda dari pergelangan di sepanjang arah tangan (sama dengan offset `held` Kapsul: 0,07 + panjang benda) */
export const RAIH_UJUNG = 0.075;

type ArmSt = { pos: V; dir: V; palm: V | null; jari: FingerPose; w: number; miring: number; putar: number };

const dasarFrame = (r: Rencana) => (r.dasar === "duduk" ? seated() : standFrame({ yaw: r.yaw ?? 0 }));

/** titik penting tubuh dari pose dasar (bahu, mulut, istirahat pergelangan, depan dada) */
const anchors = (f: Frame) => {
  const p = solveMannequin(f, M);
  const hd = p.headDir.clone().normalize();
  const fwd = p.fwd.clone().normalize();
  const headC = p.headC.clone().addScaledVector(hd, 0.02);
  // mulut kartun: 0,42 R di bawah tengah wajah, di permukaan depan kepala (R = 0,15)
  const mulut = headC.clone().addScaledVector(hd, -0.063).addScaledVector(fwd, 0.14);
  return {
    fwd,
    hd,
    mulut,
    headC,
    bahu: { l: p.arms.l.sh.clone(), r: p.arms.r.sh.clone() },
    rest: { l: p.arms.l.wr.clone(), r: p.arms.r.wr.clone() },
    restDir: { l: p.arms.l.hand.clone(), r: p.arms.r.hand.clone() },
    dada: p.neck.clone().addScaledVector(fwd, 0.28).addScaledVector(v3(0, -1, 0), 0.22),
  };
};
type Anchors = ReturnType<typeof anchors>;

/** busur: dari a ke b dengan puncak naik `h` (m) di tengah */
const busur = (a: V, b: V, k: number, h = 0.06) => a.clone().lerp(b, k).add(v3(0, Math.sin(Math.PI * k) * h, 0));
/** berangkat dari / kembali ke istirahat (tangan di paha saat duduk): naik dulu baru maju, agar tidak menembus paha */
const angkatDulu = (a: V, b: V, k: number, h = 0.06) => {
  const naik = smooth(k / 0.35);
  const maju = smooth((k - 0.15) / 0.85);
  return a.clone().lerp(b, maju).add(v3(0, Math.max(0, 0.14 * naik * (1 - maju)) + Math.sin(Math.PI * maju) * h, 0));
};
/** pergelangan agar UJUNG benda/jari tepat di titik p, tangan mengarah `dir` */
const pergelangan = (p: V, dir: V, panjang = RAIH_UJUNG) => p.clone().addScaledVector(dir, -panjang);
const arahRaih = (bahu: V, p: V) => p.clone().sub(bahu).normalize().lerp(v3(0, -1, 0), 0.35).normalize();
const palmDalam = (sd: number, dir: V) => {
  // telapak menghadap ke dalam (ke garis tengah) tegak lurus arah tangan → posisi menggenggam
  const n = v3(-sd, 0, 0);
  return n.sub(dir.clone().multiplyScalar(n.dot(dir))).normalize();
};

/**
 * Hitung seluruh rencana pada detik t.
 * `panjangBenda` = jarak ujung benda dari titik pegang (mis. sendok 0,14) untuk suap/tuang agar ujungnya yang sampai.
 */
export const rakitGerak = (t: number, r: Rencana, panjangBenda: Record<string, number> = {}) => {
  const base = dasarFrame(r);
  const A: Anchors = anchors(base);
  const benda = new Map<string, BendaState>();
  for (const b of r.benda ?? []) benda.set(b.id, { tangan: null, pos: v3(...b.pos), miring: 0, putar: 0, terbang: false });
  const titikPegang = (id: string) => {
    const b = (r.benda ?? []).find((x) => x.id === id);
    const s = benda.get(id);
    return s ? s.pos.clone().add(v3(0, b?.pegang ?? 0.03, 0)) : null;
  };
  const sasaranDari = (l: Langkah) => (l.sasaran ? v3(...l.sasaran) : l.ke ? titikPegang(l.ke) : null);
  const arm: Record<"l" | "r", ArmSt> = {
    // keadaan awal = pose dasar apa adanya (duduk: telapak sudah rebah di paha dengan IK penuh; berdiri: tergantung)
    l: { pos: A.rest.l.clone(), dir: A.restDir.l.clone(), palm: base.l.palm, jari: base.l.fingers, w: base.l.w, miring: 0, putar: 0 },
    r: { pos: A.rest.r.clone(), dir: A.restDir.r.clone(), palm: base.r.palm, jari: base.r.fingers, w: base.r.w, miring: 0, putar: 0 },
  };
  let mulut = 0;
  let kepalaPitch = 0;
  let kepalaYaw = 0;
  let lihat: V | null = null;
  // KUNCI PULANG: langkah pulang ke istirahat ditambahkan otomatis (lihat lengkapiPulang)
  const urut = lengkapiPulang(r).langkah;

  for (const l of urut) {
    if (t < l.mulai) break;
    const lama = l.lama ?? LAMA_GERAK[l.gerak];
    const u = Math.min(t - l.mulai, lama);
    const k = u / lama;
    const selesai = t - l.mulai >= lama;
    // ------------------------------------------------ gerak kepala / mulut
    if (l.gerak === "kunyah") {
      if (!selesai) mulut = Math.max(mulut, 0.55 * (0.5 - 0.5 * Math.cos(u * Math.PI * 2 * 2.3)) * seg(k, 0, 0.08) * (1 - seg(k, 0.92, 1)));
      kepalaPitch += 0.03 * Math.sin(u * Math.PI * 2 * 2.3) * (selesai ? 0 : 1);
      continue;
    }
    if (l.gerak === "angguk") {
      if (!selesai) kepalaPitch += 0.22 * Math.sin(Math.PI * k) * Math.abs(Math.sin(k * Math.PI * 2));
      continue;
    }
    if (l.gerak === "lihat") {
      const p = sasaranDari(l);
      if (p) lihat = p;
      continue;
    }
    // ------------------------------------------------ gerak tangan
    const s = l.tangan ?? "r";
    const sd = s === "l" ? 1 : -1;
    const a0 = { ...arm[s], pos: arm[s].pos.clone(), dir: arm[s].dir.clone() };
    const bahu = A.bahu[s];
    const pegang = [...benda.entries()].find(([, b]) => b.tangan === s)?.[0];
    const panjang = pegang ? RAIH_UJUNG + (panjangBenda[pegang] ?? 0.05) : RAIH_UJUNG;
    const aktif = (st: Partial<ArmSt>) => {
      arm[s] = { ...arm[s], ...st, w: Math.max(st.w ?? 1, 0) };
    };
    switch (l.gerak) {
      case "raih":
      case "ambil": {
        const p = sasaranDari(l) ?? A.dada.clone();
        const dir = arahRaih(bahu, p);
        const w1 = pergelangan(p, dir);
        const dariIstirahat = a0.pos.distanceTo(A.rest[s]) < 0.03;
        // dari paha: telapak & arah tangan baru berputar setelah tangan terangkat (tidak menyerempet paha)
        const putarK = dariIstirahat ? seg(k, 0.3, 0.85) : seg(k, 0, 0.8);
        const palmBaru = palmDalam(sd, dir);
        aktif({
          pos: (dariIstirahat ? angkatDulu : busur)(a0.pos, w1, seg(k, 0, 1), 0.07),
          dir: a0.dir.clone().lerp(dir, putarK).normalize(),
          palm: a0.palm ? a0.palm.clone().lerp(palmBaru, putarK).normalize() : palmBaru,
          jari: l.gerak === "ambil" && k > 0.85 ? "grip" : "relaxed",
          w: Math.max(a0.w, seg(k, 0, 0.35)),
        });
        if (l.gerak === "ambil" && selesai && l.benda && benda.has(l.benda)) benda.get(l.benda)!.tangan = s;
        break;
      }
      case "letakkan": {
        const p = sasaranDari(l) ?? A.dada.clone().add(v3(0, -0.2, 0.1));
        const dir = arahRaih(bahu, p);
        const w1 = pergelangan(p, dir);
        aktif({ pos: busur(a0.pos, w1, seg(k, 0, 0.85), 0.06), dir: a0.dir.clone().lerp(dir, seg(k, 0, 0.8)).normalize(), palm: palmDalam(sd, dir), jari: k > 0.9 ? "relaxed" : "grip", w: 1 });
        if (selesai && pegang) {
          const b = benda.get(pegang)!;
          b.tangan = null;
          b.pos = p.clone().add(v3(0, -((r.benda ?? []).find((x) => x.id === pegang)?.pegang ?? 0.03), 0));
          b.miring = 0;
        }
        break;
      }
      case "lepas": {
        aktif({ jari: "relaxed" });
        if (selesai && pegang) {
          const b = benda.get(pegang)!;
          b.tangan = null;
          b.pos = a0.pos.clone().addScaledVector(a0.dir, RAIH_UJUNG);
        }
        break;
      }
      case "suap":
      case "minum": {
        // tangan ke mulut (ujung benda / jari tepat di mulut), tahan, kembali ke posisi semula
        const dir = A.mulut.clone().sub(bahu).normalize().lerp(A.fwd.clone().negate(), 0.55).normalize();
        const tujuan = pergelangan(A.mulut.clone().addScaledVector(A.fwd, l.gerak === "minum" ? 0.03 : 0.012), dir, panjang);
        const naik = seg(k, 0, 0.36);
        const turun = seg(k, 0.62, 1);
        const pos = busur(a0.pos, tujuan, naik, 0.05).lerp(a0.pos, turun);
        aktif({
          pos,
          dir: a0.dir.clone().lerp(dir, naik * (1 - turun)).normalize(),
          palm: palmDalam(sd, dir).lerp(v3(0, 1, 0), 0.3).normalize(),
          jari: pegang ? "grip" : "touch",
          w: 1,
          miring: l.gerak === "minum" ? 1.15 * seg(k, 0.3, 0.45) * (1 - seg(k, 0.6, 0.72)) : 0,
        });
        // mulut terbuka saat benda tiba, menutup sesudahnya; minum: kepala menengadah sedikit
        mulut = Math.max(mulut, 0.85 * seg(k, 0.22, 0.36) * (1 - seg(k, 0.5, 0.62)));
        if (l.gerak === "minum") kepalaPitch -= 0.28 * seg(k, 0.3, 0.45) * (1 - seg(k, 0.6, 0.75));
        else kepalaPitch += 0.1 * naik * (1 - turun);
        break;
      }
      case "tuang": {
        const p = (sasaranDari(l) ?? A.dada.clone().add(v3(-sd * 0.05, -0.15, 0.15))).add(v3(0, 0.16, 0));
        const dir = arahRaih(bahu, p);
        const w1 = pergelangan(p, dir, panjang * 0.6);
        const datang = seg(k, 0, 0.3);
        const pulang = seg(k, 0.78, 1);
        aktif({ pos: busur(a0.pos, w1, datang, 0.05).lerp(a0.pos, pulang), dir: a0.dir.clone().lerp(dir, datang).normalize(), palm: palmDalam(sd, dir), jari: "grip", w: 1, miring: 1.85 * seg(k, 0.3, 0.45) * (1 - seg(k, 0.66, 0.8)) });
        break;
      }
      case "tekan": {
        const p = sasaranDari(l) ?? A.dada.clone().add(v3(-sd * 0.1, 0, 0.2));
        const dir = p.clone().sub(bahu).normalize();
        const datang = seg(k, 0, 0.35);
        const pulang = seg(k, 0.78, 1);
        const dorong = 0.025 * Math.max(0, Math.sin(Math.PI * clamp01((k - 0.38) / 0.36) * 2));
        const w1 = pergelangan(p, dir, RAIH_UJUNG + 0.025 - dorong);
        aktif({ pos: busur(a0.pos, w1, datang, 0.05).lerp(a0.pos, pulang), dir: a0.dir.clone().lerp(dir, datang).normalize(), palm: palmDalam(sd, dir), jari: "touch", w: 1 });
        break;
      }
      case "putar": {
        const p = sasaranDari(l) ?? A.dada.clone().add(v3(-sd * 0.1, -0.05, 0.22));
        const dir = p.clone().sub(bahu).normalize();
        const w1 = pergelangan(p, dir);
        const datang = seg(k, 0, 0.3);
        const pulang = seg(k, 0.82, 1);
        const sudut = 1.1 * Math.sin(Math.PI * 2 * clamp01((k - 0.3) / 0.52)) * (k > 0.3 && k < 0.82 ? 1 : 0);
        const palm0 = palmDalam(sd, dir);
        aktif({ pos: busur(a0.pos, w1, datang, 0.04).lerp(a0.pos, pulang), dir: a0.dir.clone().lerp(dir, datang).normalize(), palm: palm0.applyAxisAngle(dir, sudut), jari: "grip", w: 1, putar: sudut });
        if (l.ke && benda.has(l.ke)) benda.get(l.ke)!.putar = sudut;
        break;
      }
      case "lempar": {
        // ancang-ancang ke belakang bahu → ayun cepat ke depan-atas → benda lepas di 62 % lalu melayang (balistik)
        const belakang = bahu.clone().add(v3(sd * 0.08, 0.22, -0.18));
        const depan = bahu.clone().add(v3(-sd * 0.05, 0.12, 0.5));
        const ancang = seg(k, 0, 0.4);
        const ayun = seg(k, 0.4, 0.62);
        const pulang = seg(k, 0.75, 1);
        const pos = a0.pos.clone().lerp(belakang, ancang).lerp(depan, ayun).lerp(A.rest[s], pulang);
        aktif({ pos, dir: v3(0, 0.3, 1).normalize().lerp(a0.dir, pulang).normalize(), palm: palmDalam(sd, v3(0, 0, 1)), jari: k < 0.62 ? "grip" : "relaxed", w: 1 + (base[s].w - 1) * pulang });
        if (pegang && k >= 0.62) {
          const b = benda.get(pegang)!;
          const tl = (u - lama * 0.62) * 1;
          const v0 = v3(-sd * 0.15, 2.2, 3.2);
          const p0 = depan.clone().addScaledVector(v3(0, 0.3, 1).normalize(), RAIH_UJUNG);
          const p = p0.clone().addScaledVector(v0, tl).add(v3(0, -4.9 * tl * tl, 0));
          if (p.y < 0.06) p.y = 0.06;
          b.tangan = null;
          b.terbang = true;
          b.pos = p;
        }
        break;
      }
      case "lambai": {
        const atas = bahu.clone().add(v3(sd * 0.1, 0.38, 0.12));
        const datang = seg(k, 0, 0.22);
        const pulang = seg(k, 0.8, 1);
        const goyang = Math.sin(k * Math.PI * 2 * 3) * 0.07 * datang * (1 - pulang);
        aktif({ pos: a0.pos.clone().lerp(atas.clone().add(v3(goyang, 0, 0)), datang).lerp(A.rest[s], pulang), dir: v3(0, 1, 0.15).normalize().lerp(A.restDir[s], pulang).normalize(), palm: v3(0, 0, 1), jari: "flat", w: 1 + (base[s].w - 1) * pulang });
        break;
      }
      case "tunjuk": {
        const p = sasaranDari(l) ?? A.dada.clone().add(v3(-sd * 0.6, 0.5, 1.4));
        const dir = p.clone().sub(bahu).normalize();
        const datang = seg(k, 0, 0.25);
        const pulang = seg(k, 0.8, 1);
        aktif({ pos: a0.pos.clone().lerp(bahu.clone().addScaledVector(dir, 0.52), datang).lerp(A.rest[s], pulang), dir: a0.dir.clone().lerp(dir, datang).normalize(), palm: v3(0, -1, 0), jari: "flat", w: 1 + (base[s].w - 1) * pulang });
        lihat = p;
        break;
      }
      case "turun": {
        const kk = seg(k, 0, 1);
        // kembali ke istirahat lewat atas (kebalikan angkatDulu), bobot IK turun hanya di akhir
        const pos = angkatDulu(A.rest[s], a0.pos, 1 - kk);
        const wDasar = base[s].w;
        const rebah = seg(k, 0.15, 0.7);
        const palmDasar = base[s].palm;
        aktif({ pos, dir: a0.dir.clone().lerp(A.restDir[s], rebah).normalize(), palm: palmDasar && a0.palm ? a0.palm.clone().lerp(palmDasar, rebah).normalize() : palmDasar, jari: "relaxed", w: a0.w + (wDasar - a0.w) * seg(k, 0.75, 1) });
        if (selesai) arm[s] = { ...arm[s], palm: base[s].palm, jari: base[s].fingers };
        break;
      }
    }
    // benda di tangan ikut miring / berputar
    for (const b of benda.values()) if (b.tangan === s) b.miring = arm[s].miring;
  }

  // ------------------------------------------------ susun frame
  const f: Frame = { ...base, l: { ...base.l }, r: { ...base.r } };
  for (const s of ["l", "r"] as const) {
    const a = arm[s];
    if (a.w <= 0.001) continue;
    // belum pernah digerakkan / sudah kembali ke istirahat: pakai lengan pose dasar apa adanya
    if (!urut.some((l) => (l.tangan ?? "r") === s && t >= l.mulai && (GERAK_TANGAN as readonly string[]).includes(l.gerak)) || (a.pos.distanceTo(A.rest[s]) < 0.002 && a.w === base[s].w)) continue;
    const sd = s === "l" ? 1 : -1;
    f[s] = {
      ...base[s],
      target: a.pos.clone(),
      w: a.w,
      hand: a.dir.clone().normalize(),
      pole: v3(sd * 0.75, -0.55, -0.5).normalize(),
      palm: a.palm,
      fingers: a.jari,
      ear: 0,
    };
  }
  // kepala: menunduk/menengadah + menoleh ke sasaran `lihat`
  if (lihat) {
    const d = lihat.clone().sub(A.headC).normalize();
    kepalaYaw = Math.atan2(d.x, Math.max(0.1, d.z)) * 0.6;
    kepalaPitch += -Math.asin(THREE.MathUtils.clamp(d.y, -0.8, 0.8)) * 0.5;
  }
  if (kepalaPitch || kepalaYaw) {
    const h = base.head.clone();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(kepalaPitch, kepalaYaw, 0, "YXZ"));
    f.head = h.applyQuaternion(q).normalize();
    f.headYaw = (base.headYaw ?? 0) + kepalaYaw;
  }
  f.mulut = mulut;
  return { frame: f, benda, mulut, anchors: A };
};
