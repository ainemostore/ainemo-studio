/**
 * TEMPLAT GEOGRAFI v6 ("Perspektif Dunia Nyata 3D"): `banding-luas` (dim-luas) + `ukur-bentang` (dim-lebar & dim-jarak).
 * Merombak total balok pink bernomor & lorong noise generik v5:
 *  - `banding-luas` (GABUNGAN OPSI A + B): memuat POLIGON ASLI wilayah dari Natural Earth (`negara-50m.json`) di atas
 *    BUMI FOTO SATELIT NASA (`BumiNyata`), menyorot permukaan asli + sapuan luas + GARIS BATAS PESISIR 3D BERCAHAYA
 *    + GARIS UKUR BENTANG GEODESIK melintang (+ GARIS SILUET ASLI PEMBANDING tanpa distorsi bila `bandingNegara` diisi).
 *    Cocok 100 % untuk Antartika (bidik Kutub Selatan penuh bebas distorsi Mercator) maupun negara/benua mana pun!
 *  - `ukur-bentang` mode "lebar": lanskap 3D penuh sampai cakrawala sesuai bioma (`es`/`tropis`/`gurun`/`vulkanik`) + garis ukur 2 arah.
 *  - `ukur-bentang` mode "jarak": topografi 3D penuh bervariasi (`pegunungan`, `gunung-api`/`retakan`, `sungai`, `lintasan`)
 *    agar tiap adegan jarak punya bentang alam otentik sesuai geografinya (bukan lorong hijau kembar!).
 * 100 % deterministik (useSec), tanpa useFrame/Math.random, bebas z-fighting & bebas balok pink.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { BumiNyata, hadapkan, useBumiTex } from "../bumi/bumi.tsx";
import { cariNegara, intiNegara, pusatNegara, tengahNegara, type Negara } from "../bumi/geo-core.ts";
import { lonLatVec, useGeo } from "../bumi/geo.tsx";
import {
  deteksiBioma,
  fbm2,
  formatSkala,
  GarisDimensi3D,
  num,
  PALET_BIOMA,
  PanggungAlam,
  Pelat3D,
  ridge2,
  str,
  type BiomaGeo,
} from "../alam/geo-skala.tsx";
import { airBioma, bahanMedan } from "../bahan/bahan-nyata.ts";
import { GunungApi, Hutan, RumputTinggi, type Tegak } from "../objek/objek-nyata.tsx";
import { clamp01, easeInOut, ramp, rnd } from "../../cinematic/look.ts";
import { PanggungBumi } from "../panggung/panggung-bumi.tsx";
import type { HudIsi } from "../panggung/hud-geo.tsx";
import { useSec, type CamKey } from "../../cinematic/stage.tsx";
import type { ArahanFn } from "../panggung/sutradara.tsx";
import { jarakBolaMuat, useSutradara, type ArahanGlobe } from "../panggung/sutradara.tsx";
import { temaById } from "../aturan/buku-visual.ts";
import { BenderaBola, JagaUtuh, punyaBendera, useKemajuan } from "../negara/bendera-negara.tsx";
import { useBendera } from "../negara/gaya-geo.tsx";
import { lookGelap, perdalamWarna, warnaTetap } from "../panggung/look-geo.ts";
import type { CineProps } from "../../cinematic/templates.tsx";

const EMAS = "#ffb347";
const SIAN = "#4ceeff";

// =====================================================================================================
// 1. TEMPLAT `banding-luas` (dim-luas) — GABUNGAN OPSI A (SOROT ASLI) + B (GARIS BATAS & BENTANG) DI BUMI NYATA
// =====================================================================================================
type LL = { lon: number; lat: number };

const unitLL = (p: LL) => {
  const la = (p.lat * Math.PI) / 180;
  const lo = (p.lon * Math.PI) / 180;
  return new THREE.Vector3(Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo));
};
const toLLVec = (v: THREE.Vector3): LL => ({
  lat: (Math.asin(Math.max(-1, Math.min(1, v.y / Math.max(1e-6, v.length())))) * 180) / Math.PI,
  lon: (Math.atan2(v.z, v.x) * 180) / Math.PI,
});
const basisBola = (p: LL) => {
  const la = (p.lat * Math.PI) / 180;
  const lo = (p.lon * Math.PI) / 180;
  const u = new THREE.Vector3(Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo));
  const east = new THREE.Vector3(-Math.sin(lo), 0, Math.cos(lo));
  const north = new THREE.Vector3(-Math.sin(la) * Math.cos(lo), Math.cos(la), -Math.sin(la) * Math.sin(lo));
  return { u, east, north };
};
const geserBola = (
  v: THREE.Vector3,
  b0: { u: THREE.Vector3; east: THREE.Vector3; north: THREE.Vector3 },
  b1: { u: THREE.Vector3; east: THREE.Vector3; north: THREE.Vector3 },
) => {
  const de = v.dot(b0.east);
  const dn = v.dot(b0.north);
  const du = v.dot(b0.u);
  return new THREE.Vector3(
    b1.east.x * de + b1.north.x * dn + b1.u.x * du,
    b1.east.y * de + b1.north.y * dn + b1.u.y * du,
    b1.east.z * de + b1.north.z * dn + b1.u.z * du,
  );
};

/** jarak lingkaran besar (km) antara dua koordinat */
const jarakKm = (a: LL, b: LL) => {
  const va = unitLL(a);
  const vb = unitLL(b);
  return Math.round(va.angleTo(vb) * 6371);
};

const BENUA_FILTER: Record<string, string> = {
  afrika: "Africa",
  eropa: "Europe",
  asia: "Asia",
  amerikautara: "North America",
  amerikaselatan: "South America",
  oseania: "Oceania",
  antartika: "Antarctica",
  antarktika: "Antarctica",
};

const normStr = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");

/** temukan poligon target nyata dari `params.negara` atau nama dalam `params.lokasi` */
const cariTargetLuas = (negaraList: Negara[], negaraParam: string, lokasi: string): { target: Negara[]; nama: string; isKutub: boolean; fokus: LL } => {
  const kandidat = [negaraParam, lokasi, ...lokasi.split(/[\s·\-–—,]+/)].map((x) => x.trim()).filter((x) => x.length >= 3);
  for (const q of kandidat) {
    const k = normStr(q);
    if (k === "antartika" || k === "antarktika" || k === "antarctica") {
      const ata = negaraList.find((x) => x.a3 === "ATA");
      if (ata) return { target: [ata], nama: "ANTARTIKA", isKutub: true, fokus: { lon: 15, lat: -89.4 } };
    }
    if (BENUA_FILTER[k]) {
      const members = negaraList.filter((x) => x.c === BENUA_FILTER[k]);
      if (members.length) {
        const avg = members.reduce((acc, m) => acc.add(unitLL({ lon: m.lx, lat: m.ly })), new THREE.Vector3());
        return { target: members, nama: q.toUpperCase(), isKutub: false, fokus: toLLVec(avg) };
      }
    }
    const hit = cariNegara(negaraList, q);
    if (hit) {
      const isAta = hit.a3 === "ATA";
      return {
        target: [hit],
        nama: (hit.id || hit.n).toUpperCase(),
        isKutub: isAta,
        fokus: isAta ? { lon: 15, lat: -89.4 } : pusatNegara(hit),
      };
    }
  }
  // khusus pulau di Indonesia (mis. Kalimantan/Sumatra/Papua/Jawa) → fokus pada koordinat pulau di Indonesia
  const lok = lokasi.toLowerCase();
  const idn = negaraList.find((x) => x.a3 === "IDN");
  if (idn && /\b(kalimantan|borneo|sumatra|sumatera|jawa|sulawesi|papua)\b/.test(lok)) {
    const fPulau: Record<string, LL> = {
      kalimantan: { lon: 114.5, lat: 0.5 },
      borneo: { lon: 114.5, lat: 0.5 },
      sumatra: { lon: 101.5, lat: -0.5 },
      sumatera: { lon: 101.5, lat: -0.5 },
      jawa: { lon: 110.0, lat: -7.3 },
      sulawesi: { lon: 120.5, lat: -1.8 },
      papua: { lon: 138.0, lat: -4.2 },
    };
    const key = Object.keys(fPulau).find((k) => lok.includes(k)) ?? "kalimantan";
    return { target: [idn], nama: lokasi.toUpperCase(), isKutub: false, fokus: fPulau[key] };
  }
  const ata = negaraList.find((x) => x.a3 === "ATA") ?? negaraList[0];
  return { target: [ata], nama: (lokasi || ata.id || ata.n).toUpperCase(), isKutub: ata.a3 === "ATA", fokus: ata.a3 === "ATA" ? { lon: 15, lat: -89.4 } : pusatNegara(ata) };
};

/** tekstur sorot luas resolusi tinggi (4096×2048) di atas permukaan bola Bumi nyata */
const luasTexCache = new Map<string, THREE.CanvasTexture>();
const buatLuasTex = (semua: Negara[], target: Negara[], warnaIsi: string) => {
  const key = `luas-v7-bersih:${target.map((x) => x.a3).join(",")}|${warnaIsi}`;
  const hit = luasTexCache.get(key);
  if (hit) return hit;
  const W = 4096;
  const H = 2048;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d")!;
  const X = (lon: number) => ((lon + 180) / 360) * W;
  const Y = (lat: number) => ((90 - lat) / 180) * H;
  const path = (x: Negara) => {
    ctx.beginPath();
    for (const poly of x.g)
      for (const ring of poly)
        ring.forEach(([lon, lat], i) => {
          if (i === 0 || Math.abs(lon - ring[i - 1][0]) > 180) ctx.moveTo(X(lon), Y(lat));
          else ctx.lineTo(X(lon), Y(lat));
        });
  };
  const tgtSet = new Set(target.map((x) => x.a3 + x.n));
  // garis batas tipis gelap transparan di negara latar (0 garis putih!)
  for (const x of semua) {
    if (tgtSet.has(x.a3 + x.n)) continue;
    path(x);
    ctx.strokeStyle = "rgba(8, 22, 42, 0.24)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  // sorotan warna bersih wilayah target (GARIS_PUTIH_NEGARA = false: 0 garis putih!)
  for (const x of target) {
    path(x);
    ctx.shadowColor = warnaIsi;
    ctx.shadowBlur = 10;
    ctx.globalAlpha = 0.56;
    ctx.fillStyle = warnaIsi;
    ctx.fill("evenodd");
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  luasTexCache.set(key, tex);
  return tex;
};

/** bangun geometri garis batas pesisir 3D presisi tepat di permukaan bola (bebas distorsi kutub!) */
const batasBolaGeo = (polys: number[][][][][], R: number, transform?: (ll: LL) => LL) => {
  const pts: number[] = [];
  for (const g of polys)
    for (const poly of g)
      for (const ring of poly) {
        if (ring.length < 2) continue;
        for (let i = 1; i < ring.length; i++) {
          const p0 = transform ? transform({ lon: ring[i - 1][0], lat: ring[i - 1][1] }) : { lon: ring[i - 1][0], lat: ring[i - 1][1] };
          const p1 = transform ? transform({ lon: ring[i][0], lat: ring[i][1] }) : { lon: ring[i][0], lat: ring[i][1] };
          const a = lonLatVec(p0.lon, p0.lat, R);
          const b = lonLatVec(p1.lon, p1.lat, R);
          if (a.distanceTo(b) > R * 0.45) continue;
          pts.push(a.x, a.y, a.z, b.x, b.y, b.z);
        }
      }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  return geo;
};

/** bangun lengkung garis ukur geodesik di permukaan bola dari A ke B */
const busurBolaPts = (a: LL, b: LL, R: number, seg = 64) => {
  const va = unitLL(a);
  const vb = unitLL(b);
  const ang = va.angleTo(vb);
  const axis = new THREE.Vector3().crossVectors(va, vb).normalize();
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= seg; i++) {
    const u = i / seg;
    const v = ang < 1e-5 ? va.clone() : va.clone().applyAxisAngle(axis, ang * u);
    const ll = toLLVec(v);
    pts.push(lonLatVec(ll.lon, ll.lat, R * (1 + 0.008 + Math.sin(u * Math.PI) * 0.018)));
  }
  return pts;
};

export const BandingLuas: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const { rencana } = useSutradara();
  const tema = temaById(rencana?.tema);
  const aksen = tema?.aksen ?? EMAS;

  const texBumi = useBumiTex();
  const geoData = useGeo("negara-50m");
  const negaraList = (geoData?.[0] as Negara[] | undefined) ?? null;

  const negaraParam = str(params.negara, "");
  const lokasi = str(params.lokasi, negaraParam || "ANTARTIKA");
  const bandingParam = str(params.bandingNegara, "");
  const bentangMinta = num(params.bentangKm, 0);
  /** tanpaUkur: true = sembunyikan garis ukur & pelat angka bentang (bila narasi adegan tidak menyebut angka itu) */
  const tanpaUkur = params.tanpaUkur === true;

  const penuh = rencana?.hudPenuh ?? null;
  const tSelesai = penuh !== null ? Math.max(1.8, Math.min(dur - 0.5, penuh)) : Math.max(2.2, dur * 0.75);
  const progres = ramp(t, 0.25, tSelesai);
  const p = easeInOut(clamp01(progres));

  const R = 2.2;

  const maju = useKemajuan(0.1);
  const benderaSiap = useBendera(negaraList ? cariTargetLuas(negaraList, negaraParam, lokasi).target.slice(0, 1).map((x) => x.a3) : [], !!negaraList);

  const info = useMemo(() => {
    if (!negaraList) return null;
    const tgt = cariTargetLuas(negaraList, negaraParam, lokasi);
    // Look A "Sinematik gelap" (UJI, belum ACC): isi wilayah = warna tetap & pekat per negara/benua, bukan aksen pucat tema
    const kodeIsi = /afrika|africa/i.test(negaraParam + lokasi) ? "AFR" : tgt.target[0]?.a3 ?? negaraParam;
    const benderaTgt = tgt.target.length === 1 && benderaSiap && punyaBendera(tgt.target[0].a3) ? tgt.target[0] : null;
    const sorotTex = buatLuasTex(negaraList, benderaTgt ? [] : tgt.target, lookGelap() ? perdalamWarna(warnaTetap(kodeIsi)) : aksen);

    // tentukan 2 titik bentang melintang nyata untuk garis ukur geodesik (Opsi B)
    let ujungA: LL;
    let ujungB: LL;
    if (tgt.isKutub) {
      // Antartika: bentang nyata dari Semenanjung Antartika barat (-62, -68) ke Antartika Timur (+118, -67) ~ 4.500 km
      ujungA = { lon: -62, lat: -68.5 };
      ujungB = { lon: 118, lat: -67.5 };
    } else {
      const semuaPts = tgt.target.flatMap((x) => intiNegara(x).flatMap((p0) => p0[0]));
      let minLon = 999;
      let maxLon = -999;
      let pMin: LL = tgt.fokus;
      let pMax: LL = tgt.fokus;
      for (const [lo, la] of semuaPts) {
        const dlo = (((lo - tgt.fokus.lon + 540) % 360) - 180);
        if (dlo < minLon) {
          minLon = dlo;
          pMin = { lon: lo, lat: la };
        }
        if (dlo > maxLon) {
          maxLon = dlo;
          pMax = { lon: lo, lat: la };
        }
      }
      ujungA = pMin;
      ujungB = pMax;
    }

    const bentangKm = bentangMinta > 0 ? bentangMinta : Math.max(200, Math.round(jarakKm(ujungA, ujungB) / 50) * 50);
    const ptsBusur = busurBolaPts(ujungA, ujungB, R, 64);

    // opsional: garis siluet asli wilayah pembanding bila disebut narasi (Opsi B lanjutan — bebas distorsi bola!)
    let batasBanding: THREE.BufferGeometry | null = null;
    let namaBanding = "";
    if (bandingParam) {
      const bNeg = cariNegara(negaraList, bandingParam);
      if (bNeg) {
        const cB = tengahNegara(bNeg.g);
        const b0 = basisBola(cB);
        const b1 = basisBola(tgt.fokus);
        batasBanding = batasBolaGeo([intiNegara(bNeg)], R * 1.011, (ll) => toLLVec(geserBola(unitLL(ll), b0, b1)));
        namaBanding = (bNeg.id || bNeg.n).toUpperCase();
      }
    }

    // titik tepi seluruh wilayah: kamera dijauhkan sampai SEMUANYA di dalam layar (pemilik 2026-12-22 "objek wajib penuh")
    const semuaLL = tgt.target.flatMap((x) => intiNegara(x).flatMap((p0) => p0[0]));
    const langkah = Math.max(1, Math.floor(semuaLL.length / 400));
    const titik = semuaLL.filter((_, i) => i % langkah === 0).map(([lo, la]) => lonLatVec(lo, la, R));
    return { ...tgt, benderaTgt, titik, sorotTex, ujungA, ujungB, bentangKm, ptsBusur, batasBanding, namaBanding };
  }, [negaraList, negaraParam, lokasi, aksen, bandingParam, bentangMinta, benderaSiap]);

  // bangun kurva busur ukur progresif sesuai `p`
  const geoBusurKini = useMemo(() => {
    if (!info || p < 0.03) return null;
    const nAktif = Math.max(2, Math.floor(p * (info.ptsBusur.length - 1)) + 1);
    const subPts = info.ptsBusur.slice(0, nAktif);
    const curve = new THREE.CatmullRomCurve3(subPts);
    return new THREE.TubeGeometry(curve, Math.max(12, nAktif * 2), 0.015, 8, false);
  }, [info, p]);

  const mats = useMemo(
    () => ({
      batasBanding: new THREE.LineBasicMaterial({ color: SIAN, transparent: true, opacity: 0.95, depthWrite: false }),
      busur: new THREE.MeshBasicMaterial({ color: SIAN, toneMapped: false }),
      titik: new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false }),
      ring: new THREE.MeshBasicMaterial({ color: aksen, transparent: true, opacity: 0.6, side: THREE.DoubleSide, toneMapped: false, depthWrite: false }),
    }),
    [aksen],
  );

  // pencahayaan matahari depan-kiri-atas agar Antartika di Kutub Selatan & benua mana pun selalu TERANG TAJAM
  const sunLuas = useMemo(() => new THREE.Vector3(-0.48, 0.36, 0.8).normalize(), []);

  // KAMERA PULL-OUT ORBITAL: mulai menyorot dekat wujud asli daratan → tarik mundur halus memperlihatkan skala raksasa di Bumi!
  const jarakMin = useMemo(() => {
    if (!info) return 5.45;
    // semua titik wilayah utuh pada putaran awal, tengah, akhir (kamera bergeser ±0,35 ke samping)
    const pts = [0, 0.5, 1].flatMap((u) => {
      const rot = hadapkan(info.fokus.lon, info.fokus.lat, (u - 0.5) * dur * 0.045, 0.04);
      return info.titik.map((p0) => p0.clone().applyQuaternion(rot));
    });
    return Math.max(5.45, jarakBolaMuat(pts, 34, 0.88, 0.1));
  }, [info, dur]);
  const arahan = useMemo<ArahanFn>(() => {
    const fn: ArahanGlobe = (tt: number) => {
      const u = clamp01(tt / Math.max(0.5, dur));
      const k = 0.45 * u + 0.55 * easeInOut(u);
      const dist = jarakMin + Math.max(0.35, Math.min(jarakMin > 5.5 ? 0.8 : 1.95, 9.2 - jarakMin)) * k;
      const x = -0.35 + 0.7 * k;
      const y = 0.28 + 0.14 * Math.sin(k * Math.PI);
      return {
        pos: new THREE.Vector3(x, y, dist),
        look: new THREE.Vector3(0, 0.08, 0),
        fov: 34,
        roll: 0,
        up: new THREE.Vector3(0, 1, 0),
      };
    };
    fn.isiMin = jarakMin > 8.5 ? 0.5 : undefined;
    return fn;
  }, [dur, jarakMin]);

  const shots = useMemo<CamKey[][]>(() => [[{ t: 0, pos: [0, 0.25, 6.2], look: [0, 0, 0], fov: 34 }]], []);

  if (!texBumi || !info || !benderaSiap) return null;

  const rotGlobe = hadapkan(info.fokus.lon, info.fokus.lat, (t - dur * 0.5) * 0.045, 0.04);
  const ptA = lonLatVec(info.ujungA.lon, info.ujungA.lat, R * 1.018);
  const ptB = lonLatVec(info.ujungB.lon, info.ujungB.lat, R * 1.018);
  const ptMidWorld = info.ptsBusur[Math.floor(info.ptsBusur.length / 2)].clone().multiplyScalar(1.035).applyQuaternion(rotGlobe);
  const labelPos: [number, number, number] = [
    Math.max(-0.55, Math.min(0.55, ptMidWorld.x)),
    Math.max(-0.35, Math.min(0.45, ptMidWorld.y + 0.16)),
    Math.max(R * 1.04, ptMidWorld.z + 0.08),
  ];
  // cincin sapuan luas menyapu permukaan asli daratan di bola
  const sweepR = 0.18 + 0.92 * ((t * 0.45) % 1);
  const sweepOp = (1 - ((t * 0.45) % 1)) * 0.52;
  const ptPusat = lonLatVec(info.fokus.lon, info.fokus.lat, R * 1.012);
  const qPusat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), ptPusat.clone().normalize());

  return (
    <PanggungBumi shots={shots} floor={-3.2} hud={params.hud && typeof params.hud === "object" ? (params.hud as HudIsi) : null} dur={dur} arahan={arahan} radiusBola={R} batasLihat={null} tanpaBlur>
      <BumiNyata tex={texBumi} fokus={info.fokus} rot={rotGlobe} sun={sunLuas} radius={R} awanGeser={t * 0.0012} malam={0.45}>
        {/* Opsi A: lapisan sorotan poligon asli daratan di atas foto satelit bumi (0 garis putih!) */}
        <mesh renderOrder={5}>
          <sphereGeometry args={[R * 1.004, 160, 112]} />
          <meshBasicMaterial map={info.sorotTex} transparent opacity={0.9 * ramp(t, 0.1, 0.6)} depthWrite={false} toneMapped />
        </mesh>

        {info.benderaTgt ? <BenderaBola xs={[{ x: info.benderaTgt, warna: aksen }]} R={R} bendera={maju.bendera} tepi={maju.tepi} /> : <JagaUtuh id={info.nama} titik={info.titik} bola />}

        {/* sapuan gelombang pindai luas di permukaan asli wilayah */}
        <mesh position={ptPusat} quaternion={qPusat} renderOrder={8}>
          <ringGeometry args={[sweepR, sweepR + 0.032, 64]} />
          <meshBasicMaterial color={aksen} transparent opacity={sweepOp} side={THREE.DoubleSide} toneMapped={false} depthWrite={false} />
        </mesh>

        {/* Opsi B: garis ukur bentang geodesik melintang dari pantai ke pantai */}
        {geoBusurKini && !tanpaUkur ? <mesh geometry={geoBusurKini} material={mats.busur} renderOrder={9} /> : null}
        {tanpaUkur ? null : <mesh position={ptA} material={mats.titik} renderOrder={10}><sphereGeometry args={[0.042, 12, 12]} /></mesh>}
        {p > 0.85 && !tanpaUkur ? <mesh position={ptB} material={mats.titik} renderOrder={10}><sphereGeometry args={[0.042, 12, 12]} /></mesh> : null}

        {/* Opsi B lanjutan: garis siluet asli wilayah pembanding (HANYA bila bandingNegara diisi & disebut narasi!) */}
        {info.batasBanding ? <lineSegments geometry={info.batasBanding} material={mats.batasBanding} renderOrder={11} /> : null}
      </BumiNyata>

      {/* label bentang geodesik menghadap lurus kamera di ruang dunia (ringkas & aman di atas subtitle!) */}
      {tanpaUkur ? null : <Pelat3D
        pos={labelPos}
        judul={`↔ ±${info.bentangKm.toLocaleString("id-ID")} KM`}
        sub={info.namaBanding ? `vs ${info.namaBanding}` : info.nama}
        aksen={SIAN}
        tinggi={0.21}
        muncul={ramp(progres, 0.45, 0.82)}
      />}
    </PanggungBumi>
  );
};

// =====================================================================================================
// 2. TEMPLAT `ukur-bentang` (dim-lebar & dim-jarak) — LANSKAP 3D PENUH SESUAI BIOMA & TOPOGRAFI NYATA
// =====================================================================================================
const AlamLebar: React.FC<{
  jenisBentang: string;
  bioma: BiomaGeo;
  nilai: number;
  satuan: string;
  lokasi: string;
  tepiKiri: string;
  tepiKanan: string;
  progres: number;
  t: number;
  aksen: string;
}> = ({ jenisBentang, bioma, nilai, satuan, lokasi, tepiKiri, tepiKanan, progres, t, aksen }) => {
  const kawah = jenisBentang === "kawah" || jenisBentang === "pulau";
  const rawa = jenisBentang === "rawa" || jenisBentang === "delta";
  const tanjung = jenisBentang === "tanjung";
  const kutub = bioma === "es";
  const gurun = bioma === "gurun" || jenisBentang === "terusan";
  // lanskap bentang luas penuh sampai cakrawala (78×78 unit)
  const { geoMedan, pohon, rumput } = useMemo(() => {
    const pohon: Tegak[] = [];
    const rumput: { x: number; y: number; z: number; s: number }[] = [];
    const g = new THREE.PlaneGeometry(78, 78, 220, 220);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const n = (fbm2(x * 0.14 + 5, z * 0.14 + 3, 51, 4) - 0.5) * 1.6;
      let y = 0.2;
      if (kawah) {
        const r = Math.hypot(x, z);
        const bibir = Math.exp(-Math.pow((r - 5.2) / (r > 5.2 ? 3.6 : 1.5), 2)) * (3.3 + ridge2(x * 0.5 + 3, z * 0.5 + 7, 67, 4) * 1.1);
        const dalam = r < 4.8 ? -1.8 * (1 - Math.pow(r / 4.8, 2)) : 0;
        y = 1.2 + bibir + dalam + n * 0.8;
        if (r < 4.5) c.setRGB(0.24, 0.23, 0.25);
        else c.setRGB(0.46 + bibir * 0.1, 0.38 + bibir * 0.08, 0.3 + bibir * 0.06);
      } else if (rawa) {
        // rawa/delta: petak lumpur rendah berselang-seling dengan alur air dangkal yang berkelok
        const alur = Math.abs(fbm2(x * 0.16 + 9, z * 0.16 + 4, 58, 4) - 0.5) * 2;
        const utama = clamp01((Math.abs(x - Math.sin(z * 0.16) * 1.6) - 1.1) / 1.4);
        y = 0.1 + utama * (clamp01((alur - 0.05) / 0.22) * 0.62 + n * 0.18);
      } else if (tanjung) {
        // tanjung: daratan meruncing dari cakrawala ke laut, tepinya tebing
        const lebarT = 4.6 * clamp01((7.5 - z) / 9) ** 0.7 + clamp01((-z - 6) / 22) * 9;
        const tepi = clamp01((lebarT - Math.abs(x - Math.sin(z * 0.2) * 0.7) + n * 0.9) / 1.3);
        y = -0.9 + tepi ** 0.6 * (2.1 + clamp01((4 - z) / 16) * (1 + ridge2(x * 0.16 + 2, z * 0.16 + 8, 63, 4) * 3.4)) + n * 0.4 * tepi;
      } else {
        const kelok = Math.sin(z * 0.11) * 1.4;
        const dist = Math.abs(x - kelok);
        const tepi = clamp01((dist - 4.4) / 2.2);
        const bukit = tepi * (1.4 + ridge2(x * 0.12 + 2, z * 0.12 + 8, 63, 4) * 5.2);
        y = tepi > 0.02 ? 0.35 + bukit + n * 0.6 * tepi : -0.5;
        if (tepi < 0.06) c.setRGB(0.08, 0.28, 0.44);
        else if (kutub) c.setRGB(0.76 + 0.2 * clamp01(bukit / 5), 0.86 + 0.12 * clamp01(bukit / 5), 0.96);
        else if (gurun) c.setRGB(0.7 + 0.16 * clamp01(bukit / 5), 0.52 + 0.14 * clamp01(bukit / 5), 0.32 + 0.08 * clamp01(bukit / 5));
        else c.setRGB(0.16 + 0.18 * clamp01(bukit / 5), 0.42 + 0.2 * clamp01(bukit / 5), 0.2 + 0.08 * clamp01(bukit / 5));
      }
      // tumbuhan nyata di tepi air: bakau (rawa), pohon rimbun (tropis), cemara (gunung)
      const acak = rnd(i, 501);
      if (!kawah && z < 13 && z > -26 && Math.abs(x) < 17) {
        if (rawa && y > 0.42 && y < 0.95 && acak < 0.2) pohon.push({ x, y, z, h: 1.0 + rnd(i, 502) * 0.9, s: 1.15 });
        else if (!rawa && (bioma === "tropis" || bioma === "gunung") && y > 0.75 && y < 4.2 && acak < 0.17) pohon.push({ x, y, z, h: 0.5 + rnd(i, 502) * 0.5, s: bioma === "tropis" ? 1.2 : 1 });
        if (rawa && y > 0.36 && y < 0.62 && z > -14) for (let k = 0; k < 2; k++) rumput.push({ x: x + (rnd(i, 503 + k) - 0.5) * 0.35, y, z: z + (rnd(i, 506 + k) - 0.5) * 0.35, s: 0.55 });
      }
      pos.setY(i, y);
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    return { geoMedan: g, pohon, rumput };
  }, [kawah, kutub, gurun, rawa, tanjung, bioma]);

  const mats = useMemo(
    () => ({
      medan: bahanMedan(kawah ? "vulkanik" : rawa ? "rawa" : gurun ? "gurun" : bioma, { y0: 0, y1: kawah ? 6 : 7.5, skala: 0.9, ...(kawah ? {} : { basah: 0.45 }) }),
      air: airBioma(PALET_BIOMA[gurun ? "gurun" : bioma], rawa ? { skala: 1.8, ombak: 0.3, buih: 0, dalam: "#26301f", dangkal: "#4b5230", langit: "#a9bfc0" } : { skala: 1.4, ombak: 0.8 }),
    }),
    [bioma, gurun, kawah, rawa],
  );
  mats.air.uniforms.uT.value = t;

  const yUkur = kawah ? 4.8 : 1.1;
  const xBentang = kawah ? 5.2 : tanjung ? 3.75 : 4.55;
  const labelDim = formatSkala(nilai, satuan);

  return (
    <group>
      <mesh geometry={geoMedan} material={mats.medan} receiveShadow />
      {pohon.length ? <Hutan jenis={rawa ? "bakau" : bioma === "tropis" ? "rimbun" : "cemara"} tempat={pohon} /> : null}
      {rumput.length ? <RumputTinggi tempat={rumput} /> : null}
      {!kawah ? (
        <mesh position={[0, 0.45, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.air}>
          <planeGeometry args={[120, 120]} />
        </mesh>
      ) : null}

      <GarisDimensi3D
        dari={[-xBentang, yUkur, 0.5]}
        ke={[xBentang, yUkur, 0.5]}
        label={labelDim}
        sub={lokasi}
        progres={progres}
        aksen={SIAN}
        tinggiPatok={1.9}
        skala={1.45}
      />

      {tepiKiri ? <Pelat3D pos={[-xBentang + 0.7, yUkur + 0.85, 2.2]} judul={tepiKiri} aksen={aksen} tinggi={0.55} muncul={ramp(progres, 0.06, 0.28)} /> : null}
      {tepiKanan ? <Pelat3D pos={[xBentang - 0.7, yUkur + 0.85, 2.2]} judul={tepiKanan} aksen={aksen} tinggi={0.55} muncul={ramp(progres, 0.52, 0.84)} /> : null}
    </group>
  );
};

const AlamJarak: React.FC<{
  jenisJarak: string;
  bioma: BiomaGeo;
  nilai: number;
  satuan: string;
  lokasi: string;
  dariNama: string;
  keNama: string;
  progres: number;
  aksen: string;
}> = ({ jenisJarak, bioma, nilai, satuan, lokasi, dariNama, keNama, progres, aksen }) => {
  const p = easeInOut(clamp01(progres));
  const isGunungApi = jenisJarak === "gunung-api" || jenisJarak === "retakan";
  const isPegunungan = jenisJarak === "pegunungan";
  const kutub = bioma === "es";

  const Z0 = 14.0;
  const Z1 = -26.0;
  const panjang = Z0 - Z1;

  // seed deterministik dari nama lokasi agar 2 pegunungan berbeda (mis. Transantartika vs Gamburtsev) punya kontur unik!
  const seedLok = useMemo(() => {
    let h = 17;
    for (let i = 0; i < lokasi.length; i++) h = (h * 31 + lokasi.charCodeAt(i)) % 997;
    return h;
  }, [lokasi]);
  const fasaX = (seedLok % 13) * 0.45;
  const arahX = seedLok % 2 === 0 ? 1 : -1;

  const t = useSec();
  const adaSungai = jenisJarak === "sungai";

  // topografi 3D penuh 140×176 tajam sampai cakrawala dengan slope-based snow/rock shading + AO (0 sel kosong!)
  const geoMedan = useMemo(() => {
    const NX = 240;
    const NZ = 300;
    const g = new THREE.PlaneGeometry(78, 104, NX, NZ);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const hs = new Float32Array(pos.count);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const jalurX = Math.sin(z * 0.11 + fasaX) * 2.2 * arahX;
      const d = Math.abs(x - jalurX);
      const rid1 = ridge2(x * 0.16 + 7 + (seedLok % 17), z * 0.14 + 2, 77, 5);
      const rid2 = ridge2(x * 0.38 + 2, z * 0.36 + 5, 131, 3);
      const n = (fbm2(x * 0.22 + 3, z * 0.22 + 5, 19, 3) - 0.5) * 0.9;
      let y = 0.5;

      if (isPegunungan) {
        // rantai pegunungan alpine tajam menjulang sepanjang jalur — melandai di depan kamera (z > Z0) agar lensa tak pernah terhalang!
        const depanFade = clamp01((Z0 + 3.0 - z) / 9.0);
        const punggung = Math.exp(-(d * d) / 40) * (4.6 + rid1 * 5.2 + rid2 * 1.3) * depanFade;
        const samping = (rid1 * 2.9 + rid2 * 0.85) * (0.35 + 0.65 * depanFade);
        y = 0.6 + punggung + samping + n;
      } else if (isGunungApi) {
        // zona retakan tektonik: lembah retakan vulkanik bergerigi + tebing basal & es di kiri-kanan
        const retak = clamp01((d - 1.5) / 6.2);
        y = 0.4 + retak * (2.8 + rid1 * 4.8 + rid2 * 1.2) + rid2 * 0.9 + n * 0.65;
      } else {
        // lembah sungai / lintasan benua luas sesuai bioma
        const tepi = clamp01((d - 2.0) / 7.5);
        y = 0.2 + tepi * (1.8 + rid1 * 4.4 + rid2 * 0.9) + n * 0.6;
      }
      hs[i] = y;
      pos.setY(i, y);
    }
    g.computeVertexNormals();

    const norm = g.attributes.normal as THREE.BufferAttribute;
    const lava = new Float32Array(pos.count);
    const col = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = hs[i];
      const ny = clamp01(norm.getY(i));
      const jalurX = Math.sin(z * 0.11 + fasaX) * 2.2 * arahX;
      const d = Math.abs(x - jalurX);

      if (isPegunungan) {
        const k = clamp01(y / 11.2);
        // tebing terjal menampakkan granit biru-gelap kontras tinggi vs salju cemerlang di lereng landai!
        const salju = clamp01((ny - 0.54) * 3.6 + (k - 0.44) * 1.35);
        if (kutub) {
          const rR = 0.18 + 0.16 * k;
          const rG = 0.26 + 0.2 * k;
          const rB = 0.39 + 0.24 * k;
          c.setRGB(rR + (0.93 - rR) * salju, rG + (0.97 - rG) * salju, rB + (1.0 - rB) * salju);
        } else {
          const rR = 0.24 + 0.22 * k;
          const rG = 0.32 + 0.2 * k;
          const rB = 0.26 + 0.22 * k;
          c.setRGB(rR + (0.92 - rR) * salju, rG + (0.95 - rG) * salju, rB + (0.98 - rB) * salju);
        }
      } else if (isGunungApi) {
        const retak = clamp01((d - 1.5) / 6.2);
        lava[i] = Math.exp(-(d * d) / 1.6);
        const uratLava = Math.exp(-(d * d) / 3.4) * (0.55 + 0.45 * ridge2(x * 0.55, z * 0.45, 91, 3));
        const salju = clamp01((ny - 0.58) * 3.2) * retak;
        if (kutub) {
          c.setRGB(
            Math.min(1, 0.16 + 0.24 * retak + salju * 0.52 + uratLava * 0.92),
            Math.min(1, 0.22 + 0.32 * retak + salju * 0.52 + uratLava * 0.36),
            Math.min(1, 0.34 + 0.36 * retak + salju * 0.32 + uratLava * 0.08),
          );
        } else {
          c.setRGB(
            Math.min(1, 0.18 + 0.2 * retak + uratLava * 0.92),
            Math.min(1, 0.15 + 0.16 * retak + uratLava * 0.32),
            Math.min(1, 0.18 + 0.14 * retak),
          );
        }
      } else {
        const tepi = clamp01((d - 2.0) / 7.5);
        if (d < 1.8) c.setRGB(0.08, 0.34, 0.54);
        else if (kutub) c.setRGB(0.68 + 0.26 * tepi, 0.82 + 0.16 * tepi, 0.94 + 0.06 * tepi);
        else if (bioma === "gurun") c.setRGB(0.66 + 0.18 * tepi, 0.48 + 0.14 * tepi, 0.3 + 0.08 * tepi);
        else c.setRGB(0.18 + 0.18 * tepi, 0.44 + 0.18 * tepi, 0.22 + 0.08 * tepi);
      }

      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    g.setAttribute("aLava", new THREE.BufferAttribute(lava, 1));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  }, [isPegunungan, isGunungApi, kutub, bioma, seedLok, fasaX, arahX]);

  // kurva lintasan 3D di atas punggung/retakan
  const { pts, segs, gunungApiList } = useMemo(() => {
    const N = 60;
    const arr: THREE.Vector3[] = [];
    for (let i = 0; i <= N; i++) {
      const f = i / N;
      const z = Z0 - f * panjang;
      const x = Math.sin(z * 0.11 + fasaX) * 2.2 * arahX;
      const y = isPegunungan ? 7.8 + Math.sin(f * Math.PI * 3) * 0.6 : isGunungApi ? 1.55 : 1.45;
      arr.push(new THREE.Vector3(x, y, z));
    }
    const s = [];
    for (let i = 0; i < N; i++) {
      const a = arr[i];
      const b = arr[i + 1];
      const mid = a.clone().lerp(b, 0.5);
      const len = a.distanceTo(b);
      const dir = b.clone().sub(a).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      s.push({ mid, len, q, f: (i + 1) / N });
    }
    // 13 kerucut gunung berapi & kaldera magma stabil (anti-kedip saat kamera melintas!)
    const volcs = isGunungApi
      ? Array.from({ length: 13 }, (_, i) => {
          const f = i / 12;
          const z = Z0 - 1.5 - f * (panjang - 1.5);
          const jx = Math.sin(z * 0.11 + fasaX) * 2.2 * arahX;
          const side = (i % 2 === 0 ? 1 : -1) * (2.6 + rnd(i, 811) * 1.5);
          const h = 1.7 + rnd(i, 812) * 2.2;
          const r = 1.15 + rnd(i, 813) * 0.95;
          return { x: jx + side, z, h, r, f };
        })
      : [];
    return { pts: arr, segs: s, gunungApiList: volcs };
  }, [panjang, isPegunungan, isGunungApi, fasaX, arahX]);

  const idxUjung = Math.min(pts.length - 1, Math.floor(p * (pts.length - 1)));
  const ujung = pts[idxUjung];

  const mats = useMemo(
    () => ({
      medan: bahanMedan(isGunungApi && !kutub ? "vulkanik" : bioma, { y0: 0, y1: isPegunungan ? 11.2 : 8, skala: 0.8, lava: isGunungApi, ...(adaSungai ? { basah: 0.5 } : {}) }),
      sungai: airBioma(PALET_BIOMA[bioma], { skala: 1.6, ombak: 0.7 }),
      jalur: new THREE.MeshBasicMaterial({ color: isGunungApi ? "#ff8844" : SIAN, toneMapped: false }),
      jalurRedup: new THREE.MeshBasicMaterial({ color: isGunungApi ? "#5c2414" : "#2c6487", transparent: true, opacity: 0.36 }),
      patok: new THREE.MeshBasicMaterial({ color: aksen, toneMapped: false }),
      inti: new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false }),
    }),
    [bioma, kutub, isPegunungan, adaSungai, aksen, isGunungApi],
  );
  mats.sungai.uniforms.uT.value = t;
  mats.medan.userData.uniforms.uWaktu.value = t;

  const patoks = useMemo(
    () =>
      [0, 0.5, 1].map((f) => {
        const pt = pts[Math.round(f * (pts.length - 1))];
        const v = Math.round(nilai * f);
        return { f, pt, label: formatSkala(v, satuan) };
      }),
    [pts, nilai, satuan],
  );

  return (
    <group>
      <mesh geometry={geoMedan} material={mats.medan} receiveShadow />

      {adaSungai ? (
        <mesh position={[0, 0.5, -10]} rotation={[-Math.PI / 2, 0, 0]} material={mats.sungai}>
          <planeGeometry args={[30, 100]} />
        </mesh>
      ) : null}
      {/* deretan kerucut gunung api & kaldera magma menyala di puncak kawah (terlihat jelas & anti-kedip!) */}
      {gunungApiList.map((v, i) => {
        const nyala = p >= v.f - 0.14;
        return (
          <GunungApi key={i} x={v.x} y={0.3} z={v.z} r={v.r * 2.1} h={v.h * 1.7} nyala={nyala ? 1 : 0} />
        );
      })}

      {/* garis lintasan geodesik bercahaya di atas topografi */}
      {segs.map((sg, i) => (
        <mesh key={i} position={sg.mid} quaternion={sg.q} material={sg.f <= p + 0.01 ? mats.jalur : mats.jalurRedup}>
          <cylinderGeometry args={[0.11, 0.11, sg.len * 1.06, 8]} />
        </mesh>
      ))}

      {/* kepala pelacak aktif di ujung garis */}
      <group position={ujung}>
        <mesh material={mats.inti}><sphereGeometry args={[0.3, 14, 14]} /></mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} material={mats.jalur}>
          <ringGeometry args={[0.45, 0.66, 28]} />
        </mesh>
      </group>

      {/* 3 patok penanda jarak utama (awal, tengah, akhir) */}
      {patoks.map((pk, idx) => {
        const aktif = p >= pk.f - 0.04;
        return (
          <group key={idx} position={[pk.pt.x, pk.pt.y, pk.pt.z]}>
            <mesh position={[0, 0.9, 0]} material={aktif ? mats.patok : mats.jalurRedup}>
              <cylinderGeometry args={[0.06, 0.06, 1.8, 8]} />
            </mesh>
            <Pelat3D
              pos={[Math.max(-1.6, Math.min(1.6, -pk.pt.x * 0.65)), 2.35, 0]}
              judul={idx === 0 && dariNama ? dariNama : idx === 2 && keNama ? keNama : pk.label}
              sub={idx === 0 ? `0 ${satuan}` : idx === 2 ? pk.label : ""}
              aksen={idx === 2 ? aksen : isGunungApi ? "#ff8844" : SIAN}
              tinggi={0.86}
              muncul={aktif ? 0.96 : 0.35}
            />
          </group>
        );
      })}
    </group>
  );
};

export const UkurBentang: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const { rencana } = useSutradara();
  const tema = temaById(rencana?.tema);

  const mode = str(params.mode, "lebar");
  const nilai = num(params.nilai, mode === "jarak" ? 3200 : 40);
  const satuan = str(params.satuan, "KM");
  const lokasi = str(params.lokasi, "");
  const jenisBentang = str(params.jenisBentang, "sungai");
  const jenisJarakParam = str(params.jenisJarak, "");
  const jenisJarak =
    jenisJarakParam ||
    (/gunung api|berapi|retakan|vulkan/i.test(`${lokasi} ${satuan}`)
      ? "gunung-api"
      : /pegunungan|transantartik|gamburtsev|andes|himalaya|gunung/i.test(lokasi)
        ? "pegunungan"
        : /sungai|nil|amazon/i.test(lokasi)
          ? "sungai"
          : "lintasan");
  const bioma = deteksiBioma(params.bioma, lokasi, `${jenisBentang} ${jenisJarak}`);
  const aksen = tema?.aksen ?? PALET_BIOMA[bioma].aksen;
  const tepiKiri = str(params.tepiKiri, "");
  const tepiKanan = str(params.tepiKanan, "");
  const dariNama = str(params.dari, "TITIK A");
  const keNama = str(params.ke, "TITIK B");

  const penuh = rencana?.hudPenuh ?? null;
  const tSelesai = penuh !== null ? Math.max(1.8, Math.min(dur - 0.5, penuh)) : Math.max(2.0, dur * 0.78);
  const progres = ramp(t, 0.25, tSelesai);

  // KAMERA DUNIA NYATA 3D: lebar = sapu melintang penuh; jarak = terbang menyusuri topografi ke cakrawala!
  const arahan = useMemo<ArahanFn>(() => {
    return (tt: number) => {
      const u = clamp01(tt / Math.max(0.5, dur));
      const k = 0.45 * u + 0.55 * easeInOut(u);
      const up = new THREE.Vector3(0, 1, 0);
      if (mode === "lebar") {
        const pos = new THREE.Vector3(-2.2 + 2.6 * k, 9.4 + 4.6 * k, 23.5 + 3.0 * k);
        const look = new THREE.Vector3(-0.8 + 0.8 * k, 1.8, 0.0);
        return { pos, look, fov: 42, roll: 0, up };
      }
      const zHead = 14.0 - k * 25.0;
      const yBase = jenisJarak === "pegunungan" ? 16.0 : 9.8;
      const pos = new THREE.Vector3(3.2 - 1.8 * k, yBase + 4.2 * k, zHead + 15.8 + 3.4 * k);
      const look = new THREE.Vector3(0, jenisJarak === "pegunungan" ? 5.8 : 1.6, zHead - 4.0);
      return { pos, look, fov: 44, roll: 0, up };
    };
  }, [dur, mode, jenisJarak]);

  const shots = useMemo<CamKey[][]>(() => [[{ t: 0, pos: [0, 10, 22], look: [0, 2, 0], fov: 44 }]], []);

  return (
    <PanggungAlam shots={shots} arahan={arahan} hud={params.hud} dur={dur} bioma={bioma}>
      {mode === "jarak" ? (
        <AlamJarak jenisJarak={jenisJarak} bioma={bioma} nilai={nilai} satuan={satuan} lokasi={lokasi} dariNama={dariNama} keNama={keNama} progres={progres} aksen={aksen} />
      ) : (
        <AlamLebar jenisBentang={jenisBentang} bioma={bioma} nilai={nilai} satuan={satuan} lokasi={lokasi} tepiKiri={tepiKiri} tepiKanan={tepiKanan} progres={progres} t={t} aksen={aksen} />
      )}
    </PanggungAlam>
  );
};
