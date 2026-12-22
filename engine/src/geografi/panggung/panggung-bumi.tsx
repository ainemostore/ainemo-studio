/**
 * PANGGUNG GEOGRAFI VERSI 2 "Bumi Sinematik" (disetujui pemilik 2026-12-17) — pengganti PanggungAtlas untuk semua templat
 * geografi lama: angkasa gelap berbintang + silau matahari, matahari rendah hangat, laut gelap mengilap, pewarnaan gaya film,
 * kamera halus (kecepatan rata, tanpa henti), dan HUD data opsional (`hud` di params templat).
 */
import React, { useMemo } from "react";
import { lookGelap } from "./look-geo.ts";
import * as THREE from "three";
import { teksturLaut, useSiangImg } from "../bumi/citra-bumi.ts";
import { useBumiTex } from "../bumi/bumi.tsx";
import { HudData, type HudIsi } from "./hud-geo.tsx";
import { LangitBumi } from "../bumi/langit-bumi.tsx";
import { glowTex, ramp, rnd } from "../../cinematic/look.ts";
import { Backdrop, Camera, CineCanvas, Dots, useSec, type CamKey } from "../../cinematic/stage.tsx";
import { useThree } from "@react-three/fiber";
import { ISI_GLOBE_MIN, periksaLonjakanKamera, periksaTepiPeta, qaSekali, tinggiBolaDiLayar, useSutradara, type ArahanFn, type ArahanGlobe, type BatasLihat } from "./sutradara.tsx";
import { temaById } from "../aturan/buku-visual.ts";

/**
 * PENGAWAS GEOGRAFI (pemeriksa nomor 2, pemilik 2026-12-17) — tiap frame, dari kamera yang sebenarnya:
 *  - adegan globe: bola WAJIB mengisi ≥ 80 % tinggi layar (kecuali pembuka video ≤ 2 dtk);
 *  - adegan peta: tepi & sudut layar tidak boleh menatap langit/cakrawala atau melewati tepi peta/kutub.
 * Temuan → `[QA] …` → gerbang still/storyboard/render menolak. Selama larut-silang (0,25 dtk awal & ekor) tidak diperiksa.
 */
export const PengawasGeo: React.FC<{ globe: boolean; r: number; batas?: BatasLihat | null; arahan?: ArahanFn | null; /** detik potongan yang sengaja (globe → peta, tertutup celup gelap): dua fase diperiksa terpisah */ potong?: number }> = ({ globe, r, batas, arahan = null, potong }) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const t = useSec();
  const { dur, mulaiDtk = 0, id = "?" } = useSutradara();
  // cek kelancaran lintasan kamera 1× per adegan (tangkap gerakan patah-patah / snap sebelum render penuh!)
  useMemo(() => {
    const mulai = potong ?? 0;
    const errCam = arahan && potong ? (periksaLonjakanKamera(arahan, potong - 0.02, 30) ?? periksaLonjakanKamera((tt) => arahan(mulai + tt), dur - mulai, 30)) : periksaLonjakanKamera(arahan, dur, 30);
    if (errCam) qaSekali(`cam-patah:${id}`, `adegan "${id}": ${errCam}`);
  }, [arahan, dur, id, potong]);
  if (t < 0.25 || t > dur - 0.02) return null;
  camera.updateMatrixWorld(true);
  if (globe) {
    const f = tinggiBolaDiLayar(camera, r);
    const min = (arahan as ArahanGlobe | null)?.isiMin ?? ISI_GLOBE_MIN;
    if (f < min && mulaiDtk + t > 2.0) qaSekali(`globe:${id}`, `adegan "${id}": globe hanya mengisi ${Math.round(f * 100)} % tinggi layar di detik ${t.toFixed(2)} (min. ${Math.round(min * 100)} %, kecuali pembuka ≤ 2 dtk)`);
  } else if (batas) {
    const m = periksaTepiPeta(camera, batas);
    if (m) qaSekali(`peta:${id}`, `adegan "${id}": ${m} di detik ${t.toFixed(2)}`);
  }
  return null;
};

/** bidang rekonstruksi kabur gerak: 0 = peta (y = 0), 1 = bola bumi radius r */
const Bidang: React.FC<{ mode: number; r: number }> = ({ mode, r }) => {
  const camera = useThree((s) => s.camera);
  camera.userData.bidang = { mode, r };
  return null;
};

const EMAS = "#ffb347";

const BintangHalus: React.FC = () => (
  <Dots
    count={2000}
    color="#ffffff"
    order={0}
    fn={(i, t) => {
      const th = rnd(i, 241) * Math.PI * 2;
      const ph = Math.acos(2 * rnd(i, 242) - 1);
      return {
        p: [70 * Math.sin(ph) * Math.cos(th), 70 * Math.cos(ph), 70 * Math.sin(ph) * Math.sin(th)],
        size: 0.15 + 0.5 * rnd(i, 243) ** 5,
        alpha: (0.22 + 0.55 * rnd(i, 244)) * (0.85 + 0.15 * Math.sin(t * (0.5 + rnd(i, 245)) + i)),
      };
    }}
  />
);

export const PanggungBumi: React.FC<{
  shots: CamKey[][];
  children: React.ReactNode;
  /** tinggi laut di bawah peta (undefined = tanpa laut; < −1 = adegan globe) */
  floor?: number;
  extra?: React.ReactNode;
  /** HUD data opsional (studio Geografi): muncul sejak awal, angka menghitung naik ±`lamaHitung` dtk */
  hud?: HudIsi | null;
  dur?: number;
  lamaHitung?: number;
  /** kamera Sutradara (subjek selalu utuh & di tengah) — menggantikan `shots` */
  arahan?: ArahanFn | null;
  /** radius bola untuk kabur gerak adegan globe */
  radiusBola?: number;
  /** batas bidang peta yang boleh terlihat (pengawas tepi peta); globe diperiksa dari radiusBola */
  batasLihat?: BatasLihat | null;
  /** matikan kabur gerak bidang datar y=0 (dipakai diorama 3D vertikal PanggungDimensi agar bebas jitter/kedip) */
  tanpaBlur?: boolean;
  /** matikan bintang luar angkasa sub-piksel (dipakai diorama permukaan/potongan bumi PanggungDimensi — bintang globe tetap dipertahankan) */
  tanpaBintang?: boolean;
  /** detik potongan fase (zoom-angkasa) */
  potong?: number;
}> = ({ shots, children, floor, extra, hud, dur = 6, lamaHitung = 2.2, arahan = null, radiusBola = 2.1, batasLihat = null, tanpaBlur = false, tanpaBintang = false, potong }) => {
  const t = useSec();
  // BUKU VISUAL: tema tampilan kategori (pewarnaan, laut, aksen HUD) + hitungan HUD penuh saat angkanya diucapkan
  const { rencana, renderAman } = useSutradara();
  const tema = temaById(rencana?.tema);
  const penuh = rencana?.hudPenuh ?? null;
  // mulai hitung sejak HUD muncul agar tidak diam di angka "0" berdetik-detik, lalu penuh tepat saat angka diucapkan
  const selesaiHitung = penuh === null ? 0.35 + lamaHitung : Math.max(1.0, penuh);
  const hitung = penuh !== null && penuh < 0.6 ? 1 : ramp(t, 0.35, selesaiHitung);
  // citra Bumi dimuat SEBELUM kanvas dipasang (komponen di dalam kanvas memakainya langsung tanpa render ulang)
  const tex = useBumiTex();
  const siang = useSiangImg();
  const globe = floor === undefined || floor < -1;
  const mats = useMemo(
    () => ({
      // biru samudra senada citra satelit (tidak ada wilayah hitam kosong di sekitar peta)
      laut: teksturLaut(new THREE.MeshStandardMaterial({ color: lookGelap() ? "#06303a" : tema?.laut ?? "#0d2a5a", emissive: new THREE.Color(lookGelap() ? "#031a22" : tema?.laut ?? "#0d2a5a").multiplyScalar(0.47), emissiveIntensity: 0.6, roughness: 0.35, metalness: 0.1 }), { paksa: true, skala: 4 }),
      silau: new THREE.SpriteMaterial({ map: glowTex(), color: "#ffd9a0", blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.5 }),
    }),
    [tema?.laut],
  );
  if (!tex || !siang) return null;
  // ketajaman dokumenter 4K-feel (keputusan pemilik 2026-12-21): bebas grain/blur berlebih & gimbal ultra-halus
  const fxOpts = renderAman
    ? { dof: 0, bloom: 0.3, ao: 0, grain: 0, grade: 1, blur: 0, tema: tema?.grade ?? null }
    : { dof: globe ? 0.08 : 0.05, bloom: tanpaBlur ? 0.34 : 0.4, ao: globe || tanpaBlur ? 0 : 0.28, grain: 0, grade: 1, blur: arahan && !tanpaBlur ? 0.12 : 0, tema: tema?.grade ?? null };
  return (
    <CineCanvas
      bg="#010205"
      exposure={(globe ? 0.95 : lookGelap() ? 1.0 : 1.18) * (tema?.eksposur ?? 1)}
      env={0.3}
      fx={fxOpts}
      overlay={
        <>
          {extra}
          {hud ? <HudData isi={hud} muncul={ramp(t, 0.25, 0.75) * (1 - ramp(t, dur - 0.4, dur))} hitung={hitung} accent={tema?.aksen ?? EMAS} /> : null}
        </>
      }
    >
      <Camera shots={shots} shake={renderAman ? 0.05 : 0.12} halus dur={dur} arahan={arahan} />
      <PengawasGeo globe={globe} r={radiusBola} batas={batasLihat} arahan={arahan} potong={potong} />
      <Bidang mode={globe ? 1 : 0} r={radiusBola} />
      <ambientLight intensity={globe ? 0.05 : 0.18} />
      <hemisphereLight args={["#b8d4f0", "#3a2a18", globe ? 0.1 : 0.75]} />
      <directionalLight position={[-6, 4.2, 2.2]} intensity={globe ? 2.5 : 3.1} color="#ffd8a8" castShadow />
      <directionalLight position={[5, 2.5, -4]} intensity={0.45} color="#7fb2e6" />
      <Backdrop top={tanpaBintang ? "#051226" : "#02040a"} bottom={tanpaBintang ? "#0d2542" : "#03070f"} glow={tanpaBintang ? "#1c4a75" : "#0a1a30"} />
      {!tanpaBintang ? <LangitBumi /> : null}
      {!tanpaBintang ? <BintangHalus /> : null}
      <sprite material={mats.silau} position={[-14, 10, -28]} scale={[26, 26, 26]} renderOrder={-4} />
      {floor !== undefined && floor > -1 ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, floor - 0.012, 0]} material={mats.laut} receiveShadow>
          <planeGeometry args={[60, 60]} />
        </mesh>
      ) : null}
      {children}
    </CineCanvas>
  );
};
