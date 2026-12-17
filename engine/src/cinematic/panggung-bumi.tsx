/**
 * PANGGUNG GEOGRAFI VERSI 2 "Bumi Sinematik" (disetujui pemilik 2026-12-17) — pengganti PanggungAtlas untuk semua templat
 * geografi lama: angkasa gelap berbintang + silau matahari, matahari rendah hangat, laut gelap mengilap, pewarnaan gaya film,
 * kamera halus (kecepatan rata, tanpa henti), dan HUD data opsional (`hud` di params templat).
 */
import React, { useMemo } from "react";
import * as THREE from "three";
import { teksturLaut, useSiangImg } from "./citra-bumi.ts";
import { useBumiTex } from "./bumi.tsx";
import { HudData, type HudIsi } from "./hud-geo.tsx";
import { LangitBumi } from "./langit-bumi.tsx";
import { glowTex, ramp, rnd } from "./look.ts";
import { Backdrop, Camera, CineCanvas, Dots, useSec, type CamKey } from "./stage.tsx";
import { useThree } from "@react-three/fiber";
import type { ArahanFn } from "./sutradara.tsx";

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
}> = ({ shots, children, floor, extra, hud, dur = 6, lamaHitung = 2.2, arahan = null, radiusBola = 2.1 }) => {
  const t = useSec();
  // citra Bumi dimuat SEBELUM kanvas dipasang (komponen di dalam kanvas memakainya langsung tanpa render ulang)
  const tex = useBumiTex();
  const siang = useSiangImg();
  const globe = floor === undefined || floor < -1;
  const mats = useMemo(
    () => ({
      // biru samudra senada citra satelit (tidak ada wilayah hitam kosong di sekitar peta)
      laut: teksturLaut(new THREE.MeshStandardMaterial({ color: "#0d2a5a", emissive: "#061a3d", emissiveIntensity: 0.6, roughness: 0.35, metalness: 0.1 }), { paksa: true, skala: 4 }),
      silau: new THREE.SpriteMaterial({ map: glowTex(), color: "#ffd9a0", blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.5 }),
    }),
    [],
  );
  if (!tex || !siang) return null;
  return (
    <CineCanvas
      bg="#010205"
      exposure={globe ? 0.95 : 1.18}
      env={0.3}
      fx={{ dof: globe ? 0.3 : 0.45, bloom: 0.55, ao: globe ? 0 : 0.55, grain: 1, grade: 1, blur: arahan ? 1 : 0 }}
      overlay={
        <>
          {extra}
          {hud ? <HudData isi={hud} muncul={ramp(t, 0.25, 0.75) * (1 - ramp(t, dur - 0.4, dur))} hitung={ramp(t, 0.35, 0.35 + lamaHitung)} accent={EMAS} /> : null}
        </>
      }
    >
      <Camera shots={shots} shake={0.3} halus arahan={arahan} />
      <Bidang mode={globe ? 1 : 0} r={radiusBola} />
      <ambientLight intensity={globe ? 0.05 : 0.18} />
      <hemisphereLight args={["#b8d4f0", "#3a2a18", globe ? 0.1 : 0.75]} />
      <directionalLight position={[-6, 4.2, 2.2]} intensity={globe ? 2.5 : 3.1} color="#ffd8a8" castShadow />
      <directionalLight position={[5, 2.5, -4]} intensity={0.45} color="#7fb2e6" />
      <Backdrop top="#02040a" bottom="#03070f" glow="#0a1a30" />
      <LangitBumi />
      <BintangHalus />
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
