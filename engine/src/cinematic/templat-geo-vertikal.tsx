/**
 * TEMPLAT GEOGRAFI v6 ("Perspektif Dunia Nyata 3D"): `potongan-vertikal`
 * 4 DUNIA 3D PENUH SAMPAI CAKRAWALA beresolusi tinggi (slope-shading + curvature AO + bumpMap relief tajam +
 * label mistar 100 % di dalam bingkai 9:16 + nol kotak mainan + nol lantai grid + nol Auto-Anchor):
 *  - `mode: "kedalaman"`  (dim-kedalaman)  : Menyelam penuh dari permukaan laut 3D luas (rak es tabular kutub)
 *                                            menembus air & sinar matahari menuju palung dasar laut berelief kontur.
 *  - `mode: "ketinggian"` (dim-ketinggian) : Pegunungan 3D kolosal berelief tajam (180×180 + slope snow/rock shading)
 *                                            menjulang dari permukaan laut menembus awan kabut lembut ke puncak.
 *  - `mode: "jurang"`     (dim-jurang)     : Jurang/ngarai/palung gletser 3D penuh (180×180 + tebing es/batu curam),
 *                                            kamera menukik masuk di antara dinding tebing hingga dasar berkabut.
 *  - `mode: "lempeng"`    (dim-lempeng)    : Hamparan bentang alam penuh + kupasan geologis depan (es/beban-es/tektonik).
 * 100 % deterministik (useSec), tanpa useFrame/Math.random, 0 blank cells & 0 kedip.
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import {
  deteksiBioma,
  fbm2,
  keMeter,
  MistarVertikal3D,
  num,
  ObjekPembanding3D,
  PALET_BIOMA,
  PanggungAlam,
  Pelat3D,
  pilihPembandingVertikal,
  ridge2,
  str,
  texAirPermukaan,
  texAwanHalus,
  texBatuan,
  texCahayaBawahAir,
  texLapisanKerak,
  texMagma,
  texReliefDetail,
  type BiomaGeo,
} from "./geo-skala.tsx";
import { clamp01, easeInOut, ramp } from "./look.ts";
import { useSec, type CamKey } from "./stage.tsx";
import type { ArahanFn } from "./sutradara.tsx";
import { useSutradara } from "./sutradara.tsx";
import { temaById } from "../scene/buku-visual.ts";
import type { CineProps } from "./templates.tsx";

const EMAS = "#ffb347";
const SIAN = "#4ceeff";

const lerpHex = (a: string, b: string, k: number) => {
  const c1 = new THREE.Color(a);
  const c2 = new THREE.Color(b);
  return `#${c1.lerp(c2, clamp01(k)).getHexString()}`;
};

// =====================================================================================================
// MODE 1: KEDALAMAN LAUT / BAWAH LAUT — MENYELAM PENUH KE PALUNG LAUT 3D BERELIEF TAJAM
// =====================================================================================================
const AlamKedalaman: React.FC<{
  nilai: number;
  satuan: string;
  bioma: BiomaGeo;
  pembandingMinta?: string;
  progres: number;
  t: number;
  aksen: string;
}> = ({ nilai, satuan, bioma, pembandingMinta, progres, aksen }) => {
  const yPermukaan = 0;
  const yDasar = -12.6;
  const tinggiAir = yPermukaan - yDasar;
  const meter = keMeter(nilai, satuan);
  const pembanding = useMemo(() => pilihPembandingVertikal(meter, "kedalaman", pembandingMinta), [meter, pembandingMinta]);
  const kutub = bioma === "es";

  const texAir = useMemo(() => texAirPermukaan(kutub ? "#116c99" : "#1285b5", "#9ef2ff"), [kutub]);
  const texSinar = useMemo(() => texCahayaBawahAir(), []);
  const texDasar = useMemo(() => texBatuan("laut"), []);
  const texBump = useMemo(() => texReliefDetail(12), []);
  const texAwan = useMemo(() => texAwanHalus(), []);

  // permukaan laut luas 140×140 bergelombang halus (diam vertikal agar 0 kedip saat transisi!)
  const geoPermukaan = useMemo(() => {
    const g = new THREE.PlaneGeometry(140, 140, 72, 72);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, Math.sin(x * 0.24 + z * 0.14) * 0.14 + Math.cos(z * 0.28 - x * 0.11) * 0.1);
    }
    g.computeVertexNormals();
    return g;
  }, []);

  // dasar laut & dinding palung benua 3D tajam (156×156) + garis kontur batimetri sian menyala lembut!
  const geoDasar = useMemo(() => {
    const NX = 156;
    const NZ = 156;
    const g = new THREE.PlaneGeometry(76, 84, NX, NZ);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const hs = new Float32Array(pos.count);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const pusat = Math.sin(z * 0.085) * 1.4;
      const dist = Math.abs(x - pusat);
      const r = ridge2(x * 0.15 + 3.1, z * 0.14 + 5.7, 17, 4);
      const f = fbm2(x * 0.28 + 9, z * 0.28 + 2, 29, 3);
      // tebing lereng benua curam di kiri & kanan membingkai penyelaman (naik sampai y = -2.2), dasar palung di y ~ -12.6
      const dinding = Math.pow(clamp01((dist - 1.8) / 9.2), 1.25) * 10.6;
      const punggung = r * 2.8 + (f - 0.5) * 1.1;
      // bukit kecil di dasar palung agar dasar laut kaya topografi
      const y = yDasar + dinding + punggung * (0.45 + 0.55 * clamp01(dist / 7));
      hs[i] = y;
      pos.setY(i, y);
    }
    g.computeVertexNormals();

    const norm = g.attributes.normal as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const y = hs[i];
      const ny = norm.getY(i);
      const hNorm = clamp01((y - yDasar) / 11.0);
      // kontur batimetri sonar halus tiap 1.6 unit kedalaman (membuat kedalaman dasar laut terbaca super jelas!)
      const fase = ((y * 0.62) % 1 + 1) % 1;
      const kontur = Math.pow(Math.max(0, 1 - Math.abs(fase - 0.5) * 22), 2.5);
      // tebing curam sedikit lebih gelap, punggung datar lebih terang
      const ao = 0.62 + 0.48 * clamp01(ny);
      c.setRGB(
        (0.14 + 0.22 * hNorm) * ao + kontur * 0.18,
        (0.32 + 0.34 * hNorm) * ao + kontur * 0.52,
        (0.48 + 0.32 * hNorm) * ao + kontur * 0.62,
      );
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  }, [yDasar]);

  // rak es tabular realistis JAUH di garis cakrawala kutub (hanya di atas laut, nol bidang pucat di bawah air!)
  const geoRakEs = useMemo(() => {
    if (!kutub) return null;
    const g = new THREE.PlaneGeometry(84, 18, 72, 20);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      // z ∈ [-9, +9]: tepi depan (z = +9) turun tepat ke y = 0.05 (garis pantai rak es!), belakang naik jadi tebing es glasial!
      const fEs = clamp01((9.0 - z) / 6.5);
      const r = ridge2(x * 0.16 + 2, z * 0.16 + 4, 83, 3);
      const y = 0.05 + Math.pow(fEs, 0.75) * (2.2 + r * 3.0);
      pos.setY(i, y);
      const k = clamp01(y / 4.8);
      c.setRGB(0.68 + 0.3 * k, 0.85 + 0.13 * k, 0.97 + 0.03 * k);
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }, [kutub]);

  // 5 berkas cahaya matahari bawah air (halus, terpisah rapi, statis sudutnya → 0 kedip!)
  const sinarList = useMemo(
    () => [
      { x: -4.2, z: -6.0, w: 4.8, h: 11.5, rotZ: -0.15 },
      { x: -1.4, z: -9.0, w: 5.4, h: 12.2, rotZ: -0.12 },
      { x: 1.6, z: -7.5, w: 5.0, h: 11.8, rotZ: -0.14 },
      { x: 4.5, z: -11.0, w: 5.8, h: 12.6, rotZ: -0.11 },
      { x: -0.2, z: -15.0, w: 7.0, h: 13.0, rotZ: -0.13 },
    ],
    [],
  );

  const mats = useMemo(
    () => ({
      air: new THREE.MeshStandardMaterial({
        map: texAir,
        color: kutub ? "#3cc2ea" : "#2cc4f0",
        emissive: "#0c567d",
        emissiveIntensity: 0.48,
        roughness: 0.2,
        metalness: 0.22,
        transparent: true,
        opacity: 0.76,
        side: THREE.DoubleSide,
      }),
      dasar: new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: texDasar,
        bumpMap: texBump,
        bumpScale: 0.45,
        roughness: 0.84,
        metalness: 0.08,
      }),
      rakEs: new THREE.MeshStandardMaterial({
        vertexColors: true,
        bumpMap: texBump,
        bumpScale: 0.28,
        roughness: 0.55,
        metalness: 0.06,
      }),
      sinar: new THREE.MeshBasicMaterial({
        map: texSinar,
        color: "#7ae8ff",
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    }),
    [texAir, texDasar, texBump, texSinar, kutub],
  );

  return (
    <group>
      {/* lampu sorot bawah air menyinari lekukan tebing palung & dasar laut depan agar kaya detail (0 sel gelap kosong!) */}
      <pointLight position={[0, -5.5, 4.0]} intensity={18} distance={38} decay={1.3} color="#5cd6ff" />
      <pointLight position={[-3.5, -10.0, -4.0]} intensity={16} distance={34} decay={1.3} color="#3cb8f0" />
      <pointLight position={[0.5, -9.8, 9.5]} intensity={20} distance={32} decay={1.3} color="#38b8f0" />

      {/* awan langit lembut di atas cakrawala (menghilangkan langit polos di frame permukaan!) */}
      <mesh position={[-6, 11.5, -36]} renderOrder={1}>
        <planeGeometry args={[52, 20]} />
        <meshBasicMaterial map={texAwan} color="#d6f0ff" transparent opacity={0.42} depthWrite={false} />
      </mesh>
      <mesh position={[10, 9.5, -42]} renderOrder={1}>
        <planeGeometry args={[58, 22]} />
        <meshBasicMaterial map={texAwan} color="#b8e4ff" transparent opacity={0.36} depthWrite={false} />
      </mesh>

      {/* permukaan laut luas sampai cakrawala */}
      <mesh geometry={geoPermukaan} material={mats.air} position={[0, yPermukaan, 0]} renderOrder={5} />

      {/* rak es & tebing gletser tabular alami jauh di cakrawala kutub (di atas permukaan laut saja!) */}
      {geoRakEs ? <mesh geometry={geoRakEs} material={mats.rakEs} position={[0, 0, -34]} receiveShadow /> : null}

      {/* berkas sinar matahari menembus air ke kedalaman */}
      {sinarList.map((sr, i) => (
        <mesh key={i} position={[sr.x, -sr.h * 0.46, sr.z]} rotation={[0, 0, sr.rotZ]} material={mats.sinar} renderOrder={6}>
          <planeGeometry args={[sr.w, sr.h]} />
        </mesh>
      ))}

      {/* dasar laut & tebing palung 3D berelief tajam + kontur batimetri */}
      <mesh geometry={geoDasar} material={mats.dasar} position={[0, 0, -6]} receiveShadow />

      {/* mistar kedalaman dokumenter 100% DI DALAM bingkai 9:16 & bebas terpotong dasar laut! */}
      <MistarVertikal3D
        x={1.95}
        z={3.8}
        yAtas={yPermukaan - 0.3}
        yBawah={yDasar + 2.3}
        nilaiMaks={nilai}
        satuan={satuan}
        nolDiAtas
        progres={progres}
        aksen={aksen}
        skalaLabel={0.92}
        tandaMinus
        labelKiri
      />

      {/* pembanding HANYA jika diminta eksplisit karena disebut di naskah */}
      {pembanding.map((pb) => {
        const rasio = clamp01(pb.tinggiM / meter);
        const hUnit = Math.max(1.2, Math.min(tinggiAir * 0.82, tinggiAir * rasio));
        const terbalik = pb.id === "everest";
        return (
          <group key={pb.id}>
            <ObjekPembanding3D id={pb.id} tinggiUnit={hUnit} pos={[-1.4, terbalik ? -0.1 : -hUnit, 1.5]} aksen={EMAS} terbalik={terbalik} muncul={ramp(progres, 0.25, 0.5)} />
            <Pelat3D pos={[-1.4, -hUnit - 0.55, 2.2]} judul={pb.nama} sub={pb.labelTinggi} aksen={EMAS} tinggi={0.44} muncul={ramp(progres, 0.25, 0.5)} />
          </group>
        );
      })}
    </group>
  );
};

// =====================================================================================================
// MODE 2: KETINGGIAN GUNUNG 3D SKALA NYATA DARI PERMUKAAN LAUT (180×180 + SLOPE SHADING + AWAN VOLUMETRIK)
// =====================================================================================================
const AlamKetinggian: React.FC<{
  nilai: number;
  satuan: string;
  bioma: BiomaGeo;
  pembandingMinta?: string;
  progres: number;
  t: number;
  aksen: string;
}> = ({ nilai, satuan, bioma, pembandingMinta, progres, t, aksen }) => {
  const yLaut = 0;
  const yPuncak = 13.6;
  const tinggiGunung = yPuncak - yLaut;
  const meter = keMeter(nilai, satuan);
  const pembanding = useMemo(() => pilihPembandingVertikal(meter, "ketinggian", pembandingMinta), [meter, pembandingMinta]);

  const texAir = useMemo(() => texAirPermukaan(PALET_BIOMA[bioma].air, "#92ecff"), [bioma]);
  const texAwan = useMemo(() => texAwanHalus(), []);
  const texGunung = useMemo(() => texBatuan(bioma === "gurun" ? "sedimen" : "gunung"), [bioma]);
  const texBump = useMemo(() => texReliefDetail(14), []);

  // pegunungan 3D kolosal 180×180 tajam dengan punggungan tajam (arête), erosi, curvature AO, & slope snow-vs-cliff!
  const geoPegunungan = useMemo(() => {
    const N = 180;
    const g = new THREE.PlaneGeometry(66, 66, N, N);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const hs = new Float32Array(pos.count);

    const peaks = [
      { x: -1.1, z: -3.6, r: 15.0, h: yPuncak, p: 1.48 },
      { x: -11.5, z: -9.5, r: 14.5, h: 10.4, p: 1.45 },
      { x: 10.6, z: -11.0, r: 14.0, h: 9.8, p: 1.5 },
      { x: -6.2, z: -16.5, r: 16.0, h: 11.4, p: 1.45 },
      { x: 5.4, z: -18.5, r: 15.5, h: 10.8, p: 1.45 },
      { x: -19.5, z: -16.0, r: 16.5, h: 11.0, p: 1.4 },
      { x: 18.5, z: -15.0, r: 16.0, h: 9.8, p: 1.4 },
      { x: -0.4, z: 3.6, r: 8.8, h: 4.2, p: 1.65 },
    ];

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      let base = 0;
      for (const pk of peaks) {
        const d = Math.hypot((x - pk.x) * 1.04, (z - pk.z) * 1.08);
        const u = Math.max(0, 1 - d / pk.r);
        base = Math.max(base, Math.pow(u, pk.p) * pk.h);
      }
      // erosi jurang & punggungan arête tajam multi-frekuensi!
      const rid1 = ridge2(x * 0.17 + 4.3, z * 0.17 + 8.1, 43, 5);
      const rid2 = ridge2(x * 0.42 + 1.1, z * 0.42 + 2.7, 97, 3);
      const pantaiFade = clamp01((15.5 - z) / 8.0);
      const h = base > 0.15 ? base * (0.72 + 0.34 * rid1 + 0.12 * rid2) * pantaiFade : -0.8;
      const y = Math.min(yPuncak, h);
      hs[i] = y;
      pos.setY(i, y);
    }
    g.computeVertexNormals();

    // pewarnaan realistis berbasis KEMIRINGAN LERENG (normal.y) + KELENGKUNGAN (AO lembah gelap, punggung terang)!
    const norm = g.attributes.normal as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    const at = (ix: number, iz: number) => hs[Math.min(N, Math.max(0, iz)) * (N + 1) + Math.min(N, Math.max(0, ix))];

    for (let iz = 0; iz <= N; iz++) {
      for (let ix = 0; ix <= N; ix++) {
        const i = iz * (N + 1) + ix;
        const y = hs[i];
        const ny = clamp01(norm.getY(i));
        const f = clamp01(y / yPuncak);
        const lap = (at(ix - 2, iz) + at(ix + 2, iz) + at(ix, iz - 2) + at(ix, iz + 2)) / 4 - y;
        const ao = Math.min(1.18, Math.max(0.68, 1 - lap * 0.38));
        // lereng landai & punggung tinggi menahan salju tebal; tebing terjal (ny rendah) memperlihatkan granit gelap tajam!
        const salju = clamp01((ny - 0.48) * 3.4 + (f - 0.42) * 1.4);

        if (bioma === "es") {
          // Antartika / Gunung Vinson: tebing granit gelap dingin vs salju cemerlang & es biru di lembah
          const rockR = 0.24 + 0.16 * f;
          const rockG = 0.3 + 0.18 * f;
          const rockB = 0.4 + 0.2 * f;
          const snowR = 0.92;
          const snowG = 0.96;
          const snowB = 1.0;
          c.setRGB(
            (rockR + (snowR - rockR) * salju) * ao,
            (rockG + (snowG - rockG) * salju) * ao,
            (rockB + (snowB - rockB) * salju) * ao,
          );
        } else if (bioma === "vulkanik") {
          const lava = f > 0.85 ? (f - 0.85) * 4.0 : 0;
          c.setRGB((0.22 + 0.18 * f + lava * 0.6) * ao, (0.2 + 0.14 * f + lava * 0.18) * ao, (0.24 + 0.12 * f) * ao);
        } else if (bioma === "gurun") {
          c.setRGB((0.68 + 0.22 * f) * ao, (0.45 + 0.22 * f) * ao, (0.28 + 0.15 * f) * ao);
        } else {
          if (salju > 0.55 && f > 0.48) c.setRGB(0.92 * ao, 0.95 * ao, 1.0 * ao);
          else if (f > 0.28) c.setRGB((0.36 + 0.2 * f) * ao, (0.37 + 0.18 * f) * ao, (0.42 + 0.18 * f) * ao);
          else c.setRGB((0.16 + 0.18 * f) * ao, (0.42 + 0.2 * f) * ao, (0.2 + 0.12 * f) * ao);
        }
        col[i * 3] = Math.min(1, c.r);
        col[i * 3 + 1] = Math.min(1, c.g);
        col[i * 3 + 2] = Math.min(1, c.b);
      }
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  }, [bioma, yPuncak]);

  // awan atmosfer tegak lembut (menghadap kamera — TIDAK PERNAH menjadi irisan kertas datar memotong gunung!)
  const awanBelakang = useMemo(
    () => [
      { pos: [-11.0, 5.8, -12.0] as [number, number, number], s: [24, 9.5] as [number, number], op: 0.42, v: 0.25 },
      { pos: [10.5, 6.8, -14.5] as [number, number, number], s: [26, 10.5] as [number, number], op: 0.38, v: -0.22 },
      { pos: [-2.0, 15.8, -28.0] as [number, number, number], s: [48, 16] as [number, number], op: 0.34, v: 0.18 },
      { pos: [8.0, 13.5, -24.0] as [number, number, number], s: [40, 14] as [number, number], op: 0.3, v: -0.15 },
      { pos: [-7.5, 3.6, 2.5] as [number, number, number], s: [18, 6.5] as [number, number], op: 0.28, v: 0.2 },
    ],
    [],
  );

  const mats = useMemo(
    () => ({
      gunung: new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: texGunung,
        bumpMap: texBump,
        bumpScale: 0.55,
        roughness: bioma === "es" ? 0.62 : 0.84,
        metalness: 0.06,
      }),
      laut: new THREE.MeshStandardMaterial({
        map: texAir,
        color: bioma === "es" ? "#2d92bf" : "#1f8bb8",
        emissive: "#083a59",
        emissiveIntensity: 0.45,
        roughness: 0.18,
        metalness: 0.24,
      }),
    }),
    [texGunung, texBump, texAir, bioma],
  );

  return (
    <group>
      {/* samudra / permukaan laut 0 M membentang penuh sampai cakrawala */}
      <mesh position={[0, yLaut, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.laut} receiveShadow>
        <planeGeometry args={[150, 150]} />
      </mesh>

      {/* pegunungan 3D kolosal tajam */}
      <mesh geometry={geoPegunungan} material={mats.gunung} receiveShadow />

      {/* awan atmosfer lembut di langit & di celah lereng belakang (bebas garis kertas!) */}
      {awanBelakang.map((aw, i) => (
        <mesh key={i} position={[aw.pos[0] + t * aw.v, aw.pos[1], aw.pos[2]]} renderOrder={7}>
          <planeGeometry args={aw.s} />
          <meshBasicMaterial map={texAwan} color="#e8f5ff" transparent opacity={aw.op} depthWrite={false} />
        </mesh>
      ))}

      {/* mistar elevasi dokumenter 100 % DI DALAM bingkai 9:16 & di depan lereng gunung (bebas terpotong tepi!) */}
      <MistarVertikal3D
        x={2.6}
        z={4.0}
        yAtas={yPuncak - 1.6}
        yBawah={yLaut + 0.8}
        nilaiMaks={nilai}
        satuan={satuan}
        nolDiAtas={false}
        progres={progres}
        aksen={aksen}
        skalaLabel={0.94}
        labelKiri
      />

      {/* pembanding HANYA jika diminta eksplisit karena disebut di naskah */}
      {pembanding.map((pb) => {
        const rasio = Math.min(0.92, pb.tinggiM / meter);
        const hUnit = Math.max(1.2, tinggiGunung * rasio);
        const isJet = pb.id === "pesawat";
        return (
          <group key={pb.id}>
            <ObjekPembanding3D id={pb.id} tinggiUnit={hUnit} pos={[isJet ? -4 + progres * 8 : 2.1, yLaut, 2.2]} aksen={SIAN} muncul={ramp(progres, 0.25, 0.5)} />
            <Pelat3D pos={[2.1, hUnit + 0.65, 2.8]} judul={pb.nama} sub={pb.labelTinggi} aksen={SIAN} tinggi={0.46} muncul={ramp(progres, 0.25, 0.5)} />
          </group>
        );
      })}
    </group>
  );
};

// =====================================================================================================
// MODE 3: JURANG / NGARAI / PALUNG GLETSER 3D PENUH (180×180 + TEBING ES/BATU TAJAM + LABEL IN-FRAME)
// =====================================================================================================
const AlamJurang: React.FC<{
  nilai: number;
  satuan: string;
  bioma: BiomaGeo;
  pembandingMinta?: string;
  progres: number;
  t: number;
  aksen: string;
}> = ({ nilai, satuan, bioma, pembandingMinta, progres, t, aksen }) => {
  const yBibir = 12.2;
  const yDasar = 0.4;
  const tinggiJurang = yBibir - yDasar;
  const meter = keMeter(nilai, satuan);
  const pembanding = useMemo(() => pilihPembandingVertikal(meter, "jurang", pembandingMinta), [meter, pembandingMinta]);
  const kutub = bioma === "es";

  const texTebing = useMemo(() => texBatuan(kutub ? "gunung" : bioma === "gurun" ? "sedimen" : "gunung"), [kutub, bioma]);
  const texBump = useMemo(() => texReliefDetail(14), []);
  const texAirJurang = useMemo(() => texAirPermukaan(kutub ? "#1b9bd1" : "#1586b8", "#9cf2ff"), [kutub]);
  const texKabut = useMemo(() => texAwanHalus(), []);

  // lanskap jurang 180×180 tajam penuh kiri-kanan sampai cakrawala (bebas tepi bergerigi!)
  const geoJurang = useMemo(() => {
    const N = 180;
    const g = new THREE.PlaneGeometry(66, 86, N, N);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const hs = new Float32Array(pos.count);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const pusat = Math.sin(z * 0.085) * 1.9 + Math.cos(z * 0.04) * 0.7;
      const dist = Math.abs(x - pusat);
      const rid = ridge2(x * 0.19 + 7, z * 0.16 + 3, 29, 5);
      const n = (fbm2(x * 0.3 + 11, z * 0.24 + 5, 37, 3) - 0.5) * 1.1;

      const u = clamp01((dist - 1.9) / 6.2);
      const undak = u < 0.42 ? u * 1.45 : u < 0.62 ? 0.609 + (u - 0.42) * 0.6 : 0.729 + (u - 0.62) * 0.72;
      const plato = dist > 8.2 ? rid * 3.2 : 0;
      const y = yDasar + clamp01(undak) * tinggiJurang + plato + n * (0.18 + 0.82 * u);
      hs[i] = y;
      pos.setY(i, y);
    }
    g.computeVertexNormals();

    const norm = g.attributes.normal as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const y = hs[i];
      const ny = clamp01(norm.getY(i));
      const k = clamp01((y - yDasar) / tinggiJurang);
      const strata = Math.sin(y * 2.1) * 0.08;
      const ao = 0.66 + 0.42 * ny;
      if (kutub) {
        if (k > 0.76) c.setRGB((0.86 + 0.12 * k) * ao, (0.93 + 0.06 * k) * ao, 1.0 * ao);
        else if (k > 0.54) c.setRGB((0.36 + 0.36 * k) * ao, (0.64 + 0.26 * k) * ao, (0.86 + 0.12 * k) * ao);
        else c.setRGB((0.18 + 0.24 * k + strata) * ao, (0.26 + 0.28 * k + strata) * ao, (0.38 + 0.3 * k) * ao);
      } else if (bioma === "gurun") {
        c.setRGB((0.72 + 0.22 * k + strata) * ao, (0.38 + 0.22 * k + strata * 0.5) * ao, (0.22 + 0.14 * k) * ao);
      } else if (bioma === "tropis") {
        c.setRGB((0.16 + 0.18 * k) * ao, (0.38 + 0.24 * k + strata) * ao, (0.2 + 0.1 * k) * ao);
      } else {
        c.setRGB((0.28 + 0.26 * k + strata) * ao, (0.3 + 0.25 * k + strata) * ao, (0.36 + 0.24 * k) * ao);
      }
      col[i * 3] = Math.min(1, c.r);
      col[i * 3 + 1] = Math.min(1, c.g);
      col[i * 3 + 2] = Math.min(1, c.b);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  }, [kutub, bioma, tinggiJurang]);

  const mats = useMemo(
    () => ({
      jurang: new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: texTebing,
        bumpMap: texBump,
        bumpScale: 0.28,
        emissive: kutub ? "#144872" : "#261b14",
        emissiveIntensity: 0.42,
        roughness: kutub ? 0.78 : 0.88,
        metalness: 0.02,
      }),
      dasarAir: new THREE.MeshStandardMaterial({
        map: texAirJurang,
        color: kutub ? "#34bee8" : "#229dc9",
        emissive: kutub ? "#0f6894" : "#0d5578",
        emissiveIntensity: 0.62,
        roughness: 0.72,
        metalness: 0.04,
      }),
    }),
    [texTebing, texBump, texAirJurang, kutub],
  );

  return (
    <group>
      {/* awan lembut di atas celah langit jurang (menghilangkan langit polos!) */}
      <mesh position={[0, 17.5, -38]} renderOrder={1}>
        <planeGeometry args={[48, 18]} />
        <meshBasicMaterial map={texKabut} color="#d6f0ff" transparent opacity={0.4} depthWrite={false} />
      </mesh>

      <mesh geometry={geoJurang} material={mats.jurang} receiveShadow />

      {/* aliran gletser / sungai biru lembut bebas silau-kedip di dasar jurang */}
      <mesh position={[0, yDasar + 0.22, -6]} rotation={[-Math.PI / 2, 0, 0]} material={mats.dasarAir}>
        <planeGeometry args={[12, 86]} />
      </mesh>

      {/* kabut dingin lembut melayang di atas dasar jurang (tidak memotong permukaan air!) */}
      <mesh position={[Math.sin(t * 0.2) * 0.4, 6.2, -22]} renderOrder={6}>
        <planeGeometry args={[18, 8]} />
        <meshBasicMaterial map={texKabut} color={kutub ? "#9ce2ff" : "#ffd8ad"} transparent opacity={0.26} depthWrite={false} />
      </mesh>

      {/* mistar kedalaman jurang 100 % DI DALAM bingkai 9:16 (bebas tabrakan HUD atas & subtitle bawah!) */}
      <MistarVertikal3D
        x={1.75}
        z={1.2}
        yAtas={yBibir - 2.2}
        yBawah={yDasar + 1.9}
        nilaiMaks={nilai}
        satuan={satuan}
        nolDiAtas
        progres={progres}
        aksen={aksen}
        skalaLabel={0.94}
        tandaMinus
        labelKiri
      />

      {/* pembanding HANYA jika diminta eksplisit karena disebut di naskah */}
      {pembanding.map((pb) => {
        const rasio = clamp01(pb.tinggiM / meter);
        const hUnit = Math.max(1.2, Math.min(tinggiJurang * 0.85, tinggiJurang * rasio));
        return (
          <group key={pb.id}>
            <ObjekPembanding3D id={pb.id} tinggiUnit={hUnit} pos={[-1.2, yDasar + 0.25, 0.8]} aksen={SIAN} muncul={ramp(progres, 0.25, 0.5)} />
            <Pelat3D pos={[-1.2, yDasar + hUnit + 0.55, 1.4]} judul={pb.nama} sub={pb.labelTinggi} aksen={SIAN} tinggi={0.44} muncul={ramp(progres, 0.25, 0.5)} />
          </group>
        );
      })}
    </group>
  );
};

// =====================================================================================================
// MODE 4: LANSKAP KUPAS LAPISAN ES / BEBAN ES / DANAU BAWAH ES / TEKTONIK (PENUH SAMPAI CAKRAWALA!)
// =====================================================================================================
const AlamLempeng: React.FC<{
  jenisLempeng: string;
  bioma: BiomaGeo;
  labelA: string;
  labelB: string;
  nilai: number;
  satuan: string;
  progres: number;
  t: number;
}> = ({ jenisLempeng, bioma, labelA, labelB, nilai, satuan, progres, t }) => {
  const p = easeInOut(clamp01(progres));
  const isEs = jenisLempeng === "es" || jenisLempeng === "beban-es" || jenisLempeng === "danau-es" || (bioma === "es" && jenisLempeng !== "subduksi" && jenisLempeng !== "tumbukan" && jenisLempeng !== "geser");
  const isBeban = jenisLempeng === "beban-es";
  const isDanau = jenisLempeng === "danau-es";

  const texEs = useMemo(() => texBatuan("es"), []);
  const texBatu = useMemo(() => texBatuan("gunung"), []);
  const texBump = useMemo(() => texReliefDetail(12), []);
  const texMantel = useMemo(() => texLapisanKerak(["#823f2a", "#6e2f1e", "#94462e", "#5e2517"]), []);
  const texSamudra = useMemo(() => texLapisanKerak(["#46647d", "#375066", "#2c4154", "#213242"]), []);
  const texBenua = useMemo(() => texLapisanKerak(["#c7955f", "#ae7948", "#966337", "#7d4d29"]), []);
  const texAir = useMemo(() => texAirPermukaan("#1275a3", "#70e4ff"), []);
  const magmaTex = useMemo(() => texMagma(), []);
  const texAwan = useMemo(() => texAwanHalus(), []);

  const geoBatuanEs = useMemo(() => {
    const g = new THREE.PlaneGeometry(68, 54, 128, 100);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const rid = ridge2(x * 0.16 + 3, z * 0.16 + 6, 61, 4);
      const cekungDanau = isDanau ? -Math.exp(-(x * x + (z + 4) * (z + 4)) / 24) * 2.0 : 0;
      const y = 0.4 + rid * 3.4 + cekungDanau;
      pos.setY(i, y);
      const k = clamp01(y / 3.8);
      c.setRGB(0.24 + 0.26 * k, 0.27 + 0.24 * k, 0.32 + 0.24 * k);
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }, [isDanau]);

  const geoAtasEs = useMemo(() => {
    const g = new THREE.PlaneGeometry(68, 54, 88, 68);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const dome = Math.cos(clamp01(Math.hypot(x, z + 8) / 36) * Math.PI * 0.5) * 1.5;
      const wave = (fbm2(x * 0.15 + 2, z * 0.15 + 9, 73, 3) - 0.5) * 0.65;
      pos.setY(i, dome + wave);
    }
    g.computeVertexNormals();
    return g;
  }, []);

  const mats = useMemo(
    () => ({
      batu: new THREE.MeshStandardMaterial({ vertexColors: true, map: texBatu, bumpMap: texBump, bumpScale: 0.45, roughness: 0.84, metalness: 0.06 }),
      esPermukaan: new THREE.MeshStandardMaterial({
        color: "#eefaff",
        emissive: "#5ba9db",
        emissiveIntensity: 0.28,
        bumpMap: texBump,
        bumpScale: 0.18,
        roughness: 0.35,
        metalness: 0.1,
        transparent: true,
        opacity: 0.84,
      }),
      esPotong: new THREE.MeshStandardMaterial({
        color: "#b4e8ff",
        map: texEs,
        emissive: "#2f86bd",
        emissiveIntensity: 0.38,
        roughness: 0.24,
        metalness: 0.14,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      }),
      kerakPotong: new THREE.MeshStandardMaterial({ map: texBenua, roughness: 0.86 }),
      magma: new THREE.MeshStandardMaterial({ map: magmaTex, emissive: "#ff5514", emissiveMap: magmaTex, emissiveIntensity: 1.0, roughness: 0.45 }),
      mantel: new THREE.MeshStandardMaterial({ map: texMantel, roughness: 0.84 }),
      samudra: new THREE.MeshStandardMaterial({ map: texSamudra, roughness: 0.76 }),
      laut: new THREE.MeshStandardMaterial({ map: texAir, color: "#28aae0", emissive: "#0c567d", emissiveIntensity: 0.48, roughness: 0.2, metalness: 0.22 }),
      panah: new THREE.MeshBasicMaterial({ color: SIAN, toneMapped: false }),
    }),
    [texBatu, texBump, texEs, texBenua, magmaTex, texMantel, texSamudra, texAir],
  );

  if (isEs) {
    const ambles = isBeban ? -1.45 * p : 0;
    const tebalEs = 2.6 + 2.8 * p;
    const yDasarEs = 2.2 + ambles;
    const yAtasEs = yDasarEs + tebalEs;
    const zDepan = 5.0;

    return (
      <group>
        <mesh position={[0, 14.5, -36]} renderOrder={1}>
          <planeGeometry args={[56, 20]} />
          <meshBasicMaterial map={texAwan} color="#d6f0ff" transparent opacity={0.38} depthWrite={false} />
        </mesh>
        <mesh position={[0, 1.35, -42.6]} rotation={[-Math.PI / 2, 0, 0]} material={mats.laut}>
          <planeGeometry args={[120, 95]} />
        </mesh>

        <group position={[0, ambles, 0]}>
          <mesh geometry={geoBatuanEs} material={mats.batu} position={[0, 0.2, -22]} receiveShadow />
          <mesh position={[0, -2.3, zDepan - 0.25]} material={mats.kerakPotong}>
            <boxGeometry args={[68, 9.0, 0.35]} />
          </mesh>
          {isDanau ? (
            <mesh position={[0, 0.75, -2.5]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[6.8, 48]} />
              <meshStandardMaterial color="#3ce8ff" emissive="#1298cc" emissiveIntensity={0.85} roughness={0.14} metalness={0.3} />
            </mesh>
          ) : null}
        </group>

        <group position={[0, yAtasEs, -22]}>
          <mesh geometry={geoAtasEs} material={mats.esPermukaan} renderOrder={4} />
        </group>
        <mesh position={[0, yDasarEs + tebalEs / 2, zDepan + 0.02]} scale={[1, tebalEs, 1]} material={mats.esPotong} renderOrder={5}>
          <planeGeometry args={[68, 1]} />
        </mesh>

        {isBeban
          ? [-2.8, -0.9, 1.0].map((xP, i) => (
              <group key={i} position={[xP, yAtasEs + 1.4 - p * 0.5, zDepan - 1.5]}>
                <mesh material={mats.panah}><cylinderGeometry args={[0.07, 0.07, 1.25, 10]} /></mesh>
                <mesh position={[0, -0.8, 0]} rotation={[Math.PI, 0, 0]} material={mats.panah}><coneGeometry args={[0.24, 0.48, 10]} /></mesh>
              </group>
            ))
          : null}

        <MistarVertikal3D
          x={2.15}
          z={zDepan + 0.5}
          yAtas={yAtasEs + 0.2}
          yBawah={yDasarEs}
          nilaiMaks={nilai || 2}
          satuan={satuan || "KM"}
          nolDiAtas={false}
          progres={progres}
          aksen={SIAN}
          skalaLabel={0.96}
          labelKiri
        />
      </group>
    );
  }

  // Medan 3D tektonik realistis penuh (perbaikan 2026-12-21 — menghapus balok kartun & kerucut hitam polos!):
  // 1) Lempeng samudra berelief nyata melengkung menukik ke zona palung subduksi
  // 2) Lempeng benua bergunung vulkanik 96×64 bertekstur batuan & punggung gunung asli
  // 3) Mantel magma bercahaya dengan jalur kantong magma naik ke puncak busur vulkanik
  const { geoLempengKiri, geoLempengKanan } = useMemo(() => {
    const gKiri = new THREE.PlaneGeometry(36, 46, 72, 64);
    gKiri.rotateX(-Math.PI / 2);
    const p1 = gKiri.attributes.position as THREE.BufferAttribute;
    const c1 = new Float32Array(p1.count * 3);
    const col = new THREE.Color();
    for (let i = 0; i < p1.count; i++) {
      const x = p1.getX(i); // -18 .. +18 (tepi kanan x > 10 menukik masuk palung!)
      const z = p1.getZ(i);
      const rid = ridge2(x * 0.16 + 1, z * 0.16 + 3, 211, 4);
      const tukik = x > 8 ? -Math.pow((x - 8) / 10, 1.85) * 6.8 : 0;
      const y = 1.6 + rid * 1.15 + tukik;
      p1.setY(i, y);
      const k = clamp01((y + 5) / 8);
      col.setRGB(0.11 + 0.14 * k, 0.2 + 0.18 * k, 0.3 + 0.22 * k);
      c1[i * 3] = col.r;
      c1[i * 3 + 1] = col.g;
      c1[i * 3 + 2] = col.b;
    }
    gKiri.setAttribute("color", new THREE.BufferAttribute(c1, 3));
    gKiri.computeVertexNormals();

    const gKanan = new THREE.PlaneGeometry(38, 46, 84, 68);
    gKanan.rotateX(-Math.PI / 2);
    const p2 = gKanan.attributes.position as THREE.BufferAttribute;
    const c2 = new Float32Array(p2.count * 3);
    for (let i = 0; i < p2.count; i++) {
      const x = p2.getX(i); // -19 .. +19 (tepi kiri x ≈ -14.. -6 = busur pegunungan vulkanik!)
      const z = p2.getZ(i);
      const rid = ridge2(x * 0.17 + 5, z * 0.17 + 2, 223, 5);
      const busur = Math.exp(-Math.pow((x + 10.5) / 5.2, 2)) * (3.2 + rid * 4.6);
      const tebingPalung = x < -14 ? -Math.pow((-14 - x) / 5, 1.5) * 3.8 : 0;
      const y = 2.6 + busur + rid * 1.3 + tebingPalung;
      p2.setY(i, y);
      const k = clamp01((y - 1.2) / 7.5);
      col.setRGB(0.24 + 0.26 * k, 0.2 + 0.2 * k, 0.18 + 0.16 * k);
      c2[i * 3] = col.r;
      c2[i * 3 + 1] = col.g;
      c2[i * 3 + 2] = col.b;
    }
    gKanan.setAttribute("color", new THREE.BufferAttribute(c2, 3));
    gKanan.computeVertexNormals();
    return { geoLempengKiri: gKiri, geoLempengKanan: gKanan };
  }, []);

  const isTumbuk = jenisLempeng === "tumbukan";
  const isGeser = jenisLempeng === "geser";
  const geserX = isTumbuk ? p * 0.85 : isGeser ? 0 : p * 1.05;
  const geserZ = isGeser ? p * 1.6 : 0;

  return (
    <group>
      {/* pencahayaan depan khusus penampang tektonik agar lereng batuan & kerak tidak menjadi siluet hitam */}
      <directionalLight position={[5, 11, 20]} intensity={1.7} color="#ffe3c4" />
      <pointLight position={[-6, 4, 14]} intensity={12} distance={38} decay={1.2} color="#6cd4ff" />
      {/* lapisan mantel & magma berpendar di bawah penampang lempeng */}
      <mesh position={[0, -4.4, -14]} material={mats.magma}><boxGeometry args={[76, 5.2, 48]} /></mesh>
      <mesh position={[0, -0.6, -14]} material={mats.mantel}><boxGeometry args={[76, 2.8, 48]} /></mesh>

      {/* Lempeng Kiri (Samudra yang menukik ke bawah lempeng benua + air samudra transparan di atasnya) */}
      <group position={[-17.2 + geserX, 0.8, -14 - geserZ * 0.5]}>
        <mesh geometry={geoLempengKiri} material={mats.batu} receiveShadow />
        <mesh position={[-1.5, 0.1, 22.8]} material={mats.samudra}><boxGeometry args={[32, 3.4, 0.6]} /></mesh>
        {!isTumbuk && !isGeser ? (
          <>
            {/* permukaan air laut transparan di atas lempeng samudra */}
            <mesh position={[-1.0, 3.05, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={4}>
              <planeGeometry args={[35, 45]} />
              <meshStandardMaterial map={texAir} color="#1c9ad6" emissive="#0a4c78" emissiveIntensity={0.48} roughness={0.18} metalness={0.22} transparent opacity={0.78} />
            </mesh>
            {/* ujung kerak samudra yang menukik dalam ke mantel magma */}
            <mesh position={[17.8, -2.2 - p * 0.7, 0]} rotation={[0, 0, -0.58]} material={mats.samudra}>
              <boxGeometry args={[9.5, 1.6, 45.6]} />
            </mesh>
            {/* pendaran panas gesekan zona subduksi */}
            <mesh position={[18.8, -2.5 - p * 0.4, 18]} rotation={[0, 0, -0.58]}>
              <boxGeometry args={[6.5, 0.5, 16]} />
              <meshBasicMaterial color="#ff6a28" transparent opacity={0.55 + 0.25 * p} />
            </mesh>
          </>
        ) : null}
      </group>

      {/* Lempeng Kanan (Benua/busur pegunungan vulkanik berelief alami + kantong magma) */}
      <group position={[18.0 - (isTumbuk ? geserX * 0.45 : 0), 0.9, -14 + geserZ * 0.5]}>
        <mesh geometry={geoLempengKanan} material={mats.batu} receiveShadow />
        <mesh position={[0.5, 0.1, 22.8]} material={mats.mantel}><boxGeometry args={[36, 3.6, 0.6]} /></mesh>
        {/* titik pendar magma di puncak kawah busur gunung api */}
        {!isGeser
          ? [-6, 1, 8].map((zG, idx) => (
              <mesh key={idx} position={[-10.2 + (idx % 2) * 1.4, 6.2 + (idx % 2) * 0.6, zG]}>
                <sphereGeometry args={[0.42, 12, 12]} />
                <meshBasicMaterial color="#ff7a28" transparent opacity={0.75} />
              </mesh>
            ))
          : null}
      </group>

      {/* Label aman 100% di dalam bingkai 9:16 (bebas terpotong kiri/kanan!) */}
      <Pelat3D pos={[-1.08, 4.9, 7.0]} judul={labelA.slice(0, 18)} aksen={SIAN} tinggi={0.3} muncul={ramp(t, 0.25, 0.7)} />
      <Pelat3D pos={[1.12, 5.75, 7.0]} judul={labelB.slice(0, 18)} aksen={EMAS} tinggi={0.3} muncul={ramp(t, 0.4, 0.85)} />
    </group>
  );
};

// =====================================================================================================
// KOMPONEN TEMPLAT UTAMA: `potongan-vertikal` (Geografi v6)
// =====================================================================================================
export const PotonganVertikal: React.FC<CineProps> = ({ dur, params = {} }) => {
  const t = useSec();
  const { rencana } = useSutradara();
  const tema = temaById(rencana?.tema);

  const mode = str(params.mode, "kedalaman");
  const nilai = num(params.nilai, mode === "ketinggian" ? 8849 : mode === "jurang" ? 1857 : mode === "lempeng" ? 2 : 2000);
  const satuan = str(params.satuan, mode === "ketinggian" ? "MDPL" : mode === "lempeng" ? "KM" : "M");
  const lokasi = str(params.lokasi, "");
  const pembandingMinta = str(params.pembanding, "") || undefined;
  const jenisAir = str(params.jenisAir, "palung");
  const jenisLempeng = str(params.jenisLempeng, "es");
  const bioma = deteksiBioma(params.bioma, lokasi, `${jenisAir} ${jenisLempeng} ${mode === "kedalaman" ? "laut" : ""}`);
  const aksen = tema?.aksen ?? PALET_BIOMA[bioma].aksen;
  const labelA = str(params.labelA, jenisLempeng === "tumbukan" ? "LEMPENG A" : "LEMPENG SAMUDRA");
  const labelB = str(params.labelB, jenisLempeng === "tumbukan" ? "LEMPENG B" : "LEMPENG BENUA");

  const penuh = rencana?.hudPenuh ?? null;
  const tSelesai = penuh !== null ? Math.max(1.8, Math.min(dur - 0.6, penuh)) : Math.max(2.0, dur * 0.78);
  const progres = ramp(t, 0.25, tSelesai);

  const uNow = clamp01(t / Math.max(0.5, dur));
  const kNow = 0.42 * uNow + 0.58 * easeInOut(uNow);

  // langit & kabut dinamis: khusus kedalaman beralih mulus permukaan → toska → biru palung tajam (tetap kaya detail!)
  const langitDinamis = useMemo(() => {
    if (mode !== "kedalaman") return undefined;
    const sub = clamp01((kNow - 0.08) / 0.18);
    const dalam = clamp01((kNow - 0.2) / 0.8);
    const pal = PALET_BIOMA[bioma];
    const uwTop = lerpHex("#158db8", "#093c6e", dalam);
    const uwBot = lerpHex("#0b4e78", "#072a52", dalam);
    const uwGlow = lerpHex("#7ae8ff", "#2596cf", dalam);
    const uwFog = lerpHex("#0f6791", "#072f59", dalam);
    return {
      top: lerpHex(pal.langitAtas, uwTop, sub),
      bottom: lerpHex(pal.langitBawah, uwBot, sub),
      glow: lerpHex(pal.langitGlow, uwGlow, sub),
      kabut: lerpHex(pal.kabut, uwFog, sub),
      near: 18,
      far: 78,
    };
  }, [mode, kNow, bioma]);

  // KAMERA SADAR-MAKNA DUNIA NYATA 3D (Geografi v6)
  const arahan = useMemo<ArahanFn>(() => {
    return (tt: number) => {
      const u = clamp01(tt / Math.max(0.5, dur));
      const k = 0.42 * u + 0.58 * easeInOut(u);
      const up = new THREE.Vector3(0, 1, 0);

      if (mode === "kedalaman") {
        // mulai sedikit di atas permukaan laut → menyelam mulus menyusuri dinding palung menuju dasar laut berelief!
        const yPos = 2.0 - 11.4 * k;
        const zPos = 16.5 - 4.2 * k;
        const xPos = Math.sin(k * Math.PI) * 0.65;
        const look = new THREE.Vector3(0.15, -1.6 - 10.6 * k, -4.5);
        return { pos: new THREE.Vector3(xPos, yPos, zPos), look, fov: 44, roll: 0, up };
      }

      if (mode === "jurang") {
        // meluncur di atas bibir tebing curam → menukik masuk di antara dinding jurang es/batu kiri-kanan (margin atas/bawah aman!)
        const yPos = 13.2 - 7.5 * k;
        const zPos = 18.6 - 5.8 * k;
        const xPos = Math.sin(k * Math.PI) * 0.45;
        const look = new THREE.Vector3(0.1, 5.8 - 3.2 * k, -10.5 - 3.0 * k);
        return { pos: new THREE.Vector3(xPos, yPos, zPos), look, fov: 45, roll: 0, up };
      }

      if (mode === "ketinggian") {
        // mulai low-angle tepat di atas permukaan laut menengadah → naik menyusuri lereng tajam ke puncak (margin atas/bawah aman!)
        const yPos = 2.0 + 9.4 * k;
        const xPos = 1.6 - 2.4 * Math.sin(k * Math.PI * 0.85) + 0.9 * k;
        const zPos = 22.8 - 4.6 * k;
        const look = new THREE.Vector3(0.15, 5.4 + 4.1 * k, -3.5);
        return { pos: new THREE.Vector3(xPos, yPos, zPos), look, fov: 44, roll: 0, up };
      }

      // mode lempeng / kupas lapisan es
      const pos = new THREE.Vector3(-2.4 + 4.8 * k, 7.2 - 1.0 * k, 20.5 - 2.0 * k);
      const look = new THREE.Vector3(0.4, 3.2 - 0.3 * k, 1.0);
      return { pos, look, fov: 42, roll: 0, up };
    };
  }, [dur, mode]);

  const shots = useMemo<CamKey[][]>(() => [[{ t: 0, pos: [0, 5, 20], look: [0, 2, 0], fov: 44 }]], []);

  return (
    <PanggungAlam shots={shots} arahan={arahan} hud={params.hud} dur={dur} bioma={bioma} langit={langitDinamis}>
      {mode === "jurang" ? (
        <AlamJurang nilai={nilai} satuan={satuan} bioma={bioma} pembandingMinta={pembandingMinta} progres={progres} t={t} aksen={aksen} />
      ) : mode === "ketinggian" ? (
        <AlamKetinggian nilai={nilai} satuan={satuan} bioma={bioma} pembandingMinta={pembandingMinta} progres={progres} t={t} aksen={aksen} />
      ) : mode === "lempeng" ? (
        <AlamLempeng jenisLempeng={jenisLempeng} bioma={bioma} labelA={labelA} labelB={labelB} nilai={nilai} satuan={satuan} progres={progres} t={t} />
      ) : (
        <AlamKedalaman nilai={nilai} satuan={satuan} bioma={bioma} pembandingMinta={pembandingMinta} progres={progres} t={t} aksen={aksen} />
      )}
    </PanggungAlam>
  );
};
