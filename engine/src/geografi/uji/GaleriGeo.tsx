/**
 * GALERI UJI studio Geografi (keputusan pemilik 2026-12-17, usulan nomor 4): satu klip uji per adegan andalan Buku Visual,
 * dirender lewat jalur yang SAMA dengan video (timing, rencana visual + tema kategori, Sutradara, pengawas QA, logo).
 * Isi adegan = `contoh` andalan (src/geografi/aturan/buku-visual.ts) sehingga hasilnya bisa dibandingkan setiap kali mesin diubah.
 */
import React, { useMemo } from "react";
import { AbsoluteFill, Sequence, type CalculateMetadataFunction } from "remotion";
import { Logo } from "../../overlay/Overlay.tsx";
import { QaLabels } from "../../overlay/QaLabels.tsx";
import { cariAndalan } from "../aturan/buku-visual.ts";
import { setLookGeo } from "../panggung/look-geo.ts";
import { VIDEO } from "../../scene/catalog.ts";
import { projectSchema, sceneSchema, type ProjectSpec } from "../../scene/schema.ts";
import { resolveProject } from "../../scene/timing.ts";
import { SceneCanvas } from "../../three/SceneCanvas.tsx";

export type GaleriProps = { kategori: string; andalan: string; detik: number };
export const GALERI_DETIK = 6;

const proyekGaleri = ({ kategori, andalan, detik }: GaleriProps) => {
  const a = cariAndalan(kategori, andalan);
  if (!a) throw new Error(`andalan "${andalan}" tidak ada di Buku Visual ${kategori}`);
  const scene = sceneSchema.parse({ id: a.id, cinematic: a.templat, params: { ...a.contoh, andalan: a.id } });
  // skema proyek mewajibkan ≥ 3 adegan; galeri hanya memakai satu adegan (seluruh durasi klip)
  const dasar = projectSchema.parse({ title: `Galeri uji ${a.nama}`, slug: `galeri-${a.id}`, category: kategori, durationSec: 60, scenes: [scene, { ...scene, id: "b" }, { ...scene, id: "c" }] });
  const project: ProjectSpec = { ...dasar, scenes: [scene] };
  return { project, resolved: resolveProject(project, [], detik, VIDEO.fps, undefined, { slug: `galeri-${a.id}`, salt: 0 }) };
};

export const hitungGaleri: CalculateMetadataFunction<GaleriProps> = async ({ props }) => ({
  durationInFrames: Math.round((props.detik || GALERI_DETIK) * VIDEO.fps),
});

export const GaleriGeo: React.FC<GaleriProps> = (props) => {
  const { resolved } = useMemo(() => proyekGaleri({ ...props, detik: props.detik || GALERI_DETIK }), [props]);
  // galeri = tampilan video nyata (bug 7, 2026-12-22): Look A "sinematik gelap" adalah bawaan semua video Geografi
  setLookGeo("sinematik-gelap");
  const s = resolved.scenes[0];
  return (
    <AbsoluteFill style={{ backgroundColor: "#0e1018" }}>
      <Sequence durationInFrames={s.durationInFrames} name={`Galeri · ${s.spec.id}`}>
        <SceneCanvas scene={s} />
      </Sequence>
      <Logo />
      <QaLabels />
    </AbsoluteFill>
  );
};
