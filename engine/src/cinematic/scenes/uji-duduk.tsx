/** Program A · Uji DUDUK ↔ BERDIRI manekin: satu frame per adegan (params.t, params.mode: berdiri | duduk, params.view). */
import React, { useMemo } from "react";
import * as THREE from "three";
import { LabelColumn, Headline } from "../labels.tsx";
import type { CamKey, V3 } from "../stage.tsx";
import type { CineProps } from "../templates.tsx";
import { chairAt, sitDown, standUp } from "../gerak/duduk.ts";
import { Mannequin, manToWorld } from "../manekin.tsx";
import { Kursi } from "../perabot.tsx";
import { Hall } from "../hall.tsx";

export const UjiDuduk: React.FC<CineProps> = ({ params, dur }) => {
  const t = Number(params?.t ?? 0);
  const mode = (params?.mode as string) ?? "berdiri";
  const view = (params?.view as string) ?? "side";
  const at = { x: 1.0, z: 0.15, yaw: -Math.PI / 2 };
  const c = chairAt();
  const chairW = manToWorld(new THREE.Vector3(c.x, 0, c.z), at);
  const cx = at.x - 0.18;
  const cam: CamKey =
    view === "side"
      ? { t: 0, pos: [cx, 1.0, 4.3] as V3, look: [cx, 0.92, 0.15] as V3, fov: 34 }
      : view === "dekat"
        ? { t: 0, pos: [cx - 0.6, 0.95, 1.55] as V3, look: [cx + 0.02, 0.55, 0.15] as V3, fov: 34 }
        : { t: 0, pos: [cx - 2.6, 1.25, 3.1] as V3, look: [cx, 0.9, 0.15] as V3, fov: 34 };
  const shots: CamKey[][] = useMemo(() => [[cam, { ...cam, t: dur }]], [dur, t, view, mode]); // eslint-disable-line react-hooks/exhaustive-deps
  const frame = mode === "duduk" ? sitDown(t) : standUp(t);
  return (
    <Hall t={30} shots={shots} smoke={0.25} overlay={<LabelColumn><Headline at={0} until={dur + 1} text={`UJI ${mode.toUpperCase()} · t ${t.toFixed(2)} s`} accent="UJI" color="#2fe0c0" /></LabelColumn>}>
      <Kursi at={chairW} yaw={at.yaw} seatH={c.seatH} />
      <Mannequin at={at} frame={frame} />
    </Hall>
  );
};
