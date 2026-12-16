/**
 * Templat adegan sinematik yang bisa dipakai ulang untuk topik apa pun, diatur dari scene.json:
 *   { "cinematic": "stat-hero", "params": { … }, "beats": { "stat": 2.4 } }
 * Untuk visual khusus topik (mis. nikotin mengalir ke otak), buat adegan bespoke di scenes/<topik>.tsx.
 */
import React, { useMemo } from "react";
import { Brain, Cigarette, GlassBody, Heart, Lungs, heartbeat } from "./anatomy.tsx";
import { CompareBars, Ecg, Headline, Hud, Legend, Loop, Stat } from "./labels.tsx";
import { easeOut, ramp } from "./look.ts";
import { Model } from "./model.tsx";
import { Crowd, DotGlobe, Hourglass, MedCross, type PersonItem } from "./props2.tsx";
import { Backdrop, Bokeh, Camera, CineCanvas, Glow, GridWall, useSec, type CamKey } from "./stage.tsx";

export type CineProps = { beats: Record<string, number>; dur: number; params?: Record<string, unknown> };

// ------------------------------------------------------------------ palet (satu rumah warna per video/adegan)
export const PALETTES = {
  blue: { accent: "#6fd3ff", top: "#0b1b38", bottom: "#02040a", glow: "#1b4f86", grid: "#3aa8ff", bokeh: "#8fcfff", hud: "#8fdcff" },
  amber: { accent: "#ffb547", top: "#151a28", bottom: "#030408", glow: "#3a2a14", grid: "#d8a66a", bokeh: "#ffd8a8", hud: "#ffd29a" },
  red: { accent: "#ff3b4f", top: "#2a0610", bottom: "#070103", glow: "#6b0d1e", grid: "#ff4d63", bokeh: "#ff8a96", hud: "#ffb0ba" },
  teal: { accent: "#2fe0c0", top: "#082424", bottom: "#010406", glow: "#0e5a50", grid: "#2fe0c0", bokeh: "#8ff5df", hud: "#8ff5df" },
  violet: { accent: "#a98bff", top: "#140f2e", bottom: "#030208", glow: "#3a2a7a", grid: "#8a72ff", bokeh: "#c6b8ff", hud: "#c6b8ff" },
  // palet studio (2026-12-16): Geografi 3D "angkasa & atlas", Bedah Mekanisme "bengkel teknik" (lihat latar-studio.tsx)
  atlas: { accent: "#e8b84a", top: "#0c2340", bottom: "#061226", glow: "#163a66", grid: "#e8b84a", bokeh: "#bcd7f5", hud: "#e8b84a" },
  bengkel: { accent: "#ff7a1a", top: "#1b2e40", bottom: "#0b1622", glow: "#24435e", grid: "#2a4258", bokeh: "#8fb3cc", hud: "#8fb3cc" },
} as const;
export type PaletteName = keyof typeof PALETTES;
const pal = (p: Record<string, unknown> | undefined) => PALETTES[(p?.palette as PaletteName) ?? "blue"] ?? PALETTES.blue;

const str = (p: Record<string, unknown> | undefined, k: string, d = "") => (typeof p?.[k] === "string" ? (p[k] as string) : d);
const num = (p: Record<string, unknown> | undefined, k: string, d = 0) => (typeof p?.[k] === "number" ? (p[k] as number) : d);
const b = (beats: Record<string, number>, k: string, d: number) => beats[k] ?? d;

export const HEROES = ["heart", "lungs", "brain", "globe", "hourglass", "cross", "body", "cigarette"] as const;
export type HeroName = (typeof HEROES)[number];

/** objek pahlawan 3D di tengah adegan (ukuran dinormalkan ≈ 2 unit tinggi) */
export const Hero: React.FC<{ name: HeroName; t: number; color: string; level?: number }> = ({ name, t, color, level = 0 }) => {
  switch (name) {
    case "heart":
      return (
        <group scale={0.7} position={[0, -0.3, 0]}>
          <Heart beat={heartbeat(t, 0.85)} />
        </group>
      );
    case "lungs":
      return (
        <group scale={0.9}>
          <Lungs breath={0.5 + 0.5 * Math.sin(t * 1.4)} tar={level} />
        </group>
      );
    case "brain":
      return (
        <group scale={0.62} rotation={[0, -1.15, 0]}>
          <Brain glow={level * 0.4} />
        </group>
      );
    case "globe":
      return <DotGlobe radius={0.72} spin={t * 0.22} deaths={level} time={t} />;
    case "hourglass":
      return (
        <group scale={0.4} rotation={[0, t * 0.3, 0]}>
          <Hourglass time={t} flow={1} level={0.3 + 0.4 * level} />
        </group>
      );
    case "cross":
      return (
        <group scale={0.5} rotation={[0.1, Math.sin(t * 0.6) * 0.5, 0]}>
          <MedCross color={color} />
        </group>
      );
    case "body":
      return (
        <group scale={0.55} position={[0, -0.4, 0]}>
          <GlassBody time={t} color={color} />
          <group position={[0, 1.78, -0.02]} scale={0.36}>
            <Brain />
          </group>
          <group position={[0, 0.28, 0]} scale={0.42}>
            <Lungs breath={0.5 + 0.5 * Math.sin(t * 1.4)} tar={level} />
          </group>
          <group position={[0.07, 0.12, 0.15]} scale={0.21}>
            <Heart beat={heartbeat(t, 0.9)} />
          </group>
        </group>
      );
    case "cigarette":
      return (
        <group rotation={[0, 0, 1.05]} scale={0.8}>
          <Cigarette time={t} />
        </group>
      );
  }
};

/** kamera generik: 3/4 kiri → mengorbit → dorong masuk sedikit; selalu bergerak */
const orbitShots = (dur: number, dist = 6.2, y = 0.1): CamKey[][] => [
  [
    { t: 0, pos: [dist * 0.45, y + 0.9, dist * 0.95], look: [0, y, 0], fov: 32 },
    { t: dur * 0.55, pos: [-dist * 0.3, y + 0.6, dist * 0.98], look: [0, y, 0], fov: 32 },
    { t: dur, pos: [-dist * 0.12, y + 0.5, dist * 0.8], look: [0, y, 0], fov: 31 },
  ],
];

const Stage: React.FC<{ p: ReturnType<typeof pal>; children: React.ReactNode; overlay: React.ReactNode; shots: CamKey[][] }> = ({ p, children, overlay, shots }) => (
  <CineCanvas
    bg={p.bottom}
    overlay={
      <>
        <Hud opacity={0.4} color={p.hud} />
        {overlay}
      </>
    }
  >
    <Camera shots={shots} />
    <ambientLight intensity={0.4} />
    <directionalLight position={[3, 4, 5]} intensity={2.2} color="#fff4e8" />
    <directionalLight position={[-4, 2, -5]} intensity={1.6} color={p.accent} />
    <Backdrop top={p.top} bottom={p.bottom} glow={p.glow} />
    <GridWall at={[0, 0.3, -3]} color={p.grid} />
    <Bokeh color={p.bokeh} radius={7} alpha={0.4} count={420} size={0.11} />
    {children}
  </CineCanvas>
);

// =====================================================================================================
// stat-hero: angka besar dihitung naik di atas objek 3D. params: hero, value, from, decimals, prefix, suffix,
// kicker, label, headline, accent, palette, level(0..1 efek objek). beats: headline, stat
// =====================================================================================================
export const StatHero: React.FC<CineProps> = ({ beats, dur, params }) => {
  const t = useSec();
  const p = pal(params);
  const statAt = b(beats, "stat", dur * 0.35);
  const headline = str(params, "headline");
  const hero = (str(params, "hero", "heart") as HeroName) ?? "heart";
  const shots = useMemo(() => orbitShots(dur), [dur]);
  return (
    <Stage
      p={p}
      shots={shots}
      overlay={
        <>
          {headline ? <Headline at={b(beats, "headline", 0.1)} until={statAt - 0.05} text={headline} accent={str(params, "accent") || undefined} color={p.accent} /> : null}
          <Stat
            at={statAt}
            until={dur + 1}
            value={num(params, "value")}
            from={num(params, "from")}
            decimals={num(params, "decimals")}
            prefix={str(params, "prefix")}
            suffix={str(params, "suffix")}
            kicker={str(params, "kicker") || undefined}
            label={str(params, "label")}
            color={p.accent}
            size={num(params, "size", 180)}
            count={num(params, "count", 1.0)}
          />
        </>
      }
    >
      <Hero name={hero} t={t} color={p.accent} level={num(params, "level") * ramp(t, statAt, statAt + 1.2)} />
      <Glow at={[0, 0, -1]} size={4} color={p.accent} opacity={0.15} />
    </Stage>
  );
};

// =====================================================================================================
// crowd-ratio: N ikon orang, sebagian disorot = proporsi data. params: total, highlight, cols, unit,
// value/decimals/suffix/kicker/label (angka), headline, palette. beats: stat (saat sorotan & angka muncul)
// =====================================================================================================
export const CrowdRatio: React.FC<CineProps> = ({ beats, dur, params }) => {
  const t = useSec();
  const p = pal(params);
  const total = Math.max(1, Math.round(num(params, "total", 10)));
  const hiN = Math.round(num(params, "highlight", 1));
  const cols = Math.max(1, Math.round(num(params, "cols", Math.min(10, total))));
  const rows = Math.ceil(total / cols);
  const statAt = b(beats, "stat", dur * 0.35);
  const hiSet = useMemo(() => new Set(Array.from({ length: hiN }, (_, k) => Math.floor((k + 0.5) * (total / Math.max(1, hiN))))), [hiN, total]);
  const order = useMemo(() => [...hiSet], [hiSet]);
  const gap = 0.44;
  const items: PersonItem[] = Array.from({ length: total }, (_, i) => {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const appear = ramp(t, 0.05 + r * 0.04, 0.4 + r * 0.04, easeOut);
    const k = order.indexOf(i);
    return { p: [(c - (cols - 1) / 2) * gap, 0, -r * 0.5], s: 0.42 * appear, hi: k >= 0 ? ramp(t, statAt + k * 0.04, statAt + k * 0.04 + 0.3, easeOut) : 0 };
  });
  const depth = rows * 0.5;
  const width = cols * gap;
  const d = Math.max(4.4, width * 2.1, depth * 1.1);
  const shots: CamKey[][] = useMemo(
    () => [
      [
        { t: 0, pos: [0.4, d * 0.95, d * 0.9 - depth / 2], look: [0, 0, -depth / 2], fov: 34 },
        { t: dur * 0.6, pos: [-1.0, d * 0.7, d * 0.75 - depth / 2], look: [0, 0.1, -depth / 2], fov: 34 },
        { t: dur, pos: [0.9, d * 0.5, d * 0.65 - depth / 2], look: [0, 0.2, -depth / 2], fov: 33 },
      ],
    ],
    [d, depth, dur],
  );
  const unit = str(params, "unit");
  const headline = str(params, "headline");
  return (
    <CineCanvas
      bg={p.bottom}
      overlay={
        <>
          <Hud opacity={0.4} color={p.hud} />
          {headline ? <Headline at={b(beats, "headline", 0.1)} until={statAt - 0.05} text={headline} accent={str(params, "accent") || undefined} color={p.accent} /> : null}
          <Stat
            at={statAt}
            until={dur + 1}
            value={num(params, "value", hiN)}
            decimals={num(params, "decimals")}
            prefix={str(params, "prefix")}
            suffix={str(params, "suffix")}
            kicker={str(params, "kicker") || undefined}
            label={str(params, "label")}
            color={p.accent}
            size={num(params, "size", 170)}
            count={0.6}
          />
          {unit ? <Legend at={statAt + 0.5} until={dur + 1} items={[{ color: "#5b6478", text: unit }, { color: p.accent, text: str(params, "hiLabel", "disorot") }]} y={545} /> : null}
        </>
      }
    >
      <Camera shots={shots} />
      <ambientLight intensity={0.45} />
      <directionalLight position={[3, 4, 5]} intensity={2.2} color="#fff4e8" />
      <directionalLight position={[-4, 2, -5]} intensity={1.6} color={p.accent} />
      <Backdrop top={p.top} bottom={p.bottom} glow={p.glow} />
      <GridWall at={[0, -0.01, -depth / 2]} rot={[-Math.PI / 2, 0, 0]} color={p.grid} size={Math.max(9, width * 2.5)} />
      <Bokeh color={p.bokeh} radius={7} alpha={0.3} count={300} center={[0, 1, -depth / 2]} />
      <Crowd items={items} base="#4f586b" hiColor={p.accent} />
    </CineCanvas>
  );
};

// =====================================================================================================
// compare-bars: dua batang perbandingan + objek 3D kecil di atasnya. params: rows [{label,color?}], gap (0..1),
// gapLabel, hero, value/prefix/suffix/kicker/label (angka), palette. beats: bars, stat
// =====================================================================================================
export const CompareTemplate: React.FC<CineProps> = ({ beats, dur, params }) => {
  const t = useSec();
  const p = pal(params);
  const rows = (Array.isArray(params?.rows) ? (params.rows as { label: string; color?: string }[]) : [{ label: "A" }, { label: "B" }]).map((r, i) => ({
    label: r.label,
    color: r.color ?? (i === 0 ? PALETTES.teal.accent : PALETTES.amber.accent),
  }));
  const statAt = b(beats, "stat", dur * 0.6);
  const shots: CamKey[][] = useMemo(
    () => [
      [
        { t: 0, pos: [1.4, 0.3, 4.4], look: [0, -0.08, 0], fov: 32 },
        { t: dur, pos: [-1.2, 0.5, 4.6], look: [0, -0.08, 0], fov: 32 },
      ],
    ],
    [dur],
  );
  const hero = str(params, "hero", "hourglass") as HeroName;
  return (
    <Stage
      p={p}
      shots={shots}
      overlay={
        <>
          <CompareBars at={b(beats, "bars", 0.6)} rows={rows} gap={num(params, "gap", 0.15)} gapLabel={str(params, "gapLabel")} gapColor={PALETTES.red.accent} y={930} />
          {str(params, "label") ? (
            <Stat at={statAt} until={dur + 1} value={num(params, "value")} prefix={str(params, "prefix")} suffix={str(params, "suffix")} kicker={str(params, "kicker") || undefined} label={str(params, "label")} color={PALETTES.red.accent} size={170} count={0.5} />
          ) : null}
        </>
      }
    >
      <group position={[0, 0.32, 0]} scale={0.7}>
        <Hero name={hero} t={t} color={p.accent} />
      </group>
    </Stage>
  );
};

// =====================================================================================================
// cycle: siklus melingkar mengelilingi objek 3D. params: nodes [..], hero, headline, accent, palette. beats: loop, headline
// =====================================================================================================
export const CycleTemplate: React.FC<CineProps> = ({ beats, dur, params }) => {
  const t = useSec();
  const p = pal(params);
  const nodes = Array.isArray(params?.nodes) ? (params.nodes as string[]) : ["A", "B", "C"];
  const shots = useMemo(() => orbitShots(dur, 7.2, 0), [dur]);
  const headline = str(params, "headline");
  return (
    <Stage
      p={p}
      shots={shots}
      overlay={
        <>
          <Loop at={b(beats, "loop", 0.4)} until={dur + 1} nodes={nodes} color={p.accent} cy={960} r={345} />
          {headline ? <Headline at={b(beats, "headline", 0.1)} until={dur + 1} text={headline} accent={str(params, "accent") || undefined} color={p.accent} y={330} /> : null}
        </>
      }
    >
      <group scale={0.75}>
        <Hero name={str(params, "hero", "brain") as HeroName} t={t} color={p.accent} />
      </group>
    </Stage>
  );
};

// =====================================================================================================
// hero-headline: kalimat tanpa angka — objek 3D yang dibicarakan + judul singkat (+ EKG opsional).
// params: hero, headline, accent, palette, ecg (bpm). beats: headline
// =====================================================================================================
export const HeroHeadline: React.FC<CineProps> = ({ beats, dur, params }) => {
  const t = useSec();
  const p = pal(params);
  const shots = useMemo(() => orbitShots(dur), [dur]);
  const bpm = num(params, "ecg");
  return (
    <Stage
      p={p}
      shots={shots}
      overlay={
        <>
          <Headline at={b(beats, "headline", 0.15)} until={dur + 1} text={str(params, "headline")} accent={str(params, "accent") || undefined} color={p.accent} />
          {bpm ? <Ecg at={0.3} until={dur + 1} bpm={() => bpm} color={p.accent} y={1250} height={130} /> : null}
        </>
      }
    >
      <Hero name={str(params, "hero", "heart") as HeroName} t={t} color={p.accent} level={num(params, "level")} />
    </Stage>
  );
};

// =====================================================================================================
// model-showcase: model 3D nyata (glTF CC0, `npm run ainemo -- asset <id>`) di panggung studio, kamera mengorbit,
// opsional tampilan meledak (exploded view) — cocok untuk penutup seri "Membedah".
// params: src (wajib, mis. "assets/models/circuit_board/circuit_board.gltf"), size (sisi terpanjang, default 2.2),
// tilt (rad, miring ke kamera), spin (rad/dtk), explodeTo (0..1, default 0.6), headline, accent, palette, dof.
// beats: headline, explode (mulai meledak), assemble (kembali utuh, opsional), xray (cangkang jadi tembus pandang)
// =====================================================================================================
export const ModelShowcase: React.FC<CineProps> = ({ beats, dur, params }) => {
  const t = useSec();
  const p = pal(params);
  const src = str(params, "src");
  if (!src) throw new Error('model-showcase butuh params.src (jalankan "npm run ainemo -- asset <id>")');
  const size = num(params, "size", 2.2);
  const explodeAt = beats.explode;
  const assembleAt = beats.assemble;
  const ex =
    explodeAt === undefined
      ? 0
      : num(params, "explodeTo", 0.6) * ramp(t, explodeAt, explodeAt + 1.6) * (assembleAt === undefined ? 1 : 1 - ramp(t, assembleAt, assembleAt + 1.2));
  const headline = str(params, "headline");
  // sisi terpanjang `size` harus muat di lebar layar vertikal (lebar terlihat ≈ 0,32·jarak); beri ruang ekstra saat meledak
  const room = explodeAt === undefined ? 1 : 1 + 0.6 * num(params, "explodeTo", 0.6);
  const shots = useMemo(() => orbitShots(dur, size * 3.6 * room, 0), [dur, size, room]);
  return (
    <Stage p={p} shots={shots} overlay={headline ? <Headline at={b(beats, "headline", 0.15)} until={dur + 1} text={headline} accent={str(params, "accent") || undefined} color={p.accent} /> : null}>
      <group position={[0, -size * 0.08, 0]} rotation={[num(params, "tilt", 0), t * num(params, "spin", 0.25), 0]}>
        <Model src={src} size={size} anchor="center" explode={ex} xray={beats.xray === undefined ? undefined : ramp(t, beats.xray, beats.xray + 1.2)} xrayColor={p.accent} />
      </group>
      <Glow at={[0, 0, -1.5]} size={size * 2} color={p.accent} opacity={0.12} />
    </Stage>
  );
};
