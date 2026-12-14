/**
 * Pratinjau rencana cadangan gerak manusia (2026-12-13) — hanya untuk menunjukkan gaya ke pemilik, bukan adegan video.
 * 1. Manekin hologram simulasi merangkak (tingkat 3)  2. Kamera POV merangkak (tingkat 2)  3. Pintu termal tanpa tubuh (tingkat 4)
 */
import React, { useMemo } from "react";
import { LabelColumn, Legend, Verdict } from "../labels.tsx";
import { Dummy, type Pose } from "../car.tsx";
import { STAIR_X, StairDoor, useHotelMats } from "../hotel.tsx";
import { Glow, Smoke, useSec, type CamKey } from "../stage.tsx";
import type { CineProps } from "../templates.tsx";
import { Hall } from "../hall.tsx";

const TEAL = "#2fe0c0";
const RED = "#ff3b4f";

/** pose merangkak manekin (sudut sendi), dua kunci yang dicampur untuk langkah diagonal */
const crawlPose = (ph: number): Pose => {
  const s = Math.sin(ph * Math.PI * 2);
  return {
    spine: 1.32,
    twist: 0.04 * s,
    head: [-0.95, 0],
    lArm: [-1.32 - 0.22 * s, 0, 0.05, -0.12],
    rArm: [-1.32 + 0.22 * s, 0, -0.05, -0.12],
    lLeg: [0.12 * s, 0, 0.04, 1.5],
    rLeg: [-0.12 * s, 0, -0.04, 1.5],
  };
};

// 1. manekin hologram merangkak di lorong berasap
export const PratinjauManekin: React.FC<CineProps> = ({ dur }) => {
  const t = useSec();
  const x = 0.3;
  const shots: CamKey[][] = useMemo(() => [[{ t: 0, pos: [-1.5, 0.95, 2.7], look: [0.0, 0.42, 0.15], fov: 34 }, { t: dur, pos: [-1.3, 0.9, 2.5], look: [0.0, 0.42, 0.15], fov: 34 }]], [dur]);
  return (
    <Hall t={t + 30} shots={shots} smoke={0.95} zone={0.6} overlay={<LabelColumn><Legend at={0} items={[{ color: TEAL, text: "SIMULASI · merangkak rendah" }]} /></LabelColumn>}>
      <Dummy holo pose={crawlPose(t / 1.05)} position={[x, 0.53, 0.15]} rotation={[0, -Math.PI / 2, 0]} />
      <Glow at={[x, 0.05, 0.15]} size={1.2} color={TEAL} opacity={0.15} />
    </Hall>
  );
};

// 2. kamera POV setinggi 40 cm: ayunan ritme merangkak, asap di atas, EXIT di depan
export const PratinjauPov: React.FC<CineProps> = ({ dur }) => {
  const t = useSec();
  const shots: CamKey[][] = useMemo(() => {
    const keys: CamKey[] = [];
    for (let i = 0; i <= 24; i++) {
      const tt = (dur * i) / 24;
      const x = 2.5 - 0.3 * tt;
      const bob = 0.03 * Math.sin(tt * Math.PI * 2 / 0.52);
      keys.push({ t: tt, pos: [x, 0.42 + bob, 0.2 + 0.03 * Math.sin(tt * 3)], look: [x - 3, 0.5 + bob * 0.5, 0.05], fov: 46, roll: 0.025 * Math.sin(tt * Math.PI * 2 / 1.05) });
    }
    return [keys];
  }, [dur]);
  return (
    <Hall t={t + 30} shots={shots} smoke={0.95} zone={0.5} overlay={<LabelColumn><Legend at={0} items={[{ color: TEAL, text: "POV · kepala 30–60 cm dari lantai" }]} /></LabelColumn>}>
      <Glow at={[STAIR_X + 0.1, 2.3, 0]} size={1.4} color="#2bff8a" opacity={0.4} />
    </Hall>
  );
};

// 3. pintu termal (tanpa tubuh): pintu memerah, asap merembes, cahaya celah
export const PratinjauTermal: React.FC<CineProps> = ({ dur }) => {
  const t = useSec();
  const m = useHotelMats();
  const shots: CamKey[][] = useMemo(() => [[{ t: 0, pos: [STAIR_X + 2.7, 1.25, 2.7], look: [STAIR_X, 1.05, 0.0], fov: 34 }, { t: dur, pos: [STAIR_X + 2.6, 1.2, 2.6], look: [STAIR_X, 1.05, 0.0], fov: 34 }]], [dur]);
  return (
    <Hall
      t={t + 48}
      shots={shots}
      smoke={1.05}
      hud="#ffb0ba"
      stair={<StairDoor m={m} heat={1} t={t} />}
      overlay={<LabelColumn><Verdict at={0} ok={false} text="Panas: api di baliknya" /><Legend at={0} items={[{ color: RED, text: "kamera termal: pintu ±panas" }]} /></LabelColumn>}
    >
      <Smoke from={[STAIR_X + 0.06, 2.07, 0]} count={18} life={2.4} rise={0.8} spread={0.3} size={0.45} color="#3a2a20" opacity={0.5} dir={[1, 0.3, 0]} start={-3} />
      <Glow at={[STAIR_X + 0.2, 0.05, 0]} size={1.6} color="#ff4a1c" opacity={0.45} />
    </Hall>
  );
};
