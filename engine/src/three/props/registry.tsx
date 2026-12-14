/** Registry tipe → komponen, plus pembungkus <Placed> yang menerapkan posisi & animasi. */
import React from "react";
import type { PropType } from "../../scene/catalog.ts";
import type { ObjectSpec } from "../../scene/schema.ts";
import { placement, useT } from "../anim.ts";
import { Character } from "../character/Character.tsx";
import { BUILDING_PROPS } from "./buildings.tsx";
import { ICON_PROPS } from "./icons.tsx";
import { CHART_PROPS } from "./charts.tsx";
import { SET_PROPS } from "./sets.tsx";
import {
  Backdrop,
  Bush,
  Cityline,
  Cloud,
  Flowers,
  Forest,
  Grass,
  Ground,
  Hills,
  Island,
  IslandRound,
  Moon,
  Mountains,
  Ocean,
  Palm,
  Road,
  Rocks,
  Room,
  RoundTree,
  StageDisk,
  Sun,
  Tree,
  type PropFC,
} from "./nature.tsx";

export const REGISTRY: Record<PropType, PropFC> = {
  character: Character,
  island: Island,
  islandRound: IslandRound,
  room: Room,
  stageDisk: StageDisk,
  ground: Ground,
  ocean: Ocean,
  road: Road,
  mountains: Mountains,
  hills: Hills,
  sun: Sun,
  moon: Moon,
  cityline: Cityline,
  backdrop: Backdrop,
  forest: Forest,
  tree: Tree,
  roundTree: RoundTree,
  palm: Palm,
  bush: Bush,
  rocks: Rocks,
  flowers: Flowers,
  grass: Grass,
  cloud: Cloud,
  ...BUILDING_PROPS,
  ...ICON_PROPS,
  ...SET_PROPS,
  ...CHART_PROPS,
};

export const Placed: React.FC<{ o: ObjectSpec }> = ({ o }) => {
  const { t, fps } = useT();
  const p = placement(o, t, fps);
  const Comp = REGISTRY[o.type];
  if (!Comp) throw new Error(`Tipe objek tidak dikenal: ${o.type}`);
  if (p.scale <= 0.0001) return null;
  const rot: [number, number, number] = p.heading !== null ? [p.rot[0], p.heading, p.rot[2]] : p.rot;
  return (
    <group position={p.pos} rotation={rot} scale={p.scale}>
      <Comp o={o} />
    </group>
  );
};

export const Layer: React.FC<{ objects: ObjectSpec[]; name: string }> = ({ objects, name }) => (
  <group name={name}>
    {objects.map((o, i) => (
      <Placed key={`${o.id ?? o.type}-${i}`} o={o} />
    ))}
  </group>
);
