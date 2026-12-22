/**
 * SUTRADARA KAMERA studio Geografi 3D Maps (ide A–D pemilik 2026-12-17):
 *  A. PENJAGA BINGKAI — di SETIAP frame, posisi kamera dihitung dari proyeksi nyata semua titik garis negara/subjek ke layar
 *     9:16, sehingga subjek SELALU UTUH dan DI TENGAH area aman (di bawah HUD, di atas subtitle). Bila mustahil → `[QA]`.
 *  B. KAMERA MENERUS + TRANSISI — tiap adegan punya gerak masuk/keluar (whip, tembus, angkat, geser, kilat) yang menyambung
 *     arah gerak adegan sebelumnya, di atas larut-silang 0,5 dtk; kabur gerak asli dari kecepatan kamera (PostFX `blur`).
 *  D. PUSTAKA GERAK — 10 gerak peta + 5 gerak globe, dipilih per adegan oleh rencana visual (scene/rencana-geo.ts).
 * Semua deterministik dari frame Remotion (tanpa useFrame/Math.random).
 */
import React, { createContext, useContext, useMemo } from "react";
import * as THREE from "three";
import type { GerakGeo, RencanaAdegan, TransisiGeo } from "../aturan/rencana-geo.ts";
import { periksaLonjakanKamera, skalaKamera } from "../aturan/kamera-halus.ts";
import { HUD_HEADER } from "./hud-geo.tsx";
export { periksaLonjakanKamera, skalaKamera };

export type Pose = { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number; up: THREE.Vector3 };
export type ArahanFn = (t: number) => Pose;

/** batas peta dunia datar (ekuirektangular, K = 0,036) dan Mercator (±88°, y = 231,9°) */
export const BATAS_DUNIA = { zMin: -90 * 0.036, zMax: 90 * 0.036 };
export const BATAS_MERCATOR = { zMin: -231.9 * 0.036, zMax: 231.9 * 0.036 };
/** area aman (pecahan layar, y dari atas): subtitle di ±0,78–0,85, HUD editorial di ±0,09–0,21, logo kanan atas */
export const AMAN_HUD = { x0: 0.085, x1: 0.915, y0: 0.245, y1: 0.755 };
export const AMAN = { x0: 0.085, x1: 0.915, y0: 0.19, y1: 0.755 };
export type Aman = typeof AMAN;
const ASPEK = 1080 / 1920;

// ------------------------------------------------------------------ konteks adegan (diisi SceneCanvas)
/** dur & ekor dalam DETIK */
export type KonteksSutradara = { rencana: RencanaAdegan | null; dur: number; ekor: number; index: number; id?: string; mulaiDtk?: number; slug?: string; kategori?: string; renderAman?: boolean };
const Ctx = createContext<KonteksSutradara>({ rencana: null, dur: 6, ekor: 0, index: 0 });
export const SutradaraProvider: React.FC<{ value: KonteksSutradara; children: React.ReactNode }> = ({ value, children }) => <Ctx.Provider value={value}>{children}</Ctx.Provider>;
export const useSutradara = () => useContext(Ctx);

// ------------------------------------------------------------------ orientasi & gerak
/** az/el/roll dalam derajat; isi = pecahan area aman yang diisi subjek; ox/oy = geser komposisi (pecahan area aman) */
export type Orientasi = { az: number; el: number; roll: number; fov: number; isi: number; ox: number; oy: number };
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const c01 = (x: number) => Math.min(1, Math.max(0, x));
const halus = (x: number) => {
  const u = c01(x);
  return u * u * (3 - 2 * u);
};
/** ease dengan kecepatan awal/akhir TIDAK nol (kamera tidak pernah berhenti, pemilik 2026-12-17) */
const lajuRata = (u: number) => 0.55 * c01(u) + 0.45 * halus(u);

type Kunci = Partial<Orientasi>;
type DefGerak = { a: Kunci; b: Kunci };
// PUSTAKA GERAK GIMBAL PRO (keputusan pemilik 2026-12-21):
// gerak kamera mulus & stabil untuk semua kategori Geografi 3D — orbit terkunci lembut ±8–12° di pusat subjek,
// tanpa roll miring/pusing, tanpa whip liar, dan padding lega agar tidak pernah memotong area sekitar.
const G: Record<GerakGeo, DefGerak> = {
  "orbit-kanan": { a: { az: -8, el: 58, isi: 0.78 }, b: { az: 8, el: 55, isi: 0.84 } },
  "orbit-kiri": { a: { az: 8, el: 56, isi: 0.78 }, b: { az: -8, el: 59, isi: 0.84 } },
  "crane-turun": { a: { az: -3, el: 74, isi: 0.76 }, b: { az: 3, el: 52, isi: 0.85 } },
  "crane-naik": { a: { az: 3, el: 50, isi: 0.84 }, b: { az: -3, el: 72, isi: 0.78 } },
  dorong: { a: { az: -2, el: 62, isi: 0.7 }, b: { az: 2, el: 56, isi: 0.86 } },
  "tarik-ungkap": { a: { az: 2, el: 54, isi: 0.88 }, b: { az: -2, el: 64, isi: 0.74 } },
  lintas: { a: { az: -11, el: 52, isi: 0.8 }, b: { az: 9, el: 50, isi: 0.84 } },
  spiral: { a: { az: 12, el: 72, isi: 0.74 }, b: { az: -6, el: 54, isi: 0.86 } },
  "putar-atas": { a: { az: -10, el: 78, isi: 0.8 }, b: { az: 10, el: 76, isi: 0.84 } },
  "miring-dorong": { a: { az: -5, el: 54, isi: 0.74, roll: 0 }, b: { az: 5, el: 56, isi: 0.85, roll: 0 } },
  "globe-dorong": { a: { az: -2, el: 4, isi: 0.74 }, b: { az: 4, el: 7, isi: 0.92 } },
  "globe-orbit": { a: { az: -12, el: 8, isi: 0.84 }, b: { az: 10, el: 4, isi: 0.88 } },
  "globe-naik": { a: { az: 5, el: -8, isi: 0.86 }, b: { az: -3, el: 10, isi: 0.88 } },
  "globe-tarik": { a: { az: -4, el: 8, isi: 0.94 }, b: { az: 4, el: 4, isi: 0.8 } },
  "globe-melayang": { a: { az: 7, el: 10, isi: 0.84, roll: 0 }, b: { az: -7, el: 3, isi: 0.9, roll: 0 } },
};
const DASAR: Orientasi = { az: 0, el: 58, roll: 0, fov: 34, isi: 0.82, ox: 0, oy: 0 };

/** orientasi gerak pada u 0..1 */
export const orientasiGerak = (g: GerakGeo, u: number, az0 = 0, globe = false): Orientasi => {
  const d = G[g] ?? G.dorong;
  const k = lajuRata(u);
  const a = { ...DASAR, ...(globe ? { el: 6, fov: 32 } : {}), ...d.a };
  const b = { ...a, ...d.b };
  return {
    az: lerp(a.az, b.az, k) + az0,
    el: lerp(a.el, b.el, k),
    roll: lerp(a.roll, b.roll, k),
    fov: lerp(a.fov, b.fov, k),
    isi: lerp(a.isi, b.isi, k),
    ox: lerp(a.ox, b.ox, k),
    oy: lerp(a.oy, b.oy, k),
  };
};

/** pengubah orientasi saat transisi masuk (u 0→1, awal adegan) / keluar (u 0→1, selama ekor larut-silang) */
export const MASUK_DTK = 0.75;
const ubahTransisi = (o: Orientasi, jenis: TransisiGeo | null, u: number, keluar: boolean, globe: boolean): Orientasi => {
  if (!jenis || jenis === "kilat") return o;
  // transisi gimbal sinematik lembut (tanpa sentakan whip liar atau roll miring)
  const w = keluar ? u * u * u : (1 - u) * (1 - u) * (1 - u);
  const arah = keluar ? 1 : -1;
  if (jenis === "whip") return { ...o, az: o.az + arah * 14 * w, roll: 0 };
  if (jenis === "tembus") return { ...o, isi: o.isi * (keluar ? 1 + 0.48 * w : 0.84 + 0.16 * (1 - w)), el: o.el + (globe ? 0 : 6 * w) };
  if (jenis === "angkat") return { ...o, el: Math.min(globe ? 32 : 84, o.el + 12 * w), isi: o.isi * (1 - 0.18 * w) };
  if (jenis === "geser") return { ...o, ox: o.ox + arah * 0.32 * w };
  return o;
};

// ------------------------------------------------------------------ penjaga bingkai
const kam = new THREE.PerspectiveCamera(34, ASPEK, 0.005, 800);
const tmp = new THREE.Vector3();
/** arah dari target ke kamera (az 0 = kamera di selatan menghadap utara; el 90 = tegak dari atas) */
const arahKamera = (az: number, el: number) => {
  const a = (az * Math.PI) / 180;
  const e = (Math.min(89.5, el) * Math.PI) / 180;
  return new THREE.Vector3(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a));
};
const pasang = (c: THREE.PerspectiveCamera, pos: THREE.Vector3, look: THREE.Vector3, fov: number, roll: number) => {
  c.position.copy(pos);
  c.up.set(0, 1, 0);
  c.lookAt(look);
  if (roll) c.rotateZ((roll * Math.PI) / 180);
  if (c.fov !== fov || c.aspect !== ASPEK) {
    c.fov = fov;
    c.aspect = ASPEK;
    c.updateProjectionMatrix();
  }
  c.updateMatrixWorld(true);
};
export type HasilBingkai = { pos: THREE.Vector3; look: THREE.Vector3; muat: boolean; kotak: { x0: number; y0: number; x1: number; y1: number } };
/**
 * Selesaikan jarak & titik bidik agar kotak proyeksi `pts` mengisi `o.isi` area aman dan pusatnya di tengah area aman
 * (+ geser ox/oy). 14 iterasi; hasil kontinu terhadap orientasi → gerak tetap mulus.
 */
export const bingkai = (pts: THREE.Vector3[], o: Orientasi, aman: Aman, pusat0?: THREE.Vector3, minJarak = 0.05, minTinggi = -Infinity): HasilBingkai => {
  const dir = arahKamera(o.az, o.el);
  const T = (pusat0 ?? pts.reduce((v, p) => v.add(p), new THREE.Vector3()).multiplyScalar(1 / Math.max(1, pts.length))).clone();
  let r = 0;
  for (const p of pts) r = Math.max(r, p.distanceTo(T));
  const tanV = Math.tan((o.fov * Math.PI) / 360);
  let d = Math.max(minJarak, (r / tanV) * 1.4 + 0.01);
  const W = (aman.x1 - aman.x0) * o.isi;
  const H = (aman.y1 - aman.y0) * o.isi;
  const cxT = (aman.x0 + aman.x1) / 2 + o.ox * (aman.x1 - aman.x0);
  const cyT = (aman.y0 + aman.y1) / 2 + o.oy * (aman.y1 - aman.y0);
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  let kotak = { x0: 0, y0: 0, x1: 1, y1: 1 };
  // 14 putaran cukup untuk hampir semua subjek; subjek sangat kecil (mis. Kathmandu–Everest) dilanjutkan sampai benar-benar muat
  for (let it = 0; it < 48; it++) {
    if (it >= 14 && kotak.x0 >= aman.x0 && kotak.x1 <= aman.x1 && kotak.y0 >= aman.y0 && kotak.y1 <= aman.y1) break;
    const pos = T.clone().addScaledVector(dir, d);
    if (pos.y < minTinggi) pos.y = minTinggi;
    pasang(kam, pos, T, o.fov, o.roll);
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const p of pts) {
      tmp.copy(p).project(kam);
      if (tmp.z > 1 || tmp.z < -1) continue;
      const sx = (tmp.x + 1) / 2;
      const sy = (1 - tmp.y) / 2;
      if (sx < x0) x0 = sx;
      if (sx > x1) x1 = sx;
      if (sy < y0) y0 = sy;
      if (sy > y1) y1 = sy;
    }
    if (!Number.isFinite(x0)) {
      d *= 1.6;
      continue;
    }
    kotak = { x0, y0, x1, y1 };
    const s = Math.max((x1 - x0) / W, (y1 - y0) / H, 1e-4);
    right.setFromMatrixColumn(kam.matrixWorld, 0);
    up.setFromMatrixColumn(kam.matrixWorld, 1);
    const dx = cxT - (x0 + x1) / 2;
    const dy = cyT - (y0 + y1) / 2;
    const tanH = tanV * ASPEK;
    T.addScaledVector(right, -dx * 2 * d * tanH * 0.9);
    T.addScaledVector(up, dy * 2 * d * tanV * 0.9);
    d = Math.max(minJarak, d * Math.pow(s, 0.85));
  }
  const pos = T.clone().addScaledVector(dir, d);
  if (pos.y < minTinggi) pos.y = minTinggi;
  const tol = 0.012;
  const muat = kotak.x0 >= aman.x0 - tol && kotak.x1 <= aman.x1 + tol && kotak.y0 >= aman.y0 - tol && kotak.y1 <= aman.y1 + tol;
  return { pos, look: T, muat, kotak };
};

/**
 * GLOBE BESAR (pemeriksa nomor 2, pemilik 2026-12-17): bola bumi selalu mengisi 84–97 % TINGGI layar (sisi kiri-kanan bola
 * boleh terpotong) — tidak ada lagi globe kecil di tengah langit hitam. Negara di depan bola diputar ke tengah oleh templat;
 * az/el gerak globe diperkecil (×0,12, maks. ±4°) agar negara tetap di tengah. `isi` gerak (0,72–1,0) → isi tinggi 0,84–0,90 (makin besar bola, makin sempit wilayah yang muat).
 */
export const ISI_GLOBE_MIN = 0.8;
export const isiTinggiGlobe = (isi: number) => 0.84 + (isi - 0.72) * 0.2;
export const bingkaiGlobe = (subjek: THREE.Vector3[], o: Orientasi, hud: boolean, dMin = 0): HasilBingkai => {
  const R = subjek.reduce((m, p) => Math.max(m, p.length()), 0.01);
  const fill = Math.max(0.05, isiTinggiGlobe(o.isi));
  const tanV = Math.tan((o.fov * Math.PI) / 360);
  const alpha = Math.atan(Math.min(fill, 6) * tanV);
  // negara lebar: bola mengecil sampai negaranya utuh; gerak mendekat/menjauh tetap ada (±4 %)
  const d0 = R / Math.sin(Math.max(0.01, alpha));
  const d = d0 >= dMin ? d0 : dMin * (1 + 0.25 * (0.94 - Math.min(0.94, o.isi)));
  const dir = arahKamera(o.az * 0.12, o.el * 0.12);
  const C = new THREE.Vector3(0, 0, 0);
  const pos = C.clone().addScaledVector(dir, d);
  // dengan HUD di atas: pusat bola sedikit di bawah tengah layar (3 % tinggi)
  const up = new THREE.Vector3(0, 1, 0).sub(dir.clone().multiplyScalar(dir.y)).normalize();
  const look = C.clone().addScaledVector(up, hud ? 0.06 * d * tanV : 0);
  return { pos, look, muat: true, kotak: { x0: 0, y0: 0, x1: 1, y1: 1 } };
};

/**
 * jarak kamera (dari pusat bola, menghadap −z) terdekat agar semua titik `pts` (koordinat dunia, setelah bola diputar) yang menghadap kamera
 * UTUH di layar & di atas subtitle. Aturan pemilik 2026-12-22 "objek wajib penuh" mengalahkan globe ≥ 80 % (Rusia tidak muat di globe sebesar itu).
 */
export const jarakBolaMuat = (pts: THREE.Vector3[], fov: number, lega = 0.86, geserX = 0) => {
  const tan = Math.tan((fov * Math.PI) / 360);
  const R = pts.reduce((m, p) => Math.max(m, p.length()), 0.01);
  for (let d = R * 1.5; d < R * 9; d += R * 0.03)
    if (
      pts.every((p) => {
        const z = d - p.z;
        if (p.z * d < R * R) return true; // di balik cakrawala
        const x = (Math.abs(p.x) + geserX) / (z * tan * ASPEK);
        const y = p.y / (z * tan);
        return x < lega && y > -0.5 && y < 0.74;
      })
    )
      return d;
  return R * 9;
};
/** arahan dengan batas isi globe sendiri (dibaca PengawasGeo) */
export type ArahanGlobe = ArahanFn & { isiMin?: number };

/** pecahan TINGGI layar yang tertutup bola (pusat di titik asal, radius r) dari kamera saat ini */
export const tinggiBolaDiLayar = (c: THREE.PerspectiveCamera, r: number) => {
  const P = c.position.clone();
  const d = P.length();
  if (d <= r * 1.0001) return 1;
  const n = P.clone().normalize();
  const cs = n.clone().multiplyScalar((r * r) / d);
  const rs = r * Math.sqrt(1 - (r * r) / (d * d));
  const u = new THREE.Vector3(0, 1, 0).cross(n);
  if (u.lengthSq() < 1e-6) u.set(1, 0, 0);
  u.normalize();
  const v = n.clone().cross(u).normalize();
  let y0 = Infinity;
  let y1 = -Infinity;
  const q = new THREE.Vector3();
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    q.copy(cs).addScaledVector(u, Math.cos(a) * rs).addScaledVector(v, Math.sin(a) * rs).project(c);
    if (q.z > 1 || q.z < -1) continue;
    y0 = Math.min(y0, Math.max(-1, Math.min(1, q.y)));
    y1 = Math.max(y1, Math.max(-1, Math.min(1, q.y)));
  }
  return Number.isFinite(y0) ? (y1 - y0) / 2 : 0;
};
/** batas isi bidang peta yang boleh terlihat (z utara negatif); di luarnya = tepi peta / kutub */
export type BatasLihat = { x0: number; x1: number; z0: number; z1: number };
export const LIHAT_DUNIA: BatasLihat = { x0: -19.4, x1: 19.4, z0: BATAS_DUNIA.zMin, z1: BATAS_DUNIA.zMax };
export const LIHAT_MERCATOR: BatasLihat = { x0: -19.4, x1: 19.4, z0: BATAS_MERCATOR.zMin, z1: BATAS_MERCATOR.zMax };
export const LIHAT_NEGARA: BatasLihat = { x0: -29, x1: 29, z0: -29, z1: 29 };
/** periksa tepi & sudut layar: menatap langit/cakrawala atau melewati batas peta → teks masalah, null = bersih */
export const periksaTepiPeta = (c: THREE.PerspectiveCamera, batas: BatasLihat): string | null => {
  const titik: [number, number][] = [
    [-1, 1],
    [0, 1],
    [1, 1],
    [-1, 0],
    [1, 0],
    [-1, -1],
    [0, -1],
    [1, -1],
  ];
  for (const [x, y] of titik) {
    const dirr = new THREE.Vector3(x, y, 0.5).unproject(c).sub(c.position).normalize();
    const tepi = `${y > 0 ? "atas" : y < 0 ? "bawah" : "tengah"}-${x < 0 ? "kiri" : x > 0 ? "kanan" : "tengah"}`;
    if (dirr.y > -0.01) return `langit/cakrawala terlihat di tepi ${tepi} layar`;
    const k = -c.position.y / dirr.y;
    const hx = c.position.x + dirr.x * k;
    const hz = c.position.z + dirr.z * k;
    if (hx < batas.x0 || hx > batas.x1 || hz < batas.z0 || hz > batas.z1) return `tepi peta / kutub terlihat di tepi ${tepi} layar (titik ${hx.toFixed(2)}, ${hz.toFixed(2)}; batas z ${batas.z0.toFixed(2)}…${batas.z1.toFixed(2)})`;
  }
  return null;
};
/** catat temuan QA sekali per adegan & jenis (dikumpulkan render.ts dari konsol browser) */
const sudahQa = new Set<string>();
export const qaSekali = (kunci: string, pesan: string) => {
  if (sudahQa.has(kunci)) return;
  sudahQa.add(kunci);
  console.warn(`[QA] ${pesan}`);
};

/** sinar dari sudut/tepi layar (NDC x,y) memotong bidang y = 0 → {sudut di bawah cakrawala, z titik potong} */
const sinar = (x: number, y: number) => {
  const d = new THREE.Vector3(x, y, 0.5).unproject(kam).sub(kam.position).normalize();
  const sudut = (Math.asin(Math.max(-1, Math.min(1, -d.y))) * 180) / Math.PI;
  const z = d.y < -1e-4 ? kam.position.z + (d.z * -kam.position.y) / d.y : -Infinity * Math.sign(-d.z || 1);
  return { sudut, z };
};
/** batas isi peta (z dunia; utara = negatif). Di luar batas = lewat kutub (tidak ada isi peta) */
export type BatasPeta = { zMin: number; zMax: number };
/**
 * PENJAGA CAKRAWALA & TEPI PETA: tepi atas layar menatap peta ≥ 14° di bawah cakrawala, dan tepi atas/bawah layar tidak
 * melewati kutub peta. Kamera dinaikkan (el) lalu, bila perlu, subjek digeser di dalam area aman (oy) — dicari dengan bagi
 * dua agar hasilnya kontinu (tanpa lompatan antar-frame).
 */
const lolosPeta = (b: HasilBingkai, o: Orientasi, batas?: BatasPeta) => {
  pasang(kam, b.pos, b.look, o.fov, o.roll);
  let ok = true;
  // jarak aman sebanding jarak kamera: guncang genggam (0,35 % jarak) tidak boleh memperlihatkan tepi peta
  const tepi = 0.05 + 0.016 * b.pos.distanceTo(b.look);
  for (const x of [-1, 0, 1]) {
    const atas = sinar(x, 1);
    if (atas.sudut < 14) return false;
    if (batas) {
      if (atas.z < batas.zMin + tepi) ok = false;
      const bawah = sinar(x, -1);
      if (bawah.z > batas.zMax - tepi) ok = false;
    }
  }
  return ok;
};
export const bingkaiPeta = (pts: THREE.Vector3[], o: Orientasi, aman: Aman, minTinggi: number, batas?: BatasPeta): HasilBingkai => {
  const solve = (oo: Orientasi) => bingkai(pts, oo, aman, undefined, 0.05, minTinggi);
  const lolos = (oo: Orientasi) => {
    const b = solve(oo);
    return lolosPeta(b, oo, batas) ? b : null;
  };
  const b0 = lolos(o);
  if (b0) return b0;
  // tahap 1 (2026-12-17; diperhalus 18 iterasi 2026-12-20 anti-getar kamera): kurangi putaran peta (az) dengan presisi < 0,001°
  const kurangiPutar = (oo: Orientasi) => {
    const nol = lolos({ ...oo, az: 0 });
    if (!nol) return null;
    if (Math.abs(oo.az) < 1e-4) return nol;
    let lo = 0;
    let hi = 1;
    let best = nol;
    for (let i = 0; i < 18; i++) {
      const mid = (lo + hi) / 2;
      const b = lolos({ ...oo, az: oo.az * mid });
      if (b) {
        lo = mid;
        best = b;
      } else hi = mid;
    }
    return best;
  };
  const r1 = kurangiPutar(o);
  if (r1) return r1;
  // tahap 2: kamera lebih tegak — cari el terkecil (az = 0) dengan 18 iterasi (presisi ~0,0001° → 0 getar antar-frame!)
  const oTop = { ...o, el: Math.max(o.el, 88), az: 0 };
  const bTop = lolos(oTop);
  if (bTop) {
    let lo = o.el;
    let hi = oTop.el;
    let best = bTop;
    for (let i = 0; i < 18; i++) {
      const mid = (lo + hi) / 2;
      const b = lolos({ ...o, el: mid, az: 0 });
      if (b) {
        hi = mid;
        best = b;
      } else lo = mid;
    }
    return best;
  }
  if (!batas) return solve(oTop);
  // tahap 3: tegak & lurus pun masih lewat kutub → tentukan arah geser SECARA DETERMINISTIK dari posisi lintang subjek
  // (bukan dari flip biner sinar atas/bawah yang bisa membalik +1↔-1 mendadak di sekitar khatulistiwa seperti Indonesia/Brasil!)
  const lurus = oTop;
  const bL = solve(lurus);
  pasang(kam, bL.pos, bL.look, lurus.fov, lurus.roll);
  const zTengahPeta = (batas.zMin + batas.zMax) * 0.5;
  const zSubjek = pts.reduce((a, p) => a + p.z, 0) / Math.max(1, pts.length);
  const jauhDariKhatulistiwa = Math.abs(zSubjek - zTengahPeta) > 0.25;
  // di khatulistiwa (Indonesia/Brasil/Kongo): JANGAN lempar subjek ke atas/bawah — langsung dekatkan `isi` simetris di tengah (oy = 0)!
  const tanda = !jauhDariKhatulistiwa ? 0 : zSubjek < zTengahPeta ? -1 : 1;
  const hAman = Math.max(0.01, aman.y1 - aman.y0);
  const ruangNyata =
    tanda < 0
      ? Math.max(0, (bL.kotak.y0 - aman.y0) / hAman)
      : tanda > 0
        ? Math.max(0, (aman.y1 - bL.kotak.y1) / hAman)
        : 0;
  const maks0 = tanda === 0 ? 0 : Math.min(0.42, Math.max((1 - lurus.isi) / 2, ruangNyata * 0.92));
  if (maks0 > 0) {
    const penuh0 = lolos({ ...lurus, oy: tanda * maks0 });
    if (penuh0) {
      let lo = 0;
      let hi = maks0;
      let best = penuh0;
      for (let i = 0; i < 18; i++) {
        const mid = (lo + hi) / 2;
        const b = lolos({ ...lurus, oy: tanda * mid });
        if (b) {
          hi = mid;
          best = b;
        } else lo = mid;
      }
      return best;
    }
  }
  const oyMaks1 = tanda === 0 ? 0 : tanda * Math.min(0.4, ruangNyata * 0.9);
  const penuh1 = lolos({ ...lurus, isi: 1, oy: oyMaks1 });
  if (penuh1) {
    let lo = lurus.isi;
    let hi = 1;
    let best = penuh1;
    for (let i = 0; i < 18; i++) {
      const mid = (lo + hi) / 2;
      const oyMid = tanda === 0 ? 0 : tanda * Math.min(0.4, Math.max((1 - mid) / 2, ruangNyata * 0.9));
      const b = lolos({ ...lurus, isi: mid, oy: oyMid });
      if (b) {
        hi = mid;
        best = b;
      } else lo = mid;
    }
    return best;
  }
  // mustahil (subjek terlalu tinggi untuk peta 9:16): tampilan terbaik — pengawas mencatat [QA] tepi peta
  return solve({ ...lurus, isi: 1, oy: oyMaks1 });
};

/** titik garis negara (lon/lat → dunia lewat `ke`), diringkas ke ±`maks` titik */
export const titikSubjek = (g: number[][][][], ke: (lon: number, lat: number) => THREE.Vector3, maks = 420) => {
  const semua: number[][] = [];
  for (const poly of g) for (const p of poly[0]) semua.push(p);
  const langkah = Math.max(1, Math.floor(semua.length / maks));
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < semua.length; i += langkah) out.push(ke(semua[i][0], semua[i][1]));
  // titik ekstrem selalu ikut (tidak ada ujung negara yang lolos dari bingkai)
  const ext = [0, 1].flatMap((ax) => [semua.reduce((a, b) => (b[ax] < a[ax] ? b : a)), semua.reduce((a, b) => (b[ax] > a[ax] ? b : a))]);
  for (const p of ext) out.push(ke(p[0], p[1]));
  return out;
};
/** titik bola (globe utuh) untuk dibingkai */
export const titikBola = (r: number, n = 240) => {
  const out: THREE.Vector3[] = [];
  const ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2;
    const rr = Math.sqrt(1 - y * y);
    out.push(new THREE.Vector3(Math.cos(ga * i) * rr * r, y * r, Math.sin(ga * i) * rr * r));
  }
  return out;
};

// ------------------------------------------------------------------ arahan per adegan
export type OpsiArahan = {
  /** "peta" (bidang datar, laut di y≈0) atau "globe" (bola di titik asal) */
  jenis: "peta" | "globe";
  hud?: boolean;
  /** timpa gerak rencana (mis. templat khusus) */
  gerak?: GerakGeo;
  /** kali isi (mis. 0,9 agar label & pin di tepi tetap lega) */
  isiKali?: number;
  /** subjek akhir berbeda (mis. tokoh/kota): bingkai berpindah halus dari subjek ke subjekAkhir mulai `pindahMulai` */
  subjekAkhir?: THREE.Vector3[] | null;
  /** subjek bergerak per waktu `t` (mis. siluet negara diseret di ukuran-asli): kamera membidik subjek nyata tiap frame */
  subjekPada?: ((t: number) => THREE.Vector3[]) | null;
  /** seberapa jauh kamera sedikit mundur di puncak lintasan gerak `subjekPada` (0..0.4; bawaan 0.24 agar peta sekitar tetap terbaca) */
  isiTerbang?: number;
  pindahMulai?: number;
  pindahSelesai?: number;
  /** tinggi kamera minimum di atas peta */
  minTinggi?: number;
  /** guncang genggam (0 = mati) */
  guncang?: number;
  /** batas isi peta (z dunia) — peta dunia ekuirektangular ±90°·K, Mercator ±88° */
  batas?: BatasPeta;
  /** globe: titik negara (dunia, sudah diputar menghadap kamera) yang wajib utuh di layar */
  bolaMuat?: THREE.Vector3[] | null;
  /** arahan baru mulai di detik ini (fase sebelumnya diatur templat, mis. menukik dari angkasa) — tanpa transisi masuk */
  mulai?: number;
};

/**
 * Hook arahan kamera: mengembalikan fungsi t → pose. Gerak & transisi dari rencana visual adegan (konteks SceneCanvas);
 * subjek selalu dibingkai ulang tiap frame. Mencatat `[QA] subjek terpotong` bila subjek tak muat di bagian inti adegan.
 */
export const useArahan = (subjek: THREE.Vector3[] | null, opsi: OpsiArahan): ArahanFn | null => {
  const { rencana, dur, ekor } = useSutradara();
  const globe = opsi.jenis === "globe";
  return useMemo(() => {
    if (!subjek || !subjek.length) return null;
    const gerak: GerakGeo = opsi.gerak ?? rencana?.gerak ?? (globe ? "globe-dorong" : "dorong");
    const az0 = globe ? (rencana?.az0 ?? 0) * 0.4 : (rencana?.az0 ?? 0);
    const pakaiHud = HUD_HEADER && !!opsi.hud;
    const aman = pakaiHud ? AMAN_HUD : AMAN;
    const total = dur + ekor;
    const dMin = globe && opsi.bolaMuat?.length ? jarakBolaMuat(opsi.bolaMuat, 32, 0.84) : 0;
    const cache = new Map<number, Pose>();
    const evalSubjekPada = (tt: number) => {
      const m0 = opsi.mulai ?? 0;
      let o = orientasiGerak(gerak, (tt - m0) / Math.max(0.1, total - m0), az0, globe);
      o = { ...o, isi: o.isi * (opsi.isiKali ?? 1) };
      if (tt < MASUK_DTK && !m0) o = ubahTransisi(o, rencana?.masuk ?? null, tt / MASUK_DTK, false, globe);
      if (tt > dur && ekor > 0) o = ubahTransisi(o, rencana?.keluar ?? null, c01((tt - dur) / ekor), true, globe);
      let b = bingkaiPeta(subjek, o, aman, opsi.minTinggi ?? 0.04, opsi.batas);
      if (opsi.subjekPada) {
        const mul = opsi.pindahMulai ?? dur * 0.4;
        const sel = opsi.pindahSelesai ?? dur * 0.9;
        const m = halus((tt - mul) / Math.max(0.2, sel - mul));
        if (m > 0) {
          const ptsNow = opsi.subjekPada(tt);
          if (ptsNow && ptsNow.length) {
            const oFlight = { ...o, isi: o.isi * (1 - (opsi.isiTerbang ?? 0.24) * Math.sin(Math.PI * m)) };
            b = bingkaiPeta(ptsNow, oFlight, aman, opsi.minTinggi ?? 0.04, opsi.batas);
          }
          if (opsi.subjekAkhir && opsi.subjekAkhir.length && m > 0.6) {
            const w = halus((m - 0.6) / 0.4);
            const b2 = bingkaiPeta(opsi.subjekAkhir, o, aman, opsi.minTinggi ?? 0.01, opsi.batas);
            const posM = b.pos.clone().lerp(b2.pos, w);
            const lookM = b.look.clone().lerp(b2.look, w);
            b = { ...b, pos: posM, look: lookM, muat: w < 0.5 ? b.muat : b2.muat, kotak: w < 0.5 ? b.kotak : b2.kotak };
          }
        }
      }
      return { o, b };
    };
    // Pre-bake lintasan spline C¹ mulus khusus subjek bergerak (`subjekPada`, mis. Rusia→Afrika di Mercator):
    // dihitung 1× di useMemo (~24–32 titik kontrol, dihaluskan 2 pass, lalu di-CatmullRom centripetal) → 100% bebas snap 1-frame & jauh lebih cepat!
    const splineSubjekPada = (() => {
      if (globe || !opsi.subjekPada) return null;
      const N = Math.max(18, Math.ceil(total / 0.25));
      const posArr: THREE.Vector3[] = [];
      const lookArr: THREE.Vector3[] = [];
      for (let i = 0; i <= N; i++) {
        const tt = (i / N) * total;
        const ev = evalSubjekPada(tt);
        posArr.push(ev.b.pos.clone());
        lookArr.push(ev.b.look.clone());
      }
      // 2 pass penghalusan lembut (ujung dipertahankan) agar transisi antar-tahap bingkaiPeta 100% halus tanpa sudut tajam
      const smoothCtrl = (arr: THREE.Vector3[]) => {
        let cur = arr;
        for (let pass = 0; pass < 2; pass++) {
          const nxt = cur.map((v) => v.clone());
          for (let i = 1; i < cur.length - 1; i++) {
            nxt[i].set(
              0.25 * cur[i - 1].x + 0.5 * cur[i].x + 0.25 * cur[i + 1].x,
              0.25 * cur[i - 1].y + 0.5 * cur[i].y + 0.25 * cur[i + 1].y,
              0.25 * cur[i - 1].z + 0.5 * cur[i].z + 0.25 * cur[i + 1].z,
            );
          }
          cur = nxt;
        }
        return cur;
      };
      const posCurve = new THREE.CatmullRomCurve3(smoothCtrl(posArr), false, "centripetal");
      const lookCurve = new THREE.CatmullRomCurve3(smoothCtrl(lookArr), false, "centripetal");
      return { posCurve, lookCurve };
    })();
    // PENYEMBUH SENTAKAN (Gelombang 0B, 2026-12-22): penjaga tepi peta kadang berganti tahap di tengah adegan (mis. batang 3D & kelompok
    // negara) sehingga kamera melompat 1 frame. Bila lintasan asli tersentak, titik kuncinya dihaluskan; yang sudah mulus tidak disentuh.
    let jalurHalus: { pos: THREE.CatmullRomCurve3; look: THREE.CatmullRomCurve3 } | null = null;
    let senyap = true; // selama lintasan disampel di bawah (data bisa belum termuat) QA tidak dicatat; hanya frame yang benar-benar digambar
    const fn: ArahanFn = (t) => {
      const key = Math.round(t * 1000);
      const hit = cache.get(key);
      if (hit) return hit;
      // gerak utama berjalan sepanjang adegan + ekor (tidak berhenti saat larut-silang)
      const m0 = opsi.mulai ?? 0;
      let o = orientasiGerak(gerak, (t - m0) / Math.max(0.1, total - m0), az0, globe);
      o = { ...o, isi: o.isi * (opsi.isiKali ?? 1) };
      if (t < MASUK_DTK && !m0) o = ubahTransisi(o, rencana?.masuk ?? null, t / MASUK_DTK, false, globe);
      if (t > dur && ekor > 0) o = ubahTransisi(o, rencana?.keluar ?? null, c01((t - dur) / ekor), true, globe);
      let b = globe ? bingkaiGlobe(subjek, o, pakaiHud, dMin) : bingkaiPeta(subjek, o, aman, opsi.minTinggi ?? 0.04, opsi.batas);
      if (jalurHalus) {
        const u = Math.max(0, Math.min(1, t / Math.max(0.001, total)));
        b = { ...b, pos: jalurHalus.pos.getPoint(u), look: jalurHalus.look.getPoint(u) };
      } else if (splineSubjekPada) {
        const u = Math.max(0, Math.min(1, t / Math.max(0.001, total)));
        b = { ...b, pos: splineSubjekPada.posCurve.getPoint(u), look: splineSubjekPada.lookCurve.getPoint(u), muat: true };
      } else if (opsi.subjekAkhir && opsi.subjekAkhir.length) {
        const m = halus(((t - (opsi.pindahMulai ?? dur * 0.4)) / Math.max(0.2, (opsi.pindahSelesai ?? dur * 0.9) - (opsi.pindahMulai ?? dur * 0.4))));
        if (m > 0) {
          const b2 = bingkaiPeta(opsi.subjekAkhir, o, aman, opsi.minTinggi ?? 0.01, opsi.batas);
          // busur zoom-out halus saat berpindah jarak jauh (mis. menyeret negara lintas benua) agar peta tetap tajam & siluet jelas
          const posLerp = b.pos.clone().lerp(b2.pos, m);
          const lookLerp = b.look.clone().lerp(b2.look, m);
          if (!globe) {
            const jauh = b.look.distanceTo(b2.look);
            if (jauh > 0.6) {
              const naik = Math.sin(Math.PI * m) * Math.min(2.2, jauh * 0.28);
              const arah = posLerp.clone().sub(lookLerp).normalize();
              // pastikan busur zoom-out tetap lolos penjaga tepi peta/cakrawala (tanpa memicu QA)
              const cand = posLerp.clone().addScaledVector(arah, naik);
              if (lolosPeta({ ...b, pos: cand, look: lookLerp }, o, opsi.batas)) posLerp.copy(cand);
              else {
                const candSetengah = posLerp.clone().addScaledVector(arah, naik * 0.45);
                if (lolosPeta({ ...b, pos: candSetengah, look: lookLerp }, o, opsi.batas)) posLerp.copy(candSetengah);
              }
            }
          }
          // keutuhan dinilai pada bingkai yang dominan (awal → asal, akhir → tujuan)
          b = { ...b, pos: posLerp, look: lookLerp, muat: m < 0.5 ? b.muat : b2.muat, kotak: m < 0.5 ? b.kotak : b2.kotak };
        }
      }
      // stabilitas gimbal pro halus (deterministik, bebas getar tangan berlebihan)
      const dist = b.pos.distanceTo(b.look);
      const s = 0.0012 * dist * (opsi.guncang ?? 1);
      const pos = b.pos.clone();
      pos.x += Math.sin(t * 1.3) * s + Math.sin(t * 2.9 + 1) * s * 0.4;
      pos.y += Math.sin(t * 1.7 + 2) * s * 0.6;
      const inti = t > (opsi.mulai ?? 0) + MASUK_DTK + 0.1 && t < dur - 0.05;
      if (inti && !globe && !b.muat && !senyap && !cache.has(-1)) {
        cache.set(-1, null as unknown as Pose);
        console.warn(`[QA] subjek terpotong di detik ${t.toFixed(2)} (gerak ${gerak}) — kotak ${b.kotak.x0.toFixed(2)}–${b.kotak.x1.toFixed(2)} × ${b.kotak.y0.toFixed(2)}–${b.kotak.y1.toFixed(2)}`);
      }
      const pose: Pose = { pos, look: b.look, fov: o.fov, roll: o.roll, up: new THREE.Vector3(0, 1, 0) };
      if (cache.size > 64) cache.clear();
      cache.set(key, pose);
      return pose;
    };
    if (!globe && !splineSubjekPada && !opsi.mulai && periksaLonjakanKamera(fn, dur, 30)) {
      const N = Math.max(18, Math.ceil(total / 0.2));
      let pos: THREE.Vector3[] = [];
      let look: THREE.Vector3[] = [];
      for (let i = 0; i <= N; i++) {
        const p = fn((i / N) * total);
        pos.push(p.pos.clone());
        look.push(p.look.clone());
      }
      const haluskan = (a: THREE.Vector3[]) => a.map((v, i) => (i === 0 || i === a.length - 1 ? v : a[i - 1].clone().multiplyScalar(0.25).addScaledVector(v, 0.5).addScaledVector(a[i + 1], 0.25)));
      for (let k = 0; k < 5; k++) {
        pos = haluskan(pos);
        look = haluskan(look);
      }
      jalurHalus = { pos: new THREE.CatmullRomCurve3(pos, false, "centripetal"), look: new THREE.CatmullRomCurve3(look, false, "centripetal") };
    }
    senyap = false;
    cache.clear();
    if (dMin) (fn as ArahanGlobe).isiMin = 0.5;
    return fn;
  }, [subjek, rencana, dur, ekor, globe, opsi.gerak, opsi.hud, opsi.isiKali, opsi.subjekAkhir, opsi.subjekPada, opsi.isiTerbang, opsi.pindahMulai, opsi.pindahSelesai, opsi.minTinggi, opsi.guncang, opsi.mulai, opsi.batas, opsi.bolaMuat]); // eslint-disable-line react-hooks/exhaustive-deps
};
