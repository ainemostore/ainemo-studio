/**
 * Templat GEOGRAFI (scene.json, tanpa menulis kode adegan):
 *   { "cinematic": "peta-dunia",  "params": { "sorot": ["Jepang","Korea Selatan"], "fokus": "Jepang", "palet": "blue" } }
 *   { "cinematic": "globe",       "params": { "fokus": "Brasil", "sorot": ["Brasil"], "ibukota": true, "titik": [{"lat":-3.1,"lon":-60}], "putar": 4 } }
 *   { "cinematic": "peta-negara", "params": { "negara": "Indonesia", "relief": 0.6, "sungai": true, "danau": true, "tetangga": true, "ibukota": true, "kamera": "serong" } }
 * Nama negara: Indonesia / Inggris / ISO-3. Relief medan = data ketinggian asli (Terrain Tiles AWS, kredit otomatis di paket
 * unggah); garis pantai, sungai, danau, ibu kota = Natural Earth (domain publik).
 * Geografi v2.1 (pemilik 2026-12-17): tiap negara disebut = warna sendiri + label bendera & nama (params.label false = tanpa),
 * params.warna {"Negara":"#hex"} menimpa palet; peta-negara: params.sebaran {"ikon":"orang|pulau|kota|titik","jumlah":120,"dari":"barat"}.
 */
import React, { useEffect, useMemo, useState } from "react";
import { cancelRender, continueRender, delayRender } from "remotion";
import { cariNegara, load, loadDem, lonLatVec, PetaNegara, projNegara, useGeo, worldXZ, type Danau, type Dem, type Kota, type Negara, type Sungai } from "../bumi/geo.tsx";
import { ramp } from "../../cinematic/look.ts";
import { PanggungBumi } from "../panggung/panggung-bumi.tsx";
import type { HudIsi } from "../panggung/hud-geo.tsx";
import { GlobeFoto, hadapkan, PetaSatelit } from "../bumi/bumi.tsx";
import { bacaSebaran, LabelNegara, useBendera, warnaNegara } from "../negara/gaya-geo.tsx";
import { useSec, type CamKey, type V3 } from "../../cinematic/stage.tsx";
import * as THREE from "three";
import { intiNegara, pusatNegara } from "../bumi/geo-core.ts";
import { BATAS_DUNIA, LIHAT_DUNIA, LIHAT_NEGARA, titikBola, titikSubjek, useArahan, useSutradara, type BatasLihat } from "../panggung/sutradara.tsx";
import { kotakUmumLL } from "../aturan/buku-visual.ts";
import { cariKerajaan, labelMasa } from "../data/kerajaan.ts";
import { pusatKotakBola, titikNegara } from "../aturan/periksa/bingkai.ts";

/**
 * subjek peta datar dengan BATAS LEBAR: peta 9:16 tidak bisa menampilkan rentang > ±130° bujur tanpa melihat lewat kutub.
 * Bila daftar negara terlalu lebar → bingkai hanya `utama` dan catat [QA] (pakai tampilan globe untuk adegan itu).
 */
export const subjekPetaAman = (xs: Negara[], utama: Negara | null, y = 0.05) => {
  const all = subjekPeta(xs, undefined, y);
  const lebar = (Math.max(...all.map((p) => p.x)) - Math.min(...all.map((p) => p.x))) / 0.036;
  if (lebar <= 130 || !utama) return all;
  console.warn(`[QA] negara yang disorot terlalu lebar untuk peta datar (${Math.round(lebar)}° bujur: ${xs.map((x) => x.n).join(", ")}) — sebagian akan terpotong. Pakai tampilan "globe" atau pecah jadi beberapa adegan.`);
  return subjekPeta([utama], undefined, y);
};
/** titik subjek di peta dunia datar (x = lon·K, z = −lat·K) untuk penjaga bingkai */
export const subjekPeta = (xs: Negara[], proj: (lon: number, lat: number) => [number, number] = (lon, lat) => [lon * 0.036, lat * 0.036], y = 0.05) =>
  xs.flatMap((x) => titikSubjek(intiNegara(x), (lon, lat) => {
    const [px, py] = proj(lon, lat);
    return new THREE.Vector3(px, y, -py);
  }, Math.max(80, Math.floor(420 / Math.max(1, xs.length)))));
import { PALETTES, type CineProps } from "../../cinematic/templates.tsx";

type Pal = keyof typeof PALETTES;
export const palOf = (v: unknown): Pal => (Object.keys(PALETTES).includes(String(v)) ? (v as Pal) : "atlas");
export const list = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : typeof v === "string" && v ? [v] : []);
export const wajib = (all: Negara[], q: string) => {
  const x = cariNegara(all, q);
  if (!x) throw new Error(`negara "${q}" tidak ditemukan di data peta (pakai nama Indonesia, Inggris, atau kode ISO-3)`);
  return x;
};

/** Panggung semua templat geografi = latar studio Geografi 3D "angkasa & atlas" (keputusan pemilik 2026-12-16). */
/** panggung semua templat geografi — VERSI 2 "Bumi Sinematik" (disetujui pemilik 2026-12-17); `hud` = HUD data opsional */
export const GeoPanggung: React.FC<{ shots: CamKey[][]; pal: Pal; children: React.ReactNode; floor?: number; extra?: React.ReactNode; hud?: unknown; dur?: number; arahan?: import("../panggung/sutradara.tsx").ArahanFn | null; radiusBola?: number; batasLihat?: BatasLihat | null; potong?: number }> = ({
  shots,
  children,
  floor,
  extra,
  hud,
  dur,
  arahan,
  radiusBola,
  batasLihat,
  potong,
}) => (
  <PanggungBumi shots={shots} floor={floor} extra={extra} hud={hud && typeof hud === "object" ? (hud as HudIsi) : null} dur={dur} arahan={arahan} radiusBola={radiusBola} batasLihat={batasLihat} potong={potong}>
    {children}
  </PanggungBumi>
);

/** warna per negara untuk daftar a3 (urut penyebutan), params.warna menimpa */
export const useWarnaNegara = (negara: Negara[], a3s: string[], timpa: unknown) =>
  useMemo(
    () => warnaNegara(a3s, timpa && typeof timpa === "object" ? (timpa as Record<string, string>) : undefined, (q) => cariNegara(negara, q)?.a3 ?? null),
    [negara, a3s.join(","), JSON.stringify(timpa ?? null)], // eslint-disable-line react-hooks/exhaustive-deps
  );

/**
 * KERAJAAN BERSEJARAH (Gelombang 0B, bug 3): params.kerajaan + tahun/abad = SATU label di tengah wilayah (nama kerajaan · masa), semua
 * negara modern di wilayahnya satu warna, tanpa bendera/nama negara modern. Wilayah = perkiraan (batas negara sekarang).
 */
export const WARNA_KERAJAAN = "#c8811a";
export const bacaKekuasaan = (params: Record<string, unknown>, xs: Negara[]) => {
  const nama = typeof params.kerajaan === "string" ? params.kerajaan.trim() : "";
  if (!nama || !xs.length) return null;
  // pusat wilayah di bola (sama dengan hitungan pemeriksa: periksa/bingkai.ts) dari titik ekstrem tiap negara
  const { lon, lat } = pusatKotakBola(xs.flatMap(titikNegara));
  return { nama: [cariKerajaan(nama)?.nama ?? nama, labelMasa(params)].filter(Boolean).join(" · "), lon, lat, warna: Object.fromEntries(xs.map((x) => [x.a3, WARNA_KERAJAAN])) as Record<string, string> };
};

// ------------------------------------------------------------------ peta-dunia
export const TemplatPetaDunia: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const pal = palOf(params.palet);
  const data = useGeo("negara-50m");
  const negara = (data?.[0] ?? []) as Negara[];
  const sorot = useMemo(() => (negara.length ? list(params.sorot).map((q) => wajib(negara, q)) : []), [negara, params.sorot]); // eslint-disable-line react-hooks/exhaustive-deps
  const fokus = useMemo(() => (negara.length && params.fokus ? wajib(negara, String(params.fokus)) : (sorot[0] ?? null)), [negara, params.fokus, sorot]);
  const shots = useMemo<CamKey[][]>(() => {
    const [fx, fz] = fokus ? worldXZ(fokus.lx, fokus.ly) : [0, -0.6];
    // v2.1: kamera lebih tegak agar tepi peta (kutub) tidak pernah terlihat → atas layar tidak kosong
    const cz0 = Math.max(-1.3, Math.min(1.3, fz * 0.6));
    const far: CamKey = { t: 0, pos: [fx * 0.6, 7.4, cz0 + 2.3], look: [fx * 0.6, 0, cz0 - 0.15], fov: 38 };
    const near: CamKey = { t: dur, pos: [fx + 0.3, 2.6, fz + 2.6], look: [fx, 0, fz - 0.1], fov: 34 };
    return [fokus ? [far, { ...near, t: Math.max(1.2, dur * 0.75) }, { ...near, t: dur, pos: [near.pos[0] - 0.25, near.pos[1] - 0.1, near.pos[2] - 0.15] as V3 }] : [far, { ...far, t: dur, pos: [far.pos[0] + 1.2, far.pos[1] - 0.3, far.pos[2]] as V3, look: [far.look[0] + 1.2, 0, far.look[2]] as V3 }]];
  }, [fokus, dur]);
  const warna = useWarnaNegara(negara, sorot.map((x) => x.a3), params.warna);
  const benderaSiap = useBendera(sorot.map((x) => x.a3), !!data);
  const benih = useSutradara().rencana?.seed ?? 0;
  // Sutradara (2026-12-17): semua negara disorot + fokus SELALU utuh & di tengah layar
  const subjek = useMemo(() => {
    const xs = [...sorot, ...(fokus && !sorot.includes(fokus) ? [fokus] : [])];
    if (xs.length) return subjekPetaAman(xs, fokus ?? xs[0]);
    // tanpa sorot (kalimat umum, Buku Visual): bingkai peta umum 60° × 60° (sama dengan peta-data/rute umum) — lewat Sutradara
    return kotakUmumLL(benih).map((p) => new THREE.Vector3(p.lon * 0.036, 0.02, -p.lat * 0.036));
  }, [sorot, fokus, benih]);
  const arahan = useArahan(subjek, { jenis: "peta", hud: !!params.hud, batas: BATAS_DUNIA });
  const kuasa = useMemo(() => bacaKekuasaan(params, sorot), [params, sorot]);
  if (!data || !benderaSiap) return null;
  return (
    <GeoPanggung shots={shots} pal={pal} hud={params.hud} dur={dur} floor={-0.005} arahan={arahan} batasLihat={LIHAT_DUNIA}>
      <PetaSatelit negara={negara} sorot={sorot} naik={ramp(t, 0.5, 1.6)} accent={PALETTES[pal].accent} warnaSorot={kuasa?.warna ?? warna} label={params.label !== false && !kuasa} bendera={!kuasa} />
      {kuasa ? <LabelNegara at={[kuasa.lon * 0.036, 0.12, -kuasa.lat * 0.036]} nama={kuasa.nama} warna={WARNA_KERAJAAN} k={ramp(t, 0.8, 1.5)} /> : null}
    </GeoPanggung>
  );
};

// ------------------------------------------------------------------ globe
export const TemplatGlobe: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const pal = palOf(params.palet);
  const data = useGeo("negara-50m", "kota");
  const negara = (data?.[0] ?? []) as Negara[];
  const kota = (data?.[1] ?? []) as Kota[];
  const sorot = useMemo(() => (negara.length ? list(params.sorot).map((q) => wajib(negara, q)) : []), [negara, params.sorot]); // eslint-disable-line react-hooks/exhaustive-deps
  const fk = useMemo(() => (negara.length && params.fokus ? wajib(negara, String(params.fokus)) : (sorot[0] ?? null)), [negara, params.fokus, sorot]);
  const titik = useMemo(() => {
    const own = (Array.isArray(params.titik) ? params.titik : []) as { lat: number; lon: number }[];
    const caps = params.ibukota ? kota.filter((c) => c.cap && sorot.some((s) => s.a3 === c.a3)).map((c) => ({ lat: c.lat, lon: c.lon })) : [];
    return [...own.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon)), ...caps];
  }, [params.titik, params.ibukota, kota, sorot]);
  const putar = (Number(params.putar ?? 4) * Math.PI) / 180;
  const shots = useMemo<CamKey[][]>(() => [[{ t: 0, pos: [0, 0.8, 14.5], look: [0, 0.1, 0], fov: 32 }, { t: dur, pos: [0, 0.6, 12.6], look: [0, 0.1, 0], fov: 32 }]], [dur]);
  const warna = useWarnaNegara(negara, sorot.map((x) => x.a3), params.warna);
  const benderaSiap = useBendera(sorot.map((x) => x.a3), !!data);
  const bola = useMemo(() => titikBola(2.1), []);
  const muat = useMemo(() => {
    if (!sorot.length) return null;
    const pusat = params.kerajaan && !params.fokus ? pusatKotakBola(sorot.flatMap(titikNegara)) : fk ? pusatNegara(fk) : null;
    if (!pusat) return null;
    const pts = sorot.flatMap((x) => intiNegara(x).flatMap((p) => p[0]));
    const n = Math.max(1, Math.floor(pts.length / 500));
    // awal, tengah, akhir putaran bola
    return [-0.5, 0, 0.5].flatMap((u) => {
      const q = hadapkan(pusat.lon, pusat.lat, u * dur * putar, 0.12);
      return pts.filter((_, i) => i % n === 0).map(([lo, la]) => lonLatVec(lo, la, 2.1).applyQuaternion(q));
    });
  }, [sorot, fk, params.kerajaan, params.fokus, dur, putar]);
  const arahan = useArahan(bola, { jenis: "globe", hud: !!params.hud, bolaMuat: muat });
  const periksa = useMemo(() => sorot.flatMap((x) => intiNegara(x).flatMap((p) => p[0]).map(([lon, lat]) => ({ lon, lat }))), [sorot]);
  const kuasa = useMemo(() => bacaKekuasaan(params, sorot), [params, sorot]);
  if (!data || !benderaSiap) return null;
  return (
    <GeoPanggung shots={shots} pal={pal} hud={params.hud} dur={dur} floor={-3.2} arahan={arahan} radiusBola={2.1}>
      <group>
        <GlobeFoto negara={negara} sorot={sorot} fokus={kuasa && !params.fokus ? { lon: kuasa.lon, lat: kuasa.lat } : fk ? pusatNegara(fk) : null} putar={(t - dur / 2) * putar} titik={titik} accent={PALETTES[pal].accent} radius={2.1} warnaSorot={kuasa?.warna ?? warna} bendera={!kuasa} label={params.label !== false && !kuasa} labelEkstra={kuasa ? [{ lon: kuasa.lon, lat: kuasa.lat, nama: kuasa.nama, warna: WARNA_KERAJAAN }] : []} muncul={ramp(t, 0.4, 1.0)} periksa={periksa} />
      </group>
    </GeoPanggung>
  );
};

// ------------------------------------------------------------------ peta-negara
export const TemplatPetaNegara: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const pal = palOf(params.palet);
  // data peta + tile ketinggian dimuat dalam SATU delayRender (bila dipisah, Remotion bisa memotret di sela keduanya)
  const [st, setSt] = useState<{ d: unknown[]; target: Negara; dem: Dem } | null>(null);
  const [h] = useState(() => delayRender("memuat peta negara & ketinggian", { timeoutInMilliseconds: 120000 }));
  useEffect(() => {
    Promise.all((["negara-10m", "sungai-50m", "danau-50m", "kota"] as const).map(load))
      .then(async (d) => {
        const target = wajib(d[0] as Negara[], String(params.negara ?? "Indonesia"));
        const dem = await loadDem(target);
        setSt({ d, target, dem });
        continueRender(h);
      })
      .catch((e) => cancelRender(e));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const data = st?.d ?? null;
  const target = st?.target ?? null;
  const kamera = String(params.kamera ?? "serong");
  const shots = useMemo<CamKey[][]>(() => {
    if (!target) return [[{ t: 0, pos: [0, 5, 6], look: [0, 0, 0] }]];
    const { P, inner: b } = projNegara(target, 6);
    const [x0, y0] = P(b.x0, b.y0);
    const [x1, y1] = P(b.x1, b.y1);
    const W = x1 - x0;
    const H = y1 - y0;
    const cx = (x0 + x1) / 2;
    const cz = -(y0 + y1) / 2;
    // layar tegak 9:16: jarak kamera agar lebar negara muat (lebar pandang horizontal ±0,37 × jarak)
    const d = Math.max(W * 2.7, H * 1.35) + 1.2;
    const ang = kamera === "atas" ? 1.25 : kamera === "rendah" ? 0.55 : 0.92;
    const sw = kamera === "atas" ? 0.04 : 0.12;
    const key = (tk: number, k: number, side: number): CamKey => ({
      t: tk,
      pos: [cx + Math.sin(side) * d * Math.cos(ang) * k, d * Math.sin(ang) * k, cz + Math.cos(side) * d * Math.cos(ang) * k] as V3,
      look: [cx, 0, cz + (kamera === "rendah" ? -H * 0.15 : 0)] as V3,
      fov: 36,
    });
    return [[key(0, 1.06, -sw), key(dur, 0.94, sw)]];
  }, [target, dur, kamera]);
  const warna = useWarnaNegara((data?.[0] ?? []) as Negara[], target ? [target.a3] : [], params.warna);
  const benderaSiap = useBendera(target ? [target.a3] : [], !!target);
  const subjek = useMemo(() => {
    if (!target) return null;
    const { P } = projNegara(target, 6);
    return titikSubjek(intiNegara(target), (lon, lat) => {
      const [x, y] = P(lon, lat);
      return new THREE.Vector3(x, 0.06, -y);
    });
  }, [target]);
  const arahan = useArahan(subjek, { jenis: "peta", hud: !!params.hud, isiKali: 0.94 });
  const kuasa = target ? bacaKekuasaan(params, [target]) : null;
  if (!data || !target || !st || !benderaSiap) return null;
  return (
    <GeoPanggung shots={shots} pal={pal} hud={params.hud} dur={dur} floor={-0.004} arahan={arahan} batasLihat={LIHAT_NEGARA}>
      <PetaNegara
        warna={kuasa ? WARNA_KERAJAAN : warna[target.a3]}
        labelLain={kuasa ? { nama: kuasa.nama, bendera: false } : labelMasa(params) ? { nama: `${target.id ?? target.n} · ${labelMasa(params)}`, bendera: true } : undefined}
        label={params.label !== false}
        sebaran={bacaSebaran(params.sebaran, dur)}
        negara={data[0] as Negara[]}
        target={target}
        sungai={data[1] as Sungai[]}
        danau={data[2] as Danau[]}
        kota={data[3] as Kota[]}
        opt={{
          relief: Math.min(1, Math.max(0, Number(params.relief ?? 0.6))),
          sungai: params.sungai !== false,
          danau: params.danau !== false,
          tetangga: params.tetangga !== false,
          ibukota: params.ibukota !== false,
        }}
        naik={ramp(t, 0.3, 1.7)}
        accent={PALETTES[pal].accent}
        t={t}
        dem={st!.dem}
      />
    </GeoPanggung>
  );
};
