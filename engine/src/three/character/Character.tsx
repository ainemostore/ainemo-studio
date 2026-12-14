/**
 * Karakter prosedural orisinal ainemo (port dari docs/gaya-visual-referensi.html).
 * Sendi: pinggul/lutut/pergelangan kaki, bahu/siku/pergelangan, jari bertekuk.
 * `pose` = aksi tubuh atas; `seat` (angka) = duduk di ketinggian itu.
 */
import React from "react";
import { random } from "remotion";
import { LOOK_PRESETS } from "../../scene/catalog.ts";
import type { ObjectSpec } from "../../scene/schema.ts";
import { isMoving, seedOf, useT } from "../anim.ts";
import { P, PI, useKit } from "../kit.tsx";

type J = [number, number, number];
type ArmPose = {
  sh: J;
  el: J;
  wr: J;
  curl: number;
  thumb?: number;
  point?: boolean;
};
type Rig = {
  arms: [ArmPose, ArmPose]; // [kiri(s=-1), kanan(s=+1)]
  hips: [J, J];
  knees: [J, J];
  head: J;
  bodyY: number;
  bodyRot: J;
  eyesClosed: boolean;
  mouthOpen: number;
  breathe: number;
  /** pose smoke: progres hembusan asap 0..1, -1 = tidak ada */
  exhale: number;
};

// proporsi dewasa modern (kepala ≈ 1:6 tinggi badan), bukan chibi
const HIP_Y = 1.0;
const THIGH = 0.44;
const SHIN = 0.44;
const SHOULDER_Y = 1.5;
const HEAD_Y = 1.83;
/** skala tubuh keseluruhan (tinggi ±2,3 unit); tinggi kursi `seat` dikompensasi agar duduk tetap pas */
const CHAR_SCALE = 1.12;
/** profil torso (radius, tinggi dari pinggul): dada lebih lebar dari pinggang */
const TORSO_PROFILE: [number, number][] = [
  [0.0, 0.0],
  [0.165, 0.0],
  [0.17, 0.1],
  [0.18, 0.25],
  [0.2, 0.4],
  [0.205, 0.46],
  [0.17, 0.53],
  [0.08, 0.57],
  [0.0, 0.575],
];

const resolveLook = (o: ObjectSpec) => {
  if (!o.look) return LOOK_PRESETS.dinda;
  if (typeof o.look === "string") return LOOK_PRESETS[o.look];
  return o.look;
};

// ---------- tangan ----------
const Hand: React.FC<{
  s: number;
  curl: number;
  thumb: number;
  point: boolean;
  skin: string;
}> = ({ s, curl, thumb, point, skin }) => {
  const { g, m } = useKit("char");
  const sk = m(skin);
  return (
    <group>
      <P
        g={g.sphere(0.07, 18, 14)}
        m={sk}
        p={[0, -0.05, 0]}
        s={[0.62, 1.1, 1.05]}
      />
      {[0.036, 0.012, -0.012, -0.036].map((z, i) => {
        const len = i === 3 ? 0.03 : i === 0 ? 0.042 : 0.048;
        const a = point && i === 0 ? 0.05 : curl;
        return (
          <group
            key={i}
            position={[-s * 0.004, -0.105, z]}
            rotation={[0, 0, -s * a]}
          >
            <P g={g.capsule(0.019, 0.035)} m={sk} p={[0, -0.02, 0]} />
            <group position={[0, -0.04, 0]} rotation={[0, 0, -s * a * 1.1]}>
              <P
                g={g.capsule(0.018, len)}
                m={sk}
                p={[0, -len / 2 - 0.004, 0]}
              />
            </group>
          </group>
        );
      })}
      <group
        position={[-s * 0.03, -0.03, 0.055]}
        rotation={[thumb, 0, -s * 0.35]}
      >
        <P g={g.capsule(0.023, 0.045)} m={sk} p={[0, -0.035, 0]} />
      </group>
    </group>
  );
};

// ---------- benda yang dipegang ----------
const HeldPhone: React.FC = () => {
  const { g, m } = useKit("char");
  return (
    <group position={[-0.06, -0.15, 0]}>
      <P g={g.rbox(0.03, 0.38, 0.2, 0.016)} m={m("#2f3442")} />
      <P
        g={g.plane(0.34, 0.17)}
        m={m("#8ecae6", "basic")}
        p={[-0.0155, 0, 0]}
        r={[0, -PI / 2, PI / 2]}
        shadow={false}
      />
      <P
        g={g.plane(0.06, 0.1)}
        m={m("#ef476f", "basic")}
        p={[-0.0157, 0.08, 0]}
        r={[0, -PI / 2, 0]}
        shadow={false}
      />
    </group>
  );
};
const HeldBottle: React.FC = () => {
  const { g, m } = useKit("char");
  return (
    <group position={[-0.075, -0.06, 0]}>
      <P
        g={g.cyl(0.09, 0.09, 0.36)}
        m={m("#4fc3f7", "glass")}
        p={[0, 0.05, 0]}
      />
      <P g={g.cyl(0.06, 0.06, 0.08)} m={m("#ffffff")} p={[0, 0.27, 0]} />
      <P
        g={g.cyl(0.092, 0.092, 0.08)}
        m={m("#ffffff", undefined, 0.9)}
        p={[0, -0.02, 0]}
      />
    </group>
  );
};
const HeldApple: React.FC = () => {
  const { g, m } = useKit("char");
  return (
    <group position={[-0.05, -0.17, 0.05]}>
      <P g={g.sphere(0.1)} m={m("#e63946")} s={[1, 0.92, 1]} />
      <P g={g.cyl(0.008, 0.008, 0.06, 6)} m={m("#6d4c41")} p={[0, 0.11, 0]} />
      <P
        g={g.sphere(0.035)}
        m={m("#52b788")}
        p={[0.03, 0.12, 0]}
        s={[1.4, 0.5, 0.8]}
      />
    </group>
  );
};
const HeldCigarette: React.FC = () => {
  const { g, m } = useKit("char");
  // terjepit di antara jari, mencuat ke depan; ujung bara menyala
  return (
    <group position={[-0.02, -0.15, 0.06]} rotation={[PI / 2, 0, 0]}>
      <P g={g.cyl(0.02, 0.02, 0.2, 10)} m={m("#f4f1ea")} p={[0, -0.06, 0]} />
      <P g={g.cyl(0.021, 0.021, 0.07, 10)} m={m("#d98a3d")} p={[0, 0.07, 0]} />
      <P
        g={g.cyl(0.02, 0.02, 0.02, 10)}
        m={m("#ff5a1f", "glow")}
        p={[0, -0.17, 0]}
      />
    </group>
  );
};
/** gumpalan asap yang naik & membesar; u = progres 0..1 */
export const SmokePuffs: React.FC<{
  u: number;
  n?: number;
  color?: string;
  opacity?: number;
  forward?: number;
}> = ({ u, n = 4, color = "#cfd2d8", opacity = 0.75, forward = 0.25 }) => {
  const { g, m } = useKit("icon");
  return (
    <group>
      {Array.from({ length: n }).map((_, i) => {
        const k = Math.min(1, Math.max(0, u * 1.25 - i * 0.08));
        if (k <= 0 || k >= 1) return null;
        const op = Math.sin(k * PI) * opacity;
        return (
          <P
            key={i}
            g={g.sphere(0.1, 12, 10)}
            m={m(color, "basic", op)}
            p={[
              Math.sin(k * 5 + i * 2.1) * 0.08 * (1 + i * 0.3),
              k * (0.7 + i * 0.12),
              k * forward,
            ]}
            s={0.5 + k * (1.4 + i * 0.25)}
            shadow={false}
          />
        );
      })}
    </group>
  );
};
const HeldBook: React.FC<{ t: number }> = ({ t }) => {
  const { g, m } = useKit("char");
  const flip = Math.max(0, Math.sin(t * 0.9)) ** 8;
  return (
    <group position={[0, 1.22, 0.36]} rotation={[-0.75, 0, 0]} scale={0.8}>
      {[-1, 1].map((s) => (
        <group key={s} rotation={[0, 0, -s * 0.12]}>
          <P
            g={g.rbox(0.3, 0.025, 0.4, 0.01)}
            m={m("#ffffff")}
            p={[s * 0.15, 0.02, 0]}
          />
          <P
            g={g.rbox(0.32, 0.02, 0.42, 0.01)}
            m={m("#4361ee")}
            p={[s * 0.16, -0.005, 0]}
          />
        </group>
      ))}
      <group rotation={[0, 0, flip * PI * 0.9]}>
        <P
          g={g.rbox(0.28, 0.008, 0.38, 0.004)}
          m={m("#f4f1e8")}
          p={[0.14, 0.04, 0]}
        />
      </group>
    </group>
  );
};

// ---------- pose ----------
const computeRig = (o: ObjectSpec, t: number, moving: boolean): Rig => {
  const ph = seedOf(o, 1);
  const pose = o.pose ?? "stand";
  const sitting =
    pose === "sit" ||
    (o.seat !== undefined && pose !== "sleep" && pose !== "walk");
  const idle: ArmPose = {
    sh: [Math.sin(t * 1.1 + ph) * 0.04, 0, 0.1],
    el: [-0.15, 0, 0],
    wr: [0, 0, 0],
    curl: 0.35,
  };
  const mirror = (a: ArmPose, s: number): ArmPose => ({
    ...a,
    sh: [a.sh[0], a.sh[1], s * a.sh[2]],
    el: [a.el[0], a.el[1], s * a.el[2]],
  });

  let L: ArmPose = mirror(idle, -1);
  let R: ArmPose = mirror(idle, 1);
  let head: J = [
    Math.sin(t * 0.7 + ph) * 0.04,
    Math.sin(t * 0.45 + ph) * 0.15,
    Math.sin(t * 0.9 + ph) * 0.03,
  ];
  let bodyY = 0;
  let bodyRot: J = [0, 0, 0];
  let hips: [J, J] = [
    [0, 0, 0],
    [0, 0, 0],
  ];
  let knees: [J, J] = [
    [0, 0, 0],
    [0, 0, 0],
  ];
  let mouthOpen = 0;
  let exhale = -1;
  const breathe = Math.sin(t * 2.2 + ph) * 0.012;

  // kedip: tiap ~3.3 dtk tertutup 0.12 dtk (fase per karakter)
  const cyc = (t + random(`${ph}blink`) * 3.3) % 3.3;
  let eyesClosed = cyc < 0.12;

  if (pose === "walk") {
    const w =
      moving || !o.anim.some((a) => a.type === "move") ? t * PI * 2 * 1.6 : 0;
    const amp = moving || !o.anim.some((a) => a.type === "move") ? 1 : 0;
    hips = [
      [Math.sin(w) * 0.5 * amp, 0, 0],
      [-Math.sin(w) * 0.5 * amp, 0, 0],
    ];
    knees = [
      [Math.max(0, -Math.sin(w)) * 0.7 * amp, 0, 0],
      [Math.max(0, Math.sin(w)) * 0.7 * amp, 0, 0],
    ];
    L = {
      sh: [-Math.sin(w) * 0.45 * amp, 0, -0.08],
      el: [-0.35, 0, 0],
      wr: [0, 0, 0],
      curl: 0.6,
    };
    R = {
      sh: [Math.sin(w) * 0.45 * amp, 0, 0.08],
      el: [-0.35, 0, 0],
      wr: [0, 0, 0],
      curl: 0.6,
    };
    bodyY = Math.abs(Math.cos(w)) * 0.05 * amp;
    head = [0.05, 0, Math.sin(w) * 0.04 * amp];
  }
  if (pose === "wave") {
    R = {
      sh: [-0.2, 0, 2.55],
      el: [0, 0, 0.35 + Math.sin(t * 9) * 0.4],
      wr: [0, 0, 0],
      curl: 0.05,
    };
    head = [0, 0, Math.sin(t * 2) * 0.08];
  }
  if (pose === "point") {
    R = {
      sh: [-1.45, 0, 0.12],
      el: [-0.1, 0, 0],
      wr: [0, -0.3, 0],
      curl: 1.35,
      thumb: -1.1,
      point: true,
    };
    head = [0, 0.15, 0];
    R.sh[0] += Math.sin(t * 2 + ph) * 0.05;
  }
  if (pose === "phone") {
    R = {
      sh: [-0.35, 0, 0.22],
      el: [-1.45, 0, 0],
      wr: [-0.45, 1.2, 0],
      curl: 0.25,
      thumb: -0.55 + Math.sin(t * 3) * 0.25,
    };
    L = {
      sh: [-0.45, 0, -0.04],
      el: [-0.6, 0, 0],
      wr: [0, -0.4, 0],
      curl: 0.7,
    };
    head = [0.3 + Math.sin(t * 1.3) * 0.04, 0.25 + Math.sin(t * 0.8) * 0.12, 0];
  }
  if (pose === "bottle") {
    const c = (t + ph) % 4.5;
    const d =
      c < 0.6 ? c / 0.6 : c < 1.6 ? 1 : c < 2.2 ? 1 - (c - 1.6) / 0.6 : 0;
    const e = d * d * (3 - 2 * d);
    R = {
      sh: [-0.3 - 0.75 * e, 0, 0.12 - 0.18 * e],
      el: [-1.25 - 0.7 * e, 0, 0],
      wr: [0.5 * e, 0, 0],
      curl: 1.25,
    };
    L = {
      sh: [Math.sin(t * 2.2) * 0.2, 0, -0.1],
      el: [-0.25, 0, 0],
      wr: [0, 0, 0],
      curl: 0.35,
    };
    head = [-0.35 * e, 0, 0];
  }
  if (pose === "eat") {
    const c = (t + ph) % 2.6;
    const d =
      c < 0.5 ? c / 0.5 : c < 1.1 ? 1 : c < 1.6 ? 1 - (c - 1.1) / 0.5 : 0;
    const e = d * d * (3 - 2 * d);
    R = {
      sh: [-0.45 - 0.6 * e, 0, 0.12 - 0.3 * e],
      el: [-1.0 - 1.15 * e, 0, 0],
      wr: [0, 0, 0],
      curl: 1.1,
    };
    mouthOpen =
      c > 0.35 && c < 1.0
        ? 1
        : c >= 1.1 && c < 1.9
          ? Math.abs(Math.sin(c * 14)) * 0.5
          : 0;
    head = [0.05, 0, 0];
  }
  if (pose === "smoke") {
    // isap (tangan ke mulut) → turun → hembuskan asap; siklus 4,2 dtk
    const c = (t + ph * 3) % 4.2;
    const d =
      c < 0.6 ? c / 0.6 : c < 1.4 ? 1 : c < 2.0 ? 1 - (c - 1.4) / 0.6 : 0;
    const e = d * d * (3 - 2 * d);
    R = {
      sh: [-0.4 - 0.55 * e, 0, 0.14 - 0.32 * e],
      el: [-1.1 - 1.05 * e, 0, 0],
      wr: [0, 0, 0],
      curl: 0.9,
      thumb: -0.3,
    };
    L = {
      sh: [Math.sin(t * 1.4 + ph) * 0.05, 0, -0.12],
      el: [-0.2, 0, 0],
      wr: [0, 0, 0],
      curl: 0.5,
    };
    head = [0.02, 0.05, 0];
    exhale = c >= 2.0 && c < 3.9 ? (c - 2.0) / 1.9 : -1;
    mouthOpen = exhale >= 0 && exhale < 0.5 ? 0.25 : 0;
  }
  if (pose === "book") {
    L = { sh: [-0.75, 0, 0.3], el: [-1.05, 0, 0], wr: [0, 0, 0], curl: 0.7 };
    R = { sh: [-0.75, 0, -0.3], el: [-1.05, 0, 0], wr: [0, 0, 0], curl: 0.7 };
    head = [0.4, Math.sin(t * 0.5) * 0.08, 0];
  }
  if (pose === "think") {
    R = {
      sh: [-0.85, 0, -0.32],
      el: [-2.15, 0, 0],
      wr: [0.2, 0, 0],
      curl: 0.9,
    };
    L = { sh: [-0.45, 0, 0.35], el: [-1.5, 0, 0], wr: [0, 0, 0], curl: 0.6 };
    head = [-0.12, 0.1, 0.14 + Math.sin(t * 0.8) * 0.04];
  }
  if (pose === "cheer") {
    const j = Math.abs(Math.sin(t * 5.5));
    L = {
      sh: [0, 0, -2.6 - j * 0.2],
      el: [0, 0, -0.25],
      wr: [0, 0, 0],
      curl: 0.1,
    };
    R = {
      sh: [0, 0, 2.6 + j * 0.2],
      el: [0, 0, 0.25],
      wr: [0, 0, 0],
      curl: 0.1,
    };
    bodyY = j * 0.12;
    head = [-0.15, 0, 0];
    mouthOpen = 0.6;
  }
  if (sitting) {
    const seat = (o.seat ?? 0.55) / CHAR_SCALE;
    hips = [
      [-PI / 2, 0, 0.04],
      [-PI / 2, 0, -0.04],
    ];
    knees = [
      [PI / 2, 0, 0],
      [PI / 2, 0, 0],
    ];
    bodyY = seat + 0.08 - HIP_Y;
    if (pose === "sit") {
      L = { sh: [-0.5, 0, -0.08], el: [-0.65, 0, 0], wr: [0, 0, 0], curl: 0.4 };
      R = { sh: [-0.5, 0, 0.08], el: [-0.65, 0, 0], wr: [0, 0, 0], curl: 0.4 };
    }
  }
  if (pose === "sleep") {
    eyesClosed = true;
    L = { sh: [0, 0, -0.18], el: [-0.2, 0, 0], wr: [0, 0, 0], curl: 0.5 };
    R = { sh: [0, 0, 0.18], el: [-0.2, 0, 0], wr: [0, 0, 0], curl: 0.5 };
    head = [0, Math.sin(t * 0.3) * 0.05, 0.15];
    bodyRot = [-PI / 2, 0, 0];
    bodyY = (o.seat ?? 0.6) / CHAR_SCALE + 0.27;
  }
  return {
    arms: [L, R],
    hips,
    knees,
    head,
    bodyY,
    bodyRot,
    eyesClosed,
    mouthOpen,
    breathe,
    exhale,
  };
};

// ---------- rambut ----------
const Hair: React.FC<{ style: string; color: string; accent: string }> = ({
  style,
  color,
  accent,
}) => {
  const { g, m } = useKit("char");
  const hm = m(color);
  if (style === "bald") return null;
  return (
    <group>
      <P
        g={g.cap(0.159, 0.55)}
        m={hm}
        p={[0, 0.028, -0.012]}
        r={[-0.38, 0, 0]}
        s={[0.97, 1.08, 1.02]}
      />
      {style === "bun" ? (
        <P g={g.sphere(0.068, 20, 14)} m={hm} p={[0, 0.15, -0.12]} />
      ) : null}
      {style === "short" ? (
        <P
          g={g.sphere(0.07, 16, 12)}
          m={hm}
          p={[0.035, 0.125, 0.085]}
          s={[1.6, 0.5, 0.95]}
          r={[0.35, 0, -0.2]}
        />
      ) : null}
      {style === "long" ? (
        <>
          <P
            g={g.capsule(0.118, 0.2)}
            m={hm}
            p={[0, -0.12, -0.075]}
            s={[1.18, 1, 0.62]}
          />
          <P
            g={g.sphere(0.07, 16, 12)}
            m={hm}
            p={[-0.035, 0.125, 0.085]}
            s={[1.6, 0.5, 0.95]}
            r={[0.35, 0, 0.2]}
          />
        </>
      ) : null}
      {style === "cap" ? (
        <>
          <P
            g={g.hemi(0.168)}
            m={m(accent)}
            p={[0, 0.035, 0]}
            r={[-0.14, 0, 0]}
            s={[0.98, 0.95, 1.02]}
          />
          <P
            g={g.cyl(0.105, 0.105, 0.014)}
            m={m(accent)}
            p={[0, 0.055, 0.15]}
            s={[1.05, 1, 0.85]}
            r={[0.12, 0, 0]}
          />
        </>
      ) : null}
    </group>
  );
};

// ---------- karakter ----------
export const Character: React.FC<{ o: ObjectSpec }> = ({ o }) => {
  const { t } = useT();
  const { g, m } = useKit("char");
  const look = resolveLook(o);
  const rig = computeRig(o, t, isMoving(o, t));
  const sk = m(look.skin);
  const sh = m(look.shirt);
  const pa = m(look.pants);
  const shoe = m(look.shoe);
  const sole = m(shadeHex(look.shoe, 0.82));
  const featureDark = m("#2a2426");
  const pose = o.pose ?? "stand";
  const sitting = rig.hips[0][0] < -1;
  const seat = (o.seat ?? 0.55) / CHAR_SCALE;
  const shinSpan = sitting ? Math.max(0.12, seat - 0.04) : SHIN;

  const arm = (idx: 0 | 1) => {
    const s = idx === 0 ? -1 : 1;
    const a = rig.arms[idx];
    const held =
      s === 1 && pose === "phone" ? (
        <HeldPhone />
      ) : s === 1 && pose === "bottle" ? (
        <HeldBottle />
      ) : s === 1 && pose === "eat" ? (
        <HeldApple />
      ) : s === 1 && pose === "smoke" ? (
        <HeldCigarette />
      ) : null;
    return (
      <group
        key={idx}
        position={[s * 0.225, SHOULDER_Y - 0.01, 0]}
        rotation={a.sh}
      >
        <P g={g.sphere(0.062, 18, 14)} m={sh} />
        <P g={g.capsule(0.06, 0.2)} m={sh} p={[0, -0.13, 0]} />
        <group position={[0, -0.29, 0]} rotation={a.el}>
          <P g={g.sphere(0.05, 14, 10)} m={sk} />
          <P g={g.capsule(0.048, 0.19)} m={sk} p={[0, -0.13, 0]} />
          <group position={[0, -0.27, 0]} rotation={a.wr}>
            {/* tangan & benda dipegang diskalakan bersama agar genggaman tetap pas */}
            <group scale={0.72}>
              <Hand
                s={s}
                curl={a.curl}
                thumb={a.thumb ?? -0.55}
                point={!!a.point}
                skin={look.skin}
              />
              {held}
            </group>
          </group>
        </group>
      </group>
    );
  };

  const leg = (idx: 0 | 1) => {
    const s = idx === 0 ? -1 : 1;
    return (
      <group key={idx} position={[s * 0.1, HIP_Y, 0]} rotation={rig.hips[idx]}>
        {/* paha meruncing ke lutut; bola lutut sejari-jari betis → sambungan mulus */}
        <P
          g={g.lathe(
            "thigh2",
            // y menaik (syarat LatheGeometry agar normal menghadap keluar): lutut → pinggul
            [
              [0, -0.47],
              [0.07, -0.44],
              [0.075, -0.3],
              [0.088, -0.1],
              [0.082, 0],
              [0, 0.03],
            ],
            24,
          )}
          m={pa}
        />
        <group position={[0, -THIGH, 0]} rotation={rig.knees[idx]}>
          <P g={g.sphere(0.071, 18, 14)} m={pa} />
          <P
            g={g.capsule(0.068, 0.32)}
            m={pa}
            p={[0, -shinSpan / 2, 0]}
            s={[1, shinSpan / SHIN, 1]}
          />
          <group
            position={[0, -shinSpan, 0]}
            rotation={[-rig.hips[idx][0] - rig.knees[idx][0], 0, 0]}
          >
            {/* sneaker lonjong + sol sedikit lebih sempit */}
            <P
              g={g.sphere(0.1, 24, 16)}
              m={shoe}
              p={[0, -0.05, 0.055]}
              s={[0.8, 0.58, 1.55]}
            />
            <P
              g={g.rbox(0.145, 0.028, 0.29, 0.012)}
              m={sole}
              p={[0, -0.098, 0.055]}
            />
          </group>
        </group>
      </group>
    );
  };

  return (
    <group scale={CHAR_SCALE}>
      <group position={[0, rig.bodyY, 0]} rotation={rig.bodyRot}>
        <group position={pose === "sleep" ? [0, -0.95, 0] : [0, 0, 0]}>
          {leg(0)}
          {leg(1)}
          {/* panggul */}
          <P
            g={g.sphere(0.185, 28, 18)}
            m={pa}
            p={[0, HIP_Y + 0.03, 0]}
            s={[1, 0.62, 0.72]}
          />
          {/* torso meruncing, pipih depan-belakang */}
          <group
            position={[0, HIP_Y - 0.01, 0]}
            scale={[
              1 + rig.breathe,
              1 + rig.breathe * 0.6,
              0.7 * (1 + rig.breathe),
            ]}
          >
            <P g={g.lathe("torso-modern", TORSO_PROFILE, 36)} m={sh} />
          </group>
          <P g={g.cyl(0.05, 0.056, 0.16, 16)} m={sk} p={[0, 1.62, 0]} />
          <group position={[0, HEAD_Y, 0]} rotation={rig.head}>
            {/* kepala oval + dagu lebih sempit */}
            <P g={g.sphere(0.15, 32, 24)} m={sk} s={[0.95, 1.1, 1]} />
            <P
              g={g.sphere(0.11, 28, 20)}
              m={sk}
              p={[0, -0.07, 0.022]}
              s={[0.92, 0.82, 0.95]}
            />
            {[-1, 1].map((s) => (
              <P
                key={`ear${s}`}
                g={g.sphere(0.03, 12, 10)}
                m={sk}
                p={[s * 0.142, -0.005, -0.005]}
                s={[0.5, 1, 0.8]}
              />
            ))}
            <P
              g={g.sphere(0.022, 14, 10)}
              m={sk}
              p={[0, -0.025, 0.152]}
              s={[0.8, 1.25, 1]}
            />
            <Hair
              style={look.hairStyle}
              color={look.hair}
              accent={look.pants}
            />
            {/* wajah minimal: mata kecil, alis, garis bibir */}
            {[-1, 1].map((s) => (
              <group key={s}>
                <P
                  g={g.sphere(0.016, 12, 10)}
                  m={featureDark}
                  p={[s * 0.052, 0.022, 0.136]}
                  s={[1, rig.eyesClosed ? 0.15 : 1.15, 0.55]}
                  shadow={false}
                />
                <P
                  g={g.capsule(0.0075, 0.038)}
                  m={m(look.hair)}
                  p={[s * 0.054, 0.066, 0.138]}
                  r={[0, 0, PI / 2 + s * 0.12]}
                  shadow={false}
                />
              </group>
            ))}
            {rig.mouthOpen > 0.05 ? (
              <P
                g={g.sphere(0.024, 14, 10)}
                m={m("#5e2a2c")}
                p={[0, -0.078, 0.132]}
                s={[1, 0.35 + rig.mouthOpen * 0.7, 0.45]}
                shadow={false}
              />
            ) : (
              <P
                g={g.capsule(0.0065, 0.034)}
                m={m(shadeHex(look.skin, 0.62))}
                p={[0, -0.078, 0.134]}
                r={[0, 0, PI / 2]}
                shadow={false}
              />
            )}
          </group>
          {arm(0)}
          {arm(1)}
          {pose === "book" ? <HeldBook t={t} /> : null}
          {rig.exhale >= 0 ? (
            <group position={[0, 1.76, 0.18]}>
              <SmokePuffs
                u={rig.exhale}
                n={3}
                color="#e6e8ec"
                opacity={0.4}
                forward={0.6}
              />
            </group>
          ) : null}
        </group>
      </group>
    </group>
  );
};

const shadeHex = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `#${((c((n >> 16) & 255) << 16) | (c((n >> 8) & 255) << 8) | c(n & 255)).toString(16).padStart(6, "0")}`;
};
