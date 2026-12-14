/** Program A · Uji siklus JALAN manekin: satu frame per adegan (params.t, params.view: side | serong | depan). */
import React, { useMemo } from "react";
import { LabelColumn, Headline } from "../labels.tsx";
import type { CamKey, V3 } from "../stage.tsx";
import type { CineProps } from "../templates.tsx";
import { walkDist, walkGait } from "../gerak/jalan.ts";
import { Mannequin } from "../manekin.tsx";
import { Hall } from "../hall.tsx";

export const UjiJalan: React.FC<CineProps> = ({ params, dur }) => {
  const t = Number(params?.t ?? 0);
  const view = (params?.view as string) ?? "side";
  const at = { x: 1.4, z: 0.15, yaw: -Math.PI / 2 };
  const bx = at.x - walkDist(t);
  const cam: CamKey =
    view === "side"
      ? { t: 0, pos: [bx - 0.2, 1.0, 3.7] as V3, look: [bx - 0.2, 0.85, 0.15] as V3, fov: 34 }
      : view === "depan"
        ? { t: 0, pos: [bx - 3.4, 1.15, 0.6] as V3, look: [bx, 0.9, 0.15] as V3, fov: 34 }
        : { t: 0, pos: [bx - 2.4, 1.25, 2.6] as V3, look: [bx - 0.2, 0.85, 0.15] as V3, fov: 34 };
  const shots: CamKey[][] = useMemo(() => [[cam, { ...cam, t: dur }]], [dur, t, view]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Hall t={30} shots={shots} smoke={0.25} overlay={<LabelColumn><Headline at={0} until={dur + 1} text={`UJI JALAN · t ${t.toFixed(2)} s`} accent="UJI" color="#2fe0c0" /></LabelColumn>}>
      <Mannequin at={at} frame={walkGait(t)} />
    </Hall>
  );
};
