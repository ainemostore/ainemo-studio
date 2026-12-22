/** Satu adegan = satu ThreeCanvas: langit, cahaya, kamera, BG/MG/FG, atmosfer, efek 2D whip/fade/vignette. */
import { SutradaraProvider } from "../geografi/panggung/sutradara.tsx";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import React, { useLayoutEffect, useMemo } from "react";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  AbsoluteFill,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import * as THREE from "three";
import { LARUT_DTK, type ResolvedScene } from "../scene/timing.ts";
import { Atmosphere } from "./Atmosphere.tsx";
import { CameraRig, buildSegments, whipAt } from "./CameraRig.tsx";
import { StyleProvider } from "./kit.tsx";
import { Layer } from "./props/registry.tsx";
import { fotoDiParams, PramuatFoto } from "../cinematic/kartu-foto.tsx";
import { ORTHO_DISTANCE, STYLE_DEFS } from "./styles.ts";
import { CINEMATIC } from "../cinematic/registry.tsx";

const PI = Math.PI;

const useSkyTexture = (top: string, bottom: string) =>
  useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 4;
    c.height = 512;
    const ctx = c.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D tidak tersedia untuk gradien langit");
    const gr = ctx.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, top);
    gr.addColorStop(1, bottom);
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, 4, 512);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, [top, bottom]);

/** IBL lembut (studio maya) per renderer: pantulan halus & bayangan ambient → tampilan modern, bukan datar */
const envCache = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();
const useLook = () => {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const env = useMemo(() => {
    const hit = envCache.get(gl);
    if (hit) return hit;
    const pm = new THREE.PMREMGenerator(gl);
    const tex = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    envCache.set(gl, tex);
    return tex;
  }, [gl]);
  // renderer & lingkungan diatur sebelum frame pertama dirender (ThreeCanvas memanggil advance di useEffect)
  useLayoutEffect(() => {
    gl.toneMapping = THREE.NeutralToneMapping;
    gl.toneMappingExposure = 1;
    gl.outputColorSpace = THREE.SRGBColorSpace;
    scene.environment = env;
    scene.environmentIntensity = LOOK.env;
  }, [gl, scene, env]);
};

/** kalibrasi cahaya gaya modern (dibagi rata semua gaya; gaya hanya menskalakan) */
export const LOOK = { env: 0.32, hemi: 0.32, sun: 2.9 };

const SceneContent: React.FC<{ scene: ResolvedScene }> = ({ scene }) => {
  useLook();
  const { fps } = useVideoConfig();
  const def = STYLE_DEFS[scene.style];
  const spec = scene.spec;
  const sky = spec.sky ?? def.sky;
  const tex = useSkyTexture(sky.top, sky.bottom);
  const segs = useMemo(() => buildSegments(scene, def, fps), [scene, def, fps]);
  const target = spec.camera.target ?? def.base.target;
  const camD = def.camera === "ortho" ? ORTHO_DISTANCE : def.base.dist;
  const fog = spec.atmosphere.fog;
  const fogArgs: [string, number, number] | null = fog
    ? typeof fog === "object"
      ? [fog.color ?? sky.bottom, camD + fog.near, camD + fog.far]
      : [sky.bottom, camD + def.fog.near, camD + def.fog.far]
    : null;

  return (
    <>
      <primitive attach="background" object={tex} />
      {fogArgs ? <fog attach="fog" args={fogArgs} /> : null}
      <hemisphereLight
        args={["#ffffff", sky.bottom, def.hemi * LOOK.hemi * PI]}
      />
      <directionalLight
        position={[target[0] + 4, target[1] + 9, target[2] + 6]}
        intensity={def.sun * LOOK.sun}
        color={def.sunColor}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-radius={6}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-camera-near={1}
        shadow-camera-far={40}
        shadow-bias={-0.0008}
        shadow-normalBias={0.02}
      />
      <CameraRig scene={scene} segs={segs} />
      {/* set lingkungan otomatis: layar selalu penuh (lihat src/scene/sets.ts) */}
      <Layer name="set-background" objects={scene.dressing.background} />
      <Layer name="set-midground" objects={scene.dressing.midground} />
      <Layer name="set-foreground" objects={scene.dressing.foreground} />
      <Layer name="background" objects={spec.background} />
      <Layer name="midground" objects={spec.midground} />
      <Layer name="foreground" objects={spec.foreground} />
      <Atmosphere
        atm={spec.atmosphere}
        center={[target[0], target[1] + 1.5, target[2]]}
      />
    </>
  );
};

export const SceneCanvas: React.FC<{ scene: ResolvedScene; slug?: string; kategori?: string; renderAman?: boolean }> = ({ scene, slug, kategori, renderAman = false }) => {
  const { fps } = useVideoConfig();
  if (scene.spec.cinematic) {
    const Cine = CINEMATIC[scene.spec.cinematic];
    if (!Cine)
      throw new Error(
        `adegan sinematik "${scene.spec.cinematic}" tidak dikenal (lihat src/cinematic/registry.tsx)`,
      );
    return (
      <CineEntry first={scene.from === 0} match={scene.matchIn || !!scene.modernIn} larut={scene.larutIn || (scene.from === 0 && scene.ekor > 0) ? scene.larutIn : undefined} kilat={scene.visual?.masuk === "kilat"}>
        <SutradaraProvider value={{ rencana: scene.visual, dur: scene.durationInFrames / fps, ekor: scene.ekor / fps, index: scene.index, id: scene.spec.id, mulaiDtk: scene.startSec, slug, kategori, renderAman }}>
          <PramuatFoto paths={fotoDiParams(scene.spec.params, slug)}>
            <Cine
              beats={scene.spec.beats}
              dur={scene.durationInFrames / fps}
              params={scene.spec.params}
              say={scene.spec.say}
            />
          </PramuatFoto>
        </SutradaraProvider>
      </CineEntry>
    );
  }
  return <StyledScene scene={scene} />;
};

/**
 * masuk adegan sinematik: potong-zoom modern — skala 1.07→1, blur 10→0, kilat cahaya tipis (0,3 dtk).
 * Adegan PERTAMA (hook, detik 0) tidak boleh buram: penonton memutuskan menggeser video di detik pertama,
 * jadi frame 0 langsung tajam dengan hentakan zoom cepat (1.12→1 dalam 0,45 dtk, tanpa blur/kilat).
 */
const CineEntry: React.FC<{ children: React.ReactNode; first?: boolean; match?: boolean; larut?: boolean; kilat?: boolean }> = ({ children, first, match, larut, kilat }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  // larut-silang (Geografi): hanya opasitas, TANPA filter/transform CSS pada kanvas 3D (filter → frame hitam di render GPU)
  if (larut) {
    const o = interpolate(frame / fps, [0, LARUT_DTK], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    const e = o * o * (3 - 2 * o);
    if (!kilat) return <AbsoluteFill style={{ opacity: e }}>{children}</AbsoluteFill>;
    // transisi KILAT (Geografi 2026-12-17): sapuan cahaya diagonal melintas layar di atas larut-silang (lapisan CSS terpisah,
    // tanpa filter pada kanvas 3D)
    const k = interpolate(frame / fps, [0, 0.7], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    const pos = -40 + 180 * k;
    return (
      <>
        <AbsoluteFill style={{ opacity: e }}>{children}</AbsoluteFill>
        {k < 1 ? (
          <AbsoluteFill
            style={{
              pointerEvents: "none",
              mixBlendMode: "screen",
              opacity: Math.sin(Math.PI * k) * 0.9,
              background: `linear-gradient(115deg, rgba(255,255,255,0) ${pos - 22}%, rgba(255,214,150,.35) ${pos - 8}%, rgba(255,250,235,.9) ${pos}%, rgba(150,220,255,.35) ${pos + 8}%, rgba(255,255,255,0) ${pos + 22}%)`,
            }}
          />
        ) : null}
      </>
    );
  }
  // larut === false: adegan pertama proyek Geografi — tanpa hentakan zoom (transform CSS di kanvas)
  if (first && larut === false) return <AbsoluteFill>{children}</AbsoluteFill>;
  // match-cut: bentuk di akhir adegan lalu = bentuk di awal adegan ini → sambungan harus mulus, hanya dorongan kecil
  if (match) {
    const m = interpolate(frame / fps, [0, 0.35], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    return <AbsoluteFill style={{ transform: `scale(${1.035 - 0.035 * (1 - Math.pow(1 - m, 3))})` }}>{children}</AbsoluteFill>;
  }
  if (first) {
    const h = interpolate(frame / fps, [0, 0.45], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    const he = 1 - Math.pow(1 - h, 4);
    return <AbsoluteFill style={{ transform: `scale(${1.12 - 0.12 * he})` }}>{children}</AbsoluteFill>;
  }
  const k = interpolate(frame / fps, [0, 0.32], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const e = 1 - Math.pow(1 - k, 3);
  return (
    <AbsoluteFill>
      <AbsoluteFill
        style={{
          transform: `scale(${1.07 - 0.07 * e})`,
          filter: e < 1 ? `blur(${(1 - e) * 10}px)` : undefined,
        }}
      >
        {children}
      </AbsoluteFill>
      {e < 1 ? (
        <AbsoluteFill
          style={{
            background:
              "radial-gradient(ellipse at 50% 40%, rgba(255,255,255,.55), rgba(255,255,255,0) 70%)",
            opacity: (1 - e) * 0.45,
            pointerEvents: "none",
          }}
        />
      ) : null}
    </AbsoluteFill>
  );
};

const StyledScene: React.FC<{ scene: ResolvedScene }> = ({ scene }) => {
  const { width, height, fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const t = frame / fps;
  const dur = scene.durationInFrames / fps;
  const def = STYLE_DEFS[scene.style];
  const sky = scene.spec.sky ?? def.sky;
  const whip = Math.abs(whipAt(scene, t, fps));
  // "fade" = kilatan terang, bukan layar putih: opasitas minimal 0.22 → isi adegan selalu tampak (aturan layar penuh)
  const FADE_MIN = 0.22;
  const fadeIn = scene.fadeIn
    ? interpolate(t, [0, 0.4], [FADE_MIN, 1], { extrapolateRight: "clamp" })
    : 1;
  const fadeOut = scene.fadeOut
    ? interpolate(t, [dur - 0.4, dur], [1, FADE_MIN], {
        extrapolateLeft: "clamp",
      })
    : 1;
  const vignette = scene.spec.atmosphere.vignette ?? 0.28;
  const filterId = `whip-blur-${scene.index}`;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: scene.fadeIn || scene.fadeOut ? "#ffffff" : sky.bottom,
      }}
    >
      <AbsoluteFill
        style={{
          opacity: fadeIn * fadeOut,
          filter: whip > 0.02 ? `url(#${filterId})` : undefined,
        }}
      >
        <ThreeCanvas
          width={width}
          height={height}
          orthographic={def.camera === "ortho"}
          camera={
            def.camera === "ortho"
              ? { near: 0.1, far: 300, position: [10, 10, 10] }
              : { fov: def.fov, near: 0.1, far: 300, position: [0, 5, 15] }
          }
          shadows="soft"
          gl={{ antialias: true, preserveDrawingBuffer: true }}
        >
          <StyleProvider style={scene.style}>
            <SceneContent scene={scene} />
          </StyleProvider>
        </ThreeCanvas>
      </AbsoluteFill>
      <svg width={0} height={0} style={{ position: "absolute" }}>
        <defs>
          <filter id={filterId} x="-10%" y="0" width="120%" height="100%">
            <feGaussianBlur stdDeviation={`${whip * 48} ${whip * 3}`} />
          </filter>
        </defs>
      </svg>
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 85% 70% at 50% 45%, rgba(0,0,0,0) 55%, rgba(10,14,30,${vignette}) 100%)`,
          pointerEvents: "none",
        }}
      />
    </AbsoluteFill>
  );
};
