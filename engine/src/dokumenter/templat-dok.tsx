/**
 * TEMPLAT studio 3D Explainer Documentary (studio ke-5, tahap 3 — keputusan pemilik 2026-12-18).
 * Semua templat = dunia 3D "Meja Investigasi" (`DuniaMeja`, kamera menerus antar-stasiun) + isi 2D yang tergeletak di meja
 * (foto nyata dalam bingkai sobek, kartu bukti, grafik pena, lini masa benang merah, peta polaroid, teks kinetik).
 * Khusus studio ini teks di layar BOLEH (keputusan pemilik no. 2) — lapisannya ditandai `data-qa-teks-studio`.
 *
 * scene.json → `"cinematic": "<templat>"`, `"params": { … }` (panduan lengkap: styles/explainer-dokumenter/PANDUAN-ADEGAN.md).
 * Path foto/klip = "aset/<nama>" (hasil `foto`/`klip` di projects/<slug>/aset/.pakai/, disalin `prepare`).
 */
import React from "react";
import { AbsoluteFill, OffthreadVideo, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { CineProps } from "../cinematic/templates.tsx";
import { useSutradara } from "../geografi/panggung/sutradara.tsx";
import { BingkaiSobek, Butiran, KartuBukti, Kursor, TeksKinetik, type Kartu, type Segmen } from "../kolase/komponen.tsx";
import { CahayaMeja, DuniaMeja, geserKonten, type Suasana } from "./dunia-meja.tsx";
import { FotoHidup, GrafikPena, LiniMasa, PetaPolaroid, type Batang, type Titik } from "./komponen.tsx";

/** kategori bersuasana gelap (keputusan pemilik no. 4): kriminal & misteri; lainnya terang abu/sepia */
export const KATEGORI_GELAP = ["Kasus Kriminal", "Misteri Belum Terpecahkan"];

const str = (p: Record<string, unknown> | undefined, k: string) => (typeof p?.[k] === "string" ? (p[k] as string) : undefined);

/** path aset proyek: "aset/x.jpg" → projects/<slug>/aset/x.jpg; path lain dipakai apa adanya (relatif public) */
export const useAset = () => {
  const { slug } = useSutradara();
  return (p: string) => (p.startsWith("aset/") && slug ? `projects/${slug}/${p}` : p);
};

/**
 * baris teks kinetik dari params: string per baris; HURUF BESAR SEMUA = kata kunci sans tebal (angka → merah muda),
 * huruf biasa = serif miring kecil. Boleh juga array Segmen asli.
 */
export const barisTeks = (v: unknown): Segmen[][] => {
  if (!Array.isArray(v)) return [];
  return v.map((b) => {
    if (Array.isArray(b)) return b as Segmen[];
    const t = String(b);
    const besar = t === t.toUpperCase() && /[A-Z0-9]/.test(t);
    return [{ t, gaya: besar ? "besar" : "serif", warna: besar && /\d/.test(t) ? "pink" : "putih" }];
  });
};

/** panggung bersama: dunia meja 3D + lapisan isi yang menempel di meja (diskalakan agar bebas dari area subtitle & logo) */
const PanggungDok: React.FC<{ dur: number; children: React.ReactNode; atas?: React.ReactNode }> = ({ dur, children, atas }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { index, kategori } = useSutradara();
  const suasana: Suasana = KATEGORI_GELAP.includes(kategori ?? "") ? "gelap" : "terang";
  const g = geserKonten(index, f / fps, dur);
  // isi 1080×1920 diperkecil 0,78 → berada di y ±20–1520 (subtitle di ±1560, logo kanan atas tetap bebas)
  const S = 0.78 * g.skala;
  return (
    <AbsoluteFill data-qa-teks-studio="">
      <DuniaMeja index={index} dur={dur} suasana={suasana} />
      <CahayaMeja suasana={suasana} />
      <AbsoluteFill style={{ transformOrigin: "540px 760px", transform: `translate(${g.dx}px, ${g.dy - 200}px) scale(${S})` }}>{children}</AbsoluteFill>
      {atas}
      <Butiran kuat={suasana === "gelap" ? 0.1 : 0.07} />
    </AbsoluteFill>
  );
};

/** kartu bukti diperbesar (desain kartu 840 px dibuat untuk layar penuh; di meja diperkecil 0,78 → dikembalikan) */
const Besar: React.FC<{ y: number; children: React.ReactNode }> = ({ y, children }) => (
  <AbsoluteFill style={{ transformOrigin: `540px ${y + 120}px`, transform: "scale(1.32)" }}>{children}</AbsoluteFill>
);

/** foto atau klip nyata di dalam bingkai sobek (video tanpa suara; suara asli via `klip --suara` diatur Soundtrack) */
const IsiFoto: React.FC<{ src: string; video?: boolean; kedalaman?: string; dur: number }> = ({ src, video, kedalaman, dur }) => {
  const { fps } = useVideoConfig();
  const aset = useAset();
  if (video) return <OffthreadVideo src={staticFile(aset(src))} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />;
  if (kedalaman) return <FotoHidup foto={aset(src)} kedalaman={aset(kedalaman)} mulai={0} durasi={Math.round(dur * fps)} lebar={964} tinggi={1544} />;
  return null;
};

// ------------------------------------------------------------------ dok-judul: hook (foto/klip + judul kinetik besar)
export const DokJudul: React.FC<CineProps> = ({ dur, params, beats }) => {
  const { fps } = useVideoConfig();
  const aset = useAset();
  const foto = str(params, "foto");
  const n = Math.round(dur * fps);
  const hidup = params?.video === true || !!str(params, "kedalaman");
  const isi = foto && hidup ? <IsiFoto src={foto} video={params?.video === true} kedalaman={str(params, "kedalaman")} dur={dur} /> : undefined;
  return (
    <PanggungDok dur={dur}>
      {foto ? <BingkaiSobek src={aset(foto)} masuk={-2} durasi={n} seed={`judul-${foto}`} isi={isi} /> : null}
      <TeksKinetik baris={barisTeks(params?.judul)} mulai={Math.round((beats.judul ?? 0.15) * fps)} sampai={n + 30} y={foto ? 300 : 620} besar={foto ? 96 : 120} />
    </PanggungDok>
  );
};

// ------------------------------------------------------------------ dok-foto: foto/klip bukti + teks kinetik opsional
export const DokFoto: React.FC<CineProps> = ({ dur, params, beats }) => {
  const { fps } = useVideoConfig();
  const aset = useAset();
  const foto = str(params, "foto");
  if (!foto) throw new Error('dok-foto: params.foto wajib ("aset/<nama>")');
  const n = Math.round(dur * fps);
  const teks = barisTeks(params?.teks);
  const isi = <IsiFoto src={foto} video={params?.video === true} kedalaman={str(params, "kedalaman")} dur={dur} />;
  return (
    <PanggungDok dur={dur}>
      <BingkaiSobek src={aset(foto)} masuk={0} durasi={n} seed={`foto-${foto}`} isi={params?.video === true || str(params, "kedalaman") ? isi : undefined} />
      {teks.length ? <TeksKinetik baris={teks} mulai={Math.round((beats.teks ?? 0.5) * fps)} sampai={n + 30} y={str(params, "posisi") === "atas" ? 280 : 1180} /> : null}
    </PanggungDok>
  );
};

// ------------------------------------------------------------------ dok-berita: kartu berita asli (+ foto) + kursor mengklik
export const DokBerita: React.FC<CineProps> = ({ dur, params, beats }) => {
  const { fps } = useVideoConfig();
  const aset = useAset();
  const n = Math.round(dur * fps);
  const foto = str(params, "foto");
  const kartu: Kartu = { jenis: "berita", sumber: str(params, "media") ?? "", tanggal: str(params, "tanggal") ?? "", judul: str(params, "judul") ?? "" };
  if (!kartu.sumber || !kartu.judul) throw new Error("dok-berita: params.media & params.judul wajib (judul ASLI artikel)");
  const k = Math.round((beats.kartu ?? 0.3) * fps);
  return (
    <PanggungDok dur={dur}>
      {foto ? <BingkaiSobek src={aset(foto)} masuk={0} durasi={n} seed={`berita-${foto}`} miring={-1.4} /> : null}
      <Besar y={foto ? 1060 : 760}>
        <KartuBukti kartu={kartu} mulai={k} sampai={n + 30} y={foto ? 1060 : 760} />
      </Besar>
      <Kursor dari={[900, 1500]} ke={[620, foto ? 1180 : 840]} mulai={k + 6} klik={k + 22} sampai={k + 40} />
    </PanggungDok>
  );
};

// ------------------------------------------------------------------ dok-angka: angka → grafik digambar pena
export const DokAngka: React.FC<CineProps> = ({ dur, params }) => {
  const batang = (Array.isArray(params?.batang) ? params?.batang : []) as Batang[];
  if (!batang.length) throw new Error("dok-angka: params.batang wajib (≥ 1 batang {label, nilai, teks?, sorot?})");
  return (
    <PanggungDok dur={dur}>
      <GrafikPena judul={str(params, "judul") ?? ""} sub={str(params, "sub")} batang={batang} mulai={0} />
    </PanggungDok>
  );
};

// ------------------------------------------------------------------ dok-lini-masa: kartu bertanggal + benang merah
export const DokLiniMasa: React.FC<CineProps> = ({ dur, params }) => {
  const { fps } = useVideoConfig();
  const { kategori } = useSutradara();
  const titik = (Array.isArray(params?.titik) ? params?.titik : []) as Titik[];
  if (titik.length < 2) throw new Error("dok-lini-masa: params.titik wajib ≥ 2 ({tanggal, nilai, catatan?})");
  return (
    <PanggungDok dur={dur}>
      <LiniMasa titik={titik} mulai={0} durasi={Math.round(dur * fps)} gelap={KATEGORI_GELAP.includes(kategori ?? "")} latar={false} />
    </PanggungDok>
  );
};

// ------------------------------------------------------------------ dok-peta: peta kertas tua di polaroid
export const DokPeta: React.FC<CineProps> = ({ dur, params }) => {
  const negara = str(params, "negara");
  if (!negara) throw new Error('dok-peta: params.negara wajib (kode ISO-3, mis. "IDN")');
  const sorot = Array.isArray(params?.sorot) && params?.sorot.length === 4 ? (params.sorot as [number, number, number, number]) : undefined;
  return (
    <PanggungDok dur={dur}>
      <PetaPolaroid a3={negara} sorot={sorot} catatan={str(params, "catatan") ?? ""} angka={str(params, "angka")} mulai={0} latar={false} />
    </PanggungDok>
  );
};

// ------------------------------------------------------------------ dok-kutipan: kartu kutipan / hitungan / data / perbandingan
export const DokKutipan: React.FC<CineProps> = ({ dur, params, beats }) => {
  const { fps } = useVideoConfig();
  const aset = useAset();
  const n = Math.round(dur * fps);
  const kartu = params?.kartu as Kartu | undefined;
  if (!kartu || typeof kartu !== "object" || !("jenis" in kartu)) throw new Error("dok-kutipan: params.kartu wajib ({jenis: kutipan|hitungan|data|perbandingan, …})");
  const foto = str(params, "foto");
  const teks = barisTeks(params?.teks);
  return (
    <PanggungDok dur={dur}>
      {foto ? <BingkaiSobek src={aset(foto)} masuk={0} durasi={n} seed={`kutip-${foto}`} miring={1.2} /> : null}
      {teks.length ? <TeksKinetik baris={teks} mulai={Math.round((beats.teks ?? 0.2) * fps)} sampai={n + 30} y={foto ? 260 : 380} /> : null}
      <Besar y={foto ? 1040 : 880}>
        <KartuBukti kartu={kartu} mulai={Math.round((beats.kartu ?? 0.4) * fps)} sampai={n + 30} y={foto ? 1040 : 880} />
      </Besar>
    </PanggungDok>
  );
};

export const TEMPLAT_DOK = {
  "dok-judul": DokJudul,
  "dok-foto": DokFoto,
  "dok-berita": DokBerita,
  "dok-angka": DokAngka,
  "dok-lini-masa": DokLiniMasa,
  "dok-peta": DokPeta,
  "dok-kutipan": DokKutipan,
} satisfies Record<string, React.FC<CineProps>>;
