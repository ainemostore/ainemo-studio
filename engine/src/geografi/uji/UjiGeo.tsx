/** Uji templat geografi versi 2 satu per satu (dipakai untuk memeriksa still; bukan bagian video). */
import React from "react";
import { AbsoluteFill } from "remotion";
import { CINEMATIC } from "../../cinematic/registry.tsx";

export const UjiGeo: React.FC<{ kunci: string; params: Record<string, unknown>; dur: number }> = ({ kunci, params, dur }) => {
  const C = CINEMATIC[kunci];
  if (!C) throw new Error(`templat ${kunci} tidak ada`);
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <C dur={dur} beats={{}} params={params} />
    </AbsoluteFill>
  );
};
