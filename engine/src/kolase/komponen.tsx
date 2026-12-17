/**
 * STUDIO KOLASE BERITA (studio ke-5, keputusan pemilik 2026-12-18): gaya "dokumenter modern" kolase berita —
 * latar hitam berpetak coretan, foto/klip nyata dalam bingkai kertas sobek, teks kinetik dua lapis (sans tebal + serif miring)
 * yang muncul per huruf, kartu bukti (berita / hitungan / kutipan / data / komentar), kursor yang "mengklik", transisi cepat.
 * Semua 2D (HTML/SVG), semua animasi diturunkan dari frame. Komponen di sini dipakai templat & klip uji.
 */
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadPlayfair } from "@remotion/google-fonts/PlayfairDisplay";
import React, { useMemo } from "react";
import { AbsoluteFill, Easing, Img, interpolate, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

export const { fontFamily: SANS } = loadInter("normal", { weights: ["600", "700", "800", "900"], subsets: ["latin"] });
export const { fontFamily: SERIF } = loadPlayfair("italic", { weights: ["400", "500"], subsets: ["latin"] });

const W = 1080;
const H = 1920;
export const WARNA = { pink: "#ff9cc4", putih: "#ffffff", abu: "#c9c9c9", stabilo: "#ffd51e", merah: "#e0242f", biru: "#2f6fe4", hijau: "#22a06b" };
const jalan = (f: number, a: number, b: number, ease = Easing.out(Easing.cubic)) => interpolate(f, [a, b], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });

// ------------------------------------------------------------------ latar: hitam + petak coretan tangan yang bergerak pelan
export const LatarPetak: React.FC<{ seed?: number }> = ({ seed = 1 }) => {
  const f = useCurrentFrame();
  const sel = 132;
  const paths = useMemo(() => {
    const out: string[] = [];
    const goyang = (i: number, j: number) => (random(`p${seed}-${i}-${j}`) - 0.5) * 9;
    for (let x = -2; x <= W / sel + 2; x++) {
      let d = "";
      for (let y = -2; y <= H / sel + 2; y++) d += `${y === -2 ? "M" : "L"}${x * sel + goyang(x, y)},${y * sel + goyang(y + 50, x)} `;
      out.push(d);
    }
    for (let y = -2; y <= H / sel + 2; y++) {
      let d = "";
      for (let x = -2; x <= W / sel + 2; x++) d += `${x === -2 ? "M" : "L"}${x * sel + goyang(x + 90, y)},${y * sel + goyang(y + 130, x)} `;
      out.push(d);
    }
    return out;
  }, [seed]);
  const dx = Math.sin(f / 90) * 14;
  const dy = (f * 0.35) % sel;
  return (
    <AbsoluteFill style={{ background: "#070707", overflow: "hidden" }}>
      <svg width={W} height={H} style={{ position: "absolute", transform: `perspective(1400px) rotateX(9deg) scale(1.22) translate(${dx}px, ${dy - sel}px)`, opacity: 0.82 }}>
        {paths.map((d, i) => (
          <path key={i} d={d} stroke="#f2f2f2" strokeWidth={6.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </svg>
      {/* vinyet: tengah lebih terang, tepi gelap */}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 35%, rgba(0,0,0,.78) 100%)" }} />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ butiran film (berganti tiap 2 frame)
export const Butiran: React.FC<{ kuat?: number }> = ({ kuat = 0.13 }) => {
  const f = useCurrentFrame();
  const s = Math.floor(f / 2) % 50;
  return (
    <AbsoluteFill style={{ pointerEvents: "none", mixBlendMode: "overlay", opacity: kuat }}>
      <svg width={W} height={H}>
        <filter id={`grain${s}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={s} />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width={W} height={H} filter={`url(#grain${s})`} />
      </svg>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ tepi kertas sobek (poligon bergerigi, deterministik)
const sobek = (w: number, h: number, kasar: number, seed: string) => {
  const pts: string[] = [];
  const step = 7;
  // sobekan alami: gelombang besar tak beraturan (lebar pinggir kertas berubah-ubah) + gerigi kecil
  const halus = (i: number) => {
    const a = Math.floor(i / 14);
    const u = (i % 14) / 14;
    const e = u * u * (3 - 2 * u);
    return random(`${seed}-g${a}`) * (1 - e) + random(`${seed}-g${a + 1}`) * e;
  };
  const r = (i: number) => (0.65 * halus(i) + 0.35 * random(`${seed}-${i}`)) * kasar;
  let i = 0;
  for (let x = 0; x <= w; x += step) pts.push(`${x}px ${r(i++)}px`);
  for (let y = 0; y <= h; y += step) pts.push(`${w - r(i++)}px ${y}px`);
  for (let x = w; x >= 0; x -= step) pts.push(`${x}px ${h - r(i++)}px`);
  for (let y = h; y >= 0; y -= step) pts.push(`${r(i++)}px ${y}px`);
  return `polygon(${pts.join(",")})`;
};

/**
 * Bingkai foto/klip: kertas putih bertepi sobek + foto bergradasi gelap (teal-oranye pudar), vinyet, zoom pelan (Ken Burns).
 * `masuk` = frame bingkai masuk (meluncur dari bawah sambil berputar); `durasi` = lama tampil (frame).
 */
export const BingkaiSobek: React.FC<{ src: string; masuk: number; durasi: number; seed: string; miring?: number; video?: boolean; isi?: React.ReactNode; children?: React.ReactNode }> = ({ src, masuk, durasi, seed, miring, isi, children }) => {
  const f = useCurrentFrame();
  const bw = 1000;
  const bh = 1580;
  const rot = miring ?? (random(`${seed}-rot`) - 0.5) * 3;
  const t = jalan(f, masuk, masuk + 7);
  const y = interpolate(t, [0, 1], [H * 0.9, 0]);
  const r = interpolate(t, [0, 1], [rot + (random(`${seed}-r0`) > 0.5 ? 7 : -7), rot]);
  const zoom = interpolate(f, [masuk, masuk + durasi], [1.06, 1.16], { extrapolateRight: "clamp" });
  const geser = interpolate(f, [masuk, masuk + durasi], [0, (random(`${seed}-kb`) - 0.5) * 50], { extrapolateRight: "clamp" });
  const kertas = useMemo(() => sobek(bw, bh, 26, `${seed}-k`), [seed]);
  const foto = useMemo(() => sobek(bw - 36, bh - 36, 12, `${seed}-f`), [seed]);
  return (
    <div style={{ position: "absolute", left: (W - bw) / 2, top: (H - bh) / 2 + 40, width: bw, height: bh, transform: `translateY(${y}px) rotate(${r}deg)`, filter: "drop-shadow(0 18px 30px rgba(0,0,0,.75))" }}>
      <div style={{ position: "absolute", inset: 0, background: "#f3f1ec", clipPath: kertas }} />
      <div style={{ position: "absolute", left: 18, top: 18, width: bw - 36, height: bh - 36, clipPath: foto, overflow: "hidden", background: "#111" }}>
        {isi ? (
          <div style={{ position: "absolute", inset: 0, filter: "contrast(1.18) saturate(0.72) brightness(0.78)" }}>{isi}</div>
        ) : (
          <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${zoom}) translateX(${geser}px)`, filter: "contrast(1.18) saturate(0.72) brightness(0.78)" }} />
        )}
        {/* gradasi teal (bayangan) – oranye (terang) + vinyet di dalam foto */}
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(20,60,70,.35), rgba(255,150,70,.12) 55%, rgba(10,30,40,.45))", mixBlendMode: "soft-light" }} />
        <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 45%, rgba(0,0,0,.65) 100%)" }} />
      </div>
      {children}
    </div>
  );
};

// ------------------------------------------------------------------ ikon garis putih
export const Ikon: React.FC<{ jenis: "uang" | "mahkota" | "dokumen"; at: number; x: number; y: number; ukuran?: number }> = ({ jenis, at, x, y, ukuran = 86 }) => {
  const f = useCurrentFrame();
  const s = interpolate(f, [at, at + 5, at + 8], [0, 1.18, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const st = { stroke: "#fff", strokeWidth: 5, fill: "none", strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  return (
    <svg width={ukuran} height={ukuran * 0.62} viewBox="0 0 100 62" style={{ position: "absolute", left: x, top: y, transform: `scale(${s})`, filter: "drop-shadow(0 3px 6px rgba(0,0,0,.7))" }}>
      {jenis === "uang" ? (
        <>
          <rect x="4" y="6" width="92" height="50" rx="6" {...st} />
          <rect x="12" y="14" width="76" height="34" rx="3" {...st} strokeWidth={3} />
          <text x="50" y="42" textAnchor="middle" fontSize="28" fontWeight={900} fill="#fff" fontFamily={SANS}>$</text>
        </>
      ) : jenis === "mahkota" ? (
        <path d="M12 52 L8 14 L30 32 L50 8 L70 32 L92 14 L88 52 Z" {...st} />
      ) : (
        <>
          <rect x="22" y="4" width="56" height="54" rx="4" {...st} />
          <path d="M32 20 H68 M32 31 H68 M32 42 H56" {...st} strokeWidth={4} />
        </>
      )}
    </svg>
  );
};

// ------------------------------------------------------------------ teks kinetik dua lapis, muncul per huruf
export type Segmen = { t: string; gaya: "besar" | "serif"; warna?: "putih" | "abu" | "pink" };
/**
 * `baris` = daftar baris; tiap baris berisi segmen (kata kunci besar sans tebal / kata sambung serif miring).
 * Huruf muncul satu per satu (`laju` frame per huruf) dari kabur ke tajam; `sampai` = frame semua teks memudar.
 */
export const TeksKinetik: React.FC<{ baris: Segmen[][]; mulai: number; sampai: number; y: number; laju?: number; besar?: number }> = ({ baris, mulai, sampai, y, laju = 0.9, besar = 82 }) => {
  const f = useCurrentFrame();
  const keluar = 1 - jalan(f, sampai - 6, sampai);
  // ukuran huruf menyesuaikan baris terpanjang agar tidak keluar layar
  const maks = Math.max(...baris.map((b) => b.reduce((a, x) => a + (x.gaya === "besar" ? x.t.length : x.t.length * 0.42) + 0.4, 0)));
  besar = Math.min(besar, 980 / (maks * 0.76));
  let idx = 0;
  return (
    <div style={{ position: "absolute", left: 40, right: 40, top: y, textAlign: "center", opacity: keluar }}>
      {baris.map((b, bi) => (
        <div key={bi} style={{ lineHeight: 1.04, whiteSpace: "nowrap" }}>
          {b.map((s, si) => {
            const besarSeg = s.gaya === "besar";
            const warna = WARNA[s.warna ?? (besarSeg ? "putih" : "putih")];
            return (
              <span
                key={si}
                style={{
                  fontFamily: besarSeg ? SANS : SERIF,
                  fontWeight: besarSeg ? 800 : 400,
                  fontStyle: besarSeg ? "normal" : "italic",
                  fontSize: besarSeg ? besar : besar * 0.56,
                  letterSpacing: besarSeg ? "0.01em" : "0",
                  color: warna,
                  textTransform: besarSeg ? "uppercase" : "none",
                  textShadow: "0 4px 18px rgba(0,0,0,.85), 0 0 2px rgba(0,0,0,.6)",
                  marginRight: si < b.length - 1 ? (besarSeg ? 18 : 12) : 0,
                }}
              >
                {[...s.t].map((c, ci) => {
                  const at = mulai + idx++ * laju;
                  const u = jalan(f, at, at + 6);
                  return (
                    <span key={ci} style={{ display: "inline-block", opacity: u, filter: `blur(${(1 - u) * 9}px)`, transform: `translateY(${(1 - u) * 10}px)`, whiteSpace: "pre" }}>
                      {c}
                    </span>
                  );
                })}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
};

// ------------------------------------------------------------------ kartu bukti
/** `[[kata]]` di judul = distabilo kuning */
const Stabilo: React.FC<{ teks: string; f: number; mulai: number }> = ({ teks, f, mulai }) => {
  const bagian = teks.split(/(\[\[.*?\]\])/);
  let n = 0;
  return (
    <>
      {bagian.map((b, i) => {
        if (!b.startsWith("[[")) return <span key={i}>{b}</span>;
        const u = jalan(f, mulai + 6 + n * 4, mulai + 14 + n * 4);
        n++;
        return (
          <span key={i} style={{ backgroundImage: `linear-gradient(${WARNA.stabilo}, ${WARNA.stabilo})`, backgroundRepeat: "no-repeat", backgroundSize: `${u * 100}% 88%`, backgroundPosition: "0 60%", borderRadius: 4, padding: "0 3px", boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" }}>
            {b.slice(2, -2)}
          </span>
        );
      })}
    </>
  );
};
export type Kartu =
  | { jenis: "berita"; sumber: string; tanggal: string; judul: string }
  | { jenis: "hitungan" | "data" | "perbandingan"; label?: string; judul: string; rincian?: string }
  | { jenis: "kutipan"; kutipan: string; nama: string; jabatan?: string; sumber?: string };
export const KartuBukti: React.FC<{ kartu: Kartu; mulai: number; sampai: number; y: number }> = ({ kartu, mulai, sampai, y }) => {
  const f = useCurrentFrame();
  const u = jalan(f, mulai, mulai + 8, Easing.out(Easing.back(1.4)));
  const keluar = 1 - jalan(f, sampai - 5, sampai);
  const garis = kartu.jenis === "berita" ? WARNA.merah : kartu.jenis === "hitungan" ? WARNA.biru : WARNA.hijau;
  const mint = kartu.jenis === "kutipan" || kartu.jenis === "data" || kartu.jenis === "perbandingan";
  return (
    <div
      style={{
        position: "absolute",
        left: 120,
        width: 840,
        top: y,
        transform: `translateY(${(1 - u) * 50}px) scale(${0.96 + 0.04 * u})`,
        opacity: Math.min(u, keluar),
        background: mint ? "#e4f3ec" : "#f6f7f9",
        borderRadius: 16,
        padding: "28px 34px 28px 30px",
        boxShadow: "0 22px 50px rgba(0,0,0,.55)",
        fontFamily: SANS,
        color: "#121417",
        display: "flex",
        gap: 22,
      }}
    >
      {kartu.jenis !== "kutipan" ? <div style={{ width: 6, borderRadius: 3, background: garis, flexShrink: 0 }} /> : null}
      <div style={{ flex: 1 }}>
        {kartu.jenis === "berita" ? (
          <>
            <div style={{ fontSize: 22, fontWeight: 700, color: WARNA.merah, letterSpacing: "0.02em" }}>
              {kartu.sumber.toUpperCase()} <span style={{ color: "#8a8f98", fontWeight: 600 }}>· {kartu.tanggal}</span>
            </div>
            <div style={{ fontSize: 40, fontWeight: 800, lineHeight: 1.22, marginTop: 10 }}>
              <Stabilo teks={kartu.judul} f={f} mulai={mulai} />
            </div>
          </>
        ) : kartu.jenis === "kutipan" ? (
          <>
            <div style={{ fontSize: 76, lineHeight: 0.6, color: WARNA.hijau, fontWeight: 900, fontFamily: SERIF }}>&ldquo;</div>
            <div style={{ fontSize: 34, fontWeight: 700, lineHeight: 1.28, marginTop: 6 }}>
              <Stabilo teks={kartu.kutipan} f={f} mulai={mulai} />
            </div>
            <div style={{ fontSize: 24, fontWeight: 800, marginTop: 14 }}>{kartu.nama}</div>
            {kartu.jabatan ? <div style={{ fontSize: 20, color: "#5b616b" }}>{kartu.jabatan}</div> : null}
            {kartu.sumber ? <div style={{ fontSize: 18, color: "#8a8f98" }}>Sumber: {kartu.sumber}</div> : null}
          </>
        ) : (
          <>
            <div style={{ fontSize: 22, fontWeight: 800, color: garis, letterSpacing: "0.04em" }}>{(kartu.label ?? kartu.jenis).toUpperCase()}</div>
            <div style={{ fontSize: 40, fontWeight: 800, lineHeight: 1.22, marginTop: 10 }}>
              <Stabilo teks={kartu.judul} f={f} mulai={mulai} />
            </div>
            {kartu.rincian ? <div style={{ fontSize: 20, color: "#5b616b", marginTop: 12 }}>{kartu.rincian}</div> : null}
          </>
        )}
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ kursor mouse yang bergerak lalu "mengklik"
export const Kursor: React.FC<{ dari: [number, number]; ke: [number, number]; mulai: number; klik: number; sampai: number }> = ({ dari, ke, mulai, klik, sampai }) => {
  const f = useCurrentFrame();
  if (f < mulai || f > sampai) return null;
  const u = jalan(f, mulai, klik - 2, Easing.inOut(Easing.cubic));
  const x = interpolate(u, [0, 1], [dari[0], ke[0]]);
  const yy = interpolate(u, [0, 1], [dari[1], ke[1]]) - Math.sin(u * Math.PI) * 60;
  const tekan = f >= klik && f < klik + 4 ? 0.82 : 1;
  return (
    <svg width={46} height={62} viewBox="0 0 23 31" style={{ position: "absolute", left: x, top: yy, transform: `scale(${tekan})`, transformOrigin: "0 0", filter: "drop-shadow(0 2px 3px rgba(0,0,0,.6))" }}>
      <path d="M1 1 L1 25 L7 19 L11 29 L15 27 L11 18 L19 18 Z" fill="#111" stroke="#fff" strokeWidth={1.6} strokeLinejoin="round" />
    </svg>
  );
};

// ------------------------------------------------------------------ kilat putih singkat saat ganti gambar
export const Kilat: React.FC<{ at: number }> = ({ at }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [at, at + 1, at + 4], [0, 0.55, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return o > 0 ? <AbsoluteFill style={{ background: "#fff", opacity: o, mixBlendMode: "screen" }} /> : null;
};

export const useUkuran = () => useVideoConfig();
