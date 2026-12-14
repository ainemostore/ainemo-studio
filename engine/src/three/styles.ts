import type { StyleName } from "../scene/catalog.ts";
import type { Vec3 } from "../scene/schema.ts";

export type MatKind = "flat" | "clay" | "gloss" | "glow" | "glass" | "basic" | "sky";

export type StyleDef = {
  name: StyleName;
  camera: "persp" | "ortho";
  fov: number;
  /** pose kamera dasar; untuk ortho `dist` = setengah tinggi bidang pandang */
  base: { target: Vec3; az: number; el: number; dist: number };
  prop: MatKind;
  char: MatKind;
  icon: MatKind;
  /** geometri faset (segmen rendah) */
  lowSeg: boolean;
  sky: { top: string; bottom: string };
  /** fog relatif terhadap jarak kamera→target */
  fog: { near: number; far: number };
  hemi: number;
  sun: number;
  sunColor: string;
};

export const STYLE_DEFS: Record<StyleName, StyleDef> = {
  lowpoly: {
    name: "lowpoly",
    camera: "persp",
    fov: 40,
    base: { target: [0, 1.3, 0], az: 0, el: 16, dist: 14 },
    prop: "flat",
    char: "clay",
    icon: "clay",
    lowSeg: true,
    sky: { top: "#86b5d6", bottom: "#dfe9ee" },
    fog: { near: 6, far: 38 },
    hemi: 0.78,
    sun: 0.9,
    sunColor: "#fff4e0",
  },
  isometric: {
    name: "isometric",
    camera: "ortho",
    fov: 0,
    base: { target: [0, 2.0, 0], az: 45, el: 35.26, dist: 6.9 },
    prop: "clay",
    char: "clay",
    icon: "clay",
    lowSeg: false,
    sky: { top: "#d5dbe3", bottom: "#eef0f2" },
    fog: { near: 14, far: 40 },
    hemi: 0.75,
    sun: 0.85,
    sunColor: "#ffffff",
  },
  flat3d: {
    name: "flat3d",
    camera: "persp",
    fov: 30,
    base: { target: [0, 1.6, 0], az: 0, el: 8, dist: 17 },
    prop: "clay",
    char: "clay",
    icon: "clay",
    lowSeg: false,
    sky: { top: "#cfd3da", bottom: "#eceae6" },
    fog: { near: 8, far: 30 },
    hemi: 0.8,
    sun: 0.8,
    sunColor: "#fffaf0",
  },
  combo: {
    name: "combo",
    camera: "ortho",
    fov: 0,
    base: { target: [0, 1.1, 0], az: 45, el: 32, dist: 5.6 },
    prop: "clay",
    char: "clay",
    icon: "gloss",
    lowSeg: false,
    sky: { top: "#a9c7c0", bottom: "#e6eeea" },
    fog: { near: 12, far: 36 },
    hemi: 0.78,
    sun: 0.85,
    sunColor: "#ffffff",
  },
  // grafik data 3D flat: kamera depan berlensa panjang, cahaya rata (ambient tinggi, bayangan lembut)
  motion: {
    name: "motion",
    camera: "persp",
    fov: 28,
    base: { target: [0, 2.3, 0], az: 0, el: 6, dist: 19 },
    prop: "clay",
    char: "clay",
    icon: "clay",
    lowSeg: false,
    sky: { top: "#e9e4da", bottom: "#ece7de" },
    fog: { near: 30, far: 80 },
    hemi: 2.1,
    sun: 0.6,
    sunColor: "#ffffff",
  },
};

/** Jarak kamera tetap untuk ortho (zoom yang menentukan ukuran). */
export const ORTHO_DISTANCE = 40;
