/**
 * Narasi + musik (di-duck saat narasi) + SFX otomatis (whoosh di whip-pan, transit di potongan sinematik, pop saat objek muncul).
 * Ducking dihitung di sini (bukan di file musik) agar berlaku juga untuk musik milik pengguna.
 */
import { Audio } from "@remotion/media";
import React, { useMemo } from "react";
import { Sequence, interpolate, staticFile, useVideoConfig } from "remotion";
import type { SfxName } from "../scene/catalog.ts";
import type { CaptionWord, Manifest, ProjectSpec } from "../scene/schema.ts";
import type { ResolvedProject } from "../scene/timing.ts";
import { WHIP_SEC } from "../three/CameraRig.tsx";

type Interval = [number, number];

/** Gabungkan kata menjadi blok bicara (jeda < 0.6 dtk dianggap satu blok). */
export const speechIntervals = (captions: CaptionWord[]): Interval[] => {
  const out: Interval[] = [];
  for (const c of captions) {
    const s = c.startMs / 1000;
    const e = c.endMs / 1000;
    const last = out[out.length - 1];
    if (last && s - last[1] < 0.6) last[1] = Math.max(last[1], e);
    else out.push([s, e]);
  }
  return out;
};

const ATTACK = 0.25;
const RELEASE = 0.7;
export const duckEnvelope = (iv: Interval[], t: number) => {
  let env = 0;
  for (const [s, e] of iv) {
    if (t < s - ATTACK) break;
    if (t <= e) env = Math.max(env, Math.min(1, (t - (s - ATTACK)) / ATTACK));
    else env = Math.max(env, Math.max(0, 1 - (t - e) / RELEASE));
  }
  return env;
};

export type SfxEvent = { frame: number; name: SfxName; volume: number };

export const collectSfx = (resolved: ResolvedProject, fps: number): SfxEvent[] => {
  const ev: SfxEvent[] = [];
  for (const s of resolved.scenes) {
    // potongan adegan sinematik: desis transisi tepat saat potong-zoom
    // transisi modern punya SFX sendiri dari pustaka (AinemoVideo → SfxTransisi), jadi "transit" tidak diputar dobel
    if (s.spec.cinematic && s.from > 0 && !s.modernIn) ev.push({ frame: Math.max(0, s.from - 2), name: s.matchIn ? "swoosh" : "transit", volume: s.matchIn ? 0.35 : 0.55 });
    if (s.whipOut) ev.push({ frame: s.from + s.durationInFrames - Math.round(WHIP_SEC * fps) - 2, name: "whoosh", volume: 0.9 });
    for (const o of s.spec.foreground) {
      for (const a of o.anim) {
        if (a.type === "pop" || a.type === "rise") ev.push({ frame: s.from + Math.round((a.at ?? 0) * fps), name: a.type === "pop" ? "pop" : "swoosh", volume: 0.55 });
      }
    }
    for (const x of s.spec.sfx) ev.push({ frame: s.from + Math.round(x.at * fps), name: x.name, volume: x.volume ?? 0.8 });
  }
  // buang SFX yang terlalu rapat (< 0.12 dtk) agar tidak menumpuk
  ev.sort((a, b) => a.frame - b.frame);
  return ev.filter((e, i) => i === 0 || e.frame - ev[i - 1].frame > fps * 0.12 || e.name !== ev[i - 1].name);
};

export const Soundtrack: React.FC<{
  project: ProjectSpec;
  resolved: ResolvedProject;
  captions: CaptionWord[];
  manifest: Manifest | null;
  base: string;
}> = ({ project, resolved, captions, manifest, base }) => {
  const { fps, durationInFrames } = useVideoConfig();
  const a = project.audio;
  const iv = useMemo(() => speechIntervals(captions), [captions]);
  const sfx = useMemo(() => collectSfx(resolved, fps), [resolved, fps]);
  const totalSec = durationInFrames / fps;

  return (
    <>
      {manifest?.hasVoice && manifest.voiceFile ? (
        <Audio name="Narasi" src={staticFile(`${base}/${manifest.voiceFile}`)} volume={a.voiceVolume} />
      ) : null}
      {manifest?.musicFile ? (
        <Audio
          name="Musik"
          src={staticFile(`${base}/${manifest.musicFile}`)}
          loop
          volume={(f) => {
            const t = f / fps;
            // loop: musik langsung penuh di detik 0 dan hanya turun singkat di akhir → sambungan ulang tidak terasa
            const fade = interpolate(t, project.loop ? [0, 0.02, totalSec - 0.45, totalSec] : [0, 1.2, totalSec - 2.5, totalSec], [0, 1, 1, project.loop ? 0.25 : 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
            const env = duckEnvelope(iv, t);
            return fade * (a.musicVolume + (a.duckTo - a.musicVolume) * env);
          }}
        />
      ) : null}
      {(manifest?.sfxAksi ?? []).map((e, i) => (
        <Sequence key={`aksi-${e.id}-${i}`} from={e.frame} durationInFrames={Math.round(fps * 3)} name={`SFX aksi ${e.id}`} layout="none">
          <Audio src={staticFile(e.file)} volume={e.volume * a.sfxVolume} />
        </Sequence>
      ))}
      {sfx.map((e, i) => (
        <Sequence key={`${e.name}-${i}`} from={Math.max(0, e.frame)} durationInFrames={Math.round(fps * 1.5)} name={`SFX ${e.name}`} layout="none">
          <Audio src={staticFile(`sfx/${e.name}.wav`)} volume={e.volume * a.sfxVolume} />
        </Sequence>
      ))}
    </>
  );
};
