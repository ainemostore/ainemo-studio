/**
 * LEMPENG TEKTONIK REALISTIS (`dim-lempeng`, pemilik 2026-12-22). Penampang bumi seperti buku geologi, tetapi dunia 3D sungguhan:
 *  - subduksi : laut di kiri, daratan + gunung api di kanan; lempeng laut melengkung turun ke bawah daratan mengikuti profil ASLI USGS Slab2,
 *               bidang gesekan menyala, lelehan naik dari ±110 km ke dapur magma lalu ke kawah.
 *  - tumbukan : dua benua bertabrakan, tanah terlipat menjadi pegunungan (Himalaya).
 *  - pisah    : dua lempeng menjauh, magma mengisi celah di punggung tengah samudra / lembah retakan.
 *  - geser    : dua lempeng bergesekan ke samping di sesar tegak.
 * `gempa` = gelombang merambat dari titik patah. Skala tegak dilebihkan supaya terbaca di layar 9:16.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { cariZonaLempeng, ZONA_LEMPENG } from "../data/data-lempeng.ts";
import { bahanAir, bahanMedan, NOISE, TONJOL } from "../bahan/bahan-nyata.ts";
import { fbm2, Pelat3D, ridge2, texAwanHalus } from "../alam/geo-skala.tsx";
import { clamp01, easeInOut, ramp, rnd } from "../../cinematic/look.ts";

export type JenisLempeng = "subduksi" | "tumbukan" | "pisah" | "geser";
const NOMOR: Record<JenisLempeng, number> = { subduksi: 0, tumbukan: 1, pisah: 2, geser: 3 };
const XT = -2.0; // palung
const XA = 2.15; // busur gunung api
const Y_PALUNG = -1.15;
const NP = 81;
const X0 = -10;
const LANGKAH = 0.25;

/** atas lempeng yang menunjam di koordinat adegan (satu nilai y tiap x) */
const profilLempeng = (jenis: JenisLempeng, profil: number[]) => {
  const y = new Float32Array(NP);
  const s = new Float32Array(NP);
  // teruskan data sampai 260 km dengan kemiringan terakhir yang makin curam
  const d = profil.slice();
  let mir = Math.max(2.6, (d[d.length - 1] - d[Math.max(0, d.length - 5)]) / Math.min(4, d.length - 1));
  while (d[d.length - 1] < 320) {
    mir = Math.min(13, mir * 1.11);
    d.push(d[d.length - 1] + mir);
  }
  const di = (km: number) => {
    const f = Math.min(d.length - 1.001, Math.max(0, km / 10));
    const i = Math.floor(f);
    return d[i] + (d[i + 1] - d[i]) * (f - i);
  };
  let kmBusur = 0;
  while (di(kmBusur) < d[0] + 105) kmBusur += 2;
  for (let i = 0; i < NP; i++) {
    const x = X0 + i * LANGKAH;
    if (jenis === "subduksi") {
      if (x <= XT) y[i] = -0.72 + 0.1 * Math.exp(-(((x + 3.6) / 0.9) ** 2)) - (0.43 * Math.max(0, x - (XT - 1.1)) ** 2) / 1.21;
      else y[i] = Y_PALUNG - ((di(((x - XT) / (XA - XT)) * kmBusur) - d[0]) / 105) * 4.5;
    } else if (jenis === "tumbukan") y[i] = x < -2.4 ? 0.2 : 0.2 - 0.32 * (x + 2.4) - 0.045 * (x + 2.4) ** 2;
    else y[i] = 0;
  }
  // lengkung lempeng nyata tidak bersudut: haluskan sambungan data
  for (let k = 0; k < 6; k++) {
    const a = y.slice();
    for (let i = 1; i < NP - 1; i++) y[i] = (a[i - 1] + 2 * a[i] + a[i + 1]) / 4;
  }
  for (let i = 1; i < NP; i++) s[i] = s[i - 1] + Math.hypot(LANGKAH, y[i] - y[i - 1]);
  return { y, s };
};

const kerucut = (x: number, z: number, cx: number, cz: number, r: number, h: number) => {
  const d = Math.hypot(x - cx, z - cz);
  if (d > r) return 0;
  const u = 1 - d / r;
  const sudut = Math.atan2(z - cz, x - cx);
  const alur = 1 - 0.13 * ridge2(sudut * 2.6 + cx, d * 0.5, 71, 3) * Math.sin(Math.PI * u);
  const lereng = (q: number) => 0.42 * q + 0.58 * q ** 2.7;
  if (d < r * 0.1) return h * (lereng(0.9) - 0.09 * (1 - (d / (r * 0.1)) ** 2));
  return h * lereng(u) * alur;
};
const GUNUNG = [
  [XA, 0, 2.5, 3.05],
  [XA + 1.1, -8.5, 3.0, 3.0],
  [XA - 0.6, -17, 3.4, 3.3],
  [XA + 2.6, -27, 4.6, 4.1],
  [XA + 0.2, -40, 5.6, 4.8],
];
const tinggi = (jenis: JenisLempeng, darat: boolean, prof: Float32Array) => (x: number, z: number) => {
  const n = fbm2(x * 0.55 + 4, z * 0.55 + 9, 31, 4) - 0.5;
  const r = ridge2(x * 0.42 + 2, z * 0.42 + 5, 47, 4);
  const lunak = clamp01(-z / 0.7); // tepi potongan sedikit lebih tenang
  if (jenis === "subduksi") {
    const kelok = z < 0 ? 0.55 * Math.sin(z * 0.23) : 0;
    const xx = x - kelok * lunak;
    const i = Math.min(NP - 2, Math.max(0, (Math.min(xx, XT) - X0) / LANGKAH));
    const i0 = Math.floor(i);
    const laut = prof[i0] + (prof[i0 + 1] - prof[i0]) * (i - i0);
    if (xx <= XT) return laut + n * 0.16 + r * 0.1 * lunak;
    const u = clamp01((xx - XT) / 2.6);
    const dasar = Y_PALUNG + 1.45 * (1 - (1 - u) ** 1.35);
    const pantai = clamp01((xx + 0.1) / 1.2);
    let h = dasar + n * (0.2 + 0.25 * pantai) + pantai * r * 0.42;
    for (const g of GUNUNG) {
      const k = kerucut(x, z, g[0], g[1], g[2], g[3]);
      if (k !== 0) h = h * (1 - clamp01(k / 0.5)) + Math.max(h, 0.15 + k + n * 0.12) * clamp01(k / 0.5);
    }
    return h;
  }
  if (jenis === "tumbukan") {
    const punggung = Math.exp(-(((x - 0.2) / 1.9) ** 2));
    const dataran = clamp01((x - 0.4) / 1.6) * 1.35;
    return 0.25 + Math.max(dataran, 0) + punggung * (1.3 + r * 2.1 + ridge2(x * 1.1, z * 0.9, 53, 3) * 0.6) + n * 0.3 + clamp01((x + 4) / 3) * r * 0.35;
  }
  if (jenis === "pisah") {
    const a = Math.abs(x + 0.35 * Math.sin(z * 0.3) * lunak);
    const lembah = Math.exp(-((a / 0.45) ** 2));
    if (darat) return 0.5 + 1.5 * clamp01((a - 0.9) / 0.9) ** 0.7 + r * 0.45 + n * 0.3 - 0.35 * lembah;
    return 1.05 * Math.exp(-a / 2.6) - 1.5 + r * 0.5 * Math.exp(-a / 4) + n * 0.25 - 0.6 * lembah;
  }
  const sesar = Math.exp(-((x / 0.32) ** 2));
  return 0.55 + r * 1.15 * clamp01(Math.abs(x) / 2.4) + n * 0.55 - 0.42 * sesar;
};

/** permukaan (melebar sampai cakrawala) + muka penampang yang tepi atasnya sama persis */
const bangun = (h: (x: number, z: number) => number, xa: number, xb: number) => {
  const NX = 260;
  const NZ = 190;
  const xs = Array.from({ length: NX + 1 }, (_, i) => {
    const u = -1 + (2 * i) / NX;
    return Math.min(xb, Math.max(xa, 34 * (0.2 * u + 0.8 * u ** 3)));
  });
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= NZ; j++) {
    const z = -78 * (0.12 * (j / NZ) + 0.88 * (j / NZ) ** 2.2);
    for (const x of xs) pos.push(x, h(x, z), z);
  }
  for (let j = 0; j < NZ; j++)
    for (let i = 0; i < NX; i++) {
      const a = j * (NX + 1) + i;
      if (xs[i] === xs[i + 1]) continue;
      idx.push(a, a + 1, a + NX + 1, a + 1, a + NX + 2, a + NX + 1);
    }
  const atas = new THREE.BufferGeometry();
  atas.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  atas.setIndex(idx);
  atas.computeVertexNormals();
  const p2: number[] = [];
  const h2: number[] = [];
  const i2: number[] = [];
  for (const x of xs) {
    const y = h(x, 0);
    p2.push(x, y, 0, x, -13, 0);
    h2.push(y, y);
  }
  for (let i = 0; i < NX; i++) if (xs[i] !== xs[i + 1]) i2.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const muka = new THREE.BufferGeometry();
  muka.setAttribute("position", new THREE.Float32BufferAttribute(p2, 3));
  muka.setAttribute("aAtas", new THREE.Float32BufferAttribute(h2, 1));
  muka.setIndex(i2);
  muka.computeVertexNormals();
  return { atas, muka, xs };
};

const ISI_PENAMPANG = `
  float cP(float a[${NP}], float x){ float f = clamp((x - (${X0.toFixed(1)})) / ${LANGKAH.toFixed(2)}, 0.0, ${(NP - 1.001).toFixed(3)}); int i = int(f); return mix(a[i], a[i+1], f - float(i)); }
  vec3 bara(float k){ return mix(mix(vec3(0.35,0.02,0.0), vec3(1.0,0.22,0.02), smoothstep(0.0,0.55,k)), vec3(1.0,0.78,0.32), smoothstep(0.55,1.0,k)) * smoothstep(0.0,0.25,k); }
`;
const bahanPenampang = (jenis: JenisLempeng, p: { y: Float32Array; s: Float32Array }, darat: boolean) => {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 });
  const u = {
    uY: { value: Array.from(p.y) }, uSl: { value: Array.from(p.s) },
    uK: { value: new THREE.Vector4(NOMOR[jenis], 0, 0, 0) }, // jenis, waktu, kemajuan, gempa
    uDarat: { value: darat ? 1 : 0 },
  };
  m.userData.uniforms = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aAtas; varying vec3 vBP; varying float vA;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvBP = position; vA = aAtas;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vBP; varying float vA; uniform float uY[${NP}]; uniform float uSl[${NP}]; uniform vec4 uK; uniform float uDarat;\n${NOISE}${ISI_PENAMPANG}`)
      .replace("#include <map_fragment>", `
        vec2 q = vBP.xy; float t = uK.y; float maju = uK.z; int jn = int(uK.x + 0.5);
        float w1 = bF(q * 0.9); float w2 = bF(q * 3.1 + 7.0); float w3 = bF(q * 11.0 + 3.0);
        vec3 bE = vec3(0.0);
        float dl = vA - q.y;                       // kedalaman dari permukaan
        // ---- mantel: batuan panas yang mengalir pelan, makin dalam makin membara
        vec2 qa = q * vec2(0.55, 0.8) + vec2(0.0, -t * 0.05);
        float al = bF(qa * 1.7 + bF(qa + 3.0) * 1.8);
        float dalam = smoothstep(-2.4, -9.5, q.y);
        vec3 mantel = mix(vec3(0.20,0.075,0.045), vec3(0.42,0.15,0.07), al) * (0.72 + 0.5 * w3);
        float urat = pow(1.0 - abs(al - 0.5) * 2.0, 7.0);
        bE += bara(clamp(urat * (0.35 + 0.65 * dalam) + dalam * 0.25, 0.0, 1.0)) * (0.05 + 0.26 * dalam);
        vec3 bC = mantel; float bT = w2 * 0.045 + w3 * 0.022;
        // ---- kerak benua: lapisan sedimen terlipat di atas, granit di bawah
        float lp = dl + (w1 - 0.5) * 0.5;
        float strata = bN(vec2(lp * 9.0, q.x * 0.25)) * 0.65 + bN(vec2(lp * 26.0, 5.0)) * 0.35;
        vec3 sedimen = mix(vec3(0.36,0.235,0.15), vec3(0.76,0.61,0.42), smoothstep(0.25, 0.75, strata));
        vec3 granit = mix(vec3(0.27,0.235,0.22), vec3(0.50,0.44,0.40), w2) * (0.8 + 0.4 * w3);
        float rtk = 1.0 - smoothstep(0.0, 0.035, abs(bF(q * 1.9 + 40.0) - 0.5));
        granit *= 1.0 - 0.4 * rtk;
        vec3 benua = mix(sedimen * (0.8 + 0.4 * w3), granit, smoothstep(0.8, 1.05, dl + (w1 - 0.5) * 0.45));
        vec3 litos = mix(vec3(0.17,0.19,0.18), vec3(0.32,0.34,0.31), w2) * (0.78 + 0.45 * w3);
        // alas kerak (Moho): makin tinggi gunungnya, makin dalam akarnya (isostasi) — bukan mengikuti lekuk permukaan
        float tbB = vA + 1.25 + 0.3 * max(vA, 0.0) + (w1 - 0.5) * 0.3;
        float tlB = tbB + 0.75 + (w1 - 0.5) * 0.3;
        float gesek = 0.0;
        if (jn == 0 || jn == 1) {
          float yS = cP(uY, q.x);
          // jarak tegak lurus sebenarnya ke atas lempeng (dn > 0 = di dalam lempeng) + panjang busurnya (sl)
          float dn = 99.0; float sl = 0.0; float xa = q.x; 
          for (int i = 0; i < ${NP - 1}; i++) {
            vec2 a = vec2(${X0.toFixed(1)} + float(i) * ${LANGKAH.toFixed(2)}, uY[i]); vec2 b = vec2(a.x + ${LANGKAH.toFixed(2)}, uY[i + 1]);
            float h = clamp(dot(q - a, b - a) / dot(b - a, b - a), 0.0, 1.0); float d = distance(q, mix(a, b, h));
            if (d < dn) { dn = d; sl = mix(uSl[i], uSl[i + 1], h); xa = mix(a.x, b.x, h); }
          }
          if (q.y > yS) dn = -dn;
          vec2 qs = vec2(sl - maju * 1.1, dn);                    // tekstur ikut bergerak turun bersama lempeng
          // benua / baji mantel di atas lempeng
          if (dn < 0.0) {
            bC = mix(mantel, litos, 1.0 - smoothstep(tlB - 0.12, tlB + 0.2, dl)); bE *= smoothstep(tlB - 0.2, tlB + 0.7, dl);
            bC = mix(bC, benua, 1.0 - smoothstep(tbB - 0.03, tbB + 0.03, dl));
            // sedimen terkikis & terlipat di mulut palung
            if (jn == 0) { float pr = (1.0 - smoothstep(-1.4, 0.1, q.x)); float lipat = bN(vec2((dl + 0.35 * sin(q.x * 9.0 + q.y * 4.0)) * 11.0, 2.0)); bC = mix(bC, mix(vec3(0.35,0.29,0.22), vec3(0.62,0.54,0.42), lipat) * (0.8 + 0.4 * w3), pr); }
          } else {
            float tk = jn == 0 ? 0.34 : 1.05; float tl = jn == 0 ? 1.75 : 2.1;
            float a1 = bF(qs * vec2(1.2, 4.0) + 11.0); float a3 = bF(qs * 10.0);
            float blok = 1.0 - smoothstep(0.0, 0.05, abs(fract(qs.x * 1.35 + 0.35 * bN(vec2(qs.x * 2.0, qs.y * 3.0))) - 0.5) * 0.74);
            vec3 basal = mix(vec3(0.12,0.145,0.17), vec3(0.27,0.31,0.34), a1) * (0.75 + 0.5 * a3) * (1.0 - 0.45 * blok);
            if (jn == 1) basal = mix(vec3(0.34,0.25,0.18), vec3(0.62,0.48,0.34), bN(vec2(dn * 8.0 + a1 * 1.2, qs.x * 0.2))) * (0.78 + 0.44 * a3);
            vec3 lt = mix(vec3(0.19,0.25,0.25), vec3(0.36,0.44,0.42), a1) * (0.76 + 0.48 * a3) * (1.0 - 0.28 * blok * step(dn, 1.1));
            vec3 lem = mix(basal, lt, smoothstep(tk - 0.02, tk + 0.03, dn));
            if (jn == 0) lem = mix(vec3(0.60,0.53,0.40) * (0.8 + 0.4 * a3), lem, smoothstep(0.05, 0.08, dn));
            float isi = 1.0 - smoothstep(tl - 0.1, tl + 0.16, dn + (a1 - 0.5) * 0.12);
            bC = mix(mantel, lem, isi); bE *= 1.0 - isi; bT = mix(bT, a1 * 0.05 + a3 * 0.025 - blok * 0.03, isi);
          }
          // bidang gesekan menyala
          float xf = jn == 0 ? ${(XT + 1.75).toFixed(2)} : 0.3;
          float daerah = smoothstep(xf - 1.6, xf - 0.5, xa) * (1.0 - smoothstep(xf + 0.5, xf + 1.5, xa));
          float pj = bF(vec2(sl * 5.0 - t * 0.5, 3.0));
          gesek = exp(-pow(dn / 0.055, 2.0)) * daerah * (0.55 + 0.7 * pj) + exp(-pow(dn / 0.24, 2.0)) * daerah * 0.32;
          vec2 pf = vec2(xf, cP(uY, xf)); float rf = length((q - pf) * vec2(0.8, 1.2));
          gesek += exp(-rf * rf / 0.05) * (0.8 + 0.25 * sin(t * 3.1)) ;
          gesek *= smoothstep(0.02, 0.35, maju);
          bE += bara(clamp(gesek, 0.0, 1.0)) * 1.25;
          if (uK.w > 0.0) { float r = length(q - pf); for (int k = 0; k < 4; k++) { float rr = fract(t * 0.42 + float(k) * 0.25) * 6.5; bE += vec3(1.0,0.62,0.28) * exp(-pow((r - rr) / 0.05, 2.0)) * (1.0 - rr / 6.5) * 0.9 * uK.w; } }
          // lelehan naik ke gunung api
          if (jn == 0 && dn < 0.12) {
            float yb = cP(uY, ${XA.toFixed(2)}); float un = clamp((q.y - yb) / (vA - yb + 0.001), 0.0, 1.0);
            float ck = (q.x - ${XA.toFixed(2)}) + 0.22 * sin(q.y * 1.5 + 1.0) * smoothstep(-1.4, -3.0, q.y) + (w2 - 0.5) * 0.16;
            float nf = mix(yb, 3.4, smoothstep(0.05, 0.62, maju)); float naik = 1.0 - smoothstep(nf - 0.4, nf, q.y + (w2 - 0.5) * 0.7);
            float gb = bN(vec2(ck * 1.6 + 3.0, q.y * 1.3 - t * 0.75)) ;
            float lebar = mix(0.62, 0.2, smoothstep(yb, -1.9, q.y));
            float diapir = smoothstep(0.42, 0.72, gb) * exp(-pow(ck / lebar, 2.0)) + 0.55 * exp(-pow(ck / (lebar * 0.36), 2.0));
            vec2 dp = (q - vec2(${XA.toFixed(2)}, -0.95)) / vec2(0.72, 0.42); float dapur = 1.0 - smoothstep(0.72, 1.0, length(dp) + (w2 - 0.5) * 0.45);
            float pipa = q.y > -0.95 ? 1.0 - smoothstep(0.045, 0.085, abs(ck) - 0.02 * w3) : 0.0;
            float mg = max(max(q.y < -1.1 ? diapir : 0.0, dapur * (0.72 + 0.4 * bF(q * 4.0 + vec2(0.0, -t * 0.5)))), pipa * 0.95) * naik;
            // batu di sekitar dapur ikut membara
            float hal = exp(-pow(max(0.0, length(dp) - 0.9) * 1.6, 2.0)) * 0.3 * naik + exp(-abs(ck) * 9.0) * 0.28 * naik * step(-0.95, q.y);
            bC = mix(bC, vec3(0.1,0.02,0.0), clamp(mg * 1.4, 0.0, 1.0));
            bE += bara(clamp(mg * 0.86, 0.0, 1.0)) * 1.15 + vec3(0.7,0.13,0.02) * hal;
          }
        } else if (jn == 2) {
          float ax = abs(q.x); float tk = 0.36; float tl = uDarat > 0.5 ? 0.7 + ax * 0.55 : 0.25 + sqrt(ax) * 1.05;
          vec2 qs = vec2(ax - maju * 0.8, dl);
          float a1 = bF(qs * vec2(1.4, 4.0)); float a3 = bF(qs * 10.0); float blok = 1.0 - smoothstep(0.0, 0.04, abs(fract(qs.x * 1.5) - 0.5));
          vec3 basal = uDarat > 0.5 ? benua : mix(vec3(0.12,0.145,0.17), vec3(0.28,0.31,0.34), a1) * (0.75 + 0.5 * a3) * (1.0 - 0.4 * blok);
          vec3 lt = mix(vec3(0.19,0.25,0.25), vec3(0.36,0.44,0.42), a1) * (0.76 + 0.48 * a3);
          vec3 lem = mix(basal, lt, smoothstep(tk, tk + 0.04, dl));
          float isi = 1.0 - smoothstep(tl - 0.06, tl + 0.12, dl + (w1 - 0.5) * 0.2);
          float nf = mix(-7.0, vA + 0.1, smoothstep(0.0, 0.5, maju)); float naik = 1.0 - smoothstep(nf - 0.4, nf, q.y + (w2 - 0.5) * 0.7);
          float lb = 0.05 + 0.09 * min(dl, 3.0); float gb = bF(vec2(q.x * 1.6, q.y * 1.1 - t * 0.55));
          float mg = exp(-pow(q.x / (lb + 0.3 * (gb - 0.4)), 2.0)) * (0.65 + 0.6 * gb) * naik;
          bC = mix(mantel, lem, isi); bE *= 1.0 - isi; bC = mix(bC, vec3(0.1,0.02,0.0), clamp(mg, 0.0, 1.0)); bE += bara(clamp(mg * 0.8, 0.0, 1.0)) * 1.05;
        } else {
          bC = mix(mantel, litos, 1.0 - smoothstep(tlB, tlB + 0.3, dl)); bE *= smoothstep(tlB - 0.2, tlB + 0.7, dl);
          bC = mix(bC, benua * (q.x < 0.0 ? vec3(0.86,0.92,1.0) : vec3(1.08,1.0,0.92)), 1.0 - smoothstep(tbB - 0.03, tbB + 0.03, dl));
          float xs = abs(q.x + (bF(vec2(q.y * 1.4, 2.0)) - 0.5) * 0.22);
          gesek = (exp(-pow(xs / 0.045, 2.0)) * (0.5 + 0.7 * bF(vec2(q.y * 4.0 + t, 1.0))) + exp(-pow(xs / 0.2, 2.0)) * 0.3) * (1.0 - smoothstep(1.5, 2.8, dl)) * smoothstep(0.02, 0.35, maju);
          bE += bara(clamp(gesek, 0.0, 1.0)) * 1.25;
          if (uK.w > 0.0) { float r = length(q - vec2(0.0, -0.9)); for (int k = 0; k < 4; k++) { float rr = fract(t * 0.42 + float(k) * 0.25) * 6.5; bE += vec3(1.0,0.62,0.28) * exp(-pow((r - rr) / 0.05, 2.0)) * (1.0 - rr / 6.5) * 0.9 * uK.w; } }
        }
        // tepi atas: tanah tipis gelap supaya permukaan & potongan menyatu
        bC *= mix(0.62, 1.0, smoothstep(0.0, 0.07, dl));
        diffuseColor.rgb = bC;`)
      .replace("#include <normal_fragment_maps>", TONJOL)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += bE;");
  };
  m.customProgramCacheKey = () => "penampang-lempeng";
  return m;
};

const Asap: React.FC<{ x: number; y: number; z: number; t: number; besar: number; benih: number }> = ({ x, y, z, t, besar, benih }) => {
  const tex = useMemo(() => texAwanHalus(), []);
  return (
    <>
      {Array.from({ length: 9 }, (_, i) => {
        const u = (t * 0.11 + i / 9 + rnd(i, benih) * 0.05) % 1;
        const s = besar * (0.35 + 1.9 * u);
        return (
          <sprite key={i} position={[x + 1.3 * besar * u * u + (rnd(i, benih + 1) - 0.5) * 0.3 * besar * u, y + 2.1 * besar * u, z - 0.05]} scale={[s, s * 0.85, 1]} renderOrder={8}>
            <spriteMaterial map={tex} color={u < 0.12 ? "#ffb48a" : "#cfc8c4"} transparent opacity={0.62 * Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.08)) ** 0.8} depthWrite={false} rotation={rnd(i, benih + 2) * 6} />
          </sprite>
        );
      })}
    </>
  );
};

export const AlamTektonik: React.FC<{ jenis: JenisLempeng; zona: string; lokasi: string; labelA: string; labelB: string; gempa: boolean; darat: boolean; progres: number; t: number }> = ({ jenis, zona, lokasi, labelA, labelB, gempa, darat, progres, t }) => {
  const z = cariZonaLempeng(zona, lokasi);
  const maju = easeInOut(clamp01(progres));
  const adaLaut = jenis === "subduksi" || (jenis === "pisah" && !darat);
  const mukaAir = jenis === "pisah" ? 0.35 : 0;
  const isi = useMemo(() => {
    const p = profilLempeng(jenis, (z ?? ZONA_LEMPENG.sunda).profil);
    const h = tinggi(jenis, darat, p.y);
    const bagian = jenis === "geser" ? [bangun(h, -34, 0), bangun(h, 0, 34)] : [bangun(h, -34, 34)];
    // dinding depan air laut: dari dasar laut sampai muka air
    const air = new THREE.BufferGeometry();
    const pos: number[] = [];
    const idx: number[] = [];
    if (adaLaut)
      bagian[0].xs.forEach((x, i, a) => {
        if (jenis === "subduksi" && x > 1.2) return;
        pos.push(x, Math.min(mukaAir, h(x, 0)), 0.01, x, mukaAir, 0.01);
        const n = pos.length / 3;
        if (i && n > 2 && a[i - 1] !== x) idx.push(n - 4, n - 2, n - 3, n - 3, n - 2, n - 1);
      });
    air.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    air.setIndex(idx);
    const bio = jenis === "tumbukan" ? "gunung" : jenis === "pisah" && !darat ? "dasar-laut" : jenis === "subduksi" ? (z?.bioma ?? "tropis") : darat && jenis === "pisah" ? "gurun" : "gunung";
    const medan = bahanMedan(bio, {
      y0: -0.2,
      y1: jenis === "tumbukan" ? 4.2 : 3.6,
      skala: 1.5,
      ...(adaLaut ? { basah: mukaAir, bawahAir: { muka: mukaAir, warna: "#0d5a80", pekat: 0.55 } } : {}),
      timpa: bio === "tropis" ? { mulaiAtas: 0.5, atas: "#6e6058", terjal: 0.5 } : jenis === "tumbukan" ? { mulaiAtas: 0.42, terjal: 0.66 } : jenis === "geser" ? { mulaiAtas: 2, landai: "#8a7a4c", landai2: "#b09a66", hutan: 0.25 } : { terjal: 0.55 },
    });
    return { bagian, air, medan, muka: bahanPenampang(jenis, p, darat), laut: bahanAir({ dalam: "#0a4563", dangkal: "#2a92a4", langit: "#9cc8de", skala: 2.2, ombak: 0.7, buih: 0.1, alfa: 0.86, kabut: { warna: "#6f9fbe", near: 26, far: 95 } }) };
  }, [jenis, z, darat, adaLaut, mukaAir]);
  isi.muka.userData.uniforms.uK.value.set(NOMOR[jenis], t, maju, gempa ? 1 : 0);
  isi.medan.userData.uniforms.uWaktu.value = t;
  isi.laut.uniforms.uT.value = t;
  const geser = jenis === "geser" ? maju * 1.5 : 0;
  const nama = (s: string, asli?: string) => (z && asli && jenis === "subduksi" && /^LEMPENG (SAMUDRA|BENUA)$/.test(s) ? asli : s).slice(0, 26);
  return (
    <group>
      <directionalLight position={[-5, 9, 16]} intensity={0.5} color="#ffe9d2" />
      {isi.bagian.map((b, i) => (
        <group key={i} position={[0, 0, jenis === "geser" ? (i === 0 ? geser : 0) : 0]}>
          <mesh geometry={b.atas} material={isi.medan} receiveShadow />
          <mesh geometry={b.muka} material={isi.muka} />
          {/* dinding sesar yang tersingkap saat blok kiri bergeser maju */}
          {jenis === "geser" && i === 0 ? (
            <mesh position={[0, -6.35, -1]} rotation={[0, Math.PI / 2, 0]}>
              <planeGeometry args={[2, 13.2]} />
              <meshStandardMaterial color="#5a3324" roughness={1} side={THREE.DoubleSide} />
            </mesh>
          ) : null}
        </group>
      ))}
      {adaLaut ? (
        <>
          <mesh position={[jenis === "subduksi" ? -15.5 : 0, mukaAir, -39]} rotation={[-Math.PI / 2, 0, 0]} material={isi.laut} renderOrder={4}>
            <planeGeometry args={[jenis === "subduksi" ? 37 : 68, 78]} />
          </mesh>
          <mesh geometry={isi.air} renderOrder={5}>
            <meshBasicMaterial color="#1c7fa6" transparent opacity={0.55} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
        </>
      ) : null}
      {jenis === "subduksi" ? (
        <>
          <pointLight position={[XA, 3.7, 0.5]} intensity={9 * ramp(maju, 0.45, 0.7)} distance={5} color="#ff6a22" />
          {maju > 0.5 ? <Asap x={XA} y={3.15} z={-0.1} t={t} besar={ramp(maju, 0.5, 0.75)} benih={5} /> : null}
          <Asap x={GUNUNG[2][0]} y={3.5} z={GUNUNG[2][1]} t={t + 3} besar={1.1} benih={9} />
        </>
      ) : null}
      {labelA ? <Pelat3D pos={[-2.55, jenis === "tumbukan" ? 2.5 : 1.35, 0.4]} judul={nama(labelA, z?.samudra)} aksen="#4ceeff" tinggi={0.34} muncul={ramp(t, 0.25, 0.7)} /> : null}
      {labelB ? <Pelat3D pos={[2.35, jenis === "subduksi" ? -2.3 : jenis === "tumbukan" ? 4.6 : 2.4, 0.4]} judul={nama(labelB, z?.benua)} aksen="#ffb347" tinggi={0.34} muncul={ramp(t, 0.4, 0.85)} /> : null}
    </group>
  );
};
