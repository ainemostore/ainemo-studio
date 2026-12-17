/**
 * Klip uji studio 3D Explainer Documentary (ide 2, 3, 5) — data asli BPS Maret 2026 (rilis 5 Agustus 2026).
 * Foto uji = potongan video rujukan (HANYA internal, public/dokumenter-uji tidak ikut kit & tidak boleh diunggah).
 */
import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame } from "remotion";
import { BingkaiSobek, Butiran, Kilat, KartuBukti, LatarPetak, TeksKinetik, type Segmen } from "../kolase/komponen.tsx";
import { FotoHidup, GrafikPena, LiniMasa, Meja, PetaPolaroid } from "./komponen.tsx";

const s = (t: string, warna?: Segmen["warna"]): Segmen => ({ t, gaya: "serif", warna });
const B = (t: string, warna?: Segmen["warna"]): Segmen => ({ t, gaya: "besar", warna });
const P = 105;
export const UJI_DOKUMENTER_FRAMES = P * 4;
const FOTO = "dokumenter-uji/foto-3.jpg";
const DALAM = "dokumenter-uji/foto-3-kedalaman.png";

const Logo: React.FC = () => <Img src={staticFile("brand/logo.png")} style={{ position: "absolute", top: 54, right: 54, width: 150, opacity: 0.92 }} />;

export const UjiDokumenter: React.FC = () => {
  const f = useCurrentFrame();
  const di = (i: number) => f >= i * P && f < (i + 1) * P + 6;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {di(0) ? (
        <>
          <LatarPetak />
          <BingkaiSobek src={FOTO} masuk={0} durasi={P} seed="dok0" isi={<FotoHidup foto={FOTO} kedalaman={DALAM} mulai={0} durasi={P} lebar={964} tinggi={1544} />} />
          <TeksKinetik baris={[[s("hampir")], [B("23 JUTA", "pink")], [s("orang masih miskin")]]} mulai={8} sampai={P + 4} y={300} />
        </>
      ) : null}
      {di(1) ? <GrafikWrap /> : null}
      {di(2) ? <LiniMasa mulai={2 * P} durasi={P} titik={[{ tanggal: "SEPT 2024", nilai: "24,06 jt" }, { tanggal: "MAR 2025", nilai: "23,85 jt" }, { tanggal: "SEPT 2025", nilai: "23,36 jt" }, { tanggal: "MAR 2026", nilai: "22,93 jt", catatan: "turun 430 ribu" }]} /> : null}
      {di(3) ? <PetaPolaroid a3="IDN" sorot={[105, -8.95, 114.7, -5.8]} catatan="Pulau Jawa:" angka="52,42 %" mulai={3 * P} /> : null}
      {[1, 2, 3].map((i) => (
        <React.Fragment key={i}>
          <Kilat at={i * P} />
          <Sequence from={i * P} durationInFrames={20} layout="none">
            <Audio src={staticFile("sfx/whoosh.wav")} volume={0.55} />
          </Sequence>
        </React.Fragment>
      ))}
      <Butiran kuat={0.1} />
      <Logo />
    </AbsoluteFill>
  );
};

const GrafikWrap: React.FC = () => {
  return (
    <>
      <Meja />
      <GrafikPena judul="Garis kemiskinan" sub="Rp669.235 / orang / bulan" mulai={P} batang={[{ label: "makanan", nilai: 74.7, teks: "74,7%", sorot: true }, { label: "non-makanan", nilai: 25.3, teks: "25,3%" }]} />
    </>
  );
};

// ------------------------------------------------------------------ IDE 5: sampul otomatis (Still)
export const SampulDokumenter: React.FC<{ foto: string; kedalaman?: string; judul: Segmen[][]; media: string; tanggal: string; berita: string }> = ({ foto, kedalaman, judul, media, tanggal, berita }) => (
  <AbsoluteFill style={{ background: "#000" }}>
    <LatarPetak seed={4} />
    <BingkaiSobek src={foto} masuk={-30} durasi={60} seed="sampul" miring={-1.2} isi={kedalaman ? <FotoHidup foto={foto} kedalaman={kedalaman} mulai={0} durasi={60} lebar={964} tinggi={1544} /> : undefined} />
    <TeksKinetik baris={judul} mulai={-200} sampai={100000} y={260} besar={110} />
    <KartuBukti kartu={{ jenis: "berita", sumber: media, tanggal, judul: berita }} mulai={-200} sampai={100000} y={1240} />
    <Butiran kuat={0.08} />
    <Logo />
  </AbsoluteFill>
);
