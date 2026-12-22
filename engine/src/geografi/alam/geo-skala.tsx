/**
 * ENGINE DUNIA NYATA 3D GEOGRAFI v6 ("Perspektif Dunia Nyata 3D", disetujui pemilik 2026-12-20).
 * Menggantikan kotak diorama & lantai grid neon v5 serta MEMATIKAN Auto-Anchor Burj Khalifa/Eiffel/Monas:
 *  - Sistem 6 Bioma Alam Nyata (`es`, `gunung`, `tropis`, `gurun`, `vulkanik`, `laut`) dengan langit atmosfer,
 *    kabut horizon (`THREE.Fog`), dan pencahayaan matahari sinematik (tanpa lantai grid sci-fi).
 *  - Pembanding Skala (`pilihPembandingVertikal`): KOSONG secara bawaan — HANYA tampil jika diminta eksplisit
 *    karena naskah benar-benar menyebutnya (dijaga validator `periksa-geo.ts`).
 *  - Tekstur prosedural alam halus bebas moiré/kedip (awan tipis berlapis, sinar bawah air / god-rays, riak laut,
 *    batuan sedimen/basal/es, magma, pasir garam).
 *  - Penanda skala dokumenter bersih (`MistarVertikal3D`, `GarisDimensi3D`, `Pelat3D`) tanpa label duplikat dan
 *    terjaga di zona aman di atas subtitle.
 * 100 % deterministik (useSec, tanpa Math.random / useFrame), tanpa efek salju/bokeh melayang.
 */
import React, { useLayoutEffect, useMemo, useRef } from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { angkaID, HudData, type HudIsi } from "../panggung/hud-geo.tsx";
import { clamp01, easeInOut, glowTex, ramp, rnd } from "../../cinematic/look.ts";
import { Backdrop, Camera, CineCanvas, useSec, type CamKey } from "../../cinematic/stage.tsx";
import { periksaLonjakanKamera, qaSekali, useSutradara, type ArahanFn } from "../panggung/sutradara.tsx";
import { temaById } from "../aturan/buku-visual.ts";

// ------------------------------------------------------------------ utilitas satuan & angka
export const num = (v: unknown, d: number) => (Number.isFinite(Number(v)) ? Number(v) : d);
export const str = (v: unknown, d = "") => (typeof v === "string" && v.trim() ? v.trim() : d);

/** ubah nilai + satuan ("M" / "KM" / "MDPL" / "CM") menjadi METER untuk perhitungan skala nyata */
export const keMeter = (nilai: number, satuan = "M"): number => {
  const s = satuan.trim().toLowerCase();
  const abs = Math.max(0.1, Math.abs(nilai));
  if (s === "km" || s.startsWith("kilometer")) return abs * 1000;
  if (s === "cm") return abs * 0.01;
  return abs;
};

/** format angka skala bersih (tanpa duplikat "1 KM, 1 KM, 2 KM, 2 KM" saat nilai kecil seperti 2 km) */
export const formatSkala = (v: number, satuan: string) => {
  const abs = Math.abs(v);
  const des = abs > 0 && abs < 10 && Math.abs(v - Math.round(v)) > 0.04 ? 1 : 0;
  return `${angkaID(v, des)} ${satuan}`.trim();
};

/** hasilkan daftar tick skala rapi tanpa pembulatan duplikat */
export const buatTicksSkala = (nilaiMaks: number, satuan: string, jumlah = 5, tandaMinus = false) => {
  const pakaiDes = Math.abs(nilaiMaks) > 0 && Math.abs(nilaiMaks) < 8;
  return Array.from({ length: jumlah }, (_, i) => {
    const f = i / (jumlah - 1);
    const raw = nilaiMaks * f;
    const v = pakaiDes ? Math.round(raw * 10) / 10 : Math.round(raw);
    const prefix = tandaMinus && v > 0 ? "-" : "";
    return { f, v, label: `${prefix}${formatSkala(v, satuan)}` };
  });
};

// ------------------------------------------------------------------ SISTEM 6 BIOMA ALAM NYATA
export type BiomaGeo = "es" | "gunung" | "tropis" | "gurun" | "vulkanik" | "laut";

export type PaletBioma = {
  id: BiomaGeo;
  langitAtas: string;
  langitBawah: string;
  langitGlow: string;
  kabut: string;
  sunColor: string;
  sunInt: number;
  sunPos: [number, number, number];
  hemiSky: string;
  hemiGround: string;
  air: string;
  airDalam: string;
  aksen: string;
};

export const PALET_BIOMA: Record<BiomaGeo, PaletBioma> = {
  es: {
    id: "es",
    langitAtas: "#062147",
    langitBawah: "#1e639e",
    langitGlow: "#7fd4ff",
    kabut: "#215c8f",
    sunColor: "#fff0d6",
    sunInt: 3.1,
    sunPos: [-24, 14, 10],
    hemiSky: "#a8dcff",
    hemiGround: "#1c3857",
    air: "#0f6a99",
    airDalam: "#062a4a",
    aksen: "#5ee8ff",
  },
  gunung: {
    id: "gunung",
    langitAtas: "#072552",
    langitBawah: "#266ea6",
    langitGlow: "#ffd099",
    kabut: "#56809f",
    sunColor: "#ffdfb3",
    sunInt: 3.1,
    sunPos: [-26, 14, 12],
    hemiSky: "#b8e0ff",
    hemiGround: "#2e353b",
    air: "#126d99",
    airDalam: "#072e4d",
    aksen: "#ffb347",
  },
  tropis: {
    id: "tropis",
    langitAtas: "#073461",
    langitBawah: "#2382ad",
    langitGlow: "#ffdc99",
    kabut: "#4f8697",
    sunColor: "#ffe8bd",
    sunInt: 3.0,
    sunPos: [-20, 20, 14],
    hemiSky: "#b0e6ff",
    hemiGround: "#1a3b22",
    air: "#10859c",
    airDalam: "#063b4f",
    aksen: "#4ef0c8",
  },
  gurun: {
    id: "gurun",
    langitAtas: "#10274d",
    langitBawah: "#a89680",
    langitGlow: "#e2c79c",
    kabut: "#9c8672",
    sunColor: "#ffd093",
    sunInt: 3.2,
    sunPos: [-26, 12, 12],
    hemiSky: "#ffd4a8",
    hemiGround: "#59351e",
    air: "#1784a8",
    airDalam: "#0a3e57",
    aksen: "#ffb347",
  },
  vulkanik: {
    id: "vulkanik",
    langitAtas: "#121629",
    langitBawah: "#5d5058",
    langitGlow: "#b98a72",
    kabut: "#574a4e",
    sunColor: "#ffbe8a",
    sunInt: 2.7,
    sunPos: [-22, 13, 10],
    hemiSky: "#8f7e99",
    hemiGround: "#3b1912",
    air: "#0f4e70",
    airDalam: "#061f33",
    aksen: "#ff7a3d",
  },
  laut: {
    id: "laut",
    langitAtas: "#06254f",
    langitBawah: "#1c73a8",
    langitGlow: "#8ee0ff",
    kabut: "#1b6a9c",
    sunColor: "#ffebd0",
    sunInt: 3.0,
    sunPos: [-18, 18, 14],
    hemiSky: "#b3e0ff",
    hemiGround: "#0a3559",
    air: "#1082b5",
    airDalam: "#062545",
    aksen: "#3ee8ff",
  },
};

const BIOMA_LIST: BiomaGeo[] = ["es", "gunung", "tropis", "gurun", "vulkanik", "laut"];

/** deteksi bioma otomatis dari param eksplisit atau nama lokasi/konteks geografi */
export const deteksiBioma = (biomaParam: unknown, lokasi = "", ekstra = ""): BiomaGeo => {
  const b = typeof biomaParam === "string" ? biomaParam.trim().toLowerCase() : "";
  if (BIOMA_LIST.includes(b as BiomaGeo)) return b as BiomaGeo;
  const s = `${lokasi} ${ekstra}`.toLowerCase();
  if (/\b(antartik|vinson|denman|vostok|gamburtsev|transantartik|ellsworth|kutub|gletser|glacier|es|salju|greenland|siberia|oymyakon|alpen|himalaya|everest|arktik)\b/.test(s)) return "es";
  if (/\b(gunung api|berapi|retakan|magma|subduksi|vulkan|krakatau|merapi|islandia|kawah|cincin api|lava|patahan)\b/.test(s)) return "vulkanik";
  if (/\b(grand canyon|sahara|suez|gurun|aral|arab|atacama|mesir|ngarai|namib|gobi)\b/.test(s)) return "gurun";
  if (/\b(amazon|kalimantan|papua|sumatra|jawa|kongo|hutan|tropis|borneo|indonesia|toba|kapuas)\b/.test(s)) return "tropis";
  if (/\b(palung|mariana|samudra|laut|atlantik|pasifik|hindia|selat|arus|bawah laut)\b/.test(s)) return "laut";
  return "gunung";
};

// ------------------------------------------------------------------ noise 2D deterministik (fBM + ridge)
const hash2 = (x: number, y: number, seed: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
};
export const noise2 = (x: number, y: number, seed = 1) => {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
};
export const fbm2 = (x: number, y: number, seed = 1, oct = 4) => {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < oct; i++) {
    sum += amp * noise2(x * freq, y * freq, seed + i * 19);
    freq *= 2.05;
    amp *= 0.5;
  }
  return sum;
};
/** ridge noise tajam untuk pegunungan, punggungan es, & tebing ngarai */
export const ridge2 = (x: number, y: number, seed = 1, oct = 4) => {
  let sum = 0;
  let amp = 0.55;
  let freq = 1;
  for (let i = 0; i < oct; i++) {
    const v = 1 - Math.abs(noise2(x * freq, y * freq, seed + i * 31) * 2 - 1);
    sum += amp * v * v;
    freq *= 2.1;
    amp *= 0.5;
  }
  return sum;
};

// ------------------------------------------------------------------ cache tekstur prosedural alam (bebas moiré & bebas kedip)
const texCache = new Map<string, THREE.CanvasTexture>();

/** lapisan awan atmosfer halus (menggantikan bola-bola putih) */
export const texAwanHalus = (): THREE.CanvasTexture => {
  const key = "awan-halus:v6";
  const hit = texCache.get(key);
  if (hit) return hit;
  const S = 512;
  const cv = document.createElement("canvas");
  cv.width = S;
  cv.height = S;
  const c = cv.getContext("2d")!;
  c.clearRect(0, 0, S, S);
  // gumpalan kabut awan organik yang menyebar lembut di pinggir (tanpa tepi keras)
  for (let i = 0; i < 48; i++) {
    const a = rnd(i, 611) * Math.PI * 2;
    const dist = Math.pow(rnd(i, 612), 0.7) * S * 0.28;
    const cx = S * 0.5 + Math.cos(a) * dist * 1.25;
    const cy = S * 0.5 + Math.sin(a) * dist * 0.85;
    const r = S * (0.1 + rnd(i, 613) * 0.16);
    const g = c.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    const op = 0.14 + rnd(i, 614) * 0.16;
    g.addColorStop(0, `rgba(244, 250, 255, ${op.toFixed(3)})`);
    g.addColorStop(0.55, `rgba(218, 236, 252, ${(op * 0.55).toFixed(3)})`);
    g.addColorStop(1, "rgba(200, 224, 248, 0)");
    c.fillStyle = g;
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.fill();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, tex);
  return tex;
};

/** berkas sinar matahari bawah air (volumetric underwater god-rays, lembut anti-kedip) */
export const texCahayaBawahAir = (): THREE.CanvasTexture => {
  const key = "godrays:v6";
  const hit = texCache.get(key);
  if (hit) return hit;
  const W = 256;
  const H = 512;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const c = cv.getContext("2d")!;
  c.clearRect(0, 0, W, H);
  // 5 berkas sinar miring yang melebar halus ke bawah
  for (let i = 0; i < 5; i++) {
    const xTop = W * (0.18 + i * 0.16);
    const wTop = W * (0.05 + (i % 2) * 0.03);
    const wBot = wTop * 2.6;
    const g = c.createLinearGradient(xTop, 0, xTop, H);
    g.addColorStop(0, "rgba(180, 244, 255, 0.34)");
    g.addColorStop(0.35, "rgba(100, 212, 248, 0.18)");
    g.addColorStop(0.78, "rgba(42, 148, 212, 0.05)");
    g.addColorStop(1, "rgba(15, 70, 128, 0)");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(xTop - wTop, 0);
    c.lineTo(xTop + wTop, 0);
    c.lineTo(xTop + wBot + 16, H);
    c.lineTo(xTop - wBot + 16, H);
    c.closePath();
    c.fill();
  }
  // blur halus agar benar-benar seperti sorotan cahaya air nyata
  const cv2 = document.createElement("canvas");
  cv2.width = W;
  cv2.height = H;
  const c2 = cv2.getContext("2d")!;
  c2.filter = "blur(10px)";
  c2.drawImage(cv, 0, 0);
  const tex = new THREE.CanvasTexture(cv2);
  tex.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, tex);
  return tex;
};

/** tekstur permukaan laut & riak ombak luas (halus, anti-aliasing mipmap, bebas kedip) */
export const texAirPermukaan = (warnaDasar = "#147aa8", warnaKilau = "#6ad8ff"): THREE.CanvasTexture => {
  const key = `air-permukaan:${warnaDasar}|${warnaKilau}`;
  const hit = texCache.get(key);
  if (hit) return hit;
  const S = 512;
  const cv = document.createElement("canvas");
  cv.width = S;
  cv.height = S;
  const c = cv.getContext("2d")!;
  c.fillStyle = warnaDasar;
  c.fillRect(0, 0, S, S);
  for (let i = 0; i < 180; i++) {
    const x = rnd(i, 701) * S;
    const y = rnd(i, 702) * S;
    const rx = 24 + rnd(i, 703) * 62;
    const ry = 6 + rnd(i, 704) * 14;
    const col0 = i % 3 === 0 ? `${warnaKilau}58` : "rgba(4, 24, 48, 0.30)";
    for (const ox of [-S, 0, S]) {
      for (const oy of [-S, 0, S]) {
        const px = x + ox;
        const py = y + oy;
        if (px + rx < 0 || px - rx > S || py + ry < 0 || py - ry > S) continue;
        c.save();
        c.translate(px, py);
        c.scale(1, ry / rx);
        const g = c.createRadialGradient(0, 0, 2, 0, 0, rx);
        g.addColorStop(0, col0);
        g.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = g;
        c.beginPath();
        c.arc(0, 0, rx, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.anisotropy = 4;
  texCache.set(key, tex);
  return tex;
};

/** peta relief mikro (bumpMap) tajam untuk batuan gunung, tebing jurang, es glasial, & dasar laut */
export const texReliefDetail = (repeat = 10): THREE.CanvasTexture => {
  const key = `relief-detail-v6:${repeat}`;
  const hit = texCache.get(key);
  if (hit) return hit;
  const S = 512;
  const cv = document.createElement("canvas");
  cv.width = S;
  cv.height = S;
  const c = cv.getContext("2d")!;
  const img = c.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = (x / S) * 10;
      const v = (y / S) * 10;
      // erosi tebing & retakan batuan tajam (tileable mulus)
      const r1 = ridge2(u, v, 311, 4);
      const r2 = fbm2(u * 2.1 + 5, v * 2.1 + 3, 337, 3);
      const val = Math.max(0, Math.min(255, Math.round((r1 * 0.68 + r2 * 0.32) * 255)));
      const i = (y * S + x) * 4;
      img.data[i] = val;
      img.data[i + 1] = val;
      img.data[i + 2] = val;
      img.data[i + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 4;
  texCache.set(key, tex);
  return tex;
};

/** tekstur batuan/es/sedimen geologi berlapis halus (bebas garis tipis pemicu moiré) */
export const texBatuan = (jenis: "sedimen" | "laut" | "gunung" | "kerak" | "es"): THREE.CanvasTexture => {
  const key = `batuan-v6:${jenis}`;
  const hit = texCache.get(key);
  if (hit) return hit;
  const W = 512;
  const H = 512;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const c = cv.getContext("2d")!;
  const pal: Record<typeof jenis, string[]> = {
    sedimen: ["#d48148", "#b35b32", "#dea062", "#8e4425", "#c4713c", "#74361d", "#aa5f34", "#5c2c1a"],
    laut: ["#48627a", "#3a5268", "#2d4256", "#233547", "#1b2a3a", "#14202e"],
    gunung: ["#8c98a3", "#707d88", "#5b6772", "#4b5661", "#3d4650", "#303842"],
    kerak: ["#967e67", "#7d6754", "#665446", "#52433a", "#6d3927", "#ab4622"],
    es: ["#eefaff", "#d2f1ff", "#ade1fa", "#80c8ed", "#57a6d6", "#377eb0"],
  };
  const cols = pal[jenis];
  const grad = c.createLinearGradient(0, 0, 0, H);
  cols.forEach((col, i) => grad.addColorStop(i / Math.max(1, cols.length - 1), col));
  c.fillStyle = grad;
  c.fillRect(0, 0, W, H);
  // 10 pita stratifikasi lembut (lebar & bebas garis tipis)
  const bands = 10;
  for (let b = 0; b < bands; b++) {
    const y0 = (b / bands) * H;
    const h = H / bands + 10;
    const idx = Math.min(cols.length - 1, Math.floor((b / bands) * cols.length));
    c.fillStyle = cols[idx];
    c.globalAlpha = 0.65;
    c.beginPath();
    c.moveTo(0, y0);
    for (let x = 0; x <= W; x += 24) {
      const wave = Math.sin((x / W) * Math.PI * 2 + b * 1.3) * 8;
      c.lineTo(x, y0 + wave);
    }
    c.lineTo(W, y0 + h);
    c.lineTo(0, y0 + h);
    c.closePath();
    c.fill();
  }
  c.globalAlpha = 1;
  // variasi permukaan organik halus
  for (let i = 0; i < 240; i++) {
    const x = rnd(i, 71) * W;
    const y = rnd(i, 72) * H;
    const r = 6 + rnd(i, 73) * 18;
    c.fillStyle = rnd(i, 74) > 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.08)";
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  texCache.set(key, tex);
  return tex;
};

/** tekstur lapisan kerak bumi tebal-halus (bebas moiré) */
export const texLapisanKerak = (palet: [string, string, string, string]): THREE.CanvasTexture => {
  const key = `lapisan-kerak:${palet.join(",")}`;
  const hit = texCache.get(key);
  if (hit) return hit;
  const W = 256;
  const H = 256;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const c = cv.getContext("2d")!;
  const grad = c.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, palet[0]);
  grad.addColorStop(0.32, palet[1]);
  grad.addColorStop(0.68, palet[2]);
  grad.addColorStop(1, palet[3]);
  c.fillStyle = grad;
  c.fillRect(0, 0, W, H);
  for (let b = 1; b <= 3; b++) {
    const y0 = (b / 4) * H;
    c.fillStyle = b % 2 === 0 ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.12)";
    c.beginPath();
    c.moveTo(0, y0);
    for (let x = 0; x <= W; x += 16) c.lineTo(x, y0 + Math.sin((x / W) * Math.PI * 2 + b) * 10);
    c.lineTo(W, y0 + 26);
    c.lineTo(0, y0 + 26);
    c.closePath();
    c.fill();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  texCache.set(key, tex);
  return tex;
};

/** tekstur magma & retakan lava menyala */
export const texMagma = (): THREE.CanvasTexture => {
  const key = "magma:v6";
  const hit = texCache.get(key);
  if (hit) return hit;
  const S = 512;
  const cv = document.createElement("canvas");
  cv.width = S;
  cv.height = S;
  const c = cv.getContext("2d")!;
  const grad = c.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0, "#9e200a");
  grad.addColorStop(0.5, "#e34812");
  grad.addColorStop(1, "#ff931c");
  c.fillStyle = grad;
  c.fillRect(0, 0, S, S);
  for (let i = 0; i < 42; i++) {
    const x0 = rnd(i, 401) * S;
    const y0 = rnd(i, 402) * S;
    const r = 24 + rnd(i, 403) * 65;
    const g = c.createRadialGradient(x0, y0, 2, x0, y0, r);
    if (i % 3 === 0) {
      g.addColorStop(0, "rgba(255, 232, 120, 0.85)");
      g.addColorStop(0.5, "rgba(255, 110, 20, 0.35)");
      g.addColorStop(1, "rgba(180, 35, 10, 0)");
    } else {
      g.addColorStop(0, "rgba(65, 14, 6, 0.65)");
      g.addColorStop(1, "rgba(65, 14, 6, 0)");
    }
    c.fillStyle = g;
    c.beginPath();
    c.arc(x0, y0, r, 0, Math.PI * 2);
    c.fill();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  texCache.set(key, tex);
  return tex;
};

/** tekstur dasar cekungan garam/tanah berelief alami */
export const texPasirGaram = (): THREE.CanvasTexture => {
  const key = "pasir-garam:v6";
  const hit = texCache.get(key);
  if (hit) return hit;
  const S = 512;
  const cv = document.createElement("canvas");
  cv.width = S;
  cv.height = S;
  const c = cv.getContext("2d")!;
  c.fillStyle = "#b59a74";
  c.fillRect(0, 0, S, S);
  for (let i = 0; i < 320; i++) {
    const x = rnd(i, 501) * S;
    const y = rnd(i, 502) * S;
    const r = 8 + rnd(i, 503) * 28;
    c.fillStyle = rnd(i, 504) > 0.45 ? "rgba(242, 232, 210, 0.14)" : "rgba(92, 66, 40, 0.14)";
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.anisotropy = 4;
  texCache.set(key, tex);
  return tex;
};

/** pelat label 3D dokumenter bersih (tipis, elegan, tinggi bacaan jelas tanpa menghalangi lanskap) */
export const texPelat3D = (judul: string, sub = "", aksen = "#3ee8ff"): { tex: THREE.CanvasTexture; rasio: number } => {
  const key = `pelat-v6:${judul}|${sub}|${aksen}`;
  const hit = texCache.get(key);
  if (hit) {
    const img = hit.image as HTMLCanvasElement;
    return { tex: hit, rasio: img.width / img.height };
  }
  const H = sub ? 132 : 90;
  const m = document.createElement("canvas").getContext("2d")!;
  m.font = '800 44px "Plus Jakarta Sans", Inter, Arial, sans-serif';
  const w1 = m.measureText(judul).width;
  m.font = '700 31px "Plus Jakarta Sans", Inter, Arial, sans-serif';
  const w2 = sub ? m.measureText(sub).width : 0;
  const W = Math.max(196, Math.ceil(Math.max(w1, w2) + 60));
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const c = cv.getContext("2d")!;
  c.fillStyle = "rgba(6, 15, 30, 0.92)";
  c.beginPath();
  c.roundRect(4, 4, W - 8, H - 8, 16);
  c.fill();
  // Bingkai kaca lembut (anti-kedip sub-piksel saat pelat meluncur halus) + pita aksen vertikal kiri tegas
  c.strokeStyle = aksen;
  c.globalAlpha = 0.28;
  c.lineWidth = 6;
  c.stroke();
  c.globalAlpha = 1;
  c.fillStyle = aksen;
  c.beginPath();
  c.roundRect(14, 16, 8, H - 32, 4);
  c.fill();
  c.fillStyle = "#f4f8ff";
  c.font = '800 44px "Plus Jakarta Sans", Inter, Arial, sans-serif';
  c.textBaseline = "middle";
  c.fillText(judul, 34, sub ? 44 : H / 2);
  if (sub) {
    c.fillStyle = aksen;
    c.font = '700 31px "Plus Jakarta Sans", Inter, Arial, sans-serif';
    c.fillText(sub, 34, 92);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 1;
  texCache.set(key, tex);
  return { tex, rasio: W / H };
};

/**
 * KEPUTUSAN PEMILIK 2026-12-21 (permanen di seluruh topik & studio Geografi):
 * - Pelat3D selalu anti-tutup batu (`depthTest: false`), ramping konstan di layar (tidak membesar saat zoom),
 *   dan terkunci di zona aman 9:16 (6%–94% horizontal, 13%–70% vertikal — selalu di atas subtitle).
 * - MistarVertikal3D selalu tegak lurus 90° sempurna sejajar bidang kamera di sisi kanan aman (mustahil miring
 *   oleh perspektif kamera menunduk, mustahil tertutup batu, dan seluruh angka 0→maks tampil utuh di atas subtitle).
 */
export const PELAT_TERKUNCI_LAYAR = true;
export const MISTAR_TEGAK_90 = true;

const basisKamera = (cam: THREE.PerspectiveCamera, jarak: number, aspectOverride?: number) => {
  cam.updateMatrixWorld(true);
  const aspect = aspectOverride && aspectOverride > 0.1 ? aspectOverride : cam.aspect > 0.1 ? cam.aspect : 9 / 16;
  const visH = 2 * jarak * Math.tan(((cam.fov || 42) * Math.PI) / 360);
  const visW = visH * aspect;
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion).normalize();
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion).normalize();
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion).normalize();
  return { visW, visH, fwd, right, up };
};

const tempatkanDiLokal = (obj: THREE.Object3D, worldPos: THREE.Vector3, worldQuat: THREE.Quaternion) => {
  if (obj.parent) {
    obj.parent.updateWorldMatrix(true, false);
    const invMat = obj.parent.matrixWorld.clone().invert();
    obj.position.copy(worldPos).applyMatrix4(invMat);
    const pPos = new THREE.Vector3();
    const pQuat = new THREE.Quaternion();
    const pScale = new THREE.Vector3();
    obj.parent.matrixWorld.decompose(pPos, pQuat, pScale);
    obj.quaternion.copy(pQuat).invert().multiply(worldQuat);
    obj.scale.set(1 / (pScale.x || 1), 1 / (pScale.y || 1), 1 / (pScale.z || 1));
  } else {
    obj.position.copy(worldPos);
    obj.quaternion.copy(worldQuat);
    obj.scale.set(1, 1, 1);
  }
  obj.updateMatrixWorld(true);
};

type PelatBox = { x: number; y: number; hw: number; hh: number };

export const Pelat3D: React.FC<{
  pos: [number, number, number];
  judul: string;
  sub?: string;
  aksen?: string;
  tinggi?: number;
  muncul?: number;
  rot?: [number, number, number];
}> = ({ pos, judul, sub = "", aksen = "#3ee8ff", muncul = 1 }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const aspect = height > 0 ? width / height : 9 / 16;
  const cam = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const grpRef = useRef<THREE.Group>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const { tex, rasio } = useMemo(() => texPelat3D(judul, sub, aksen), [judul, sub, aksen]);
  const op = clamp01(muncul);
  const s = 0.92 + 0.08 * easeInOut(op);
  // Tandai reset daftar tabrakan di fase render (sebelum seluruh useLayoutEffect jalan) agar re-render frame yang sama tidak bertabrakan dengan diri sendiri
  cam.userData._pelatClear = true;

  useLayoutEffect(() => {
    const grp = grpRef.current;
    const mesh = meshRef.current;
    if (!grp || !mesh || op <= 0.01) return;

    const D = 2.0;
    const { visW, visH, fwd, right, up } = basisKamera(cam, D, aspect);
    const adaMistar = cam.userData._mistarFrame === frame;

    // 1. Hitung titik jangkar 3D sesungguhnya di ruang dunia (mendukung Pelat3D di dalam <group> bersarang!)
    const worldAnchor = new THREE.Vector3(pos[0], pos[1], pos[2]);
    if (grp.parent) {
      grp.parent.updateWorldMatrix(true, false);
      worldAnchor.applyMatrix4(grp.parent.matrixWorld);
    }

    // 2. Proyeksikan ke NDC layar [-1..+1] memakai kamera referensi statis adegan (tenang terbaca & 0% kedip sub-piksel!)
    const projCam = (cam.userData._camStatis as THREE.PerspectiveCamera | undefined) ?? cam;
    projCam.updateMatrixWorld(true);
    const ndc = worldAnchor.clone().project(projCam);
    if (ndc.z > 1) {
      ndc.x = -ndc.x;
      ndc.y = -ndc.y;
    }

    // 3. Ukuran layar konstan & ramping (tidak pernah membengkak saat zoom-in atau meluber keluar bingkai!)
    let h = visH * (sub ? 0.044 : 0.0285);
    const maxW = visW * (adaMistar ? 0.56 : 0.72);
    let w = h * rasio;
    if (w > maxW) {
      w = maxW;
      h = w / rasio;
    }
    const hwNdc = w / visW;
    const hhNdc = h / visH;

    // 4. Kunci ketat di dalam Zona Aman 9:16 (kiri–kanan 6%–94%, vertikal 14%–69% di atas subtitle!)
    const minX = -0.88 + hwNdc;
    let maxX = (adaMistar ? 0.36 : 0.88) - hwNdc;
    if (maxX < minX) maxX = 0.88 - hwNdc;
    const minY = -0.38 + hhNdc; // ≥ 69% ke atas → selalu aman di atas subtitle (y ≈ 75%)
    const maxY = 0.72 - hhNdc; // ≤ 14% dari atas → selalu aman di bawah logo ainemo.store

    const nx = Math.max(minX, Math.min(maxX, Number.isFinite(ndc.x) ? ndc.x : 0));
    let ny = Math.max(minY, Math.min(maxY, Number.isFinite(ndc.y) ? ndc.y : 0.1));

    // 5. Anti-tumpuk otomatis antar Pelat3D di frame yang sama (100% deterministik sesuai urutan render, aman terhadap re-render)
    const reg = cam.userData._pelatBoxes as { frame: number; boxes: PelatBox[] } | undefined;
    const reset = Boolean(cam.userData._pelatClear) || !reg || reg.frame !== frame;
    const boxes = reset ? [] : reg!.boxes;
    if (reset) {
      cam.userData._pelatBoxes = { frame, boxes };
      cam.userData._pelatClear = false;
    }
    for (let pass = 0; pass < 3; pass++) {
      let tabrak = false;
      for (const b of boxes) {
        if (Math.abs(nx - b.x) < hwNdc + b.hw + 0.03 && Math.abs(ny - b.y) < hhNdc + b.hh + 0.032) {
          const atas = b.y + b.hh + hhNdc + 0.042;
          const bawah = b.y - b.hh - hhNdc - 0.042;
          ny = atas <= maxY ? atas : Math.max(minY, bawah);
          tabrak = true;
        }
      }
      if (!tabrak) break;
    }
    boxes.push({ x: nx, y: ny, hw: hwNdc, hh: hhNdc });

    // 6. Pasang rata sejajar bidang kamera di jarak D (anti-tertelan tebing, anti-miring, anti-kabut!)
    const worldTarget = cam.position
      .clone()
      .addScaledVector(fwd, D)
      .addScaledVector(right, nx * visW * 0.5)
      .addScaledVector(up, ny * visH * 0.5);
    tempatkanDiLokal(grp, worldTarget, cam.quaternion);
    mesh.scale.set(w * s, h * s, 1);
  });

  if (op <= 0.01) return null;
  return (
    <group ref={grpRef}>
      <mesh ref={meshRef} renderOrder={999} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={tex} transparent opacity={op} depthTest={false} depthWrite={false} fog={false} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};

// ------------------------------------------------------------------ PEMBANDING SKALA OPSIONAL (HANYA JIKA DISEBUT NASKAH!)
export type IdPembanding = "gedung" | "monas" | "kapal" | "eiffel" | "burj" | "everest" | "pesawat";

export type DefPembanding = {
  id: IdPembanding;
  nama: string;
  tinggiM: number;
  labelTinggi: string;
};

export const PEMBANDING_VERTIKAL: Record<IdPembanding, DefPembanding> = {
  gedung: { id: "gedung", nama: "GEDUNG 15 LANTAI", tinggiM: 50, labelTinggi: "50 M" },
  monas: { id: "monas", nama: "MONAS", tinggiM: 132, labelTinggi: "132 M" },
  kapal: { id: "kapal", nama: "TITANIC", tinggiM: 269, labelTinggi: "269 M" },
  eiffel: { id: "eiffel", nama: "MENARA EIFFEL", tinggiM: 330, labelTinggi: "330 M" },
  burj: { id: "burj", nama: "BURJ KHALIFA", tinggiM: 828, labelTinggi: "828 M" },
  everest: { id: "everest", nama: "GUNUNG EVEREST", tinggiM: 8849, labelTinggi: "8.849 M" },
  pesawat: { id: "pesawat", nama: "PESAWAT JET", tinggiM: 10000, labelTinggi: "10.000 M" },
};

/**
 * GEOGRAFI v6 (aturan pemilik 2026-12-20): Auto-Anchor DIMATIKAN PERMANEN!
 * Mengembalikan array KOSONG kecuali `minta` diisi secara eksplisit karena narasi benar-benar menyebutnya.
 */
export const pilihPembandingVertikal = (_nilaiMeter: number, _mode: "kedalaman" | "jurang" | "ketinggian", minta?: string): DefPembanding[] => {
  if (!minta || !minta.trim()) return [];
  const k = minta.trim().toLowerCase();
  const hit = Object.values(PEMBANDING_VERTIKAL).find((p) => p.id === k || p.nama.toLowerCase().includes(k));
  return hit ? [hit] : [];
};

export const ObjekPembanding3D: React.FC<{
  id: IdPembanding;
  tinggiUnit: number;
  pos: [number, number, number];
  aksen?: string;
  terbalik?: boolean;
  muncul?: number;
}> = ({ id, tinggiUnit, pos, aksen = "#ffd26a", terbalik = false, muncul = 1 }) => {
  const k = easeInOut(clamp01(muncul));
  const H = Math.max(0.28, tinggiUnit);
  const mats = useMemo(
    () => ({
      utama: new THREE.MeshStandardMaterial({ color: "#dce8f5", emissive: aksen, emissiveIntensity: 0.3, roughness: 0.35, metalness: 0.5 }),
      emas: new THREE.MeshStandardMaterial({ color: "#ffcf5c", emissive: "#ff9b24", emissiveIntensity: 0.4, roughness: 0.3, metalness: 0.65 }),
      gelap: new THREE.MeshStandardMaterial({ color: "#1c2b3c", roughness: 0.5, metalness: 0.4 }),
      salju: new THREE.MeshStandardMaterial({ color: "#eef6ff", emissive: "#78c8ff", emissiveIntensity: 0.25, roughness: 0.55, metalness: 0.1 }),
    }),
    [aksen],
  );
  if (k <= 0.01) return null;
  const rotZ = terbalik ? Math.PI : 0;

  return (
    <group position={pos} rotation={[0, 0, rotZ]} scale={[k, k, k]}>
      {id === "burj" ? (
        <group>
          <mesh position={[0, H * 0.14, 0]} material={mats.utama}><cylinderGeometry args={[H * 0.085, H * 0.11, H * 0.28, 6]} /></mesh>
          <mesh position={[H * 0.03, H * 0.36, 0]} material={mats.utama}><cylinderGeometry args={[H * 0.06, H * 0.085, H * 0.24, 6]} /></mesh>
          <mesh position={[-H * 0.02, H * 0.56, H * 0.02]} material={mats.utama}><cylinderGeometry args={[H * 0.04, H * 0.06, H * 0.22, 6]} /></mesh>
          <mesh position={[0, H * 0.74, 0]} material={mats.utama}><cylinderGeometry args={[H * 0.02, H * 0.04, H * 0.18, 6]} /></mesh>
          <mesh position={[0, H * 0.91, 0]} material={mats.emas}><cylinderGeometry args={[H * 0.005, H * 0.016, H * 0.18, 8]} /></mesh>
        </group>
      ) : id === "monas" ? (
        <group>
          <mesh position={[0, H * 0.06, 0]} material={mats.utama}><boxGeometry args={[H * 0.36, H * 0.12, H * 0.36]} /></mesh>
          <mesh position={[0, H * 0.17, 0]} material={mats.utama}><cylinderGeometry args={[H * 0.22, H * 0.14, H * 0.1, 4]} /></mesh>
          <mesh position={[0, H * 0.54, 0]} material={mats.utama}><cylinderGeometry args={[H * 0.045, H * 0.09, H * 0.66, 4]} /></mesh>
          <mesh position={[0, H * 0.93, 0]} material={mats.emas}><coneGeometry args={[H * 0.06, H * 0.14, 8]} /></mesh>
        </group>
      ) : id === "eiffel" ? (
        <group>
          {([-1, 1] as const).map((sx) =>
            ([-1, 1] as const).map((sz) => (
              <mesh key={`${sx}${sz}`} position={[sx * H * 0.1, H * 0.18, sz * H * 0.1]} rotation={[sz * 0.24, 0, -sx * 0.24]} material={mats.utama}>
                <boxGeometry args={[H * 0.055, H * 0.4, H * 0.055]} />
              </mesh>
            )),
          )}
          <mesh position={[0, H * 0.25, 0]} material={mats.emas}><boxGeometry args={[H * 0.3, H * 0.04, H * 0.3]} /></mesh>
          <mesh position={[0, H * 0.48, 0]} material={mats.utama}><cylinderGeometry args={[H * 0.055, H * 0.12, H * 0.34, 4]} /></mesh>
          <mesh position={[0, H * 0.64, 0]} material={mats.emas}><boxGeometry args={[H * 0.14, H * 0.03, H * 0.14]} /></mesh>
          <mesh position={[0, H * 0.82, 0]} material={mats.utama}><cylinderGeometry args={[H * 0.012, H * 0.05, H * 0.34, 4]} /></mesh>
        </group>
      ) : id === "everest" ? (
        <group>
          <mesh position={[0, H * 0.45, 0]} material={mats.gelap}><coneGeometry args={[H * 0.42, H * 0.9, 6]} /></mesh>
          <mesh position={[0, H * 0.78, 0]} material={mats.salju}><coneGeometry args={[H * 0.17, H * 0.44, 6]} /></mesh>
        </group>
      ) : id === "pesawat" ? (
        <group position={[0, H, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]} material={mats.utama}><capsuleGeometry args={[0.07, 0.56, 6, 12]} /></mesh>
          <mesh position={[0.02, 0, 0]} material={mats.utama}><boxGeometry args={[0.16, 0.025, 0.68]} /></mesh>
          <mesh position={[-0.28, 0.1, 0]} material={mats.emas}><boxGeometry args={[0.13, 0.16, 0.03]} /></mesh>
        </group>
      ) : (
        <group>
          <mesh position={[0, H * 0.5, 0]} material={mats.utama}><boxGeometry args={[H * 0.36, H, H * 0.28]} /></mesh>
          <mesh position={[0, H * 1.03, 0]} material={mats.emas}><boxGeometry args={[H * 0.2, H * 0.06, H * 0.18]} /></mesh>
        </group>
      )}
    </group>
  );
};

// ------------------------------------------------------------------ MISTAR ELEVASI / KEDALAMAN TEGAK LURUS 90° TERKUNCI KAMERA
export const MistarVertikal3D: React.FC<{
  x: number;
  z: number;
  yAtas: number;
  yBawah: number;
  nilaiMaks: number;
  satuan: string;
  nolDiAtas: boolean;
  progres: number;
  aksen?: string;
  skalaLabel?: number;
  tandaMinus?: boolean;
  /** true = label menjorok ke KIRI (ke dalam layar 9:16 agar tidak pernah terpotong tepi kanan!) */
  labelKiri?: boolean;
}> = ({ nilaiMaks, satuan, nolDiAtas, progres, aksen = "#3ee8ff", tandaMinus = false, labelKiri = true }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const aspect = height > 0 ? width / height : 9 / 16;
  const cam = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const grpRef = useRef<THREE.Group>(null);
  // Tandai di render body (SEBELUM useLayoutEffect Pelat3D jalan) agar Pelat3D otomatis menghindar ke kiri!
  cam.userData._mistarFrame = frame;

  const D = 2.15;
  const visH = 2 * D * Math.tan(((cam.fov || 42) * Math.PI) / 360);
  const visW = visH * aspect;

  // Terkunci tegak lurus 90,00° sejajar bidang kamera: kanan aman 91%, rentang vertikal 16%–69% (utuh di atas subtitle!)
  const xBar = (labelKiri ? 0.415 : -0.415) * visW;
  const arah = labelKiri ? -1 : 1;
  const yTop = 0.34 * visH;
  const yBot = -0.19 * visH;
  const span = yTop - yBot;

  const p = clamp01(progres);
  const yKini = nolDiAtas ? yTop - span * p : yBot + span * p;
  const yTengahIsi = nolDiAtas ? yTop - (span * p) / 2 : yBot + (span * p) / 2;

  const wRel = visW * 0.0046;
  const wIsi = visW * 0.0085;
  const hCap = visH * 0.0038;
  const wCap = visW * 0.044;
  const hTick = visH * 0.0026;
  const wTick = visW * 0.028;
  const rDot = visW * 0.0155;
  const gapLabel = visW * 0.042;
  const hLabelBase = visH * 0.0215;
  const maxLabelW = visW * 0.25;

  const ticks = useMemo(() => {
    return buatTicksSkala(nilaiMaks, satuan, 5, tandaMinus).map((tk) => ({
      ...tk,
      texInfoAktif: texPelat3D(tk.label, "", aksen),
      texInfoPasif: texPelat3D(tk.label, "", "#6b95ba"),
    }));
  }, [nilaiMaks, satuan, tandaMinus, aksen]);

  useLayoutEffect(() => {
    const grp = grpRef.current;
    if (!grp) return;
    const { fwd } = basisKamera(cam, D, aspect);
    const worldCenter = cam.position.clone().addScaledVector(fwd, D);
    tempatkanDiLokal(grp, worldCenter, cam.quaternion);
  });

  return (
    <group ref={grpRef}>
      {/* Rel dasar tegak lurus 90° sempurna */}
      <mesh position={[xBar, (yTop + yBot) / 2, 0]} renderOrder={990} frustumCulled={false}>
        <planeGeometry args={[wRel, span]} />
        <meshBasicMaterial color="#9cc6e4" transparent opacity={0.48} depthTest={false} depthWrite={false} fog={false} toneMapped={false} />
      </mesh>
      {/* Batang progres aktif tegak lurus 90° */}
      {p > 0.008 ? (
        <mesh position={[xBar, yTengahIsi, 0.001]} renderOrder={992} frustumCulled={false}>
          <planeGeometry args={[wIsi, Math.max(visH * 0.005, span * p)]} />
          <meshBasicMaterial color={aksen} depthTest={false} depthWrite={false} fog={false} toneMapped={false} />
        </mesh>
      ) : null}
      {/* Garis topi pangkal (0 M) */}
      <mesh position={[xBar, nolDiAtas ? yTop : yBot, 0.002]} renderOrder={993} frustumCulled={false}>
        <planeGeometry args={[wCap, hCap]} />
        <meshBasicMaterial color={aksen} depthTest={false} depthWrite={false} fog={false} toneMapped={false} />
      </mesh>
      {/* Titik kursor aktif dwilapis (cincin aksen + inti putih mulus tanpa garis tipis 1 px yang bergetar) */}
      <mesh position={[xBar, yKini, 0.003]} renderOrder={996} frustumCulled={false}>
        <circleGeometry args={[rDot * 1.45, 24]} />
        <meshBasicMaterial color={aksen} transparent opacity={0.85} depthTest={false} depthWrite={false} fog={false} toneMapped={false} />
      </mesh>
      <mesh position={[xBar, yKini, 0.004]} renderOrder={997} frustumCulled={false}>
        <circleGeometry args={[rDot * 0.92, 24]} />
        <meshBasicMaterial color="#ffffff" depthTest={false} depthWrite={false} fog={false} toneMapped={false} />
      </mesh>
      {/* 5 penanda angka skala rapi & utuh di depan semua tebing (depthTest: false!) */}
      {ticks.map((tk, idx) => {
        const aktif = p >= tk.f - 0.05;
        const yTk = nolDiAtas ? yTop - tk.f * span : yBot + tk.f * span;
        const info = aktif ? tk.texInfoAktif : tk.texInfoPasif;
        let hL = hLabelBase;
        let wL = hL * info.rasio;
        if (wL > maxLabelW) {
          wL = maxLabelW;
          hL = wL / info.rasio;
        }
        return (
          <group key={idx} position={[0, yTk, 0]}>
            <mesh position={[xBar + arah * (wTick * 0.5), 0, 0.002]} renderOrder={994} frustumCulled={false}>
              <planeGeometry args={[wTick, hTick]} />
              <meshBasicMaterial color={aktif ? aksen : "#8ab4d6"} transparent opacity={aktif ? 0.96 : 0.62} depthTest={false} depthWrite={false} fog={false} toneMapped={false} />
            </mesh>
            <mesh position={[xBar + arah * (gapLabel + wL * 0.5), 0, 0.003]} renderOrder={995} frustumCulled={false}>
              <planeGeometry args={[wL, hL]} />
              <meshBasicMaterial map={info.tex} transparent opacity={aktif ? 0.96 : 0.58} depthTest={false} depthWrite={false} fog={false} toneMapped={false} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

// ------------------------------------------------------------------ KOMPONEN 3D NYATA: PEGUNUNGAN BAWAH LAUT NONGOL DARI AIR SURUT
/**
 * Deretan pegunungan batu 3D bergerigi nyata (Punggung Tengah Samudra / Cincin Api / Pegunungan Tektonik)
 * yang benar-benar MUNCUL / NONGOL dari permukaan air laut yang surut — menggantikan garis pipa kuning abstrak!
 * Dapat dipakai ulang oleh topik geografi mana pun (Kamus Visual Realita 3D: pegunungan + nongol/muncul/berderet).
 */
export const PegununganBawahLaut3D: React.FC<{
  progres: number;
  retakanMagma?: boolean;
  seed?: number;
}> = ({ progres, retakanMagma = true, seed = 463 }) => {
  const p = easeInOut(clamp01(progres));
  const texBatu = useMemo(() => texBatuan("gunung"), []);
  const texAir = useMemo(() => texAirPermukaan("#1489cf", "#82ecff"), []);
  const texBump = useMemo(() => texReliefDetail(16), []);

  // Deretan pegunungan bawah laut kembar mengapit lembah retakan tektonik (rift valley) melengkung sampai cakrawala!
  const geoPegunungan = useMemo(() => {
    const g = new THREE.PlaneGeometry(72, 92, 160, 180);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const hs = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      // sumbu punggung pegunungan melengkung alami seperti Punggung Tengah Samudra raksasa melingkari Bumi
      const poros = Math.sin(z * 0.068) * 4.6 + Math.cos(z * 0.032) * 2.2;
      const d = Math.abs(x - poros);
      const rTajam = ridge2(x * 0.24 + 3.1, z * 0.2 + 5.7, seed, 5);
      const rDetail = fbm2(x * 0.45 + 1.2, z * 0.4 + 2.4, seed + 17, 4);
      // dua punggung pegunungan berderet tinggi di kanan & kiri poros, dengan lembah retakan (rift valley) tepat di d ≈ 0!
      const sayapUtama = Math.exp(-Math.pow((d - 2.6) / 4.2, 2)) * (5.6 + rTajam * 4.8);
      const deretPuncak = Math.exp(-Math.pow((d - 2.2) / 1.9, 2)) * Math.pow(rTajam, 1.35) * 4.2;
      const punggungJauh = Math.exp(-Math.pow((d - 11.5) / 5.5, 2)) * (1.8 + rTajam * 2.6);
      const cekungRift = Math.exp(-Math.pow(d / 1.25, 2)) * 2.4;
      const y = -3.8 + sayapUtama + deretPuncak + punggungJauh - cekungRift + (rDetail - 0.5) * 1.1;
      hs[i] = y;
      pos.setY(i, y);
    }
    g.computeVertexNormals();
    const norm = g.attributes.normal as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = hs[i];
      const ny = clamp01(norm.getY(i));
      const poros = Math.sin(z * 0.068) * 4.6 + Math.cos(z * 0.032) * 2.2;
      const d = Math.abs(x - poros);
      const k = clamp01((y + 3.6) / 10.5);
      const ao = 0.62 + 0.46 * ny;
      const retak = retakanMagma ? Math.exp(-Math.pow(d / 0.85, 2)) * clamp01((2.2 - y) / 4.0) : 0;
      // puncak batu basal-granit terang keemasan saat menyembul keluar air, lereng biru-kelabu samudra, celah retakan berpendar hangat!
      const r = (0.18 + 0.48 * k + retak * 0.72) * ao;
      const gCol = (0.24 + 0.36 * k + retak * 0.28) * ao;
      const b = (0.31 + 0.22 * k) * ao;
      c.setRGB(Math.min(1, r), Math.min(1, gCol), Math.min(1, b));
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  }, [retakanMagma, seed]);

  // Air laut BENAR-BENAR TURUN dari y = +4.8 (menutupi gunung) → y = -1.2 (seluruh deretan pegunungan bawah laut nongol utuh!)
  const yAir = 4.6 - p * 5.8;
  return (
    <group>
      <mesh geometry={geoPegunungan} receiveShadow>
        <meshStandardMaterial vertexColors map={texBatu} bumpMap={texBump} bumpScale={0.62} roughness={0.82} metalness={0.07} />
      </mesh>
      <mesh position={[0, yAir, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={4}>
        <planeGeometry args={[140, 140]} />
        <meshStandardMaterial map={texAir} color="#1896d6" emissive="#0a5485" emissiveIntensity={0.55} roughness={0.18} metalness={0.22} transparent opacity={0.78} />
      </mesh>
    </group>
  );
};

// ------------------------------------------------------------------ GARIS DIMENSI GEODESIK 3D DUA ARAH (LEBAR / BENTANG)
export const GarisDimensi3D: React.FC<{
  dari: [number, number, number];
  ke: [number, number, number];
  label: string;
  sub?: string;
  progres: number;
  aksen?: string;
  tinggiPatok?: number;
  skala?: number;
}> = ({ dari, ke, label, sub = "", progres, aksen = "#3ee8ff", tinggiPatok = 1.2, skala = 1 }) => {
  const p = easeInOut(clamp01(progres));
  const a = useMemo(() => new THREE.Vector3(...dari), [dari]);
  const b = useMemo(() => new THREE.Vector3(...ke), [ke]);
  const dir = useMemo(() => b.clone().sub(a), [a, b]);
  const L = Math.max(0.1, dir.length());
  const unitDir = useMemo(() => dir.clone().normalize(), [dir]);
  const mid = useMemo(() => a.clone().lerp(b, 0.5), [a, b]);
  const yaw = Math.atan2(unitDir.x, unitDir.z);

  const curEnd = a.clone().lerp(b, p);
  const curMid = a.clone().lerp(curEnd, 0.5);
  const curLen = Math.max(0.05, L * p);

  const mats = useMemo(
    () => ({
      garis: new THREE.MeshBasicMaterial({ color: aksen, toneMapped: false }),
      inti: new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false }),
      patok: new THREE.MeshBasicMaterial({ color: aksen, transparent: true, opacity: 0.72, toneMapped: false }),
    }),
    [aksen],
  );

  return (
    <group>
      <mesh position={[a.x, a.y + tinggiPatok * 0.5, a.z]} material={mats.patok}>
        <cylinderGeometry args={[0.032 * skala, 0.032 * skala, tinggiPatok, 10]} />
      </mesh>
      <mesh position={[a.x, a.y + 0.04, a.z]} rotation={[-Math.PI / 2, 0, 0]} material={mats.garis}>
        <ringGeometry args={[0.14 * skala, 0.24 * skala, 28]} />
      </mesh>
      {p > 0.15 ? (
        <group>
          <mesh position={[b.x, b.y + tinggiPatok * 0.5, b.z]} material={mats.patok}>
            <cylinderGeometry args={[0.032 * skala, 0.032 * skala, tinggiPatok * clamp01((p - 0.15) / 0.4), 10]} />
          </mesh>
          <mesh position={[b.x, b.y + 0.04, b.z]} rotation={[-Math.PI / 2, 0, 0]} material={mats.garis}>
            <ringGeometry args={[0.14 * skala, 0.24 * skala, 28]} />
          </mesh>
        </group>
      ) : null}
      {p > 0.02 ? (
        <group position={[curMid.x, curMid.y + tinggiPatok * 0.85, curMid.z]} rotation={[0, yaw, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.garis}>
            <cylinderGeometry args={[0.048 * skala, 0.048 * skala, curLen, 10]} />
          </mesh>
          <mesh position={[0, 0, -curLen / 2 + 0.15 * skala]} rotation={[-Math.PI / 2, 0, 0]} material={mats.inti}>
            <coneGeometry args={[0.14 * skala, 0.32 * skala, 10]} />
          </mesh>
          <mesh position={[0, 0, curLen / 2 - 0.15 * skala]} rotation={[Math.PI / 2, 0, 0]} material={mats.inti}>
            <coneGeometry args={[0.14 * skala, 0.32 * skala, 10]} />
          </mesh>
        </group>
      ) : null}
      <Pelat3D
        pos={[mid.x, mid.y + tinggiPatok + 0.55 * skala, mid.z]}
        judul={label}
        sub={sub}
        aksen={aksen}
        tinggi={0.62 * skala}
        muncul={clamp01((p - 0.22) / 0.32)}
      />
    </group>
  );
};

// ------------------------------------------------------------------ KABUT ATMOSFER & PANGGUNG DUNIA NYATA 3D (TANPA GRID NEON!)
export const KabutAlam: React.FC<{ color: string; near: number; far: number }> = ({ color, near, far }) => {
  const scene = useThree((s) => s.scene);
  useLayoutEffect(() => {
    scene.fog = new THREE.Fog(color, near, far);
    return () => {
      scene.fog = null;
    };
  }, [scene, color, near, far]);
  return null;
};

const PengawasKameraAlam: React.FC<{ arahan?: ArahanFn | null; dur: number }> = ({ arahan, dur }) => {
  const { id = "?" } = useSutradara();
  useMemo(() => {
    const err = periksaLonjakanKamera(arahan, dur, 30);
    if (err) qaSekali(`cam-patah:${id}`, `adegan "${id}": ${err}`);
  }, [arahan, dur, id]);
  return null;
};

/**
 * PANGGUNG DUNIA NYATA 3D (Geografi v6):
 * Langit atmosfer penuh sesuai bioma + kabut horizon (`THREE.Fog`) + pencahayaan matahari luar ruang sinematik
 * + HUD data terkalibrasi + 0 lantai grid neon & 0 efek salju/debu melayang.
 */
export const PanggungAlam: React.FC<{
  shots: CamKey[][];
  arahan?: ArahanFn | null;
  hud?: unknown;
  dur: number;
  bioma?: BiomaGeo;
  /** timpa warna langit & kabut secara dinamis (mis. saat kamera menyelam ke bawah air) */
  langit?: { top: string; bottom: string; glow: string; kabut: string; near?: number; far?: number };
  eksposur?: number;
  children: React.ReactNode;
}> = ({ shots, arahan = null, hud, dur, bioma = "gunung", langit, eksposur = 1.05, children }) => {
  const t = useSec();
  const { rencana, renderAman } = useSutradara();
  const tema = temaById(rencana?.tema);
  const pal = PALET_BIOMA[bioma];
  const penuh = rencana?.hudPenuh ?? null;
  const selesaiHitung = penuh === null ? 2.55 : Math.max(1.0, penuh);
  const hitung = penuh !== null && penuh < 0.6 ? 1 : ramp(t, 0.35, selesaiHitung);

  const skyTop = langit?.top ?? pal.langitAtas;
  const skyBot = langit?.bottom ?? pal.langitBawah;
  const skyGlow = langit?.glow ?? pal.langitGlow;
  const fogCol = langit?.kabut ?? pal.kabut;
  const fogNear = langit?.near ?? 16;
  const fogFar = langit?.far ?? 66;

  const sunGlowMat = useMemo(
    () =>
      new THREE.SpriteMaterial({
        map: glowTex(),
        color: skyGlow,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0.42,
      }),
    [skyGlow],
  );

  const fxOpts = renderAman
    ? { dof: 0, bloom: 0.26, ao: 0, grain: 0, grade: 1, blur: 0, tema: tema?.grade ?? null }
    : { dof: 0, bloom: 0.32, ao: 0, grain: 0, grade: 1, blur: 0, tema: tema?.grade ?? null };

  return (
    <CineCanvas
      bg={skyTop}
      exposure={eksposur * (tema?.eksposur ?? 1)}
      env={0.34}
      fx={fxOpts}
      overlay={
        hud && typeof hud === "object" ? (
          <HudData isi={hud as HudIsi} muncul={ramp(t, 0.25, 0.75) * (1 - ramp(t, dur - 0.4, dur))} hitung={hitung} accent={tema?.aksen ?? pal.aksen} />
        ) : null
      }
    >
      <Camera shots={shots} shake={renderAman ? 0.05 : 0.1} halus dur={dur} arahan={arahan} />
      <PengawasKameraAlam arahan={arahan} dur={dur} />
      <KabutAlam color={fogCol} near={fogNear} far={fogFar} />
      <Backdrop top={skyTop} bottom={skyBot} glow={skyGlow} />
      <ambientLight intensity={0.32} color={pal.hemiSky} />
      <hemisphereLight args={[pal.hemiSky, pal.hemiGround, 0.82]} />
      {/* bayangan matahari selebar bentang alam (2026-12-22): bayangan bawaan postfx hanya ±4 satuan → dulu tercetak sebagai bidang gelap bersudut di tebing */}
      <directionalLight
        position={[pal.sunPos[0] * 2, pal.sunPos[1] * 2, pal.sunPos[2] * 2]}
        intensity={pal.sunInt}
        color={pal.sunColor}
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-camera-left={-38}
        shadow-camera-right={38}
        shadow-camera-top={38}
        shadow-camera-bottom={-38}
        shadow-camera-near={1}
        shadow-camera-far={150}
        shadow-bias={-0.0012}
        shadow-normalBias={0.09}
      />
      <directionalLight position={[-pal.sunPos[0] * 0.6, pal.sunPos[1] * 0.45, -pal.sunPos[2]]} intensity={0.68} color={pal.hemiSky} />
      <sprite material={sunGlowMat} position={[pal.sunPos[0] * 1.4, pal.sunPos[1] * 1.15, -36]} scale={[32, 32, 32]} renderOrder={-4} />
      {children}
    </CineCanvas>
  );
};

/** alias kompatibilitas ke PanggungAlam (tanpa lantai grid neon lagi) */
export const PanggungDimensi = PanggungAlam;
