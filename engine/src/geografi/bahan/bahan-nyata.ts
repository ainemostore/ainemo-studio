/**
 * PUSTAKA BAHAN REALISTIS (keputusan pemilik 2026-12-22: "pakai engine kita sendiri … simpan supaya bisa dipakai untuk konten selanjutnya"):
 * tekstur dihitung kode (tanpa file gambar, tanpa lisensi luar) dan menempel ke bentuk apa pun tanpa UV; tonjolannya ikut kena cahaya.
 *   bahanNyata(nama, { color }, { relief })  → batu-pasir · granit · pasir · tanah · kayu · es · keramik · kaca · logam · batang-kurma · daun · kulit-kayu
 *   bahanMedan(bioma, { y0, y1 })            → bentang alam: rumput/hutan/pasir/salju/batu dipilih dari KEMIRINGAN & KETINGGIAN (seperti alam)
 *   bahanAir({ dalam, langit })              → laut, sungai, danau, rawa: riak + pantulan langit + buih
 * Objek siap pakai (pohon, rumput, batu, tiang, menara): objek-nyata.tsx. Lembar contoh: komposisi `UjiBahan`.
 */
import * as THREE from "three";

export const NOISE = `
  float bH(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float bN(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(bH(i), bH(i+vec2(1,0)), f.x), mix(bH(i+vec2(0,1)), bH(i+vec2(1,1)), f.x), f.y); }
  float bF(vec2 p){ float a = 0.5; float s = 0.0; for (int i = 0; i < 5; i++) { s += a * bN(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
`;
/** tiap bahan mengisi: warna `bC` (dikalikan ke warna dasar), tinggi `bT` (tonjolan) dari posisi lokal vBP & normal lokal vBN */
const ISI = {
  "batu-pasir": `
    vec3 an = abs(normalize(vBN));
    vec2 q = an.y > 0.75 ? vBP.xz : (an.x > an.z ? vBP.zy : vBP.xy);
    float baris = floor(q.y / 0.46);
    float px = 1.05 + 0.35 * bH(vec2(baris, 3.0));
    float gx = q.x / px + bH(vec2(baris, 9.0)) * 3.0;
    vec2 sel = vec2(floor(gx), baris);
    vec2 d = vec2(min(fract(gx), 1.0 - fract(gx)) * px, min(fract(q.y / 0.46), 1.0 - fract(q.y / 0.46)) * 0.46);
    float aus = 0.012 + 0.03 * bN(q * 3.1);
    float lebarPx = max(fwidth(q.x), fwidth(q.y));
    float nat = 1.0 - smoothstep(aus - lebarPx, aus + 0.02 + 2.2 * lebarPx, min(d.x, d.y));
    // alur yang lebih sempit dari ±2 piksel: tonjolannya dilembutkan supaya tidak berkilau saat kamera bergerak (kedip 2026-12-22)
    float redamT = 1.0 / (1.0 + pow(lebarPx / 0.007, 2.0));
    nat *= 0.35 + 0.65 * bN(q * 0.9 + 4.0);
    float butir = bF(q * 7.0);
    float besar = bF(q * 0.35 + 8.0);
    float alir = bF(vec2(q.x * 1.6, q.y * 0.16));
    float rl = 0.0;
    #ifdef BAHAN_RELIEF
      // dibaca di luar cabang if (turunan mipmap di dalam cabang tak seragam = tak terdefinisi → garis relief berkedip)
      rl = texture2D(uRelief, vec2(vBP.x / 8.8 + 0.5, vBP.y / 8.8)).r * step(0.6, an.z) * step(0.0, vBN.z) * step(0.6, vBP.y) * step(vBP.y, 8.9) * step(-7.9, vBP.z);
    #endif
    vec3 bC = mix(vec3(0.78, 0.74, 0.7), vec3(1.14, 1.08, 1.0), besar);
    bC *= 0.9 + 0.18 * bH(sel);
    bC *= 0.84 + 0.32 * butir;
    bC *= mix(1.0, 0.72, smoothstep(0.52, 0.78, alir));
    bC *= 1.0 - 0.34 * nat;
    bC *= 1.0 - 0.2 * rl;
    bC *= mix(0.72, 1.0, smoothstep(0.0, 1.6, vBP.y + besar));
    float bT = butir * 0.035 * mix(0.45, 1.0, redamT) + (- nat * 0.034 + bH(sel) * 0.018 * (1.0 - nat) - rl * 0.035) * redamT;
  `,
  granit: `
    vec3 an = abs(normalize(vBN));
    vec2 q = an.y > 0.75 ? vBP.xz : (an.x > an.z ? vBP.zy : vBP.xy);
    float butir = bF(q * 11.0);
    float bintik = bN(q * 46.0);
    float besar = bF(q * 0.9 + 3.0);
    float gl = 0.0;
    #ifdef BAHAN_RELIEF
      gl = texture2D(uRelief, vec2(0.02 + (an.x > an.z ? vBP.z : vBP.x) * 0.075 + 0.05, 0.05 + vBP.y * 0.17)).r * step(1.3, vBP.y) * step(vBP.y, 8.6) * (1.0 - step(0.75, an.y));
    #endif
    vec3 bC = vec3(0.8 + 0.34 * besar) * (0.84 + 0.3 * butir) * (0.9 + 0.2 * bintik);
    bC *= mix(1.0, 0.8, smoothstep(0.55, 0.8, bF(vec2(q.x * 2.2, q.y * 0.3))));
    bC *= 1.0 - 0.4 * gl;
    float lebarPx = max(fwidth(q.x), fwidth(q.y));
    float redamT = 1.0 / (1.0 + pow(lebarPx / 0.007, 2.0));
    float bT = butir * 0.02 * mix(0.45, 1.0, redamT) - gl * 0.04 * redamT;
  `,
  pasir: `
    vec2 q = vBP.xz;
    float jauh = clamp(1.0 - length(vViewPosition) / 60.0, 0.0, 1.0);
    float lengkung = bF(q * 0.22) * 5.0;
    float riak = sin((q.y * 1.0 + q.x * 0.25 + lengkung) * 9.0) * 0.5 + 0.5;
    float g = bF(q * 9.0);
    vec3 bC = vec3(0.86 + 0.26 * bF(q * 0.6)) * (0.9 + 0.2 * g) * mix(1.0, 0.93 + 0.1 * riak, jauh);
    float bT = (riak * 0.03 + g * 0.03) * jauh;
  `,
  tanah: `
    vec3 an = abs(normalize(vBN));
    vec2 q = an.y > 0.6 ? vBP.xz : (an.x > an.z ? vBP.zy : vBP.xy);
    float g = bF(q * 8.0);
    float kr = bF(q * 2.4 + 5.0);
    float batu = smoothstep(0.7, 0.78, bN(q * 9.0 + 3.0));
    float retak = 1.0 - smoothstep(0.0, 0.05, abs(bF(q * 1.7 + 20.0) - 0.5));
    vec3 bC = mix(vec3(0.7, 0.62, 0.55), vec3(1.2, 1.1, 1.0), kr) * (0.72 + 0.55 * g);
    bC = mix(bC, vec3(1.25), batu * 0.5) * (1.0 - 0.45 * retak);
    float bT = g * 0.05 + batu * 0.05 - retak * 0.05;
  `,
  kayu: `
    vec3 an = abs(normalize(vBN));
    vec2 q = an.y > 0.6 ? vBP.xz : (an.x > an.z ? vBP.zy : vBP.xy);
    float papan = floor(q.x / 0.32);
    float sl = min(fract(q.x / 0.32), 1.0 - fract(q.x / 0.32)) * 0.32;
    vec2 w = vec2(q.x * 9.0, q.y * 0.9 + bH(vec2(papan, 2.0)) * 9.0);
    float serat = sin((w.x + bF(w * vec2(0.5, 1.2)) * 7.0) * 2.4) * 0.5 + 0.5;
    float halus = bN(vec2(q.x * 90.0, q.y * 4.0));
    float cel = 1.0 - smoothstep(0.004, 0.014, sl);
    vec3 bC = mix(vec3(0.62, 0.55, 0.5), vec3(1.12, 1.06, 1.0), serat) * (0.84 + 0.3 * halus) * (0.82 + 0.34 * bH(vec2(papan, 7.0))) * (1.0 - 0.75 * cel);
    float bT = serat * 0.012 + halus * 0.008 - cel * 0.04;
  `,
  "kulit-kayu": `
    float sd = atan(vBP.z, vBP.x);
    vec2 q = vec2(sd * 3.0, vBP.y * 1.4);
    float al = bF(vec2(q.x * 3.2, q.y * 0.9));
    float ce = smoothstep(0.42, 0.62, al);
    vec3 bC = mix(vec3(0.4, 0.36, 0.33), vec3(1.15, 1.08, 1.0), ce) * (0.8 + 0.4 * bF(q * 7.0));
    float bT = ce * 0.05;
  `,
  keramik: `
    vec3 an = abs(normalize(vBN));
    vec2 q = an.y > 0.6 ? vBP.xz : (an.x > an.z ? vBP.zy : vBP.xy);
    float ub = 0.5;
    vec2 f = min(fract(q / ub), 1.0 - fract(q / ub)) * ub;
    float nat = 1.0 - smoothstep(0.006, 0.014, min(f.x, f.y));
    #ifdef BAHAN_POLOS
      nat = 0.0;
    #endif
    vec3 bC = vec3(0.95 + 0.07 * bF(q * 3.0)) * (0.96 + 0.06 * bH(floor(q / ub)));
    bC = mix(bC, vec3(0.45), nat);
    float bT = -nat * 0.02 + bF(q * 1.3) * 0.003;
  `,
  es: `
    vec2 q = abs(vBN.z) > 0.6 ? vBP.xy : (abs(vBN.x) > 0.6 ? vBP.zy : vBP.xz);
    float gel = bF(q * 0.6);
    float lap = bN(vec2((q.y + gel * 0.5) * 7.0, q.x * 0.12)) * 0.6 + bN(vec2((q.y + gel * 0.4) * 21.0, 4.0)) * 0.4;
    float rt = 1.0 - smoothstep(0.0, 0.03, abs(bF(vec2(q.x * 0.9, q.y * 0.35) + 9.0) - 0.5));
    float gb = smoothstep(0.72, 0.8, bN(q * 24.0));
    vec3 bC = mix(vec3(0.42, 0.68, 0.86), vec3(0.93, 0.98, 1.0), lap) * (0.86 + 0.26 * gel);
    bC = mix(bC, vec3(1.05), rt * 0.55 + gb * 0.2);
    float bT = lap * 0.03 + rt * 0.03 + gel * 0.08;
  `,
  kaca: `
    vec3 bC = vec3(1.0);
    float bT = 0.0;
  `,
  logam: `
    vec3 an = abs(normalize(vBN));
    vec2 q = an.y > 0.6 ? vBP.xz : (an.x > an.z ? vBP.zy : vBP.xy);
    float sikat = bN(vec2(q.x * 4.0, q.y * 160.0));
    float noda = bF(q * 2.0);
    vec3 bC = vec3(0.88 + 0.16 * sikat) * mix(0.86, 1.05, noda);
    float bT = sikat * 0.004;
  `,
  "batang-kurma": `
    float sd = atan(vBP.z, vBP.x);
    float yy = vBP.y * 46.0;
    float u = sd * 4.0 / 3.14159 + mod(floor(yy), 2.0) * 0.5;
    vec2 f = vec2(abs(fract(u) - 0.5) * 2.0, fract(yy));
    float sisik = smoothstep(1.0, 0.2, f.x + f.y * 0.9);
    float g = bF(vec2(sd * 6.0, vBP.y * 160.0));
    vec3 bC = mix(vec3(0.42, 0.38, 0.34), vec3(1.15, 1.08, 1.0), sisik) * (0.75 + 0.5 * g);
    float bT = sisik * 0.03 + g * 0.01;
  `,
  daun: `
    float g = bN(vBP.xz * 9.0);
    vec3 bC = vec3(0.75 + 0.5 * g);
    float bT = 0.0;
  `,
} as const;
export type NamaBahan = keyof typeof ISI;

/** sisipan tonjolan (dari tinggi `bT`) ke normal permukaan — dipakai semua bahan */
export const TONJOL = `#include <normal_fragment_maps>
        { vec3 sx = dFdx(vViewPosition); vec3 sy = dFdy(vViewPosition); vec3 r1 = cross(sy, normal); vec3 r2 = cross(normal, sx);
          float dt = dot(sx, r1); vec2 dh = clamp(vec2(dFdx(bT), dFdy(bT)), -0.06, 0.06);
          vec3 gr = sign(dt) * (dh.x * r1 + dh.y * r2); normal = normalize(abs(dt) * normal + gr); }`;
/** sifat permukaan bawaan tiap bahan (bisa ditimpa) */
const SIFAT: Partial<Record<NamaBahan, THREE.MeshPhysicalMaterialParameters>> = {
  keramik: { color: "#f1ece2", roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.6 },
  kaca: { color: "#cfeaf2", roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.32, envMapIntensity: 3, side: THREE.DoubleSide, depthWrite: false },
  es: { color: "#d8eef8", roughness: 0.35, emissive: "#2a6f9c", emissiveIntensity: 0.22 },
  logam: { color: "#d5dade", metalness: 0.82, roughness: 0.3, envMapIntensity: 1.8 },
  kayu: { color: "#a2703f", roughness: 0.72 },
  tanah: { color: "#7a5637", roughness: 1 },
  "kulit-kayu": { color: "#6f573f" },
  granit: { color: "#a08d84", roughness: 0.62 },
  "batu-pasir": { color: "#c9b192" },
};
export const bahanNyata = (nama: NamaBahan, dasar: THREE.MeshPhysicalMaterialParameters = {}, opsi: { relief?: THREE.Texture; /** keramik tanpa garis ubin (vas, piring) */ polos?: boolean } = {}) => {
  const p: THREE.MeshPhysicalMaterialParameters = { roughness: 0.95, metalness: 0, ...SIFAT[nama], ...dasar };
  // bahan mengilap (keramik, kaca) butuh lapisan clearcoat; lainnya memakai bahan standar yang lebih ringan
  const m = p.clearcoat ? new THREE.MeshPhysicalMaterial(p) : new THREE.MeshStandardMaterial(p);
  m.defines = { ...m.defines, ...(opsi.relief ? { BAHAN_RELIEF: 1 } : {}), ...(opsi.polos ? { BAHAN_POLOS: 1 } : {}) };
  m.onBeforeCompile = (s) => {
    s.uniforms.uRelief = { value: opsi.relief ?? null };
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vBP; varying vec3 vBN;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvBP = position; vBN = normal;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vBP; varying vec3 vBN; uniform sampler2D uRelief;\n${NOISE}`)
      .replace("#include <map_fragment>", `#include <map_fragment>\n${ISI[nama]}\ndiffuseColor.rgb *= bC;`)
      .replace("#include <normal_fragment_maps>", TONJOL);
  };
  m.customProgramCacheKey = () => `bahan:${nama}:${opsi.relief ? 1 : 0}${opsi.polos ? 1 : 0}`;
  return m;
};

// ------------------------------------------------------------------ BENTANG ALAM
export type BiomaMedanNyata = "gunung" | "es" | "tropis" | "gurun" | "vulkanik" | "laut" | "dasar-laut" | "rawa";
type ResepMedan = { landai: string; landai2: string; batu: string; batu2: string; atas: string; /** ketinggian mulai lapisan atas (0..1); > 1 = tidak ada */ mulaiAtas: number; /** kemiringan mulai berbatu */ terjal: number; /** garis lapisan batuan */ strata: number; /** tajuk pohon di lereng landai */ hutan: number; lava?: number };
const RESEP: Record<BiomaMedanNyata, ResepMedan> = {
  gunung: { landai: "#5f7440", landai2: "#8a8657", batu: "#7b756c", batu2: "#4d4a48", atas: "#f4f7fb", mulaiAtas: 0.56, terjal: 0.72, strata: 0.35, hutan: 0.6 },
  es: { landai: "#b9c6d2", landai2: "#9fb6c6", batu: "#6b6f78", batu2: "#3d434d", atas: "#f7fbff", mulaiAtas: 0.12, terjal: 0.6, strata: 0.3, hutan: 0 },
  tropis: { landai: "#3c5a2e", landai2: "#66793f", batu: "#76695a", batu2: "#4b4238", atas: "#5b7a3a", mulaiAtas: 2, terjal: 0.6, strata: 0.2, hutan: 1 },
  gurun: { landai: "#cfb48e", landai2: "#b5946a", batu: "#a87350", batu2: "#7a4a33", atas: "#d2b48c", mulaiAtas: 2, terjal: 0.8, strata: 1, hutan: 0 },
  vulkanik: { landai: "#6b635e", landai2: "#8b7b6c", batu: "#625b5b", batu2: "#3d383b", atas: "#8a6f63", mulaiAtas: 0.8, terjal: 0.7, strata: 0.3, hutan: 0, lava: 0 },
  laut: { landai: "#6d7f4d", landai2: "#c9b788", batu: "#7f7768", batu2: "#565049", atas: "#8d8a7a", mulaiAtas: 2, terjal: 0.7, strata: 0.5, hutan: 0.7 },
  "dasar-laut": { landai: "#8f8a72", landai2: "#6f7468", batu: "#5d6360", batu2: "#363d40", atas: "#9a957c", mulaiAtas: 2, terjal: 0.78, strata: 0.6, hutan: 0 },
  rawa: { landai: "#4d5a2c", landai2: "#6d6236", batu: "#5a4c38", batu2: "#3c3226", atas: "#5b6a34", mulaiAtas: 2, terjal: 0.5, strata: 0, hutan: 0.5 },
};
/**
 * Bahan medan 3D: di tiap titik memilih rumput/hutan/pasir (landai), batu (terjal), dan salju/lapisan atas (tinggi) dari bentuk medannya
 * sendiri, lengkap dengan butir, retakan, lapisan batuan, dan garis pantai basah. y0..y1 = ketinggian dunia terendah..tertinggi.
 * `basah` = tinggi muka air (pantai pasir & batu basah di sekitarnya). `bawahAir` = redup kebiruan makin dalam + jaring cahaya matahari.
 */
export const bahanMedan = (bioma: BiomaMedanNyata, o: { y0: number; y1: number; basah?: number; bawahAir?: { muka: number; warna?: string; pekat?: number }; skala?: number; /** medan punya atribut `aLava` (0..1): retakan membara */ lava?: boolean; timpa?: Partial<ResepMedan>; /** medan berskala kilometer: tonjolan butir dilembutkan (dilihat dari udara) */ udara?: boolean; /** citra satelit asli menutup persegi x0,z0..x1,z1 (medan-asli.tsx); kuat 0..1 */ citra?: { tex: THREE.Texture; kotak: [number, number, number, number]; kuat?: number } }) => {
  const r = { ...RESEP[bioma], ...o.timpa };
  const m = new THREE.MeshStandardMaterial({ roughness: bioma === "es" ? 0.7 : 0.94, metalness: 0 });
  const u = {
    uL1: { value: new THREE.Color(r.landai) }, uL2: { value: new THREE.Color(r.landai2) }, uB1: { value: new THREE.Color(r.batu) }, uB2: { value: new THREE.Color(r.batu2) }, uA: { value: new THREE.Color(r.atas) },
    uRentang: { value: new THREE.Vector4(o.y0, o.y1, r.mulaiAtas, r.terjal) }, uCiri: { value: new THREE.Vector4(r.strata, r.hutan, o.skala ?? 1, o.basah ?? -999) },
    uAir: { value: new THREE.Vector3(o.bawahAir?.muka ?? 0, o.bawahAir ? (o.bawahAir.pekat ?? 0.16) : 0, 0) }, uAirW: { value: new THREE.Color(o.bawahAir?.warna ?? "#0b4a6e") }, uWaktu: { value: 0 },
    uCit: { value: o.citra?.tex ?? null }, uCitK: { value: new THREE.Vector4(...(o.citra?.kotak ?? [0, 0, 1, 1])) }, uCitN: { value: o.citra?.kuat ?? 0.85 },
  };
  m.userData.uniforms = u;
  if (o.udara) m.defines = { ...m.defines, BAHAN_UDARA: 1 };
  if (o.citra) m.defines = { ...m.defines, BAHAN_CITRA: 1 };
  if (o.lava) m.defines = { ...m.defines, BAHAN_LAVA: 1 };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vBP; varying vec3 vBN;\n#ifdef BAHAN_LAVA\nattribute float aLava; varying float vLv;\n#endif").replace("#include <begin_vertex>", "#include <begin_vertex>\n#ifdef BAHAN_LAVA\nvLv = aLava;\n#endif\nvBP = (modelMatrix * vec4(position, 1.0)).xyz; vBN = normalize(mat3(modelMatrix) * normal);");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vBP; varying vec3 vBN; uniform vec3 uL1; uniform vec3 uL2; uniform vec3 uB1; uniform vec3 uB2; uniform vec3 uA; uniform vec4 uRentang; uniform vec4 uCiri; uniform sampler2D uCit; uniform vec4 uCitK; uniform float uCitN; uniform vec3 uAir; uniform vec3 uAirW; uniform float uWaktu;\n${NOISE}
        #ifdef BAHAN_LAVA
        varying float vLv;
        #endif
        float bM(vec3 p, vec3 n, float k){ vec3 w = pow(abs(n), vec3(3.0)); w /= (w.x + w.y + w.z); return bF(p.zy * k) * w.x + bF(p.xz * k) * w.y + bF(p.xy * k) * w.z; }`)
      .replace("#include <map_fragment>", `#include <map_fragment>
        vec3 nB = normalize(vBN);
        float sk = uCiri.z;
        vec3 pB = vBP * sk;
        float jB = clamp(1.0 - length(vViewPosition) / 70.0, 0.0, 1.0);
        float k1 = bM(pB, nB, 0.55);
        float k2 = bM(pB + 31.0, nB, 2.3);
        float k3 = bM(pB + 57.0, nB, 9.0);
        float hB = clamp((vBP.y - uRentang.x) / (uRentang.y - uRentang.x), 0.0, 1.0);
        // batu: retakan + lapisan mendatar
        float lap = sin((pB.y * 3.4 + k1 * 3.0) * 2.0) * 0.5 + 0.5;
        float lap2 = bN(vec2(pB.y * 7.0 + k1 * 2.0, 3.0));
        float retak = 1.0 - smoothstep(0.0, 0.07, abs(k2 - 0.5));
        vec3 batu = mix(uB2, uB1, smoothstep(0.25, 0.75, k1 * 0.5 + k2 * 0.5));
        batu *= mix(1.0, 0.66 + 0.6 * mix(lap, lap2, 0.5), uCiri.x);
        batu = mix(batu, uL1 * 0.85, smoothstep(0.52, 0.7, lap2) * 0.6 * max(0.0, uCiri.x - 0.4));
        batu *= (0.74 + 0.5 * k3) * (1.0 - 0.35 * retak);
        // landai: rumput/pasir + tajuk pohon
        float tj = smoothstep(0.35, 0.75, bN(pB.xz * 11.0) * 0.55 + bN(pB.xz * 23.0) * 0.45);
        vec3 landai = mix(uL1, uL2, smoothstep(0.3, 0.72, k1 * 0.6 + k2 * 0.4));
        landai *= 0.78 + 0.42 * k3;
        landai *= mix(1.0, 0.66 + 0.48 * tj, uCiri.y * (0.4 + 0.6 * jB));
        // riak pasir di gurun & dasar laut (tanpa hutan)
        float riak = sin((pB.z * 0.8 + pB.x * 0.3 + k1 * 5.0) * 7.0) * 0.5 + 0.5;
        landai *= mix(1.0, 0.93 + 0.12 * riak, (1.0 - uCiri.y) * jB);
        float tB = smoothstep(uRentang.w + 0.08, uRentang.w - 0.1, nB.y + (k2 - 0.5) * 0.24);
        vec3 bC = mix(landai, batu, tB);
        // lapisan atas (salju): menumpuk di tempat tinggi & landai, terlepas dari dinding terjal
        float sal = smoothstep(uRentang.z - 0.06, uRentang.z + 0.1, hB + (k1 - 0.5) * 0.3) * smoothstep(0.42, 0.66, nB.y + (k2 - 0.5) * 0.3);
        vec3 salju = uA * (0.5 + 0.2 * k2 + 0.12 * k3) * mix(vec3(0.86, 0.94, 1.06), vec3(1.0), smoothstep(0.35, 0.65, k1));
        bC = mix(bC, salju, sal);
        float bT = mix(k3 * 0.05 * (1.0 - tB) + tj * 0.05 * uCiri.y * (1.0 - tB) + riak * 0.02 * (1.0 - uCiri.y) * (1.0 - tB), k2 * 0.2 + k3 * 0.07 - retak * 0.06 + lap * 0.05 * uCiri.x, tB) * (1.0 - 0.75 * sal) / sk;
        #ifdef BAHAN_UDARA
          bT *= 0.3;
        #endif
        // pantai: pasir terang lalu batu basah di dekat muka air
        float pt = 1.0 - smoothstep(0.0, 0.55, vBP.y - uCiri.w + (k1 - 0.5) * 0.4);
        bC = mix(bC, vec3(0.62, 0.52, 0.36) * (0.8 + 0.4 * k3), pt * (1.0 - tB) * step(-900.0, uCiri.w));
        bC *= 1.0 - 0.45 * step(-900.0, uCiri.w) * (1.0 - smoothstep(-0.05, 0.16, vBP.y - uCiri.w));
        #ifdef BAHAN_CITRA
          // warna asli tempatnya dari satelit; butir, retakan, dan tajuk dari bahan di atas menjaga tetap tajam saat didekati
          vec3 cS = texture2D(uCit, (vBP.xz - uCitK.xy) / (uCitK.zw - uCitK.xy)).rgb;
          float bB = dot(bC, vec3(0.3, 0.59, 0.11)) / max(0.02, dot(mix(landai, batu, 0.5), vec3(0.3, 0.59, 0.11)));
          bC = mix(bC, (mix(vec3(dot(cS, vec3(0.3, 0.59, 0.11))), cS, 1.12) * vec3(1.3, 1.18, 0.98)) * clamp(0.55 + 0.45 * bB, 0.6, 1.35) * (0.86 + 0.28 * k3), uCitN * smoothstep(-0.02, 0.03, vBP.y));
        #endif
        float dA = max(0.0, uAir.x - vBP.y);
        if (uAir.y > 0.0) {
          vec2 qc = vBP.xz * 0.8 + vBP.y * 0.3;
          float kc = pow(1.0 - abs(bN(qc + uWaktu * 0.25) - bN(qc * 1.3 - uWaktu * 0.2 + 7.0)), 9.0);
          #ifdef BAHAN_UDARA
            kc = 0.0; // jaring cahaya hanya masuk akal di dasar dangkal, bukan di laut dalam berskala kilometer
          #endif
          bC *= 1.0 + 1.5 * kc * exp(-dA * 0.35) * max(nB.y, 0.0);
          bC = mix(bC * vec3(0.55, 0.85, 1.0), uAirW, 1.0 - exp(-dA * uAir.y));
        }
        diffuseColor.rgb = bC;
        #ifdef BAHAN_LAVA
          float rl = 1.0 - smoothstep(0.0, 0.16, abs(bF(vBP.xz * 0.9 + vec2(0.0, uWaktu * 0.03)) - 0.5));
          float lv = clamp(vLv * (0.25 + 1.1 * rl), 0.0, 1.0);
          diffuseColor.rgb *= 1.0 - 0.8 * lv;
        #endif`)
      .replace("#include <normal_fragment_maps>", TONJOL)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        #ifdef BAHAN_LAVA
          totalEmissiveRadiance += mix(vec3(0.9, 0.1, 0.01), vec3(1.0, 0.62, 0.2), smoothstep(0.45, 1.0, lv)) * smoothstep(0.12, 0.6, lv) * 0.75;
        #endif`);
  };
  m.customProgramCacheKey = () => `medan-nyata${o.lava ? "-lava" : ""}${o.udara ? "-udara" : ""}${o.citra ? "-citra" : ""}`;
  return m;
};

/**
 * Air: riak berlapis, pantulan langit menurut sudut pandang, kilau matahari, buih tipis. Perbarui `material.uniforms.uT.value = t` tiap frame.
 * `skala` besar = ombak rapat (danau/sungai jauh); `buih` 0..1; `alfa` < 1 = dasar terlihat.
 */
export const bahanAir = (o: { dalam?: string; langit?: string; dangkal?: string; skala?: number; ombak?: number; buih?: number; alfa?: number; /** kuat pantulan matahari (bawaan 1,4; medan berskala km jauh lebih kecil) */ kilau?: number; matahari?: [number, number, number]; kabut?: { warna: string; near: number; far: number } } = {}) =>
  new THREE.ShaderMaterial({
    uniforms: {
      uT: { value: 0 }, uDalam: { value: new THREE.Color(o.dalam ?? "#0a3f58") }, uLangit: { value: new THREE.Color(o.langit ?? "#8fbcd6") }, uDangkal: { value: new THREE.Color(o.dangkal ?? "#2a8a94") },
      uP: { value: new THREE.Vector4(o.skala ?? 1, o.ombak ?? 1, o.buih ?? 0.25, o.alfa ?? 1) }, uG: { value: o.kilau ?? 1.4 }, uS: { value: new THREE.Vector3(...(o.matahari ?? [-0.6, 0.5, -0.4])).normalize() },
      uKw: { value: new THREE.Color(o.kabut?.warna ?? "#000000") }, uKr: { value: new THREE.Vector2(o.kabut?.near ?? 1e6, o.kabut?.far ?? 2e6) },
    },
    transparent: (o.alfa ?? 1) < 1,
    side: THREE.DoubleSide,
    vertexShader: "varying vec3 vW; varying float vJ; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vec4 mv = viewMatrix * w; vJ = -mv.z; gl_Position = projectionMatrix * mv; }",
    fragmentShader: `uniform float uT; uniform vec3 uDalam; uniform vec3 uLangit; uniform vec3 uDangkal; uniform vec4 uP; uniform float uG; uniform vec3 uS; uniform vec3 uKw; uniform vec2 uKr; varying vec3 vW; varying float vJ;
      ${NOISE}
      float gl(vec2 p){ float a = 0.5; float h = 0.0; mat2 m = mat2(0.8, 0.6, -0.6, 0.8); for (int i = 0; i < 6; i++) { h += a * abs(bN(p + uT * vec2(0.16, 0.09) * float(i + 1) * 0.7) * 2.0 - 1.0); p = m * p * 1.93 + 11.7; a *= 0.52; } return 1.0 - h; }
      void main(){
        vec2 p = vW.xz * uP.x; float e = 0.03 + vJ * 0.0016; float g0 = gl(p);
        float red = clamp(1.0 - vJ / 90.0, 0.18, 1.0);
        vec3 n = normalize(vec3((g0-gl(p+vec2(e,0.0)))/e*0.085*uP.y*red, 0.32, (g0-gl(p+vec2(0.0,e)))/e*0.085*uP.y*red));
        vec3 v = normalize(cameraPosition - vW); if (v.y < 0.0) n = -n;
        float f = 0.04 + 0.96 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 4.0);
        vec3 c = mix(uDalam, uDangkal, smoothstep(0.45, 0.95, g0) * 0.5);
        c = mix(c, uLangit, clamp(f, 0.0, 0.92));
        c += vec3(1.0,0.92,0.76) * pow(max(dot(reflect(-v, n), uS), 0.0), 90.0) * uG;
        c = mix(c, vec3(0.92,0.96,0.98), smoothstep(0.78, 0.97, g0) * smoothstep(0.5, 0.75, bF(p * 0.35 + uT * 0.03)) * uP.z);
        c = mix(c, uKw, smoothstep(uKr.x, uKr.y, vJ));
        gl_FragColor = vec4(c, uP.w);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });

/** relief dinding kuil: kolom tanda pahatan + sosok besar berjalan (bentuk karangan sendiri, bukan salinan prasasti) */
let reliefT: THREE.CanvasTexture | null = null;
export const reliefKuil = () => {
  if (reliefT) return reliefT;
  const S = 1024;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const c = cv.getContext("2d")!;
  c.fillStyle = "#000";
  c.fillRect(0, 0, S, S);
  c.strokeStyle = c.fillStyle = "#fff";
  const r = (i: number, j: number) => {
    const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const tanda = (x: number, y: number, s: number, k: number) => {
    c.lineWidth = s * 0.12;
    c.beginPath();
    if (k === 0) c.ellipse(x, y, s * 0.4, s * 0.18, 0, 0, 7);
    else if (k === 1) for (let i = 0; i < 4; i++) c.lineTo(x - s * 0.4 + i * s * 0.27, y + (i % 2 ? -1 : 1) * s * 0.12);
    else if (k === 2) {
      c.moveTo(x, y + s * 0.4);
      c.lineTo(x, y - s * 0.35);
      c.lineTo(x + s * 0.25, y - s * 0.2);
    } else if (k === 3) c.arc(x, y, s * 0.24, 0, 7);
    else if (k === 4) c.rect(x - s * 0.35, y - s * 0.14, s * 0.7, s * 0.28);
    else {
      c.moveTo(x - s * 0.35, y + s * 0.2);
      c.quadraticCurveTo(x, y - s * 0.5, x + s * 0.35, y + s * 0.05);
      c.lineTo(x + s * 0.05, y + s * 0.3);
    }
    c.stroke();
  };
  // pita tanda di atas, tengah
  for (const [y0, n] of [[70, 2], [500, 2], [930, 1]] as const)
    for (let b = 0; b < n; b++) for (let i = 0; i < 26; i++) tanda(24 + i * 39, y0 + b * 40, 32, Math.floor(r(i, y0 + b) * 6));
  c.lineWidth = 4;
  for (const y of [40, 140, 470, 570, 900, 965]) c.strokeRect(-5, y, S + 10, 1);
  // sosok besar
  const sosok = (x: number, y: number, h: number, arah: number) => {
    c.save();
    c.translate(x, y);
    c.scale(arah * h, h);
    c.beginPath();
    c.ellipse(0, -0.86, 0.06, 0.075, 0, 0, 7);
    c.fill();
    c.fillRect(-0.05, -1.04, 0.09, 0.12);
    c.beginPath();
    c.moveTo(-0.14, -0.76);
    c.lineTo(0.14, -0.76);
    c.lineTo(0.07, -0.46);
    c.lineTo(0.16, -0.28);
    c.lineTo(-0.1, -0.28);
    c.lineTo(-0.07, -0.46);
    c.fill();
    c.lineWidth = 0.055;
    c.beginPath();
    c.moveTo(-0.05, -0.28);
    c.lineTo(-0.13, 0);
    c.lineTo(-0.03, 0);
    c.moveTo(0.06, -0.28);
    c.lineTo(0.13, 0);
    c.lineTo(0.23, 0);
    c.moveTo(0.13, -0.74);
    c.lineTo(0.3, -0.62);
    c.lineTo(0.42, -0.78);
    c.moveTo(-0.13, -0.74);
    c.lineTo(-0.2, -0.48);
    c.stroke();
    c.restore();
  };
  for (let i = 0; i < 4; i++) {
    sosok(130 + i * 255, 890, 300 - (i % 2) * 40, i < 2 ? 1 : -1);
    sosok(130 + i * 255, 455, 290 - ((i + 1) % 2) * 40, i < 2 ? 1 : -1);
  }
  reliefT = new THREE.CanvasTexture(cv);
  reliefT.anisotropy = 8;
  reliefT.wrapS = reliefT.wrapT = THREE.RepeatWrapping;
  return reliefT;
};

/** warna air per bioma yang menyatu dengan kabut panggung (dipakai templat dimensi) */
export const airBioma = (pal: { id: string; airDalam: string; langitGlow: string; kabut: string }, o: Parameters<typeof bahanAir>[0] = {}) =>
  bahanAir({
    dalam: pal.airDalam,
    dangkal: pal.id === "tropis" ? "#23897f" : pal.id === "gurun" ? "#3a8f8c" : "#1f7f9c",
    langit: pal.id === "vulkanik" ? "#9a7468" : pal.id === "gurun" ? "#c9b9a4" : "#8dbcd8",
    buih: 0.12,
    kabut: { warna: pal.kabut, near: 18, far: 72 },
    ...o,
  });
