/** Lapisan atmosfer: fog, partikel, awan melayang, sinar cahaya. Semua dari frame. */
import React from "react";
import { random } from "remotion";
import { EFEK_SALJU_DEBU } from "../cinematic/stage.tsx";
import type { SceneSpec, Vec3 } from "../scene/schema.ts";
import { useT } from "./anim.ts";
import { P, PI, useKit } from "./kit.tsx";
import { Cloud } from "./props/nature.tsx";

type Atm = SceneSpec["atmosphere"];

const Particles: React.FC<{ spec: NonNullable<Atm["particles"]>; center: Vec3 }> = ({ spec, center }) => {
  const { t } = useT();
  const { g, m } = useKit("icon");
  const area: Vec3 = spec.area ?? [12, 9, 8];
  const confetti = ["#ef476f", "#ffd166", "#06d6a0", "#4cc9f0", "#7b61ff"];
  return (
    <group position={center}>
      {Array.from({ length: spec.count }).map((_, i) => {
        const rx = random(`px${i}`) - 0.5;
        const ry = random(`py${i}`);
        const rz = random(`pz${i}`) - 0.5;
        const sp = 0.5 + random(`ps${i}`);
        const ph = random(`pp${i}`) * PI * 2;
        let x = rx * area[0];
        let y = (ry - 0.4) * area[1];
        const z = rz * area[2];
        const H = area[1];
        const wrap = (v: number) => ((((v + H * 0.4) % H) + H) % H) - H * 0.4;
        let s = 1;
        let rot: [number, number, number] = [0, 0, 0];
        switch (spec.type) {
          case "sparkles":
            s = Math.max(0, Math.sin(t * 3 * sp + ph)) * 1.2;
            return <P key={i} g={g.star(0.08, 0.035, 0.02, 4)} m={m(spec.color ?? "#fff7c2", "glow")} p={[x, y, z]} r={[0, 0, t * sp]} s={s} shadow={false} />;
          case "dust":
            if (!EFEK_SALJU_DEBU) return null;
            x += Math.sin(t * 0.3 * sp + ph) * 0.4;
            y += Math.sin(t * 0.25 * sp + ph * 2) * 0.3;
            return <P key={i} g={g.ico(0.035, 0)} m={m(spec.color ?? "#ffffff", "basic", 0.55)} p={[x, y, z]} shadow={false} />;
          case "bubbles":
            y = wrap(y + t * 0.6 * sp);
            x += Math.sin(t * 2 * sp + ph) * 0.08;
            return <P key={i} g={g.sphere(0.07 + sp * 0.04, 12, 10)} m={m(spec.color ?? "#c9f0ff", "glass", 0.45)} p={[x, y, z]} shadow={false} />;
          case "leaves":
            y = wrap(y - t * 0.5 * sp);
            x += Math.sin(t * 1.2 * sp + ph) * 0.35;
            rot = [t * sp + ph, t * 0.7, Math.sin(t * 2 + ph)];
            return <P key={i} g={g.sphere(0.09, 8, 6)} m={m(spec.color ?? (i % 2 ? "#f4a261" : "#7cc46a"))} p={[x, y, z]} r={rot} s={[1, 0.25, 0.6]} shadow={false} />;
          case "snow":
            if (!EFEK_SALJU_DEBU) return null;
            y = wrap(y - t * 0.35 * sp);
            x += Math.sin(t * 0.9 * sp + ph) * 0.25;
            return <P key={i} g={g.ico(0.05, 0)} m={m(spec.color ?? "#ffffff", "basic", 0.9)} p={[x, y, z]} shadow={false} />;
          case "rain":
            y = wrap(y - t * 6 * sp);
            return <P key={i} g={g.cyl(0.008, 0.008, 0.35, 4)} m={m(spec.color ?? "#bcd7f5", "basic", 0.6)} p={[x, y, z]} r={[0, 0, 0.15]} shadow={false} />;
          case "confetti":
            y = wrap(y - t * 0.9 * sp);
            x += Math.sin(t * 1.5 * sp + ph) * 0.3;
            rot = [t * 3 * sp + ph, t * 2 * sp, ph];
            return <P key={i} g={g.box(0.09, 0.14, 0.01)} m={m(spec.color ?? confetti[i % confetti.length], "clay")} p={[x, y, z]} r={rot} shadow={false} />;
          case "smoke": {
            const u = (t * 0.12 * sp + ry) % 1;
            y = (u - 0.4) * H;
            x += Math.sin(t * 0.4 * sp + ph) * 0.5 + u * 0.6;
            return (
              <P key={i} g={g.sphere(0.3, 14, 10)} m={m(spec.color ?? "#b9bdc4", "basic", Math.sin(u * PI) * 0.18)} p={[x, y, z]} s={[0.8 + u * 2.2, 0.6 + u * 1.4, 0.8 + u * 2.2]} shadow={false} />
            );
          }
          case "fireflies":
            x += Math.sin(t * 0.5 * sp + ph) * 0.6;
            y += Math.sin(t * 0.7 * sp + ph * 1.7) * 0.4;
            s = 0.4 + Math.max(0, Math.sin(t * 2.2 * sp + ph)) * 0.9;
            return <P key={i} g={g.sphere(0.05, 10, 8)} m={m(spec.color ?? "#fff3a0", "glow")} p={[x, y, z]} s={s} shadow={false} />;
        }
        return null;
      })}
    </group>
  );
};

const Rays: React.FC = () => {
  const { t } = useT();
  const { g, m } = useKit();
  return (
    <group position={[-4, 9, -4]} rotation={[0, 0.6, -0.5]}>
      {[0, 1, 2, 3].map((i) => (
        <P
          key={i}
          g={g.cone(0.9 + i * 0.3, 16, 12, true)}
          m={m("#fff6d5", "basic", 0.05 + 0.03 * Math.sin(t * 0.6 + i))}
          p={[i * 1.3, -8, 0]}
          r={[0, 0, PI + 0.08 * i]}
          shadow={false}
        />
      ))}
    </group>
  );
};

const DriftClouds: React.FC<{ n: number }> = ({ n }) => {
  const { t } = useT();
  return (
    <group>
      {Array.from({ length: n }).map((_, i) => {
        const x0 = (random(`cl${i}`) - 0.5) * 14;
        const y = 4.6 + random(`cy${i}`) * 3;
        const z = -3 - random(`cz${i}`) * 5;
        const s = 0.6 + random(`cs${i}`) * 0.6;
        const x = ((x0 + t * 0.25 * (0.6 + s) + 9) % 18) - 9;
        return (
          <group key={i} position={[x, y, z]} scale={s}>
            <Cloud o={{ type: "cloud", at: [0, 0, 0], rotY: 0, scale: 1, anim: [] }} />
          </group>
        );
      })}
    </group>
  );
};

export const Atmosphere: React.FC<{ atm: Atm; center: Vec3 }> = ({ atm, center }) => (
  <group name="atmosphere">
    {atm.particles ? <Particles spec={atm.particles} center={center} /> : null}
    {atm.clouds ? <DriftClouds n={atm.clouds} /> : null}
    {atm.rays ? <Rays /> : null}
  </group>
);
