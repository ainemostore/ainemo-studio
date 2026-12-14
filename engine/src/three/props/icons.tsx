/** Ikon & benda pahlawan (foreground). Semua simbol dari geometri — tidak ada teks 3D. */
import React from "react";
import { interpolate, random } from "remotion";
import type { ObjectSpec } from "../../scene/schema.ts";
import { useT } from "../anim.ts";
import { P, PI, useKit } from "../kit.tsx";
import { col, type PropFC } from "./nature.tsx";
import { SmokePuffs } from "../character/Character.tsx";

const clampOpt = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export const Heart: PropFC = ({ o }) => {
  const { g, m } = useKit("icon");
  return (
    <group>
      <P g={g.heart()} m={m(col(o, 0, "#ef476f"))} />
      <P g={g.sphere(0.07)} m={m("#ffffff", "gloss", 0.8)} p={[-0.2, 0.18, 0.12]} s={[1, 0.6, 0.4]} shadow={false} />
    </group>
  );
};

export const Drop: PropFC = ({ o }) => {
  const { g, m } = useKit("icon");
  const c = col(o, 0, "#4fc3f7");
  return (
    <group>
      <P g={g.sphere(0.42)} m={m(c, "gloss")} />
      <P g={g.cone(0.37, 0.62)} m={m(c, "gloss")} p={[0, 0.47, 0]} />
      <P g={g.sphere(0.09, 12, 10)} m={m("#ffffff", "gloss")} p={[-0.15, 0.12, 0.33]} />
    </group>
  );
};

export const Apple: PropFC = ({ o }) => {
  const { g, m } = useKit("icon");
  return (
    <group>
      <P g={g.sphere(0.3)} m={m(col(o, 0, "#e63946"))} s={[1, 0.92, 1]} />
      <P g={g.cyl(0.02, 0.02, 0.16, 8)} m={m("#6d4c41")} p={[0, 0.32, 0]} />
      <P g={g.sphere(0.1, 12, 8)} m={m(col(o, 1, "#52b788"))} p={[0.1, 0.36, 0]} s={[1.4, 0.5, 0.8]} />
    </group>
  );
};

export const Bulb: PropFC = ({ o }) => {
  const { g, m } = useKit("icon");
  return (
    <group>
      <P g={g.sphere(0.3)} m={m(col(o, 0, "#ffe066"), "glow")} p={[0, 0.1, 0]} />
      <P g={g.cyl(0.15, 0.13, 0.24, 16)} m={m("#9aa3ad")} p={[0, -0.25, 0]} />
      {[-0.06, -0.14].map((y) => (
        <P key={y} g={g.torus(0.145, 0.025)} m={m("#7a8290")} p={[0, y - 0.2, 0]} r={[PI / 2, 0, 0]} />
      ))}
      <P g={g.sphere(0.05)} m={m("#5d6273")} p={[0, -0.4, 0]} />
    </group>
  );
};

export const Brain: PropFC = ({ o }) => {
  const { g, m } = useKit("icon");
  const a = m(col(o, 0, "#ff8fab"));
  const b = m(col(o, 1, "#f37199"));
  // tonjolan girus tersebar di permukaan elipsoid tiap belahan
  const bumps = Array.from({ length: 11 }).map((_, i) => {
    const th = (i / 11) * PI * 2 * 1.618;
    const ph = 0.35 + (i % 4) * 0.33;
    return [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)] as const;
  });
  return (
    <group>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.21, 0, 0]}>
          <P g={g.sphere(0.3)} m={a} s={[0.78, 0.8, 1.15]} />
          {bumps.map(([x, y, z], i) =>
            x * s < -0.6 ? null : (
              <P key={i} g={g.sphere(0.12, 14, 10)} m={i % 2 ? a : b} p={[x * 0.21, y * 0.21 + 0.02, z * 0.3]} s={[1, 0.8, 1.2]} />
            ),
          )}
        </group>
      ))}
      <P g={g.box(0.03, 0.4, 0.55)} m={b} p={[0, 0.0, 0]} />
      <P g={g.capsule(0.07, 0.14)} m={b} p={[0, -0.28, -0.12]} r={[0.45, 0, 0]} />
    </group>
  );
};

export const Coins: PropFC = ({ o }) => {
  const { g, m } = useKit("icon");
  const stacks = o.data ?? [5, 8, 3];
  const gold = m(col(o, 0, "#ffc94a"));
  const rim = m(col(o, 1, "#e0a526"));
  return (
    <group>
      {stacks.map((n, si) => (
        <group key={si} position={[(si - (stacks.length - 1) / 2) * 0.55, 0, (si % 2) * 0.15]}>
          {Array.from({ length: Math.round(n) }).map((_, i) => (
            <group key={i} position={[(random(`co${si}${i}`) - 0.5) * 0.04, 0.05 + i * 0.09, 0]}>
              <P g={g.cyl(0.22, 0.22, 0.07)} m={gold} />
              <P g={g.torus(0.21, 0.018)} m={rim} r={[PI / 2, 0, 0]} />
            </group>
          ))}
        </group>
      ))}
    </group>
  );
};

export const MoneyBag: PropFC = ({ o }) => {
  const { g, m } = useKit("icon");
  const bag = m(col(o, 0, "#c9a27e"));
  return (
    <group>
      <P g={g.sphere(0.42)} m={bag} p={[0, 0.38, 0]} s={[1, 0.95, 0.9]} />
      <P g={g.cyl(0.12, 0.2, 0.2)} m={bag} p={[0, 0.82, 0]} />
      <P g={g.torus(0.13, 0.03)} m={m(col(o, 1, "#e5533d"))} p={[0, 0.77, 0]} r={[PI / 2, 0, 0]} />
      <P g={g.cone(0.18, 0.2, 7)} m={bag} p={[0, 0.98, 0]} r={[PI, 0, 0]} />
      <group position={[0, 0.38, 0.38]}>
        <P g={g.cyl(0.17, 0.17, 0.04)} m={m("#ffc94a")} r={[PI / 2, 0, 0]} />
        <P g={g.torus(0.12, 0.02)} m={m("#e0a526")} p={[0, 0, 0.02]} />
      </group>
    </group>
  );
};

export const BarChart: PropFC = ({ o }) => {
  const { t } = useT();
  const { g, m } = useKit("icon");
  const data = o.data ?? [0.35, 0.55, 0.75, 1];
  const colors = o.colors ?? ["#4cc9f0", "#06d6a0", "#ffd166", "#ff7b54", "#7b61ff"];
  const start = o.anim.find((a) => a.type === "pop" || a.type === "rise")?.at ?? 0;
  return (
    <group>
      <P g={g.rbox(data.length * 0.42 + 0.3, 0.1, 0.6, 0.04)} m={m("#ffffff")} />
      {data.map((v, i) => {
        const grow = interpolate(t, [start + 0.2 + i * 0.15, start + 0.9 + i * 0.15], [0.02, 1], clampOpt);
        const h = Math.max(0.02, v * 1.6 * grow);
        return <P key={i} g={g.rbox(0.3, 1, 0.3, 0.06)} m={m(colors[i % colors.length])} p={[(i - (data.length - 1) / 2) * 0.42, 0.05 + h / 2, 0]} s={[1, h, 1]} />;
      })}
    </group>
  );
};

export const PieChart: PropFC = ({ o }) => {
  const { g, m } = useKit("icon");
  const pv = o.data ?? [0.4, 0.25, 0.2, 0.15];
  const pc = o.colors ?? ["#7b61ff", "#ff8fab", "#ffd166", "#06d6a0"];
  const tot = pv.reduce((a, b) => a + b, 0);
  let a0 = 0;
  return (
    <group rotation={[PI / 2.4, 0, 0]}>
      {pv.map((p, i) => {
        const a = (p / tot) * PI * 2;
        const el = <P key={i} g={g.pie(0.5, 0.16, a0, a)} m={m(pc[i % pc.length])} p={[0, i === 1 ? 0.06 : 0, 0]} />;
        a0 += a;
        return el;
      })}
    </group>
  );
};

export const Globe: PropFC = ({ o }) => {
  const { t } = useT();
  const { g, m } = useKit("icon");
  const land = m(col(o, 1, "#7cc46a"));
  const blobs = [
    [0.3, 0.5, 0.2],
    [1.6, 0.2, 0.26],
    [2.6, -0.3, 0.22],
    [3.6, 0.6, 0.18],
    [4.6, -0.5, 0.24],
    [5.5, 0.1, 0.2],
  ] as const;
  return (
    <group>
      <group rotation={[0.35, t * 0.5, 0]}>
        <P g={g.sphere(0.6)} m={m(col(o, 0, "#4cc9f0"))} />
        {blobs.map(([lon, lat, r], i) => (
          <P
            key={i}
            g={g.sphere(r, 14, 10)}
            m={land}
            p={[Math.cos(lat) * Math.sin(lon) * 0.56, Math.sin(lat) * 0.56, Math.cos(lat) * Math.cos(lon) * 0.56]}
            s={[1, 0.8, 1]}
          />
        ))}
      </group>
      <P g={g.torus(0.72, 0.03, PI)} m={m("#9aa3ad")} r={[0, 0, 0.35]} />
      <P g={g.cyl(0.04, 0.04, 0.25, 8)} m={m("#9aa3ad")} p={[0, -0.82, 0]} />
      <P g={g.cyl(0.25, 0.3, 0.08)} m={m("#5d6273")} p={[0, -0.95, 0]} />
    </group>
  );
};

export const Hourglass: PropFC = ({ o }) => {
  const { t } = useT();
  const { g, m } = useKit("icon");
  const frame = m(col(o, 1, "#8d6e63"));
  const sand = m(col(o, 0, "#ffd166"));
  const f = (t * 0.08) % 1;
  return (
    <group>
      {[-1, 1].map((s) => (
        <P key={s} g={g.cyl(0.38, 0.38, 0.08)} m={frame} p={[0, s * 0.62, 0]} />
      ))}
      {[0, 1, 2].map((i) => (
        <P key={i} g={g.cyl(0.03, 0.03, 1.2, 6)} m={frame} p={[Math.cos(i * 2.09) * 0.32, 0, Math.sin(i * 2.09) * 0.32]} />
      ))}
      <P g={g.cone(0.27, 0.55)} m={m("#dff3fb", "glass")} p={[0, 0.3, 0]} r={[PI, 0, 0]} />
      <P g={g.cone(0.27, 0.55)} m={m("#dff3fb", "glass")} p={[0, -0.3, 0]} />
      <P g={g.cone(0.22, 0.4)} m={sand} p={[0, 0.12 + 0.2 * f, 0]} r={[PI, 0, 0]} s={Math.max(0.05, 1 - f)} />
      <P g={g.cone(0.22, 0.35)} m={sand} p={[0, -0.55 + 0.17 * f, 0]} s={Math.max(0.05, f)} />
    </group>
  );
};

export const ClockIcon: PropFC = ({ o }) => {
  const { t } = useT();
  const { g, m } = useKit("icon");
  const body = m(col(o, 0, "#ef476f"));
  return (
    <group>
      <P g={g.cyl(0.5, 0.5, 0.25)} m={body} r={[PI / 2, 0, 0]} />
      <P g={g.cyl(0.42, 0.42, 0.02)} m={m("#ffffff")} p={[0, 0, 0.13]} r={[PI / 2, 0, 0]} />
      {[-1, 1].map((s) => (
        <React.Fragment key={s}>
          <P g={g.hemi(0.16)} m={body} p={[s * 0.32, 0.45, 0]} r={[0, 0, -s * 0.5]} />
          <P g={g.capsule(0.03, 0.12)} m={m("#3a3f4b")} p={[s * 0.3, -0.5, 0]} r={[0, 0, s * 0.5]} />
        </React.Fragment>
      ))}
      <group position={[0, 0, 0.15]} rotation={[0, 0, -t * 2]}>
        <P g={g.box(0.04, 0.3, 0.02)} m={m("#3a3f4b")} p={[0, 0.13, 0]} />
      </group>
      <group position={[0, 0, 0.16]} rotation={[0, 0, -t * 0.2 - 2]}>
        <P g={g.box(0.05, 0.2, 0.02)} m={m("#3a3f4b")} p={[0, 0.09, 0]} />
      </group>
    </group>
  );
};

export const Magnifier: PropFC = ({ o }) => {
  const { g, m } = useKit("icon");
  return (
    <group rotation={[0, 0, 0.6]}>
      <P g={g.torus(0.4, 0.07)} m={m(col(o, 0, "#3a3f4b"))} />
      <P g={g.cyl(0.38, 0.38, 0.03)} m={m("#bde6f7", "glass")} r={[PI / 2, 0, 0]} />
      <P g={g.capsule(0.07, 0.45)} m={m(col(o, 1, "#8d6e63"))} p={[0, -0.72, 0]} />
      <P g={g.sphere(0.06)} m={m("#ffffff", "gloss")} p={[-0.15, 0.15, 0.05]} s={[1, 1, 0.4]} />
    </group>
  );
};

export const Gear: PropFC = ({ o }) => {
  const { g, m } = useKit("icon");
  const c = m(col(o, 0, "#9aa3ad"));
  return (
    <group rotation={[PI / 2, 0, 0]}>
      <P g={g.cyl(0.42, 0.42, 0.18)} m={c} />
      {Array.from({ length: 10 }).map((_, i) => (
        <P key={i} g={g.rbox(0.14, 0.18, 0.16, 0.03)} m={c} p={[Math.cos((i * PI) / 5) * 0.47, 0, Math.sin((i * PI) / 5) * 0.47]} r={[0, (-i * PI) / 5, 0]} />
      ))}
      <P g={g.cyl(0.15, 0.15, 0.2)} m={m(col(o, 1, "#5d6273"))} />
    </group>
  );
};

const Badge: React.FC<{ o: ObjectSpec; def: string; children: React.ReactNode }> = ({ o, def, children }) => {
  const { g, m } = useKit("icon");
  return (
    <group>
      <P g={g.cyl(0.55, 0.55, 0.14)} m={m(col(o, 0, def))} r={[PI / 2, 0, 0]} />
      <P g={g.torus(0.55, 0.05)} m={m(col(o, 1, "#ffffff"))} />
      {children}
    </group>
  );
};
export const Check: PropFC = ({ o }) => {
  const { g, m } = useKit("icon");
  const w = m("#ffffff");
  return (
    <Badge o={o} def="#06d6a0">
      <P g={g.rbox(0.1, 0.32, 0.1, 0.04)} m={w} p={[-0.12, -0.04, 0.1]} r={[0, 0, 0.75]} />
      <P g={g.rbox(0.1, 0.6, 0.1, 0.04)} m={w} p={[0.1, 0.06, 0.1]} r={[0, 0, -0.65]} />
    </Badge>
  );
};
export const Cross: PropFC = ({ o }) => {
  const { g, m } = useKit("icon");
  const w = m("#ffffff");
  return (
    <Badge o={o} def="#ef476f">
      <P g={g.rbox(0.11, 0.6, 0.1, 0.04)} m={w} p={[0, 0, 0.1]} r={[0, 0, PI / 4]} />
      <P g={g.rbox(0.11, 0.6, 0.1, 0.04)} m={w} p={[0, 0, 0.1]} r={[0, 0, -PI / 4]} />
    </Badge>
  );
};

export const QuestionOrb: PropFC = ({ o }) => {
  const { g, m } = useKit("icon");
  const mark = m(col(o, 1, "#ffd166"), "glow");
  return (
    <group>
      <P g={g.sphere(0.6)} m={m(col(o, 0, "#7b61ff"), "glass", 0.3)} shadow={false} />
      <P g={g.torus(0.6, 0.03)} m={m(col(o, 0, "#7b61ff"))} r={[PI / 2, 0, 0]} />
      <group scale={1.45} position={[0, 0.03, 0.05]}>
        <P g={g.torus(0.15, 0.05, PI * 1.3)} m={mark} p={[0, 0.14, 0]} r={[0, 0, -PI * 0.3]} />
        <P g={g.capsule(0.05, 0.1)} m={mark} p={[0, -0.08, 0]} />
        <P g={g.sphere(0.06)} m={mark} p={[0, -0.27, 0]} />
      </group>
    </group>
  );
};

export const Pill: PropFC = ({ o }) => {
  const { g, m } = useKit("icon");
  return (
    <group rotation={[0, 0, 0.8]}>
      <P g={g.cyl(0.16, 0.16, 0.3)} m={m(col(o, 0, "#ef476f"))} p={[0, 0.15, 0]} />
      <P g={g.hemi(0.16)} m={m(col(o, 0, "#ef476f"))} p={[0, 0.3, 0]} />
      <P g={g.cyl(0.16, 0.16, 0.3)} m={m(col(o, 1, "#ffffff"))} p={[0, -0.15, 0]} />
      <P g={g.hemi(0.16)} m={m(col(o, 1, "#ffffff"))} p={[0, -0.3, 0]} r={[PI, 0, 0]} />
    </group>
  );
};

export const Star: PropFC = ({ o }) => {
  const { g, m } = useKit("icon");
  return (
    <group>
      <P g={g.star(0.5, 0.22, 0.12)} m={m(col(o, 0, "#ffd166"))} />
      <P g={g.sphere(0.05)} m={m("#ffffff", "gloss")} p={[-0.1, 0.18, 0.12]} shadow={false} />
    </group>
  );
};

export const Bolt: PropFC = ({ o }) => {
  const { g, m } = useKit("icon");
  const pts: [number, number][] = [
    [0.1, 0.6],
    [-0.3, -0.05],
    [-0.02, -0.05],
    [-0.15, -0.6],
    [0.3, 0.1],
    [0.02, 0.1],
  ];
  return (
    <group>
      <P g={g.extrude("bolt", pts, 0.12, 0.04)} m={m(col(o, 0, "#ffd166"), "glow")} />
    </group>
  );
};

export const Shield: PropFC = ({ o }) => {
  const { g, m } = useKit("icon");
  const pts: [number, number][] = [
    [0, 0.6],
    [0.48, 0.45],
    [0.45, -0.05],
    [0.25, -0.4],
    [0, -0.6],
    [-0.25, -0.4],
    [-0.45, -0.05],
    [-0.48, 0.45],
  ];
  return (
    <group>
      <P g={g.extrude("shield", pts, 0.12, 0.05)} m={m(col(o, 0, "#4361ee"))} />
      <P g={g.extrude("shieldIn", pts.map(([x, y]) => [x * 0.7, y * 0.7 - 0.02]), 0.12, 0.03)} m={m(col(o, 1, "#ffffff"))} p={[0, 0, 0.06]} />
      <P g={g.rbox(0.09, 0.32, 0.08, 0.03)} m={m(col(o, 0, "#4361ee"))} p={[0, 0, 0.16]} />
      <P g={g.rbox(0.32, 0.09, 0.08, 0.03)} m={m(col(o, 0, "#4361ee"))} p={[0, 0, 0.16]} />
    </group>
  );
};

export const Rocket: PropFC = ({ o }) => {
  const { t } = useT();
  const { g, m } = useKit("icon");
  const body = m(col(o, 0, "#f4f7fb"));
  const acc = m(col(o, 1, "#ef476f"));
  const fl = 0.8 + Math.abs(Math.sin(t * 18)) * 0.4;
  return (
    <group>
      <P g={g.lathe("rocket", [[0, -0.6], [0.24, -0.55], [0.28, 0], [0.22, 0.4], [0, 0.75]])} m={body} />
      <P g={g.cone(0.2, 0.25)} m={acc} p={[0, 0.65, 0]} />
      <P g={g.cyl(0.1, 0.1, 0.04)} m={m("#4cc9f0", "gloss")} p={[0, 0.15, 0.25]} r={[PI / 2, 0, 0]} />
      <P g={g.torus(0.1, 0.025)} m={acc} p={[0, 0.15, 0.26]} />
      {[0, 1, 2].map((i) => (
        <group key={i} rotation={[0, (i * PI * 2) / 3, 0]}>
          <P g={g.rbox(0.05, 0.35, 0.25, 0.02)} m={acc} p={[0, -0.45, 0.28]} />
        </group>
      ))}
      <P g={g.cone(0.14, 0.45)} m={m("#ffb703", "glow")} p={[0, -0.75 - 0.2 * fl, 0]} r={[PI, 0, 0]} s={[1, fl, 1]} shadow={false} />
      <P g={g.cone(0.08, 0.3)} m={m("#fff3b0", "glow")} p={[0, -0.7 - 0.12 * fl, 0]} r={[PI, 0, 0]} s={[1, fl, 1]} shadow={false} />
    </group>
  );
};

export const PhoneBig: PropFC = ({ o }) => {
  const { g, m } = useKit("icon");
  const apps = ["#ef476f", "#ffd166", "#06d6a0", "#4cc9f0", "#7b61ff", "#ff8fab"];
  return (
    <group>
      <P g={g.rbox(0.7, 1.35, 0.08, 0.09)} m={m(col(o, 0, "#2f3442"))} />
      <P g={g.plane(0.6, 1.18)} m={m(col(o, 1, "#8ecae6"), "basic")} p={[0, 0, 0.045]} shadow={false} />
      {apps.map((c, i) => (
        <P key={c} g={g.rbox(0.13, 0.13, 0.02, 0.03)} m={m(c, "basic")} p={[-0.17 + (i % 3) * 0.17, 0.35 - Math.floor(i / 3) * 0.2, 0.05]} shadow={false} />
      ))}
      <P g={g.rbox(0.48, 0.22, 0.02, 0.04)} m={m("#ffffff", "basic")} p={[0, -0.25, 0.05]} shadow={false} />
    </group>
  );
};

export const Laptop: PropFC = ({ o }) => {
  const { g, m } = useKit("icon");
  return (
    <group>
      <P g={g.rbox(1.2, 0.05, 0.8, 0.03)} m={m(col(o, 0, "#c9ced8"))} />
      <P g={g.box(1.0, 0.01, 0.4)} m={m("#3a3f4b")} p={[0, 0.03, -0.1]} />
      <group position={[0, 0.02, -0.4]} rotation={[-0.25, 0, 0]}>
        <P g={g.rbox(1.2, 0.78, 0.04, 0.03)} m={m(col(o, 0, "#c9ced8"))} p={[0, 0.39, 0]} />
        <P g={g.plane(1.08, 0.66)} m={m(col(o, 1, "#163b5c"), "basic")} p={[0, 0.39, 0.022]} shadow={false} />
        {[0, 1, 2].map((i) => (
          <P key={i} g={g.plane(0.6 - i * 0.15, 0.05)} m={m(["#4cc9f0", "#06d6a0", "#ffd166"][i], "basic")} p={[-0.15, 0.55 - i * 0.12, 0.024]} shadow={false} />
        ))}
      </group>
    </group>
  );
};

export const BookOpen: PropFC = ({ o }) => {
  const { t } = useT();
  const { g, m } = useKit("icon");
  const flip = Math.max(0, Math.sin(t * 0.9)) ** 6;
  return (
    <group rotation={[0.5, 0, 0]}>
      {[-1, 1].map((s) => (
        <group key={s} rotation={[0, 0, -s * 0.15]}>
          <P g={g.rbox(0.62, 0.05, 0.85, 0.02)} m={m(col(o, 0, "#4361ee"))} p={[s * 0.32, -0.02, 0]} />
          <P g={g.rbox(0.58, 0.06, 0.8, 0.02)} m={m("#ffffff")} p={[s * 0.3, 0.03, 0]} />
          {[0, 1, 2].map((i) => (
            <P key={i} g={g.box(0.42, 0.005, 0.03)} m={m("#c9ced8")} p={[s * 0.3, 0.065, -0.2 + i * 0.15]} shadow={false} />
          ))}
        </group>
      ))}
      <group rotation={[0, 0, flip * PI * 0.85]}>
        <P g={g.box(0.56, 0.01, 0.78)} m={m("#f7f3ea")} p={[0.29, 0.07, 0]} />
      </group>
    </group>
  );
};

export const Bottle: PropFC = ({ o }) => {
  const { g, m } = useKit("icon");
  return (
    <group>
      <P g={g.cyl(0.25, 0.25, 0.9)} m={m(col(o, 0, "#4fc3f7"), "glass")} />
      <P g={g.cyl(0.23, 0.23, 0.6)} m={m(col(o, 1, "#1e88e5"), "glass", 0.7)} p={[0, -0.13, 0]} />
      <P g={g.cyl(0.13, 0.22, 0.15)} m={m(col(o, 0, "#4fc3f7"), "glass")} p={[0, 0.52, 0]} />
      <P g={g.cyl(0.14, 0.14, 0.14)} m={m("#ffffff")} p={[0, 0.66, 0]} />
      <P g={g.cyl(0.26, 0.26, 0.25)} m={m("#ffffff", undefined, 0.92)} p={[0, 0.05, 0]} />
    </group>
  );
};

export const Mug: PropFC = ({ o }) => {
  const { t } = useT();
  const { g, m } = useKit("icon");
  const c = m(col(o, 0, "#ff7b54"));
  return (
    <group>
      <P g={g.cyl(0.32, 0.28, 0.6)} m={c} />
      <P g={g.cyl(0.28, 0.28, 0.02)} m={m(col(o, 1, "#6d4c41"))} p={[0, 0.28, 0]} />
      <P g={g.torus(0.17, 0.05)} m={c} p={[0.33, 0, 0]} />
      {[0, 1, 2].map((i) => {
        const u = (t * 0.5 + i / 3) % 1;
        return (
          <P key={i} g={g.sphere(0.09)} m={m("#ffffff", "basic", 0.6 * (1 - u))} p={[Math.sin(u * 6 + i) * 0.08, 0.4 + u * 0.8, 0]} s={0.6 + u} shadow={false} />
        );
      })}
    </group>
  );
};

export const Bowl: PropFC = ({ o }) => {
  const { g, m } = useKit("icon");
  const food = o.colors ?? ["#06d6a0", "#ffd166", "#ef476f", "#ff9f1c"];
  return (
    <group>
      <P g={g.lathe("bowl", [[0, 0], [0.3, 0.02], [0.5, 0.2], [0.58, 0.42], [0.54, 0.42], [0.46, 0.22], [0, 0.08]])} m={m(col(o, 0, "#ffffff"))} />
      {Array.from({ length: 9 }).map((_, i) => (
        <P key={i} g={g.sphere(0.1 + random(`bw${i}`) * 0.05, 12, 10)} m={m(food[i % food.length])} p={[Math.cos(i * 2.4) * 0.26 * (i % 3 ? 1 : 0.3), 0.38, Math.sin(i * 2.4) * 0.26 * (i % 3 ? 1 : 0.3)]} />
      ))}
    </group>
  );
};

export const Carrot: PropFC = ({ o }) => {
  const { g, m } = useKit("icon");
  return (
    <group rotation={[0, 0, 0.5]}>
      <P g={g.cone(0.16, 0.8)} m={m(col(o, 0, "#ff9f1c"))} r={[PI, 0, 0]} />
      {[-1, 0, 1].map((i) => (
        <P key={i} g={g.capsule(0.04, 0.25)} m={m("#52b788")} p={[i * 0.05, 0.5, 0]} r={[0, 0, i * 0.35]} />
      ))}
    </group>
  );
};

export const Bread: PropFC = ({ o }) => {
  const { g, m } = useKit("icon");
  return (
    <group>
      <P g={g.capsule(0.28, 0.55)} m={m(col(o, 0, "#e0a45e"))} r={[0, 0, PI / 2]} s={[1, 1, 0.8]} />
      {[-0.2, 0, 0.2].map((x) => (
        <P key={x} g={g.capsule(0.03, 0.2)} m={m("#f6d7a7")} p={[x, 0.25, 0]} r={[0.9, 0, 0.3]} />
      ))}
    </group>
  );
};

export const Dna: PropFC = ({ o }) => {
  const { t } = useT();
  const { g, m } = useKit("icon");
  const a = m(col(o, 0, "#4cc9f0"));
  const b = m(col(o, 1, "#ef476f"));
  const rung = m("#ffffff");
  return (
    <group rotation={[0, t * 0.8, 0]}>
      {Array.from({ length: 12 }).map((_, i) => {
        const y = -0.9 + i * 0.16;
        const ang = i * 0.55;
        return (
          <group key={i} position={[0, y, 0]} rotation={[0, ang, 0]}>
            <P g={g.sphere(0.07, 12, 10)} m={a} p={[0.3, 0, 0]} />
            <P g={g.sphere(0.07, 12, 10)} m={b} p={[-0.3, 0, 0]} />
            <P g={g.cyl(0.02, 0.02, 0.6, 6)} m={rung} r={[0, 0, PI / 2]} />
          </group>
        );
      })}
    </group>
  );
};

export const Atom: PropFC = ({ o }) => {
  const { t } = useT();
  const { g, m } = useKit("icon");
  return (
    <group>
      {[0, 1, 2, 3, 4].map((i) => (
        <P key={i} g={g.sphere(0.11)} m={m(i % 2 ? col(o, 0, "#ef476f") : col(o, 1, "#4cc9f0"))} p={[Math.cos(i * 1.3) * 0.08, Math.sin(i * 2.1) * 0.08, Math.sin(i * 1.3) * 0.08]} />
      ))}
      {[0, 1, 2].map((i) => (
        <group key={i} rotation={[PI / 2 + i * 0.6, i * 1.05, 0]}>
          <P g={g.torus(0.6, 0.015)} m={m("#9aa3ad")} shadow={false} />
          <P g={g.sphere(0.06)} m={m(col(o, 2, "#ffd166"), "glow")} p={[Math.cos(t * 2.5 + i * 2) * 0.6, Math.sin(t * 2.5 + i * 2) * 0.6, 0]} />
        </group>
      ))}
    </group>
  );
};

export const Speech: PropFC = ({ o }) => {
  const { g, m } = useKit("icon");
  const v = o.variant ?? "heart";
  return (
    <group>
      <P g={g.rbox(0.95, 0.75, 0.18, 0.18)} m={m(col(o, 0, "#ffffff"))} />
      <P g={g.cone(0.12, 0.22, 4)} m={m(col(o, 0, "#ffffff"))} p={[-0.25, -0.45, 0]} r={[0, 0, PI * 0.85]} />
      {v === "heart" ? <P g={g.heart()} m={m(col(o, 1, "#ef476f"))} p={[0, 0.02, 0.13]} s={0.48} /> : null}
      {v === "dots"
        ? [-1, 0, 1].map((i) => <P key={i} g={g.sphere(0.07)} m={m(col(o, 1, "#5d6273"))} p={[i * 0.22, 0, 0.12]} />)
        : null}
      {v === "bulb" ? (
        <group position={[0, 0.03, 0.12]} scale={0.45}>
          <P g={g.sphere(0.3)} m={m("#ffe066", "glow")} p={[0, 0.1, 0]} />
          <P g={g.cyl(0.15, 0.13, 0.24, 16)} m={m("#9aa3ad")} p={[0, -0.25, 0]} />
        </group>
      ) : null}
    </group>
  );
};

export const ArrowUp: PropFC = ({ o }) => {
  const { g, m } = useKit("icon");
  const c = m(col(o, 0, "#06d6a0"));
  return (
    <group rotation={[0, 0, -0.5]}>
      <P g={g.rbox(0.2, 0.8, 0.2, 0.05)} m={c} p={[0, -0.15, 0]} />
      <P g={g.cone(0.32, 0.4, 4)} m={c} p={[0, 0.42, 0]} r={[0, PI / 4, 0]} />
    </group>
  );
};

export const Battery: PropFC = ({ o }) => {
  const { t } = useT();
  const { g, m } = useKit("icon");
  const target = o.value ?? 1;
  const start = o.anim.find((a) => a.type === "pop" || a.type === "rise")?.at ?? 0;
  const v = interpolate(t, [start + 0.2, start + 1.6], [0.05, target], clampOpt);
  const fill = v > 0.6 ? "#06d6a0" : v > 0.3 ? "#ffd166" : "#ef476f";
  return (
    <group>
      <P g={g.rbox(0.55, 1.0, 0.3, 0.08)} m={m(col(o, 0, "#3a3f4b"), "glass", 0.5)} shadow={false} />
      <P g={g.rbox(0.2, 0.1, 0.2, 0.03)} m={m("#3a3f4b")} p={[0, 0.55, 0]} />
      <P g={g.rbox(0.42, 0.86, 0.2, 0.05)} m={m(fill, "glow")} p={[0, -0.43 + (0.86 * v) / 2, 0]} s={[1, Math.max(0.02, v), 1]} />
    </group>
  );
};

export const Zzz: PropFC = ({ o }) => {
  const { t } = useT();
  const { g, m } = useKit("icon");
  return (
    <group>
      {[0, 1, 2].map((i) => {
        const u = (t * 0.35 + i / 3) % 1;
        return (
          <P
            key={i}
            g={g.sphere(0.12)}
            m={m(col(o, 0, "#c8d3ff"), "basic", Math.sin(u * PI) * 0.9)}
            p={[u * 0.5 + Math.sin(u * 8) * 0.06, u * 1.2, 0]}
            s={0.5 + u * 0.8}
            shadow={false}
          />
        );
      })}
    </group>
  );
};

export const Cigarette: PropFC = ({ o }) => {
  const { t } = useT();
  const { g, m } = useKit("icon");
  const ph = random(`${o.id ?? "cig"}smoke`) * 3;
  return (
    <group rotation={[0, 0, 0.12]}>
      <group rotation={[0, 0, PI / 2]}>
        <P g={g.cyl(0.11, 0.11, 1.05, 18)} m={m(col(o, 0, "#f4f1ea"))} p={[0, 0.18, 0]} />
        <P g={g.cyl(0.115, 0.115, 0.4, 18)} m={m(col(o, 1, "#d98a3d"))} p={[0, -0.52, 0]} />
        <P g={g.cyl(0.116, 0.116, 0.03, 18)} m={m("#f6d58e")} p={[0, -0.3, 0]} />
        <P g={g.cyl(0.108, 0.1, 0.09, 18)} m={m("#4a4a4a")} p={[0, 0.74, 0]} />
        <P g={g.sphere(0.085, 12, 10)} m={m("#ff5a1f", "glow")} p={[0, 0.79, 0]} s={[1, 0.45, 1]} />
      </group>
      {[0, 1, 2].map((i) => (
        <group key={i} position={[-0.82, 0.05, 0]}>
          <SmokePuffs u={(t * 0.32 + i / 3 + ph) % 1} n={2} color={col(o, 2, "#bfc3cb")} />
        </group>
      ))}
    </group>
  );
};

/** paru-paru; value 0 = sehat merah muda … 1 = kotor kelabu. Bernapas pelan. */
export const Lungs: PropFC = ({ o }) => {
  const { t } = useT();
  const { g, m } = useKit("icon");
  const v = Math.round(Math.min(1, Math.max(0, o.value ?? 0)) * 4) / 4;
  const tones = ["#ff8fa3", "#e07f8c", "#b07379", "#86696d", "#6a5d60"];
  const lobe = m(col(o, 0, tones[v * 4]));
  const spot = m("#2f2a2c");
  const air = m(col(o, 1, "#f6e4e7"));
  const ring = m("#e2c6cb");
  const br = 1 + Math.sin(t * 1.8) * (0.05 - v * 0.03);
  const spots = Array.from({ length: Math.round(v * 10) });
  return (
    <group>
      {/* trakea bercincin + dua bronkus */}
      <P g={g.capsule(0.075, 0.5)} m={air} p={[0, 0.88, 0]} />
      {[0.68, 0.82, 0.96, 1.1].map((y) => (
        <P key={y} g={g.torus(0.08, 0.02)} m={ring} p={[0, y, 0]} r={[PI / 2, 0, 0]} shadow={false} />
      ))}
      {[-1, 1].map((s) => (
        <group key={s}>
          <P g={g.capsule(0.055, 0.3)} m={air} p={[s * 0.17, 0.5, 0]} r={[0, 0, s * 0.95]} />
          <group position={[s * 0.42, 0.02, 0]} scale={[br, br, br]}>
            <P g={g.sphere(0.36)} m={lobe} s={[0.8, 1.32, 0.66]} r={[0, 0, -s * 0.18]} />
            <P g={g.sphere(0.3)} m={lobe} p={[s * 0.06, -0.3, 0]} s={[1.05, 0.72, 0.8]} />
            <P g={g.sphere(0.07, 12, 10)} m={m("#ffffff", "gloss", 0.45)} p={[s * 0.1, 0.2, 0.21]} s={[1, 1.7, 0.4]} shadow={false} />
            {spots.map((_, i) => (
              <P
                key={i}
                g={g.sphere(0.045, 10, 8)}
                m={spot}
                p={[(random(`ls${s}${i}`) - 0.5) * 0.34, (random(`ly${s}${i}`) - 0.5) * 0.75, 0.22]}
                s={[1, 1, 0.4]}
                shadow={false}
              />
            ))}
          </group>
        </group>
      ))}
    </group>
  );
};

/** rambu dilarang merokok: cincin merah + garis miring + rokok di dalam */
export const NoSmoking: PropFC = ({ o }) => {
  const { g, m } = useKit("icon");
  const red = m(col(o, 0, "#e63946"));
  return (
    <group>
      <P g={g.circle(0.62)} m={m("#ffffff", "basic", 0.92)} p={[0, 0, -0.04]} shadow={false} />
      <group scale={0.62} position={[0.05, 0, 0]}>
        <P g={g.cyl(0.11, 0.11, 1.05, 18)} m={m("#f4f1ea")} p={[0.18, 0, 0]} r={[0, 0, PI / 2]} />
        <P g={g.cyl(0.115, 0.115, 0.4, 18)} m={m("#d98a3d")} p={[-0.52, 0, 0]} r={[0, 0, PI / 2]} />
        <P g={g.sphere(0.085, 12, 10)} m={m("#ff5a1f", "glow")} p={[0.74, 0, 0]} s={[0.45, 1, 1]} />
      </group>
      <P g={g.torus(0.66, 0.09)} m={red} />
      <P g={g.rbox(1.32, 0.16, 0.16, 0.05)} m={red} r={[0, 0, -PI / 4]} p={[0, 0, 0.04]} />
    </group>
  );
};

export const ICON_PROPS = {
  cigarette: Cigarette,
  lungs: Lungs,
  noSmoking: NoSmoking,
  heart: Heart,
  drop: Drop,
  apple: Apple,
  bulb: Bulb,
  brain: Brain,
  coins: Coins,
  moneyBag: MoneyBag,
  barChart: BarChart,
  pieChart: PieChart,
  globe: Globe,
  hourglass: Hourglass,
  clockIcon: ClockIcon,
  magnifier: Magnifier,
  gear: Gear,
  check: Check,
  cross: Cross,
  questionOrb: QuestionOrb,
  pill: Pill,
  star: Star,
  bolt: Bolt,
  shield: Shield,
  rocket: Rocket,
  phoneBig: PhoneBig,
  laptop: Laptop,
  bookOpen: BookOpen,
  bottle: Bottle,
  mug: Mug,
  bowl: Bowl,
  carrot: Carrot,
  bread: Bread,
  dna: Dna,
  atom: Atom,
  speech: Speech,
  arrowUp: ArrowUp,
  battery: Battery,
  zzz: Zzz,
} satisfies Record<string, PropFC>;
