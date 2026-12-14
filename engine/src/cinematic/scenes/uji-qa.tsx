/** Program D · Adegan uji pemeriksa (sengaja SALAH): lengan kanan menunjuk menyilang ke kiri (menembus dada) + dua judul bertumpuk. */
import React, { useMemo } from "react";
import * as THREE from "three";
import { Headline } from "../labels.tsx";
import type { CamKey, V3 } from "../stage.tsx";
import type { CineProps } from "../templates.tsx";
import { pointAt } from "../gerak/tunjuk.ts";
import { Mannequin } from "../manekin.tsx";
import { Hall } from "../hall.tsx";

export const UjiQa: React.FC<CineProps> = ({ params, dur }) => {
  const salah = Boolean(params?.salah ?? true);
  const at = { x: 1.25, z: -0.1, yaw: -Math.PI / 2 };
  const cam: CamKey = { t: 0, pos: [0.55, 1.15, 5.0] as V3, look: [0.55, 1.0, 0] as V3, fov: 36 };
  const shots: CamKey[][] = useMemo(() => [[cam, { ...cam, t: dur }]], [dur]); // eslint-disable-line react-hooks/exhaustive-deps
  const target = salah ? new THREE.Vector3(0.3, 0.9, 0.0) : new THREE.Vector3(0.25, 1.95, 1.05);
  return (
    <Hall t={30} shots={shots} smoke={0.25} overlay={salah ? <><Headline at={0} until={dur + 1} text="LABEL PERTAMA" accent="UJI" color="#2fe0c0" /><Headline at={0} until={dur + 1} text="LABEL KEDUA" accent="QA" color="#ff6070" /></> : null}>
      <Mannequin at={at} frame={pointAt(1.4, target, salah ? { side: "r" } : {})} />
    </Hall>
  );
};
