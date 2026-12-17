/**
 * Klip uji 15 dtk studio Kolase Berita (tahap 1, 2026-12-18): memeriksa kemiripan gaya dengan video rujukan pemilik.
 * ISI CONTOH (bukan berita sungguhan): sumber "contoh.com", angka karangan. Foto uji = potongan video rujukan (hanya uji
 * internal, tidak ikut edisi jual & tidak untuk diunggah).
 */
import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame } from "remotion";
import { BingkaiSobek, Butiran, Ikon, Kilat, KartuBukti, Kursor, LatarPetak, TeksKinetik, type Kartu, type Segmen } from "./komponen.tsx";

const s = (t: string, warna?: Segmen["warna"]): Segmen => ({ t, gaya: "serif", warna });
const B = (t: string, warna?: Segmen["warna"]): Segmen => ({ t, gaya: "besar", warna });
type Shot = { foto: string; teks: Segmen[][]; kartu?: Kartu; ikon?: "uang" | "mahkota" | "dokumen"; kursor?: boolean };

const SHOT: Shot[] = [
  { foto: "foto-2.jpg", teks: [[s("Sampai sekarang")], [s("masih"), B("HERAN", "pink"), s("gitu.")]], kartu: { jenis: "berita", sumber: "contoh.com", tanggal: "18 Des 2026", judul: "Harga [[Beras Naik 12%]] dalam Sebulan, Warga Mulai [[Kurangi Belanja]]" }, kursor: true },
  { foto: "foto-3.jpg", teks: [[s("Bayangin")], [B("1 TRILIUN"), s("itu")]], ikon: "uang", kartu: { jenis: "hitungan", label: "Hitungan", judul: "[[1 Triliun]] = 1 Juta Dikali 1 Juta", rincian: "Hitungan: 1.000.000 × 1.000.000 = 1.000.000.000.000" } },
  { foto: "foto-6.jpg", teks: [[s("butuh")], [B("14.500 TAHUN.", "pink")]], kartu: { jenis: "data", label: "Hitungan", judul: "Gaji Rp5,7 Juta Ditabung Utuh, Butuh [[14.500 Tahun]] Buat Ngumpulin Rp1 Triliun", rincian: "Hitungan: Rp1 T ÷ (Rp5.729.876 × 12 bulan) ≈ 14.544 tahun (contoh)" } },
  { foto: "foto-7.jpg", teks: [[s("malah mohon")], [B("DUKUNGAN"), B("MASYARAKAT.", "abu")]], kartu: { jenis: "kutipan", kutipan: "Uang ini dipakai buat apa? Untuk belanja negara. Kami mohon [[dukungan dari seluruh masyarakat]] agar penerimaan bisa terkumpul.", nama: "Nama Pejabat (contoh)", jabatan: "Jabatan, konferensi pers", sumber: "contoh.com, 18 Des 2026" } },
  { foto: "foto-3.jpg", teks: [[s("Yang"), B("HANGUS?")], [B("480", "pink"), B("KALINYA.", "abu")]] },
  { foto: "foto-6.jpg", teks: [[B("PAJAK KURANG")], [B("514 TRILIUN", "abu")]], ikon: "uang", kartu: { jenis: "berita", sumber: "contoh.com", tanggal: "16 Des 2026", judul: "Setoran Pajak Kurang [[Rp514 Triliun]], Pemerintah [[Mohon Dukungan]] Masyarakat" }, kursor: true },
  { foto: "foto-2.jpg", teks: [[s("Gak rela")], [B("PAJAK GUE")], [s("dipake begitu.")]] },
  { foto: "foto-7.jpg", teks: [[s("Punya kuping,")], [B("DENGERIN"), B("RAKYAT.", "pink")]] },
];
export const UJI_KOLASE_FRAMES = 450;
const PANJANG = Math.floor(UJI_KOLASE_FRAMES / SHOT.length);

export const UjiKolase: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <LatarPetak />
      {SHOT.map((sh, i) => {
        const masuk = i * PANJANG;
        const habis = masuk + PANJANG + 8;
        if (f < masuk || f > habis) return null;
        return (
          <React.Fragment key={i}>
            <BingkaiSobek src={`kolase-uji/${sh.foto}`} masuk={masuk} durasi={PANJANG + 8} seed={`shot${i}`} />
            <TeksKinetik baris={sh.teks} mulai={masuk + 6} sampai={habis} y={300} />
            {sh.ikon ? <Ikon jenis={sh.ikon} at={masuk + 16} x={860} y={385} /> : null}
            {sh.kartu ? <KartuBukti kartu={sh.kartu} mulai={masuk + 10} sampai={habis} y={1160} /> : null}
            {sh.kursor ? <Kursor dari={[1100, 1800]} ke={[640, 1300]} mulai={masuk + 14} klik={masuk + 34} sampai={habis} /> : null}
            <Kilat at={masuk} />
            <Sequence from={masuk} durationInFrames={20} layout="none">
              <Audio src={staticFile("sfx/whoosh.wav")} volume={0.55} />
            </Sequence>
          </React.Fragment>
        );
      })}
      <Butiran />
      {/* logo brand pojok kanan atas (aturan proyek) */}
      <Img src={staticFile("brand/logo.png")} style={{ position: "absolute", top: 54, right: 54, width: 150, opacity: 0.92 }} />
    </AbsoluteFill>
  );
};
