/** Lembar uji pose manekin kayu (2026-12-13): berdiri di asap, merangkak, cek pintu dengan punggung tangan. */
import React, { useMemo } from "react";
import { LabelColumn, Legend } from "../labels.tsx";
import { useSec, type CamKey, type V3 } from "../stage.tsx";
import type { CineProps } from "../templates.tsx";
import { clipFrame, fitReach, reach } from "../actor.tsx";
import { MANNEQUIN, Mannequin } from "../manekin.tsx";
import { STAIR_X, StairDoor, useHotelMats } from "../hotel.tsx";
import { Hall } from "../hall.tsx";

const TEAL = "#2fe0c0";
const sm = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};
export const ManekinUji: React.FC<CineProps> = ({ dur, params }) => {
  const t0 = useSec();
  const m = useHotelMats();
  const mode = (params?.mode as string) ?? "crawl";
  const ct = typeof params?.t === "number" ? (params.t as number) : t0;
  let frame;
  let at = { x: 0.6, z: 0.15, yaw: -Math.PI / 2 };
  let cam: CamKey;
  if (mode === "door") {
    at = { x: STAIR_X + 0.96, z: 0.12, yaw: -Math.PI / 2 };
    const touch = sm((ct - 1.6) / 0.6);
    const f = clipFrame("kneelReach", ct, MANNEQUIN);
    frame = fitReach(reach(f, "r", [-0.12, 1.05, 0.93], touch, { back: true, surface: [0, 0, -1], hand: [0, 1, 0.1] }), MANNEQUIN);
    cam = { t: 0, pos: [STAIR_X + 1.0, 1.2, 2.5] as V3, look: [STAIR_X + 0.55, 0.85, 0.1] as V3, fov: 34 };
  } else {
    frame = fitReach(clipFrame("crawl", ct, MANNEQUIN), MANNEQUIN);
    const hx = at.x - frame.P.z; // maju ke -x
    cam = mode === "stand" ? { t: 0, pos: [hx - 1.5, 1.2, 3.2] as V3, look: [hx, 0.9, 0.1] as V3, fov: 36 } : { t: 0, pos: [hx - 1.6, 0.9, 2.6] as V3, look: [hx - 0.3, 0.45, 0.1] as V3, fov: 34 };
  }
  const shots: CamKey[][] = useMemo(() => [[cam, { ...cam, t: dur }]], [dur, mode, ct]); // eslint-disable-line react-hooks/exhaustive-deps
  const label = { stand: "MANEKIN · berdiri", crawl: "MANEKIN · merangkak", door: "MANEKIN · cek pintu (punggung tangan)" }[mode] ?? mode;
  return (
    <Hall t={t0 + 30} shots={shots} smoke={1.75} density={0.8} fire={0.6} stair={<StairDoor m={m} />} overlay={<LabelColumn><Legend at={0} items={[{ color: TEAL, text: label }]} /></LabelColumn>}>
      <Mannequin at={at} frame={frame} />
    </Hall>
  );
};
