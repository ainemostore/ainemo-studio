/**
 * Citra Bumi bersama untuk Geografi versi 2 (2026-12-17): peta siang NASA Blue Marble sebagai sumber warna satelit
 * (globe, peta dunia datar, peta Mercator, peta negara berelief) + palet "relief gurun emas".
 * Modul tanpa ketergantungan ke geo.tsx/bumi.tsx (dipakai keduanya).
 */
import { useEffect, useState } from "react";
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
export const loadSiang = () => {
  if (!siangP)
    siangP = new Promise((ok, bad) => {
      const im = new Image();
      im.onload = () => {
        siangSiap = im;
        ok(im);
      };
      im.onerror = () => bad(new Error(`citra Bumi ${BUMI_FILES.siang} belum ada — jalankan still/render lewat studio agar terunduh otomatis`));
      im.src = staticFile(BUMI_FILES.siang);
    });
  return siangP;
};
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
export const rampWarna = (stops: [number, string][], m: number, out: THREE.Color) => {
  for (let i = 1; i < stops.length; i++)
    if (m <= stops[i][0]) return out.set(stops[i - 1][1]).lerp(new THREE.Color(stops[i][1]), (m - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]));
  return out.set(stops[stops.length - 1][1]);
};
/** warna laut menurut kedalaman (meter negatif) */
export const warnaLaut = (m: number, out: THREE.Color) => {
  const d = Math.min(1, Math.max(0, -m / 1500));
  return out.set("#2f8580").lerp(new THREE.Color("#0f3d4a"), Math.pow(d, 0.5)).lerp(new THREE.Color("#05161f"), Math.pow(d, 1.8));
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
 * Laut bertekstur (Geografi v2): variasi kedalaman berkabut + riak halus + kilau kecil di permukaan laut, langsung di shader
 * material peta. `paksa` = seluruh permukaan dianggap laut; tanpa itu laut dikenali dari warna citra (biru gelap).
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
float fL(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*vL(p); p=p*2.07+vec2(3.1,1.7); a*=.55; } return s; }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
{
  vec3 cL = diffuseColor.rgb;
  float lumL = dot(cL, vec3(.3,.55,.15));
  float lautL = ${paksa}.0 > .5 ? 1. : max(smoothstep(.01,.05, cL.b - max(cL.r, cL.g*.92)) * (1. - smoothstep(.2,.3,lumL)), ${gelap}.0 * (1. - smoothstep(.025, .06, lumL)));
  vec2 pL = vWPosL.xz * ${skala.toFixed(3)};
  float dalam = fL(pL*.35 + 7.);
  float riakL = fL(pL*4.1 + 13.);
  float kilau = pow(hL(floor(pL*26.)), 60.) + pow(hL(floor(pL*61.)+5.), 80.)*.7;
  float m = (.74 + .42*dalam + .3*(riakL-.5)) ;
  diffuseColor.rgb = mix(cL, cL*m + vec3(.006,.012,.022)*riakL + vec3(.5,.55,.6)*kilau*.35, lautL * ${kuat.toFixed(2)});
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.05, 1.55, 2.1) + vec3(.0, .035, .09) * (.6 + .4 * dalam), lautL * ${cerah.toFixed(2)});
  // laut sangat dalam (citra hampir hitam) diangkat ke biru samudra bertekstur → tidak ada wilayah gelap kosong (pemilik 2026-12-17)
  float gelapL = 1. - smoothstep(.02, .1, dot(diffuseColor.rgb, vec3(.3,.55,.15)));
  diffuseColor.rgb += vec3(.012, .045, .1) * (.55 + .9 * dalam + .5 * (riakL - .5)) * gelapL * lautL * ${cerah.toFixed(2)};
}`,
      );
  };
  mat.customProgramCacheKey = () => `laut-${paksa}-${skala}-${kuat}-${cerah}-${gelap}`;
  return mat;
};
