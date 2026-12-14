/**
 * Komposisi uji mesin (3 detik): adegan sinematik khas (lorong + asap + api + manekin) untuk
 * memilih mode GPU dan mengukur kecepatan render komputer ini. Dipakai oleh `npm run ainemo -- cek-mesin`.
 */
import React from "react";
import { AbsoluteFill } from "remotion";
import { CINEMATIC } from "./cinematic/registry.tsx";

export const UJI_MESIN_FRAMES = 90;

export const UjiMesin: React.FC = () => {
  const Cine = CINEMATIC["manekin-uji"];
  return (
    <AbsoluteFill style={{ background: "#02040a" }}>
      <Cine beats={{}} dur={UJI_MESIN_FRAMES / 30} params={{ mode: "stand" }} />
    </AbsoluteFill>
  );
};
