/**
 * ANATOMI NYATA (studio Anatomi 3D, revisi pemilik 2026-12-17): tubuh manusia utuh dari data anatomi asli BodyParts3D
 * (2.234 bagian: kulit, kerangka, otot, arteri, vena, saraf, organ) — bukan bentuk karangan.
 * Aturan pemilik: tubuh WAJIB utuh (tangan & kaki tampil), semua organ & jaringan tetap tampil; organ yang DISOROT berwarna
 * realistis, sisanya abu-abu transparan (hantu X-ray) agar fokus jelas. Tanpa Blender.
 *
 * Data: "BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International"
 * (diadaptasi ke meter/Y-atas oleh proyek human-atlas, MIT). Diunduh sekali ke public/anatomi oleh scripts/lib/anatomi-data.ts.
 * Koordinat: meter, kaki di y=0, tinggi ±1,72 m, depan = +z, kiri tubuh = +x. Semua animasi lewat props dari frame.
 */
import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ConvexGeometry } from "three/examples/jsm/geometries/ConvexGeometry.js";
import { cancelRender, continueRender, delayRender, staticFile } from "remotion";
import { GLSL_NOISE, makeHolo, makeOrgan } from "./look.ts";

export type BagianAtlas = {
  id: string;
  name: string;
  system: string;
  chunk: number;
  positions: number;
  normals: number;
  indices: number;
  vertexCount: number;
  indexCount: number;
  bounds: [[number, number, number], [number, number, number]];
};
type Atlas = { parts: BagianAtlas[]; chunks: { url: string }[] };
export type Data = { atlas: Atlas; buf: ArrayBuffer[] };

// ------------------------------------------------------------------ organ yang bisa disorot (nama Indonesia)
type Warna = { color: string; deep: string; rim: string };
const W = (color: string, deep: string, rim: string): Warna => ({ color, deep, rim });
const nm = (re: RegExp) => (p: BagianAtlas) => re.test(p.name);
// BodyParts3D menyimpan jaringan hati sebagai "Hepatovenous segment I–IX" di sistem vena → dihitung sebagai organ hati
const HATI_SEGMEN = /hepatovenous segment/i;
const JANTUNG = /(ventricle|atrium|cusp of (aortic|pulmonary) valve|leaflet of (mitral|tricuspid) valve)/i;
const BUKAN_JANTUNG = /(third ventricle|fourth ventricle|lateral ventricle|interventricular foramen)/i;
export const ORGAN_TUBUH: Record<string, { nama: string; cocok: (p: BagianAtlas) => boolean; warna: Warna }> = {
  jantung: { nama: "jantung", cocok: (p) => JANTUNG.test(p.name) && !BUKAN_JANTUNG.test(p.name), warna: W("#b3242b", "#5a0d12", "#ff7a6e") },
  paru: { nama: "paru-paru", cocok: (p) => p.system === "respiratory" && /(bronch|trachea)/i.test(p.name), warna: W("#e6a3a0", "#8e4a4c", "#ffd9d4") },
  otak: { nama: "otak", cocok: (p) => p.system === "nervous" && p.bounds[0][1] > 1.45 && !/(nerve|ganglion)/i.test(p.name), warna: W("#e2bcb4", "#94645e", "#fff0ea") },
  hati: { nama: "hati", cocok: (p) => HATI_SEGMEN.test(p.name) || (p.system === "digestive" && /(liver|hepatic|gallbladder)/i.test(p.name)), warna: W("#7d2a1f", "#3b100b", "#d06a52") },
  lambung: { nama: "lambung", cocok: nm(/^stomach$/i), warna: W("#d98a7a", "#8a3f37", "#ffc9b8") },
  usus: { nama: "usus", cocok: nm(/(ileum|jejunum|duodenum|colon|cecum|caecum|rectum|appendix|taenia)/i), warna: W("#dc9c8c", "#8f4a40", "#ffd2c4") },
  ginjal: { nama: "ginjal", cocok: nm(/(kidney|ureter)/i), warna: W("#8e2f2a", "#46120f", "#e07a68") },
  "kandung-kemih": { nama: "kandung kemih", cocok: nm(/(urinary bladder|urethra)/i), warna: W("#d9a38c", "#8a5540", "#ffe0cc") },
  limpa: { nama: "limpa", cocok: nm(/^spleen$/i), warna: W("#6e1f2c", "#330a12", "#c85a6a") },
  pankreas: { nama: "pankreas", cocok: nm(/pancrea/i), warna: W("#e1b27c", "#8f6232", "#fff0cf") },
  kerongkongan: { nama: "kerongkongan", cocok: nm(/^esophagus$/i), warna: W("#d08a7c", "#874036", "#ffd0c2") },
  mata: { nama: "mata", cocok: (p) => p.system === "sensory" && /(eyeball|sclera|cornea|iris|lens|retina|choroid|vitreous)/i.test(p.name), warna: W("#f2efe8", "#8aa6b8", "#ffffff") },
  tulang: { nama: "kerangka", cocok: (p) => p.system === "skeletal", warna: W("#ece3cc", "#a8987a", "#ffffff") },
  otot: { nama: "otot", cocok: (p) => p.system === "muscular", warna: W("#a8322b", "#4f100c", "#ff8a76") },
  arteri: { nama: "pembuluh nadi", cocok: (p) => p.system === "arterial", warna: W("#d0142e", "#6a0612", "#ff6a7a") },
  vena: { nama: "pembuluh balik", cocok: (p) => p.system === "venous" && !HATI_SEGMEN.test(p.name), warna: W("#2f56b0", "#0f2050", "#8fb0ff") },
  saraf: { nama: "saraf", cocok: (p) => p.system === "nervous" && !(p.bounds[0][1] > 1.45 && !/(nerve|ganglion)/i.test(p.name)), warna: W("#f2cf5b", "#8a6a14", "#fff2b0") },
};
/** kunci lama templat (bahasa Inggris) → kunci organ */
export const ALIAS_ORGAN: Record<string, string> = { heart: "jantung", lungs: "paru", lung: "paru", brain: "otak", liver: "hati", stomach: "lambung", kidney: "ginjal", kidneys: "ginjal" };
export const kunciOrgan = (k: string) => (ORGAN_TUBUH[k] ? k : ALIAS_ORGAN[k] ?? null);

/** lapisan konteks (bagian yang tidak disorot) */
type Lapisan = "kulit" | "tulang" | "otot" | "pembuluh" | "saraf" | "organ";
const lapisanDari = (p: BagianAtlas): Lapisan => {
  if (p.system === "integumentary") return "kulit";
  if (p.system === "skeletal") return "tulang";
  if (p.system === "muscular") return "otot";
  if (HATI_SEGMEN.test(p.name)) return "organ";
  if (p.system === "arterial" || p.system === "venous") return "pembuluh";
  if (ORGAN_TUBUH.saraf.cocok(p)) return "saraf";
  return "organ";
};

// ------------------------------------------------------------------ pemuat (sekali per tab browser)
let dataP: Promise<Data> | null = null;
let dataSiap: Data | null = null;
const muatData = () => {
  if (!dataP)
    dataP = (async () => {
      const r = await fetch(staticFile("anatomi/atlas.json"));
      if (!r.ok) throw new Error("data anatomi belum ada (public/anatomi/atlas.json) — jalankan still/render lewat ainemo agar diunduh");
      const atlas = (await r.json()) as Atlas;
      const buf = await Promise.all(
        atlas.chunks.map(async (_, i) => {
          const b = await fetch(staticFile(`anatomi/body-${i}.bin`));
          if (!b.ok) throw new Error(`data anatomi body-${i}.bin tidak ada`);
          return b.arrayBuffer();
        }),
      );
      dataSiap = { atlas, buf };
      return dataSiap;
    })();
  return dataP;
};
/** data anatomi siap (render ditahan sampai termuat; gagal = error, bukan diam-diam kosong) */
export const useAnatomi = () => {
  const [d, setD] = useState<Data | null>(() => dataSiap);
  const [h] = useState(() => (dataSiap ? null : delayRender("memuat anatomi BodyParts3D", { timeoutInMilliseconds: 180000 })));
  useEffect(() => {
    if (h === null) return;
    muatData()
      .then((x) => {
        setD(x);
        continueRender(h);
      })
      .catch((e) => cancelRender(e));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return d;
};

const geoBagian = (d: Data, p: BagianAtlas) => {
  const b = d.buf[p.chunk];
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(b, p.positions, p.vertexCount * 3), 3));
  g.setAttribute("normal", new THREE.BufferAttribute(new Int16Array(b, p.normals, p.vertexCount * 3), 3, true));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(b, p.indices, p.indexCount), 1));
  return g;
};
const gabung = (d: Data, list: BagianAtlas[]) => {
  if (!list.length) return null;
  const m = mergeGeometries(list.map((p) => geoBagian(d, p)));
  if (!m) throw new Error("gagal menggabung geometri anatomi");
  return m;
};
/** paru-paru: BodyParts3D hanya punya pohon bronkus → selubung paru = cangkang cembung pohon bronkus kiri & kanan */
const selubungParu = (d: Data) => {
  const out: THREE.BufferGeometry[] = [];
  for (const sisi of [/^left/i, /^right/i]) {
    const pts: THREE.Vector3[] = [];
    for (const p of d.atlas.parts.filter((x) => x.system === "respiratory" && /bronch/i.test(x.name) && sisi.test(x.name))) {
      const pos = new Float32Array(d.buf[p.chunk], p.positions, p.vertexCount * 3);
      for (let i = 0; i < p.vertexCount; i += 7) pts.push(new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]));
    }
    if (pts.length < 8) continue;
    const c = pts.reduce((a, v) => a.add(v), new THREE.Vector3()).multiplyScalar(1 / pts.length);
    // cangkang sedikit membesar (jaringan paru menyelimuti cabang bronkus)
    const g = new ConvexGeometry(pts.map((v) => v.clone().sub(c).multiplyScalar(1.12).add(c)));
    g.deleteAttribute("uv");
    g.computeVertexNormals();
    out.push(g);
  }
  return out.length ? mergeGeometries(out.map((g) => (g.index ? g.toNonIndexed() : g))) : null;
};

/**
 * Geometri SATU organ saja dari data asli (templat `sehat-vs-rusak`, Anatomi 3D tahap 3, 2026-12-19).
 * `utama` = jaringan organ; paru: `utama` = pohon bronkus asli, `selubung` = jaringan paru (cangkang bronkus).
 */
const cacheOrgan = new Map<string, { utama: THREE.BufferGeometry | null; selubung: THREE.BufferGeometry | null }>();
export const geoOrgan = (d: Data, kunci: string) => {
  const hit = cacheOrgan.get(kunci);
  if (hit) return hit;
  const ps = d.atlas.parts.filter((p) => ORGAN_TUBUH[kunci]?.cocok(p));
  const out = { utama: gabung(d, ps), selubung: kunci === "paru" ? selubungParu(d) : null };
  cacheOrgan.set(kunci, out);
  return out;
};

// ------------------------------------------------------------------ saraf tepi (prosedural, mengikuti kerangka ASLI)
// BodyParts3D 4.0 hanya memuat otak & saraf kepala. Sumsum tulang belakang & saraf tepi (lengan, kaki, sela iga) dibuat
// sebagai tabung yang jalurnya diambil dari posisi tulang asli (ruas tulang belakang, humerus, radius/ulna, femur, tibia).
type P3 = [number, number, number];
let sarafCache: THREE.BufferGeometry | null = null;
const sarafTubuh = (d: Data) => {
  if (sarafCache) return sarafCache;
  const tulang = (re: RegExp) => d.atlas.parts.find((p) => p.system === "skeletal" && re.test(p.name));
  // kanal sumsum: di belakang badan ruas tulang belakang
  const RUAS = ["Atlas", "Axis", "Third cervical", "Fourth cervical", "Fifth cervical", "Sixth cervical", "Seventh cervical",
    ...["First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth", "Ninth", "Tenth", "Eleventh", "Twelfth"].map((n) => `${n} thoracic`),
    ...["First", "Second", "Third", "Fourth", "Fifth"].map((n) => `${n} lumbar`)];
  const kanal: P3[] = [[0, 1.6, -0.03]];
  const tinggiRuas: Record<string, number> = {};
  for (const r of RUAS) {
    const b = tulang(new RegExp(`^${r}( vertebra)?$`, "i"))?.bounds;
    if (!b) continue;
    const y = (b[0][1] + b[1][1]) / 2;
    tinggiRuas[r] = y;
    kanal.push([0, y, b[0][2] + 0.45 * (b[1][2] - b[0][2])]);
  }
  kanal.push([0, 0.93, -0.075], [0, 0.87, -0.085]);
  const jalur: { pts: P3[]; r: number }[] = [{ pts: kanal, r: 0.0055 }];
  for (const sx of [1, -1]) {
    const X = (p: P3): P3 => [p[0] * sx, p[1], p[2]];
    const add = (pts: P3[], r: number) => jalur.push({ pts: pts.map(X), r });
    // lengan: pleksus brakialis (leher bawah) → ketiak → sepanjang humerus → siku → lengan bawah → tangan
    add([[0.01, 1.455, -0.045], [0.06, 1.43, -0.03], [0.12, 1.4, -0.015], [0.165, 1.35, -0.015], [0.185, 1.25, -0.005], [0.205, 1.14, 0.0], [0.235, 1.0, 0.012], [0.252, 0.89, 0.022], [0.262, 0.83, 0.03], [0.266, 0.74, 0.034]], 0.0028); // median
    add([[0.165, 1.35, -0.015], [0.175, 1.25, -0.03], [0.198, 1.14, -0.03], [0.215, 1.0, -0.015], [0.238, 0.89, 0.0], [0.25, 0.8, 0.012], [0.252, 0.74, 0.018]], 0.0022); // ulnaris
    add([[0.165, 1.35, -0.015], [0.2, 1.29, -0.045], [0.235, 1.16, -0.025], [0.255, 1.02, 0.0], [0.27, 0.9, 0.025], [0.278, 0.82, 0.042]], 0.0022); // radialis
    // kaki: pleksus lumbosakral → n. iskiadikus di belakang paha → n. tibialis & n. fibularis → telapak & punggung kaki
    add([[0.0, 1.0, -0.06], [0.04, 0.93, -0.065], [0.075, 0.86, -0.07], [0.09, 0.78, -0.055], [0.088, 0.62, -0.045], [0.078, 0.48, -0.042], [0.07, 0.3, -0.045], [0.068, 0.1, -0.045], [0.075, 0.03, 0.0], [0.1, 0.012, 0.085]], 0.0035); // iskiadikus → tibialis
    add([[0.078, 0.48, -0.042], [0.103, 0.42, -0.03], [0.112, 0.25, -0.005], [0.108, 0.07, 0.03], [0.11, 0.03, 0.075]], 0.0022); // fibularis
    add([[0.0, 1.07, -0.05], [0.04, 0.98, -0.02], [0.08, 0.86, 0.035], [0.092, 0.72, 0.035], [0.082, 0.57, 0.03], [0.062, 0.46, 0.005], [0.05, 0.25, -0.012], [0.055, 0.08, -0.02]], 0.0024); // femoralis → safenus
    // saraf sela iga (ruas dada ke-3 s.d. ke-11): melingkar mengikuti iga dari tulang belakang ke depan
    // (lebih tipis & tidak seragam agar tidak tampak seperti per/pegas)
    ["Fourth", "Sixth", "Eighth", "Tenth"].forEach((n, i) => {
      const y = tinggiRuas[`${n} thoracic`];
      if (y === undefined) return;
      const w = 0.118 + 0.006 * Math.sin(i * 2.1);
      add([[0.02, y, -0.06], [0.08, y - 0.012, -0.062], [w, y - 0.035, -0.01], [w - 0.012, y - 0.06, 0.045]], 0.0009);
    });
  }
  // cabang kecil di sepanjang saraf utama (deterministik)
  const geos: THREE.BufferGeometry[] = [];
  let seed = 7;
  const acak = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (const j of jalur) {
    const kurva = new THREE.CatmullRomCurve3(j.pts.map((p) => new THREE.Vector3(...p)));
    const g = new THREE.TubeGeometry(kurva, Math.max(24, j.pts.length * 14), j.r, 6, false);
    g.deleteAttribute("uv");
    geos.push(g);
    if (j.r < 0.0015) continue;
    const n = Math.round(kurva.getLength() / 0.035);
    for (let i = 1; i < n; i++) {
      const a = kurva.getPointAt(i / n);
      const arah = new THREE.Vector3(acak() - 0.5, (acak() - 0.7) * 0.8, acak() - 0.5).normalize().multiplyScalar(0.02 + 0.03 * acak());
      const m = a.clone().add(arah.clone().multiplyScalar(0.5)).add(new THREE.Vector3(0, -0.006, 0));
      const c = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, m, a.clone().add(arah)]), 6, j.r * 0.4, 4, false);
      c.deleteAttribute("uv");
      geos.push(c);
    }
  }
  sarafCache = mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g)));
  return sarafCache;
};

const cacheGeo = new Map<string, Record<string, THREE.BufferGeometry | null>>();
/** jantung dipecah: serambi (atrium) & bilik (ventricle + katup) agar detak bisa berurutan seperti aslinya */
const SERAMBI = /atri/i;
const susun = (d: Data, fokus: string[], otot: boolean) => {
  const key = `${fokus.join(",")}|${otot ? 1 : 0}`;
  const hit = cacheGeo.get(key);
  if (hit) return hit;
  const sorot: Record<string, BagianAtlas[]> = Object.fromEntries(fokus.map((f) => [f, []]));
  const konteks: Record<Lapisan, BagianAtlas[]> = { kulit: [], tulang: [], otot: [], pembuluh: [], saraf: [], organ: [] };
  for (const p of d.atlas.parts) {
    const f = fokus.find((k) => ORGAN_TUBUH[k].cocok(p));
    if (f) sorot[f].push(p);
    else konteks[lapisanDari(p)].push(p);
  }
  const out: Record<string, THREE.BufferGeometry | null> = {};
  for (const f of fokus) {
    if (f === "jantung") {
      out["sorot:jantung-serambi"] = gabung(d, sorot[f].filter((p) => SERAMBI.test(p.name)));
      out["sorot:jantung-bilik"] = gabung(d, sorot[f].filter((p) => !SERAMBI.test(p.name)));
    } else out[`sorot:${f}`] = gabung(d, sorot[f]);
  }
  for (const l of Object.keys(konteks) as Lapisan[]) out[`konteks:${l}`] = l === "otot" && !otot ? null : gabung(d, konteks[l]);
  const paru = selubungParu(d);
  out[fokus.includes("paru") ? "sorot:paru-selubung" : "konteks:paru-selubung"] = paru;
  out[fokus.includes("saraf") ? "sorot:saraf-tubuh" : "konteks:saraf-tubuh"] = sarafTubuh(d);
  cacheGeo.set(key, out);
  return out;
};

/** pusat & ukuran organ (untuk kamera) dari data asli */
export const bingkaiOrgan = (d: Data, kunci: string) => {
  // sistem seluruh tubuh: bingkai = tubuh utuh (saraf tepi prosedural tidak ada di data BodyParts3D)
  if (["saraf", "arteri", "vena", "tulang", "otot"].includes(kunci)) return { pusat: [0, 0.88, 0] as [number, number, number], ukuran: 1.8 };
  const ps = d.atlas.parts.filter((p) => ORGAN_TUBUH[kunci]?.cocok(p));
  if (!ps.length) return { pusat: [0, 0.95, 0] as [number, number, number], ukuran: 1.8 };
  const mn = [0, 1, 2].map((i) => Math.min(...ps.map((p) => p.bounds[0][i])));
  const mx = [0, 1, 2].map((i) => Math.max(...ps.map((p) => p.bounds[1][i])));
  return { pusat: [0, 1, 2].map((i) => (mn[i] + mx[i]) / 2) as [number, number, number], ukuran: Math.max(mx[0] - mn[0], mx[1] - mn[1], (mx[2] - mn[2]) * 0.6) };
};

// ------------------------------------------------------------------ simulasi
/** irama jantung (detik → 0..1 kontraksi): serambi lebih dulu, bilik menyusul ±0,14 dtk (sistol) */
export const kontraksi = (t: number, periode: number, tunda: number) => {
  const x = (((t - tunda) % periode) + periode) % periode;
  const naik = 0.09;
  const turun = 0.22;
  return x < naik ? x / naik : x < naik + turun ? 1 - (x - naik) / turun : 0;
};
export const PERIODE_DETAK = 0.85; // ±70 detak per menit
/** pusat jantung (sumber aliran darah) di data BodyParts3D */
const PUSAT_JANTUNG = new THREE.Vector3(0.02, 1.305, 0.025);
/** sumber impuls saraf: batang otak (sinyal turun lewat sumsum tulang belakang ke tangan & kaki) */
const PUSAT_OTAK = new THREE.Vector3(0, 1.56, -0.02);
/** pangkal tenggorokan (udara masuk ke bronkus) */
const PUSAT_NAPAS = new THREE.Vector3(0, 1.46, 0.02);
/** napas tenang ±15 kali/menit: tarik 1,6 dtk, buang 2,4 dtk → 0..1 isi paru */
export const PERIODE_NAPAS = 4;
export const napasIsi = (t: number) => {
  const x = ((t % PERIODE_NAPAS) + PERIODE_NAPAS) % PERIODE_NAPAS;
  const e = (u: number) => u * u * (3 - 2 * u);
  return x < 1.6 ? e(x / 1.6) : 1 - e((x - 1.6) / 2.4);
};

/**
 * Pembuluh darah dengan aliran: denyut terang merambat menjauhi jantung (arteri, merah) atau menuju jantung (vena, biru),
 * berirama sesuai detak. Jarak diukur dari pusat jantung (cukup akurat karena pembuluh bercabang dari jantung ke ujung tubuh).
 */
/**
 * pusat = sumber gelombang · laju m/dtk · periode dtk · lebar pita · kuat cahaya · amp = dinding bergerak (peristaltik, m)
 * kedip = kilatan acak (sinyal otak) · tekstur = jaringan berbintik seperti organ asli (bukan pembuluh polos)
 */
type OpsiAliran = { pusat?: THREE.Vector3; laju?: number; periode?: number; lebar?: number; kuat?: number; amp?: number; kedip?: number; tekstur?: number };
const makeAliran = (warna: string, gelap: string, terang: string, arah: 1 | -1, o: OpsiAliran = {}) =>
  new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(warna) },
      uDeep: { value: new THREE.Color(gelap) },
      uPulse: { value: new THREE.Color(terang) },
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uPotong: { value: -1e6 },
      uPusat: { value: (o.pusat ?? PUSAT_JANTUNG).clone() },
      uArah: { value: arah },
      uPeriode: { value: o.periode ?? PERIODE_DETAK },
      // laju gelombang (m/dtk), lebar pita gelombang (0..1 dari jarak antar-gelombang), kekuatan cahaya
      uLaju: { value: o.laju ?? 0.5 },
      uLebar: { value: o.lebar ?? 0.16 },
      uKuat: { value: o.kuat ?? 0.75 },
      uAmp: { value: o.amp ?? 0 },
      uKedip: { value: o.kedip ?? 0 },
      uTekstur: { value: o.tekstur ?? 0 },
    },
    vertexShader: /* glsl */ `
      uniform vec3 uPusat; uniform float uTime, uArah, uPeriode, uLaju, uLebar, uAmp;
      varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main(){
        vec4 w = modelMatrix*vec4(position,1.);
        // peristaltik: dinding organ menggembung mengikuti gelombang (arah normal)
        if (uAmp > 0.) {
          float dv = distance(w.xyz, uPusat);
          float fv = fract(dv / (uLaju * uPeriode) - uArah * uTime / uPeriode);
          float gv = smoothstep(0., uLebar * .3, fv) * (1. - smoothstep(uLebar * .3, uLebar, fv));
          w.xyz += normalize(mat3(modelMatrix) * normal) * uAmp * gv;
        }
        vW = w.xyz;
        vec4 mv = viewMatrix*w;
        vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */ `
      ${GLSL_NOISE}
      uniform vec3 uColor, uDeep, uPulse, uPusat; uniform float uTime, uOpacity, uPotong, uArah, uPeriode, uLaju, uLebar, uKuat, uKedip, uTekstur;
      varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main(){
        if (vW.y < uPotong) discard;
        vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
        vec3 v = normalize(vV);
        float d = distance(vW, uPusat);
        // satu gelombang darah per detak, kecepatan ±1,1 m/dtk (dipercepat agar terbaca di video)
        // gelombang tiap detak merambat ±0,5 m/dtk (beberapa gelombang terlihat sekaligus di tubuh)
        float fase = fract(d / (uLaju * uPeriode) - uArah * uTime / uPeriode);
        float gel = smoothstep(.0, uLebar * .25, fase) * (1. - smoothstep(uLebar * .25, uLebar, fase));
        vec3 L = normalize(vec3(.4,.7,.6));
        float diff = .35 + .65*max(dot(n,L),0.);
        float fr = pow(1.-max(dot(n,v),0.), 2.2);
        vec3 dasar = uColor;
        if (uTekstur > 0.) dasar = mix(uDeep, uColor, mix(1., smoothstep(.25, .75, fbm(vW * uTekstur)), .85));
        vec3 c = mix(uDeep, dasar, .6 + .4*gel) * diff + uPulse * gel * uKuat + dasar * fr * .4;
        // kilatan acak (sinyal antar-sel saraf otak)
        if (uKedip > 0.) {
          vec3 sel = floor(vW * 140.);
          float h = fract(sin(dot(sel, vec3(12.9898, 78.233, 37.719)) + floor(uTime * 7.) * 1.7) * 43758.5453);
          c += uPulse * smoothstep(1. - .02 * uKedip, 1., h) * 1.4;
        }
        gl_FragColor = vec4(c, uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
    side: THREE.DoubleSide,
  });

// ------------------------------------------------------------------ material
const ABU = { kulit: "#7fe8d6", tulang: "#b9bec2", otot: "#80878c", pembuluh: "#8f969b", saraf: "#9da3a7", organ: "#959ca1" } as const;
// konteks abu-abu: dicampur biasa (bukan aditif) supaya lapisan bertumpuk tidak menyilaukan
const KUAT: Record<Lapisan, { power: number; base: number; op: number }> = {
  kulit: { power: 2.6, base: 0.015, op: 0.5 },
  tulang: { power: 1.6, base: 0.12, op: 0.42 },
  otot: { power: 1.8, base: 0.05, op: 0.16 },
  pembuluh: { power: 1.3, base: 0.2, op: 0.3 },
  saraf: { power: 1.3, base: 0.2, op: 0.26 },
  organ: { power: 1.5, base: 0.12, op: 0.3 },
};

/** simulasi yang tersedia (arahan pemilik 2026-12-17: yang dibahas WAJIB disimulasikan) */
export type { Simulasi } from "../scene/simulasi-anatomi.ts";
import type { Simulasi } from "../scene/simulasi-anatomi.ts";

/** sumber gelombang per organ (koordinat data BodyParts3D) */
const PUSAT_HATI = new THREE.Vector3(-0.035, 1.19, 0.05); // vena porta masuk ke hati
const PUSAT_LAMBUNG = new THREE.Vector3(0.03, 1.235, 0.0); // pintu lambung (dari kerongkongan)
const PUSAT_USUS = new THREE.Vector3(-0.03, 1.15, 0.03); // awal usus dua belas jari
const PUSAT_GINJAL = new THREE.Vector3(0, 1.12, -0.02); // setinggi kedua ginjal → turun lewat ureter
const PUSAT_KAKI = new THREE.Vector3(0, -0.05, 0); // pindai kerangka dari telapak kaki ke kepala
const PUSAT_OTAK_TENGAH = new THREE.Vector3(0, 1.62, -0.01);

/**
 * Tubuh utuh BodyParts3D. `fokus` = daftar kunci ORGAN_TUBUH yang disorot (berwarna realistis); lainnya abu-abu hantu.
 * `nyala` 0..1 = transisi dari abu-abu ke warna asli pada organ sorot; `redup` 0..1 = konteks makin samar saat kamera masuk.
 * `simulasi`: "detak" (serambi lalu bilik berkontraksi), "aliran" (darah mengalir di arteri & vena yang disorot).
 * `potong` = y garis pindai: bagian tubuh di bawahnya belum tampil (transisi tokoh kapsul → bedah).
 */
export const TubuhNyata: React.FC<{
  fokus?: string[];
  nyala?: number;
  redup?: number;
  waktu: number;
  otot?: boolean;
  kulit?: string;
  simulasi?: Simulasi[];
  potong?: number;
  /** pengali kecerahan kulit hologram (jalur-tubuh: kamera di DALAM tubuh → kulit ditipiskan agar tidak jadi kabut putih) */
  kulitOp?: number;
  /** pengali lapisan konteks lain (kerangka, pembuluh & organ abu-abu) — jalur-tubuh menipiskannya saat kamera dekat */
  konteksOp?: number;
}> = ({ fokus = [], nyala = 1, redup = 0, waktu, otot = false, kulit = ABU.kulit, simulasi = [], potong = -1e6, kulitOp = 1, konteksOp = 1 }) => {
  const d = useAnatomi();
  const fk = useMemo(() => fokus.map(kunciOrgan).filter(Boolean) as string[], [fokus.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  const aliran = simulasi.includes("aliran");
  const impuls = simulasi.includes("impuls");
  const napas = simulasi.includes("napas");
  const has = (x: Simulasi) => simulasi.includes(x);
  const geo = useMemo(() => (d ? susun(d, fk, otot) : null), [d, fk, otot]);
  const mats = useMemo(() => {
    const m: Record<string, THREE.Material & { uniforms?: Record<string, { value: unknown }> }> = {};
    for (const l of Object.keys(KUAT) as Lapisan[]) {
      m[`konteks:${l}`] = makeHolo(l === "kulit" ? kulit : ABU[l], { power: KUAT[l].power, base: KUAT[l].base });
      if (l !== "kulit") m[`konteks:${l}`].blending = THREE.NormalBlending;
    }
    m["konteks:paru-selubung"] = makeHolo("#a6adb1", { power: 2.2, base: 0.03 });
    m["konteks:paru-selubung"].blending = THREE.NormalBlending;
    m["konteks:saraf-tubuh"] = m["konteks:saraf"];
    for (const f of fk) {
      const w = ORGAN_TUBUH[f].warna;
      const nama = f === "jantung" ? ["jantung-serambi", "jantung-bilik"] : f === "saraf" ? ["saraf", "saraf-tubuh"] : [f];
      for (const n of nama) {
        m[`sorot:${n}`] =
          aliran && f === "arteri"
            ? makeAliran(w.color, w.deep, "#ff6f7c", 1)
            : aliran && f === "vena"
              ? makeAliran(w.color, w.deep, "#6f9bff", -1)
              : impuls && f === "saraf"
                ? // impuls listrik: kilatan kuning-putih cepat dari otak ke ujung tubuh (dipelankan agar terbaca)
                  makeAliran(w.color, w.deep, "#fffbe0", 1, { pusat: PUSAT_OTAK, laju: 1.6, periode: 0.5, lebar: 0.1, kuat: 1.6 })
                : napas && f === "paru"
                  ? // udara: gelombang putih-biru dari tenggorokan ke ujung bronkus, satu per tarikan napas
                    makeAliran(w.color, w.deep, "#eafcff", 1, { pusat: PUSAT_NAPAS, laju: 0.08, periode: PERIODE_NAPAS, lebar: 0.45, kuat: 1.5 })
                  : has("saring") && f === "hati"
                    ? // hati mengolah darah: gelombang hangat menyebar dari vena porta ke seluruh jaringan hati
                      makeAliran(w.color, w.deep, "#e0603e", 1, { pusat: PUSAT_HATI, laju: 0.06, periode: 1.6, lebar: 0.22, kuat: 0.45, tekstur: 55 })
                    : has("peristaltik") && (f === "lambung" || f === "usus" || f === "kerongkongan")
                      ? // gerak meremas bergelombang: dinding menggembung mendorong isi ke depan
                        makeAliran(w.color, w.deep, "#ffd2b8", 1, { pusat: f === "usus" ? PUSAT_USUS : PUSAT_LAMBUNG, laju: f === "usus" ? 0.04 : 0.03, periode: 1.4, lebar: 0.35, kuat: 0.5, amp: 0.0035, tekstur: 60 })
                      : has("urin") && (f === "ginjal" || f === "kandung-kemih")
                        ? // ginjal menyaring: gelombang kuning (urin) turun dari ginjal lewat ureter ke kandung kemih
                          makeAliran(w.color, w.deep, "#ffe27a", 1, { pusat: PUSAT_GINJAL, laju: 0.12, periode: 1.5, lebar: 0.3, kuat: 1.1, tekstur: 60 })
                        : has("rangka") && f === "tulang"
                          ? // pindai kepadatan tulang: cahaya putih-biru naik dari kaki ke kepala
                            makeAliran(w.color, w.deep, "#bfe8ff", 1, { pusat: PUSAT_KAKI, laju: 0.9, periode: 2.4, lebar: 0.14, kuat: 0.7, tekstur: 30 })
                          : has("sinyal") && f === "otak"
                            ? // sinyal otak: gelombang dari pusat + kilatan acak antar-sel saraf
                              makeAliran(w.color, w.deep, "#8fdcff", 1, { pusat: PUSAT_OTAK_TENGAH, laju: 0.12, periode: 0.9, lebar: 0.2, kuat: 0.5, kedip: 0.6, tekstur: 70 })
              : makeOrgan({ ...w, scale: 55, vein: 0.45, spec: 0.5, side: THREE.DoubleSide });
        m[`hantu:${n}`] = makeHolo(ABU.organ, { power: 1.5, base: 0.12 });
        m[`hantu:${n}`].blending = THREE.NormalBlending;
      }
    }
    m["sorot:paru-selubung"] = makeOrgan({ color: "#e9b0ab", deep: "#9a5a5a", rim: "#ffe3de", scale: 40, vein: 0.3, spec: 0.35, side: THREE.DoubleSide });
    return m;
  }, [fk.join(","), kulit, simulasi.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!geo) return null;
  const set = (k: string, op: number) => {
    const u = mats[k]?.uniforms;
    if (u?.uOpacity) u.uOpacity.value = op;
    if (u?.uTime) u.uTime.value = waktu;
    if (u?.uPotong) u.uPotong.value = potong;
  };
  for (const l of Object.keys(KUAT) as Lapisan[]) set(`konteks:${l}`, KUAT[l].op * (1 - 0.45 * redup) * (l === "kulit" ? kulitOp : konteksOp));
  set("konteks:paru-selubung", 0.3 * (1 - 0.45 * redup) * konteksOp);
  set("konteks:saraf-tubuh", KUAT.saraf.op * (1 - 0.45 * redup) * konteksOp);
  const detak = simulasi.includes("detak");
  const kS = detak ? kontraksi(waktu, PERIODE_DETAK, 0) : 0;
  const kB = detak ? kontraksi(waktu, PERIODE_DETAK, 0.14) : 0;
  for (const k of Object.keys(geo)) {
    if (!k.startsWith("sorot:")) continue;
    const n = k.slice(6);
    // napas: selubung paru lebih tembus agar bronkus & udara yang masuk terlihat
    set(k, n === "paru-selubung" ? (napas ? 0.3 : 0.7) * nyala : nyala);
    set(`hantu:${n}`, 0.5 * (1 - nyala));
    const u = mats[k]?.uniforms;
    // jantung menyala sedikit tiap kontraksi
    if (u?.uGlow) u.uGlow.value = 0.12 * nyala + (n === "jantung-bilik" ? 0.25 * kB : n === "jantung-serambi" ? 0.2 * kS : 0) * nyala;
  }
  return (
    <group>
      {Object.entries(geo).map(([k, g]) => {
        if (!g) return null;
        if (k.startsWith("konteks:")) return <mesh key={k} geometry={g} material={mats[k]} renderOrder={4} />;
        const n = k.slice(6);
        const inner = (
          <>
            {mats[`hantu:${n}`] ? <mesh geometry={g} material={mats[`hantu:${n}`]} renderOrder={4} /> : null}
            <mesh geometry={g} material={mats[k]} renderOrder={n === "paru-selubung" ? 7 : 9} />
          </>
        );
        // kontraksi: serambi & bilik mengecil di sekitar pusatnya masing-masing, bergantian
        const kontr = n === "jantung-serambi" ? kS : n === "jantung-bilik" ? kB : 0;
        // napas: paru mengembang ke samping & bawah saat menarik napas, mengempis saat membuang
        if (napas && (n === "paru" || n === "paru-selubung")) {
          const b = g.boundingBox ?? (g.computeBoundingBox(), g.boundingBox)!;
          const c = b.getCenter(new THREE.Vector3());
          c.y = b.max.y; // puncak paru relatif tetap, diafragma turun
          const isi = napasIsi(waktu);
          return (
            <group key={k} position={c} scale={[1 + 0.07 * isi, 1 + 0.06 * isi, 1 + 0.05 * isi]}>
              <group position={c.clone().multiplyScalar(-1)}>{inner}</group>
            </group>
          );
        }
        // kandung kemih terisi pelan saat ginjal menyaring
        if (has("urin") && n === "kandung-kemih") {
          const b = g.boundingBox ?? (g.computeBoundingBox(), g.boundingBox)!;
          const c = b.getCenter(new THREE.Vector3());
          c.y = b.min.y;
          const isi = 1 + 0.12 * (0.5 + 0.5 * Math.sin(waktu * 0.8));
          return (
            <group key={k} position={c} scale={isi}>
              <group position={c.clone().multiplyScalar(-1)}>{inner}</group>
            </group>
          );
        }
        if (n.startsWith("jantung")) {
          const b = g.boundingBox ?? (g.computeBoundingBox(), g.boundingBox)!;
          const c = b.getCenter(new THREE.Vector3());
          const s = 1 - (n === "jantung-bilik" ? 0.09 : 0.07) * kontr;
          return (
            <group key={k} position={c} scale={s}>
              <group position={c.clone().multiplyScalar(-1)}>{inner}</group>
            </group>
          );
        }
        return <group key={k}>{inner}</group>;
      })}
    </group>
  );
};
