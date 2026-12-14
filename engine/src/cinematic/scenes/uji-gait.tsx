/** Uji siklus merangkak prosedural manekin: satu frame per adegan (params.t, params.view). */
import React, { useMemo } from "react";
import { LabelColumn, Headline } from "../labels.tsx";
import type { CamKey, V3 } from "../stage.tsx";
import type { CineProps } from "../templates.tsx";
import { crawlDist, crawlGait } from "../merangkak.ts";
import { Mannequin } from "../manekin.tsx";
import { Hall } from "../hall.tsx";

export const UjiGait: React.FC<CineProps> = ({ params, dur }) => {
  const t = Number(params?.t ?? 0);
  const view = (params?.view as string) ?? "side";
  const at = { x: 1.2, z: 0.15, yaw: -Math.PI / 2 };
  const bx = at.x - crawlDist(t);
  const cam: CamKey =
    view === "side"
      ? { t: 0, pos: [bx - 0.25, 0.62, 2.9] as V3, look: [bx - 0.25, 0.36, 0.15] as V3, fov: 34 }
      : { t: 0, pos: [bx - 1.9, 0.95, 2.0] as V3, look: [bx - 0.3, 0.38, 0.15] as V3, fov: 34 };
  const shots: CamKey[][] = useMemo(() => [[cam, { ...cam, t: dur }]], [dur, t, view]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Hall t={30} shots={shots} smoke={0.6} overlay={<LabelColumn><Headline at={0} until={dur + 1} text={`UJI · t ${t.toFixed(2)} s`} accent="UJI" color="#2fe0c0" /></LabelColumn>}>
      <Mannequin at={at} frame={crawlGait(t)} />
    </Hall>
  );
};
