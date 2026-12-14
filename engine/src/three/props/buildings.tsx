/** Bangunan, landmark, kendaraan, dan perabot interior. Tinggi dudukan standar = 0.55. */
import React from "react";
import { random } from "remotion";
import { useT } from "../anim.ts";
import { P, PI, useKit } from "../kit.tsx";
import { col, type PropFC } from "./nature.tsx";

/** rumah modern: dua massa, atap datar menjorok, kaca besar berbingkai tipis, aksen kayu */
export const House: PropFC = ({ o }) => {
  const { g, m } = useKit();
  const wall = m(col(o, 0, "#ecebe6"));
  const roof = m(col(o, 1, "#3c4048"));
  const wood = m(col(o, 2, "#a8805c"));
  const glass = m("#3d5266", "gloss");
  const frame = m("#2c2f35");
  return (
    <group>
      <P g={g.rbox(1.8, 1.2, 1.6, 0.03)} m={wall} p={[0, 0.6, 0]} />
      <P g={g.rbox(2.0, 0.09, 1.8, 0.02)} m={roof} p={[0, 1.24, 0]} />
      {/* massa atas berlapis kayu */}
      <P g={g.rbox(1.05, 0.85, 1.25, 0.03)} m={wood} p={[0.38, 1.7, -0.12]} />
      <P g={g.rbox(1.25, 0.08, 1.45, 0.02)} m={roof} p={[0.38, 2.16, -0.12]} />
      {/* kaca besar lantai bawah + pintu */}
      <P g={g.box(0.82, 0.78, 0.04)} m={frame} p={[-0.38, 0.62, 0.8]} />
      <P g={g.box(0.74, 0.7, 0.05)} m={glass} p={[-0.38, 0.62, 0.8]} />
      <P g={g.box(0.02, 0.7, 0.06)} m={frame} p={[-0.38, 0.62, 0.81]} />
      <P g={g.box(0.4, 0.86, 0.05)} m={wood} p={[0.48, 0.43, 0.8]} />
      <P g={g.box(0.02, 0.16, 0.03)} m={frame} p={[0.34, 0.45, 0.835]} />
      {/* jendela lantai atas */}
      <P g={g.box(0.62, 0.42, 0.04)} m={frame} p={[0.38, 1.72, 0.51]} />
      <P g={g.box(0.56, 0.36, 0.05)} m={glass} p={[0.38, 1.72, 0.51]} />
    </group>
  );
};

export const Lighthouse: PropFC = ({ o }) => {
  const { t } = useT();
  const { g, m } = useKit();
  const a = col(o, 0, "#ffffff");
  const b = col(o, 1, "#e5533d");
  return (
    <group>
      {[a, b, a, b].map((c, i) => (
        <P key={i} g={g.cyl(0.34 - i * 0.04 - 0.04, 0.34 - i * 0.04, 0.5, 8)} m={m(c)} p={[0, i * 0.5 + 0.25, 0]} />
      ))}
      <P g={g.cyl(0.24, 0.24, 0.1, 8)} m={m("#3a3f4b")} p={[0, 2.05, 0]} />
      <P g={g.cyl(0.18, 0.18, 0.32, 8)} m={m("#ffd54f", "glow")} p={[0, 2.26, 0]} />
      <P g={g.cone(0.28, 0.34, 8)} m={m(b)} p={[0, 2.59, 0]} />
      <group position={[0, 2.26, 0]} rotation={[0, t * 1.2, 0]}>
        <P g={g.cone(0.9, 3.2, 16, true)} m={m("#fff3b0", "basic", 0.22)} p={[1.6, 0, 0]} r={[0, 0, PI / 2]} shadow={false} />
      </group>
    </group>
  );
};

export const Tower: PropFC = ({ o }) => {
  const { g, m } = useKit();
  const h = o.value ?? 4.5;
  const win = m(col(o, 1, "#9fd0f0"), "glow");
  return (
    <group>
      <P g={g.rbox(1.3, h, 1.3, 0.05)} m={m(col(o, 0, "#7083a6"))} p={[0, h / 2, 0]} />
      {Array.from({ length: Math.floor(h / 0.45) }).map((_, r) => (
        <P key={r} g={g.box(1.1, 0.16, 1.34)} m={win} p={[0, 0.4 + r * 0.45, 0]} shadow={false} />
      ))}
      <P g={g.box(0.9, 0.2, 0.9)} m={m("#5b6b8c")} p={[0, h + 0.1, 0]} />
      <P g={g.cyl(0.03, 0.03, 0.8, 6)} m={m("#d9dde8")} p={[0, h + 0.6, 0]} />
      <P g={g.sphere(0.06)} m={m("#ef476f", "glow")} p={[0, h + 1.02, 0]} />
    </group>
  );
};

export const Pyramid: PropFC = ({ o }) => {
  const { g, m } = useKit();
  const a = col(o, 0, "#e2bf7d");
  const b = col(o, 1, "#d1a862");
  return (
    <group>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <P key={i} g={g.box(3 - i * 0.5, 0.42, 3 - i * 0.5)} m={m(i % 2 ? b : a, "flat")} p={[0, 0.21 + i * 0.42, 0]} />
      ))}
      <P g={g.cone(0.32, 0.45, 4)} m={m("#f1d9a0", "flat")} p={[0, 2.75, 0]} r={[0, PI / 4, 0]} />
      <P g={g.box(0.4, 0.5, 0.1)} m={m("#6d4c41")} p={[0, 0.25, 1.52]} />
    </group>
  );
};

export const Temple: PropFC = ({ o }) => {
  const { g, m } = useKit();
  const stone = m(col(o, 0, "#ede3cf"));
  const dark = m(col(o, 1, "#d6c7a8"));
  return (
    <group>
      {[0, 1, 2].map((i) => (
        <P key={i} g={g.box(3.2 - i * 0.2, 0.15, 2.2 - i * 0.2)} m={i % 2 ? dark : stone} p={[0, 0.075 + i * 0.15, 0]} />
      ))}
      {[-1.2, -0.6, 0, 0.6, 1.2].map((x) =>
        [-0.7, 0.7].map((z) => (
          <group key={`${x}${z}`} position={[x, 0.45, z]}>
            <P g={g.cyl(0.11, 0.13, 1.5, g.lo ? 6 : 14)} m={stone} p={[0, 0.75, 0]} />
            <P g={g.box(0.32, 0.08, 0.32)} m={dark} p={[0, 1.54, 0]} />
          </group>
        )),
      )}
      <P g={g.box(3.0, 0.2, 2.0)} m={dark} p={[0, 2.08, 0]} />
      <P g={g.cyl(1.15, 1.15, 3.1, 3)} m={stone} p={[0, 2.38, 0]} r={[0, 0, PI / 2]} s={[0.34, 1, 0.95]} />
    </group>
  );
};

/** turbin angin modern: menara ramping meruncing, nasel, tiga bilah berputar */
export const Windmill: PropFC = ({ o }) => {
  const { t } = useT();
  const { g, m } = useKit();
  const white = m(col(o, 0, "#f2f3f5"));
  const accent = m(col(o, 1, "#c9ced6"));
  return (
    <group>
      <P g={g.cyl(0.06, 0.13, 3.4, g.lo ? 8 : 20)} m={white} p={[0, 1.7, 0]} />
      <P g={g.cyl(0.18, 0.2, 0.08, g.lo ? 8 : 20)} m={accent} p={[0, 0.04, 0]} />
      <P g={g.capsule(0.1, 0.34)} m={white} p={[0, 3.45, -0.05]} r={[PI / 2, 0, 0]} />
      <group position={[0, 3.45, 0.24]} rotation={[0, 0, t * 1.3]}>
        <P g={g.sphere(0.1, 16, 12)} m={white} s={[1, 1, 1.4]} />
        {[0, 1, 2].map((i) => (
          <group key={i} rotation={[0, 0, (i * PI * 2) / 3]}>
            <P g={g.capsule(0.05, 1.45)} m={white} p={[0, 0.82, 0]} s={[1, 1, 0.35]} r={[0, 0.25, 0]} />
          </group>
        ))}
      </group>
    </group>
  );
};

export const Boat: PropFC = ({ o }) => {
  const { g, m } = useKit();
  return (
    <group>
      <P g={g.cyl(0.35, 0.22, 0.22, 6)} m={m(col(o, 0, "#a0522d"), "flat")} s={[1.6, 1, 0.7]} />
      <P g={g.cyl(0.015, 0.015, 0.9, 5)} m={m("#6d4c41")} p={[0.05, 0.5, 0]} />
      <P g={g.cone(0.35, 0.75, 3)} m={m(col(o, 1, "#ffffff"), "flat")} p={[0.12, 0.55, 0]} />
      <P g={g.box(0.12, 0.08, 0.02)} m={m("#e5533d")} p={[0.1, 0.98, 0]} />
    </group>
  );
};

// ================= interior =================
export const Desk: PropFC = ({ o }) => {
  const { t } = useT();
  const { g, m } = useKit();
  const C = (c: string) => m(c, "clay");
  return (
    <group>
      <P g={g.rbox(2.4, 0.12, 1.1, 0.04)} m={C(col(o, 0, "#e9b872"))} p={[0, 1.1, 0]} />
      {[
        [-1.1, -0.45],
        [1.1, -0.45],
        [-1.1, 0.45],
        [1.1, 0.45],
      ].map((a, i) => (
        <P key={i} g={g.box(0.08, 1.05, 0.08)} m={C("#5d6273")} p={[a[0], 0.53, a[1]]} />
      ))}
      <P g={g.box(1.2, 0.76, 0.07)} m={C("#2f3442")} p={[0, 1.75, -0.3]} />
      <P g={g.box(1.08, 0.64, 0.02)} m={C(col(o, 1, "#163b5c"))} p={[0, 1.75, -0.26]} />
      {["#4cc9f0", "#06d6a0", "#ffd166", "#ff7b54"].map((c, i) => {
        const h = 0.25 + 0.3 * (0.5 + 0.5 * Math.sin(t * 1.6 + i * 1.3));
        return <P key={c} g={g.box(0.14, 0.4, 0.02)} m={m(c, "glow")} p={[-0.33 + i * 0.22, 1.47 + h / 2, -0.24]} s={[1, h / 0.4, 1]} shadow={false} />;
      })}
      <P g={g.box(0.08, 0.3, 0.08)} m={C("#2f3442")} p={[0, 1.3, -0.3]} />
      <P g={g.box(0.5, 0.03, 0.25)} m={C("#2f3442")} p={[0, 1.17, -0.3]} />
      <P g={g.rbox(0.8, 0.04, 0.28, 0.02)} m={C("#d9dde8")} p={[-0.1, 1.18, 0.2]} />
      <P g={g.cyl(0.09, 0.08, 0.18, 16)} m={C("#ff7b54")} p={[0.85, 1.25, 0.15]} />
      <P g={g.torus(0.05, 0.015)} m={C("#ff7b54")} p={[0.95, 1.26, 0.15]} />
      <group position={[-0.9, 1.16, -0.2]}>
        <P g={g.cyl(0.14, 0.16, 0.04, 16)} m={C("#3a3f4b")} />
        <P g={g.cyl(0.02, 0.02, 0.5, 8)} m={C("#3a3f4b")} p={[0, 0.25, 0]} />
        <P g={g.cone(0.17, 0.2, 16, true)} m={C("#ffd166")} p={[0.05, 0.52, 0]} r={[0, 0, -0.5]} />
      </group>
    </group>
  );
};

export const Chair: PropFC = ({ o }) => {
  const { g, m } = useKit();
  const c = m(col(o, 0, "#4361ee"), "clay");
  const leg = m("#5d6273", "clay");
  return (
    <group>
      <P g={g.rbox(0.7, 0.12, 0.7, 0.05)} m={c} p={[0, 0.49, 0]} />
      <P g={g.rbox(0.7, 0.75, 0.12, 0.05)} m={c} p={[0, 0.92, -0.33]} />
      <P g={g.cyl(0.04, 0.04, 0.38, 8)} m={leg} p={[0, 0.25, 0]} />
      <P g={g.cyl(0.3, 0.3, 0.05, 5)} m={leg} p={[0, 0.06, 0]} />
      {[0, 1, 2, 3, 4].map((i) => (
        <P key={i} g={g.sphere(0.04, 8, 6)} m={leg} p={[Math.cos((i * 2 * PI) / 5) * 0.3, 0.03, Math.sin((i * 2 * PI) / 5) * 0.3]} />
      ))}
    </group>
  );
};

export const Sofa: PropFC = ({ o }) => {
  const { g, m } = useKit();
  const a = m(col(o, 0, "#ff8a65"), "clay");
  const b = m(col(o, 1, "#ffa184"), "clay");
  return (
    <group>
      <P g={g.rbox(2.6, 0.38, 1.0, 0.16)} m={a} p={[0, 0.3, 0]} />
      {[-0.62, 0.62].map((x) => (
        <P key={x} g={g.rbox(1.22, 0.16, 0.9, 0.08)} m={b} p={[x, 0.5, 0.05]} />
      ))}
      <P g={g.rbox(2.6, 0.95, 0.32, 0.16)} m={a} p={[0, 0.78, -0.38]} />
      {[-1, 1].map((s) => (
        <P key={s} g={g.rbox(0.3, 0.7, 1.0, 0.13)} m={m(col(o, 2, "#ff7a52"), "clay")} p={[s * 1.38, 0.45, 0]} />
      ))}
      {[
        [-1.2, 0.35],
        [1.2, 0.35],
        [-1.2, -0.35],
        [1.2, -0.35],
      ].map((p, i) => (
        <P key={i} g={g.cyl(0.05, 0.03, 0.12, 10)} m={m("#c9a27e", "clay")} p={[p[0], 0.06, p[1]]} />
      ))}
    </group>
  );
};

export const Bed: PropFC = ({ o }) => {
  const { g, m } = useKit();
  const frame = m(col(o, 0, "#c9a27e"), "clay");
  return (
    <group>
      <P g={g.rbox(1.5, 0.35, 2.5, 0.06)} m={frame} p={[0, 0.22, 0]} />
      <P g={g.rbox(1.6, 1.0, 0.14, 0.06)} m={frame} p={[0, 0.55, -1.25]} />
      <P g={g.rbox(1.4, 0.2, 2.35, 0.1)} m={m("#ffffff", "clay")} p={[0, 0.5, 0.02]} />
      <P g={g.rbox(0.9, 0.16, 0.42, 0.12)} m={m(col(o, 2, "#f4f7fb"), "clay")} p={[0, 0.66, -0.9]} />
      <P g={g.rbox(1.46, 0.12, 1.55, 0.08)} m={m(col(o, 1, "#8ecae6"), "clay")} p={[0, 0.66, 0.42]} />
      <P g={g.box(1.47, 0.04, 0.2)} m={m("#ffffff", "clay")} p={[0, 0.73, -0.28]} />
    </group>
  );
};

export const Bookshelf: PropFC = ({ o }) => {
  const { g, m } = useKit();
  const C = (c: string) => m(c, "clay");
  const bc = o.colors ?? ["#e5533d", "#ffd166", "#4cc9f0", "#06d6a0", "#7b61ff", "#ff8fab"];
  return (
    <group>
      <P g={g.box(1.8, 2.8, 0.6)} m={C(col(o, 0, "#8d6e63"))} p={[0, 1.4, 0]} />
      <P g={g.box(1.6, 2.6, 0.5)} m={C("#6d4c41")} p={[0, 1.4, 0.06]} />
      {[0.75, 1.55, 2.35].map((y, j) => {
        let x = -0.7;
        return (
          <group key={y}>
            <P g={g.box(1.62, 0.06, 0.52)} m={C(col(o, 0, "#8d6e63"))} p={[0, y - 0.38, 0.06]} />
            {Array.from({ length: 6 }).map((_, k) => {
              const h = 0.45 + random(`bk${j}${k}`) * 0.2;
              const w = 0.12 + random(`bw${j}${k}`) * 0.08;
              const px = x + w / 2;
              x += w + 0.03;
              return <P key={k} g={g.box(w, h, 0.4)} m={C(bc[(k + j) % bc.length])} p={[px, y - 0.35 + h / 2, 0.08]} />;
            })}
          </group>
        );
      })}
    </group>
  );
};

export const PottedPlant: PropFC = ({ o }) => {
  const { g, m } = useKit();
  return (
    <group>
      <P g={g.cyl(0.3, 0.22, 0.5, 16)} m={m(col(o, 1, "#e5533d"))} p={[0, 0.25, 0]} />
      <P g={g.cyl(0.32, 0.32, 0.06, 16)} m={m(col(o, 1, "#e5533d"))} p={[0, 0.5, 0]} />
      {Array.from({ length: 6 }).map((_, i) => (
        <P
          key={i}
          g={g.sphere(0.22, 12, 10)}
          m={m(i % 2 ? col(o, 0, "#2e9e5b") : col(o, 2, "#45c072"))}
          p={[Math.cos(i) * 0.15, 0.75 + i * 0.07, Math.sin(i) * 0.15]}
          s={[0.55, 1.4, 0.55]}
          r={[Math.cos(i * 2) * 0.5, 0, Math.sin(i * 2) * 0.5]}
        />
      ))}
    </group>
  );
};

export const Table: PropFC = ({ o }) => {
  const { g, m } = useKit();
  return (
    <group>
      <P g={g.cyl(0.9, 0.9, 0.08)} m={m(col(o, 0, "#e9b872"))} p={[0, 0.9, 0]} />
      <P g={g.cyl(0.08, 0.1, 0.85, 12)} m={m("#5d6273")} p={[0, 0.45, 0]} />
      <P g={g.cyl(0.45, 0.5, 0.06)} m={m("#5d6273")} p={[0, 0.03, 0]} />
      <P g={g.cyl(0.3, 0.25, 0.04)} m={m("#ffffff")} p={[0.2, 0.96, 0.1]} />
      <P g={g.sphere(0.1)} m={m(col(o, 1, "#e63946"))} p={[0.15, 1.04, 0.1]} />
      <P g={g.sphere(0.08)} m={m("#ffd166")} p={[0.3, 1.02, 0.05]} />
      <P g={g.cyl(0.07, 0.06, 0.22, 12)} m={m("#8ecae6", "glass")} p={[-0.4, 1.05, -0.1]} />
    </group>
  );
};

export const WallClock: PropFC = ({ o }) => {
  const { t } = useT();
  const { g, m } = useKit();
  return (
    <group>
      <P g={g.cyl(0.42, 0.42, 0.08, 32)} m={m("#ffffff")} r={[PI / 2, 0, 0]} />
      <P g={g.torus(0.42, 0.05)} m={m(col(o, 0, "#3a3f4b"))} p={[0, 0, 0.02]} />
      {Array.from({ length: 12 }).map((_, i) => (
        <P key={i} g={g.box(0.03, 0.07, 0.02)} m={m("#3a3f4b")} p={[Math.sin((i * PI) / 6) * 0.33, Math.cos((i * PI) / 6) * 0.33, 0.05]} r={[0, 0, (-i * PI) / 6]} />
      ))}
      <group position={[0, 0, 0.06]} rotation={[0, 0, -t * 0.8]}>
        <P g={g.box(0.04, 0.3, 0.02)} m={m(col(o, 1, "#e5533d"))} p={[0, 0.13, 0]} />
      </group>
      <group position={[0, 0, 0.07]} rotation={[0, 0, -t * 0.07 - 1]}>
        <P g={g.box(0.05, 0.2, 0.02)} m={m("#3a3f4b")} p={[0, 0.09, 0]} />
      </group>
      <P g={g.sphere(0.04)} m={m("#3a3f4b")} p={[0, 0, 0.08]} />
    </group>
  );
};

export const Window: PropFC = ({ o }) => {
  const { g, m } = useKit();
  return (
    <group>
      <P g={g.box(1.8, 1.4, 0.08)} m={m("#ffffff")} />
      <P g={g.box(1.6, 1.2, 0.06)} m={m(col(o, 0, "#9fd0f0"))} p={[0, 0, 0.02]} />
      <P g={g.box(0.06, 1.2, 0.08)} m={m("#ffffff")} p={[0, 0, 0.04]} />
      <P g={g.box(1.6, 0.06, 0.08)} m={m("#ffffff")} p={[0, 0, 0.04]} />
      <P g={g.cyl(0.03, 0.03, 2.3, 8)} m={m("#8d6e63")} p={[0, 0.82, 0.16]} r={[0, 0, PI / 2]} />
      {[-1, 1].map((s) => (
        <P key={s} g={g.capsule(0.16, 1.2)} m={m(col(o, 1, "#ff8fab"))} p={[s * 1.0, 0.05, 0.16]} s={[1, 1, 0.4]} />
      ))}
    </group>
  );
};

export const Rug: PropFC = ({ o }) => {
  const { g, m } = useKit();
  return (
    <group>
      <P g={g.cyl(1.7, 1.7, 0.04, 48)} m={m(col(o, 0, "#f2a65a"))} p={[0, 0.02, 0]} />
      <P g={g.torus(1.35, 0.04)} m={m(col(o, 1, "#ffffff"))} p={[0, 0.045, 0]} r={[PI / 2, 0, 0]} />
      <P g={g.torus(0.9, 0.04)} m={m(col(o, 2, "#e5533d"))} p={[0, 0.045, 0]} r={[PI / 2, 0, 0]} />
    </group>
  );
};

export const BUILDING_PROPS = {
  house: House,
  lighthouse: Lighthouse,
  tower: Tower,
  pyramid: Pyramid,
  temple: Temple,
  windmill: Windmill,
  boat: Boat,
  desk: Desk,
  chair: Chair,
  sofa: Sofa,
  bed: Bed,
  bookshelf: Bookshelf,
  pottedPlant: PottedPlant,
  table: Table,
  wallClock: WallClock,
  window: Window,
  rug: Rug,
} satisfies Record<string, React.FC<{ o: import("../../scene/schema.ts").ObjectSpec }>>;
