/**
 * Komposisi utama ainemo. Adegan 3D dihasilkan dari scene.json (data eksternal),
 * jadi lapisannya tidak bisa diedit per-elemen di Studio — ubah scene.json lalu muat ulang.
 */
import React, { useMemo } from "react";
import { AbsoluteFill, Sequence, staticFile, type CalculateMetadataFunction } from "remotion";
import { z } from "zod";
import { Soundtrack } from "./audio/Soundtrack.tsx";
import { Logo, Subtitles } from "./overlay/Overlay.tsx";
import { QaLabels } from "./overlay/QaLabels.tsx";
import { STYLES, VIDEO } from "./scene/catalog.ts";
import { projectSchema, tailSec, type CaptionWord, type Manifest, type ProjectSpec } from "./scene/schema.ts";
import { resolveProject } from "./scene/timing.ts";
import { SceneCanvas } from "./three/SceneCanvas.tsx";

export const ainemoSchema = z.object({
  slug: z.string().describe("folder projects/<slug>"),
  style: z.enum(["auto", ...STYLES]).describe("paksa gaya visual (auto = dari kategori/scene.json)"),
});
export type AinemoProps = z.infer<typeof ainemoSchema> & {
  project?: ProjectSpec;
  captions?: CaptionWord[];
  manifest?: Manifest | null;
};

const fetchJson = async <T,>(path: string, hint: string): Promise<T> => {
  const res = await fetch(staticFile(path));
  if (!res.ok) throw new Error(`Gagal memuat ${path} (${res.status}). ${hint}`);
  return (await res.json()) as T;
};

export const calculateAinemoMetadata: CalculateMetadataFunction<AinemoProps> = async ({ props }) => {
  const base = `projects/${props.slug}`;
  const hint = `Jalankan: npm run ainemo -- prepare ${props.slug}`;
  const manifest = await fetchJson<Manifest>(`${base}/manifest.json`, hint);
  const raw = await fetchJson<unknown>(`${base}/scene.json`, hint);
  const parsed = projectSchema.safeParse(raw);
  if (!parsed.success) throw new Error(`scene.json tidak valid:\n${z.prettifyError(parsed.error)}`);
  const captions = manifest.hasVoice ? await fetchJson<CaptionWord[]>(`${base}/captions.json`, `Jalankan: npm run ainemo -- transcribe ${props.slug}`) : [];
  const totalSec = manifest.voiceDurationSec ? manifest.voiceDurationSec + tailSec(parsed.data) : parsed.data.durationSec;
  const resolved = resolveProject(parsed.data, captions, totalSec, VIDEO.fps, props.style, { slug: props.slug, salt: manifest.visualSalt ?? 0 });
  return {
    durationInFrames: resolved.durationInFrames,
    props: { ...props, project: parsed.data, captions, manifest },
  };
};

export const AinemoVideo: React.FC<AinemoProps> = ({ slug, style, project, captions = [], manifest = null }) => {
  if (!project) throw new Error("project belum dimuat (calculateMetadata)");
  const totalSec = manifest?.voiceDurationSec ? manifest.voiceDurationSec + tailSec(project) : project.durationSec;
  const resolved = useMemo(() => resolveProject(project, captions, totalSec, VIDEO.fps, style, { slug, salt: manifest?.visualSalt ?? 0 }), [project, captions, totalSec, style, slug, manifest]);

  return (
    <AbsoluteFill style={{ backgroundColor: "#0e1018" }}>
      {resolved.scenes.map((s) => (
        <Sequence key={s.spec.id} from={s.from} durationInFrames={s.durationInFrames + s.ekor} premountFor={45} name={`Adegan ${s.index + 1} · ${s.spec.id} · ${s.style}`}>
          <SceneCanvas scene={s} />
        </Sequence>
      ))}
      <Logo />
      <Subtitles captions={captions} />
      <QaLabels />
      <Soundtrack project={project} resolved={resolved} captions={captions} manifest={manifest} base={`projects/${slug}`} />
    </AbsoluteFill>
  );
};
