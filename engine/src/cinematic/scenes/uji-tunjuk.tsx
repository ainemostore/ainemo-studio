/** Program A · Uji MENUNJUK manekin: satu frame per adegan (params.t, params.sasaran: atas | bawah | depan, params.view). */
import React, { useMemo } from "react";
import * as THREE from "three";
import { LabelColumn, Headline } from "../labels.tsx";
import type { CamKey, V3 } from "../stage.tsx";
import type { CineProps } from "../templates.tsx";
import { pointAt } from "../gerak/tunjuk.ts";
import { Mannequin, manToWorld } from "../manekin.tsx";
import { Hall } from "../hall.tsx";

const SASARAN: Record<string, [number, number, number]> = { atas: [0.25, 1.95, 1.05], bawah: [0.2, 0.02, 0.95], depan: [0.3, 1.35, 1.5] };

/** penanda sasaran: inti bercahaya + cincin tipis (hanya untuk klip uji) */
const Penanda: React.FC<{ p: V3 }> = ({ p }) => (
  <group position={p}>
    <mesh>
      <sphereGeometry args={[0.035, 20, 14]} />
      <meshBasicMaterial color="#2fe0c0" toneMapped={false} />
    </mesh>
    <mesh rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[0.08, 0.006, 8, 40]} />
      <meshBasicMaterial color="#2fe0c0" toneMapped={false} transparent opacity={0.7} />
    </mesh>
  </group>
);

export const UjiTunjuk: React.FC<CineProps> = ({ params, dur }) => {
  const t = Number(params?.t ?? 0);
  const key = (params?.sasaran as string) ?? "atas";
  const view = (params?.view as string) ?? "depan";
  const at = { x: 1.25, z: -0.1, yaw: -Math.PI / 2 };
  const tl = SASARAN[key] ?? SASARAN.atas;
  const target = new THREE.Vector3(...tl);
  const tw = manToWorld(target, at);
  const cam: CamKey =
    view === "depan"
      ? { t: 0, pos: [0.55, 1.15, 5.0] as V3, look: [0.55, 1.0, 0] as V3, fov: 36 }
      : { t: 0, pos: [-1.6, 1.4, 4.2] as V3, look: [0.5, 1.0, 0] as V3, fov: 36 };
  const shots: CamKey[][] = useMemo(() => [[cam, { ...cam, t: dur }]], [dur, t, view, key]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Hall t={30} shots={shots} smoke={0.25} overlay={<LabelColumn><Headline at={0} until={dur + 1} text={`UJI TUNJUK ${key.toUpperCase()} · t ${t.toFixed(2)} s`} accent="UJI" color="#2fe0c0" /></LabelColumn>}>
      <Penanda p={tw} />
      <Mannequin at={at} frame={pointAt(t, target)} />
    </Hall>
  );
};
