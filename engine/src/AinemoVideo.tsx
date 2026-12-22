/**
 * Komposisi utama ainemo. Adegan 3D dihasilkan dari scene.json (data eksternal),
 * jadi lapisannya tidak bisa diedit per-elemen di Studio — ubah scene.json lalu muat ulang.
 */
import React, { useMemo } from "react";
import { setUcapan } from "./geografi/negara/ucap-negara.ts";
import { setLookGeo } from "./geografi/panggung/look-geo.ts";
import { AbsoluteFill, Sequence, staticFile, useCurrentFrame, type CalculateMetadataFunction } from "remotion";
import { LapisTransisi, SfxTransisi } from "./dokumenter/transisi.tsx";
import type { ResolvedScene } from "./scene/timing.ts";
import { z } from "zod";
import { Soundtrack } from "./audio/Soundtrack.tsx";
import { Logo, Subtitles } from "./overlay/Overlay.tsx";
import { QaLabels } from "./overlay/QaLabels.tsx";
import { SubtitlesDokumenter } from "./dokumenter/subtitle.tsx";
import { studioDariKategori } from "./scene/studios.ts";
import { STYLES, VIDEO } from "./scene/catalog.ts";
import { projectSchema, tailSec, type CaptionWord, type Manifest, type ProjectSpec } from "./scene/schema.ts";
import { resolveProject } from "./scene/timing.ts";
import { SceneCanvas } from "./three/SceneCanvas.tsx";
import { aturPilihanTransisi } from "./scene/sutradara-transisi.ts";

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
  aturPilihanTransisi(manifest.transisi);
  const resolved = resolveProject(parsed.data, captions, totalSec, VIDEO.fps, props.style, { slug: props.slug, salt: manifest.visualSalt ?? 0 });
  return {
    durationInFrames: resolved.durationInFrames,
    props: { ...props, project: parsed.data, captions, manifest },
  };
};

export const AinemoVideo: React.FC<AinemoProps> = ({ slug, style, project, captions = [], manifest = null }) => {
  if (!project) throw new Error("project belum dimuat (calculateMetadata)");
  const totalSec = manifest?.voiceDurationSec ? manifest.voiceDurationSec + tailSec(project) : project.durationSec;
  aturPilihanTransisi(manifest?.transisi);
  // UJI COBA look Geografi A (belum di-ACC): satu render = satu proyek = satu look
  // Look A "Sinematik gelap" = BAWAAN seluruh Studio Geografi 3D Maps (ACC pemilik 2026-12-22, setelah uji video Rusia);
  // proyek boleh memilih "lookGeo": "standar" untuk tampilan lama. Studio lain tidak terpengaruh.
  setLookGeo(project.lookGeo ?? (studioDariKategori(project.category) === "geografi-3d" ? "sinematik-gelap" : undefined));
  setUcapan(captions); // bendera & garis batas negara muncul saat namanya diucapkan (Geografi)
  const resolved = useMemo(() => resolveProject(project, captions, totalSec, VIDEO.fps, style, { slug, salt: manifest?.visualSalt ?? 0 }), [project, captions, totalSec, style, slug, manifest]);

  return (
    <AbsoluteFill style={{ backgroundColor: "#0e1018" }}>
      {resolved.scenes.map((s) => {
        const aman = manifest?.renderAman?.includes(s.spec.id) ?? false;
        return (
          <Sequence key={s.spec.id} from={s.from} durationInFrames={s.durationInFrames + s.ekor} premountFor={45} name={`Adegan ${s.index + 1} · ${s.spec.id} · ${s.style}`}>
            {s.modernIn || s.modernOut ? (
              <AdeganBertransisi scene={s}>
                <SceneCanvas scene={s} slug={slug} kategori={project.category} renderAman={aman} />
              </AdeganBertransisi>
            ) : (
              <SceneCanvas scene={s} slug={slug} kategori={project.category} renderAman={aman} />
            )}
          </Sequence>
        );
      })}
      {/* SFX transisi modern dari pustaka (titik sinkron di puncak gerak) */}
      {resolved.scenes.map((s) => (s.modernIn ? <SfxTransisi key={`sfx-${s.spec.id}`} jenis={s.modernIn.jenis} puncak={s.from + s.modernIn.T / 2} kunci={`${slug}${s.index}`} /> : null))}
      <Logo />
      {studioDariKategori(project.category) === "explainer-dokumenter" ? <SubtitlesDokumenter captions={captions} /> : <Subtitles captions={captions} />}
      <QaLabels />
      <Soundtrack project={project} resolved={resolved} captions={captions} manifest={manifest} base={`projects/${slug}`} />
    </AbsoluteFill>
  );
};

/** transisi modern (semua studio kecuali Geografi, pemilik 2026-12-18): frame lokal Sequence → progres masuk/keluar */
const AdeganBertransisi: React.FC<{ scene: ResolvedScene; children: React.ReactNode }> = ({ scene, children }) => {
  const f = useCurrentFrame();
  const mi = scene.modernIn;
  const mo = scene.modernOut;
  return (
    <LapisTransisi
      id={`t${scene.index}`}
      masuk={mi && mi.T > 0 ? { jenis: mi.jenis, arah: mi.arah, p: Math.min(1, Math.max(0, f / mi.T)) } : null}
      keluar={mo && mo.T > 0 ? { jenis: mo.jenis, arah: mo.arah, p: Math.min(1, Math.max(0, (f - scene.durationInFrames) / mo.T)) } : null}
    >
      {children}
    </LapisTransisi>
  );
};
