/**
 * Citra Bumi bersama untuk Geografi versi 2 (2026-12-17): peta siang NASA Blue Marble sebagai sumber warna satelit
 * (globe, peta dunia datar, peta Mercator, peta negara berelief) + palet "relief gurun emas".
 * Modul tanpa ketergantungan ke geo.tsx/bumi.tsx (dipakai keduanya).
 */
import { useEffect, useState } from "react";
import { lookGelap } from "../panggung/look-geo.ts";
import { cancelRender, continueRender, delayRender, staticFile } from "remotion";
import * as THREE from "three";

export const BUMI_FILES = {
  siang: "geo/bumi/siang.jpg",
  malam: "geo/bumi/malam.jpg",
  awan: "geo/bumi/awan.png",
  laut: "geo/bumi/laut.png",
  relief: "geo/bumi/relief.png",
} as const;

let siangP: Promise<HTMLImageElement> | null = null;
let siangSiap: HTMLImageElement | null = null;
const muatImgRetry = (src: string, pesan: string, maks = 3): Promise<HTMLImageElement> =>
  new Promise((ok, bad) => {
    let n = 0;
    const coba = () => {
      n++;
      const im = new Image();
      im.onload = () => ok(im);
      im.onerror = () => {
        if (n < maks) setTimeout(coba, 250 * n);
        else bad(new Error(pesan));
      };
      im.src = n === 1 ? src : `${src}${src.includes("?") ? "&" : "?"}r=${n}`;
    };
    coba();
  });
export const loadSiang = () => {
  if (!siangP)
    siangP = muatImgRetry(
      staticFile(BUMI_FILES.siang),
      `citra Bumi ${BUMI_FILES.siang} belum ada — jalankan still/render lewat studio agar terunduh otomatis`,
      3,
    )
      .then((im) => {
        siangSiap = im;
        return im;
      })
      .catch((e) => {
        // jangan mengunci cache dengan promise gagal agar percobaan berikutnya bisa pulih
        siangP = null;
        throw e;
      });
  return siangP;
};
/** gambar siang yang SUDAH termuat (null bila belum) — untuk kode yang tidak boleh menunggu; dijamin siap setelah `useBendera` */
export const siangTermuat = () => siangSiap;
/** gambar siang (render ditahan sampai termuat) */
/** gambar siang; bila sudah termuat (dimuat panggung sebelum kanvas dipasang) langsung tersedia tanpa render ulang */
export const useSiangImg = () => {
  const [img, setImg] = useState<HTMLImageElement | null>(() => siangSiap);
  const [h] = useState(() => (siangSiap ? null : delayRender("memuat citra satelit", { timeoutInMilliseconds: 120000 })));
  useEffect(() => {
    if (h === null) return;
    loadSiang()
      .then((im) => {
        setImg(im);
        continueRender(h);
      })
      .catch((e) => cancelRender(e));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return img;
};

/** pengambil warna satelit (bilinear) untuk kotak lon/lat tertentu */
export const satSampler = (img: HTMLImageElement, box: { x0: number; y0: number; x1: number; y1: number }) => {
  const FW = img.naturalWidth;
  const FH = img.naturalHeight;
  const OX = Math.max(0, Math.floor(((box.x0 + 180) / 360) * FW) - 2);
  const OY = Math.max(0, Math.floor(((90 - box.y1) / 180) * FH) - 2);
  const SW = Math.min(FW - OX, Math.ceil(((box.x1 + 180) / 360) * FW) + 2 - OX);
  const SH = Math.min(FH - OY, Math.ceil(((90 - box.y0) / 180) * FH) + 2 - OY);
  const cv = document.createElement("canvas");
  cv.width = Math.max(2, SW);
  cv.height = Math.max(2, SH);
  const c = cv.getContext("2d", { willReadFrequently: true })!;
  c.drawImage(img, -OX, -OY);
  const px = c.getImageData(0, 0, cv.width, cv.height).data;
  const W = cv.width;
  const H = cv.height;
  return (lon: number, lat: number, out: THREE.Color) => {
    const fx = ((lon + 180) / 360) * FW - OX;
    const fy = ((90 - lat) / 180) * FH - OY;
    const x0 = Math.max(0, Math.min(W - 2, Math.floor(fx)));
    const y0 = Math.max(0, Math.min(H - 2, Math.floor(fy)));
    const dx = Math.min(1, Math.max(0, fx - x0));
    const dy = Math.min(1, Math.max(0, fy - y0));
    const g = (x: number, y: number, ch: number) => px[(y * W + x) * 4 + ch];
    const bl = (ch: number) => (g(x0, y0, ch) * (1 - dx) + g(x0 + 1, y0, ch) * dx) * (1 - dy) + (g(x0, y0 + 1, ch) * (1 - dx) + g(x0 + 1, y0 + 1, ch) * dx) * dy;
    return out.setRGB(bl(0) / 255, bl(1) / 255, bl(2) / 255, THREE.SRGBColorSpace);
  };
};

/** palet relief gurun emas (meter → warna) */
export const GURUN: [number, string][] = [
  [0, "#d6bd96"],
  [150, "#dcc295"],
  [500, "#c39461"],
  [900, "#a46c3c"],
  [1500, "#7a4c2d"],
  [2200, "#5a3824"],
  [3000, "#b3a492"],
];

/**
 * Bioma alam nyata untuk medan flyover (`terbang-bumi` — keputusan pemilik 2026-12-21):
 * menggantikan warna gurun cokelat paksa agar Antartika/Kutub tampil putih-es & granit biru,
 * Indonesia/Amazon tampil hijau tropis, Sahara/Suez tetap pasir emas, dan Sejarah tampil perkamen.
 */
export type BiomaMedan = "es" | "tropis" | "gunung" | "gurun" | "vulkanik" | "sejarah";

export const RAMP_BIOMA_MEDAN: Record<BiomaMedan, [number, string][]> = {
  es: [
    [0, "#d2e8f7"],
    [180, "#e8f4fc"],
    [650, "#a4c1d9"],
    [1300, "#5b7999"],
    [2100, "#bed9ec"],
    [3000, "#f2f9ff"],
  ],
  tropis: [
    [0, "#3b7e54"],
    [180, "#2d6d45"],
    [650, "#235739"],
    [1300, "#4c6346"],
    [2200, "#6d7168"],
    [3200, "#dce6ee"],
  ],
  gunung: [
    [0, "#4e734e"],
    [350, "#667d59"],
    [950, "#7f7d6d"],
    [1650, "#6a6e78"],
    [2500, "#adb8c7"],
    [3400, "#eff6fc"],
  ],
  gurun: GURUN,
  vulkanik: [
    [0, "#3f464e"],
    [300, "#32363d"],
    [900, "#4b433f"],
    [1700, "#694a3d"],
    [2500, "#8f6249"],
    [3400, "#dce3ea"],
  ],
  sejarah: [
    [0, "#e0cfa8"],
    [300, "#cdb68a"],
    [900, "#b09468"],
    [1600, "#8f734e"],
    [2500, "#755d3f"],
    [3400, "#dcd4c4"],
  ],
};

export const ATMO_BIOMA_MEDAN: Record<
  BiomaMedan,
  {
    langitAtas: string;
    langitBawah: string;
    langitGlow: string;
    kabut: string;
    lautDangkal: string;
    lautSedang: string;
    lautDalam: string;
    airWarna: string;
    airEmissive: string;
    sekitarTint: string;
    sunColor: string;
    hemiAtas: string;
    hemiBawah: string;
    satBlend: number;
  }
> = {
  es: {
    langitAtas: "#102d4e",
    langitBawah: "#6da4cc",
    langitGlow: "#d8f0ff",
    kabut: "#6397bf",
    lautDangkal: "#2b86ad",
    lautSedang: "#114d75",
    lautDalam: "#082947",
    airWarna: "#1b78a6",
    airEmissive: "#0a3f63",
    sekitarTint: "#cbe2f4",
    sunColor: "#eef6ff",
    hemiAtas: "#b8dcf7",
    hemiBawah: "#2d4c6b",
    satBlend: 0.28,
  },
  tropis: {
    langitAtas: "#0e3152",
    langitBawah: "#67a6c9",
    langitGlow: "#dff5ff",
    kabut: "#5d96b8",
    lautDangkal: "#2291a8",
    lautSedang: "#0f5475",
    lautDalam: "#072845",
    airWarna: "#1680a6",
    airEmissive: "#09425e",
    sekitarTint: "#d4e8d8",
    sunColor: "#fff1d9",
    hemiAtas: "#b3dcf2",
    hemiBawah: "#233d2e",
    satBlend: 0.52,
  },
  gunung: {
    langitAtas: "#122a47",
    langitBawah: "#7aa2c4",
    langitGlow: "#e6f2ff",
    kabut: "#6d94b5",
    lautDangkal: "#267d99",
    lautSedang: "#104869",
    lautDalam: "#08243d",
    airWarna: "#187196",
    airEmissive: "#093a54",
    sekitarTint: "#d9e3d8",
    sunColor: "#fff0d6",
    hemiAtas: "#b8d5ed",
    hemiBawah: "#2e3b34",
    satBlend: 0.5,
  },
  gurun: {
    langitAtas: "#172538",
    langitBawah: "#9c7e5e",
    langitGlow: "#f2c68f",
    kabut: "#8f7254",
    lautDangkal: "#2b8388",
    lautSedang: "#0f445c",
    lautDalam: "#061d2e",
    airWarna: "#1b738f",
    airEmissive: "#0a3b52",
    sekitarTint: "#ebdcc0",
    sunColor: "#ffdca8",
    hemiAtas: "#c4d6e8",
    hemiBawah: "#4a3622",
    satBlend: 0.42,
  },
  vulkanik: {
    langitAtas: "#131b29",
    langitBawah: "#58687d",
    langitGlow: "#ffb47a",
    kabut: "#4e5e73",
    lautDangkal: "#226c85",
    lautSedang: "#0f3c57",
    lautDalam: "#071d33",
    airWarna: "#166280",
    airEmissive: "#082f45",
    sekitarTint: "#aeb6bf",
    sunColor: "#ffd6b0",
    hemiAtas: "#9fb5cc",
    hemiBawah: "#2a2320",
    satBlend: 0.35,
  },
  sejarah: {
    langitAtas: "#26221b",
    langitBawah: "#9e8c6e",
    langitGlow: "#e8d5b0",
    kabut: "#948265",
    lautDangkal: "#3f6a73",
    lautSedang: "#254552",
    lautDalam: "#152a36",
    airWarna: "#2e5c6b",
    airEmissive: "#16333d",
    sekitarTint: "#e3d3b3",
    sunColor: "#ffe4bc",
    hemiAtas: "#d4c8b0",
    hemiBawah: "#423626",
    satBlend: 0.25,
  },
};

/** deteksi bioma medan nyata dari params.bioma, tema kategori, teks lokasi/HUD, atau koordinat geografis asli */
export const deteksiBiomaMedan = (
  fokus: { lon: number; lat: number },
  biomaParam?: unknown,
  konteks = "",
  temaId?: string,
): BiomaMedan => {
  const b = String(biomaParam ?? "").toLowerCase().trim();
  if (b === "es" || b === "kutub" || b === "salju") return "es";
  if (b === "tropis" || b === "hutan") return "tropis";
  if (b === "gunung" || b === "alpine") return "gunung";
  if (b === "gurun" || b === "pasir") return "gurun";
  if (b === "vulkanik" || b === "gunung-api") return "vulkanik";
  if (b === "sejarah" || b === "perkamen") return "sejarah";
  if (temaId === "perkamen") return "sejarah";
  const k = konteks.toLowerCase();
  if (/antartik|kutub|greenland|gletser|salju|es\b|arktik|svalbard|vinson|denman|ellsworth|rondane|victoria land|bedmap/i.test(k)) return "es";
  if (/vulkan|gunung api|berapi|retakan|islandia|krakatau|vesuvius|magma|lava/i.test(k)) return "vulkanik";
  if (/gurun|sahara|suez|hormuz|arab|mesir|atacama|grand canyon|gobi|namib/i.test(k)) return "gurun";
  if (/amazon|indonesia|kalimantan|sumatra|papua|kongo|hutan hujan|tropis|malaka/i.test(k)) return "tropis";
  // fallback berbasis koordinat lintang/bujur nyata di Bumi
  const { lon, lat } = fokus;
  if (Math.abs(lat) >= 59) return "es";
  const sabukGurun =
    (lat >= 12 && lat <= 35 && lon >= -18 && lon <= 65) || // Sahara, Mesir, Suez, Arab, Hormuz, Iran
    (lat >= -30 && lat <= -17 && lon >= 115 && lon <= 142) || // pedalaman Australia
    (lat >= 28 && lat <= 39 && lon >= -118 && lon <= -103); // gurun barat daya AS / Grand Canyon
  if (sabukGurun) return "gurun";
  if (Math.abs(lat) <= 23.5) return "tropis";
  return "gunung";
};

export const rampWarna = (stops: [number, string][], m: number, out: THREE.Color) => {
  for (let i = 1; i < stops.length; i++)
    if (m <= stops[i][0]) return out.set(stops[i - 1][1]).lerp(new THREE.Color(stops[i][1]), (m - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]));
  return out.set(stops[stops.length - 1][1]);
};
/** warna laut menurut kedalaman (meter negatif) & bioma */
export const warnaLaut = (m: number, out: THREE.Color, bioma: BiomaMedan = "gurun") => {
  const d = Math.min(1, Math.max(0, -m / 1500));
  const pal = ATMO_BIOMA_MEDAN[bioma] ?? ATMO_BIOMA_MEDAN.gurun;
  return out.set(pal.lautDangkal).lerp(new THREE.Color(pal.lautSedang), Math.pow(d, 0.5)).lerp(new THREE.Color(pal.lautDalam), Math.pow(d, 1.8));
};

/** peta normal riak air (deterministik, dipakai permukaan laut) */
let riak: THREE.CanvasTexture | null = null;
export const riakTex = () => {
  if (riak) return riak;
  const S = 512;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const c = cv.getContext("2d")!;
  const img = c.createImageData(S, S);
  const hgt = (x: number, y: number) => {
    let v = 0;
    for (let k = 1; k <= 5; k++) v += (Math.sin(((x * (k * 1.7 + 1)) / S) * Math.PI * 2 + k * 1.3) * Math.cos(((y * (k * 2.3 + 1)) / S) * Math.PI * 2 + k * 0.7)) / k;
    return v;
  };
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const nx = hgt(x - 1, y) - hgt(x + 1, y);
      const ny = hgt(x, y - 1) - hgt(x, y + 1);
      const l = Math.hypot(nx, ny, 0.6);
      const i = (y * S + x) * 4;
      img.data[i] = (nx / l) * 127 + 128;
      img.data[i + 1] = (ny / l) * 127 + 128;
      img.data[i + 2] = (0.6 / l) * 127 + 128;
      img.data[i + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  riak = new THREE.CanvasTexture(cv);
  riak.wrapS = riak.wrapT = THREE.RepeatWrapping;
  riak.repeat.set(10, 10);
  return riak;
};

/** tekstur THREE dari gambar siang (untuk daratan datar di sekitar relief; UV = lon/lat) */
let siangT: THREE.Texture | null = null;
export const siangTex = (img: HTMLImageElement) => {
  if (siangT && siangT.image === img) return siangT;
  siangT = new THREE.Texture(img);
  siangT.colorSpace = THREE.SRGBColorSpace;
  siangT.anisotropy = 8;
  siangT.needsUpdate = true;
  return siangT;
};

/**
 * Laut bertekstur (Geografi v2; anti-aliasing fwidth anti-kedip 2026-12-20): variasi kedalaman batimetri + riak halus
 * yang frekuensinya otomatis diredam memakai `fwidth` saat menyusut di bawah 1 piksel layar (bebas bintik putih/shimmering).
 * `paksa` = seluruh permukaan dianggap laut; tanpa itu laut dikenali dari warna citra (biru gelap).
 * `skala` = frekuensi dasar per satuan dunia. Deterministik (tanpa waktu & acak).
 */
export const teksturLaut = (mat: THREE.MeshStandardMaterial, opts: { paksa?: boolean; skala?: number; kuat?: number; cerah?: number; gelap?: boolean } = {}) => {
  // gelap = piksel hampir hitam dianggap laut dalam (citra satelit); matikan untuk medan berbayang (bayangan gunung bukan laut)
  const gelap = opts.gelap === false ? 0 : 1;
  const paksa = opts.paksa ? 1 : 0;
  // Atlas 3D modern (2026-12-17): laut dangkal-dalam lebih cerah & biru seperti peta batimetri
  const cerah = opts.cerah ?? 0;
  const skala = opts.skala ?? 6;
  const kuat = opts.kuat ?? 1;
  // UJI COBA look A (sinematik gelap): laut teal tua, tanpa kontur & grid, kilau halus
  const gelapA = lookGelap() ? 1 : 0;
  if (gelapA) {
    mat.roughness = 0.3;
    mat.metalness = 0.25;
  }
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWPosL;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvWPosL = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vWPosL;
float hL(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float vL(vec2 p){ vec2 i=floor(p); vec2 f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hL(i),hL(i+vec2(1,0)),f.x),mix(hL(i+vec2(0,1)),hL(i+vec2(1,1)),f.x),f.y); }
// fBM dengan peredam fwidth (anti-aliasing prosedural): oktaf lebih kecil dari 1 piksel layar memudar halus ke 0.5 → 0 kedip
float fL(vec2 p, float fw){
  float a=.5, s=0., norm=0.;
  for(int i=0;i<5;i++){
    float w = 1. - smoothstep(.18, .65, fw);
    s += a * mix(.5, vL(p), w);
    norm += a;
    p = p*2.03 + vec2(3.1,1.7);
    fw *= 2.03;
    a *= .5;
  }
  return s / max(norm, .001);
}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
{
  vec3 cL = diffuseColor.rgb;
  float lumL = dot(cL, vec3(.3,.55,.15));
  float lautL = ${paksa}.0 > .5 ? 1. : max(smoothstep(.01,.05, cL.b - max(cL.r, cL.g*.92)) * (1. - smoothstep(.2,.3,lumL)), ${gelap}.0 * (1. - smoothstep(.025, .06, lumL)));
  vec2 pL = vWPosL.xz * ${skala.toFixed(3)};
  float fwBase = max(length(fwidth(pL)), .0002);
  // world-locked 2-level LOD batimetri & kontur Atlas 3D (panjang gelombang layar 28–56 px di semua zoom → 0 kedip & 0 sel kosong)
  float lod = log2(max(fwBase * 52.0, .0005));
  float l0 = floor(lod);
  float lf = fract(lod);
  float sc0 = exp2(-l0);
  float sc1 = sc0 * .5;
  float dalam = fL(pL*.35 + 7., fwBase*.35);
  float bat = mix(vL(pL * sc0 + 11.3), vL(pL * sc1 + 11.3), lf);
  float bat2 = mix(vL(pL * (sc0 * 1.9) + 27.1), vL(pL * (sc1 * 1.9) + 27.1), lf);
  // garis kontur batimetri (iso-kedalaman halus anti-aliasing fwidth)
  float hBat = dalam * .55 + bat * .45;
  float kPh = fract(hBat * 8.0);
  float kFw = max(fwidth(hBat * 8.0), .002);
  float kontur = (1. - smoothstep(0., max(kFw * 1.7, .06), min(kPh, 1. - kPh))) * (1. - smoothstep(.28, .55, kFw));
  // kisi koordinat samudra halus bergaya Atlas 3D (terkunci ke dunia, pudar mulus antar-level zoom)
  vec2 g0 = pL * (sc0 * .25);
  vec2 gf0 = max(fwidth(g0), vec2(.001));
  vec2 gd0 = abs(fract(g0 - .5) - .5);
  float gl0 = max(1. - smoothstep(0., gf0.x * 1.8 + .008, gd0.x), 1. - smoothstep(0., gf0.y * 1.8 + .008, gd0.y));
  vec2 g1 = pL * (sc1 * .25);
  vec2 gf1 = max(fwidth(g1), vec2(.001));
  vec2 gd1 = abs(fract(g1 - .5) - .5);
  float gl1 = max(1. - smoothstep(0., gf1.x * 1.8 + .008, gd1.x), 1. - smoothstep(0., gf1.y * 1.8 + .008, gd1.y));
  float grid = mix(gl0, gl1, lf);
  float m = (.62 + .42*dalam + .44*(bat - .5) + .28*(bat2 - .5));
  vec3 aksen = vec3(.014, .036, .068) * kontur + vec3(.012, .030, .056) * grid * .7;
  diffuseColor.rgb = mix(cL, cL*m + aksen, lautL * ${kuat.toFixed(2)});
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.05, 1.55, 2.1) + vec3(.0, .035, .09) * (.55 + .45 * dalam + .35 * (bat - .5)) + aksen * .85, lautL * ${cerah.toFixed(2)});
  // laut sangat dalam (citra hampir hitam) diangkat ke biru samudra bertekstur → tidak ada wilayah gelap kosong (pemilik 2026-12-17)
  float gelapL = 1. - smoothstep(.02, .1, dot(diffuseColor.rgb, vec3(.3,.55,.15)));
  diffuseColor.rgb += (vec3(.012, .048, .11) * (.5 + .85 * dalam + .55 * (bat - .5)) + aksen) * gelapL * lautL * ${cerah.toFixed(2)};
  if (${gelapA}.0 > .5) {
    // LOOK A: laut = gradasi kedalaman teal tua (dangkal sedikit lebih terang di landas pantai citra), TANPA kontur & grid
    float terangCitra = smoothstep(.04, .3, dot(cL, vec3(.25,.6,.15)));
    float kedalaman = clamp(.55 * dalam + .25 * bat + .2 * (1. - terangCitra), 0., 1.);
    vec3 lautDalam = vec3(.006, .036, .058);
    vec3 lautDangkal = vec3(.02, .16, .2);
    vec3 lautA = mix(lautDangkal, lautDalam, smoothstep(.25, .85, kedalaman));
    lautA += vec3(.0, .05, .06) * terangCitra * .8;
    diffuseColor.rgb = mix(diffuseColor.rgb, lautA, lautL);
  }
}`,
      );
  };
  mat.customProgramCacheKey = () => `laut-atlas-${paksa}-${skala}-${kuat}-${cerah}-${gelap}-${gelapA}`;
  return mat;
};
