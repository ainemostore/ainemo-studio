/**
 * GEOGRAFI 3D MAPS VERSI 2 · "BUMI SINEMATIK" (keputusan pemilik 2026-12-16, KEPUTUSAN.md):
 *  A. <BumiNyata>    globe foto satelit: siang (NASA Blue Marble), lampu kota malam (NASA Black Marble), awan berbayang,
 *                    kilau matahari di laut, garis senja hangat, dan hamburan atmosfer biru di tepi.
 *  B. <MedanEmas>    medan berelief asli (data ketinggian Terrarium) bergaya "relief gurun emas": warna satelit + palet gurun,
 *                    bayangan lereng (oklusi dari kelengkungan), laut bergradasi menurut kedalaman asli + permukaan air mengilap.
 *  + <RuteMenyala>   rute bercahaya dengan denyut cahaya yang berjalan, <BerkasCahaya> penanda lokasi, <LabelLokasi> nama + koordinat.
 * Citra Bumi diunduh otomatis saat pertama dipakai ke public/geo/bumi (scripts/lib/bumi-data.ts). Semua animasi dari frame.
 */
import { useThree } from "@react-three/fiber";
import { lookGelap } from "../panggung/look-geo.ts";
import React, { useEffect, useMemo, useState } from "react";
import { cancelRender, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { bboxOf, demPath, demTilesKotak, lat2ty, lon2tx, poligonUtuh, tengahNegara, type Box, type Negara } from "./geo-core.ts";
import { bahanNegara3D, borderGeo, extrude, GARIS_PUTIH_NEGARA, load, lonLatVec, shapesOf, worldProj, type Proj } from "./geo.tsx";
export { GARIS_PUTIH_NEGARA };
import { glowTex } from "../../cinematic/look.ts";
import { ATMO_BIOMA_MEDAN, BUMI_FILES, RAMP_BIOMA_MEDAN, rampWarna, riakTex, satSampler, warnaLaut, teksturLaut, type BiomaMedan } from "./citra-bumi.ts";
import { texReliefDetail } from "../alam/geo-skala.tsx";
import { LabelNegara, TitikPin } from "../negara/gaya-geo.tsx";
import { BenderaBola, NegaraBendera, punyaBendera, useKemajuan } from "../negara/bendera-negara.tsx";
import { qaSekali, useSutradara } from "../panggung/sutradara.tsx";
import { temaById } from "../aturan/buku-visual.ts";

// ------------------------------------------------------------------ citra Bumi (domain publik NASA)
export { BUMI_FILES };
export const BUMI_CREDIT = "Citra Bumi: NASA Visible Earth — Blue Marble & Black Marble (domain publik)";
type BumiTex = Record<keyof typeof BUMI_FILES, THREE.Texture>;

let texPromise: Promise<BumiTex> | null = null;
let texSiap: BumiTex | null = null;
const loadBumiTex = () => {
  if (!texPromise) {
    const loader = new THREE.TextureLoader();
    const one = (k: keyof typeof BUMI_FILES) =>
      new Promise<[string, THREE.Texture]>((ok, bad) => {
        let n = 0;
        const base = staticFile(BUMI_FILES[k]);
        const coba = () => {
          n++;
          loader.load(
            n === 1 ? base : `${base}${base.includes("?") ? "&" : "?"}r=${n}`,
            (t) => {
              t.colorSpace = k === "siang" || k === "malam" ? THREE.SRGBColorSpace : THREE.NoColorSpace;
              t.anisotropy = 8;
              t.wrapS = THREE.RepeatWrapping;
              ok([k, t]);
            },
            undefined,
            () => {
              if (n < 3) setTimeout(coba, 280 * n);
              else bad(new Error(`citra Bumi ${BUMI_FILES[k]} belum ada — jalankan still/render lewat studio agar terunduh otomatis`));
            },
          );
        };
        coba();
      });
    texPromise = Promise.all((Object.keys(BUMI_FILES) as (keyof typeof BUMI_FILES)[]).map(one))
      .then((xs) => {
        texSiap = Object.fromEntries(xs) as BumiTex;
        return texSiap;
      })
      .catch((e) => {
        // jangan mengunci error sementara di cache
        texPromise = null;
        throw e;
      });
  }
  return texPromise;
};
/** citra Bumi siap (render ditahan sampai semua termuat; gagal = error, bukan diam-diam kosong) */
export const useBumiTex = () => {
  // sudah termuat (panggung memuatnya sebelum kanvas dipasang) → langsung tersedia; kanvas tidak perlu digambar ulang
  const [tex, setTex] = useState<BumiTex | null>(() => texSiap);
  const [h] = useState(() => (texSiap ? null : delayRender("memuat citra Bumi", { timeoutInMilliseconds: 120000 })));
  useEffect(() => {
    if (h === null) return;
    loadBumiTex()
      .then((t) => {
        setTex(t);
        continueRender(h);
      })
      .catch((e) => cancelRender(e));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return tex;
};

// ------------------------------------------------------------------ A. globe foto satelit
const VERT_BOLA = `
  varying vec2 vUv; varying vec3 vN; varying vec3 vW;
  void main(){
    vUv = uv;
    vN = normalize(mat3(modelMatrix) * normal);
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const FRAG_BUMI = `
  uniform sampler2D uSiang; uniform sampler2D uMalam; uniform sampler2D uAwan; uniform sampler2D uLaut; uniform sampler2D uRelief; uniform float uLautA;
  uniform vec3 uSun; uniform float uAwanGeser; uniform float uMalamK; uniform float uBump;
  varying vec2 vUv; varying vec3 vN; varying vec3 vW;
  void main(){
    vec3 N = normalize(vN);
    vec3 V = normalize(cameraPosition - vW);
    // relief: normal ditekuk dari gradien peta ketinggian (timur = T, utara = B)
    vec3 T = normalize(cross(vec3(0.0, 1.0, 0.0), N) + vec3(1e-5));
    vec3 B = cross(N, T);
    vec2 px = vec2(1.0 / 2048.0, 1.0 / 1024.0);
    float hL = texture2D(uRelief, vUv - vec2(px.x, 0.0)).r; float hR = texture2D(uRelief, vUv + vec2(px.x, 0.0)).r;
    float hD = texture2D(uRelief, vUv - vec2(0.0, px.y)).r; float hU = texture2D(uRelief, vUv + vec2(0.0, px.y)).r;
    vec3 n = normalize(N - uBump * ((hR - hL) * T + (hU - hD) * B));
    float laut = texture2D(uLaut, vUv).r;
    float ndl = dot(n, uSun);
    float nl = dot(N, uSun);
    float siang = smoothstep(-0.10, 0.28, nl);
    vec3 day = texture2D(uSiang, vUv).rgb;
    // bayangan awan (sampel bergeser sedikit ke arah berlawanan matahari)
    vec4 aw = texture2D(uAwan, vUv + vec2(uAwanGeser + 0.0015, 0.0008));
    float awan = min(aw.r, aw.a);
    float lam = max(ndl, 0.0) * mix(1.0, 0.55, awan * 0.85);
    vec3 col = day * (0.04 + 1.25 * lam);
    // laut: kilau matahari + pantulan langit
    vec3 R = reflect(-uSun, N);
    float spec = pow(max(dot(R, V), 0.0), 110.0) * laut * siang;
    float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
    col += vec3(1.0, 0.86, 0.62) * spec * 0.9;
    col += vec3(0.10, 0.22, 0.45) * fres * laut * siang * 0.9;
    // UJI COBA look A (sinematik gelap): samudra di bola bumi teal tua, bukan biru terang
    col = mix(col, col * vec3(0.36, 0.7, 0.74), laut * uLautA);
    // garis senja hangat
    float senja = smoothstep(0.25, 0.0, abs(nl - 0.02));
    col = mix(col, col * vec3(1.35, 0.78, 0.45) + vec3(0.05, 0.015, 0.0), senja * 0.55);
    // lampu kota di sisi malam
    vec3 night = texture2D(uMalam, vUv).rgb;
    col += pow(night, vec3(1.6)) * vec3(1.0, 0.72, 0.38) * 2.4 * (1.0 - siang) * uMalamK * (1.0 - awan * 0.7);
    // hamburan atmosfer di tepi bola (biru di sisi siang)
    float tepi = pow(1.0 - max(dot(N, V), 0.0), 2.4);
    col += vec3(0.28, 0.55, 1.0) * tepi * (0.15 + 0.85 * smoothstep(-0.2, 0.6, nl)) * 0.75;
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const FRAG_AWAN = `
  uniform sampler2D uAwan; uniform vec3 uSun; uniform float uOpacity;
  varying vec2 vUv; varying vec3 vN; varying vec3 vW;
  void main(){
    vec3 N = normalize(vN);
    vec4 aw = texture2D(uAwan, vUv);
    float a = min(aw.r, aw.a);
    float nl = dot(N, uSun);
    float lit = smoothstep(-0.18, 0.45, nl);
    vec3 c = mix(vec3(0.02, 0.03, 0.06), vec3(1.0, 0.98, 0.95) * 1.15, lit);
    c = mix(c, c * vec3(1.4, 0.75, 0.45), smoothstep(0.22, 0.0, abs(nl - 0.03)) * 0.6);
    gl_FragColor = vec4(c, a * uOpacity * (0.25 + 0.75 * lit));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const FRAG_ATMO = `
  uniform vec3 uSun; varying vec3 vN; varying vec3 vW;
  void main(){
    vec3 N = normalize(vN);
    vec3 V = normalize(cameraPosition - vW);
    float rim = pow(clamp(1.0 + dot(N, V), 0.0, 1.0), 5.0); // v2.1: atmosfer tipis (permintaan pemilik 2026-12-17)
    float nl = dot(-N, uSun);
    float lit = smoothstep(-0.35, 0.5, nl);
    vec3 c = mix(vec3(0.22, 0.45, 1.0), vec3(1.0, 0.55, 0.25), smoothstep(0.25, -0.1, nl) * 0.6);
    gl_FragColor = vec4(c * rim * (0.05 + 0.7 * lit), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export type BumiProps = {
  tex: BumiTex;
  /** titik yang dihadapkan ke kamera (+z) */
  fokus: { lon: number; lat: number };
  /** arah matahari (dunia) */
  sun: THREE.Vector3;
  radius?: number;
  /** putaran tambahan di sumbu kutub (radian) */
  putar?: number;
  /** geser awan (0..1 keliling) */
  awanGeser?: number;
  malam?: number;
  /** sudut fokus di atas tengah layar (radian) */
  angkat?: number;
  /** rotasi bola langsung (menggantikan fokus/putar/angkat) */
  rot?: THREE.Quaternion;
  children?: React.ReactNode;
};
/** rotasi yang menghadapkan lon/lat ke kamera (+z), utara tetap di atas */
export const hadapkan = (lon: number, lat: number, putar = 0, angkat = 0) => {
  const v = lonLatVec(lon, 0);
  const yaw = -Math.atan2(v.x, v.z) + putar;
  const tilt = (lat * Math.PI) / 180 - angkat;
  return new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), tilt).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw));
};

export const BumiNyata: React.FC<BumiProps> = ({ tex, fokus, sun, radius = 2, putar = 0, awanGeser = 0, malam = 1, angkat = 0, rot: rotLangsung, children }) => {
  const mats = useMemo(() => {
    const bumi = new THREE.ShaderMaterial({
      uniforms: {
        uSiang: { value: tex.siang },
        uMalam: { value: tex.malam },
        uAwan: { value: tex.awan },
        uLaut: { value: tex.laut },
        uLautA: { value: lookGelap() ? 0.8 : 0 },
        uRelief: { value: tex.relief },
        uSun: { value: new THREE.Vector3() },
        uAwanGeser: { value: 0 },
        uMalamK: { value: 1 },
        uBump: { value: 2.2 },
      },
      vertexShader: VERT_BOLA,
      fragmentShader: FRAG_BUMI,
    });
    const awan = new THREE.ShaderMaterial({
      uniforms: { uAwan: { value: tex.awan }, uSun: { value: new THREE.Vector3() }, uOpacity: { value: 0.92 } },
      vertexShader: VERT_BOLA,
      fragmentShader: FRAG_AWAN,
      transparent: true,
      depthWrite: false,
    });
    const atmo = new THREE.ShaderMaterial({
      uniforms: { uSun: { value: new THREE.Vector3() } },
      vertexShader: VERT_BOLA,
      fragmentShader: FRAG_ATMO,
      side: THREE.BackSide,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    return { bumi, awan, atmo };
  }, [tex]);
  const s = sun.clone().normalize();
  mats.bumi.uniforms.uSun.value.copy(s);
  mats.bumi.uniforms.uAwanGeser.value = awanGeser;
  mats.bumi.uniforms.uMalamK.value = malam;
  mats.awan.uniforms.uSun.value.copy(s);
  mats.atmo.uniforms.uSun.value.copy(s);
  const rot = rotLangsung ?? hadapkan(fokus.lon, fokus.lat, putar, angkat);
  const awanRot = new THREE.Euler(0, awanGeser * Math.PI * 2, 0);
  return (
    <group>
      <group quaternion={rot}>
        <mesh material={mats.bumi}>
          <sphereGeometry args={[radius, 192, 128]} />
        </mesh>
        <mesh material={mats.awan} rotation={awanRot} renderOrder={3}>
          <sphereGeometry args={[radius * 1.008, 160, 112]} />
        </mesh>
        {children}
      </group>
      <mesh material={mats.atmo} scale={1.03} renderOrder={4}>
        <sphereGeometry args={[radius, 96, 64]} />
      </mesh>
    </group>
  );
};

// ------------------------------------------------------------------ B. medan berelief "gurun emas"
export type DemBox = { z: number; tx0: number; ty0: number; w: number; h: number; px: Uint8ClampedArray };
/** tile ketinggian yang menutup kotak lon/lat (zoomMaks: batasi zoom bila tile zoom tinggi belum ada) */
export const loadDemBox = (box: Box, zoomMaks = 11): Promise<DemBox> => {
  const t = demTilesKotak(box, 120, zoomMaks);
  const cv = document.createElement("canvas");
  cv.width = (t.tx1 - t.tx0 + 1) * 256;
  cv.height = (t.ty1 - t.ty0 + 1) * 256;
  const ctx = cv.getContext("2d", { willReadFrequently: true })!;
  const jobs: Promise<void>[] = [];
  for (let x = t.tx0; x <= t.tx1; x++)
    for (let y = t.ty0; y <= t.ty1; y++)
      jobs.push(
        new Promise((ok) => {
          const wx = ((x % 2 ** t.z) + 2 ** t.z) % 2 ** t.z;
          const base = staticFile(demPath(t.z, wx, y));
          let n = 0;
          const coba = () => {
            n++;
            const img = new Image();
            img.onload = () => {
              ctx.drawImage(img, (x - t.tx0) * 256, (y - t.ty0) * 256);
              ok();
            };
            img.onerror = () => {
              if (n < 3) setTimeout(coba, 200 * n);
              else {
                // fallback Terrarium elevasi 0 m (R=128, G=0, B=0) bila 1 ubin gagal unduh → render tidak crash
                ctx.fillStyle = "rgb(128,0,0)";
                ctx.fillRect((x - t.tx0) * 256, (y - t.ty0) * 256, 256, 256);
                ok();
              }
            };
            img.src = n === 1 ? base : `${base}${base.includes("?") ? "&" : "?"}r=${n}`;
          };
          coba();
        }),
      );
  return Promise.all(jobs).then(() => ({ z: t.z, tx0: t.tx0, ty0: t.ty0, w: cv.width, h: cv.height, px: ctx.getImageData(0, 0, cv.width, cv.height).data }));
};

/** proyeksi lokal ekuirektangular kotak lon/lat: sisi terpanjang = `ukuran` satuan; x timur, −z utara */
export const projBox = (box: Box, ukuran: number) => {
  const lat0 = (box.y0 + box.y1) / 2;
  const lon0 = (box.x0 + box.x1) / 2;
  const cl = Math.cos((lat0 * Math.PI) / 180);
  const k = ukuran / Math.max((box.x1 - box.x0) * cl, box.y1 - box.y0);
  const P = (lon: number, lat: number): [number, number] => [(lon - lon0) * cl * k, -(lat - lat0) * k];
  return { P, k, cl, lon0, lat0, W: (box.x1 - box.x0) * cl * k, H: (box.y1 - box.y0) * k };
};

export type MedanData = {
  geo: THREE.BufferGeometry;
  W: number;
  H: number;
  bioma: BiomaMedan;
  /** tinggi permukaan (satuan dunia) di titik lon/lat */
  tinggi: (lon: number, lat: number) => number;
  P: (lon: number, lat: number) => [number, number];
  /** kebalikan P (satuan dunia → lon/lat), untuk daratan/laut di luar kotak medan */
  inv: (x: number, z: number) => [number, number];
};

/** bangun medan sekali (geometri + warna bioma nyata + transisi tepi mulus ke cakrawala); `siang` = citra satelit */
export const bangunMedan = (box: Box, dem: DemBox, negara: Negara[], siang: HTMLImageElement | null, ukuran = 8, lebihkan = 1, bioma: BiomaMedan = "gurun"): MedanData => {
  const palAtmo = ATMO_BIOMA_MEDAN[bioma] ?? ATMO_BIOMA_MEDAN.gurun;
  const rampBioma = RAMP_BIOMA_MEDAN[bioma] ?? RAMP_BIOMA_MEDAN.gurun;
  const { P, k, cl, lon0, lat0, W, H } = projBox(box, ukuran);
  const inv = (x: number, z: number): [number, number] => [lon0 + x / (cl * k), lat0 - z / k];
  // topeng daratan dari poligon negara (Natural Earth) — ketinggian ≤ 0 di darat (cekungan) tetap darat
  const MW = 1024;
  const MH = Math.max(64, Math.round((MW * H) / W));
  const mc = document.createElement("canvas");
  mc.width = MW;
  mc.height = MH;
  const mx = mc.getContext("2d", { willReadFrequently: true })!;
  mx.fillStyle = "#000";
  mx.fillRect(0, 0, MW, MH);
  mx.fillStyle = "#fff";
  mx.filter = "blur(1.5px)";
  const toPx = (lon: number, lat: number): [number, number] => [((lon - box.x0) / (box.x1 - box.x0)) * MW, ((box.y1 - lat) / (box.y1 - box.y0)) * MH];
  for (const n of negara) {
    const b = bboxOf(n.g);
    if (b.x1 < box.x0 - 1 || b.x0 > box.x1 + 1 || b.y1 < box.y0 - 1 || b.y0 > box.y1 + 1) continue;
    mx.beginPath();
    for (const poly of n.g)
      for (const ring of poly)
        ring.forEach(([lon, lat], i) => {
          const [x, y] = toPx(lon, lat);
          if (i === 0) mx.moveTo(x, y);
          else mx.lineTo(x, y);
        });
    mx.fill("evenodd");
  }
  const mask = mx.getImageData(0, 0, MW, MH).data;
  /** fraksi daratan 0..1 (bilinear, tepi pantai halus) */
  const landF = (lon: number, lat: number) => {
    const [fx, fy] = toPx(lon, lat);
    const x0 = Math.max(0, Math.min(MW - 2, Math.floor(fx)));
    const y0 = Math.max(0, Math.min(MH - 2, Math.floor(fy)));
    const dx = Math.min(1, Math.max(0, fx - x0));
    const dy = Math.min(1, Math.max(0, fy - y0));
    const g = (x: number, y: number) => mask[(y * MW + x) * 4] / 255;
    return (g(x0, y0) * (1 - dx) + g(x0 + 1, y0) * dx) * (1 - dy) + (g(x0, y0 + 1) * (1 - dx) + g(x0 + 1, y0 + 1) * dx) * dy;
  };
  // citra satelit (warna dasar berskala besar)
  const satAt = siang ? satSampler(siang, box) : null;
  // ketinggian asli (meter), bilinear
  const elev = (lon: number, lat: number) => {
    const fx = (lon2tx(lon, dem.z) - dem.tx0) * 256;
    const fy = (lat2ty(lat, dem.z) - dem.ty0) * 256;
    const x0 = Math.max(0, Math.min(dem.w - 2, Math.floor(fx)));
    const y0 = Math.max(0, Math.min(dem.h - 2, Math.floor(fy)));
    const dx = Math.min(1, Math.max(0, fx - x0));
    const dy = Math.min(1, Math.max(0, fy - y0));
    const e = (x: number, y: number) => {
      const i = (y * dem.w + x) * 4;
      return dem.px[i] * 256 + dem.px[i + 1] + dem.px[i + 2] / 256 - 32768;
    };
    return (e(x0, y0) * (1 - dx) + e(x0 + 1, y0) * dx) * (1 - dy) + (e(x0, y0 + 1) * (1 - dx) + e(x0 + 1, y0 + 1) * dx) * dy;
  };
  const SX = W >= H ? 480 : Math.round((480 * W) / H);
  const SZ = W >= H ? Math.round((480 * H) / W) : 480;
  const plane = new THREE.PlaneGeometry(W, H, SX, SZ);
  plane.rotateX(-Math.PI / 2);
  const pos = plane.attributes.position as THREE.BufferAttribute;
  const n = pos.count;
  const meters = new Float32Array(n);
  const lf = new Float32Array(n);
  let maxM = 1;
  for (let i = 0; i < n; i++) {
    const [lon, lat] = inv(pos.getX(i), pos.getZ(i));
    lf[i] = landF(lon, lat);
    meters[i] = elev(lon, lat);
    if (lf[i] > 0.5) maxM = Math.max(maxM, meters[i]);
  }
  // haluskan ketinggian 2× (kernel 3×3) agar dataran tidak bergelombang dari piksel data yang kasar
  {
    const tmp = new Float32Array(n);
    for (let pass = 0; pass < 2; pass++) {
      for (let iz = 0; iz <= SZ; iz++)
        for (let ix = 0; ix <= SX; ix++) {
          let sum = 0;
          let wsum = 0;
          for (let dz = -1; dz <= 1; dz++)
            for (let dx = -1; dx <= 1; dx++) {
              const jx = Math.min(SX, Math.max(0, ix + dx));
              const jz = Math.min(SZ, Math.max(0, iz + dz));
              const w = dx === 0 && dz === 0 ? 4 : dx === 0 || dz === 0 ? 2 : 1;
              sum += meters[jz * (SX + 1) + jx] * w;
              wsum += w;
            }
          tmp[iz * (SX + 1) + ix] = sum / wsum;
        }
      meters.set(tmp);
    }
  }
  const ss = (a: number, b: number, x: number) => {
    const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };
  // skala tegak dilebihkan secukupnya agar relief terbaca dari udara (puncak tertinggi ≈ 4,5 % lebar)
  const vs = ((0.045 * Math.max(W, H)) / ((maxM * k) / 111000)) * (k / 111000) * lebihkan;
  const hs = new Float32Array(n);
  const edgeW = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    // pelandaian halus di 18 % perimeter terluar agar menyatu 100 % tanpa garis potongan kotak dengan bidang `sekitar`!
    const fx = Math.max(0, Math.min(1, (1 - Math.abs(x) / (W * 0.5)) / 0.18));
    const fz = Math.max(0, Math.min(1, (1 - Math.abs(z) / (H * 0.5)) / 0.18));
    const ew = ss(0, 1, Math.min(fx, fz));
    edgeW[i] = ew;
    const m = meters[i];
    // pisahkan jarak vertikal daratan datar (≥ +0,018) & dasar laut (≤ -0,025) terhadap bidang air (-0,004) agar bebas z-fighting
    const darat = 0.018 + Math.max(0, m) * vs * (0.1 + 0.9 * ew);
    const laut = Math.max(-0.08, Math.min(-0.025, Math.min(m, -20) * vs * 0.08));
    const baseY = laut + (darat - laut) * ss(0.3, 0.7, lf[i]);
    // di garis tepi paling luar (ew → 0), landai tepat menyentuh bidang `sekitar` (-0,028) sehingga tepi kotak 100 % hilang!
    hs[i] = -0.028 + (baseY + 0.028) * (0.08 + 0.92 * ew);
    pos.setY(i, hs[i]);
  }
  plane.computeVertexNormals();
  const norm = plane.attributes.normal as THREE.BufferAttribute;
  // kelengkungan (lembah gelap, punggung terang) + kemiringan lereng → relief tajam bebas putih polos!
  const at = (ix: number, iz: number) => hs[Math.min(SZ, Math.max(0, iz)) * (SX + 1) + Math.min(SX, Math.max(0, ix))];
  const col = new Float32Array(n * 3);
  const c = new THREE.Color();
  const s = new THREE.Color();
  const tintSekitar = new THREE.Color(palAtmo.sekitarTint);
  const granitEs = new THREE.Color("#2a4a6e");
  const lembahEs = new THREE.Color("#5a97c4");
  const saljuBiru = new THREE.Color("#b4daf2");
  for (let iz = 0; iz <= SZ; iz++)
    for (let ix = 0; ix <= SX; ix++) {
      const i = iz * (SX + 1) + ix;
      const [lon, lat] = inv(pos.getX(i), pos.getZ(i));
      rampWarna(rampBioma, Math.max(0, meters[i]), c);
      const satCol = satAt ? satAt(lon, lat, s) : null;
      const lap = (at(ix - 2, iz) + at(ix + 2, iz) + at(ix, iz - 2) + at(ix, iz + 2)) / 4 - hs[i];
      if (bioma === "es") {
        // bioma kutub/es realistis (anti-putih polos!): lereng terjal = granit biru-gelap, cekungan = biru gletser, punggung = salju es tajam
        const ny = Math.max(0, Math.min(1, norm.getY(i)));
        const tebing = ss(0.975, 0.76, ny);
        const hNorm = Math.max(0, Math.min(1, meters[i] / 2600));
        const gelombangEs = 0.5 + 0.5 * Math.sin(lon * 2.4 + lat * 3.1) * Math.cos(lon * 1.7 - lat * 2.6);
        c.copy(saljuBiru).lerp(lembahEs, 0.28 + 0.25 * (1 - hNorm) + 0.14 * gelombangEs);
        c.lerp(granitEs, tebing * 0.85);
        c.multiplyScalar(Math.min(1.12, Math.max(0.62, 1 - lap * 210)));
      } else {
        // campur warna citra satelit asli NASA sesuai bioma (mis. hijau lembah / pasir gurun)
        if (satCol) c.lerp(satCol.clone().multiplyScalar(1.12), palAtmo.satBlend);
        c.multiplyScalar(Math.min(1.16, Math.max(0.7, 1 - lap * 135)));
      }
      c.lerp(warnaLaut(meters[i], s, bioma), 1 - ss(0.4, 0.6, lf[i]));
      // di tepi terluar (ew < 1), serasikan warna ke bidang `sekitar` agar tidak ada jahitan warna persegi!
      if (edgeW[i] < 1) {
        const refSekitar = satCol ? satCol.clone().multiply(tintSekitar) : new THREE.Color(palAtmo.lautSedang);
        c.lerp(refSekitar, (1 - edgeW[i]) * 0.88);
      }
      col[i * 3] = Math.min(1, c.r);
      col[i * 3 + 1] = Math.min(1, c.g);
      col[i * 3 + 2] = Math.min(1, c.b);
    }
  plane.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const tinggi = (lon: number, lat: number) => {
    const [x, z] = P(lon, lat);
    const ix = Math.round(((x + W / 2) / W) * SX);
    const iz = Math.round(((z + H / 2) / H) * SZ);
    return Math.max(0, at(ix, iz));
  };
  return { geo: plane, W, H, bioma, tinggi, P, inv };
};

/** medan bioma alam nyata + permukaan laut penuh sampai cakrawala (0 tepi kotak persegi!) */
export const MedanEmas: React.FC<{ data: MedanData; siang?: THREE.Texture | null }> = ({ data, siang = null }) => {
  const pal = ATMO_BIOMA_MEDAN[data.bioma] ?? ATMO_BIOMA_MEDAN.gurun;
  const S = Math.max(data.W, data.H) * 14;
  const bump = useMemo(() => texReliefDetail(data.bioma === "es" ? 16 : 12), [data.bioma]);
  const mats = useMemo(
    () => ({
      medan: new THREE.MeshStandardMaterial({
        vertexColors: true,
        bumpMap: bump,
        bumpScale: data.bioma === "es" ? 0.08 : 0.05,
        roughness: data.bioma === "es" ? 0.82 : 0.9,
        metalness: 0.02,
      }),
      air: new THREE.MeshStandardMaterial({
        color: pal.airWarna,
        emissive: pal.airEmissive,
        emissiveIntensity: 0.52,
        roughness: 0.58,
        metalness: 0.04,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
        normalMap: riakTex(),
        normalScale: new THREE.Vector2(0.16, 0.16),
      }),
      sekitar: siang
        ? new THREE.MeshStandardMaterial({
            map: siang,
            color: data.bioma === "es" ? "#8fb9db" : pal.sekitarTint,
            roughness: 0.92,
            metalness: 0.0,
          })
        : new THREE.MeshStandardMaterial({ color: pal.lautSedang, roughness: 0.95, metalness: 0 }),
    }),
    [siang, pal, data.bioma, bump],
  );
  // DARATAN & LAUT PENUH SAMPAI CAKRAWALA (14× luas medan, menyatu tanpa garis potongan kotak maupun grid biru!)
  const sekitar = useMemo(() => {
    const g = new THREE.PlaneGeometry(S, S, 96, 96);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const [lon, lat] = data.inv(pos.getX(i), pos.getZ(i));
      uv.setXY(i, ((((lon + 180) % 360) + 360) % 360) / 360, (Math.max(-89.9, Math.min(89.9, lat)) + 90) / 180);
    }
    uv.needsUpdate = true;
    return g;
  }, [data, S]);
  return (
    <group>
      <mesh geometry={sekitar} material={mats.sekitar} position={[0, -0.028, 0]} />
      <mesh geometry={data.geo} material={mats.medan} />
      {/* permukaan air penuh sampai cakrawala (BUKAN kotak 1,02× yang memotong layar!) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.004, 0]} material={mats.air} renderOrder={2}>
        <planeGeometry args={[S, S]} />
      </mesh>
    </group>
  );
};

/** data peta + ketinggian + citra untuk medan bioma nyata, dalam SATU delayRender */
export const useMedan = (box: Box, opts: { ukuran?: number; zoomMaks?: number; lebihkan?: number; bioma?: BiomaMedan } = {}) => {
  const [st, setSt] = useState<MedanData | null>(null);
  const [h] = useState(() => delayRender("memuat medan berelief", { timeoutInMilliseconds: 120000 }));
  useEffect(() => {
    const img = new Promise<HTMLImageElement | null>((ok) => {
      const im = new Image();
      im.onload = () => ok(im);
      im.onerror = () => ok(null);
      im.src = staticFile(BUMI_FILES.siang);
    });
    Promise.all([load("negara-10m") as Promise<Negara[]>, loadDemBox(box, opts.zoomMaks ?? 10), img])
      .then(([neg, dem, im]) => {
        setSt(bangunMedan(box, dem, neg, im, opts.ukuran ?? 8, opts.lebihkan ?? 1, opts.bioma ?? "gurun"));
        continueRender(h);
      })
      .catch((e) => cancelRender(e));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return st;
};

// ------------------------------------------------------------------ rute bercahaya + penanda
const VERT_RUTE = `
  attribute float aU; varying float vU; varying vec3 vNv;
  void main(){ vU = aU; vNv = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG_RUTE = `
  uniform vec3 uColor; uniform float uReveal; uniform float uHead; uniform float uIntensity; uniform float uTepi;
  varying float vU; varying vec3 vNv;
  void main(){
    if (vU > uReveal) discard;
    // terang di tengah tabung, memudar ke tepi (bulat, bukan dua garis)
    float core = pow(abs(normalize(vNv).z), uTepi);
    float pulse = exp(-pow((vU - uHead) * 26.0, 2.0)) * 3.5 + exp(-pow((vU - uHead + 0.5) * 26.0, 2.0)) * 2.0;
    float tip = smoothstep(uReveal - 0.04, uReveal, vU) * 2.0;
    vec3 c = uColor * (0.9 + pulse + tip) * core * uIntensity;
    gl_FragColor = vec4(c, 1.0);
  }`;

/** rute bercahaya di atas medan: `pts` dunia (x,y,z), `reveal` 0..1 panjang tergambar, `head` posisi denyut 0..1 */
export const RuteMenyala: React.FC<{ pts: THREE.Vector3[]; color?: string; width?: number; reveal: number; head: number; intensity?: number }> = ({
  pts,
  color = "#ffb347",
  width = 0.035,
  reveal,
  head,
  intensity = 1.6,
}) => {
  const { geo, mat, glow } = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
    const N = 400;
    const g = new THREE.TubeGeometry(curve, N, width, 10, false);
    // u sepanjang rute untuk setiap verteks (TubeGeometry: (radial+1) verteks per irisan)
    const per = 11;
    const us = new Float32Array(g.attributes.position.count);
    for (let i = 0; i < us.length; i++) us[i] = Math.floor(i / per) / N;
    g.setAttribute("aU", new THREE.BufferAttribute(us, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) }, uReveal: { value: 0 }, uHead: { value: 0 }, uIntensity: { value: intensity }, uTepi: { value: 1.2 } },
      vertexShader: VERT_RUTE,
      fragmentShader: FRAG_RUTE,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const gl2 = new THREE.TubeGeometry(curve, N, width * 4, 10, false);
    gl2.setAttribute("aU", new THREE.BufferAttribute(us.slice(0, gl2.attributes.position.count), 1));
    const mg = m.clone();
    mg.uniforms.uIntensity = { value: intensity * 0.16 };
    mg.uniforms.uTepi = { value: 3.0 };
    mg.depthTest = false;
    return { geo: g, mat: m, glow: { geo: gl2, mat: mg } };
  }, [pts, color, width, intensity]);
  mat.uniforms.uReveal.value = reveal;
  mat.uniforms.uHead.value = head;
  glow.mat.uniforms.uReveal.value = reveal;
  glow.mat.uniforms.uHead.value = head;
  return (
    <group>
      <mesh geometry={glow.geo} material={glow.mat} renderOrder={6} />
      <mesh geometry={geo} material={mat} renderOrder={7} />
    </group>
  );
};

const VERT_BERKAS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG_BERKAS = `uniform vec3 uColor; uniform float uK; varying vec2 vUv;
  void main(){ float a = pow(1.0 - vUv.y, 2.2) * uK; gl_FragColor = vec4(uColor * a * 0.75, 1.0); }`;
/** berkas cahaya tegak + cincin denyut di dasar (penanda lokasi) */
export const BerkasCahaya: React.FC<{ at: THREE.Vector3; tinggi: number; color?: string; k: number; t: number; size?: number }> = ({ at, tinggi, color = "#ffd27a", k, t, size = 0.05 }) => {
  const mats = useMemo(() => {
    const beam = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) }, uK: { value: 0 } },
      vertexShader: VERT_BERKAS,
      fragmentShader: FRAG_BERKAS,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const glow = new THREE.SpriteMaterial({ map: glowTex(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    return { beam, ring, glow };
  }, [color]);
  mats.beam.uniforms.uK.value = k;
  const ph = (t * 0.8) % 1;
  // muncul dari nol & hilang ke nol (tanpa lompatan saat denyut berulang)
  mats.ring.opacity = k * Math.sin(Math.PI * ph) * (1 - ph) * 1.6;
  mats.glow.opacity = k * 0.7;
  const h = tinggi * Math.min(1, k * 1.4);
  return (
    <group position={at}>
      <mesh material={mats.beam} position={[0, h / 2, 0]} renderOrder={8}>
        <cylinderGeometry args={[size * 0.12, size * 0.3, h, 24, 1, true]} />
      </mesh>
      <mesh material={mats.ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 0]} scale={0.6 + ph * 3.2} renderOrder={8}>
        <ringGeometry args={[size * 0.9, size * 1.15, 48]} />
      </mesh>
      <sprite material={mats.glow} position={[0, 0.01, 0]} scale={[size * 4, size * 4, size * 4]} renderOrder={9} />
    </group>
  );
};

// ------------------------------------------------------------------ label lokasi (teks di dalam adegan 3D, studio Geografi)
const labelCache = new Map<string, THREE.CanvasTexture>();
const labelTex = (nama: string, sub: string, accent: string) => {
  const key = `${nama}|${sub}|${accent}`;
  const hit = labelCache.get(key);
  if (hit) return hit;
  const cv = document.createElement("canvas");
  cv.width = 1024;
  cv.height = 256;
  const c = cv.getContext("2d")!;
  c.clearRect(0, 0, 1024, 256);
  c.shadowColor = "rgba(0,0,0,0.75)";
  c.shadowBlur = 18;
  c.fillStyle = "#ffffff";
  c.font = `800 78px "Plus Jakarta Sans", Inter, Arial`;
  c.textBaseline = "alphabetic";
  c.fillText(nama, 40, 120);
  c.fillStyle = accent;
  c.font = `600 40px "JetBrains Mono", "Plus Jakarta Sans", monospace`;
  c.fillText(sub, 44, 182);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  labelCache.set(key, t);
  return t;
};
/** nama tempat + koordinat yang menempel di titik 3D (ukuran tetap di layar) */
export const LabelLokasi: React.FC<{ at: THREE.Vector3; nama: string; sub: string; accent?: string; k: number; tinggiPx?: number }> = ({ at, nama, sub, accent = "#ffb347", k, tinggiPx = 120 }) => {
  const size = useThree((s) => s.size);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const mat = useMemo(() => new THREE.SpriteMaterial({ map: labelTex(nama, sub, accent), transparent: true, depthWrite: false, depthTest: false, sizeAttenuation: false }), [nama, sub, accent]);
  mat.opacity = k;
  // sprite tanpa atenuasi: tinggi di layar (NDC) = skala × proyeksi[5]
  const p5 = camera.projectionMatrix.elements[5] || 1;
  const p0 = camera.projectionMatrix.elements[0] || 1;
  const sy = (2 * tinggiPx) / size.height / p5;
  const sx = (2 * tinggiPx * 4) / size.width / p0;
  return <sprite material={mat} position={at} center={new THREE.Vector2(-0.1, 0.3)} scale={[sx, sy, 1]} renderOrder={30} />;
};

// ------------------------------------------------------------------ pengganti templat lama (Geografi v2, 2026-12-17)
type NegaraG = { a3: string; n: string; g: number[][][][]; id?: string; lx?: number; ly?: number };
// 2026-12-22 (Gelombang 0B): Matahari lebih ke depan agar negara di sisi timur globe terbaca; dulu ±1/3 bola hitam pekat di Look A dan
// storyboard globe (Indonesia, Australia, Jakarta–Tokyo) ditolak "layar kosong"
const MATAHARI_GLOBE = new THREE.Vector3(-0.66, 0.34, 0.67).normalize();

/** lapisan sorot di atas globe foto: negara disorot (emas), warna data, batas negara tipis */
const sorotTexCache = new Map<string, THREE.CanvasTexture>();
const sorotTex = (negara: NegaraG[], sorot: NegaraG[], accent: string, warna?: Record<string, string>, warnaSorot?: Record<string, string>) => {
  const key = `v2-bersih|${accent}|${sorot.map((x) => x.a3 + x.n).join(",")}|${warna ? JSON.stringify(warna) : ""}|${warnaSorot ? JSON.stringify(warnaSorot) : ""}|${negara.length}`;
  const hit = sorotTexCache.get(key);
  if (hit) return hit;
  const W = 4096;
  const H = 2048;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d")!;
  const X = (lon: number) => ((lon + 180) / 360) * W;
  const Y = (lat: number) => ((90 - lat) / 180) * H;
  const path = (x: NegaraG) => {
    ctx.beginPath();
    for (const poly of x.g)
      for (const ring of poly)
        ring.forEach(([lon, lat], i) => {
          if (i === 0 || Math.abs(lon - ring[i - 1][0]) > 180) ctx.moveTo(X(lon), Y(lat));
          else ctx.lineTo(X(lon), Y(lat));
        });
  };
  const hi = new Set(sorot.map((x) => x.a3 + x.n));
  for (const x of negara) {
    path(x);
    const isi = warna?.[x.a3];
    const isHi = hi.has(x.a3 + x.n);
    if (isi) {
      ctx.globalAlpha = 0.64;
      ctx.fillStyle = isi;
      ctx.fill("evenodd");
      ctx.globalAlpha = 1;
    } else if (!isHi) {
      // Opsi 1A (pemilik 2026-12-21): garis batas negara latar sangat gelap tipis transparan (menyatu dengan peta, 0 garis putih!)
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "rgba(8,20,38,0.24)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
  for (const x of negara.filter((n) => hi.has(n.a3 + n.n))) {
    const wn = warnaSorot?.[x.a3] ?? accent;
    path(x);
    // GARIS_PUTIH_NEGARA = false: negara disorot warna padat bersih + pendar lembut sewarna, 0 garis putih!
    ctx.shadowColor = wn;
    ctx.shadowBlur = 10;
    ctx.globalAlpha = 0.68;
    ctx.fillStyle = wn;
    ctx.fill("evenodd");
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  sorotTexCache.set(key, t);
  return t;
};

/** GLOBE FOTO SATELIT pengganti GlobeNegara (props sama): Bumi nyata + lapisan sorot/data + pin bercahaya */
export const GlobeFoto: React.FC<{
  negara: NegaraG[];
  sorot: NegaraG[];
  fokus: { lon: number; lat: number } | null;
  putar: number;
  titik?: { lon: number; lat: number }[];
  accent: string;
  radius?: number;
  warna?: Record<string, string>;
  angkat?: number;
  /** Geografi v2.1: warna tiap negara disorot + label (bendera + nama) */
  warnaSorot?: Record<string, string>;
  label?: boolean;
  /** label tambahan (mis. kelompok data) di lon/lat */
  labelEkstra?: { lon: number; lat: number; nama: string; warna: string; a3?: string | null }[];
  /** 0..1 munculnya label & titik */
  muncul?: number;
  /** titik (lon/lat) yang WAJIB utuh di layar — pemeriksa "terpotong" di globe besar (pemilik 2026-12-17) */
  periksa?: { lon: number; lat: number }[];
  /** false = isi warna + nama (kerajaan lama, kelompok) */
  bendera?: boolean;
  /** pengawas negara utuh & di tengah (mati saat kamera sengaja menukik) */
  jaga?: boolean;
  children?: React.ReactNode;
}> = ({ negara, sorot, fokus, putar, titik = [], accent, radius = 2, warna, angkat = 0.12, warnaSorot, label = true, labelEkstra = [], muncul = 1, periksa, bendera = true, jaga = true, children }) => {
  const maju = useKemajuan(0.1);
  const berbendera = useMemo(() => (bendera ? sorot.filter((x) => punyaBendera(x.a3)) : []), [sorot, bendera]);
  const polos = useMemo(() => (berbendera.length ? sorot.filter((x) => !berbendera.includes(x)) : sorot), [sorot, berbendera]);
  const tex = useBumiTex();
  const t = useCurrentFrameSec();
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const { dur: durAdegan, id: idAdegan = "?" } = useSutradara();
  const over = useMemo(() => new THREE.MeshBasicMaterial({ map: sorotTex(berbendera.length ? negara.filter((x) => !berbendera.includes(x)) : negara, polos, accent, warna, warnaSorot), transparent: true, depthWrite: false, toneMapped: true }), [negara, polos, berbendera, accent, warna, warnaSorot]);
  const pin = useMemo(() => new THREE.MeshBasicMaterial({ color: "#fff4d6" }), []);
  const glow = useMemo(() => new THREE.SpriteMaterial({ map: glowTex(), color: accent, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }), [accent]);
  // rumus rotasi sama dengan GlobeNegara lama (adegan lama tetap membidik tempat yang sama)
  const v = fokus ? lonLatVec(fokus.lon, 0) : new THREE.Vector3(0, 0, 1);
  const yaw = -Math.atan2(v.x, v.z) + putar;
  const tilt = fokus ? (fokus.lat * Math.PI) / 180 - angkat : 0.25;
  const rot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), tilt).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw));
  if (!tex) return null;
  void pin;
  void glow;
  // negara/rute di belahan depan globe besar wajib utuh di layar (x 2–98 %, y 3–97 %)
  if (periksa && periksa.length && t > 0.25 && t < durAdegan - 0.02) {
    camera.updateMatrixWorld(true);
    const q = new THREE.Vector3();
    const langkah = Math.max(1, Math.floor(periksa.length / 300));
    for (let i = 0; i < periksa.length; i += langkah) {
      const p = periksa[i];
      q.copy(lonLatVec(p.lon, p.lat, radius)).applyQuaternion(rot);
      if (q.clone().sub(camera.position).dot(q) > 0) continue; // sisi belakang bola (tidak terlihat)
      q.project(camera);
      const sx = (q.x + 1) / 2;
      const sy = (1 - q.y) / 2;
      if (sx < 0.02 || sx > 0.98 || sy < 0.03 || sy > 0.97) {
        qaSekali(`globe-potong:${idAdegan}`, `adegan "${idAdegan}": negara/rute di globe terpotong tepi layar di detik ${t.toFixed(2)} — pakai andalan peta atau ubah fokus`);
        break;
      }
    }
  }
  // hanya titik/label di belahan yang menghadap kamera (+z) yang tampil
  const hadap = (lon: number, lat: number) => {
    const z = lonLatVec(lon, lat, 1).applyQuaternion(rot).z;
    return Math.min(1, Math.max(0, (z - 0.12) / 0.2));
  };
  return (
    <BumiNyata tex={tex} fokus={fokus ?? { lon: 0, lat: 0 }} rot={rot} sun={MATAHARI_GLOBE} radius={radius} awanGeser={t * 0.0015}>
      <mesh material={over} renderOrder={5}>
        <sphereGeometry args={[radius * 1.0035, 160, 112]} />
      </mesh>
      {berbendera.length ? <BenderaBola xs={berbendera.map((x) => ({ x: x as never, warna: accent }))} R={radius} bendera={maju.bendera} tepi={maju.tepi} jaga={jaga} /> : null}
      {titik.map((p, i) => (
        <TitikPin key={i} at={lonLatVec(p.lon, p.lat, radius * 1.01)} k={hadap(p.lon, p.lat) * muncul} t={t + i * 0.3} px={22} />
      ))}
      {label
        ? polos.map((x, i) => {
            const c = tengahNegara(x.g);
            return <LabelNegara key={`l${i}`} at={lonLatVec(c.lon, c.lat, radius * 1.02)} nama={x.id ?? x.n} warna={warnaSorot?.[x.a3] ?? accent} a3={x.a3} k={hadap(c.lon, c.lat) * muncul} />;
          })
        : null}
      {labelEkstra.map((x, i) => (
        <LabelNegara key={`e${i}`} at={lonLatVec(x.lon, x.lat, radius * 1.02)} nama={x.nama} warna={x.warna} a3={x.a3 ?? null} k={hadap(x.lon, x.lat) * muncul} />
      ))}
      {children}
    </BumiNyata>
  );
};

/** detik dari frame Remotion (tanpa memakai stage.tsx agar tidak ada impor melingkar) */
const useCurrentFrameSec = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return f / fps;
};

/** PETA DUNIA FOTO SATELIT pengganti PetaDunia (props sama): citra Bumi berelief + negara disorot 3D 2-nada bersih (0 garis putih) */
export const PetaSatelit: React.FC<{ negara: NegaraG[]; sorot: NegaraG[]; naik: number; accent: string; proj?: Proj; mercator?: boolean; warnaSorot?: Record<string, string>; label?: boolean; kecualiBatas?: NegaraG[]; /** false = keping warna + nama (kerajaan lama) */ bendera?: boolean }> = ({
  negara,
  sorot,
  naik,
  accent,
  proj = worldProj,
  mercator = false,
  warnaSorot,
  label = true,
  kecualiBatas,
  bendera = true,
}) => {
  const maju = useKemajuan(0.45);
  const tex = useBumiTex();
  const warnaPeta = temaById(useSutradara().rencana?.tema)?.peta ?? "#f4f0e8";
  const peta = useMemo(() => {
    if (!tex) return null;
    if (!mercator) return { map: tex.siang, bump: tex.relief, w: 360, h: 180, cy: 0 };
    return { ...mercatorTex(tex.siang.image as HTMLImageElement, tex.relief.image as HTMLImageElement), w: 360 };
  }, [tex, mercator]);
  const set = new Set(sorot.map((x) => x.a3 + x.n));
  const exclKey = (kecualiBatas ?? []).map((x) => x.a3 + x.n).join(",");
  const K = proj(1, 0)[0];
  if (peta) {
    bungkus(peta.map as THREE.Texture, mercator);
    bungkus(peta.bump as THREE.Texture, mercator);
  }
  const mats = useMemo(
    () => ({
      peta: peta ? teksturLaut(new THREE.MeshStandardMaterial({ map: peta.map, bumpMap: peta.bump, bumpScale: 1.0, roughness: 0.92, metalness: 0, color: warnaPeta }), { skala: 6, cerah: 0.8 }) : null,
      // Opsi 1A (pemilik 2026-12-21): garis batas latar gelap tipis transparan (menyatu dengan peta satelit, 0 garis putih!)
      batas: new THREE.LineBasicMaterial({ color: "#081726", transparent: true, opacity: 0.22, depthWrite: false }),
      // Atlas 3D Premium (2026-12-21): keping negara 3D padat 2-nada (atas cerah bersih, sisi samping ~38% lebih gelap), 0 garis putih!
      hi: bahanNegara3D(accent, { emissive: 0.26, roughness: 0.4 }),
      hiPer: Object.fromEntries(Object.entries(warnaSorot ?? {}).map(([a3, w]) => [a3, bahanNegara3D(w, { emissive: 0.26, roughness: 0.4 })])) as Record<string, [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial]>,
    }),
    [peta, accent, warnaSorot, warnaPeta],
  );
  const borders = useMemo(() => {
    const excl = new Set([...sorot, ...(kecualiBatas ?? [])].map((x) => x.a3 + x.n));
    return borderGeo(negara.filter((x) => !excl.has(x.a3 + x.n)).map((x) => x.g), proj, 0.008);
  }, [negara, sorot, exclKey, proj]); // eslint-disable-line react-hooks/exhaustive-deps
  const hi = useMemo(() => negara.filter((x) => set.has(x.a3 + x.n)).map((x) => ({ x, fill: extrude(shapesOf(poligonUtuh(x), proj), 0.07) })), [negara, sorot, proj]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!peta || !mats.peta) return null;
  return (
    <group>
      {/* peta TANPA TEPI (pemilik 2026-12-17 "tidak ada area kosong"): 3×3 salinan — kiri/kanan berulang (bumi bulat),
          atas/bawah dicerminkan (Sutradara menjaga kamera tidak melewati kutub) — kamera Sutradara boleh melihat jauh tanpa tepi peta/angkasa kosong */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.004, -peta.cy * K]} material={mats.peta} geometry={petaLuas(peta.w * K, peta.h * K)} receiveShadow />
      <lineSegments geometry={borders} material={mats.batas} />
      {hi.map((h, i) => bendera && punyaBendera(h.x.a3) ? (
        <NegaraBendera key={`b${i}`} x={h.x as never} geo={h.fill} P={proj} tinggi={0.022} skalaGeo={Math.max(0.02, 0.31 * Math.min(1, naik))} naik={Math.min(1, Math.max(0.02, naik))} bendera={maju.bendera} tepi={maju.tepi} />
      ) : (
        <group key={i} scale={[1, Math.max(0.02, naik < 1 ? naik * (1 + 0.35 * Math.sin(Math.PI * naik)) : 1), 1]}>
          <mesh geometry={h.fill} material={mats.hiPer[h.x.a3] ?? mats.hi} castShadow />
        </group>
      ))}
      {label
        ? hi.map((h, i) => {
            const x = h.x;
            if (bendera && punyaBendera(x.a3)) return null;
            const c = tengahNegara(x.g);
            const [px, py] = proj(c.lon, c.lat);
            return <LabelNegara key={`l${i}`} at={[px, 0.06 * naik + 0.02, -py]} nama={x.id ?? x.n} warna={warnaSorot?.[x.a3] ?? accent} a3={x.a3} k={naik} />;
          })
        : null}
    </group>
  );
};

const petaLuasCache = new Map<string, THREE.PlaneGeometry>();
/** bidang peta 3×3 dengan UV −1..2 (tekstur RepeatWrapping kiri-kanan, MirroredRepeat atas-bawah) */
const petaLuas = (w: number, h: number) => {
  const key = `${w.toFixed(4)}x${h.toFixed(4)}`;
  const hit = petaLuasCache.get(key);
  if (hit) return hit;
  const g = new THREE.PlaneGeometry(w * 3, h * 3, 1, 1);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3 - 1, uv.getY(i) * 3 - 1);
  uv.needsUpdate = true;
  petaLuasCache.set(key, g);
  return g;
};
/** kiri-kanan berulang; atas-bawah: peta ekuirektangular = baris kutub diteruskan (seragam putih es), Mercator = dicerminkan */
const bungkus = (t: THREE.Texture | null | undefined, cermin: boolean) => {
  const wt = cermin ? THREE.MirroredRepeatWrapping : THREE.ClampToEdgeWrapping;
  if (!t || (t.wrapS === THREE.RepeatWrapping && t.wrapT === wt)) return;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = wt;
  t.needsUpdate = true;
};

/**
 * citra ekuirektangular → Mercator (lintang ±88°), untuk peta ukuran asli. Sampai 88° (bukan 85° seperti peta web) agar negara
 * dekat kutub (Greenland, Svalbard) tetap bisa utuh di layar 9:16 tanpa melihat tepi peta (pemeriksa nomor 2, 2026-12-17).
 */
const mercCache = new Map<string, { map: THREE.CanvasTexture; bump: THREE.CanvasTexture; h: number; cy: number }>();
const MERC_LAT = 88;
const mercY = (lat: number) => (Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * 180) / Math.PI;
const mercatorTex = (siang: HTMLImageElement, relief: HTMLImageElement) => {
  const hit = mercCache.get("m");
  if (hit) return hit;
  const W = 3072;
  const YM = mercY(MERC_LAT);
  const H = Math.round((W * (2 * YM)) / 360);
  const one = (src: HTMLImageElement) => {
    const cv = document.createElement("canvas");
    cv.width = W;
    cv.height = H;
    const c = cv.getContext("2d")!;
    const SH = src.naturalHeight;
    for (let y = 0; y < H; y++) {
      const my = YM - ((y + 0.5) / H) * 2 * YM;
      const lat = (Math.atan(Math.sinh((my * Math.PI) / 180)) * 180) / Math.PI;
      const sy = ((90 - lat) / 180) * SH;
      c.drawImage(src, 0, Math.max(0, Math.min(SH - 1, Math.floor(sy))), src.naturalWidth, 1, 0, y, W, 1);
    }
    const t = new THREE.CanvasTexture(cv);
    t.anisotropy = 8;
    return t;
  };
  const map = one(siang);
  map.colorSpace = THREE.SRGBColorSpace;
  const out = { map, bump: one(relief), h: 2 * YM, cy: 0 };
  mercCache.set("m", out);
  return out;
};
