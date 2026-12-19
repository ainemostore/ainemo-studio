/**
 * JALUR TUBUH (studio Anatomi 3D, tahap 3 — 2026-12-19): rute perjalanan sesuatu di dalam tubuh, dibangun dari posisi
 * organ & pembuluh ASLI di data BodyParts3D (koordinat meter, kaki y=0, depan = +z, kiri tubuh = +x).
 * Bagian lurus (kerongkongan, trakea, aorta, arteri paha/betis) memakai GARIS TENGAH yang dihitung dari titik-titik
 * jaringan aslinya; tikungan memakai titik pusat organ dari data yang sama.
 * Dipakai templat `jalur-tubuh` (engine/src/cinematic/templat-anatomi.tsx) dan validator (nama jalur & perhentian).
 */
import * as THREE from "three";
import type { Data } from "./anatomi-nyata.tsx";

type P3 = [number, number, number];
/** potongan rute: titik tetap, garis tengah jaringan asli (dicari dari nama bagian), atau perhentian bernama */
type Potongan =
  | { p: P3 }
  | { garis: RegExp; sistem: string; atas: number; bawah: number; n?: number; x?: [number, number] }
  | { henti: string; tahan?: number };

export type JalurDef = {
  nama: string;
  /** organ yang disorot (dan otomatis disimulasikan) sepanjang jalur */
  fokus: string[];
  /** organ sorot berganti sesuai tahap: adegan yang MULAI di/ setelah perhentian `mulai` memakai `fokus` tahap itu */
  tahap?: { mulai: string; fokus: string[] }[];
  /** warna "penumpang"; `ubah` = warna baru setelah perhentian tertentu (oksigen masuk darah) */
  warna: string;
  ubah?: { setelah: string; warna: string };
  potongan: Potongan[];
};

// ------------------------------------------------------------------ potongan bersama
const MULUT_KE_LAMBUNG: Potongan[] = [
  { p: [0, 1.536, 0.09] },
  { henti: "mulut", tahan: 0.5 },
  { p: [0, 1.53, 0.045] },
  { p: [0, 1.518, 0.008] },
  { p: [0.002, 1.49, -0.01] },
  { garis: /^esophagus$/i, sistem: "digestive", atas: 1.465, bawah: 1.205, n: 9 },
  { henti: "kerongkongan", tahan: 0 },
  { p: [0.03, 1.215, 0.018] },
  { p: [0.048, 1.185, 0.042] },
  { henti: "lambung", tahan: 1.1 },
  { p: [0.03, 1.152, 0.062] },
  { p: [-0.008, 1.15, 0.055] },
];
const USUS_HALUS: Potongan[] = [
  { p: [-0.03, 1.13, 0.042] },
  { p: [-0.036, 1.097, 0.03] },
  { p: [0.0, 1.086, 0.032] },
  { p: [0.056, 1.086, 0.036] },
  { p: [0.083, 1.031, 0.047] },
  { henti: "usus-halus", tahan: 0.7 },
  { p: [0.047, 1.005, 0.062] },
  { p: [0.0, 1.02, 0.071] },
  { p: [-0.04, 1.051, 0.065] },
  { p: [-0.043, 0.992, 0.053] },
  { p: [0.017, 0.985, 0.068] },
  { p: [0.07, 0.977, 0.051] },
  { p: [0.049, 0.949, 0.054] },
  { p: [-0.009, 0.965, 0.06] },
  { p: [-0.039, 0.948, 0.048] },
  { p: [0.028, 0.911, 0.039] },
  { p: [-0.023, 0.907, 0.034] },
  { p: [-0.069, 0.943, 0.032] },
];
/** jantung kiri → aorta naik → lengkung aorta → aorta turun (garis tengah asli) → arteri paha & betis kiri → kaki */
const JANTUNG_KE_KAKI: Potongan[] = [
  { p: [0.04, 1.29, 0.042] },
  { henti: "jantung", tahan: 0.9 },
  { p: [0.012, 1.325, 0.026] },
  { p: [0.011, 1.36, 0.02] },
  { p: [0.013, 1.386, -0.004] },
  { p: [0.016, 1.374, -0.028] },
  { garis: /^(descending thoracic aorta|abdominal aorta)$/i, sistem: "arterial", atas: 1.36, bawah: 1.03, n: 8 },
  { henti: "aorta", tahan: 0 },
  { p: [0.022, 1.008, 0.01] },
  { p: [0.042, 0.975, 0.014] },
  { garis: /^left femoral artery$/i, sistem: "arterial", atas: 0.9, bawah: 0.56, n: 6 },
  { p: [0.076, 0.46, -0.026] },
  { garis: /^left posterior tibial artery$/i, sistem: "arterial", atas: 0.36, bawah: 0.06, n: 5 },
  { henti: "kaki", tahan: 0.4 },
];

export const JALUR: Record<string, JalurDef> = {
  // makanan: mulut → kerongkongan → lambung → usus halus → usus besar → anus
  makanan: {
    nama: "perjalanan makanan",
    fokus: ["kerongkongan", "lambung", "usus"],
    warna: "#ffc978",
    potongan: [
      ...MULUT_KE_LAMBUNG,
      ...USUS_HALUS,
      { p: [-0.092, 0.956, 0.02] },
      { henti: "usus-besar", tahan: 0.6 },
      { p: [-0.096, 1.0, 0.02] },
      { p: [-0.095, 1.08, 0.022] },
      { p: [-0.084, 1.118, 0.036] },
      { p: [-0.04, 1.114, 0.06] },
      { p: [0.04, 1.11, 0.06] },
      { p: [0.098, 1.118, 0.038] },
      { p: [0.108, 1.06, 0.0] },
      { p: [0.098, 0.985, -0.01] },
      { p: [0.068, 0.932, -0.03] },
      { p: [0.03, 0.918, -0.046] },
      { p: [0.006, 0.9, -0.06] },
      { p: [0.008, 0.862, -0.07] },
      { p: [0.0, 0.836, -0.075] },
      { henti: "anus", tahan: 0.3 },
    ],
  },
  // oksigen: hidung → tenggorokan → trakea (garis tengah asli) → bronkus kiri → paru (oksigen masuk darah, berubah merah)
  //          → vena paru → jantung → aorta → kaki
  oksigen: {
    nama: "perjalanan oksigen",
    fokus: ["paru", "jantung"],
    tahap: [{ mulai: "jantung", fokus: ["jantung", "arteri"] }],
    warna: "#c8f4ff",
    ubah: { setelah: "paru", warna: "#ff3d52" },
    potongan: [
      { p: [0, 1.574, 0.104] },
      { henti: "hidung", tahan: 0.5 },
      { p: [0, 1.568, 0.062] },
      { p: [0, 1.556, 0.004] },
      { p: [0, 1.522, -0.006] },
      { p: [0, 1.488, 0.002] },
      { henti: "tenggorokan", tahan: 0 },
      { garis: /^trachea$/i, sistem: "respiratory", atas: 1.47, bawah: 1.37, n: 5 },
      { p: [0.006, 1.358, -0.012] },
      { p: [0.036, 1.337, -0.023] },
      { p: [0.066, 1.3, -0.02] },
      { p: [0.088, 1.262, -0.01] },
      { henti: "paru", tahan: 1.1 },
      { p: [0.062, 1.312, -0.004] },
      { p: [0.045, 1.322, 0.0] },
      { p: [0.03, 1.314, 0.008] },
      ...JANTUNG_KE_KAKI,
    ],
  },
  // darah: dari bilik kiri jantung, dipompa lewat aorta sampai kaki
  darah: {
    nama: "perjalanan darah",
    fokus: ["jantung", "arteri"],
    warna: "#ff3d52",
    potongan: [{ p: [0.03, 1.314, 0.008] }, ...JANTUNG_KE_KAKI],
  },
  // obat (tablet): mulut → lambung → usus halus → diserap ke vena porta → hati → vena cava → jantung → arteri leher → otak
  obat: {
    nama: "perjalanan obat",
    fokus: ["kerongkongan", "lambung", "usus"],
    tahap: [
      { mulai: "usus-halus", fokus: ["usus", "hati"] },
      { mulai: "hati", fokus: ["hati", "jantung"] },
      { mulai: "jantung", fokus: ["jantung", "arteri", "otak"] },
    ],
    warna: "#b98cff",
    potongan: [
      ...MULUT_KE_LAMBUNG,
      ...USUS_HALUS.slice(0, 6),
      { p: [0.02, 1.12, 0.045] },
      { p: [-0.014, 1.165, 0.034] },
      { p: [-0.04, 1.2, 0.04] },
      { henti: "hati", tahan: 1.0 },
      { p: [-0.02, 1.235, 0.018] },
      { p: [-0.015, 1.262, 0.015] },
      { p: [-0.018, 1.296, 0.02] },
      { p: [0.01, 1.3, 0.04] },
      { henti: "jantung", tahan: 0.8 },
      { p: [0.012, 1.325, 0.026] },
      { p: [0.011, 1.36, 0.02] },
      { p: [0.014, 1.384, 0.0] },
      { garis: /^left common carotid artery$/i, sistem: "arterial", atas: 1.45, bawah: 1.39, n: 4, x: [-1, 1] },
      { p: [0.022, 1.49, 0.0] },
      { p: [0.025, 1.535, -0.004] },
      { p: [0.018, 1.585, -0.01] },
      { henti: "otak", tahan: 0.6 },
    ],
  },
};
export const NAMA_JALUR = Object.keys(JALUR);
/** organ sorot untuk adegan yang mulai di perhentian `dari` */
export const fokusJalur = (j: string, dari?: string) => {
  const def = JALUR[j] ?? JALUR.makanan;
  const urut = hentiJalur(j);
  const iDari = dari ? urut.indexOf(dari) : 0;
  let f = def.fokus;
  for (const t of def.tahap ?? []) if (urut.indexOf(t.mulai) >= 0 && urut.indexOf(t.mulai) <= iDari) f = t.fokus;
  return f;
};
/** perhentian tiap jalur (untuk params.dari / params.sampai) */
export const hentiJalur = (j: string) => (JALUR[j]?.potongan ?? []).flatMap((x) => ("henti" in x ? [x.henti] : []));

// ------------------------------------------------------------------ pembangun rute
/** garis tengah jaringan asli: titik-titik bagian yang cocok dikelompokkan per ketinggian → pusat tiap kelompok (atas → bawah) */
const garisTengah = (d: Data, g: Extract<Potongan, { garis: RegExp }>) => {
  const n = g.n ?? 6;
  const jum = Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, c: 0 }));
  for (const p of d.atlas.parts) {
    if (p.system !== g.sistem || !g.garis.test(p.name)) continue;
    const pos = new Float32Array(d.buf[p.chunk], p.positions, p.vertexCount * 3);
    for (let i = 0; i < p.vertexCount; i += 2) {
      const y = pos[i * 3 + 1];
      if (y > g.atas || y < g.bawah) continue;
      const k = Math.min(n - 1, Math.floor(((g.atas - y) / (g.atas - g.bawah)) * n));
      jum[k].x += pos[i * 3];
      jum[k].y += y;
      jum[k].z += pos[i * 3 + 2];
      jum[k].c++;
    }
  }
  return jum.filter((b) => b.c > 0).map((b) => new THREE.Vector3(b.x / b.c, b.y / b.c, b.z / b.c));
};

export type Rute = {
  /** titik berjarak sama sepanjang rute */
  pts: THREE.Vector3[];
  /** perhentian: indeks titik + lama berhenti (dtk) */
  henti: { nama: string; i: number; tahan: number }[];
};
const cacheRute = new Map<string, Rute>();
export const bangunRute = (d: Data, jalur: string): Rute => {
  const hit = cacheRute.get(jalur);
  if (hit) return hit;
  const def = JALUR[jalur] ?? JALUR.makanan;
  const titik: THREE.Vector3[] = [];
  const tanda: { nama: string; at: THREE.Vector3; urut: number; tahan: number }[] = [];
  for (const x of def.potongan) {
    if ("p" in x) titik.push(new THREE.Vector3(...x.p));
    else if ("garis" in x) titik.push(...garisTengah(d, x));
    else if (titik.length) tanda.push({ nama: x.henti, at: titik[titik.length - 1].clone(), urut: titik.length - 1, tahan: x.tahan ?? 0.5 });
  }
  // buang titik yang terlalu rapat (kurva tidak berbelit di garis tengah yang padat)
  const rapi: THREE.Vector3[] = [];
  const peta: number[] = [];
  for (let i = 0; i < titik.length; i++) {
    if (rapi.length && rapi[rapi.length - 1].distanceTo(titik[i]) < 0.006) {
      peta.push(rapi.length - 1);
      continue;
    }
    peta.push(rapi.length);
    rapi.push(titik[i]);
  }
  const kurva = new THREE.CatmullRomCurve3(rapi, false, "centripetal");
  const N = Math.max(400, Math.round(kurva.getLength() / 0.0015));
  const pts = kurva.getSpacedPoints(N);
  // indeks perhentian: titik terdekat, dicari maju (jalur usus berkelok tidak boleh "melompat" ke lilitan sebelumnya)
  let dari = 0;
  const henti = tanda.map((h) => {
    const target = rapi[peta[h.urut]];
    let best = dari;
    let bd = Infinity;
    for (let i = dari; i < pts.length; i++) {
      const dd = pts[i].distanceToSquared(target);
      if (dd < bd) {
        bd = dd;
        best = i;
      }
      if (i > best + 120 && bd < 1e-5) break;
    }
    dari = best;
    return { nama: h.nama, i: best, tahan: h.tahan };
  });
  const r = { pts, henti };
  cacheRute.set(jalur, r);
  return r;
};

/**
 * Jadwal gerak: penumpang berjalan dari perhentian `dari` ke `sampai` antara detik t0..t1, berhenti sebentar di tiap
 * perhentian di antaranya (lambung, paru, jantung, hati…), kecepatan sebanding panjang ruas, mulus (ease) di tiap ruas.
 * Hasil: fungsi detik → indeks titik (pecahan) di `rute.pts`.
 */
export const jadwalRute = (r: Rute, dari: string | undefined, sampai: string | undefined, t0: number, t1: number) => {
  const iDari = Math.max(0, r.henti.findIndex((h) => h.nama === dari));
  const iSampaiRaw = sampai ? r.henti.findIndex((h) => h.nama === sampai) : -1;
  const iSampai = iSampaiRaw >= 0 ? Math.max(iSampaiRaw, iDari) : r.henti.length - 1;
  const awal = dari && r.henti[iDari] ? r.henti[iDari].i : 0;
  const akhir = r.henti[iSampai] && (sampai || iSampai < r.henti.length - 1) ? r.henti[iSampai].i : r.pts.length - 1;
  const tengah = r.henti.filter((h, k) => k > iDari && k < iSampai && h.i > awal && h.i < akhir);
  const simpul = [awal, ...tengah.map((h) => h.i), Math.max(akhir, awal + 1)];
  const tahan = [0, ...tengah.map((h) => h.tahan), 0];
  const total = Math.max(0.5, t1 - t0);
  // jeda tidak boleh memakan lebih dari 45 % waktu
  const sumT = tahan.reduce((a, b) => a + b, 0);
  const skalaT = sumT > total * 0.45 ? (total * 0.45) / sumT : 1;
  const jalan = total - sumT * skalaT;
  const panjang = simpul.slice(1).map((v, k) => v - simpul[k]);
  const sumP = panjang.reduce((a, b) => a + b, 0) || 1;
  const ruas: { a: number; b: number; ta: number; tb: number }[] = [];
  let t = t0;
  for (let k = 0; k < panjang.length; k++) {
    t += tahan[k] * skalaT;
    const dt = (jalan * panjang[k]) / sumP;
    ruas.push({ a: simpul[k], b: simpul[k + 1], ta: t, tb: t + dt });
    t += dt;
  }
  return (detik: number) => {
    if (detik <= t0) return awal;
    for (const s of ruas) {
      if (detik < s.ta) return s.a;
      if (detik <= s.tb) {
        const u = (detik - s.ta) / Math.max(1e-6, s.tb - s.ta);
        // ease lembut: tetap bergerak di tengah, melambat saat tiba di perhentian
        const e = u * u * (3 - 2 * u) * 0.7 + u * 0.3;
        return s.a + (s.b - s.a) * e;
      }
    }
    return simpul[simpul.length - 1];
  };
};
export const titikDi = (r: Rute, f: number, out = new THREE.Vector3()) => {
  const i = Math.max(0, Math.min(r.pts.length - 1, f));
  const a = Math.floor(i);
  const b = Math.min(r.pts.length - 1, a + 1);
  return out.copy(r.pts[a]).lerp(r.pts[b], i - a);
};
