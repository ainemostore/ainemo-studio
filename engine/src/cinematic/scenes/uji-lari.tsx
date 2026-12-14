/** Program A · Uji LARI manekin: satu frame per adegan (params.t, params.view: side | serong). */
import React, { useMemo } from "react";
import { LabelColumn, Headline } from "../labels.tsx";
import type { CamKey, V3 } from "../stage.tsx";
import type { CineProps } from "../templates.tsx";
import { runDist, runGait } from "../gerak/lari.ts";
import { Mannequin } from "../manekin.tsx";
import { Hall } from "../hall.tsx";

export const UjiLari: React.FC<CineProps> = ({ params, dur }) => {
  const t = Number(params?.t ?? 0);
  const view = (params?.view as string) ?? "side";
  const at = { x: 3.2, z: 0.15, yaw: -Math.PI / 2 };
  const bx = at.x - runDist(t);
  const cam: CamKey =
    view === "side"
      ? { t: 0, pos: [bx - 0.2, 1.05, 4.7] as V3, look: [bx - 0.2, 0.98, 0.15] as V3, fov: 34 }
      : { t: 0, pos: [bx - 3.0, 1.25, 3.3] as V3, look: [bx - 0.2, 0.95, 0.15] as V3, fov: 34 };
  const shots: CamKey[][] = useMemo(() => [[cam, { ...cam, t: dur }]], [dur, t, view]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Hall t={30} shots={shots} smoke={0.25} overlay={<LabelColumn><Headline at={0} until={dur + 1} text={`UJI LARI · t ${t.toFixed(2)} s`} accent="UJI" color="#2fe0c0" /></LabelColumn>}>
      <Mannequin at={at} frame={runGait(t)} />
    </Hall>
  );
};
