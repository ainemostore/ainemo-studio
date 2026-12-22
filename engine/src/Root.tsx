import React from "react";
import { Composition } from "remotion";
import { z } from "zod";
import { AinemoVideo, ainemoSchema, calculateAinemoMetadata, type AinemoProps } from "./AinemoVideo.tsx";
import { Cover, coverSchema } from "./cover/Cover.tsx";
import { DEMO_CAPTIONS, DEMO_PROJECT, DEMO_SECONDS } from "./demo/demo.ts";
import { STYLES, VIDEO } from "./scene/catalog.ts";
import { UJI_MESIN_FRAMES, UjiMesin } from "./UjiMesin.tsx";
import { UJI_BUMI_DETIK, UjiBumi } from "./geografi/uji/UjiBumi.tsx";
import { UjiBahan } from "./geografi/uji/UjiBahan.tsx";
import { UjiGeo } from "./geografi/uji/UjiGeo.tsx";
import { UjiMedan } from "./geografi/uji/UjiMedan.tsx";
import { GALERI_DETIK, GaleriGeo, hitungGaleri, type GaleriProps } from "./geografi/uji/GaleriGeo.tsx";
import { UJI_KOLASE_FRAMES, UjiKolase } from "./kolase/UjiKolase.tsx";
import { UJI_TRANSISI_FRAMES, UjiTransisi } from "./dokumenter/UjiTransisi.tsx";
import { SampulDokumenter, UJI_DOKUMENTER_FRAMES, UjiDokumenter } from "./dokumenter/UjiDokumenter.tsx";

const demoSchema = z.object({
  style: z.enum(["auto", ...STYLES]).describe("auto = tiap adegan memakai gayanya sendiri"),
});

const Demo: React.FC<z.infer<typeof demoSchema>> = ({ style }) => (
  <AinemoVideo slug="demo" style={style} project={DEMO_PROJECT} captions={DEMO_CAPTIONS} manifest={null} />
);

export const RemotionRoot: React.FC = () => (
  <>
    {/* Video proyek: props slug + style (wajib bisa dipilih manual) */}
    <Composition<typeof ainemoSchema, AinemoProps>
      id="Ainemo"
      component={AinemoVideo}
      schema={ainemoSchema}
      defaultProps={{ slug: "contoh", style: "auto" }}
      calculateMetadata={calculateAinemoMetadata}
      durationInFrames={VIDEO.fps * 80}
      fps={VIDEO.fps}
      width={VIDEO.width}
      height={VIDEO.height}
    />
    {/* Sampul paket unggah (1 frame) — dibuat oleh `ainemo paket` */}
    <Composition
      id="Cover"
      component={Cover}
      schema={coverSchema}
      defaultProps={{ bg: "brand/logo.png", series: "Membedah", title: "Judul video", accent: "", kicker: "", color: "#6fd3ff" }}
      durationInFrames={1}
      fps={VIDEO.fps}
      width={VIDEO.width}
      height={VIDEO.height}
    />
    {/* Uji mesin 3 detik — dipakai `ainemo cek-mesin` (pilih mode GPU + ukur kecepatan render) */}
    <Composition id="UjiMesin" component={UjiMesin} durationInFrames={UJI_MESIN_FRAMES} fps={VIDEO.fps} width={VIDEO.width} height={VIDEO.height} />
    {/* Klip uji studio Kolase Berita (studio ke-5, 2026-12-18) — foto uji di public/kolase-uji (hanya uji internal) */}
    <Composition id="UjiKolase" component={UjiKolase} durationInFrames={UJI_KOLASE_FRAMES} fps={VIDEO.fps} width={VIDEO.width} height={VIDEO.height} />
    <Composition id="UjiTransisi" component={UjiTransisi} durationInFrames={UJI_TRANSISI_FRAMES} fps={VIDEO.fps} width={VIDEO.width} height={VIDEO.height} />
    <Composition id="UjiDokumenter" component={UjiDokumenter} durationInFrames={UJI_DOKUMENTER_FRAMES} fps={VIDEO.fps} width={VIDEO.width} height={VIDEO.height} />
    <Composition
      id="SampulDokumenter"
      component={SampulDokumenter}
      durationInFrames={1}
      fps={VIDEO.fps}
      width={VIDEO.width}
      height={VIDEO.height}
      defaultProps={{
        foto: "dokumenter-uji/foto-3.jpg",
        kedalaman: "dokumenter-uji/foto-3-kedalaman.png",
        judul: [[{ t: "masih", gaya: "serif" as const }], [{ t: "23 JUTA", gaya: "besar" as const, warna: "pink" as const }], [{ t: "orang miskin", gaya: "serif" as const }]],
        media: "Katadata",
        tanggal: "5 Agu 2026",
        berita: "BPS: Jumlah Penduduk Miskin Turun Jadi [[22,93 Juta Orang]] pada Maret 2026",
      }}
    />
    {/* Klip uji Geografi versi 2 "Bumi Sinematik" (2026-12-16) */}
    {/* lembar contoh pustaka bahan & objek realistis (2026-12-22) */}
    <Composition id="UjiBahan" component={UjiBahan} defaultProps={{ lembar: "bahan" }} durationInFrames={30} fps={VIDEO.fps} width={VIDEO.width} height={VIDEO.height} />
    <Composition id="UjiMedan" component={UjiMedan} defaultProps={{ medan: { lat: -8.108, lon: 112.922, lebarKm: 40 }, opsi: {}, ke: null, kamera: { jarak: 26, az: 30, el: 14 } }} durationInFrames={150} fps={VIDEO.fps} width={VIDEO.width} height={VIDEO.height} />
    <Composition id="UjiGeo" component={UjiGeo} defaultProps={{ kunci: "globe", params: {}, dur: 6 }} durationInFrames={VIDEO.fps * 6} fps={VIDEO.fps} width={VIDEO.width} height={VIDEO.height} />
    {/* Galeri uji Buku Visual Geografi (2026-12-17): satu klip per adegan andalan — `ainemo galeri` */}
    <Composition<z.ZodTypeAny, GaleriProps>
      id="GaleriGeo"
      component={GaleriGeo}
      defaultProps={{ kategori: "Rute & Jalur Dunia", andalan: "rt-rute-peta", detik: GALERI_DETIK }}
      calculateMetadata={hitungGaleri}
      durationInFrames={VIDEO.fps * GALERI_DETIK}
      fps={VIDEO.fps}
      width={VIDEO.width}
      height={VIDEO.height}
    />
    <Composition id="UjiBumi" component={UjiBumi} defaultProps={{ demZoom: 11 }} durationInFrames={VIDEO.fps * UJI_BUMI_DETIK} fps={VIDEO.fps} width={VIDEO.width} height={VIDEO.height} />
    {/* Demo empat gaya tanpa audio — untuk uji engine */}
    <Composition
      id="Demo"
      component={Demo}
      schema={demoSchema}
      defaultProps={{ style: "auto" as const }}
      durationInFrames={VIDEO.fps * DEMO_SECONDS}
      fps={VIDEO.fps}
      width={VIDEO.width}
      height={VIDEO.height}
    />
  </>
);
