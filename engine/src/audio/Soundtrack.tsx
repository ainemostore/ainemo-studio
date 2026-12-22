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
import { duckEnvelope, speechIntervals } from "./redam.ts";
import { WHIP_SEC } from "../three/CameraRig.tsx";

export { duckEnvelope, speechIntervals };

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
  const sfx = useMemo(() => collectSfx(resolved, fps).filter((e) => !manifest?.tanpaTransit || (e.name !== "transit" && e.name !== "swoosh")), [resolved, fps, manifest?.tanpaTransit]);
  // volume musik terukur (2026-12-22): selalu ±13 dB di bawah suara; angka bawaan scene.json (0,42/0,12) membuat musik tak terdengar di HP
  const penuh = manifest?.campuran?.musikPenuh ?? a.musicVolume;
  const bicara = manifest?.campuran?.musikBicara ?? a.duckTo;
  const utama = manifest?.campuran?.utama ?? 1;
  const totalSec = durationInFrames / fps;

  return (
    <>
      {manifest?.hasVoice && manifest.voiceFile ? (
        <Audio name="Narasi" src={staticFile(`${base}/${manifest.voiceFile}`)} volume={a.voiceVolume * utama} />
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
            return utama * fade * (penuh + (bicara - penuh) * env);
          }}
        />
      ) : null}
      {(manifest?.suasana ?? []).map((e, i) => (
        <Sequence key={`suasana-${i}`} from={e.from} durationInFrames={e.durasi} name={`Suasana ${e.id}`} layout="none">
          <Audio src={staticFile(e.file)} loop volume={(f) => utama * e.volume * Math.min(1, f / (fps * 0.8), Math.max(0, (e.durasi - f) / (fps * 0.8)))} />
        </Sequence>
      ))}
      {(manifest?.sfxAksi ?? []).map((e, i) => (
        <Sequence key={`aksi-${e.id}-${i}`} from={e.frame} durationInFrames={Math.round(fps * 5)} name={`SFX aksi ${e.id}`} layout="none">
          <Audio src={staticFile(e.file)} volume={e.volume * utama} />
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
