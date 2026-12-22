/**
 * MESIN LANGIT · TAHAP 2 (lanjutan, ACC pemilik 2026-12-22): posisi Bumi–Bulan–Matahari & satelit.
 * Satu sistem untuk topik "Kenapa ada siang/malam, musim, fase Bulan" (keempatnya bisa dirangkai dalam satu video):
 *  - `siang-malam`  : Bumi berputar di bawah Matahari; garis siang–malam ASLI dari tanggal & jam UT (deklinasi + persamaan
 *                     waktu), lampu kota di sisi malam; Matahari selalu di kanan layar, Bumi berputar ke timur. params: waktu "YYYY-MM-DDTHH:MM" (UT), jam (jam yang dilewati
 *                     dalam adegan, bawaan 6), fokus (negara/{lat,lon}, bawaan Indonesia), kota [{nama,lat,lon}], zoom.
 *  - `musim-sumbu`  : Bumi mengelilingi Matahari dengan sumbu miring 23,44° yang SELALU menunjuk arah yang sama; posisi asli
 *                     per tanggal (Kepler). params: dari/sampai "YYYY-MM-DD", tandai ["2026-06-21","2026-12-21"] (Bumi bayangan
 *                     + label tanggal), dekat (kamera mengikuti Bumi).
 *  - `fase-bulan`   : atas = diagram orbit Bulan dilihat dari atas (cahaya Matahari dari kiri); bawah = Bulan seperti terlihat
 *                     dari Bumi dengan bagian terang yang benar. params: fase ["sabit","kuartal-awal","purnama"] atau "siklus",
 *                     belahan "utara"|"selatan"|"khatulistiwa" (arah sabit), label (nama fase).
 *  - `jejak-iss`    : ISS (orbit 420 km, inklinasi 51,64°, 92,9 menit) mengitari Bumi; jejak tanah bergeser ke barat tiap
 *                     putaran karena Bumi berotasi. params: orbit (jumlah putaran dalam adegan, bawaan 1), mulai (bujur awal),
 *                     kota. Posisi ILUSTRATIF (bukan data TLE waktu nyata) — ditulis jujur di STYLE.md.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { BENDA_LANGIT, hariJ2000, posisiOrbit, skalaJarak } from "../data/antariksa-data.ts";
import { BumiNyata, hadapkan, useBumiTex } from "../bumi/bumi.tsx";
import { LabelNegara } from "../negara/gaya-geo.tsx";
import { cariNegara, tengahNegara, type Negara } from "../bumi/geo-core.ts";
import { lonLatVec, useGeo } from "../bumi/geo.tsx";
import { clamp01, easeInOut, glowTex, ramp } from "../../cinematic/look.ts";
import { BendaBola, Matahari, PanggungLangit, useTexLangit } from "./antariksa.tsx";
import { susunLabelAdegan, type ArahanInti } from "../panggung/panggung-inti.tsx";
import { useSec } from "../../cinematic/stage.tsx";
import { useSutradara } from "../panggung/sutradara.tsx";
import type { CineProps } from "../../cinematic/templates.tsx";

const rad = Math.PI / 180;
const BULAN_ID = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const tglLabel = (s: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  return m ? `${+m[3]} ${BULAN_ID[+m[2] - 1]}` : s;
};
/** "YYYY-MM-DDTHH:MM" (UT) → Date */
const keTanggal = (v: unknown, cadangan: string) => {
  const s = typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? v : cadangan;
  const d = new Date(/T\d{2}:\d{2}/.test(s) ? `${s.slice(0, 16)}:00Z` : `${s.slice(0, 10)}T00:00:00Z`);
  return isNaN(d.getTime()) ? new Date(`${cadangan}:00Z`) : d;
};
/** titik subsolar (lat, lon) — deklinasi & persamaan waktu (NOAA, ketelitian ±0,5°) */
export const subsolar = (d: Date) => {
  const n = (d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400000;
  const g = (2 * Math.PI) / 365 * (n - 1 + (d.getUTCHours() - 12) / 24);
  const dek = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const eot = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g)); // menit
  const jam = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
  let lon = -15 * (jam - 12 + eot / 60);
  lon = ((((lon + 180) % 360) + 360) % 360) - 180;
  return { lat: dek / rad, lon };
};
const useNegaraList = () => (useGeo("negara-50m")?.[0] as Negara[] | undefined) ?? null;
const fokusDari = (negara: Negara[] | null, v: unknown, cad: { lat: number; lon: number }) => {
  if (v && typeof v === "object" && "lat" in (v as object)) return v as { lat: number; lon: number };
  if (typeof v === "string" && negara) {
    const n = cariNegara(negara, v);
    if (n) return tengahNegara(n.g);
  }
  return cad;
};
type Kota = { nama: string; lat: number; lon: number };
/** pin kota + label anti-tumpuk (sisi label dipilih sekali per adegan) */
const PinKota: React.FC<{ kota: Kota[]; putarPada: (t: number) => THREE.Quaternion; arahan: ArahanInti; dur: number; R: number; t: number; skala?: number }> = ({ kota, putarPada, arahan, dur, R, t, skala = 1 }) => {
  const { id = "" } = useSutradara();
  const di = (k: Kota, tt: number) => {
    const v = lonLatVec(k.lon, k.lat, R * 1.012).applyQuaternion(putarPada(tt));
    return v.z < 0.15 * R ? null : v;
  };
  const sisi = susunLabelAdegan(`pin:${id}:${JSON.stringify(kota)}`, kota.map((k) => ({ nama: k.nama, tinggiPx: 30, di: (tt: number) => di(k, tt) })), arahan, dur);
  return (
    <>
      {kota.map((k, i) => {
        const v = di(k, t);
        if (!v) return null;
        return (
          <group key={k.nama + i}>
            <mesh position={v}>
              <sphereGeometry args={[0.012 * skala, 12, 10]} />
              <meshBasicMaterial color="#ffffff" toneMapped={false} />
            </mesh>
            <LabelNegara at={v} nama={k.nama} warna="#ffd166" k={ramp(t, 0.5 + i * 0.2, 1.1 + i * 0.2)} tinggiPx={30} jangkar={sisi[i]} />
          </group>
        );
      })}
    </>
  );
};
const TAN = Math.tan(17 * rad);
const ASPEK = 1080 / 1920;

// ================================================================== siang-malam
export const SiangMalam: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const tex = useTexLangit();
  const bumi = useBumiTex();
  const negara = useNegaraList();
  if (!tex || !bumi || !negara) return null;
  const t0 = keTanggal(params.waktu, "2026-03-20T00:00");
  const jam = Number(params.jam ?? 6);
  const ssPada = (tt: number) => subsolar(new Date(t0.getTime() + jam * 3600000 * clamp01((tt - 0.2) / Math.max(0.5, dur - 0.4))));
  const ss = ssPada(t);
  const f = fokusDari(negara, params.fokus ?? "Indonesia", { lat: 0, lon: 118 });
  // kamera diam terhadap Matahari: Matahari selalu di KANAN layar, garis fajar dekat tengah; Bumi berputar ke timur sehingga
  // negara/kota bergerak dari sisi malam (kiri) ke sisi siang (kanan) seiring jam berjalan
  const putarPada = (tt: number) => hadapkan(ssPada(tt).lon - 82, f.lat * 0.5, 0, 0.12);
  const rot = putarPada(t);
  const R = 1;
  const sun = lonLatVec(ss.lon, ss.lat, 1).applyQuaternion(rot).normalize();
  const zoom = Number(params.zoom ?? 6.2);
  const kota = (Array.isArray(params.kota) ? params.kota : []) as Kota[];
  const arahan: ArahanInti = (tt) => {
    const uu = easeInOut(clamp01(tt / Math.max(0.5, dur)));
    return { pos: new THREE.Vector3(0.05 * (uu - 0.5), -0.06, zoom * (1.05 - 0.05 * uu)), look: new THREE.Vector3(0, 0.05, 0), fov: 34, roll: 0 };
  };
  return (
    <PanggungLangit
      tex={tex}
      variasi={0.6}
      dur={dur}
      sun={sun}
      putarPada={putarPada}
      arahan={arahan}
    >
      <BumiNyata tex={bumi} fokus={f} rot={rot} sun={sun} radius={R} malam={1}>
        {null}
      </BumiNyata>
      <PinKota kota={kota} putarPada={putarPada} arahan={arahan} dur={dur} R={R} t={t} skala={zoom / 4.5} />
    </PanggungLangit>
  );
};

// ================================================================== musim-sumbu
const MIRING = 23.44 * rad;
/** sumbu Bumi (kerangka adegan): miring 23,44° ke arah Matahari saat solstis Juni (bujur ekliptika 90°) */
const SUMBU = new THREE.Vector3(0, Math.cos(MIRING), -Math.sin(MIRING)).normalize();
const posBumiOrbit = (hari: number, R: number) => {
  const p = posisiOrbit(BENDA_LANGIT.bumi, hari);
  const s = R * skalaJarak(p.r, "asli", 1.02);
  return new THREE.Vector3(s * Math.cos(p.bujur), 0, -s * Math.sin(p.bujur));
};
export const MusimSumbu: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const tex = useTexLangit();
  const bumi = useBumiTex();
  const RO = 2.3;
  const rb = 0.34;
  const geoOrbit = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 365; i += 2) pts.push(posBumiOrbit(hariJ2000("2026-01-01") + i, RO));
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, []);
  const matOrbit = useMemo(() => new THREE.LineBasicMaterial({ color: "#7fb2ff", transparent: true, opacity: 0.35, toneMapped: false }), []);
  const matSumbu = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffe9a8", toneMapped: false, transparent: true, opacity: 0.85 }), []);
  if (!tex || !bumi) return null;
  const d0 = hariJ2000(params.dari ?? "2026-03-20");
  const d1 = hariJ2000(params.sampai ?? "2027-03-20");
  const u = easeInOut(clamp01((t - 0.3) / Math.max(0.6, dur - 0.6)));
  const hari = d0 + (d1 - d0) * u;
  const pos = posBumiOrbit(hari, RO);
  const spin = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), t * 0.9);
  const miring = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), SUMBU);
  const rot = miring.clone().multiply(spin);
  const sunVec = pos.clone().multiplyScalar(-1).normalize();
  const dekat = params.dekat === true;
  const tandai = (Array.isArray(params.tandai) ? params.tandai : []).map(String);
  matOrbit.opacity = 0.35 * ramp(t, 0.1, 0.8);
  return (
    <PanggungLangit
      tex={tex}
      variasi={0.8}
      dur={dur}
      terangLangit={0.7}
      arahan={(tt) => {
        const uu = easeInOut(clamp01((tt - 0.3) / Math.max(0.6, dur - 0.6)));
        if (dekat) {
          const p = posBumiOrbit(d0 + (d1 - d0) * uu, RO);
          // kamera di samping Bumi (tegak lurus arah Matahari): belahan siang & sumbu miring terlihat jelas, Matahari di tepi bingkai
          const tg = new THREE.Vector3(-p.z, 0, p.x).normalize();
          return { pos: p.clone().add(tg.multiplyScalar(2.4)).add(new THREE.Vector3(0, 0.45, 0)), look: p.clone().multiplyScalar(0.9), fov: 34, roll: 0 };
        }
        const d = (RO * 1.34) / (TAN * ASPEK); // ruang untuk label tanggal di sisi kiri-kanan orbit (dulu terpotong)
        const az = 0.25 * (uu - 0.5);
        return { pos: new THREE.Vector3(d * Math.sin(az) * Math.cos(0.68), d * Math.sin(0.68), d * Math.cos(az) * Math.cos(0.68)), look: new THREE.Vector3(0, -0.1, 0), fov: 34, roll: 0 };
      }}
    >
      <pointLight position={[0, 0, 0]} intensity={4} decay={0} distance={0} />
      <Matahari r={0.42} />
      <primitive object={new THREE.Line(geoOrbit, matOrbit)} />
      {tandai.map((tg, i) => {
        const p = posBumiOrbit(hariJ2000(tg), RO);
        const k = ramp(t, 0.5 + i * 0.25, 1.1 + i * 0.25);
        return (
          <group key={tg + i}>
            <mesh position={p}>
              <sphereGeometry args={[rb * 0.45, 24, 16]} />
              <meshBasicMaterial color="#7fb2ff" transparent opacity={0.28 * k} toneMapped={false} />
            </mesh>
            <LabelNegara at={[p.x, p.y - rb * 0.6, p.z]} nama={tglLabel(tg)} warna="#9ec5ff" k={k} tinggiPx={30} jangkar={[0.5, 1]} />
          </group>
        );
      })}
      <group position={pos}>
        <BumiNyata tex={bumi} fokus={{ lon: 0, lat: 0 }} rot={rot} sun={sunVec} radius={rb} malam={0.6}>
          {null}
        </BumiNyata>
        {/* sumbu rotasi (menembus kutub) — arah tetap sepanjang orbit */}
        <mesh material={matSumbu} quaternion={miring}>
          <cylinderGeometry args={[0.008, 0.008, rb * 3.1, 8]} />
        </mesh>
      </group>
      <LabelNegara at={[pos.x, pos.y + rb * 1.7, pos.z]} nama={tglLabel(new Date(Date.UTC(2000, 0, 1, 12) + hari * 86400000).toISOString().slice(0, 10))} warna="#ffd166" k={ramp(t, 0.6, 1.2)} tinggiPx={34} jangkar={[0.5, 0]} />
      <LabelNegara at={[0, -0.62, 0]} nama="Matahari" warna={BENDA_LANGIT.matahari.warna} k={ramp(t, 0.4, 1)} tinggiPx={32} jangkar={[0.5, 1]} />
    </PanggungLangit>
  );
};

// ================================================================== fase-bulan
const SUDUT_FASE: Record<string, number> = {
  baru: 0,
  "bulan-baru": 0,
  sabit: 45,
  "sabit-awal": 45,
  "kuartal-awal": 90,
  "paruh-awal": 90,
  cembung: 135,
  "cembung-awal": 135,
  purnama: 180,
  "cembung-akhir": 225,
  "kuartal-akhir": 270,
  "paruh-akhir": 270,
  "sabit-akhir": 315,
};
const NAMA_FASE = (a: number) => {
  const x = ((a % 360) + 360) % 360;
  return x < 12 || x > 348 ? "Bulan baru" : x < 80 ? "Sabit" : x < 100 ? "Kuartal awal" : x < 170 ? "Cembung" : x < 190 ? "Purnama" : x < 260 ? "Cembung akhir" : x < 280 ? "Kuartal akhir" : "Sabit akhir";
};
const VERT_BULAN = `varying vec3 vN; varying vec2 vUv; void main(){ vN = normalize(mat3(modelMatrix)*normal); vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;
const FRAG_BULAN = `
  uniform sampler2D uTex; uniform vec3 uL; varying vec3 vN; varying vec2 vUv;
  void main(){
    vec3 c = texture2D(uTex, vUv).rgb;
    float d = dot(normalize(vN), normalize(uL));
    float terang = smoothstep(-0.03, 0.12, d);
    // cahaya Bumi (earthshine) sangat redup di sisi gelap
    gl_FragColor = vec4(c * (0.035 + 1.15 * terang), 1.0);
  }`;
export const FaseBulan: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const tex = useTexLangit();
  const bumi = useBumiTex();
  const mat = useMemo(() => new THREE.ShaderMaterial({ uniforms: { uTex: { value: null }, uL: { value: new THREE.Vector3() } }, vertexShader: VERT_BULAN, fragmentShader: FRAG_BULAN }), []);
  if (!tex || !bumi) return null;
  const daftar = params.fase === "siklus" || !params.fase ? [0, 45, 90, 135, 180, 225, 270, 315, 360] : (Array.isArray(params.fase) ? params.fase : [params.fase]).map((x) => SUDUT_FASE[String(x).toLowerCase()] ?? Number(x) ?? 0);
  const u = clamp01((t - 0.3) / Math.max(0.6, dur - 0.6));
  const seg = Math.max(1, daftar.length - 1);
  const i = Math.min(seg - 1, Math.floor(u * seg));
  const fr = daftar.length === 1 ? 0 : easeInOut(u * seg - i);
  let a0 = daftar[Math.min(i, daftar.length - 1)];
  let a1 = daftar[Math.min(i + 1, daftar.length - 1)];
  if (a1 < a0) a1 += 360;
  const sudut = daftar.length === 1 ? a0 : a0 + (a1 - a0) * fr;
  // arah cahaya pada Bulan besar (dilihat dari Bumi): 0° gelap, 90° kanan terang (belahan utara), 180° penuh
  const belahan = String(params.belahan ?? "utara");
  // khatulistiwa (mis. Indonesia): sabit sore "tersenyum" — sisi terang menghadap ke bawah (ke Matahari di bawah ufuk barat)
  const putarSabit = belahan === "selatan" ? Math.PI : belahan === "khatulistiwa" ? -Math.PI / 2 : 0;
  const L = new THREE.Vector3(Math.sin(sudut * rad), 0, -Math.cos(sudut * rad)).applyAxisAngle(new THREE.Vector3(0, 0, 1), putarSabit);
  mat.uniforms.uTex.value = tex["antariksa/bulan.jpg"];
  mat.uniforms.uL.value.copy(L);
  // diagram orbit (atas): Matahari jauh di kiri, Bulan berputar berlawanan jarum jam dilihat dari utara
  const RO = 0.78;
  const posBulan = new THREE.Vector3(-Math.cos(sudut * rad) * RO, 0, -Math.sin(sudut * rad) * RO);
  const sunDiag = new THREE.Vector3(-1, 0.05, 0).normalize();
  const label = params.label !== false;
  return (
    <PanggungLangit
      tex={tex}
      variasi={0.5}
      dur={dur}
      sun={sunDiag}
      terangLangit={0.55}
      arahan={(tt) => {
        const uu = easeInOut(clamp01(tt / Math.max(0.5, dur)));
        return { pos: new THREE.Vector3(0, 0.1, 6.6 - 0.25 * uu), look: new THREE.Vector3(0, 0.1, 0), fov: 34, roll: 0 };
      }}
    >
      {/* sinar Matahari dari kiri */}
      <sprite position={[-1.12, 1.42, -0.5]} scale={[1.1, 1.1, 1]}>
        <spriteMaterial map={glowTex()} color="#ffcf7a" blending={THREE.AdditiveBlending} depthWrite={false} transparent opacity={0.9} toneMapped={false} />
      </sprite>
      <group position={[0.15, 1.42, 0]} rotation={[0.95, 0, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[RO - 0.004, RO + 0.004, 128]} />
          <meshBasicMaterial color="#9ec5ff" transparent opacity={0.4 * ramp(t, 0.1, 0.7)} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
        <BendaBola b={BENDA_LANGIT.bumi} r={0.2} tex={tex} sun={sunDiag} putar={t * 0.4} fokusBumi={{ lon: 110, lat: 10 }} />
        <BendaBola b={BENDA_LANGIT.bulan} r={0.075} pos={[posBulan.x, posBulan.y, posBulan.z]} tex={tex} sun={sunDiag} />
      </group>
      {label ? (
        <>
          <LabelNegara at={[-0.86, 1.05, -0.4]} nama="Cahaya Matahari" warna={BENDA_LANGIT.matahari.warna} k={ramp(t, 0.3, 0.9)} tinggiPx={28} jangkar={[0.5, 1]} />
          <LabelNegara at={[0.15, 1.1, 0.3]} nama="Bumi" warna={BENDA_LANGIT.bumi.warna} k={ramp(t, 0.4, 1)} tinggiPx={28} jangkar={[0.5, 1]} />
        </>
      ) : null}
      <mesh material={mat} position={[0, -0.55, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <sphereGeometry args={[0.92, 128, 96]} />
      </mesh>
      {label ? <LabelNegara at={[0, -1.55, 0.4]} nama={NAMA_FASE(sudut)} warna="#e6e6e6" k={ramp(t, 0.5, 1.1)} tinggiPx={38} jangkar={[0.5, 0]} /> : null}
    </PanggungLangit>
  );
};

// ================================================================== jejak-iss
const ISS = { incl: 51.64 * rad, periodeMnt: 92.9, rRel: (6371 + 420) / 6371 };
const issPada = (menit: number, lon0: number) => {
  const uArg = (2 * Math.PI * menit) / ISS.periodeMnt;
  const lat = Math.asin(Math.sin(ISS.incl) * Math.sin(uArg)) / rad;
  const lon = lon0 + Math.atan2(Math.cos(ISS.incl) * Math.sin(uArg), Math.cos(uArg)) / rad - (360 / 1436.07) * menit;
  return { lat, lon: ((((lon + 180) % 360) + 360) % 360) - 180, lonLurus: lon };
};
const ModelISS: React.FC<{ s: number }> = ({ s }) => {
  const m = useMemo(
    () => ({
      rangka: new THREE.MeshStandardMaterial({ color: "#cfd6de", metalness: 0.6, roughness: 0.35 }),
      panel: new THREE.MeshStandardMaterial({ color: "#c58a1f", metalness: 0.5, roughness: 0.3, emissive: "#3a2400", emissiveIntensity: 0.4 }),
      modul: new THREE.MeshStandardMaterial({ color: "#eef1f4", metalness: 0.2, roughness: 0.5 }),
    }),
    [],
  );
  return (
    <group scale={s}>
      <mesh material={m.rangka}>
        <boxGeometry args={[3.2, 0.12, 0.12]} />
      </mesh>
      {[-1.35, -0.9, 0.9, 1.35].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh material={m.panel} position={[0, 0.75, 0]}>
            <boxGeometry args={[0.32, 1.3, 0.02]} />
          </mesh>
          <mesh material={m.panel} position={[0, -0.75, 0]}>
            <boxGeometry args={[0.32, 1.3, 0.02]} />
          </mesh>
        </group>
      ))}
      <mesh material={m.modul} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.35]}>
        <cylinderGeometry args={[0.16, 0.16, 0.9, 16]} />
      </mesh>
      <mesh material={m.modul} rotation={[0, 0, Math.PI / 2]} position={[0, 0, 0.75]}>
        <cylinderGeometry args={[0.13, 0.13, 0.8, 16]} />
      </mesh>
    </group>
  );
};
export const JejakISS: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const tex = useTexLangit();
  const bumi = useBumiTex();
  const matJejak = useMemo(() => new THREE.LineBasicMaterial({ color: "#3dd6ff", transparent: true, opacity: 0.9, toneMapped: false }), []);
  const matDepan = useMemo(() => new THREE.LineDashedMaterial({ color: "#9ec5ff", transparent: true, opacity: 0.35, dashSize: 0.03, gapSize: 0.025, toneMapped: false }), []);
  if (!tex || !bumi) return null;
  const putaran = Number(params.orbit ?? 1);
  const lon0 = Number(params.mulai ?? 60);
  const menitPada = (tt: number) => putaran * ISS.periodeMnt * clamp01((tt - 0.2) / Math.max(0.5, dur - 0.4));
  const menit = menitPada(t);
  const p = issPada(menit, lon0);
  // kamera mengikuti ISS dengan halus (sedikit tertinggal)
  const lagPada = (tt: number) => issPada(Math.max(0, menitPada(tt) - 6), lon0);
  const lag = lagPada(t);
  const putarPada = (tt: number) => {
    const g = lagPada(tt);
    return hadapkan(g.lonLurus, g.lat * 0.55, 0, 0.1);
  };
  const rot = putarPada(t);
  const R = 1;
  const titik = (m0: number, m1: number, r: number) => {
    const pts: THREE.Vector3[] = [];
    const n = Math.max(2, Math.ceil((m1 - m0) / 0.5));
    for (let k = 0; k <= n; k++) {
      const q = issPada(m0 + ((m1 - m0) * k) / n, lon0);
      pts.push(lonLatVec(q.lon, q.lat, r).applyQuaternion(rot));
    }
    return pts;
  };
  const jejak = new THREE.Line(new THREE.BufferGeometry().setFromPoints(titik(0, Math.max(0.5, menit), R * 1.006)), matJejak);
  const depan = new THREE.Line(new THREE.BufferGeometry().setFromPoints(titik(menit, menit + 40, R * 1.006)), matDepan);
  depan.computeLineDistances();
  const posIss = lonLatVec(p.lon, p.lat, R * ISS.rRel * 1.04).applyQuaternion(rot);
  const sun = new THREE.Vector3(-0.5, 0.45, 0.75).normalize();
  const arahanIss: ArahanInti = (tt) => {
    const uu = easeInOut(clamp01(tt / Math.max(0.5, dur)));
    return { pos: new THREE.Vector3(0, -0.05, Number(params.zoom ?? 6.2) * (1.04 - 0.04 * uu)), look: new THREE.Vector3(0, 0.05, 0), fov: 34, roll: 0 };
  };
  const kota = (Array.isArray(params.kota) ? params.kota : []) as Kota[];
  return (
    <PanggungLangit
      tex={tex}
      variasi={0.6}
      dur={dur}
      sun={sun}
      putarPada={putarPada}
      arahan={arahanIss}
    >
      <BumiNyata tex={bumi} fokus={{ lon: lag.lonLurus, lat: lag.lat }} rot={rot} sun={sun} radius={R} malam={0.8}>
        {null}
      </BumiNyata>
      <primitive object={jejak} />
      <primitive object={depan} />
      <group position={posIss} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), posIss.clone().normalize())}>
        <ModelISS s={0.04} />
      </group>
      <sprite position={posIss} scale={[0.28, 0.28, 1]}>
        <spriteMaterial map={glowTex()} color="#bfe9ff" blending={THREE.AdditiveBlending} depthWrite={false} transparent opacity={0.55} toneMapped={false} />
      </sprite>
      <LabelNegara at={[posIss.x, posIss.y + 0.14, posIss.z]} nama="ISS" warna="#3dd6ff" k={ramp(t, 0.4, 1)} tinggiPx={32} jangkar={[0.5, 0]} />
      <PinKota kota={kota} putarPada={putarPada} arahan={arahanIss} dur={dur} R={R} t={t} skala={1.4} />
    </PanggungLangit>
  );
};
