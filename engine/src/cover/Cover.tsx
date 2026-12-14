/**
 * Sampul (cover/thumbnail) 1080×1920 untuk YouTube Shorts, TikTok, Reels Instagram & Facebook.
 * Latar = frame terbaik dari video. Teks besar diletakkan di kotak tengah 1080×1080 (y 420–1500) karena grid
 * profil Instagram/Facebook memotong sampul menjadi persegi, dan UI TikTok menutup bagian bawah.
 * Dibuat oleh `npm run ainemo -- paket <slug>`.
 */
import { loadFont as loadJakarta } from "@remotion/google-fonts/PlusJakartaSans";
import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { z } from "zod";

const { fontFamily: jakarta } = loadJakarta("normal", { weights: ["700", "800"], subsets: ["latin"] });

export const coverSchema = z.object({
  bg: z.string(),
  series: z.string().default(""),
  title: z.string(),
  accent: z.string().default(""),
  kicker: z.string().default(""),
  color: z.string().default("#6fd3ff"),
});
export type CoverProps = z.infer<typeof coverSchema>;

export const Cover: React.FC<CoverProps> = ({ bg, series, title, accent, kicker, color }) => {
  const words = title.split(/\s+/);
  const size = title.length > 26 ? 104 : title.length > 16 ? 124 : 150;
  return (
    <AbsoluteFill style={{ background: "#02040a", fontFamily: jakarta }}>
      <Img src={staticFile(bg)} style={{ width: "100%", height: "100%", objectFit: "cover", filter: "saturate(1.1) contrast(1.05)" }} />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(2,4,10,.55) 0%, rgba(2,4,10,.15) 22%, rgba(2,4,10,.2) 55%, rgba(2,4,10,.85) 100%)" }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 50%, rgba(2,4,10,0) 35%, rgba(2,4,10,.55) 100%)" }} />
      {/* logo sudah ada di frame video (pojok kanan atas), jadi tidak digambar ulang */}
      <div style={{ position: "absolute", left: 70, right: 70, top: 470, display: "flex", flexDirection: "column", alignItems: "center", gap: 28, textAlign: "center" }}>
        {series ? (
          <div style={{ background: color, color: "#06101c", fontWeight: 800, fontSize: 46, letterSpacing: 6, padding: "10px 30px", borderRadius: 16, textTransform: "uppercase" }}>{series}</div>
        ) : null}
        <div style={{ color: "#fff", fontWeight: 800, fontSize: size, lineHeight: 1.02, textTransform: "uppercase", textShadow: "0 10px 40px rgba(0,0,0,.75), 0 3px 8px rgba(0,0,0,.8)", WebkitTextStroke: "2px rgba(0,0,0,.25)" }}>
          {words.map((w, i) => (
            <span key={i} style={{ color: accent && w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "") === accent.toLowerCase() ? color : "#fff" }}>
              {w}
              {i < words.length - 1 ? " " : ""}
            </span>
          ))}
        </div>
        {kicker ? (
          <div style={{ background: "rgba(5,9,18,.82)", border: "2px solid rgba(255,255,255,.16)", borderTop: `6px solid ${color}`, borderRadius: 22, color: "#fff", fontWeight: 700, fontSize: 52, padding: "16px 34px" }}>{kicker}</div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};
