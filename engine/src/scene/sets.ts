/**
 * Set lingkungan — aturan pemilik channel: animasi harus penuh satu layar, DILARANG ada latar kosong.
 *
 * Setiap adegan mendapat "dressing" otomatis: tanah/lantai/laut yang melampaui bidang pandang, objek latar jauh
 * yang mengisi layar atas, detail rendah yang mengisi layar bawah, dan dekor langit/dinding. Objek ditata dalam
 * koordinat kamera (depth = menjauh dari kamera, lat = ke kanan layar) agar cocok untuk keempat gaya, dan tidak
 * pernah diletakkan di zona panggung atau di dekat objek adegan (subjek tetap terbaca).
 *
 * Murni data (tanpa React/three) → dipakai bersama oleh render, validator, dan Studio.
 */
import { STYLE_DEFS } from "../three/styles.ts";
import type { PropType, SetName, StyleName } from "./catalog.ts";
import type { ObjectSpec, ProjectSpec, SceneSpec, Vec3 } from "./schema.ts";

export type Dressing = { background: ObjectSpec[]; midground: ObjectSpec[]; foreground: ObjectSpec[] };

const DEG = Math.PI / 180;

/** rng deterministik (mulberry32) dari string — set yang sama selalu identik di setiap frame & tab render */
const rngOf = (seed: string) => {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const mk = (type: PropType, at: Vec3, o: Partial<ObjectSpec> = {}): ObjectSpec => ({ type, at, rotY: 0, scale: 1, anim: [], ...o });

/** objek panggung/latar besar — bukan "subjek" yang perlu dijauhi dressing */
const STAGE_TYPES = new Set<string>([
  "island",
  "islandRound",
  "room",
  "stageDisk",
  "ground",
  "ocean",
  "road",
  "terrain",
  "studioFloor",
  "backdrop",
  "mountains",
  "hills",
  "cityline",
  "forest",
  "sun",
  "moon",
  "cloud",
  "birds",
  "rug",
]);

const allObjects = (spec: SceneSpec) => [...spec.background, ...spec.midground, ...spec.foreground];

export const autoSet = (spec: SceneSpec, style: StyleName): SetName => {
  const types = new Set(allObjects(spec).map((o) => o.type));
  if (types.has("room")) return "room";
  if (types.has("ocean")) return "sea";
  if (style === "motion") return "motion";
  if (style === "flat3d" || types.has("backdrop") || types.has("stageDisk")) return "studio";
  if (types.has("cityline") || types.has("tower")) return "city";
  return "meadow";
};

export const resolveSet = (project: ProjectSpec, spec: SceneSpec, style: StyleName): SetName => spec.set ?? project.set ?? autoSet(spec, style);

type Pick = { type: PropType; w: number; scale?: [number, number] };
const choose = (rnd: () => number, list: Pick[]) => {
  const tot = list.reduce((a, p) => a + p.w, 0);
  let x = rnd() * tot;
  for (const p of list) {
    x -= p.w;
    if (x <= 0) return p;
  }
  return list[list.length - 1];
};

const LOW: Pick[] = [
  { type: "grass", w: 4, scale: [0.8, 1.3] },
  { type: "flowers", w: 3, scale: [0.8, 1.2] },
  { type: "rocks", w: 1.5, scale: [0.4, 0.7] },
  { type: "bush", w: 1.5, scale: [0.5, 0.75] },
];

const TALL: Record<Exclude<SetName, "studio" | "room" | "motion">, Pick[]> = {
  meadow: [
    { type: "roundTree", w: 4, scale: [0.8, 1.25] },
    { type: "tree", w: 3, scale: [0.8, 1.3] },
    { type: "bush", w: 2, scale: [0.8, 1.1] },
    { type: "house", w: 0.8, scale: [0.6, 0.85] },
    { type: "windmill", w: 0.25, scale: [0.7, 0.9] },
    { type: "flowers", w: 1.5, scale: [1, 1.3] },
  ],
  town: [
    { type: "house", w: 4, scale: [0.65, 0.95] },
    { type: "roundTree", w: 3, scale: [0.8, 1.1] },
    { type: "tree", w: 1.5, scale: [0.8, 1.1] },
    { type: "bush", w: 1.5, scale: [0.7, 1] },
    { type: "fence", w: 1, scale: [0.8, 1] },
  ],
  city: [
    { type: "tower", w: 4, scale: [0.6, 1.0] },
    { type: "house", w: 1.5, scale: [0.7, 0.9] },
    { type: "roundTree", w: 2.5, scale: [0.7, 1] },
    { type: "bush", w: 1, scale: [0.7, 1] },
  ],
  forest: [
    { type: "tree", w: 6, scale: [0.9, 1.5] },
    { type: "roundTree", w: 3, scale: [0.9, 1.3] },
    { type: "bush", w: 2, scale: [0.8, 1.2] },
    { type: "rocks", w: 0.8, scale: [0.6, 0.9] },
  ],
  sea: [
    { type: "boat", w: 2, scale: [0.6, 0.9] },
    { type: "rocks", w: 1, scale: [0.6, 1] },
  ],
};

const GROUND_COLORS: Record<Exclude<SetName, "studio" | "room" | "sea" | "motion">, string[]> = {
  meadow: ["#9db58a", "#8aa678", "#b4c79f"],
  town: ["#a3b98f", "#90a97f", "#b9c9a4"],
  city: ["#a6b796", "#95a888", "#bccab0"],
  forest: ["#86a275", "#748f66", "#9cb488"],
};

export const buildSet = (set: SetName, spec: SceneSpec, style: StyleName): Dressing => {
  const def = STYLE_DEFS[style];
  const rnd = rngOf(`${spec.id}|${set}|${style}`);
  const ortho = def.camera === "ortho";
  const az = (spec.camera.az ?? def.base.az) * DEG;
  const target = spec.camera.target ?? def.base.target;
  const f = [-Math.sin(az), -Math.cos(az)] as const;
  const r = [Math.cos(az), -Math.sin(az)] as const;
  const at = (depth: number, lat: number, y = 0): Vec3 => [target[0] + f[0] * depth + r[0] * lat, y, target[2] + f[1] * depth + r[1] * lat];
  const faceCam = az / DEG;
  const objs = allObjects(spec);
  const types = new Set(objs.map((o) => o.type));

  // ---- zona terlarang: objek adegan + tapak panggung ----
  const blockers = objs
    .filter((o) => !STAGE_TYPES.has(o.type))
    .map((o) => ({ x: o.at[0], z: o.at[2], r: 1.1 + 0.4 * o.scale }));
  const stages = objs
    .filter((o) => o.type === "island" || o.type === "islandRound" || o.type === "stageDisk")
    .map((o) => ({ x: o.at[0], z: o.at[2], r: (o.type === "island" ? 3.3 : o.type === "islandRound" ? 3.0 : 3.5) * o.scale }));
  const free = (p: Vec3, pad = 0) =>
    blockers.every((b) => Math.hypot(p[0] - b.x, p[2] - b.z) > b.r + pad) && stages.every((s) => Math.hypot(p[0] - s.x, p[2] - s.z) > s.r + pad);

  const D: Dressing = { background: [], midground: [], foreground: [] };
  const scaleOf = (pk: Pick) => (pk.scale ? pk.scale[0] + rnd() * (pk.scale[1] - pk.scale[0]) : 1);
  const scatter = (opts: { depth: [number, number]; lat: [number, number]; step: number; prob: number; list: Pick[]; layer: keyof Dressing; avoidCore?: (d: number, l: number) => boolean }) => {
    for (let d = opts.depth[0]; d <= opts.depth[1]; d += opts.step)
      for (let l = opts.lat[0]; l <= opts.lat[1]; l += opts.step) {
        if (rnd() > opts.prob) continue;
        const dd = d + (rnd() - 0.5) * opts.step * 0.8;
        const ll = l + (rnd() - 0.5) * opts.step * 0.8;
        if (opts.avoidCore?.(dd, ll)) continue;
        const p = at(dd, ll);
        if (!free(p, 0.3)) continue;
        const pk = choose(rnd, opts.list);
        D[opts.layer].push(mk(pk.type, p, { rotY: pk.type === "house" || pk.type === "fence" ? faceCam + (rnd() - 0.5) * 50 : rnd() * 360, scale: scaleOf(pk) }));
      }
  };

  // ================= grafik data 3D =================
  if (set === "motion") {
    if (!types.has("mgBackdrop")) D.background.push(mk("mgBackdrop", [target[0], 0, target[2]]));
    const palette = ["#e07a5f", "#3d5a80", "#81b29a", "#f2cc8f", "#c9c3b8"];
    const kinds = ["sphere", "ring", "cube", "pill", "half", "plus", "cone"];
    // slot [lat, tinggi, depth]: pita atas & tepi kiri-kanan; tengah bawah dibiarkan untuk grafik & subtitle
    const slots: [number, number, number][] = [
      [-2.2, 5.7, 2],
      [2.1, 6.4, 3],
      [-0.8, 7.1, 4],
      [0.9, 5.3, 1.5],
      [-2.4, 3.7, 1],
      [2.4, 3.3, 1.5],
      [-2.3, 1.3, 0.6],
      [2.25, 0.8, 1],
      [0.3, 7.9, 5],
      [-1.5, 4.9, 3.5],
      [1.8, 4.5, 4],
      [-2.8, 6.8, 4.5],
      [2.9, 7.4, 5],
      // pita atas: terlihat saat shot establish (kamera lebih jauh)
      [-1.7, 8.6, 3],
      [1.3, 9.0, 4],
      [-0.1, 6.2, 2.5],
      [2.7, 5.4, 2],
      [-2.9, 9.4, 5.5],
      [3.1, 9.6, 6],
      [-0.9, 9.9, 6],
      [0.8, 7.7, 2.5],
      // tepi kiri & kanan setinggi grafik
      [2.95, 2.3, 0.4],
      [3.05, 4.4, 1.2],
      [-3.0, 2.6, 0.8],
      [-3.1, 4.6, 1.5],
      [-2.7, 8.2, 2.2],
    ];
    const subjects = objs.filter((o) => !STAGE_TYPES.has(o.type));
    slots.forEach(([lat, y, depth], i) => {
      const p = at(depth + (rnd() - 0.5) * 0.4, lat + (rnd() - 0.5) * 0.3, y + (rnd() - 0.5) * 0.3);
      const hit = subjects.some((o) => Math.abs(o.at[0] - p[0]) < 1.1 && Math.abs(o.at[2] - p[2]) < 1.1 && p[1] < o.at[1] + 2.6 * o.scale);
      if (hit) return;
      D.background.push(mk("mgShape", p, { variant: kinds[i % kinds.length], colors: [palette[(i * 3) % palette.length]], scale: 0.75 + rnd() * 0.7 }));
    });
    // lantai depan (layar bawah): bentuk rendah bertumpu di lantai + podium kecil, agar lantai bergrid tidak kosong.
    // Kamera motion di +z: depth negatif = mendekat ke kamera; lebar pandang di tepi bawah layar hanya ±1,8 unit.
    const floor: [number, number, number][] = [
      [-1.8, -1.5, 0.8],
      [-2.2, 1.55, 0.75],
      [-3.4, -0.6, 0.75],
      [-3.9, 1.0, 0.8],
      [-4.9, -1.5, 0.85],
      [-5.6, 0.35, 0.85],
      [-6.6, 1.55, 0.95],
      [-7.2, -0.9, 1.0],
      [-8.3, 0.6, 1.05],
      [-8.9, -1.75, 1.1],
      [-9.8, 1.9, 1.15],
      [-10.4, -0.3, 1.2],
      [-11.2, 2.4, 1.2],
      [-11.8, -2.3, 1.25],
      [-12.6, 0.9, 1.3],
      [-13.3, -1.1, 1.3],
      [-14.2, 2.6, 1.35],
      [-14.8, -2.9, 1.35],
      [-5.0, 1.15, 0.7],
      [-6.1, -0.55, 0.8],
      [-7.0, -2.0, 0.9],
      [-7.7, 0.3, 0.9],
      [-9.2, -0.5, 1.0],
      [-9.6, 1.0, 1.0],
      [-8.0, -2.4, 1.0],
      [-10.1, -1.9, 1.1],
      [-8.6, 2.3, 1.0],
      [-6.4, -1.15, 0.9],
      [-5.4, -1.35, 0.75],
      [-6.9, 1.05, 0.9],
      [-7.6, -1.45, 1.0],
      [-9.0, -1.2, 1.1],
      [-10.6, -1.25, 1.15],
    ];
    const lowKinds = ["sphere", "cube", "half", "pill", "ring", "cone", "plus"];
    floor.forEach(([depth, lat, sc], i) => {
      const p = at(depth + (rnd() - 0.5) * 0.3, lat * (1 + (-depth - 2) * 0.09) + (rnd() - 0.5) * 0.25, 0.3 * sc + 0.05);
      if (!free(p, 0)) return;
      D.foreground.push(mk("mgShape", p, { variant: lowKinds[i % lowKinds.length], colors: [palette[(i * 3 + 1) % palette.length]], scale: sc }));
    });
    return D;
  }

  // ================= studio =================
  if (set === "studio") {
    const bd = objs.find((o) => o.type === "backdrop");
    const bc: Vec3 = bd ? bd.at : [0, 0, 0];
    const base = bd?.colors?.[0] ?? bd?.color ?? "#dfe4fb";
    if (!bd) D.background.push(mk("backdrop", bc, { colors: [base] }));
    if (!types.has("studioFloor")) D.midground.push(mk("studioFloor", [bc[0], 0, bc[2]], { colors: floorFor(base) }));
    const beta = Math.atan2(f[0], f[1]);
    const R = 8.7;
    const angles = [-40, -27, -14, 14, 27, 40];
    angles.forEach((phDeg, i) => {
      const a = beta + phDeg * DEG;
      const kind: PropType = i % 3 === 1 ? "wallShelf" : "wallFrame";
      const y = kind === "wallShelf" ? 2.7 + rnd() * 0.8 : 4.2 + rnd() * 1.8;
      D.background.push(
        mk(kind, [bc[0] + Math.sin(a) * R, y, bc[2] + Math.cos(a) * R], {
          rotY: (a + Math.PI) / DEG,
          scale: kind === "wallFrame" ? 1.2 + rnd() * 0.5 : 1.1,
          variant: rnd() > 0.5 ? "abstract" : undefined,
          colors: kind === "wallFrame" ? modernPrint(rnd) : undefined,
        }),
      );
    });
    // perabot samping (membingkai kiri-kanan) + tanaman depan
    const side: [number, number, PropType, number][] = [
      [5.0, -3.3, "bookshelf", 1],
      [4.4, 3.2, "floorLamp", 1.1],
      [2.6, -3.1, "pottedPlant", 1.3],
      [2.2, 3.3, "pottedPlant", 1.2],
      [6.2, 1.5, "pottedPlant", 1.1],
    ];
    for (const [dd, ll, type, sc] of side) {
      const p = at(dd, ll);
      if (free(p, 0.2)) D.midground.push(mk(type, p, { rotY: faceCam + (type === "bookshelf" ? 25 : 0), scale: sc }));
    }
    return D;
  }

  // ================= ruangan isometrik =================
  if (set === "room") {
    const room = objs.find((o) => o.type === "room");
    const o0: Vec3 = room ? room.at : [0, 0, 0];
    if (!room) D.midground.push(mk("room", o0));
    const wallItems = objs.filter((o) => !STAGE_TYPES.has(o.type));
    const wallFree = (x: number, y: number, z: number) => wallItems.every((o) => Math.hypot(o.at[0] - x, o.at[1] - y, o.at[2] - z) > 1.5);
    const frameColors = () => modernPrint(rnd);
    // dinding belakang (z = -3) dan kiri (x = -3): dua baris dekor
    for (const wall of ["back", "left"] as const)
      for (let u = -1.6; u <= 13; u += 2.3) {
        for (const row of [0, 1]) {
          const y = row === 0 ? 3.3 + rnd() * 0.6 : 6.0 + rnd() * 1.4;
          const kind: PropType = row === 0 ? (rnd() > 0.45 ? "wallShelf" : "wallFrame") : rnd() > 0.25 ? "wallFrame" : "window";
          const p: Vec3 = wall === "back" ? [o0[0] + u, y, o0[2] - 2.94] : [o0[0] - 2.94, y, o0[2] + u];
          if (!wallFree(p[0], p[1], p[2])) continue;
          if (wall === "back" && row === 0 && u > 0 && u < 2.7) continue; // jendela bawaan room
          D.background.push(
            mk(kind, p, { rotY: wall === "back" ? 0 : 90, scale: kind === "wallFrame" ? 1.1 + rnd() * 0.5 : 1, variant: rnd() > 0.5 ? "abstract" : undefined, colors: kind === "wallFrame" ? frameColors() : undefined }),
          );
        }
      }
    // perabot di sepanjang dinding
    const FLOOR: Pick[] = [
      { type: "pottedPlant", w: 3, scale: [1, 1.4] },
      { type: "bookshelf", w: 2, scale: [1, 1] },
      { type: "floorLamp", w: 1.5, scale: [1, 1.1] },
    ];
    for (const wall of ["back", "left"] as const)
      for (let u = -1.8; u <= 12; u += 1.9) {
        if (rnd() > 0.7) continue;
        const p: Vec3 = wall === "back" ? [o0[0] + u, 0, o0[2] - 2.35] : [o0[0] - 2.35, 0, o0[2] + u];
        if (!free(p, 0.4)) continue;
        // perabot tinggi di belakang subjek tampak "tumbuh" dari kepalanya: jaga jarak horizontal di LAYAR
        // (sumbu kanan kamera r), bukan hanya jarak di lantai
        if (wallItems.some((o) => Math.abs((p[0] - o.at[0]) * r[0] + (p[2] - o.at[2]) * r[1]) < 1.3)) continue;
        const pk = choose(rnd, FLOOR);
        D.midground.push(mk(pk.type, p, { rotY: wall === "back" ? 0 : 90, scale: scaleOf(pk) }));
      }
    // lantai depan (bawah layar): karpet & tanaman rendah
    scatter({
      depth: [-13, -4.5],
      lat: [-6, 6],
      step: 2.2,
      prob: 0.45,
      layer: "foreground",
      list: [
        { type: "pottedPlant", w: 2, scale: [0.8, 1.1] },
        { type: "rug", w: 1.5, scale: [1, 1.4] },
      ],
    });
    return D;
  }

  // ================= luar ruangan: meadow / town / city / forest / sea =================
  const sea = set === "sea";
  if (sea) {
    if (!types.has("ocean")) D.midground.push(mk("ocean", [target[0], 0, target[2]]));
  } else if (!types.has("ground") && !types.has("terrain")) {
    D.midground.push(mk("terrain", [target[0], 0, target[2]], { colors: GROUND_COLORS[set] }));
  }
  const tall = TALL[set];
  const low = sea ? [{ type: "rocks" as PropType, w: 1, scale: [0.5, 0.8] as [number, number] }] : LOW;

  if (ortho) {
    // bidang pandang ortho: tanah memenuhi layar; layar atas = tanah jauh (depth +), bawah = tanah dekat (depth −)
    const core = (d: number, l: number) => Math.abs(l) < 3.4 && d > -3.4 && d < 4.2;
    const inner = (d: number, l: number) => Math.abs(l) < 4.6 && d > -6.5 && d < 6.8;
    scatter({ depth: [6, 19], lat: [-8, 8], step: 1.55, prob: 0.8, list: tall, layer: "background" });
    scatter({ depth: [-6, 6.8], lat: [-8, 8], step: 1.5, prob: 0.75, list: tall, layer: "midground", avoidCore: (d, l) => inner(d, l) });
    scatter({ depth: [-6.5, 6.8], lat: [-4.6, 4.6], step: 1.3, prob: 0.55, list: low, layer: "foreground", avoidCore: core });
    scatter({ depth: [-16, -6.5], lat: [-8, 8], step: 1.35, prob: 0.6, list: sea ? tall : [...low, { type: "fence", w: 0.6, scale: [0.8, 1] }], layer: "foreground" });
    if (sea) addIslands(D, rnd, at, 9, 16, faceCam);
    D.background.push(mk("birds", at(3.5, 0, 5.6 + target[1]), { rotY: faceCam, value: 4, id: `birds-${spec.id}` }));
    return D;
  }

  // perspektif (lowpoly / flat3d di luar ruangan)
  const core = (d: number, l: number) => Math.abs(l) < 3 && d > -3 && d < 3.6;
  scatter({ depth: [-8.5, -2.6], lat: [-3.6, 3.6], step: 1.05, prob: 0.7, list: low, layer: "foreground", avoidCore: core });
  scatter({ depth: [-3, 9], lat: [-10, 10], step: 1.6, prob: 0.75, list: tall, layer: "midground", avoidCore: (d, l) => Math.abs(l) < 3.2 });
  scatter({ depth: [9, 21], lat: [-13, 13], step: 1.9, prob: 0.7, list: tall, layer: "background" });
  if (sea) addIslands(D, rnd, at, 12, 24, faceCam);
  // cakrawala: tidak ada langit kosong di atas garis tanah
  // (semua di dalam jarak kabut gaya lowpoly ≈ 36 dari kamera, agar tidak lenyap jadi warna langit)
  if (!sea) D.background.push(mk("forest", at(11, 1), { rotY: faceCam, scale: 1.2 }));
  if (set === "city") D.background.push(mk("cityline", at(17, 0), { rotY: faceCam, scale: 1.6 }));
  if (set === "forest" || set === "meadow") D.background.push(mk("forest", at(14, -4), { rotY: faceCam, scale: 1.4 }), mk("forest", at(15, 6), { rotY: faceCam, scale: 1.3 }));
  if (!types.has("mountains")) D.background.push(mk("mountains", at(16, 0), { rotY: faceCam, scale: 1.8, colors: ["#5f7f99", "#7795ad", "#f4f7fb"] }));
  // punggung gunung kedua di belakang (selalu): mengisi celah antar-puncak yang tanpa ini tampil sebagai kabut rata
  D.background.push(
    mk("mountains", at(24, -7), { rotY: faceCam + 8, scale: 2.4, colors: ["#4e6a85", "#62809c", "#eef3f8"] }),
    mk("mountains", at(25, 8), { rotY: faceCam - 6, scale: 2.5, colors: ["#4e6a85", "#62809c", "#eef3f8"] }),
  );
  // kabut rendah di kaki gunung
  for (let i = 0; i < 4; i++)
    D.background.push(mk("cloud", at(17 + rnd() * 4, (i % 2 ? 1 : -1) * (2.5 + i * 2.2), 3.2 + rnd() * 1.6), { rotY: faceCam, scale: 1.8 + rnd() * 0.8, anim: [{ type: "float", amount: 0.2 }] }));
  if (!types.has("sun") && !types.has("moon") && set !== "city") D.background.push(mk("sun", at(21, 6 * (rnd() > 0.5 ? 1 : -1), 11), { rotY: faceCam }));
  // langit berawan merata: kamera yang naik/mendorong ke objek tinggi memperlihatkan langit lebih luas
  for (let i = 0; i < 16; i++) {
    const row = i % 4;
    D.background.push(
      mk("cloud", at(10 + row * 3.5 + rnd() * 3, -9 + (i / 16) * 18 + rnd() * 1.5, 6.5 + row * 2.8 + rnd() * 1.4), {
        rotY: faceCam,
        scale: 1.4 + rnd() * 1.1,
        anim: [{ type: "float", amount: 0.3 }],
      }),
    );
  }
  D.background.push(mk("birds", at(7, 1, 5.6), { rotY: faceCam, value: 5, id: `birds-${spec.id}` }));
  if (sea) {
    // air dekat kamera: batu karang, pelampung kecil, perahu
    scatter({ depth: [-8, -2.8], lat: [-4, 4], step: 1.6, prob: 0.35, layer: "foreground", avoidCore: core, list: [
      { type: "rocks", w: 2, scale: [0.5, 0.9] },
      { type: "boat", w: 1, scale: [0.5, 0.7] },
    ] });
  }
  return D;
};

const pickOf = <T,>(rnd: () => number, xs: T[]) => xs[Math.floor(rnd() * xs.length) % xs.length];

/** palet cetakan seni galeri modern: [bingkai, latar, aksen-1, aksen-2] */
const modernPrint = (rnd: () => number) => [
  pickOf(rnd, ["#2f2b28", "#a8805c", "#e9e6e0"]),
  pickOf(rnd, ["#e6d8c3", "#d9dfe0", "#e9e1d6", "#dcd6cc"]),
  pickOf(rnd, ["#c9764f", "#d3a85e", "#5f7f8f"]),
  pickOf(rnd, ["#7f9a7a", "#8a7fb0", "#4f6b7a"]),
];

/** warna lantai studio diturunkan dari warna dinding agar serasi (juga untuk adegan gelap) */
const floorFor = (wall: string) => {
  const n = parseInt(wall.slice(1), 16);
  const lum = (((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255;
  return lum < 0.55 ? [shade(wall, 0.75), shade(wall, 0.68), shade(wall, 0.5)] : ["#e9c99b", "#dfbb88", "#b78f5f"];
};

const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `#${((c((n >> 16) & 255) << 16) | (c((n >> 8) & 255) << 8) | c(n & 255)).toString(16).padStart(6, "0")}`;
};

const addIslands = (D: Dressing, rnd: () => number, at: (d: number, l: number, y?: number) => Vec3, d0: number, d1: number, face: number) => {
  for (let i = 0; i < 4; i++) {
    const s = 0.45 + rnd() * 0.3;
    const d = d0 + rnd() * (d1 - d0);
    const l = (i % 2 ? 1 : -1) * (3.5 + rnd() * 5);
    const p = at(d, l, -0.3);
    D.background.push(mk("islandRound", p, { scale: s, rotY: rnd() * 360 }));
    D.background.push(mk(i === 2 ? "lighthouse" : "palm", [p[0], p[1] + 0.82 * s, p[2]], { scale: s * 1.3, rotY: face }));
  }
};
