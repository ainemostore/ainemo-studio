/** Klip uji Geografi versi 2 "Bumi Sinematik" (15 dtk, tanpa narasi) — untuk dinilai pemilik sebelum semua templat diubah. */
import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { TerbangBumi } from "./cinematic/templat-bumi.tsx";
import { UJI_BUMI_DETIK, UJI_BUMI_PARAMS } from "./uji-bumi-params.ts";

export { UJI_BUMI_DETIK } from "./uji-bumi-params.ts";

export const UjiBumi: React.FC<{ demZoom?: number }> = ({ demZoom = 11 }) => (
  <AbsoluteFill style={{ backgroundColor: "#000" }}>
    <TerbangBumi dur={UJI_BUMI_DETIK} beats={{}} params={{ ...UJI_BUMI_PARAMS, demZoom }} />
    <Img src={staticFile("brand/logo.png")} style={{ position: "absolute", top: 46, right: 50, height: 54 }} />
  </AbsoluteFill>
);
