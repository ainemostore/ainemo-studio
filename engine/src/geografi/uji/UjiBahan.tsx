/** Lembar contoh pustaka bahan & objek realistis (bahan-nyata.ts + objek-nyata.tsx). `lembar`: "bahan" | "objek". Hanya untuk still uji. */
import React, { useMemo } from "react";
import { bahanNyata, type NamaBahan } from "../bahan/bahan-nyata.ts";
import { BatuLepas, Hutan, PohonKurma, RumputTinggi } from "../objek/objek-nyata.tsx";
import { rnd } from "../../cinematic/look.ts";
import { Backdrop, Camera, CineCanvas } from "../../cinematic/stage.tsx";

const BAHAN: NamaBahan[] = ["batu-pasir", "granit", "tanah", "pasir", "kayu", "kulit-kayu", "keramik", "kaca", "logam", "es"];
const RIMBUN = [{ x: -2.6, y: 0, z: 0, h: 3.4, s: 1.1 }, { x: -5, y: 0, z: -6, h: 4, s: 1.1 }];
const CEMARA = [{ x: 0.2, y: 0, z: -1, h: 4.2, s: 0.9 }, { x: 1.4, y: 0, z: -5, h: 4.6, s: 0.9 }];
const BAKAU = [{ x: 2.6, y: 0, z: 0.4, h: 2.7, s: 1.2 }];
const KURMA = [{ x: 4.4, y: 0, z: -4, h: 5, s: 1.1 }, { x: -1.4, y: 0, z: -7, h: 5.4, s: 1.1 }];
const BATU = Array.from({ length: 7 }, (_, i) => ({ x: -3.2 + i * 1.05, y: 0, z: 2.4 + rnd(i, 1), s: 0.25 + 0.3 * rnd(i, 2) }));
const RUMPUT = Array.from({ length: 700 }, (_, i) => ({ x: (rnd(i, 3) - 0.5) * 12, y: 0, z: 3.5 - rnd(i, 4) * 9, s: 0.5 }));
export const UjiBahan: React.FC<{ lembar?: string }> = ({ lembar = "bahan" }) => {
  const m = useMemo(() => BAHAN.map((b) => bahanNyata(b, b === "pasir" ? { color: "#d8b98a" } : {})), []);
  const tanah = useMemo(() => bahanNyata("tanah"), []);
  const objek = lembar === "objek";
  return (
    <CineCanvas bg="#7f97a8" env={0.5} fx={{ dof: 0, bloom: 0.2, grain: 0 }}>
      <Camera shots={[[0, 1].map((t) => ({ t, pos: objek ? [0, 2.6, 13.5] : [0, 1, 17], look: objek ? [0, 1.9, 0] : [0, 0, 0], fov: 40 }))]} shake={0} dur={1} />
      <Backdrop top="#5b7f9c" bottom="#a9bfcb" glow="#d9dcd6" />
      <hemisphereLight args={["#cfe2f2", "#6b5c48", 0.8]} />
      <directionalLight position={[-9, 14, 12]} intensity={3} color="#fff0da" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={12} shadow-camera-bottom={-12} shadow-normalBias={0.04} />
      {objek ? (
        <>
          <mesh rotation={[-Math.PI / 2, 0, 0]} material={tanah}>
            <planeGeometry args={[60, 60]} />
          </mesh>
          <Hutan dekat jenis="rimbun" tempat={RIMBUN} />
          <Hutan dekat jenis="cemara" tempat={CEMARA} />
          <Hutan dekat jenis="bakau" tempat={BAKAU} />
          <PohonKurma tempat={KURMA} />
          <BatuLepas tempat={BATU} />
          <RumputTinggi tempat={RUMPUT} />
        </>
      ) : (
        BAHAN.map((b, i) => (
          <group key={b} position={[i % 2 ? 1.6 : -1.6, 4.6 - Math.floor(i / 2) * 2.35, 0]}>
            <mesh material={m[i]} rotation={[0.25, 0.5, 0]} position={[-0.72, 0, 0]}>
              <boxGeometry args={[1.25, 1.6, 1.25]} />
            </mesh>
            <mesh material={m[i]} position={[0.85, -0.1, 0.3]}>
              <sphereGeometry args={[0.68, 64, 48]} />
            </mesh>
          </group>
        ))
      )}
    </CineCanvas>
  );
};
