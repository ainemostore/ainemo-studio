/** Program B/E · Uji komponen Bongkar & Cutaway (dipakai adegan bespoke). params.mode: bongkar | cutaway, params.t */
import React, { useMemo } from "react";
import { Headline, Hud } from "../labels.tsx";
import { Kardus, Kursi, Peti } from "../perabot.tsx";
import { Backdrop, Bokeh, Camera, CineCanvas, GridWall, type CamKey } from "../stage.tsx";
import { Bongkar, Cutaway, SinarDebu } from "../templat.tsx";
import { PALETTES } from "../templates.tsx";
import type { CineProps } from "../templates.tsx";

export const UjiTemplat: React.FC<CineProps> = ({ params, dur }) => {
  const t = Number(params?.t ?? 0);
  const mode = (params?.mode as string) ?? "bongkar";
  const p = PALETTES.amber;
  const shots = useMemo<CamKey[][]>(() => [[{ t: 0, pos: [2.2, 1.6, 4.2], look: [0, 0.6, 0], fov: 34 }, { t: dur, pos: [2.0, 1.6, 4.3], look: [0, 0.6, 0], fov: 34 }]], [dur]);
  return (
    <CineCanvas bg={p.bottom} fx={{ dof: 0.6, bloom: 0.3 }} overlay={<><Hud opacity={0.3} color={p.hud} /><Headline at={0} until={dur + 1} text={`UJI ${mode.toUpperCase()} · t ${t.toFixed(1)}`} accent="UJI" color={p.accent} /></>}>
      <Camera shots={shots} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[3, 5, 4]} intensity={2.2} color="#fff4e8" castShadow />
      <directionalLight position={[-4, 2, -4]} intensity={1.2} color={p.accent} />
      <Backdrop top={p.top} bottom={p.bottom} glow={p.glow} />
      <GridWall at={[0, 0.8, -3.2]} color={p.grid} />
      <Bokeh color={p.bokeh} radius={7} alpha={0.35} count={300} size={0.1} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[6, 64]} />
        <meshStandardMaterial color="#120e0a" roughness={0.4} metalness={0.3} />
      </mesh>
      <SinarDebu from={[0.3, 3.6, 0.6]} to={[0, 0, 0]} radius={1.3} t={t} count={120} />
      {mode === "bongkar" ? (
        <Bongkar
          t={t}
          at={0.3}
          parts={[
            { node: <Peti c={[0, 0.6, 0]} w={0.7} h={1.2} d={0.55} />, dir: [0, 0, -1], dist: 0.6 },
            { node: <Kardus c={[0, 1.36, 0]} />, dir: [0, 1, 0], dist: 0.55, spin: 0.8 },
            { node: <Kursi at={[0.75, 0, 0.3]} yaw={-0.6} />, dir: [1, 0, 0.4], dist: 0.5 },
          ]}
        />
      ) : (
        <Cutaway amount={Math.min(1, t / 2)} normal={[0, 0, 1]} size={0.6} offset={0}>
          <Peti c={[0, 0.6, 0]} w={0.7} h={1.2} d={0.55} />
          <Kardus c={[0, 0.17, 0]} w={0.3} h={0.3} d={0.26} />
        </Cutaway>
      )}
    </CineCanvas>
  );
};
