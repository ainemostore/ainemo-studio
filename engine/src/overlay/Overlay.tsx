/**
 * Overlay 2D: logo kanan atas + subtitle per kata (tanpa kotak latar).
 * Tidak ada teks lain — sesuai brief, satu-satunya teks adalah subtitle.
 */
import type { Caption } from "@remotion/captions";
import { lookGelap } from "../cinematic/look-geo.ts";
import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Img, cancelRender, continueRender, delayRender, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { FONT_INTER, FONT_JAKARTA } from "../fonts.ts";

const jakarta = FONT_JAKARTA();
export const inter = FONT_INTER();

/** kecerahan rata-rata piksel logo (berbobot alpha): logo terang butuh bayangan gelap, logo gelap butuh glow terang */
const useLogoTone = (src: string) => {
  const [tone, setTone] = useState<"light" | "dark" | null>(null);
  const [handle] = useState(() => delayRender("mengukur warna logo"));
  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      const w = 64;
      const h = Math.max(1, Math.round((img.naturalHeight / img.naturalWidth) * w));
      const cv = document.createElement("canvas");
      cv.width = w;
      cv.height = h;
      const ctx = cv.getContext("2d");
      if (!ctx) return cancelRender(new Error("canvas 2D tidak tersedia untuk mengukur logo"));
      ctx.drawImage(img, 0, 0, w, h);
      const d = ctx.getImageData(0, 0, w, h).data;
      let lum = 0;
      let alpha = 0;
      for (let i = 0; i < d.length; i += 4) {
        const al = d[i + 3] / 255;
        lum += (al * (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2])) / 255;
        alpha += al;
      }
      setTone(alpha > 0 && lum / alpha > 0.6 ? "light" : "dark");
      continueRender(handle);
    };
    img.onerror = () => cancelRender(new Error(`logo gagal dimuat: ${src}`));
    img.src = src;
  }, [src, handle]);
  return tone;
};

const LOGO_SHADOW = {
  // logo putih/terang: bayangan gelap lembut → tetap terbaca di dinding putih & langit cerah
  light: "drop-shadow(0 3px 4px rgba(20,24,40,0.55)) drop-shadow(0 0 14px rgba(20,24,40,0.35))",
  // logo hitam/gelap: glow putih tipis → tetap terbaca di adegan gelap
  dark: "drop-shadow(0 0 6px rgba(255,255,255,0.85)) drop-shadow(0 0 14px rgba(255,255,255,0.45))",
};

export const Logo: React.FC = () => {
  const src = staticFile("brand/logo.png");
  const tone = useLogoTone(src);
  if (!tone) return null;
  return (
    <Img
      name="Logo"
      src={src}
      style={{
        position: "absolute",
        top: 54,
        right: 42,
        width: 200,
        filter: LOGO_SHADOW[tone],
      }}
    />
  );
};

export const SUBTITLE = {
  fontSize: 60,
  /** titik tengah vertikal subtitle (px dari atas) — diturunkan (revisi pemilik 2026-12-12), masih di atas teks keterangan UI TikTok/Reels (±1650+) */
  centerY: 1560,
  maxWidth: 880,
  /** kata yang belum diucapkan */
  color: "#ffffff",
  /** kata yang sudah diucapkan */
  spoken: "#ffd54a",
  /** isian berjalan kata aktif (gradien kiri → kanan) */
  activeFrom: "#ffe36e",
  activeTo: "#ff8a3d",
  stroke: "#14161f",
  strokeW: 10,
};

type Token = { text: string; fromMs: number; toMs: number };
type Page = { startMs: number; endMs: number; tokens: Token[] };

/**
 * Paging subtitle: halaman baru saat akhir kalimat, jeda > 600 ms,
 * > 30 karakter, > 6 kata, atau halaman sudah > 2.4 dtk.
 */
export const makePages = (captions: Caption[]): Page[] => {
  const pages: Page[] = [];
  for (const c of captions) {
    const word = c.text.trim();
    if (!word) continue;
    const cur = pages[pages.length - 1];
    const last = cur?.tokens[cur.tokens.length - 1];
    // sambungan Whisper tanpa spasi ("9" + ".289", "Trans" + "-Siberia") = satu kata (2026-12-22: dulu tampil "9 .289")
    if (last && /^(?:[.,]\d|-\p{L})/u.test(c.text)) {
      last.text += word;
      last.toMs = c.endMs;
      cur.endMs = c.endMs;
      continue;
    }
    const chars = cur ? cur.tokens.reduce((a, t) => a + t.text.length + 1, 0) : 0;
    const fresh =
      !cur ||
      !last ||
      /[.!?…]$/.test(last.text) ||
      c.startMs - last.toMs > 600 ||
      chars + word.length > 30 ||
      cur.tokens.length >= 6 ||
      (c.startMs - cur.startMs > 2400 && cur.tokens.length >= 2);
    const tk = { text: word, fromMs: c.startMs, toMs: c.endMs };
    if (fresh) pages.push({ startMs: c.startMs, endMs: c.endMs, tokens: [tk] });
    else {
      cur.tokens.push(tk);
      cur.endMs = c.endMs;
    }
  }
  // hindari halaman berisi satu kata di tengah kalimat ("…lebih" | "keras"): pinjam kata terakhir halaman sebelumnya
  for (let i = 1; i < pages.length; i++) {
    const p = pages[i];
    const prev = pages[i - 1];
    const prevLast = prev.tokens[prev.tokens.length - 1];
    if (p.tokens.length === 1 && prev.tokens.length >= 3 && !/[.!?…]$/.test(prevLast.text) && p.tokens[0].fromMs - prevLast.toMs <= 600) {
      prev.tokens.pop();
      prev.endMs = prev.tokens[prev.tokens.length - 1].toMs;
      p.tokens.unshift(prevLast);
      p.startMs = prevLast.fromMs;
    }
  }
  return pages;
};

/** tampilkan tanpa titik/koma di ujung kata (tanda tanya & seru tetap) */
const display = (w: string) => w.replace(/[.,;:]+$/g, "");

export const Subtitles: React.FC<{ captions: Caption[] }> = ({ captions }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ms = (frame / fps) * 1000;
  const pages = useMemo(() => makePages(captions), [captions]);
  const idx = pages.findIndex((p, i) => ms >= p.startMs && ms < (pages[i + 1]?.startMs ?? Infinity));
  if (idx < 0) return null;
  const page = pages[idx];
  // sembunyikan halaman bila jeda panjang setelah kata terakhir
  if (ms > page.endMs + 700) return null;
  const pageFrame = frame - Math.round((page.startMs / 1000) * fps);
  const enter = spring({ frame: pageFrame, fps, config: { damping: 14, stiffness: 220, mass: 0.5 } });

  // UJI COBA look Geografi A (belum di-ACC)
  const A = lookGelap();
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        data-qa-sub=""
        style={{
          position: "absolute",
          left: (1080 - SUBTITLE.maxWidth) / 2,
          width: SUBTITLE.maxWidth,
          top: SUBTITLE.centerY,
          transform: `translateY(-50%) scale(${interpolate(enter, [0, 1], [0.88, 1])})`,
          opacity: enter,
          textAlign: "center",
          fontFamily: jakarta,
          fontWeight: 800,
          fontSize: A ? 50 : SUBTITLE.fontSize,
          lineHeight: A ? 1.14 : 1.15,
          letterSpacing: A ? -0.2 : -0.3,
          // spasi lebar: outline + kata aktif yang membesar tidak boleh menelan celah antarkata
          wordSpacing: A ? 0 : 16,
          textTransform: undefined,
        }}
      >
        {page.tokens.map((tk, i) => {
          const active = ms >= tk.fromMs && ms < tk.toMs;
          const spoken = ms >= tk.toMs;
          const wf = frame - Math.round((tk.fromMs / 1000) * fps);
          const pop = active ? spring({ frame: wf, fps, config: { damping: 12, stiffness: 300, mass: 0.4 } }) : 0;
          // isian warna berjalan di dalam kata aktif, mengikuti durasi kata dari Whisper
          const fill = active ? interpolate(ms, [tk.fromMs, Math.max(tk.fromMs + 120, tk.toMs - 40)], [0, 100], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
          const text = display(tk.text);
          return (
            <React.Fragment key={`${tk.fromMs}-${i}`}>
              {i > 0 ? " " : null}
              <span
                style={{
                  position: "relative",
                  display: "inline-block",
                  transform: `scale(${1 + pop * (A ? 0.08 : 0.06)}) translateY(${-pop * (A ? 4 : 3)}px)`,
                  // look A: jarak tetap di sisi kata (kata aktif yang membesar tidak menelan spasi)
                  margin: A ? "0 0.11em" : undefined,
                  transformOrigin: "50% 60%",
                }}
              >
                {/* lapis dasar: outline tebal + bayangan, tanpa kotak latar */}
                <span
                  style={{
                    color: A ? "#ffffff" : spoken ? SUBTITLE.spoken : SUBTITLE.color,
                    WebkitTextStroke: `${A ? SUBTITLE.strokeW + 1 : SUBTITLE.strokeW}px ${A ? "#05080d" : SUBTITLE.stroke}`,
                    paintOrder: "stroke fill",
                    textShadow: A ? "0 8px 22px rgba(0,0,0,0.75), 0 0 2px rgba(0,0,0,0.9)" : "0 6px 16px rgba(0,0,0,0.42)",
                  }}
                >
                  {text}
                </span>
                {/* lapis warna berjalan: gradien yang terbuka dari kiri ke kanan */}
                {active ? (
                  <span
                    aria-hidden
                    style={{
                      position: "absolute",
                      left: 0,
                      top: 0,
                      backgroundImage: `linear-gradient(90deg, ${SUBTITLE.activeFrom}, ${SUBTITLE.activeTo})`,
                      WebkitBackgroundClip: "text",
                      backgroundClip: "text",
                      WebkitTextFillColor: "transparent",
                      clipPath: `inset(0 ${100 - fill}% 0 0)`,
                    }}
                  >
                    {text}
                  </span>
                ) : null}
              </span>
            </React.Fragment>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
