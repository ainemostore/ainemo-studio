/**
 * TEMPLAT GEOGRAFI v6 ("Perspektif Dunia Nyata 3D"): `dinamika-peta` (`dim-arus`, `dim-iklim`, `dim-waktu`).
 * Merombak total gundukan + termometer plastik & lingkaran kuning abstrak v5 menjadi 3 LANSKAP DUNIA NYATA 3D PENUH:
 *  - `mode: "arus"`  (dim-arus)  : Samudra & pesisir 3D penuh sampai cakrawala dengan pita aliran hidrodinamis bercahaya
 *                                  mengalir serempak (hangat / dingin / angin / jalur kapal).
 *  - `mode: "iklim"` (dim-iklim) : Lanskap iklim & fenomena termal penuh (TANPA termometer plastik!):
 *                                  • `jenisIklim: "subglasial"` (mis. Danau Vostok): atap es glasial semi-transparan di atas
 *                                    danau air cair biru bercahaya + pendaran panas bumi hangat dari dasar batuan!
 *                                  • `"dingin"|"panas"|"hujan"`: bentang alam ekstrem penuh dengan gelombang kontur termal.
 *  - `mode: "waktu"` (dim-waktu) : Transformasi bentang alam 3D penuh lintas waktu (nol lingkaran kuning!):
 *                                  • `jenisUbah: "angkat"` (isostatic rebound Antartika): lapisan es menyusut/mencair lalu
 *                                    seluruh daratan pegunungan batuan terangkat naik dari permukaan laut (+0 → +1.000 M)!
 *                                  • `"menyusut"` (Laut Aral), `"tenggelam"`, `"hutan"`, `"meluas"` di lanskap penuh.
 * 100 % deterministik (useSec), tanpa useFrame/Math.random, bebas z-fighting & bebas tabrakan subtitle.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import {
  deteksiBioma,
  fbm2,
  formatSkala,
  MistarVertikal3D,
  num,
  PALET_BIOMA,
  PanggungAlam,
  Pelat3D,
  ridge2,
  str,
  texAirPermukaan,
  texAwanHalus,
  texBatuan,
  texPasirGaram,
  texReliefDetail,
  type BiomaGeo,
} from "./geo-skala.tsx";
import { clamp01, easeInOut, ramp, rnd } from "./look.ts";
import { useSec, type CamKey } from "./stage.tsx";
import type { ArahanFn } from "./sutradara.tsx";
import { useSutradara } from "./sutradara.tsx";
import { temaById } from "../scene/buku-visual.ts";
import type { CineProps } from "./templates.tsx";

const SIAN = "#4ceeff";

// =====================================================================================================
// MODE 1: ARUS LAUT / ANGIN / ALIRAN DI SAMUDRA & PESISIR PENUH
// =====================================================================================================
const AlamArus: React.FC<{
  jenisArus: string;
  bioma: BiomaGeo;
  t: number;
}> = ({ jenisArus, bioma, t }) => {
  const hangat = jenisArus === "hangat" || jenisArus === "panas";
  const angin = jenisArus === "angin" || jenisArus === "monsun";
  const kutub = bioma === "es";
  const warnaUtama = hangat ? "#ff7a33" : angin ? "#d4f4ff" : SIAN;
  const warnaSekunder = hangat ? "#ffd166" : "#6ea8ff";

  const texAir = useMemo(() => texAirPermukaan(PALET_BIOMA[bioma].air, "#7ee8ff"), [bioma]);
  const texBatu = useMemo(() => texBatuan("gunung"), []);

  const geoMedan = useMemo(() => {
    const g = new THREE.PlaneGeometry(86, 78, 84, 72);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const jalurZ = Math.sin(x * 0.12) * 3.2;
      const d = Math.abs(z - jalurZ);
      const darat = clamp01((d - 7.5) / 4.2);
      const r = ridge2(x * 0.12 + 3, z * 0.12 + 5, 89, 4);
      const y = darat > 0.02 ? 0.4 + darat * (1.8 + r * 5.2) : -0.6;
      pos.setY(i, y);
      if (darat < 0.06) c.setRGB(0.06, 0.24, 0.4);
      else if (kutub) c.setRGB(0.75 + 0.22 * darat, 0.86 + 0.12 * darat, 0.96);
      else c.setRGB(0.2 + 0.2 * darat, 0.42 + 0.18 * darat, 0.24 + 0.1 * darat);
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }, [kutub]);

  const aliran = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => ({
        offsetZ: -5.8 + (i / 15) * 11.6,
        fase: rnd(i, 301),
        cepat: 0.18 + rnd(i, 302) * 0.1,
        yBase: angin ? 2.8 + rnd(i, 303) * 2.2 : 0.65,
        utama: i % 3 !== 0,
      })),
    [angin],
  );

  const mats = useMemo(
    () => ({
      medan: new THREE.MeshStandardMaterial({ vertexColors: true, map: texBatu, roughness: 0.86, metalness: 0.06 }),
      air: new THREE.MeshStandardMaterial({ map: texAir, color: "#1580b0", emissive: "#073452", emissiveIntensity: 0.52, roughness: 0.18, metalness: 0.24 }),
      pitaA: new THREE.MeshBasicMaterial({ color: warnaUtama, toneMapped: false }),
      pitaB: new THREE.MeshBasicMaterial({ color: warnaSekunder, toneMapped: false }),
      panah: new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false }),
    }),
    [texBatu, texAir, warnaUtama, warnaSekunder],
  );

  return (
    <group>
      <mesh geometry={geoMedan} material={mats.medan} receiveShadow />
      <mesh position={[0, 0.35, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.air}>
        <planeGeometry args={[130, 130]} />
      </mesh>
      {aliran.map((al, idx) => (
        <group key={idx}>
          {[0, 0.33, 0.66].map((slot, sIdx) => {
            const u = (al.fase + slot + t * al.cepat) % 1;
            const x = -18 + u * 36;
            const z = Math.sin(x * 0.12) * 3.2 + al.offsetZ;
            const dzdx = Math.cos(x * 0.12) * 0.12 * 3.2;
            const yaw = -Math.atan2(dzdx, 1);
            const fade = Math.sin(u * Math.PI);
            if (fade < 0.06) return null;
            return (
              <group key={sIdx} position={[x, al.yBase, z]} rotation={[0, yaw, 0]} scale={[fade, 1, 1]}>
                <mesh rotation={[0, 0, Math.PI / 2]} material={al.utama ? mats.pitaA : mats.pitaB}>
                  <capsuleGeometry args={[0.09, 2.8, 4, 8]} />
                </mesh>
                <mesh position={[1.65, 0, 0]} rotation={[0, 0, -Math.PI / 2]} material={mats.panah}>
                  <coneGeometry args={[0.24, 0.6, 8]} />
                </mesh>
              </group>
            );
          })}
        </group>
      ))}
    </group>
  );
};

// =====================================================================================================
// MODE 2: IKLIM EKSTREM & DANAU SUBGLASIAL (DANAU VOSTOK!) — TANPA TERMOMETER PLASTIK!
// =====================================================================================================
const AlamIklim: React.FC<{
  jenisIklim: string;
  bioma: BiomaGeo;
  nilai: number;
  satuan: string;
  progres: number;
  t: number;
}> = ({ jenisIklim, bioma, nilai, satuan, progres, t }) => {
  const subglasial = jenisIklim === "subglasial";
  const dingin = jenisIklim === "dingin" || jenisIklim === "beku" || nilai < 0;
  const hujan = jenisIklim === "hujan" || jenisIklim === "badai";
  const p = easeInOut(clamp01(progres));

  const texEs = useMemo(() => texBatuan("es"), []);
  const texBatu = useMemo(() => texBatuan(dingin ? "gunung" : "sedimen"), [dingin]);
  const texBump = useMemo(() => texReliefDetail(12), []);
  const texAir = useMemo(() => texAirPermukaan("#1ad0f0", "#b8fbff"), []);
  const texAwan = useMemo(() => texAwanHalus(), []);

  // SUBGLASIAL (DANAU VOSTOK): koridor gua es & danau cair TERBUKA di depan (z > 0) sehingga kamera langsung melihat jelas dari detik 0!
  const geoDasarSub = useMemo(() => {
    if (!subglasial) return null;
    const g = new THREE.PlaneGeometry(66, 72, 128, 128);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      // koridor lembah terbuka lebar dari kamera (z = +18) lurus ke cekungan danau (z = -6), dinding tebing naik di kiri-kanan (|x| > 5) & belakang (z < -16)!
      const dindingX = Math.pow(clamp01((Math.abs(x) - 4.8) / 7.5), 1.35) * 6.8;
      const dindingBelakang = Math.pow(clamp01((-z - 14.0) / 10.0), 1.3) * 6.2;
      const rid = ridge2(x * 0.18 + 4, z * 0.18 + 2, 107, 4);
      const y = -1.8 + Math.max(dindingX, dindingBelakang) + rid * (0.65 + 0.55 * clamp01(Math.max(dindingX, dindingBelakang) / 4));
      pos.setY(i, y);

      // dasar batuan gelap + urat pendaran panas bumi hangat (oranye-amber) di dasar danau!
      const rDanau = Math.hypot(x * 0.9, (z + 4) * 0.7);
      const panas = Math.exp(-(rDanau * rDanau) / 56) * Math.pow(ridge2(x * 0.35 + 1, z * 0.35 + 2, 121, 3), 1.4);
      const hK = clamp01((y + 1.8) / 7.5);
      c.setRGB(0.2 + 0.24 * hK + panas * 0.85, 0.26 + 0.28 * hK + panas * 0.38, 0.36 + 0.3 * hK);
      col[i * 3] = Math.min(1, c.r);
      col[i * 3 + 1] = Math.min(1, c.g);
      col[i * 3 + 2] = Math.min(1, c.b);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }, [subglasial]);

  // atap es glasial tebal menggantung megah di atas danau (y = +4.8..+8.2, dengan stalaktit/punggungan es biru bercahaya!)
  const geoAtapEs = useMemo(() => {
    if (!subglasial) return null;
    const g = new THREE.PlaneGeometry(68, 72, 112, 112);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      // lengkung kubah es tinggi di tengah (y = 6.2) dan turun ke dinding kiri-kanan (y = 4.0) membentuk langit-langit gua es!
      const arch = 6.4 - Math.pow(clamp01(Math.abs(x) / 11.0), 1.6) * 2.4;
      const esTurun = -ridge2(x * 0.24 + 3, z * 0.22 + 7, 133, 4) * 1.45;
      const y = arch + esTurun;
      pos.setY(i, y);
      const cerah = clamp01((y - 3.6) / 3.2);
      c.setRGB(0.45 + 0.45 * cerah, 0.78 + 0.2 * cerah, 0.96 + 0.04 * cerah);
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }, [subglasial]);

  // medan iklim ekstrem umum (dingin / panas / hujan) penuh 78×78 sampai cakrawala
  const geoMedan = useMemo(() => {
    if (subglasial) return null;
    const g = new THREE.PlaneGeometry(78, 78, 88, 88);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const rid = ridge2(x * 0.13 + 4, z * 0.13 + 6, 113, 4);
      const y = 0.5 + rid * (dingin ? 6.5 : 4.2) + (fbm2(x * 0.2, z * 0.2, 23, 3) - 0.5) * 1.0;
      pos.setY(i, y);
      const k = clamp01(y / 7.0);
      if (dingin) c.setRGB(0.55 + 0.42 * k, 0.76 + 0.22 * k, 0.92 + 0.08 * k);
      else if (hujan) c.setRGB(0.14 + 0.18 * k, 0.38 + 0.24 * k, 0.26 + 0.14 * k);
      else c.setRGB(0.74 + 0.22 * k, 0.42 + 0.24 * k, 0.2 + 0.12 * k);
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }, [subglasial, dingin, hujan]);

  const mats = useMemo(
    () => ({
      dasarSub: new THREE.MeshStandardMaterial({ vertexColors: true, map: texBatu, bumpMap: texBump, bumpScale: 0.5, roughness: 0.84, metalness: 0.06 }),
      danauCair: new THREE.MeshStandardMaterial({
        map: texAir,
        color: "#38e8ff",
        emissive: "#0e80ab",
        emissiveIntensity: 0.68,
        roughness: 0.12,
        metalness: 0.28,
        transparent: true,
        opacity: 0.72,
      }),
      atapEs: new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: texEs,
        bumpMap: texBump,
        bumpScale: 0.35,
        emissive: "#2884ba",
        emissiveIntensity: 0.45,
        roughness: 0.28,
        metalness: 0.1,
        side: THREE.DoubleSide,
      }),
      medan: new THREE.MeshStandardMaterial({ vertexColors: true, map: texBatu, bumpMap: texBump, bumpScale: 0.45, roughness: dingin ? 0.62 : 0.86, metalness: 0.06 }),
      panasBumi: new THREE.MeshBasicMaterial({ color: "#ff8c38", transparent: true, opacity: 0.55, side: THREE.DoubleSide, toneMapped: false }),
    }),
    [texBatu, texBump, texAir, texEs, dingin],
  );

  if (subglasial && geoDasarSub && geoAtapEs) {
    const yAir = 0.05 + 0.35 * p;
    return (
      <group>
        {/* cahaya hangat panas bumi dari dasar danau + cahaya biru dingin dari atas kubah es! */}
        <pointLight position={[0, -0.5, -4]} intensity={20} distance={26} decay={1.4} color="#ff9d47" />
        <pointLight position={[0, 4.4, 2]} intensity={16} distance={28} decay={1.4} color="#7ce8ff" />

        {/* dasar batuan & retakan panas bumi hangat (terlihat menembus air jernih!) */}
        <mesh geometry={geoDasarSub} material={mats.dasarSub} receiveShadow />
        {/* cincin aliran panas bumi naik lembut dari dasar ke danau */}
        {[1.8, 3.8, 5.8].map((rad, i) => (
          <mesh key={i} position={[0, -0.45 + i * 0.12, -3.5]} rotation={[-Math.PI / 2, 0, 0]} scale={0.95 + 0.06 * Math.sin(t * 1.6 - i)}>
            <ringGeometry args={[rad, rad + 0.14, 48]} />
            <meshBasicMaterial color="#ff9b42" transparent opacity={0.55 - i * 0.14} side={THREE.DoubleSide} toneMapped={false} />
          </mesh>
        ))}

        {/* DANAU CAIR VOSTOK BIRU BERKILAU DI BAWAH KUBAH ES */}
        <mesh position={[0, yAir, -2]} rotation={[-Math.PI / 2, 0, 0]} material={mats.danauCair} renderOrder={4}>
          <planeGeometry args={[52, 62]} />
        </mesh>

        {/* ATAP KUBAH LAPISAN ES GLASIAL RAKSASA DI ATAS DANAU (100% terlihat membingkai atas layar!) */}
        <mesh geometry={geoAtapEs} material={mats.atapEs} renderOrder={6} />

        {/* pelat telemetri suhu dokumenter 100 % DI DALAM bingkai 9:16 */}
        <Pelat3D
          pos={[1.15, 2.1, 3.2]}
          judul={formatSkala(nilai, satuan)}
          sub="AIR CAIR · PANAS BUMI"
          aksen={SIAN}
          tinggi={0.46}
          muncul={ramp(progres, 0.2, 0.55)}
        />
      </group>
    );
  }

  // lanskap iklim ekstrem umum (dingin / panas / hujan) tanpa termometer plastik
  const warnaTermal = dingin ? SIAN : hujan ? "#38b6ff" : "#ff6b35";
  return (
    <group>
      {geoMedan ? <mesh geometry={geoMedan} material={mats.medan} receiveShadow /> : null}
      {/* gelombang kontur termal alami di permukaan medan */}
      {[3.2, 6.2, 9.4].map((rad, i) => (
        <mesh key={i} position={[0, 3.4 + i * 0.18, -3]} rotation={[-Math.PI / 2, 0, 0]} scale={0.95 + 0.06 * Math.sin(t * 1.6 - i)} renderOrder={6}>
          <ringGeometry args={[rad, rad + 0.16, 56]} />
          <meshBasicMaterial color={warnaTermal} transparent opacity={0.62 - i * 0.16} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
      ))}
      {/* awan kabut atmosfer sesuai iklim */}
      {[0, 1].map((i) => (
        <mesh key={i} position={[-4 + i * 9 + t * 0.35, 8.2 + i * 1.4, -8]} rotation={[-Math.PI / 2, 0, i * 0.5]} renderOrder={7}>
          <planeGeometry args={[28, 18]} />
          <meshBasicMaterial map={texAwan} color={dingin ? "#d9f4ff" : hujan ? "#8eb8d9" : "#ffd6a8"} transparent opacity={0.34} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      ))}
      <Pelat3D
        pos={[4.4, 5.4, 2.5]}
        judul={formatSkala(nilai, satuan)}
        sub={dingin ? "ZONA BEKU EKSTREM" : hujan ? "CURAH HUJAN EKSTREM" : "ZONA PANAS EKSTREM"}
        aksen={warnaTermal}
        tinggi={0.72}
        muncul={ramp(progres, 0.2, 0.55)}
      />
    </group>
  );
};

// =====================================================================================================
// MODE 3: PERUBAHAN WAKTU & PENGANGKATAN ISOSTATIK (LANSKAP 3D PENUH, NOL LINGKARAN KUNING!)
// =====================================================================================================
const AlamWaktu: React.FC<{
  jenisUbah: string;
  bioma: BiomaGeo;
  lokasi: string;
  tahunAwal: number | null;
  tahunAkhir: number | null;
  persenUbah: number;
  nilai: number;
  satuan: string;
  progres: number;
  aksen: string;
}> = ({ jenisUbah, bioma, lokasi, tahunAwal, tahunAkhir, persenUbah, nilai, satuan, progres, aksen }) => {
  const p = easeInOut(clamp01(progres));
  const angkat = jenisUbah === "angkat" || jenisUbah === "rebound";
  const tenggelam = jenisUbah === "tenggelam";
  const hutan = jenisUbah === "hutan";
  const meluas = jenisUbah === "meluas";

  const texAir = useMemo(() => texAirPermukaan(PALET_BIOMA[bioma].air, "#8ceeff"), [bioma]);
  const texBatu = useMemo(() => texBatuan(angkat ? "gunung" : "sedimen"), [angkat]);
  const texEs = useMemo(() => texBatuan("es"), []);
  const texBump = useMemo(() => texReliefDetail(14), []);
  const texPasir = useMemo(() => texPasirGaram(), []);

  // medan daratan 3D penuh (132×132) — untuk `angkat`: benua berpegunungan terangkat naik saat es mencair!
  const geoDaratan = useMemo(() => {
    const g = new THREE.PlaneGeometry(76, 76, 132, 132);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    const c = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x * 0.9, (z + 2) * 0.85);
      const rid = ridge2(x * 0.15 + 3, z * 0.15 + 7, 137, 5);
      const n = (fbm2(x * 0.22 + 1, z * 0.22 + 5, 141, 3) - 0.5) * 0.85;

      if (angkat || tenggelam) {
        // benua/pulau bergunung dikelilingi samudra luas
        const bentuk = Math.exp(-(r * r) / 145) * (3.8 + rid * 5.0) + Math.exp(-Math.pow((r - 12) / 5, 2)) * rid * 2.4;
        const y = -1.6 + bentuk + n * 0.6;
        pos.setY(i, y);
        const k = clamp01((y + 1.2) / 7.5);
        if (angkat) c.setRGB(0.24 + 0.4 * k, 0.28 + 0.38 * k, 0.34 + 0.38 * k);
        else c.setRGB(0.18 + 0.24 * k, 0.44 + 0.24 * k, 0.22 + 0.12 * k);
      } else {
        // cekungan danau/laut menyusut (mis. Laut Aral) dikelilingi perbukitan gurun/pasir garam
        const cekung = clamp01((r - 6.5) / 8.5);
        const y = -1.2 + cekung * (3.8 + rid * 4.2) + n * 0.5;
        pos.setY(i, y);
        if (hutan) c.setRGB(0.28 + 0.14 * cekung, 0.44 + 0.16 * cekung, 0.22 + 0.08 * cekung);
        else c.setRGB(0.68 + 0.2 * cekung, 0.56 + 0.16 * cekung, 0.4 + 0.1 * cekung);
      }
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }, [angkat, tenggelam, hutan]);

  // selimut es glasial bertekstur & berelief celah es biru di atas benua (0 sel polos putih!)
  const geoSelimutEs = useMemo(() => {
    if (!angkat) return null;
    const g = new THREE.PlaneGeometry(34, 34, 88, 88);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      const kubah = Math.max(0, 1 - (r / 15.5) ** 2);
      const celah = ridge2(x * 0.28 + 4, z * 0.28 + 9, 149, 4);
      const y = kubah * (3.2 + celah * 2.1);
      pos.setY(i, y);
      // celah gletser biru glasial tajam vs punggung es putih-biru
      c.setRGB(0.42 + 0.52 * celah, 0.72 + 0.25 * celah, 0.92 + 0.08 * celah);
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }, [angkat]);

  const mats = useMemo(
    () => ({
      darat: new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: angkat || tenggelam ? texBatu : texPasir,
        bumpMap: texBump,
        bumpScale: 0.52,
        roughness: 0.84,
        metalness: 0.06,
      }),
      air: new THREE.MeshStandardMaterial({
        map: texAir,
        color: "#1da8db",
        emissive: "#0a4c70",
        emissiveIntensity: 0.48,
        roughness: 0.16,
        metalness: 0.24,
        transparent: true,
        opacity: 0.88,
      }),
      garisLama: new THREE.MeshBasicMaterial({ color: aksen, transparent: true, opacity: 0.78, side: THREE.DoubleSide, toneMapped: false }),
    }),
    [angkat, tenggelam, texBatu, texBump, texPasir, texAir, aksen],
  );

  if (angkat) {
    // Fase 1 (p 0..0.45): lapisan es mencair menyusut; Fase 2 (p 0.15..1.0): daratan batuan terangkat naik +3.6 unit dari laut!
    const sisaEs = clamp01(1 - p / 0.58);
    const naikY = -1.6 + easeInOut(clamp01((p - 0.1) / 0.9)) * 3.6;
    return (
      <group>
        {/* samudra tetap di y = 0 */}
        <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.air} renderOrder={4}>
          <planeGeometry args={[140, 140]} />
        </mesh>

        {/* benua berbatu yang BENAR-BENAR TERANGKAT NAIK keluar dari permukaan laut! */}
        <group position={[0, naikY, 0]}>
          <mesh geometry={geoDaratan} material={mats.darat} receiveShadow />
        </group>

        {/* lapisan es glasial bertekstur celah biru di atas benua yang mencair & menghilang */}
        {geoSelimutEs && sisaEs > 0.02 ? (
          <mesh
            geometry={geoSelimutEs}
            position={[0, naikY + 1.8, -2]}
            scale={[0.3 + 0.7 * sisaEs, Math.max(0.05, sisaEs), 0.3 + 0.7 * sisaEs]}
            renderOrder={6}
          >
            <meshStandardMaterial
              vertexColors
              map={texEs}
              bumpMap={texBump}
              bumpScale={0.48}
              emissive="#3b9cd9"
              emissiveIntensity={0.28}
              roughness={0.42}
              transparent
              opacity={0.88 * sisaEs}
            />
          </mesh>
        ) : null}

        {/* mistar kenaikan vertikal bersih 100 % DI DALAM bingkai 9:16 (0 M → +1.000 M, aman di atas subtitle!) */}
        <MistarVertikal3D
          x={3.2}
          z={3.5}
          yAtas={6.0}
          yBawah={0.2}
          nilaiMaks={nilai || 1000}
          satuan={satuan || "M"}
          nolDiAtas={false}
          progres={p}
          aksen={SIAN}
          skalaLabel={1.15}
          labelKiri
        />
      </group>
    );
  }

  // Mode menyusut (Laut Aral) / tenggelam / meluas / hutan di atas lanskap 3D penuh
  const rasioSusut = Math.max(0.18, 1 - clamp01(persenUbah / 100) * 0.8);
  const yAir = tenggelam ? -0.4 + p * 3.4 : meluas ? -0.6 + p * 2.2 : 1.3 - (1 - rasioSusut) * 2.4 * p;
  const pakaiTahun = tahunAwal !== null && tahunAkhir !== null;
  const tahunKini = pakaiTahun ? Math.round(tahunAwal + (tahunAkhir - tahunAwal) * p) : 0;
  // JANGAN memaksakan angka tahun "1960 → 2024" bila narasi tidak menyebut tahun! (perbaikan 2026-12-21)
  const judulPelat = pakaiTahun
    ? `${tahunAwal} → ${tahunKini}`
    : `${Math.round(persenUbah * p)}% ${tenggelam ? "NAIK" : meluas ? "MELUAS" : "SURUT"}`;
  const subPelat = pakaiTahun
    ? tenggelam
      ? "PERMUKAAN LAUT NAIK"
      : `${Math.round(persenUbah * p)}% BERUBAH`
    : (lokasi || (tenggelam ? "PERMUKAAN AIR NAIK" : "PERMUKAAN AIR SURUT")).slice(0, 26);

  return (
    <group>
      <mesh geometry={geoDaratan} material={mats.darat} receiveShadow />
      {/* permukaan air danau/laut yang benar-benar surut atau naik terhadap kontur cekungan nyata! */}
      <mesh position={[0, yAir, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.air} renderOrder={4}>
        <planeGeometry args={[120, 120]} />
      </mesh>
      {/* garis batas pantai lama bercahaya (ghost shoreline) */}
      {!tenggelam ? (
        <mesh position={[0, 1.35, -2]} rotation={[-Math.PI / 2, 0, 0]} material={mats.garisLama} renderOrder={6}>
          <ringGeometry args={[8.6, 8.95, 64]} />
        </mesh>
      ) : null}
      {/* lencana bersih di kanan-tengah (bebas tahun palsu 1960→2024!) */}
      <Pelat3D
        pos={[1.6, 4.4, 3.5]}
        judul={judulPelat}
        sub={subPelat}
        aksen={SIAN}
        tinggi={0.58}
        muncul={1}
      />
    </group>
  );
};

// =====================================================================================================
// KOMPONEN TEMPLAT UTAMA: `dinamika-peta` (Geografi v6)
// =====================================================================================================
export const DinamikaPeta: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const { rencana } = useSutradara();
  const tema = temaById(rencana?.tema);

  const mode = str(params.mode, "arus");
  const lokasi = str(params.lokasi, "");
  const nilai = num(params.nilai, mode === "iklim" ? -3 : mode === "waktu" ? 1000 : 9);
  const satuan = str(params.satuan, mode === "iklim" ? "°C" : mode === "waktu" ? "M" : "KM/JAM");
  const jenisArus = str(params.jenisArus, "hangat");
  const jenisIklimParam = str(params.jenisIklim, "");
  const jenisIklim = jenisIklimParam || (/vostok|subglasial|bawah es|danau/i.test(lokasi) ? "subglasial" : nilai < 0 ? "dingin" : "panas");
  const jenisUbahParam = str(params.jenisUbah, "");
  const jenisUbah = jenisUbahParam || (/angkat|naik|rebound|isosta/i.test(lokasi) ? "angkat" : "menyusut");
  const tahunAwal = params.tahunAwal !== undefined && Number.isFinite(Number(params.tahunAwal)) ? Number(params.tahunAwal) : null;
  const tahunAkhir = params.tahunAkhir !== undefined && Number.isFinite(Number(params.tahunAkhir)) ? Number(params.tahunAkhir) : null;
  const persenUbah = num(params.persenUbah, 85);

  const bioma = deteksiBioma(params.bioma, lokasi, `${jenisIklim} ${jenisUbah} ${mode === "arus" ? "laut" : ""}`);
  const aksen = tema?.aksen ?? PALET_BIOMA[bioma].aksen;

  const penuh = rencana?.hudPenuh ?? null;
  const tSelesai = penuh !== null ? Math.max(1.8, Math.min(dur - 0.5, penuh)) : Math.max(2.2, dur * 0.82);
  const progres = ramp(t, 0.25, tSelesai);

  // langit khusus subglasial (biru glasial dalam bercahaya di dalam gua es Danau Vostok!)
  const langitKhusus = useMemo(() => {
    if (mode === "iklim" && jenisIklim === "subglasial") {
      return { top: "#072848", bottom: "#136494", glow: "#6ce6ff", kabut: "#0d4b73", near: 12, far: 48 };
    }
    return undefined;
  }, [mode, jenisIklim]);

  const arahan = useMemo<ArahanFn>(() => {
    return (tt: number) => {
      const u = clamp01(tt / Math.max(0.5, dur));
      const k = 0.45 * u + 0.55 * easeInOut(u);
      const up = new THREE.Vector3(0, 1, 0);
      if (mode === "arus") {
        const pos = new THREE.Vector3(-4.5 + 9.0 * k, 12.5 - 1.5 * k, 18.5 - 1.5 * Math.sin(k * Math.PI));
        const look = new THREE.Vector3(-1.5 + 3.0 * k, 0.8, 0);
        return { pos, look, fov: 44, roll: 0, up };
      }
      if (mode === "iklim") {
        if (jenisIklim === "subglasial") {
          // kamera meluncur mulus di dalam kubah gua es terbuka di atas Danau Vostok (100% bebas terhalang dinding!)
          const pos = new THREE.Vector3(-1.4 + 2.8 * k, 2.4 + 0.35 * k, 13.5 - 4.2 * k);
          const look = new THREE.Vector3(0.15, 1.35, -5.0);
          return { pos, look, fov: 48, roll: 0, up };
        }
        const ang = -0.2 + 0.4 * k;
        const dist = 21.0 - 2.0 * k;
        return { pos: new THREE.Vector3(Math.sin(ang) * dist, 10.2 + 1.4 * k, Math.cos(ang) * dist), look: new THREE.Vector3(0.5, 3.0, -3.0), fov: 44, roll: 0, up };
      }
      // mode waktu (termasuk pengangkatan daratan Antartika): sudut miring megah dari permukaan laut naik menarik mundur!
      const pos = new THREE.Vector3(-3.0 + 6.0 * k, 8.6 + 4.4 * k, 22.0 + 2.5 * k);
      const look = new THREE.Vector3(0.6, 2.2 + 1.0 * k, -1.5);
      return { pos, look, fov: 44, roll: 0, up };
    };
  }, [dur, mode, jenisIklim]);

  const shots = useMemo<CamKey[][]>(() => [[{ t: 0, pos: [0, 10, 22], look: [0, 2, 0], fov: 44 }]], []);

  return (
    <PanggungAlam shots={shots} arahan={arahan} hud={params.hud} dur={dur} bioma={bioma} langit={langitKhusus}>
      {mode === "iklim" ? (
        <AlamIklim jenisIklim={jenisIklim} bioma={bioma} nilai={nilai} satuan={satuan} progres={progres} t={t} />
      ) : mode === "waktu" ? (
        <AlamWaktu jenisUbah={jenisUbah} bioma={bioma} lokasi={lokasi} tahunAwal={tahunAwal} tahunAkhir={tahunAkhir} persenUbah={persenUbah} nilai={nilai} satuan={satuan} progres={progres} aksen={aksen} />
      ) : (
        <AlamArus jenisArus={jenisArus} bioma={bioma} t={t} />
      )}
    </PanggungAlam>
  );
};
