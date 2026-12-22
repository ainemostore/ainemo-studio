/**
 * MESIN LANGIT · TAHAP 2 — GERHANA MATAHARI (ACC pemilik 2026-12-22).
 *  - `gerhana-jalur`  : bola Bumi asli + jalur gelap total yang DIHITUNG (engine/public/antariksa/gerhana/<tanggal>.json,
 *                       dibuat `npm run ainemo -- gerhana-data <tanggal>`) + bayangan inti & penumbra bergerak sesuai jam UT.
 *                       params: gerhana "YYYY-MM-DD", dari/sampai "HH:MM" (UT), zoom (jarak kamera, bawaan 2.6), sorot
 *                       (negara yang DISEBUT → label bendera), kota [{nama, lat, lon}] (pin kota yang disebut).
 *  - `gerhana-peta`   : peta datar (citra satelit asli) dengan jalur & bayangan yang sama — untuk jalur utuh/wilayah luas
 *                       (bujur dibuka melewati garis tanggal). params sama dengan gerhana-jalur (tanpa zoom; bingkai otomatis).
 *  - `gerhana-langit` : pemandangan dari darat: Bulan bergeser menutup Matahari, langit menggelap, korona & cincin berlian.
 *                       params: momen "lengkap" | "total" | "masuk" | "sebagian" (di luar jalur, ±90 % tertutup).
 * Semua animasi dari frame; tanpa internet; jalan di ketiga mesin AI.
 */
import React, { useEffect, useMemo, useState } from "react";
import { cancelRender, continueRender, delayRender, staticFile } from "remotion";
import * as THREE from "three";
import { BumiNyata, hadapkan, useBumiTex } from "../bumi/bumi.tsx";
import { BenderaBidangUcap, BenderaBolaUcap } from "../negara/bendera-negara.tsx";
import { pusatKotakBola, titikNegara } from "../aturan/periksa/bingkai.ts";
import { LabelNegara, useBendera } from "../negara/gaya-geo.tsx";
import { cariNegara, type Negara } from "../bumi/geo-core.ts";
import { lonLatVec, useGeo } from "../bumi/geo.tsx";
import { clamp01, easeInOut, glowTex, ramp, rnd } from "../../cinematic/look.ts";
import { Camera, CineCanvas, useSec } from "../../cinematic/stage.tsx";
import { PanggungLangit, useJagaKamera, useTexLangit } from "./antariksa.tsx";
import { susunLabelAdegan, type ArahanInti } from "../panggung/panggung-inti.tsx";
import { useSutradara, jarakBolaMuat } from "../panggung/sutradara.tsx";
import type { CineProps } from "../../cinematic/templates.tsx";

// ------------------------------------------------------------------ data jalur
export type TitikGerhana = { t: number; lat: number; lon: number; utara: [number, number] | null; selatan: [number, number] | null; lebarKm: number; durasiDtk: number | null; rPenumbraKm: number };
export type DataGerhana = { tanggal: string; jenis: string; puncak: { t: number; lat: number; lon: number; durasiDtk: number }; lebarMaksKm: number; durasiMaksDtk: number; titik: TitikGerhana[] };
const cacheData = new Map<string, DataGerhana>();
export const useGerhana = (tanggal: string) => {
  const [d, setD] = useState<DataGerhana | null>(() => cacheData.get(tanggal) ?? null);
  const [h] = useState(() => (cacheData.has(tanggal) ? null : delayRender(`memuat data gerhana ${tanggal}`, { timeoutInMilliseconds: 60000 })));
  useEffect(() => {
    if (h === null) return;
    fetch(staticFile(`antariksa/gerhana/${tanggal}.json`))
      .then((r) => {
        if (!r.ok) throw new Error(`data gerhana ${tanggal} belum ada — jalankan: npm run ainemo -- gerhana-data ${tanggal}`);
        return r.json();
      })
      .then((j: DataGerhana) => {
        cacheData.set(tanggal, j);
        setD(j);
        continueRender(h);
      })
      .catch((e) => cancelRender(e));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return d;
};
/** "HH:MM" (UT) pada tanggal gerhana → ms; kosong = ujung jalur */
export const jamKeMs = (d: DataGerhana, v: unknown, cadangan: number) => {
  const m = typeof v === "string" ? /^(\d{1,2}):(\d{2})/.exec(v) : null;
  if (!m) return cadangan;
  const t = Date.UTC(+d.tanggal.slice(0, 4), +d.tanggal.slice(5, 7) - 1, +d.tanggal.slice(8, 10), +m[1], +m[2]);
  // jalur yang melewati tengah malam UT (mis. 2016-03-08/09): pilih hari yang paling dekat dengan jalur
  const a = d.titik[0].t;
  const z = d.titik[d.titik.length - 1].t;
  const cand = [t - 86400000, t, t + 86400000].sort((x, y) => Math.abs(x - (a + z) / 2) - Math.abs(y - (a + z) / 2))[0];
  return Math.min(z, Math.max(a, cand));
};
/** titik pusat bayangan pada waktu ms (interpolasi linear) */
export const pusatPada = (d: DataGerhana, ms: number) => {
  const T = d.titik;
  if (ms <= T[0].t) return T[0];
  if (ms >= T[T.length - 1].t) return T[T.length - 1];
  const i = Math.min(T.length - 2, Math.floor((ms - T[0].t) / (T[1].t - T[0].t)));
  const a = T[i];
  const b = T[i + 1];
  const f = (ms - a.t) / (b.t - a.t);
  let dl = b.lon - a.lon;
  if (dl > 180) dl -= 360;
  if (dl < -180) dl += 360;
  return { ...a, lat: a.lat + (b.lat - a.lat) * f, lon: ((((a.lon + dl * f + 180) % 360) + 360) % 360) - 180, lebarKm: a.lebarKm + (b.lebarKm - a.lebarKm) * f, rPenumbraKm: a.rPenumbraKm + (b.rPenumbraKm - a.rPenumbraKm) * f };
};

// ------------------------------------------------------------------ tekstur jalur (R = jalur, G = urutan waktu 0..1)
const texJalurCache = new Map<string, THREE.CanvasTexture>();
export const texJalur = (d: DataGerhana) => {
  const hit = texJalurCache.get(d.tanggal);
  if (hit) return hit;
  // 8192: tepi jalur tidak bergerigi saat diperbesar (keluhan tangkapan layar pemilik 2026-12-22)
  const W = 8192;
  const H = 4096;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d")!;
  const xy = (p: [number, number]): [number, number] => [((p[1] + 180) / 360) * W, ((90 - p[0]) / 180) * H];
  const T = d.titik;
  for (let i = 0; i < T.length - 1; i++) {
    const a = T[i];
    const b = T[i + 1];
    const ua = a.utara ?? [a.lat, a.lon];
    const ub = b.utara ?? [b.lat, b.lon];
    const sa = a.selatan ?? [a.lat, a.lon];
    const sb = b.selatan ?? [b.lat, b.lon];
    let pts = [ua, ub, sb, sa].map(xy);
    const xs = pts.map((p) => p[0]);
    if (Math.max(...xs) - Math.min(...xs) > W / 2) pts = pts.map(([x, y]) => [x < W / 2 ? x + W : x, y] as [number, number]);
    const g = Math.round((i / (T.length - 2)) * 255);
    ctx.fillStyle = `rgb(255,${g},0)`;
    for (const geser of [0, -W]) {
      ctx.beginPath();
      pts.forEach(([x, y], j) => (j ? ctx.lineTo(x + geser, y) : ctx.moveTo(x + geser, y)));
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = ctx.fillStyle;
      ctx.stroke();
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.minFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  texJalurCache.set(d.tanggal, t);
  return t;
};

export const VERT_LL = `varying vec3 vP; varying vec2 vUv; void main(){ vP = position; vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;
export const FRAG_JALUR = `
  uniform sampler2D uJalur; uniform float uNow; uniform float uK; varying vec2 vUv;
  void main(){
    vec4 j = texture2D(uJalur, vUv);
    float tepi = smoothstep(0.25, 0.75, j.r);
    if (tepi < 0.01) discard;
    float lewat = step(j.g / max(j.r, 0.01), uNow + 0.002);
    vec3 c = mix(vec3(1.0,0.55,0.12), vec3(1.0,0.28,0.18), lewat);
    gl_FragColor = vec4(c*1.15, (0.22 + 0.48*lewat) * uK * tepi);
  }`;
export const FRAG_BAYANG = `
  uniform vec2 uC; uniform float uRu; uniform float uRp; uniform float uK; varying vec3 vP;
  void main(){
    vec3 n = normalize(vP);
    float phi = atan(n.z, -n.x);
    float lon = phi - 3.14159265;
    float lat = asin(clamp(n.y, -1.0, 1.0));
    // jarak lewat tali busur (bukan acos): teliti untuk jarak kecil di semua GPU (2026-12-22; dulu kawah & bayangan kecil bisa hilang)
    vec3 qa = vec3(cos(lat)*cos(lon), cos(lat)*sin(lon), sin(lat));
    vec3 qb = vec3(cos(uC.x)*cos(uC.y), cos(uC.x)*sin(uC.y), sin(uC.x));
    float d = 2.0 * asin(clamp(length(qa - qb) * 0.5, 0.0, 1.0)) * 6371.0;
    float pen = (1.0 - smoothstep(0.0, uRp, d)) * 0.4;
    float inti = 1.0 - smoothstep(uRu*0.7, uRu*1.25, d);
    float a = max(pen, inti*0.93) * uK;
    if (a < 0.003) discard;
    gl_FragColor = vec4(vec3(0.0, 0.004, 0.012), a);
  }`;

/** bidikan bola untuk beberapa negara: semuanya utuh, di tengah, dan di atas area subtitle */
const cacheBidik = new Map<string, { lon: number; lat: number; jarak: number }>();
const bidikNegara = (xs: Negara[]) => {
  const k = xs.map((x) => x.a3).join();
  const hit = cacheBidik.get(k);
  if (hit) return hit;
  const pts = xs.flatMap(titikNegara);
  const p = pusatKotakBola(pts);
  let lat = p.lat;
  let jarak = 2;
  for (let i = 0; i < 6; i++) {
    const q = hadapkan(p.lon, lat);
    jarak = Math.max(1.55, jarakBolaMuat(pts.map((v) => lonLatVec(v.lon, v.lat, 1).applyQuaternion(q)), 34, 0.8));
    // pusat negara dinaikkan ±10 % tinggi layar supaya bebas dari subtitle
    lat = p.lat - (Math.asin(Math.min(0.6, 0.1 * (jarak - 1) * Math.tan((17 * Math.PI) / 180) * 2)) * 180) / Math.PI;
  }
  const h = { lon: p.lon, lat, jarak };
  cacheBidik.set(k, h);
  return h;
};

// ================================================================== gerhana-jalur
export const GerhanaJalur: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const tanggal = String(params.gerhana ?? "2027-08-02");
  const data = useGerhana(tanggal);
  const bumi = useBumiTex();
  const geo = useGeo("negara-50m");
  const negara = (geo?.[0] as Negara[] | undefined) ?? null;
  const benderaSiap = useBendera(negara ? (Array.isArray(params.sorot) ? params.sorot : []).map((q) => cariNegara(negara, String(q))?.a3 ?? "") : [], !!negara);
  const texL = useTexLangit();
  const tex = useMemo(() => (data ? texJalur(data) : null), [data]);
  const mats = useMemo(
    () => ({
      jalur: new THREE.ShaderMaterial({ uniforms: { uJalur: { value: null }, uNow: { value: 0 }, uK: { value: 0 } }, vertexShader: VERT_LL, fragmentShader: FRAG_JALUR, transparent: true, depthWrite: false, toneMapped: false }),
      bayang: new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Vector2() }, uRu: { value: 100 }, uRp: { value: 3500 }, uK: { value: 0 } }, vertexShader: VERT_LL, fragmentShader: FRAG_BAYANG, transparent: true, depthWrite: false }),
    }),
    [],
  );
  if (!data || !bumi || !tex || !negara || !texL || !benderaSiap) return null;
  const T = data.titik;
  const a = jamKeMs(data, params.dari, T[0].t);
  const z = jamKeMs(data, params.sampai, T[T.length - 1].t);
  const uPada = (tt: number) => clamp01((tt - 0.25) / Math.max(0.5, dur - 0.5));
  const now = a + (z - a) * uPada(t);
  const c = pusatPada(data, now);
  const fr = (now - T[0].t) / (T[T.length - 1].t - T[0].t);
  // kamera mengikuti bayangan secara halus: fokus bergeser lurus dari pusat awal ke pusat akhir jendela
  const ca = pusatPada(data, a);
  const cz = pusatPada(data, z);
  let dl = cz.lon - ca.lon;
  if (dl > 180) dl -= 360;
  if (dl < -180) dl += 360;
  const sorot = (Array.isArray(params.sorot) ? params.sorot : []).map((n) => cariNegara(negara, String(n))).filter((x): x is Negara => !!x);
  // zoom dekat: kamera mengunci bayangan (bayangan selalu di tengah); zoom jauh: bayangan melintas di dalam bingkai
  const kunci = clamp01((3 - Number(params.zoom ?? 2.6)) / 1.4);
  const fokusPada = (tt: number) => {
    const u1 = uPada(tt);
    const c1 = pusatPada(data, a + (z - a) * u1);
    const ue = easeInOut(u1);
    const lurus = { lon: ca.lon + dl * (0.15 + 0.7 * ue), lat: ca.lat + (cz.lat - ca.lat) * (0.15 + 0.7 * ue) };
    let dk = c1.lon - lurus.lon;
    if (dk > 180) dk -= 360;
    if (dk < -180) dk += 360;
    return { lon: lurus.lon + dk * kunci, lat: lurus.lat + (c1.lat - lurus.lat) * kunci };
  };
  const putarPada = (tt: number) => {
    if (sorot.length) {
      // putaran sangat pelan supaya bidikan tetap hidup, negara tetap utuh
      const b = bidikNegara(sorot);
      return hadapkan(b.lon + 1.2 * (clamp01(tt / Math.max(0.5, dur)) - 0.5), b.lat);
    }
    const f = fokusPada(tt);
    return hadapkan(f.lon, f.lat, 0, 0.08 * (1 - kunci));
  };
  const fokus = sorot.length ? bidikNegara(sorot) : fokusPada(t);
  const rot = putarPada(t);
  const R = 1;
  mats.jalur.uniforms.uJalur.value = tex;
  mats.jalur.uniforms.uNow.value = fr;
  mats.jalur.uniforms.uK.value = ramp(t, 0.1, 0.8);
  mats.bayang.uniforms.uC.value.set((c.lat * Math.PI) / 180, (c.lon * Math.PI) / 180);
  mats.bayang.uniforms.uRu.value = Math.max(40, c.lebarKm / 2);
  mats.bayang.uniforms.uRp.value = c.rPenumbraKm;
  mats.bayang.uniforms.uK.value = ramp(t, 0.15, 0.7);
  const keDunia = (lat: number, lon: number, r = 1.02) => lonLatVec(lon, lat, R * r).applyQuaternion(rot);
  const kota = (Array.isArray(params.kota) ? params.kota : []) as { nama: string; lat: number; lon: number }[];
  // negara yang disebut wajib UTUH & di tengah: bidikan & jarak dihitung dari bentuk negaranya (kota di dalamnya ikut)
  const bidik = sorot.length ? bidikNegara(sorot) : null;
  const zoom = bidik ? bidik.jarak : Number(params.zoom ?? 2.6);
  const arahan: ArahanInti = (tt) => {
    const u2 = easeInOut(clamp01(tt / Math.max(0.5, dur)));
    const d = zoom * (1.06 - 0.06 * u2);
    return { pos: new THREE.Vector3(bidik ? 0 : 0.03 * (u2 - 0.5) * (1 - kunci), bidik ? 0 : -0.05 * (1 - kunci), d), look: new THREE.Vector3(0, bidik ? 0 : 0.04 * (1 - kunci), 0), fov: 34, roll: 0 };
  };
  // label anti-tumpuk (bug 10): nama negara tetap di tengah negaranya, label kota mencari sisi kosong
  const diBola = (lat: number, lon: number, r: number) => (tt: number) => {
    const v = lonLatVec(lon, lat, R * r).applyQuaternion(putarPada(tt));
    return v.z < 0.2 ? null : v;
  };
  const sisi = susunLabelAdegan(
    `gj:${tanggal}:${JSON.stringify([params.sorot, params.kota, params.dari, params.sampai, params.zoom, params.kunci ?? null, params.fokus ?? null])}`,
    [
      ...kota.map((k) => ({ nama: k.nama, tinggiPx: 30, di: diBola(k.lat, k.lon, 1.015) })),
    ],
    arahan,
    dur,
  );
  return (
    <PanggungLangit
      tex={texL}
      variasi={sorot.length ? 0.1 : 0.35}
      dur={dur}
      sun={new THREE.Vector3(-0.55, 0.45, 0.7).normalize()}
      putarPada={putarPada}
      arahan={arahan}
    >
      <BumiNyata tex={bumi} fokus={fokus} rot={rot} sun={new THREE.Vector3(-0.55, 0.45, 0.7).normalize()} radius={R} malam={0.35}>
        {sorot.length ? <BenderaBolaUcap xs={sorot} R={R} mulai={Number(params.benderaMulai ?? 0.35)} /> : null}
        <mesh material={mats.jalur} renderOrder={8}>
          <sphereGeometry args={[R * 1.006, 256, 160]} />
        </mesh>
        <mesh material={mats.bayang} renderOrder={9}>
          <sphereGeometry args={[R * 1.012, 192, 128]} />
        </mesh>
      </BumiNyata>
      {kota.map((k, i) => {
        const v = keDunia(k.lat, k.lon, 1.015);
        if (v.z < 0.2) return null;
        return (
          <group key={k.nama + i}>
            <mesh position={v}>
              <sphereGeometry args={[0.0065 * Math.max(0.4, (zoom - 1) / 1.6), 16, 12]} />
              <meshBasicMaterial color="#ffffff" toneMapped={false} />
            </mesh>
            <LabelNegara at={v} nama={k.nama} warna="#ffd166" k={ramp(t, 0.5 + i * 0.2, 1.1 + i * 0.2)} tinggiPx={30} jangkar={sisi[i]} />
          </group>
        );
      })}
    </PanggungLangit>
  );
};

// ================================================================== gerhana-langit (dari darat)
export const korTex = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const S = 1024;
    const cv = document.createElement("canvas");
    cv.width = S;
    cv.height = S;
    const ctx = cv.getContext("2d")!;
    ctx.translate(S / 2, S / 2);
    for (let i = 0; i < 260; i++) {
      const sud = rnd(i, 1) * Math.PI * 2;
      const pj = (0.18 + 0.32 * rnd(i, 2) ** 2) * S;
      const g = ctx.createLinearGradient(0, 0, Math.cos(sud) * pj, Math.sin(sud) * pj);
      g.addColorStop(0, `rgba(255,255,255,${0.1 + 0.12 * rnd(i, 3)})`);
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.strokeStyle = g;
      ctx.lineWidth = 2 + 10 * rnd(i, 4);
      ctx.beginPath();
      ctx.moveTo(Math.cos(sud) * S * 0.1, Math.sin(sud) * S * 0.1);
      ctx.lineTo(Math.cos(sud) * pj, Math.sin(sud) * pj);
      ctx.stroke();
    }
    const rg = ctx.createRadialGradient(0, 0, S * 0.1, 0, 0, S * 0.32);
    rg.addColorStop(0, "rgba(255,255,255,0.9)");
    rg.addColorStop(0.35, "rgba(220,235,255,0.35)");
    rg.addColorStop(1, "rgba(200,220,255,0)");
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, 0, S * 0.5, 0, Math.PI * 2);
    ctx.fill();
    t = new THREE.CanvasTexture(cv);
    return t;
  };
})();

export const GerhanaLangit: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const { renderAman } = useSutradara();
  const momen = String(params.momen ?? "lengkap");
  const u = clamp01((t - 0.2) / Math.max(0.6, dur - 0.4));
  // posisi Bulan relatif Matahari (satuan jari-jari Matahari): lengkap = masuk → total → keluar
  const geser = momen === "sebagian" ? 0.55 + 0.75 * Math.abs(1 - 2 * easeInOut(u)) : momen === "total" ? 0.04 * (u - 0.5) : momen === "masuk" ? 2.3 * (1 - easeInOut(u)) + 0.05 : 2.4 * (1 - 2 * u) * (Math.abs(1 - 2 * u) > 0.18 ? 1 : 0.15 + 0.85 * (Math.abs(1 - 2 * u) / 0.18));
  const tutup = clamp01(1 - Math.abs(geser) / 2.08); // 0 = tak tertutup, 1 = total
  const total = Math.abs(geser) < 0.075 ? 1 : 0;
  const gelap = Math.pow(tutup, 6);
  const RS = 0.42;
  const RM = RS * 1.06;
  const cincin = Math.max(0, 1 - Math.abs(Math.abs(geser) - 0.09) / 0.05) * (total ? 0 : 1);
  const mats = useMemo(
    () => ({
      langit: new THREE.MeshBasicMaterial({ color: "#5d8fd1", toneMapped: false }),
      surya: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.45, 1.15), toneMapped: false }),
      glow: new THREE.SpriteMaterial({ map: glowTex(), color: "#fff1c9", blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }),
      bulan: new THREE.MeshBasicMaterial({ color: "#020203" }),
      korona: new THREE.SpriteMaterial({ map: korTex(), color: "#eaf2ff", blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }),
      berlian: new THREE.SpriteMaterial({ map: glowTex(), color: "#ffffff", blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }),
      tanah: new THREE.MeshBasicMaterial({ color: "#05070b" }),
    }),
    [],
  );
  const siang = new THREE.Color("#6f9fdc");
  const malam = new THREE.Color("#04070f");
  mats.langit.color.copy(siang).lerp(malam, Math.min(1, gelap * 1.05 + 0.25 * tutup));
  mats.glow.opacity = 0.7 * (1 - gelap);
  mats.korona.opacity = total ? 0.95 : 0.25 * gelap;
  mats.berlian.opacity = cincin;
  const tanahGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-3, -3);
    for (let i = 0; i <= 40; i++) {
      const x = -3 + (i / 40) * 6;
      s.lineTo(x, -1.62 + 0.09 * Math.sin(i * 0.7) + 0.05 * rnd(i, 9));
    }
    s.lineTo(3, -3);
    return new THREE.ShapeGeometry(s);
  }, []);
  const sisi = geser >= 0 ? 1 : -1;
  const arahanDarat = (tt: number) => ({ pos: new THREE.Vector3(0, 0, 6 - 0.4 * easeInOut(clamp01(tt / dur))), look: new THREE.Vector3(0, 0.35, 0), fov: 34, roll: 0 });
  useJagaKamera(arahanDarat, dur);
  return (
    <CineCanvas bg="#000000" exposure={1} env={0.02} fx={renderAman ? { dof: 0, bloom: 0.5, ao: 0, grain: 0, grade: 1, blur: 0 } : { dof: 0, bloom: 0.42, ao: 0, grain: 0, grade: 1, blur: 0 }}>
      <Camera shots={[[{ t: 0, pos: [0, 0, 6], look: [0, 0.35, 0], fov: 34 }]]} shake={0.04} halus dur={dur} arahan={arahanDarat} />
      <mesh material={mats.langit} position={[0, 0, -2]}>
        <planeGeometry args={[12, 12]} />
      </mesh>
      {/* bintang terang muncul saat total */}
      {Array.from({ length: 40 }, (_, i) => (
        <mesh key={i} position={[(rnd(i, 21) - 0.5) * 4.2, -0.9 + rnd(i, 22) * 3.4, -1.9]}>
          <sphereGeometry args={[0.006 + 0.008 * rnd(i, 23), 6, 6]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={gelap * (0.4 + 0.6 * rnd(i, 24))} toneMapped={false} />
        </mesh>
      ))}
      <group position={[0, 0.55, 0]}>
        <sprite material={mats.korona} scale={[RS * 7, RS * 7, 1]} renderOrder={2} />
        <mesh material={mats.surya} renderOrder={3} scale={[1, 1, 0.02]}>
          <sphereGeometry args={[RS, 96, 48]} />
        </mesh>
        <sprite material={mats.glow} scale={[RS * 6, RS * 6, 1]} renderOrder={4} />
        <mesh material={mats.bulan} position={[geser * RS, 0.08 * geser * RS, 0.25]} renderOrder={5} scale={[1, 1, 0.02]}>
          <sphereGeometry args={[RM, 96, 48]} />
        </mesh>
        <sprite material={mats.berlian} position={[-sisi * RS * 0.98, -0.08 * sisi * RS, 0.02]} scale={[RS * 1.6, RS * 1.6, 1]} renderOrder={6} />
      </group>
      <mesh geometry={tanahGeo} material={mats.tanah} position={[0, 0, 0.3]} renderOrder={7} />
    </CineCanvas>
  );
};

// ================================================================== gerhana-peta (peta datar: jalur utuh / wilayah)
const FRAG_PETA = `
  uniform sampler2D uSiang; uniform sampler2D uJalur; uniform sampler2D uLaut; uniform float uNow; uniform float uK; uniform float uKs;
  uniform vec2 uC; uniform float uRu; uniform float uRp; uniform float uLon0; varying vec2 vUv;
  void main(){
    float lon = uLon0 + vUv.x * 720.0 - 180.0;
    float lat = vUv.y * 180.0 - 90.0;
    vec2 tuv = vec2(fract((lon + 180.0) / 360.0), vUv.y);
    vec3 c = texture2D(uSiang, tuv).rgb;
    float laut = texture2D(uLaut, tuv).r;
    // tampilan gelap sinematik: daratan sedikit diredupkan, laut teal gelap tanpa kontur
    c = mix(c * 1.05, mix(c, vec3(0.012, 0.09, 0.12), 0.72), laut);
    vec4 j = texture2D(uJalur, tuv);
    float lewat = step(j.g / max(j.r, 0.01), uNow + 0.002);
    vec3 jc = mix(vec3(1.0,0.55,0.12), vec3(1.0,0.28,0.18), lewat);
    c = mix(c, jc * 1.1, smoothstep(0.25, 0.75, j.r) * (0.22 + 0.5 * lewat) * uK);
    float la = radians(lat); float lo = radians(lon);
    // jarak lewat tali busur (bukan acos): teliti untuk jarak kecil di semua GPU (2026-12-22; dulu kawah & bayangan kecil bisa hilang)
    vec3 qa = vec3(cos(la)*cos(lo), cos(la)*sin(lo), sin(la));
    vec3 qb = vec3(cos(uC.x)*cos(uC.y), cos(uC.x)*sin(uC.y), sin(uC.x));
    float d = 2.0 * asin(clamp(length(qa - qb) * 0.5, 0.0, 1.0)) * 6371.0;
    float pen = (1.0 - smoothstep(0.0, uRp, d)) * 0.36;
    float inti = 1.0 - smoothstep(uRu*0.7, uRu*1.25, d);
    c *= 1.0 - max(pen, inti * 0.93) * uKs;
    gl_FragColor = vec4(c, 1.0);
  }`;

/** jalur + bayangan saja (di atas bendera negara) */
const FRAG_PETA_ATAS = `
  uniform sampler2D uJalur; uniform float uNow; uniform float uK; uniform float uKs; uniform vec2 uC; uniform float uRu; uniform float uRp; uniform float uLon0; varying vec2 vUv;
  void main(){
    float lon = uLon0 + vUv.x * 720.0 - 180.0; float lat = vUv.y * 180.0 - 90.0;
    vec4 j = texture2D(uJalur, vec2(fract((lon + 180.0) / 360.0), vUv.y));
    float lewat = step(j.g / max(j.r, 0.01), uNow + 0.002);
    vec3 c = mix(vec3(1.0,0.55,0.12), vec3(1.0,0.28,0.18), lewat) * 1.1;
    float a = smoothstep(0.25, 0.75, j.r) * (0.24 + 0.46 * lewat) * uK;
    float la = radians(lat); float lo = radians(lon);
    vec3 qa = vec3(cos(la)*cos(lo), cos(la)*sin(lo), sin(la));
    vec3 qb = vec3(cos(uC.x)*cos(uC.y), cos(uC.x)*sin(uC.y), sin(uC.x));
    float d = 2.0 * asin(clamp(length(qa - qb) * 0.5, 0.0, 1.0)) * 6371.0;
    float g = max((1.0 - smoothstep(0.0, uRp, d)) * 0.3, (1.0 - smoothstep(uRu*0.7, uRu*1.25, d)) * 0.93) * uKs;
    float A = 1.0 - (1.0 - a) * (1.0 - g);
    if (A < 0.003) discard;
    gl_FragColor = vec4(c * a * (1.0 - g) / A, A);
  }`;

export const GerhanaPeta: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const tanggal = String(params.gerhana ?? "2027-08-02");
  const data = useGerhana(tanggal);
  const bumi = useBumiTex();
  const geo = useGeo("negara-50m");
  const negara = (geo?.[0] as Negara[] | undefined) ?? null;
  const benderaSiap = useBendera(negara ? (Array.isArray(params.sorot) ? params.sorot : []).map((q) => cariNegara(negara, String(q))?.a3 ?? "") : [], !!negara);
  const texL = useTexLangit();
  const tex = useMemo(() => (data ? texJalur(data) : null), [data]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uSiang: { value: null }, uJalur: { value: null }, uLaut: { value: null }, uNow: { value: 0 }, uK: { value: 0 }, uKs: { value: 0 }, uC: { value: new THREE.Vector2() }, uRu: { value: 100 }, uRp: { value: 3500 }, uLon0: { value: 0 } },
        vertexShader: VERT_LL,
        fragmentShader: FRAG_PETA,
        toneMapped: false,
      }),
    [],
  );
  const matAtas = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uJalur: { value: null }, uNow: { value: 0 }, uK: { value: 0 }, uKs: { value: 0 }, uC: { value: new THREE.Vector2() }, uRu: { value: 100 }, uRp: { value: 3500 }, uLon0: { value: 0 } },
        vertexShader: VERT_LL,
        fragmentShader: FRAG_PETA_ATAS,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );
  if (!data || !bumi || !tex || !negara || !texL || !benderaSiap) return null;
  const T = data.titik;
  const a = jamKeMs(data, params.dari, T[0].t);
  const z = jamKeMs(data, params.sampai, T[T.length - 1].t);
  const uu = clamp01((t - 0.25) / Math.max(0.5, dur - 0.5));
  const now = a + (z - a) * uu;
  const c = pusatPada(data, now);
  // bingkai: semua titik pusat di jendela waktu (bujur di-"buka" agar jalur yang melewati garis tanggal tetap utuh)
  const jendela = T.filter((p) => p.t >= a && p.t <= z);
  const lon0 = jendela[0]?.lon ?? c.lon;
  const buka = (lon: number) => (lon < lon0 - 180 ? lon + 360 : lon > lon0 + 180 ? lon - 360 : lon);
  const lats = jendela.flatMap((p) => [p.lat, p.utara?.[0] ?? p.lat, p.selatan?.[0] ?? p.lat]);
  const lons = jendela.map((p) => buka(p.lon));
  const kot = (Array.isArray(params.kota) ? params.kota : []) as { nama: string; lat: number; lon: number }[];
  for (const k of kot) {
    lats.push(k.lat);
    lons.push(buka(k.lon));
  }
  // negara yang disebut wajib utuh di bingkai
  const sorot = (Array.isArray(params.sorot) ? params.sorot : []).map((n) => cariNegara(negara, String(n))).filter((x): x is Negara => !!x);
  for (const q of sorot.flatMap(titikNegara)) {
    lats.push(q.lat);
    lons.push(buka(q.lon));
  }
  const minLon = Math.min(...lons);
  const maxLon = Math.max(...lons);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  // satuan bidang: 1 = 45° ; bidang membentang bujur -180..540 (dua salinan) agar garis tanggal tidak memotong
  const S = 1 / 45;
  const X = (lon: number) => (lon + 180) * S - 8;
  const Y = (lat: number) => lat * S;
  const cx0 = X((minLon + maxLon) / 2);
  const cx = cx0 < -8 ? cx0 + 16 : cx0;
  const cy = Y((minLat + maxLat) / 2);
  // layar 9:16: lebar bingkai maks. 90° bujur agar tinggi bingkai tetap DI DALAM peta (tanpa tepi peta/langit kosong);
  // jalur yang lebih lebar diikuti kamera dari ujung ke ujung (bayangan tetap di dalam bingkai)
  const butuh = Math.max((maxLon - minLon) * S, ((maxLat - minLat) * S) / 1.4, 0.35) * 1.35;
  const lebar = Math.min(butuh, 1.7);
  const TAN = Math.tan((34 / 2) * (Math.PI / 180));
  const dist = lebar / 2 / (TAN * (1080 / 1920));
  const setengahTinggi = lebar / (1080 / 1920) / 2;
  // pusat bingkai sebagai fungsi waktu murni (kamera mengikuti bayangan; dipakai juga pengawas kamera & kabur gerak)
  const cxPada = (tt: number) => {
    if (butuh <= lebar) return cx;
    const c1 = pusatPada(data, a + (z - a) * clamp01((tt - 0.25) / Math.max(0.5, dur - 0.5)));
    const xa = X(buka(minLon)) + lebar / 2 / 1.35;
    const xb = X(buka(maxLon)) - lebar / 2 / 1.35;
    const lo = Math.min(xa, xb);
    const x = Math.min(Math.max(X(buka(c1.lon)), lo), Math.max(xa, xb));
    // geser satu salinan peta ditentukan SEKALI per adegan (dari ujung kiri), bukan per frame → tidak bisa melompat 360°
    return lo < -8 ? x + 16 : x;
  };
  const cyy = Math.min(Math.max(cy, -2 + setengahTinggi * 1.3), 2 - setengahTinggi * 1.3);
  bumi.siang.wrapS = THREE.RepeatWrapping;
  tex.wrapS = THREE.RepeatWrapping;
  mat.uniforms.uSiang.value = bumi.siang;
  mat.uniforms.uLaut.value = bumi.laut;
  mat.uniforms.uJalur.value = tex;
  mat.uniforms.uLon0.value = 0;
  mat.uniforms.uNow.value = (now - T[0].t) / (T[T.length - 1].t - T[0].t);
  // ada negara berbendera: jalur & bayangan digambar di lapisan atas supaya tidak tertutup bendera
  mat.uniforms.uK.value = sorot.length ? 0 : ramp(t, 0.1, 0.8);
  mat.uniforms.uKs.value = sorot.length ? 0 : ramp(t, 0.15, 0.7);
  mat.uniforms.uC.value.set((c.lat * Math.PI) / 180, (c.lon * Math.PI) / 180);
  mat.uniforms.uRu.value = Math.max(40, c.lebarKm / 2);
  mat.uniforms.uRp.value = c.rPenumbraKm;
  for (const k of ["uJalur", "uLon0", "uNow", "uC", "uRu", "uRp"]) matAtas.uniforms[k].value = mat.uniforms[k].value;
  matAtas.uniforms.uK.value = ramp(t, 0.1, 0.8);
  matAtas.uniforms.uKs.value = ramp(t, 0.15, 0.7);
  const pos = (lat: number, lon: number): [number, number, number] => {
    let x = X(buka(lon));
    if (x < -8) x += 16;
    return [x, Y(lat), 0.01];
  };
  const arahan: ArahanInti = (tt) => {
    const u2 = easeInOut(clamp01(tt / Math.max(0.5, dur)));
    const cxx = cxPada(tt);
    return { pos: new THREE.Vector3(cxx + 0.04 * lebar * (u2 - 0.5), cyy - dist * 0.1, dist * (1.08 - 0.08 * u2)), look: new THREE.Vector3(cxx, cyy, 0), fov: 34, roll: 0 };
  };
  const diPeta = (lat: number, lon: number) => () => new THREE.Vector3(...pos(lat, lon));
  const sisi = susunLabelAdegan(
    `gp:${tanggal}:${JSON.stringify([params.sorot, params.kota, params.dari, params.sampai])}`,
    [
      ...kot.map((k) => ({ nama: k.nama, tinggiPx: 30, di: diPeta(k.lat, k.lon) })),
    ],
    arahan,
    dur,
  );
  return (
    <PanggungLangit
      tex={texL}
      variasi={0.3}
      dur={dur}
      terangLangit={0.6}
      arahan={arahan}
    >
      {/* bidang 16 × 4 satuan = bujur -180..540, lintang -90..90 */}
      <mesh material={mat} position={[0, 0, 0]}>
        <planeGeometry args={[16, 4, 1, 1]} />
      </mesh>
      {sorot.length ? <BenderaBidangUcap xs={sorot} P={(lon, lat) => { const p = pos(lat, lon); return [p[0], p[1]]; }} mulai={Number(params.benderaMulai ?? 0.35)} /> : null}
      {sorot.length ? (
        <mesh material={matAtas} position={[0, 0, 0.004]} renderOrder={8}>
          <planeGeometry args={[16, 4, 1, 1]} />
        </mesh>
      ) : null}
      {kot.map((k, i) => {
        const p = pos(k.lat, k.lon);
        return (
          <group key={k.nama + i}>
            <mesh position={p}>
              <circleGeometry args={[lebar * 0.008, 16]} />
              <meshBasicMaterial color="#ffffff" toneMapped={false} />
            </mesh>
            <LabelNegara at={[p[0], p[1], 0.02]} nama={k.nama} warna="#ffd166" k={ramp(t, 0.5 + i * 0.2, 1.1 + i * 0.2)} tinggiPx={30} jangkar={sisi[i]} />
          </group>
        );
      })}
    </PanggungLangit>
  );
};
