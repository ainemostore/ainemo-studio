/**
 * MEDAN ASLI (pemilik 2026-12-22, langkah 3): gunung, lembah, kaldera, pantai, dan palung dibentuk dari DATA KETINGGIAN NYATA tempatnya,
 * jadi Semeru berbeda dari Everest dan Palung Jawa berbeda dari Palung Mariana. Bukan templat: ini alat; adegannya dirancang per naskah.
 *
 *   scene.json : "params": { "andalan": "kustom", "medan": { "lat": -8.108, "lon": 112.922, "lebarKm": 40 } }   ← ubin diunduh otomatis
 *   adegan     : const m = useMedanAsli(params.medan, { lebihkan: 1.6 });
 *                const pose = kameraMedan(m, { lat, lon }, { jarak: 26, az: 30, el: 14 });   // tidak pernah menembus lereng
 *                <MedanAsli data={m} t={t} />                                               // + laut & danau otomatis
 *   m.titik(lat, lon, naikMeter) → posisi dunia (untuk pin, kota, garis);  m.meter(lat, lon) → ketinggian asli dalam meter
 * Satu satuan dunia = lebarKm / ukuran km; tinggi dilebihkan `lebihkan`× (tulis di Catatan visual bila > 2).
 */
import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { cancelRender, continueRender, delayRender, staticFile } from "remotion";
import { Camera, CineCanvas, useSec } from "../../cinematic/stage.tsx";
import { KabutAlam } from "./geo-skala.tsx";
import { useJagaKamera, type ArahanInti } from "../panggung/panggung-inti.tsx";
import { useSutradara } from "../panggung/sutradara.tsx";
import { bahanAir, bahanMedan, NOISE, type BiomaMedanNyata } from "../bahan/bahan-nyata.ts";
import { demPath, kotakAsli, lat2ty, lokasiAsli, lon2tx, satPath, SEKITAR_ASLI, ubinAsli, type LokasiAsli } from "../bumi/geo-core.ts";

type Ubin = ReturnType<typeof ubinAsli>["dekat"];
type Kanvas = { t: Ubin; cv: HTMLCanvasElement; /** ketinggian (meter) per piksel; kosong untuk citra */ m: Float32Array };
const bacaTinggi = (im: HTMLImageElement) => {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 256;
  const c = cv.getContext("2d", { willReadFrequently: true })!;
  c.drawImage(im, 0, 0);
  const p = c.getImageData(0, 0, 256, 256).data;
  const m = new Float32Array(65536);
  for (let i = 0; i < 65536; i++) m[i] = p[i * 4] * 256 + p[i * 4 + 1] + p[i * 4 + 2] / 256 - 32768;
  return m;
};
const cacheGambar = new Map<string, Promise<HTMLImageElement | null>>();
const muatGambar = (path: string) => {
  let p = cacheGambar.get(path);
  if (!p) cacheGambar.set(path, (p = muatSekali(path)));
  return p;
};
const muatSekali = (path: string) =>
  new Promise<HTMLImageElement | null>((ok) => {
    const coba = (n: number) => {
      const im = new Image();
      im.onload = () => ok(im);
      im.onerror = () => (n < 1 ? setTimeout(() => coba(n + 1), 250) : ok(null));
      im.src = `${staticFile(path)}${n ? `?r=${n}` : ""}`;
    };
    coba(0);
  });
/** susun ubin menjadi satu kanvas; ubin yang tidak ada diisi potongan ubin induknya (lebih kasar, tetap asli) */
const susun = async (t: Ubin, path: (z: number, x: number, y: number) => string): Promise<Kanvas> => {
  const cv = document.createElement("canvas");
  cv.width = (t.tx1 - t.tx0 + 1) * 256;
  cv.height = (t.ty1 - t.ty0 + 1) * 256;
  const c = cv.getContext("2d", { willReadFrequently: true })!;
  const tinggi = path === demPath;
  const m = new Float32Array(tinggi ? cv.width * cv.height : 0);
  const jobs: Promise<void>[] = [];
  for (let x = t.tx0; x <= t.tx1; x++)
    for (let y = t.ty0; y <= t.ty1; y++)
      jobs.push(
        (async () => {
          const wx = ((x % 2 ** t.z) + 2 ** t.z) % 2 ** t.z;
          for (let n = 0; n <= 8 && t.z - n >= 3; n++) {
            const im = await muatGambar(path(t.z - n, wx >> n, y >> n));
            if (!im) continue;
            const s = 256 / 2 ** n;
            const [ox, oy] = [(wx % 2 ** n) * s, (y % 2 ** n) * s];
            if (!tinggi) c.drawImage(im, ox, oy, s, s, (x - t.tx0) * 256, (y - t.ty0) * 256, 256, 256);
            else {
              // ketinggian diperhalus sesudah diubah ke meter (warna ubinnya adalah angka, tidak boleh dicampur sebagai gambar)
              const h = bacaTinggi(im);
              const e = (a: number, b: number) => h[Math.min(255, Math.max(0, b)) * 256 + Math.min(255, Math.max(0, a))];
              for (let j = 0; j < 256; j++)
                for (let i = 0; i < 256; i++) {
                  const fx = ox + ((i + 0.5) * s) / 256 - 0.5;
                  const fy = oy + ((j + 0.5) * s) / 256 - 0.5;
                  const [ax, ay] = [Math.floor(fx), Math.floor(fy)];
                  const [q, r] = [fx - ax, fy - ay];
                  m[((y - t.ty0) * 256 + j) * cv.width + (x - t.tx0) * 256 + i] = n === 0 ? h[j * 256 + i] : (e(ax, ay) * (1 - q) + e(ax + 1, ay) * q) * (1 - r) + (e(ax, ay + 1) * (1 - q) + e(ax + 1, ay + 1) * q) * r;
                }
            }
            return;
          }
          throw new Error(`ubin medan asli ${path(t.z, wx, y)} belum diunduh — jalankan storyboard/still dengan internet menyala`);
        })(),
      );
  await Promise.all(jobs);
  return { t, cv, m };
};
/** ketinggian (meter), bilinear */
const sampel = (k: Kanvas) => {
  const [W, H] = [k.cv.width, k.cv.height];
  const e = (x: number, y: number) => k.m[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))];
  return (lon: number, lat: number) => {
    const fx = (lon2tx(lon, k.t.z) - k.t.tx0) * 256 - 0.5;
    const fy = (lat2ty(lat, k.t.z) - k.t.ty0) * 256 - 0.5;
    const [x, y] = [Math.floor(fx), Math.floor(fy)];
    const [u, v] = [fx - x, fy - y];
    return (e(x, y) * (1 - u) + e(x + 1, y) * u) * (1 - v) + (e(x, y + 1) * (1 - u) + e(x + 1, y + 1) * u) * v;
  };
};
/** citra satelit (Web Mercator) dipindah ke bidang lon/lat kotak agar pas dengan medannya */
const citraKotak = (k: Kanvas, b: { x0: number; x1: number; y0: number; y1: number }) => {
  const W = Math.min(2048, k.cv.width);
  const H = W;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const c = cv.getContext("2d")!;
  const px0 = (lon2tx(b.x0, k.t.z) - k.t.tx0) * 256;
  const px1 = (lon2tx(b.x1, k.t.z) - k.t.tx0) * 256;
  const py = (lat: number) => (lat2ty(lat, k.t.z) - k.t.ty0) * 256;
  const N = 64;
  for (let i = 0; i < N; i++) {
    const la0 = b.y1 - ((b.y1 - b.y0) * i) / N;
    const la1 = b.y1 - ((b.y1 - b.y0) * (i + 1)) / N;
    c.drawImage(k.cv, px0, py(la0), px1 - px0, py(la1) - py(la0), 0, (H * i) / N, W, H / N + 0.6);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = 8;
  return tex;
};

export type OpsiMedan = { /** lebar medan dekat dalam satuan dunia */ ukuran?: number; lebihkan?: number; bioma?: BiomaMedanNyata; /** meter; bawaan menurut lintang */ garisSalju?: number; /** false = daratan di bawah 0 m (Laut Mati) tidak digenangi */ laut?: boolean; /** titik di atas danau: airnya diisi mengikuti tepi aslinya */ danau?: { lat: number; lon: number }[]; /** kamera menyelam: dasar laut & air dilihat dari bawah */ bawahAir?: boolean; rinci?: number };
export type DataMedan = {
  lok: LokasiAsli;
  dekat: THREE.BufferGeometry;
  jauh: THREE.BufferGeometry;
  danau: THREE.BufferGeometry[];
  matDekat: THREE.MeshStandardMaterial;
  matJauh: THREE.MeshStandardMaterial;
  matAir: THREE.ShaderMaterial | null;
  matDanau: THREE.ShaderMaterial;
  ukuran: number;
  /** satuan dunia per meter tegak (sudah termasuk `lebihkan`) */
  perMeter: number;
  meter: (lat: number, lon: number) => number;
  /** tinggi permukaan medan di x,z dunia */
  di: (x: number, z: number) => number;
  titik: (lat: number, lon: number, naikMeter?: number) => THREE.Vector3;
  /** kebalikan titik: x,z dunia → [lat, lon] */
  balik: (x: number, z: number) => [number, number];
  puncak: { lat: number; lon: number; m: number };
  dasar: { lat: number; lon: number; m: number };
};
/** garis salju bawaan (meter) menurut lintang: khatulistiwa ±5.000 m, Himalaya ±5.600 m, Alpen ±2.900 m, kutub mendekati 0 */
export const garisSaljuLintang = (lat: number) => {
  const a = Math.abs(lat);
  const T: [number, number][] = [[0, 5000], [15, 5500], [28, 5700], [36, 4400], [46, 2900], [55, 1800], [63, 1100], [70, 400], [78, 0], [90, 0]];
  const i = Math.max(1, T.findIndex((q) => q[0] >= a));
  const [p, q] = [T[i - 1], T[i]];
  return p[1] + ((q[1] - p[1]) * (a - p[0])) / (q[0] - p[0]);
};

const bangun = async (l: LokasiAsli, o: OpsiMedan): Promise<DataMedan> => {
  const u = ubinAsli(l);
  const [kD, kJ, cD, cJ] = await Promise.all([susun(u.dekat, demPath), susun(u.jauh, demPath), u.citra ? susun(u.citra, satPath) : null, u.citraJauh ? susun(u.citraJauh, satPath) : null]);
  const U = o.ukuran ?? 40;
  const b = kotakAsli(l);
  const bJ = kotakAsli(l, SEKITAR_ASLI);
  const perMeter = (U / (l.lebarKm * 1000)) * (o.lebihkan ?? 1.6);
  const satLon = U / (b.x1 - b.x0);
  const satLat = U / (b.y1 - b.y0);
  const keLL = (x: number, z: number): [number, number] => [l.lon + x / satLon, l.lat - z / satLat];
  const keXZ = (lat: number, lon: number): [number, number] => [(lon - l.lon) * satLon, (l.lat - lat) * satLat];
  const eD = sampel(kD);
  const eJ = sampel(kJ);
  const dalam = (x: number, z: number) => Math.min(1, Math.max(0, (U / 2 - Math.max(Math.abs(x), Math.abs(z))) / (U * 0.06)));
  /** ketinggian asli di x,z: rinci di kotak dekat, berpadu halus ke data sekitar di tepinya */
  const mXZ = (x: number, z: number) => {
    const [lon, lat] = keLL(x, z);
    const k = dalam(x, z);
    return k >= 1 ? eD(lon, lat) : k <= 0 ? eJ(lon, lat) : eD(lon, lat) * k + eJ(lon, lat) * (1 - k);
  };
  let puncak = { lat: l.lat, lon: l.lon, m: -1e9 };
  let dasar = { lat: l.lat, lon: l.lon, m: 1e9 };
  const adaLaut = o.laut ?? true;
  // pantai dipisah dari muka air (0) supaya tidak berkedip, sebanding ketinggiannya supaya garis pantai mengikuti data (tidak bertangga)
  const yDari = (m: number) => (adaLaut ? (m > 0 ? Math.max(m * perMeter, Math.min(0.02, m * 0.004)) : Math.min(m * perMeter, Math.max(-0.06, m * 0.01 - 0.012))) : m * perMeter);
  const N = o.rinci ?? 380;
  const M = new Float32Array((N + 1) * (N + 1));
  const kisi = (n: number, lebar: number, h: (x: number, z: number, i: number) => number) => {
    const g = new THREE.PlaneGeometry(lebar, lebar, n, n);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, h(p.getX(i), p.getZ(i), i));
    return g;
  };
  const dekat = kisi(N, U, (x, z, i) => {
    const m = mXZ(x, z);
    M[i] = m;
    const [lon, lat] = keLL(x, z);
    if (m > puncak.m) puncak = { lat, lon, m };
    if (m < dasar.m) dasar = { lat, lon, m };
    return yDari(m);
  });
  // ---------- paku palsu: data dasar laut kadang berisi lonjakan sapuan sonar (jauh lebih terjal dari lereng samudra) → nilai tengah tetangga
  {
    const sel = (l.lebarKm * 1000) / N;
    const p = dekat.attributes.position as THREE.BufferAttribute;
    for (const r of [3, 6, 11]) {
      const asal = M.slice();
      const d = Math.round(r * 0.72);
      for (let cz = 0; cz <= N; cz++)
        for (let cx = 0; cx <= N; cx++) {
          const i = cz * (N + 1) + cx;
          if (asal[i] > -200) continue;
          const tt: number[] = [];
          for (const [ax, az] of [[-r, 0], [r, 0], [0, -r], [0, r], [-d, -d], [d, d], [d, -d], [-d, d]]) tt.push(asal[Math.min(N, Math.max(0, cz + az)) * (N + 1) + Math.min(N, Math.max(0, cx + ax))]);
          tt.sort((q, c) => q - c);
          const med = (tt[3] + tt[4]) / 2;
          if (Math.abs(asal[i] - med) > sel * r * 0.24) p.setY(i, yDari((M[i] = med)));
        }
    }
  }
  // ---------- danau: isi dari titiknya selama permukaannya rata (data ketinggian danau = permukaan airnya)
  const danau: THREE.BufferGeometry[] = [];
  const posD = dekat.attributes.position as THREE.BufferAttribute;
  for (const d of o.danau ?? []) {
    const [x, z] = keXZ(d.lat, d.lon);
    const ix = Math.round(((x + U / 2) / U) * N);
    const iz = Math.round(((z + U / 2) / U) * N);
    if (ix < 0 || iz < 0 || ix > N || iz > N) throw new Error(`danau ${d.lat},${d.lon} di luar kotak medan`);
    const muka = M[iz * (N + 1) + ix];
    const isi = new Uint8Array(M.length);
    const antre = [iz * (N + 1) + ix];
    isi[antre[0]] = 1;
    while (antre.length) {
      const i = antre.pop()!;
      const cx = i % (N + 1);
      const cz = (i - cx) / (N + 1);
      for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const [qx, qz] = [cx + ax, cz + az];
        if (qx < 0 || qz < 0 || qx > N || qz > N) continue;
        const j = qz * (N + 1) + qx;
        if (!isi[j] && Math.abs(M[j] - muka) < 5) {
          isi[j] = 1;
          antre.push(j);
        }
      }
    }
    const yA = yDari(muka) + 0.03;
    const v: number[] = [];
    const s = U / N;
    for (let cz = 0; cz < N; cz++)
      for (let cx = 0; cx < N; cx++) {
        const i = cz * (N + 1) + cx;
        // sel ikut bila ada sudut berair: tepinya tenggelam di bawah lereng, jadi garis pantai mengikuti medan
        if (!(isi[i] || isi[i + 1] || isi[i + N + 1] || isi[i + N + 2])) continue;
        const [x0, z0, x1, z1] = [cx * s - U / 2, cz * s - U / 2, (cx + 1) * s - U / 2, (cz + 1) * s - U / 2];
        v.push(x0, yA, z0, x0, yA, z1, x1, yA, z0, x1, yA, z0, x0, yA, z1, x1, yA, z1);
      }
    for (let i = 0; i < isi.length; i++) if (isi[i]) posD.setY(i, yA - 0.12);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    danau.push(g);
  }
  dekat.computeVertexNormals();
  const at = (x: number, z: number) => {
    const fx = Math.min(N - 1e-3, Math.max(0, ((x + U / 2) / U) * N));
    const fz = Math.min(N - 1e-3, Math.max(0, ((z + U / 2) / U) * N));
    const [ix, iz] = [Math.floor(fx), Math.floor(fz)];
    const [q, r] = [fx - ix, fz - iz];
    const y = (a: number, c: number) => posD.getY(c * (N + 1) + a);
    return (y(ix, iz) * (1 - q) + y(ix + 1, iz) * q) * (1 - r) + (y(ix, iz + 1) * (1 - q) + y(ix + 1, iz + 1) * q) * r;
  };
  const jauh = kisi(460, U * SEKITAR_ASLI, (x, z) => {
    const tepi = U / 2 - Math.max(Math.abs(x), Math.abs(z));
    const y = yDari(mXZ(x, z));
    // di bawah medan dekat: diturunkan supaya tidak menembus; di sambungan: sama tinggi
    return tepi > U * 0.03 ? Math.min(y, -0.06) - 1.2 - Math.max(0, -y) * 0.02 - (y > 0 ? 0 : 0) : y - (tepi > 0 ? 0.05 : 0);
  });
  jauh.computeVertexNormals();
  const bioma: BiomaMedanNyata = o.bioma ?? (o.bawahAir ? "dasar-laut" : Math.abs(l.lat) > 66 ? "es" : Math.abs(l.lat) < 23.5 ? "tropis" : "gunung");
  const y0 = Math.max(0, dasar.m) * perMeter;
  const y1 = Math.max(y0 + 0.5, puncak.m * perMeter);
  const salju = ((o.garisSalju ?? garisSaljuLintang(l.lat)) * perMeter - y0) / (y1 - y0);
  const umum = o.bawahAir
    ? { y0: dasar.m * perMeter, y1: 0, bawahAir: { muka: 0, warna: "#0a3d61", pekat: 0.055 } }
    : { y0, y1, basah: adaLaut && dasar.m < 0 ? 0 : undefined, timpa: { atas: "#f4f7fb", mulaiAtas: salju < 1.05 ? salju : 2 } };
  const matDekat = bahanMedan(bioma, { ...umum, udara: true, skala: 2, citra: cD && !o.bawahAir ? { tex: citraKotak(cD, b), kotak: [-U / 2, -U / 2, U / 2, U / 2] } : undefined });
  matDekat.userData.bawahAir = !!o.bawahAir;
  const R = (U * SEKITAR_ASLI) / 2;
  const matJauh = bahanMedan(bioma, { ...umum, udara: true, skala: 0.9, citra: cJ && !o.bawahAir ? { tex: citraKotak(cJ, bJ), kotak: [-R, -R, R, R], kuat: 0.9 } : undefined });
  const matAir = adaLaut && (o.bawahAir || dasar.m < 0) ? bahanAir({ dalam: "#0a3f58", dangkal: "#1f7f8f", langit: "#8dbcd8", buih: 0, kilau: 0.22, ombak: 0.7, skala: o.bawahAir ? 1.2 : 5, alfa: o.bawahAir ? 0.86 : 0.96 }) : null;
  const matDanau = bahanAir({ dalam: "#0a3346", dangkal: "#175c6b", langit: "#93bfd6", buih: 0, kilau: 0.22, ombak: 0.5, skala: 6 });
  return {
    lok: l, dekat, jauh, danau, matDekat, matJauh, matAir, matDanau, ukuran: U, perMeter,
    meter: (lat, lon) => { const [x, z] = keXZ(lat, lon); return mXZ(x, z); },
    di: at,
    titik: (lat, lon, naik = 0) => { const [x, z] = keXZ(lat, lon); return new THREE.Vector3(x, at(x, z) + naik * perMeter, z); },
    balik: (x, z) => { const [lon, lat] = keLL(x, z); return [lat, lon]; },
    puncak, dasar,
  };
};

/** muat & bangun medan asli sekali per adegan; null selama dimuat */
export const useMedanAsli = (lokasi: unknown, opsi: OpsiMedan = {}): DataMedan | null => {
  const [d, setD] = useState<DataMedan | null>(null);
  const [h] = useState(() => delayRender("memuat bentuk bumi asli", { timeoutInMilliseconds: 120000 }));
  useEffect(() => {
    const l = lokasiAsli(lokasi);
    (l ? bangun(l, opsi) : Promise.reject(new Error(`params.medan ${JSON.stringify(lokasi)} tidak sah — isi { lat, lon, lebarKm }`)))
      .then((x) => {
        setD(x);
        continueRender(h);
      })
      .catch((e) => cancelRender(e));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return d;
};

/** warna udara & langit panggung, supaya air ikut berkabut dan memantulkan langit yang sama */
const UdaraCtx = createContext<{ kabut: string; langit: string; dari: number; sampai: number; matahari: THREE.Vector3; redup: number } | null>(null);
/** medan dekat + bentang sekitarnya sampai cakrawala + laut + danau */
export const MedanAsli: React.FC<{ data: DataMedan; t: number; /** muka laut (meter) untuk adegan tsunami/laut surut */ mukaLaut?: number }> = ({ data, t, mukaLaut = 0 }) => {
  const udara = useContext(UdaraCtx);
  if (udara)
    for (const m of [data.matAir, data.matDanau]) {
      if (!m) continue;
      m.uniforms.uKw.value.set(udara.kabut);
      m.uniforms.uKr.value.set(udara.dari, udara.sampai);
      m.uniforms.uLangit.value.set(udara.langit).multiplyScalar(0.62);
      m.uniforms.uS.value.copy(udara.matahari).normalize();
      m.uniforms.uDalam.value.set(m === data.matDanau ? "#0a3346" : "#0a3f58").multiplyScalar(udara.redup);
      m.uniforms.uDangkal.value.set(m === data.matDanau ? "#175c6b" : "#1f7f8f").multiplyScalar(udara.redup);
    }
  if (data.matAir) data.matAir.uniforms.uT.value = t;
  data.matDanau.uniforms.uT.value = t;
  data.matDekat.userData.uniforms.uWaktu.value = t;
  data.matJauh.userData.uniforms.uWaktu.value = t;
  return (
    <group>
      <mesh geometry={data.dekat} material={data.matDekat} castShadow receiveShadow />
      <mesh geometry={data.jauh} material={data.matJauh} />
      {data.danau.map((g, i) => (
        <mesh key={i} geometry={g} material={data.matDanau} />
      ))}
      {data.matAir ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, mukaLaut * data.perMeter, 0]} material={data.matAir} renderOrder={5}>
          <planeGeometry args={[data.ukuran * SEKITAR_ASLI, data.ukuran * SEKITAR_ASLI]} />
        </mesh>
      ) : null}
    </group>
  );
};

/** kamera mengitari satu titik nyata: az 0 = dari selatan, 90 = dari timur (derajat), el = ketinggian pandang; dijaga di atas lereng */
export const kameraMedan = (d: DataMedan, sasaran: { lat: number; lon: number; naikMeter?: number }, o: { jarak: number; az: number; el: number; fov?: number; roll?: number; minNaik?: number }) => {
  const look = d.titik(sasaran.lat, sasaran.lon, sasaran.naikMeter ?? 0);
  const [a, e] = [(o.az * Math.PI) / 180, (o.el * Math.PI) / 180];
  const pos = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(o.jarak).add(look);
  const S = d.ukuran / 2;
  if (Math.abs(pos.x) < S && Math.abs(pos.z) < S) pos.y = Math.max(pos.y, d.di(pos.x, pos.z) + (o.minNaik ?? 0.8));
  // adegan menyelam: kamera tetap di bawah permukaan laut
  if (d.matDekat.userData.bawahAir) pos.y = Math.min(pos.y, -0.6);
  return { pos, look, fov: o.fov ?? 34, roll: o.roll ?? 0, up: new THREE.Vector3(0, 1, 0) };
};

/** jalur terbang mulus antar pose (kamera kontinu tanpa patah) */
export const useJalur = (pose: (ReturnType<typeof kameraMedan> | null)[], kapan: number[]) =>
  useMemo(() => {
    if (pose.some((p) => !p)) return null;
    const p = pose as ReturnType<typeof kameraMedan>[];
    if (p.length < 2) return () => p[0];
    const cp = new THREE.CatmullRomCurve3(p.map((q) => q.pos), false, "centripetal");
    const cl = new THREE.CatmullRomCurve3(p.map((q) => q.look.clone().add(new THREE.Vector3(0, 1e-4, 0))), false, "centripetal");
    return (t: number) => {
      const u = Math.min(1, Math.max(0, (t - kapan[0]) / (kapan[kapan.length - 1] - kapan[0])));
      const s = u * u * (3 - 2 * u);
      const i = Math.min(p.length - 2, Math.floor(s * (p.length - 1)));
      const f = s * (p.length - 1) - i;
      return { pos: cp.getPoint(s), look: cl.getPoint(s), fov: p[i].fov * (1 - f) + p[i + 1].fov * f, roll: p[i].roll * (1 - f) + p[i + 1].roll * f, up: new THREE.Vector3(0, 1, 0) };
    };
  }, [pose[0]]); // eslint-disable-line react-hooks/exhaustive-deps

// ------------------------------------------------------------------ PANGGUNG: langit, matahari, dan udara menyatu dengan cakrawala
export type SuasanaMedan = { atas: string; tengah: string; /** warna udara di cakrawala = warna kabut */ kabut: string; matahari: string; kuat: number; /** arah datang (derajat) & tinggi matahari */ az: number; el: number; langitCahaya: string; tanahCahaya: string; kabutDari?: number; kabutSampai?: number; paparan?: number; /** 0..1 banyaknya awan */ awan?: number };
/** titik awal suasana — ubah angkanya per adegan (arah & tinggi matahari, warna udara) supaya cahaya tiap video berbeda */
export const SUASANA_MEDAN: Record<"fajar" | "pagi" | "siang" | "senja" | "mendung" | "abu" | "bulan" | "bawah-air", SuasanaMedan> = {
  fajar: { atas: "#22406c", tengah: "#8a8fae", kabut: "#b98f7c", matahari: "#ffc08a", kuat: 2.7, az: 95, el: 9, langitCahaya: "#9fb2d6", tanahCahaya: "#5a4a44" },
  pagi: { atas: "#2f6fa8", tengah: "#7fb0d2", kabut: "#8fb0c4", matahari: "#ffe6c0", kuat: 3.3, az: 110, el: 26, langitCahaya: "#bcd8ee", tanahCahaya: "#5d5444" },
  siang: { atas: "#1f63a6", tengah: "#6fa9d6", kabut: "#82abc6", matahari: "#fff4e0", kuat: 3.6, az: 200, el: 55, langitCahaya: "#c4def2", tanahCahaya: "#635a48" },
  senja: { atas: "#2a2f55", tengah: "#a0607a", kabut: "#cf7f4e", matahari: "#ff9a4c", kuat: 2.8, az: 265, el: 8, langitCahaya: "#8f86b4", tanahCahaya: "#5e4038" },
  mendung: { atas: "#5d6d7b", tengah: "#8c9aa5", kabut: "#87939b", matahari: "#e6ebee", kuat: 1.5, az: 160, el: 45, langitCahaya: "#c2cdd4", tanahCahaya: "#565450", kabutDari: 18, kabutSampai: 85, awan: 1 },
  abu: { atas: "#2c2724", tengah: "#57493f", kabut: "#75604f", matahari: "#d99a68", kuat: 1.7, az: 140, el: 22, langitCahaya: "#8c7a6c", tanahCahaya: "#3a2f29", kabutDari: 14, kabutSampai: 75, awan: 0.9 },
  bulan: { atas: "#04070f", tengah: "#0b1626", kabut: "#1a2a3d", matahari: "#a9c4ea", kuat: 1.6, az: 130, el: 40, langitCahaya: "#31476a", tanahCahaya: "#141a24" },
  "bawah-air": { atas: "#2f9cc0", tengah: "#0f5478", kabut: "#0a3553", matahari: "#a8e6ff", kuat: 1.7, az: 150, el: 70, langitCahaya: "#4fa9cc", tanahCahaya: "#0c2c44", kabutDari: 8, kabutSampai: 62, awan: 0 },
};
const bahanLangit = (s: SuasanaMedan, m: THREE.Vector3) =>
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: { uA: { value: new THREE.Color(s.atas) }, uT: { value: new THREE.Color(s.tengah) }, uK: { value: new THREE.Color(s.kabut) }, uM: { value: m }, uMw: { value: new THREE.Color(s.matahari) }, uW: { value: 0 }, uB: { value: s.awan ?? 0.5 }, uG: { value: (s.az * 0.37) % 17 } },
    vertexShader: "varying vec3 vA; void main(){ vA = normalize(position); vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p; }",
    fragmentShader: `uniform vec3 uA; uniform vec3 uT; uniform vec3 uK; uniform vec3 uM; uniform vec3 uMw; uniform float uW; uniform float uB; uniform float uG; varying vec3 vA;
      ${NOISE}
      void main(){ vec3 a = normalize(vA); float h = max(a.y, 0.0);
        vec3 c = mix(uK, uT, smoothstep(0.0, 0.045, h)); c = mix(c, uA, smoothstep(0.02, 0.24, h));
        // awan tipis yang mengecil ke cakrawala
        vec2 q = a.xz / (h + 0.05); float w = bF(q * 0.55 + vec2(uW * 0.004, uG)); w = smoothstep(0.62 - 0.3 * uB, 0.86 - 0.2 * uB, w * 0.75 + 0.25 * bF(q * 1.9 + 4.0)) * smoothstep(0.0, 0.05, a.y);
        c = mix(c, mix(uK, uMw, 0.35) * 1.08, w * uB);
        float d = max(dot(a, normalize(uM)), 0.0); c += uMw * (0.1 * pow(d, 14.0) + 0.8 * pow(d, 1400.0));
        gl_FragColor = vec4(c * 0.62, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
/** bidang dekat kamera dimajukan: ketelitian kedalaman cukup untuk memisahkan pantai landai dari muka laut di kejauhan (tanpa garis bergerigi) */
const KedalamanTeliti: React.FC = () => {
  const c = useThree((x) => x.camera) as THREE.PerspectiveCamera;
  if (c.near !== 0.4 || c.far !== 420) {
    c.near = 0.4;
    c.far = 420;
    c.updateProjectionMatrix();
  }
  return null;
};
/** panggung untuk <MedanAsli>: langit sampai cakrawala sewarna kabut (tanpa garis tepi), matahari berarah, bayangan lereng */
export const PanggungMedan: React.FC<{ arahan: ArahanInti; dur: number; suasana?: keyof typeof SUASANA_MEDAN; ubah?: Partial<SuasanaMedan>; /** pusat bayangan (x,z dunia) */ pusat?: [number, number]; /** buram lensa 0..1 (pakai `arahan.buram`) */ buram?: number; children: React.ReactNode }> = ({ arahan, dur, suasana = "pagi", ubah, pusat = [0, 0], buram = 0, children }) => {
  const { renderAman } = useSutradara();
  useJagaKamera(arahan, dur);
  const kunci = JSON.stringify([suasana, ubah]);
  const { s, m, mat } = useMemo(() => {
    const s = { ...SUASANA_MEDAN[suasana], ...ubah };
    const [a, e] = [(s.az * Math.PI) / 180, (s.el * Math.PI) / 180];
    const m = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
    return { s, m, mat: bahanLangit(s, m) };
  }, [kunci]); // eslint-disable-line react-hooks/exhaustive-deps
  mat.uniforms.uW.value = useSec();
  // langit diredupkan 0,62× di shader → kabut disamakan supaya cakrawala menyatu
  const kabut = useMemo(() => `#${new THREE.Color(s.kabut).multiplyScalar(0.62).getHexString()}`, [s]);
  // kabut mengikuti jarak bidik (lensa tele berdiri jauh): subjek selalu jernih, kabut baru menebal di belakangnya
  const [dari, sampai] = useMemo(() => {
    const p = arahan(dur * 0.5);
    const d = suasana === "bawah-air" ? 0 : p.pos.distanceTo(p.look);
    return [Math.max(s.kabutDari ?? 24, d * 0.85), Math.max(s.kabutSampai ?? 112, d * 2.7)];
  }, [arahan, dur, s, suasana]);
  const udara = useMemo(() => ({ kabut, langit: s.tengah, dari, sampai, matahari: m, redup: Math.min(1, s.kuat / 3) }), [s, kabut, m, dari, sampai]);
  const sasaran = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(pusat[0], 0, pusat[1]);
    return o;
  }, [pusat[0], pusat[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <CineCanvas bg={s.kabut} exposure={s.paparan ?? 1.05} env={0.18} fx={{ dof: renderAman ? 0 : buram, ao: 0, grain: 0, blur: 0, bloom: renderAman ? 0.18 : 0.26, grade: 1 }}>
      <Camera shots={[[{ t: 0, pos: [0, 0, 10], look: [0, 0, 0], fov: 34 }]]} shake={renderAman ? 0.02 : 0.05} halus dur={dur} arahan={arahan as React.ComponentProps<typeof Camera>["arahan"]} />
      <KedalamanTeliti />
      <KabutAlam color={kabut} near={dari} far={sampai} />
      <mesh material={mat} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[50, 48, 32]} />
      </mesh>
      <hemisphereLight args={[s.langitCahaya, s.tanahCahaya, 1.5]} />
      <primitive object={sasaran} />
      <directionalLight position={[pusat[0] + m.x * 70, m.y * 70, pusat[1] + m.z * 70]} target={sasaran} intensity={s.kuat} color={s.matahari} castShadow shadow-mapSize={[4096, 4096]} shadow-camera-left={-29} shadow-camera-right={29} shadow-camera-top={29} shadow-camera-bottom={-29} shadow-camera-near={1} shadow-camera-far={150} shadow-bias={-0.0006} shadow-normalBias={0.06} />
      <UdaraCtx.Provider value={udara}>{children}</UdaraCtx.Provider>
    </CineCanvas>
  );
};
