/** Program A · Uji JONGKOK + MENGANGKAT KARDUS manekin: satu frame per adegan (params.t, params.view: side | serong | dekat). */
import React, { useMemo } from "react";
import { LabelColumn, Headline } from "../labels.tsx";
import type { CamKey, V3 } from "../stage.tsx";
import type { CineProps } from "../templates.tsx";
import { liftBox } from "../gerak/angkat.ts";
import { Mannequin, manToWorld } from "../manekin.tsx";
import { Kardus } from "../perabot.tsx";
import { Hall } from "../hall.tsx";

export const UjiAngkat: React.FC<CineProps> = ({ params, dur }) => {
  const t = Number(params?.t ?? 0);
  const view = (params?.view as string) ?? "side";
  const at = { x: 1.0, z: 0.15, yaw: -Math.PI / 2 };
  const st = liftBox(t);
  const bc = manToWorld(st.box.c, at);
  const cx = at.x - 0.15;
  const cam: CamKey =
    view === "side"
      ? { t: 0, pos: [cx, 1.0, 4.3] as V3, look: [cx, 0.85, 0.15] as V3, fov: 34 }
      : view === "dekat"
        ? { t: 0, pos: [cx - 1.3, 0.9, 1.4] as V3, look: [bc[0], Math.max(0.3, bc[1]), 0.15] as V3, fov: 34 }
        : { t: 0, pos: [cx - 3.0, 1.3, 2.4] as V3, look: [cx, 0.8, 0.15] as V3, fov: 34 };
  const shots: CamKey[][] = useMemo(() => [[cam, { ...cam, t: dur }]], [dur, t, view]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Hall t={30} shots={shots} smoke={0.25} overlay={<LabelColumn><Headline at={0} until={dur + 1} text={`UJI ANGKAT · t ${t.toFixed(2)} s`} accent="UJI" color="#2fe0c0" /></LabelColumn>}>
      <Kardus c={bc} yaw={at.yaw} w={st.box.w} h={st.box.h} d={st.box.d} />
      <Mannequin at={at} frame={st.frame} />
    </Hall>
  );
};
