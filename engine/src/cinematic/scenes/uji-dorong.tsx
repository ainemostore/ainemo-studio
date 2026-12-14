/** Program A · Uji MENDORONG / MENARIK peti manekin: satu frame per adegan (params.t, params.mode: dorong | tarik, params.view). */
import React, { useMemo } from "react";
import { LabelColumn, Headline } from "../labels.tsx";
import type { CamKey, V3 } from "../stage.tsx";
import type { CineProps } from "../templates.tsx";
import { pushPull } from "../gerak/dorong.ts";
import { Mannequin, manToWorld } from "../manekin.tsx";
import { Peti } from "../perabot.tsx";
import { Hall } from "../hall.tsx";

export const UjiDorong: React.FC<CineProps> = ({ params, dur }) => {
  const t = Number(params?.t ?? 0);
  const mode = ((params?.mode as string) ?? "dorong") === "tarik" ? "tarik" : "dorong";
  const view = (params?.view as string) ?? "side";
  // dorong berjalan ke −x dunia, tarik mundur ke +x dunia: titik awal dipilih agar keduanya tetap di koridor
  const at = { x: mode === "dorong" ? 1.4 : 0.2, z: 0.15, yaw: -Math.PI / 2 };
  const st = pushPull(t, mode);
  const bc = manToWorld(st.box.c, at);
  const cx = at.x - st.frame.P.z - 0.35;
  // sisi dekat peti (tempat tangan) di dunia
  const hx = bc[0] + st.box.d / 2;
  const cam: CamKey =
    view === "side"
      ? { t: 0, pos: [cx, 1.05, 4.6] as V3, look: [cx, 0.85, 0.15] as V3, fov: 34 }
      : view === "dekat"
        ? { t: 0, pos: [hx + 0.45, 1.2, 1.45] as V3, look: [hx + 0.05, 0.95, 0.15] as V3, fov: 34 }
        : { t: 0, pos: [cx + 2.6, 1.4, 2.8] as V3, look: [cx, 0.85, 0.15] as V3, fov: 34 };
  const shots: CamKey[][] = useMemo(() => [[cam, { ...cam, t: dur }]], [dur, t, view, mode]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Hall t={30} shots={shots} smoke={0.25} overlay={<LabelColumn><Headline at={0} until={dur + 1} text={`UJI ${mode.toUpperCase()} · t ${t.toFixed(2)} s`} accent="UJI" color="#2fe0c0" /></LabelColumn>}>
      <Peti c={bc} yaw={at.yaw} w={st.box.w} h={st.box.h} d={st.box.d} handle={st.handle ? { y: st.handle.c.y, standoff: st.handle.standoff, len: st.handle.len } : null} />
      <Mannequin at={at} frame={st.frame} />
    </Hall>
  );
};
