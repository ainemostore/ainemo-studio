/**
 * HUD DATA studio Geografi 3D Maps (keputusan pemilik 2026-12-16): HANYA angka besar + satuan, nama lokasi + koordinat,
 * dan bar data — tanpa paragraf. Pengecualian aturan "di layar hanya logo + subtitle", khusus studio geografi-3d
 * (templat geografi dikunci validator ke studio ini). Ditandai `data-qa-hud` agar pemeriksa QA tidak mencatatnya sebagai
 * teks liar, tetapi tetap ikut cek tabrakan dengan subtitle (`data-qa-label`).
 * Plus <TembusAwan>: kamera menembus lapisan awan (transisi dari angkasa ke medan tanpa potongan terlihat).
 */
import React from "react";
import { AbsoluteFill } from "remotion";
import { FONT_JAKARTA, FONT_MONO } from "../fonts.ts";
import { clamp01, easeInOut, rnd } from "./look.ts";

const jakarta = FONT_JAKARTA();
const mono = FONT_MONO();

/** 193 → "193", 12262 → "12.262", 3.5 → "3,5" (format Indonesia) */
export const angkaID = (v: number, desimal = 0) =>
  v.toLocaleString("id-ID", { minimumFractionDigits: desimal, maximumFractionDigits: desimal });

export type HudIsi = {
  kicker?: string;
  /** angka besar (dihitung naik) atau teks besar (nama tempat) */
  angka?: number;
  teks?: string;
  satuan?: string;
  desimal?: number;
  sub?: string;
  bar?: { kiri: string; kanan: string };
};

/** `muncul` 0..1 (masuk/keluar), `hitung` 0..1 (angka naik & isi bar) */
export const HudData: React.FC<{ isi: HudIsi; muncul: number; hitung: number; accent?: string }> = ({ isi, muncul, hitung, accent = "#ffb347" }) => {
  if (muncul <= 0.001) return null;
  const m = easeInOut(clamp01(muncul));
  const slide = (1 - m) * -40;
  // kuantisasi hitungan ke 10 langkah rapi (~4-6 frame per langkah) agar digit tidak bergetar kacau 30 fps / memicu kedip QA (2026-12-20)
  const pRaw = easeInOut(clamp01(hitung));
  const pStep = pRaw >= 0.99 ? 1 : Math.max(0.08, Math.floor(pRaw * 10) / 10);
  const nilai = (() => {
    if (isi.angka === undefined) return null;
    if (pStep >= 1) return isi.angka;
    const raw = isi.angka * pStep;
    const des = isi.desimal ?? 0;
    if (des > 0) return raw;
    // bulatkan angka besar ke kelipatan rapi selama naik agar digit belakang tidak berkedip liar
    const abs = Math.abs(isi.angka);
    const bulat = abs >= 100000 ? 10000 : abs >= 10000 ? 1000 : abs >= 1000 ? 100 : abs >= 100 ? 10 : 1;
    return Math.round(raw / bulat) * bulat;
  })();
  const besar = isi.teks ?? (nilai !== null ? angkaID(nilai, isi.desimal ?? 0) : "");
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* gradasi gelap tipis di atas agar HUD terbaca di atas citra terang */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 760, background: "linear-gradient(180deg, rgba(3,6,12,.62) 0%, rgba(3,6,12,.25) 55%, rgba(3,6,12,0) 100%)", opacity: m }} />
      <div data-qa-hud="" data-qa-label="" style={{ position: "absolute", left: 72, top: 190, opacity: m, transform: `translateX(${slide}px)`, color: "#fff" }}>
        {isi.kicker ? (
          <div style={{ fontFamily: mono, fontWeight: 700, fontSize: 28, letterSpacing: "0.32em", color: accent, textTransform: "uppercase", marginBottom: 14 }}>
            <span style={{ display: "inline-block", width: 34, height: 3, background: accent, verticalAlign: "middle", marginRight: 16, transform: "translateY(-4px)" }} />
            {isi.kicker}
          </div>
        ) : null}
        <div style={{ display: "flex", alignItems: "baseline", gap: 18, textShadow: "0 6px 30px rgba(0,0,0,.55)" }}>
          <span style={{ fontFamily: jakarta, fontWeight: 800, fontSize: isi.teks ? 112 : 168, lineHeight: 0.95, fontVariantNumeric: "tabular-nums", letterSpacing: "-0.02em" }}>{besar}</span>
          {isi.satuan ? <span style={{ fontFamily: jakarta, fontWeight: 800, fontSize: 64, color: accent }}>{isi.satuan}</span> : null}
        </div>
        {isi.sub ? <div style={{ fontFamily: mono, fontWeight: 500, fontSize: 27, letterSpacing: "0.12em", color: "rgba(235,240,248,.82)", marginTop: 18, textTransform: "uppercase" }}>{isi.sub}</div> : null}
        {isi.bar ? (
          <div style={{ marginTop: 30, width: 560 }}>
            <div style={{ position: "relative", height: 4, background: "rgba(255,255,255,.18)" }}>
              <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${clamp01(hitung) * 100}%`, background: accent, boxShadow: `0 0 18px ${accent}` }} />
              <div style={{ position: "absolute", left: `${clamp01(hitung) * 100}%`, top: -7, width: 18, height: 18, marginLeft: -9, borderRadius: 9, background: "#fff", boxShadow: `0 0 22px ${accent}` }} />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontFamily: mono, fontWeight: 500, fontSize: 22, letterSpacing: "0.14em", color: "rgba(235,240,248,.7)", marginTop: 14, textTransform: "uppercase" }}>
              <span>{isi.bar.kiri}</span>
              <span>{isi.bar.kanan}</span>
            </div>
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

/** kamera menembus awan: `k` 0..1 kepekatan, `t` detik (gumpalan bergerak keluar seperti terbang menembus) */
export const TembusAwan: React.FC<{ k: number; t: number }> = ({ k, t }) => {
  if (k <= 0.001) return null;
  const blobs = Array.from({ length: 14 }, (_, i) => {
    const a = rnd(i, 7) * Math.PI * 2;
    const life = ((t * 0.9 + rnd(i, 8)) % 1 + 1) % 1;
    const r = 120 + life * 900;
    const x = 540 + Math.cos(a) * r;
    const y = 960 + Math.sin(a) * r * 1.4;
    const s = 500 + life * 1300 * (0.6 + rnd(i, 9));
    return { x, y, s, o: Math.sin(Math.PI * life) * (0.55 + 0.45 * rnd(i, 10)) };
  });
  return (
    <AbsoluteFill style={{ pointerEvents: "none", opacity: clamp01(k * 1.25) }}>
      {blobs.map((b, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: b.x - b.s / 2,
            top: b.y - b.s / 2,
            width: b.s,
            height: b.s,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(246,249,255,.95) 0%, rgba(228,236,248,.65) 38%, rgba(220,230,245,0) 70%)",
            opacity: b.o,
            filter: "blur(18px)",
          }}
        />
      ))}
      <div style={{ position: "absolute", inset: 0, background: "rgba(232,238,247,1)", opacity: clamp01((k - 0.55) / 0.45) * 0.8 }} />
    </AbsoluteFill>
  );
};

/**
 * Transisi bersih Geografi v2.1 (pemilik 2026-12-17: tanpa kabut/kotak transparan): layar meredup ke biru angkasa gelap
 * dari tepi ke tengah lalu terbuka lagi. `k` 0..1..0.
 */
export const CelupGelap: React.FC<{ k: number }> = ({ k }) => {
  if (k <= 0.001) return null;
  const m = clamp01(k);
  const r = 70 - 60 * m;
  return (
    <AbsoluteFill
      style={{
        pointerEvents: "none",
        background: `radial-gradient(ellipse at 50% 48%, rgba(2,6,15,${0.55 * m}) ${Math.max(0, r - 30)}%, rgba(2,6,15,${Math.min(1, m * 1.15)}) ${r + 25}%)`,
      }}
    />
  );
};
