/**
 * SUBTITLE khas studio 3D Explainer Documentary (keputusan pemilik 2026-12-18 no. 3): gaya video "yapping guy".
 * Kata kunci = sans tebal HURUF BESAR (putih; kata aktif merah muda; kata yang belum diucapkan abu-abu),
 * kata sambung = serif miring kecil. Kata aktif muncul PER HURUF mengikuti durasi kata dari Whisper.
 * Tetap: per kata, sinkron Whisper, TANPA kotak latar (outline + bayangan), posisi sama dengan subtitle studio lain.
 */
import type { Caption } from "@remotion/captions";
import React, { useMemo } from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { makePages, SUBTITLE } from "../overlay/Overlay.tsx";
import { SANS, SERIF, WARNA } from "../kolase/komponen.tsx";

/** kata sambung/fungsi → serif miring kecil */
const SAMBUNG = new Set(
  "yang dan di ke dari itu ini untuk dengan karena tapi atau juga sudah akan pada oleh dalam bisa ada adalah jadi kalau saat lalu lebih masih hanya setiap bagi tentang seperti agar supaya sebagai tidak bukan pun kok sih deh nah eh lo gue kamu kita kami mereka ia dia nya the of and a to in"
    .split(" "),
);
const bersih = (w: string) => w.replace(/[.,;:]+$/g, "");
const kunci = (w: string) => w.toLowerCase().replace(/[^a-z0-9à-ÿ-]/g, "");

export const SubtitlesDokumenter: React.FC<{ captions: Caption[] }> = ({ captions }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ms = (frame / fps) * 1000;
  const pages = useMemo(() => makePages(captions), [captions]);
  const idx = pages.findIndex((p, i) => ms >= p.startMs && ms < (pages[i + 1]?.startMs ?? Infinity));
  if (idx < 0) return null;
  const page = pages[idx];
  if (ms > page.endMs + 700) return null;
  const pf = frame - Math.round((page.startMs / 1000) * fps);
  const enter = spring({ frame: pf, fps, config: { damping: 16, stiffness: 240, mass: 0.5 } });
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        data-qa-sub=""
        style={{
          position: "absolute",
          left: (1080 - SUBTITLE.maxWidth) / 2,
          width: SUBTITLE.maxWidth,
          top: SUBTITLE.centerY,
          transform: `translateY(-50%) translateY(${(1 - enter) * 14}px)`,
          opacity: enter,
          textAlign: "center",
          lineHeight: 1.12,
          wordSpacing: 14,
        }}
      >
        {page.tokens.map((tk, i) => {
          const teks = bersih(tk.text);
          const serif = SAMBUNG.has(kunci(teks));
          const aktif = ms >= tk.fromMs && ms < tk.toMs;
          const sudah = ms >= tk.toMs;
          // per huruf: huruf kata aktif muncul berurutan selama ±70 % durasi kata (paling lama 0,35 dtk)
          const durHuruf = Math.min(350, Math.max(120, (tk.toMs - tk.fromMs) * 0.7));
          const nTampil = aktif ? Math.ceil(interpolate(ms, [tk.fromMs, tk.fromMs + durHuruf], [1, [...teks].length], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })) : [...teks].length;
          const warna = aktif ? WARNA.pink : sudah ? WARNA.putih : WARNA.abu;
          return (
            <React.Fragment key={`${tk.fromMs}-${i}`}>
              {i > 0 ? " " : null}
              <span
                style={{
                  display: "inline-block",
                  fontFamily: serif ? SERIF : SANS,
                  fontStyle: serif ? "italic" : "normal",
                  fontWeight: serif ? 500 : 900,
                  fontSize: serif ? SUBTITLE.fontSize * 0.72 : SUBTITLE.fontSize,
                  textTransform: serif ? "none" : "uppercase",
                  letterSpacing: serif ? 0 : "0.01em",
                  color: warna,
                  WebkitTextStroke: `${serif ? 5 : 7}px ${SUBTITLE.stroke}`,
                  paintOrder: "stroke fill",
                  textShadow: "0 4px 18px rgba(0,0,0,.85), 0 0 3px rgba(0,0,0,.7)",
                  verticalAlign: "baseline",
                }}
              >
                {[...teks].map((c, ci) => (
                  <span key={ci} style={{ opacity: ci < nTampil ? 1 : 0 }}>
                    {c}
                  </span>
                ))}
              </span>
            </React.Fragment>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
