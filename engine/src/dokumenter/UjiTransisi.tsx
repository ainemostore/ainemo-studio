/**
 * CONTOH TRANSISI untuk tab Pustaka (ikut kit pembeli): semua adegan dibuat engine — TANPA foto pihak ketiga.
 * Data: BPS Maret 2026 (rilis 5 Agustus 2026); kartu berita = judul asli Katadata 5/8/2026.
 */
import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import { Butiran, KartuBukti, LatarPetak, SANS, TeksKinetik, type Segmen } from "../kolase/komponen.tsx";
import { GrafikPena, LiniMasa, Meja, PetaPolaroid } from "./komponen.tsx";
import { DURASI_TRANSISI, Rangkai, type Adegan, type Masuk } from "./transisi.tsx";

const D = 48;
const sg = (t: string, w?: Segmen["warna"]): Segmen => ({ t, gaya: "serif", warna: w });
const B = (t: string, w?: Segmen["warna"]): Segmen => ({ t, gaya: "besar", warna: w });
const Teks: React.FC<{ baris: Segmen[][]; seed: number }> = ({ baris, seed }) => (
  <AbsoluteFill style={{ background: "#000" }}>
    <LatarPetak seed={seed} />
    <TeksKinetik baris={baris} mulai={4} sampai={100000} y={760} besar={120} />
  </AbsoluteFill>
);
const Berita: React.FC = () => (
  <AbsoluteFill style={{ background: "#000" }}>
    <LatarPetak seed={7} />
    <TeksKinetik baris={[[sg("menurut")], [B("BPS", "pink")]]} mulai={2} sampai={100000} y={520} besar={120} />
    <KartuBukti kartu={{ jenis: "berita", sumber: "Katadata", tanggal: "5 Agu 2026", judul: "BPS: Jumlah Penduduk Miskin Turun Jadi [[22,93 Juta Orang]] pada Maret 2026" }} mulai={6} sampai={100000} y={900} />
  </AbsoluteFill>
);
const Grafik = () => (
  <AbsoluteFill>
    <Meja />
    <GrafikPena judul="Garis kemiskinan" sub="Rp669.235 / orang / bulan" mulai={0} batang={[{ label: "makanan", nilai: 74.7, teks: "74,7%", sorot: true }, { label: "non-makanan", nilai: 25.3, teks: "25,3%" }]} />
  </AbsoluteFill>
);
const Lini = () => <LiniMasa mulai={0} durasi={D} titik={[{ tanggal: "SEPT 2024", nilai: "24,06 jt" }, { tanggal: "MAR 2025", nilai: "23,85 jt" }, { tanggal: "SEPT 2025", nilai: "23,36 jt" }, { tanggal: "MAR 2026", nilai: "22,93 jt" }]} />;
const Peta = () => <PetaPolaroid a3="IDN" sorot={[105, -8.95, 114.7, -5.8]} catatan="Pulau Jawa:" angka="52,42 %" mulai={0} />;

const DAFTAR: [React.ReactNode, Masuk | undefined][] = [
  [<Teks seed={1} baris={[[sg("hampir")], [B("23 JUTA", "pink")], [sg("orang miskin")]]} />, undefined],
  [<Grafik />, { jenis: "tempel", arah: "bawah" }],
  [<Berita />, { jenis: "dorong", arah: "atas" }],
  [<Lini />, { jenis: "geser-meja", arah: "kiri" }],
  [<Teks seed={2} baris={[[sg("garis kemiskinan")], [B("RP669.235", "putih")], [sg("per bulan")]]} />, { jenis: "fokus" }],
  [<Peta />, { jenis: "kibas", arah: "kanan" }],
  [<Teks seed={3} baris={[[B("8,07 %", "pink")], [sg("dari penduduk")]]} />, { jenis: "tembus" }],
  [<Berita />, { jenis: "sobek" }],
  [<Grafik />, { jenis: "balik", arah: "kiri" }],
  [<Teks seed={4} baris={[[sg("turun")], [B("430 RIBU", "abu")]]} />, { jenis: "glitch" }],
  [<Lini />, { jenis: "cahaya" }],
  [<Teks seed={5} baris={[[sg("tapi")], [B("DESA", "pink")], [sg("masih tertinggal")]]} />, { jenis: "iris" }],
  [<Peta />, { jenis: "zoom-mundur" }],
  [<Berita />, { jenis: "putar", arah: "kanan" }],
  [<Teks seed={6} baris={[[B("52 %", "pink")], [sg("ada di Pulau Jawa")]]} />, { jenis: "tirai", arah: "kanan" }],
];
const ADEGAN: Adegan[] = DAFTAR.map(([isi, masuk], i) => ({ isi, masuk, durasi: D + (i < DAFTAR.length - 1 && DAFTAR[i + 1][1] ? 0 : 0) }));
export const UJI_TRANSISI_FRAMES = ADEGAN.reduce((a, x) => a + x.durasi, 0);

export const UjiTransisi: React.FC = () => {
  const f = useCurrentFrame();
  // transisi yang sedang/baru saja berjalan: adegan i masuk pada [i·D − T, i·D]
  const i = Math.min(ADEGAN.length - 1, Math.max(0, Math.ceil((f - 2) / D)));
  const m = f >= i * D - DURASI_TRANSISI[ADEGAN[i].masuk?.jenis ?? "potong"] - 4 ? ADEGAN[i].masuk : undefined;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Rangkai adegan={ADEGAN} latar={<Meja gelap />} />
      <Butiran kuat={0.08} />
      <Img src={staticFile("brand/logo.png")} style={{ position: "absolute", top: 54, right: 54, width: 150, opacity: 0.92, zIndex: 200 }} />
      {m ? (
        <div style={{ position: "absolute", zIndex: 200, left: 0, right: 0, bottom: 90, textAlign: "center", fontFamily: SANS, fontWeight: 800, fontSize: 44, color: "#fff", textShadow: "0 3px 10px #000" }}>
          {i}. {m.jenis}
          {m.arah ? ` → ${m.arah}` : ""} <span style={{ opacity: 0.6, fontWeight: 600 }}>({DURASI_TRANSISI[m.jenis]} frame)</span>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
