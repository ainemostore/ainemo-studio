/**
 * Label data 2D di atas adegan sinematik: angka besar yang dihitung naik, judul pendek, legenda warna,
 * garis EKG, dan bingkai HUD medis. Diletakkan di zona atas (y 220–760) agar tidak bertabrakan dengan subtitle (y≈1560).
 */
import { loadFont as loadJakarta } from "@remotion/google-fonts/PlusJakartaSans";
import React, { useContext } from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

/**
 * KEPUTUSAN PEMILIK 2026-12-14: di layar animasi HANYA logo brand + subtitle. Semua keterangan teks (judul, angka, label,
 * legenda, langkah, putusan, hitung mundur, HUD suhu, dll.) DIMATIKAN di seluruh video lewat sakelar ini.
 * Jangan diubah tanpa izin pemilik.
 */
export const TEKS_LAYAR = false;

const { fontFamily: jakarta } = loadJakarta("normal", { weights: ["500", "700", "800"], subsets: ["latin"] });

const useAppear = (at: number, until?: number) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const s = spring({ frame: frame - Math.round(at * fps), fps, config: { damping: 18, stiffness: 140, mass: 0.7 } });
  const out = until === undefined ? 1 : interpolate(t, [until - 0.25, until], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return { t, s: t < at ? 0 : s, out };
};

const fmt = (n: number, decimals: number) =>
  n.toLocaleString("id-ID", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

const shadow = "0 6px 30px rgba(0,0,0,.55), 0 2px 6px rgba(0,0,0,.6)";

/** panel kaca gelap berbatas warna — latar semua keterangan agar selalu terbaca di atas adegan 3D */
const panel = (color: string): React.CSSProperties => ({
  background: "linear-gradient(180deg, rgba(10,16,30,.86), rgba(5,9,18,.86))",
  border: "1.5px solid rgba(255,255,255,.14)",
  borderTop: `4px solid ${color}`,
  borderRadius: 24,
  boxShadow: `0 18px 50px rgba(0,0,0,.55), 0 0 30px ${color}22`,
  backdropFilter: "blur(14px)",
});
/** blok warna padat dengan teks gelap (label, kicker, kata aksen) */
const chip = (color: string): React.CSSProperties => ({
  display: "inline-block",
  background: color,
  color: "#06101c",
  fontWeight: 800,
  letterSpacing: 1.5,
  textTransform: "uppercase",
  lineHeight: 1.2,
  padding: "8px 18px",
  borderRadius: 10,
});
/** ukuran teks keterangan menyesuaikan panjang (pendek 32 px → panjang 26 px) */
const labelSize = (text: string) => Math.round(Math.max(24, Math.min(32, 32 - (text.length - 24) * 0.25)));


// ------------------------------------------------------------------ kolom keterangan (anti tabrakan)
const FlowCtx = React.createContext(false);
/**
 * Kolom keterangan: semua label di dalamnya (Stat, Headline, Legend, Verdict, Steps) ditumpuk berurutan dari `top`,
 * jadi TIDAK PERNAH saling tumpang tindih. Label yang muncul/hilang menambah/menyusutkan tingginya secara halus,
 * sehingga label lain bergeser mulus. Batas bawah `bottom` menjaga zona subtitle tetap bersih.
 */
const LabelColumnAsli: React.FC<{ top?: number; bottom?: number; children: React.ReactNode }> = ({ top = 220, bottom = 1420, children }) => (
  <AbsoluteFill style={{ pointerEvents: "none" }}>
    <style>{".lbl-flow > div { position: relative !important; top: auto !important; left: auto !important; right: auto !important; padding-bottom: 18px; }"}</style>
    <div style={{ position: "absolute", top, left: 0, right: 0, maxHeight: bottom - top, display: "flex", flexDirection: "column" }}>
      <FlowCtx.Provider value>{children}</FlowCtx.Provider>
    </div>
  </AbsoluteFill>
);
/** pembungkus label: absolut biasa, atau slot bertumpuk bila berada di dalam LabelColumn (`k` 0..1 = tinggi slot) */
const LabelFill: React.FC<{ k: number; children: React.ReactNode }> = ({ k, children }) => {
  const flow = useContext(FlowCtx);
  if (!flow) return <AbsoluteFill data-qa-label="" style={{ pointerEvents: "none" }}>{children}</AbsoluteFill>;
  const kk = Math.min(1, Math.max(0, k));
  return (
    <div data-qa-label="" style={{ display: "grid", gridTemplateRows: `${kk}fr`, width: "100%" }}>
      <div className="lbl-flow" style={{ minHeight: 0, overflow: kk < 0.995 ? "hidden" : "visible" }}>
        {children}
      </div>
    </div>
  );
};

/** Angka besar yang dihitung naik dari `from` ke `value` mulai detik `at` selama `count` detik */
const StatAsli: React.FC<{
  at: number;
  until?: number;
  value: number;
  from?: number;
  count?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  label: string;
  color: string;
  y?: number;
  size?: number;
  /** teks kecil di atas angka, mis. "hampir" */
  kicker?: string;
}> = ({ at, until, value, from = 0, count = 1.1, decimals = 0, prefix = "", suffix = "", label, color, y = 330, size = 200, kicker }) => {
  const { t, s, out } = useAppear(at, until);
  if (s <= 0.001 || out <= 0) return null;
  const k = interpolate(t, [at, at + count], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const eased = 1 - Math.pow(1 - k, 3);
  const n = from + (value - from) * eased;
  // ukuran angka menyesuaikan panjangnya (tidak pernah melebar keluar panel)
  const finalText = `${prefix}${fmt(value, decimals)}${suffix}`;
  const fs = Math.round(Math.min(size, 860 / Math.max(1, finalText.length * 0.6)));
  return (
    <LabelFill k={s * out}>
      <div
        style={{
          position: "absolute",
          top: y - fs * 0.62 - (kicker ? 56 : 0),
          width: "100%",
          display: "flex",
          justifyContent: "center",
          opacity: s * out,
          transform: `translateY(${(1 - s) * 40}px) scale(${0.92 + 0.08 * s})`,
          filter: `blur(${(1 - s) * 10}px)`,
          fontFamily: jakarta,
        }}
      >
        <div style={{ ...panel(color), padding: "22px 40px 26px", textAlign: "center", maxWidth: 960 }}>
          {kicker ? <div style={{ ...chip(color), fontSize: 28, marginBottom: 10 }}>{kicker}</div> : null}
          <div style={{ fontSize: fs, fontWeight: 800, lineHeight: 1, letterSpacing: -fs * 0.03, color: "#ffffff", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
            {prefix}
            {fmt(n, decimals)}
            <span style={{ color }}>{suffix}</span>
          </div>
          <div style={{ ...chip(color), marginTop: 16, fontSize: labelSize(label), maxWidth: 860, whiteSpace: "normal" }}>{label}</div>
        </div>
      </div>
    </LabelFill>
  );
};

/** Judul pendek; bagian `accent` diberi warna */
const HeadlineAsli: React.FC<{ at: number; until?: number; text: string; accent?: string; color: string; y?: number; size?: number }> = ({
  at,
  until,
  text,
  accent,
  color,
  y = 300,
  size = 68,
}) => {
  const { s, out } = useAppear(at, until);
  if (s <= 0.001 || out <= 0) return null;
  const parts = accent && text.includes(accent) ? text.split(accent) : [text];
  const fs = Math.round(Math.max(36, Math.min(Math.min(size, 54), 54 - (text.length - 18) * 0.9)));
  return (
    <LabelFill k={s * out}>
      <div
        style={{
          position: "absolute",
          top: y - fs * 0.9,
          left: 60,
          right: 60,
          display: "flex",
          justifyContent: "center",
          opacity: s * out,
          transform: `translateY(${(1 - s) * 30}px)`,
          filter: `blur(${(1 - s) * 8}px)`,
        }}
      >
        <div
          style={{
            ...panel(color),
            padding: "16px 30px",
            textAlign: "center",
            fontFamily: jakarta,
            fontWeight: 800,
            fontSize: fs,
            lineHeight: 1.25,
            color: "#ffffff",
          }}
        >
          {parts.length === 2 ? (
            <>
              {parts[0]}
              <span style={{ background: color, color: "#06101c", padding: "0 12px", borderRadius: 10, boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" }}>{accent}</span>
              {parts[1]}
            </>
          ) : (
            text
          )}
        </div>
      </div>
    </LabelFill>
  );
};

/** legenda warna (mis. ● O₂ oksigen  ● CO karbon monoksida) */
const LegendAsli: React.FC<{ at: number; until?: number; items: { color: string; text: string; ring?: boolean }[]; y?: number }> = ({ at, until, items, y = 470 }) => {
  const { s, out } = useAppear(at, until);
  if (s <= 0.001 || out <= 0) return null;
  return (
    <LabelFill k={s * out}>
      <div style={{ position: "absolute", top: y, width: "100%", display: "flex", justifyContent: "center", gap: 26, opacity: s * out, transform: `translateY(${(1 - s) * 20}px)` }}>
        {items.map((it) => (
          <div
            key={it.text}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              padding: "12px 22px 12px 18px",
              borderRadius: 14,
              background: "linear-gradient(180deg, rgba(10,16,30,.9), rgba(5,9,18,.9))",
              border: "1.5px solid rgba(255,255,255,.14)",
              borderLeft: `8px solid ${it.color}`,
              boxShadow: "0 10px 30px rgba(0,0,0,.5)",
              fontFamily: jakarta,
              fontSize: labelSize(it.text),
              fontWeight: 700,
              color: "#fff",
            }}
          >
            <span style={{ width: 20, height: 20, borderRadius: 10, background: it.color, boxShadow: `0 0 18px ${it.color}`, border: it.ring ? "3px solid #fff" : undefined }} />
            {it.text}
          </div>
        ))}
      </div>
    </LabelFill>
  );
};

/** Garis EKG bergulir; `bpm(t)` boleh berubah (jantung makin cepat) */
export const Ecg: React.FC<{ at: number; until?: number; bpm: (t: number) => number; color: string; y?: number; height?: number }> = ({ at, until, bpm, color, y = 560, height = 150 }) => {
  const { t, s, out } = useAppear(at, until);
  if (s <= 0.001 || out <= 0) return null;
  const W = 1080;
  const N = 220;
  // fase kumulatif (integral bpm) agar perubahan kecepatan mulus
  const phaseAt = (tt: number) => {
    let ph = 0;
    const steps = 60;
    const dt = Math.max(0, tt) / steps;
    for (let i = 0; i < steps; i++) ph += (bpm(i * dt) / 60) * dt;
    return ph;
  };
  const now = phaseAt(t);
  const span = 3.2; // detak yang tampak di layar
  const beat = (ph: number) => {
    const p = ph - Math.floor(ph);
    return (
      -0.12 * Math.exp(-(((p - 0.1) / 0.03) ** 2)) +
      1.0 * Math.exp(-(((p - 0.2) / 0.012) ** 2)) -
      0.35 * Math.exp(-(((p - 0.235) / 0.015) ** 2)) +
      0.22 * Math.exp(-(((p - 0.45) / 0.05) ** 2))
    );
  };
  const pts: string[] = [];
  for (let i = 0; i <= N; i++) {
    const x = (i / N) * W;
    const ph = now - span * (1 - i / N);
    pts.push(`${x.toFixed(1)},${(height * 0.6 - beat(ph) * height * 0.55).toFixed(1)}`);
  }
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <svg width={W} height={height} style={{ position: "absolute", top: y, left: 0, opacity: s * out }}>
        <defs>
          <linearGradient id="ecg-fade" x1="0" x2="1">
            <stop offset="0" stopColor={color} stopOpacity="0" />
            <stop offset=".7" stopColor={color} stopOpacity="1" />
            <stop offset="1" stopColor="#ffffff" stopOpacity="1" />
          </linearGradient>
          <filter id="ecg-glow">
            <feGaussianBlur stdDeviation="6" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <polyline points={pts.join(" ")} fill="none" stroke="url(#ecg-fade)" strokeWidth={6} strokeLinejoin="round" filter="url(#ecg-glow)" />
      </svg>
    </AbsoluteFill>
  );
};

/** Bingkai HUD medis tipis: sudut, skala samping, lingkar bidik — mengisi layar dengan elemen yang relevan, bukan dekor acak */
export const Hud: React.FC<{ color?: string; opacity?: number; reticle?: { x: number; y: number; r: number } | null }> = ({ color = "#8fdcff", opacity = 0.5, reticle = null }) => {
  const frame = useCurrentFrame();
  const W = 1080;
  const H = 1920;
  const m = 46;
  const L = 70;
  const ticks = Array.from({ length: 41 }, (_, i) => i);
  return (
    <AbsoluteFill style={{ pointerEvents: "none", opacity }}>
      <svg width={W} height={H}>
        <g stroke={color} strokeWidth={3} fill="none" strokeLinecap="round">
          <path d={`M${m} ${m + L} V${m} H${m + L}`} />
          <path d={`M${W - m - L} ${H - m} H${W - m} V${H - m - L}`} />
          <path d={`M${m} ${H - m - L} V${H - m} H${m + L}`} />
        </g>
        <g stroke={color} strokeWidth={2} opacity={0.55}>
          {ticks.map((i) => (
            <line key={i} x1={m - 8} x2={m - 8 + (i % 5 === 0 ? 22 : 11)} y1={560 + i * 20} y2={560 + i * 20} />
          ))}
          {ticks.map((i) => (
            <line key={`r${i}`} x1={W - m + 8} x2={W - m + 8 - (i % 5 === 0 ? 22 : 11)} y1={560 + i * 20} y2={560 + i * 20} />
          ))}
        </g>
        {reticle ? (
          <g stroke={color} fill="none" opacity={0.7} transform={`rotate(${frame * 0.4} ${reticle.x} ${reticle.y})`}>
            <circle cx={reticle.x} cy={reticle.y} r={reticle.r} strokeWidth={2} strokeDasharray="6 14" />
            <circle cx={reticle.x} cy={reticle.y} r={reticle.r * 1.12} strokeWidth={1.5} strokeDasharray="60 40" opacity={0.6} />
          </g>
        ) : null}
      </svg>
    </AbsoluteFill>
  );
};

/** Diagram siklus melingkar (mis. isap → senang → ingin lagi), digambar progresif mengelilingi pusat layar */
/** siklus melingkar; `times` = detik munculnya tiap simpul (opsional), `active` = indeks simpul yang disorot */
const LoopAsli: React.FC<{ at: number; until?: number; nodes: string[]; color: string; cx?: number; cy?: number; r?: number; times?: number[]; active?: number }> = ({
  at,
  until,
  nodes,
  color,
  cx = 540,
  cy = 930,
  r = 330,
  times,
  active = -1,
}) => {
  const { t, s, out } = useAppear(at, until);
  if (s <= 0.001 || out <= 0) return null;
  const n = nodes.length;
  const nodeAt = (i: number) => times?.[i] ?? at + (i / n) * 1.4;
  const drawEnd = times ? nodeAt(n - 1) + 0.9 : at + 1.4;
  const draw = interpolate(t, [at, drawEnd], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const C = 2 * Math.PI * r;
  const spin = (t - at) * 40;
  const ang = (i: number) => -Math.PI / 2 + (i / n) * Math.PI * 2;
  return (
    <AbsoluteFill style={{ pointerEvents: "none", opacity: out }}>
      <svg width={1080} height={1920} style={{ position: "absolute" }}>
        <defs>
          <marker id="loop-arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M0 0 L10 5 L0 10 z" fill={color} />
          </marker>
        </defs>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeOpacity={0.22} strokeWidth={4} />
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={7}
          strokeLinecap="round"
          strokeDasharray={`${C * draw} ${C}`}
          transform={`rotate(-90 ${cx} ${cy})`}
          style={{ filter: `drop-shadow(0 0 10px ${color})` }}
        />
        {draw >= 1 ? (
          <circle cx={cx} cy={cy} r={r} fill="none" stroke="#ffffff" strokeWidth={8} strokeLinecap="round" strokeDasharray={`28 ${C}`} transform={`rotate(${spin - 90} ${cx} ${cy})`} />
        ) : null}
      </svg>
      {nodes.map((label, i) => {
        const vis = interpolate(t, [nodeAt(i), nodeAt(i) + 0.35], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        const on = i === active;
        const x = cx + Math.cos(ang(i)) * r;
        const y = cy + Math.sin(ang(i)) * r;
        return (
          <div
            key={label}
            style={{
              position: "absolute",
              left: x,
              top: y,
              transform: `translate(-50%,-50%) scale(${(0.7 + 0.3 * vis) * (on ? 1.12 : 1)})`,
              opacity: vis * s,
              padding: "14px 28px",
              borderRadius: 999,
              background: on ? color : "rgba(10,14,28,.82)",
              border: `3px solid ${color}`,
              boxShadow: on ? `0 0 44px ${color}` : `0 0 24px ${color}66`,
              fontFamily: jakarta,
              fontWeight: 800,
              fontSize: 40,
              color: on ? "#06121c" : "#fff",
              whiteSpace: "nowrap",
            }}
          >
            {label}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/** Perbandingan dua batang horizontal; `gap` = porsi batang kedua yang hilang (disorot dengan label) */
const CompareBarsAsli: React.FC<{ at: number; until?: number; rows: { label: string; color: string }[]; gap: number; gapLabel: string; gapColor: string; y?: number }> = ({
  at,
  until,
  rows,
  gap,
  gapLabel,
  gapColor,
  y = 760,
}) => {
  const { t, s, out } = useAppear(at, until);
  if (s <= 0.001 || out <= 0) return null;
  const W = 860;
  const x0 = 110;
  const grow = (i: number) => interpolate(t, [at + i * 0.25, at + i * 0.25 + 1.1], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const gapIn = interpolate(t, [at + 1.4, at + 1.8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const ease = (x: number) => 1 - Math.pow(1 - x, 3);
  return (
    <AbsoluteFill style={{ pointerEvents: "none", opacity: s * out, fontFamily: jakarta }}>
      {rows.map((r, i) => {
        const full = i === rows.length - 1 ? 1 - gap : 1;
        const w = W * full * ease(grow(i));
        const top = y + i * 190;
        return (
          <React.Fragment key={r.label}>
            <div style={{ position: "absolute", left: x0, top, fontSize: 40, fontWeight: 800, color: "#fff", textShadow: shadow }}>{r.label}</div>
            <div style={{ position: "absolute", left: x0, top: top + 62, width: W, height: 70, borderRadius: 35, background: "rgba(255,255,255,.08)", border: "2px solid rgba(255,255,255,.14)" }} />
            <div
              style={{
                position: "absolute",
                left: x0,
                top: top + 62,
                width: w,
                height: 70,
                borderRadius: 35,
                background: `linear-gradient(90deg, ${r.color}88, ${r.color})`,
                boxShadow: `0 0 30px ${r.color}66`,
              }}
            />
            {i === rows.length - 1 ? (
              <>
                <div
                  style={{
                    position: "absolute",
                    left: x0 + W * (1 - gap),
                    top: top + 62,
                    width: W * gap,
                    height: 70,
                    borderRadius: "0 35px 35px 0",
                    opacity: gapIn,
                    background: `repeating-linear-gradient(135deg, ${gapColor}cc 0 12px, ${gapColor}33 12px 24px)`,
                    border: `3px dashed ${gapColor}`,
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    left: x0 + W * (1 - gap / 2),
                    top: top + 150,
                    transform: `translateX(-50%) translateY(${(1 - gapIn) * 20}px)`,
                    opacity: gapIn,
                    fontSize: 52,
                    fontWeight: 800,
                    color: gapColor,
                    textShadow: shadow,
                    whiteSpace: "nowrap",
                  }}
                >
                  {gapLabel}
                </div>
              </>
            ) : null}
          </React.Fragment>
        );
      })}
    </AbsoluteFill>
  );
};

/** gelombang kotak detak jam (clock) yang bergulir; `rate` = jumlah detak tampak per detik */
export const ClockWave: React.FC<{ at: number; until?: number; color: string; rate?: number; y?: number; height?: number }> = ({ at, until, color, rate = 2.2, y = 1180, height = 120 }) => {
  const { t, s, out } = useAppear(at, until);
  if (s <= 0.001 || out <= 0) return null;
  const W = 1080;
  const span = 3; // detak tampak di layar
  const now = (t - at) * rate;
  const pts: string[] = [];
  const hi = height * 0.12;
  const lo = height * 0.88;
  const x0 = now - span;
  for (let k = Math.floor(x0 * 2) - 1; k <= Math.ceil(now * 2) + 1; k++) {
    const ph = k / 2;
    const x = ((ph - x0) / span) * W;
    const level = k % 2 === 0 ? hi : lo;
    const prev = k % 2 === 0 ? lo : hi;
    pts.push(`${x.toFixed(1)},${prev.toFixed(1)}`, `${x.toFixed(1)},${level.toFixed(1)}`);
  }
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <svg width={W} height={height} style={{ position: "absolute", top: y, left: 0, opacity: s * out }}>
        <defs>
          <linearGradient id="clk-fade" x1="0" x2="1">
            <stop offset="0" stopColor={color} stopOpacity="0" />
            <stop offset=".75" stopColor={color} stopOpacity="1" />
            <stop offset="1" stopColor="#ffffff" stopOpacity="1" />
          </linearGradient>
          <filter id="clk-glow">
            <feGaussianBlur stdDeviation="5" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <polyline points={pts.join(" ")} fill="none" stroke="url(#clk-fade)" strokeWidth={6} strokeLinejoin="miter" filter="url(#clk-glow)" />
      </svg>
    </AbsoluteFill>
  );
};

/** digit biner besar (1 = menyala, 0 = padam) dengan keterangan kecil */
const BigBitAsli: React.FC<{ at: number; until?: number; on: number; onColor: string; offColor?: string; y?: number; onText?: string; offText?: string }> = ({
  at,
  until,
  on,
  onColor,
  offColor = "#5b6478",
  y = 360,
  onText = "menyala",
  offText = "padam",
}) => {
  const { s, out } = useAppear(at, until);
  if (s <= 0.001 || out <= 0) return null;
  const isOn = on >= 0.5;
  const col = isOn ? onColor : offColor;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{ position: "absolute", top: y - 150, width: "100%", textAlign: "center", opacity: s * out, fontFamily: jakarta, transform: `scale(${0.9 + 0.1 * s})` }}>
        <div style={{ fontSize: 180, fontWeight: 800, lineHeight: 1, color: col, textShadow: isOn ? `0 0 50px ${onColor}, ${shadow}` : shadow }}>{isOn ? "1" : "0"}</div>
        <div
          style={{
            display: "inline-block",
            marginTop: 12,
            padding: "8px 26px",
            borderRadius: 999,
            border: `3px solid ${col}`,
            background: "rgba(10,14,28,.7)",
            color: "#fff",
            fontSize: 38,
            fontWeight: 800,
            letterSpacing: 2,
            textTransform: "uppercase",
          }}
        >
          {isOn ? onText : offText}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/**
 * HUD hitung mundur (cincin + digit mm:ss) — untuk skenario darurat berbatas waktu. `value` detik tersisa (dari scene),
 * `total` = detik penuh cincin. Di bawah 15 dtk berubah merah dan berdenyut. Posisi default: kiri atas, di bawah margin HUD.
 */
const CountdownAsli: React.FC<{ at?: number; until?: number; value: number; total?: number; color?: string; alarm?: string; x?: number; y?: number; size?: number; label?: string }> = ({
  at = 0,
  until,
  value,
  total = 60,
  color = "#ffb547",
  alarm = "#ff3b4f",
  x = 70,
  y = 96,
  size = 190,
  label = "SISA WAKTU",
}) => {
  const { t, s, out } = useAppear(at, until);
  if (s <= 0.001 || out <= 0) return null;
  const v = Math.max(0, value);
  const low = v < 15;
  const c = low ? alarm : color;
  const pulse = low ? 0.75 + 0.25 * Math.sin(t * Math.PI * 4) : 1;
  const r = size / 2 - 12;
  const circ = 2 * Math.PI * r;
  const frac = Math.min(1, v / total);
  const sec = Math.ceil(v);
  const txt = `00:${String(sec).padStart(2, "0")}`;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: x, top: y, width: size, opacity: s * out, transform: `scale(${0.9 + 0.1 * s})`, transformOrigin: "left top", fontFamily: jakarta }}>
        <div style={{ position: "relative", width: size, height: size, borderRadius: size, background: "radial-gradient(circle, rgba(8,14,26,.88) 60%, rgba(8,14,26,.6) 100%)", boxShadow: `0 0 ${30 * pulse}px ${c}55, 0 12px 30px rgba(0,0,0,.5)` }}>
          <svg width={size} height={size} style={{ position: "absolute", left: 0, top: 0 }}>
            <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,.12)" strokeWidth={10} fill="none" />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke={c}
              strokeWidth={10}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={`${circ * frac} ${circ}`}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
              opacity={pulse}
            />
            {Array.from({ length: 60 }, (_, i) => {
              const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
              const r0 = r - 14;
              const r1 = r - (i % 5 === 0 ? 24 : 18);
              return <line key={i} x1={size / 2 + Math.cos(a) * r0} y1={size / 2 + Math.sin(a) * r0} x2={size / 2 + Math.cos(a) * r1} y2={size / 2 + Math.sin(a) * r1} stroke="rgba(255,255,255,.25)" strokeWidth={i % 5 === 0 ? 2.5 : 1.2} />;
            })}
          </svg>
          <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
            <div style={{ fontSize: size * 0.24, fontWeight: 800, color: "#fff", fontVariantNumeric: "tabular-nums", letterSpacing: -1, textShadow: shadow }}>{txt}</div>
          </div>
        </div>
        <div style={{ ...chip(c), marginTop: 10, fontSize: 20, letterSpacing: 2, padding: "5px 12px" }}>{label}</div>
      </div>
    </AbsoluteFill>
  );
};

/** tanda silang / centang besar berpanel (salah / benar) di zona atas */
const VerdictAsli: React.FC<{ at: number; until?: number; ok: boolean; text: string; y?: number }> = ({ at, until, ok, text, y = 360 }) => {
  const { s, out } = useAppear(at, until);
  if (s <= 0.001 || out <= 0) return null;
  const c = ok ? "#2fe0c0" : "#ff3b4f";
  return (
    <LabelFill k={s * out}>
      <div style={{ position: "absolute", top: y - 70, width: "100%", display: "flex", justifyContent: "center", opacity: s * out, transform: `scale(${0.7 + 0.3 * s})`, filter: `blur(${(1 - s) * 8}px)` }}>
        <div style={{ ...panel(c), display: "flex", alignItems: "center", gap: 22, padding: "18px 30px 18px 22px", fontFamily: jakarta }}>
          <svg width={86} height={86} viewBox="0 0 86 86">
            <circle cx={43} cy={43} r={39} fill={c} />
            {ok ? (
              <path d="M24 44 L38 58 L63 30" stroke="#06101c" strokeWidth={9} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            ) : (
              <path d="M28 28 L58 58 M58 28 L28 58" stroke="#06101c" strokeWidth={9} strokeLinecap="round" />
            )}
          </svg>
          <div style={{ fontSize: Math.max(30, Math.min(46, 46 - (text.length - 16) * 0.8)), fontWeight: 800, color: "#fff", maxWidth: 680, lineHeight: 1.15 }}>{text}</div>
        </div>
      </div>
    </LabelFill>
  );
};

/** daftar langkah bernomor bertumpuk (mis. protokol keselamatan); `times` = detik munculnya tiap langkah, `active` disorot */
const StepsAsli: React.FC<{ at: number; until?: number; items: string[]; times: number[]; color: string; active?: number; y?: number; done?: number }> = ({ at, until, items, times, color, active = -1, y = 250, done = -1 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const { out } = useAppear(at, until);
  if (t < at || out <= 0) return null;
  return (
    <LabelFill k={out}>
      <div style={{ position: "absolute", top: y, width: "100%", display: "flex", flexDirection: "column", alignItems: "center", gap: 14, opacity: out, fontFamily: jakarta }}>
        {items.map((it, i) => {
          const s = spring({ frame: frame - Math.round((times[i] ?? at) * fps), fps, config: { damping: 16, stiffness: 160, mass: 0.6 } });
          const on = t >= (times[i] ?? at);
          const hi = i === active;
          return (
            <div
              key={it}
              style={{
                ...panel(color),
                borderTop: undefined,
                borderLeft: `8px solid ${hi ? color : i <= done ? color : "rgba(255,255,255,.25)"}`,
                display: "flex",
                alignItems: "center",
                gap: 18,
                padding: "10px 26px 10px 14px",
                minWidth: 420,
                opacity: on ? s * (hi || active < 0 ? 1 : 0.62) : 0,
                transform: `translateX(${(1 - (on ? s : 0)) * -60}px) scale(${hi ? 1.06 : 1})`,
              }}
            >
              <div style={{ ...chip(color), fontSize: 30, padding: "4px 14px", minWidth: 24, textAlign: "center" }}>{i + 1}</div>
              <div style={{ fontSize: 40, fontWeight: 800, color: "#fff", letterSpacing: 1 }}>{it}</div>
            </div>
          );
        })}
      </div>
    </LabelFill>
  );
};

/**
 * Lapisan suasana bawah air 2D: garis kaustik bergelombang + gelembung naik di pita bawah (di bawah subtitle) dan
 * kilau kaustik di pita atas. Mengisi tepi layar dengan elemen yang relevan untuk adegan air (bukan dekor acak).
 */
export const WaterFX: React.FC<{ color?: string; opacity?: number; top?: boolean }> = ({ color = "#7ff0e0", opacity = 1, top = true }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const W = 1080;
  const wave = (y0: number, amp: number, k: number, sp: number, ph: number) => {
    let d = "";
    for (let x = -20; x <= W + 20; x += 24) {
      const y = y0 + amp * Math.sin(x * k + t * sp + ph) + amp * 0.45 * Math.sin(x * k * 2.3 - t * sp * 1.4 + ph * 2);
      d += `${x === -20 ? "M" : "L"}${x} ${y.toFixed(1)} `;
    }
    return d;
  };
  const bubbles = Array.from({ length: 22 }, (_, i) => {
    const h = (n: number) => {
      const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453;
      return v - Math.floor(v);
    };
    const life = 3 + h(1) * 3;
    const ph = (((t + h(2) * life) % life) + life) % life;
    const k = ph / life;
    return { x: h(3) * W + Math.sin(ph * 2 + i) * 14, y: 1915 - k * 300, r: 5 + h(4) * 12, a: Math.sin(Math.PI * k) };
  });
  return (
    <AbsoluteFill style={{ pointerEvents: "none", opacity }}>
      <svg width={W} height={1920}>
        <defs>
          <linearGradient id="wfx-b" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#03121a" stopOpacity="0" />
            <stop offset="1" stopColor="#03121a" stopOpacity="0.85" />
          </linearGradient>
        </defs>
        <rect x={0} y={1600} width={W} height={320} fill="url(#wfx-b)" />
        <g fill="none" stroke={color} strokeLinecap="round">
          <path d={wave(1700, 10, 0.012, 1.3, 0)} strokeWidth={4} opacity={0.42} />
          <path d={wave(1752, 12, 0.009, -1.0, 1.7)} strokeWidth={5} opacity={0.36} />
          <path d={wave(1806, 9, 0.015, 1.7, 3.1)} strokeWidth={4} opacity={0.4} />
          <path d={wave(1858, 13, 0.011, -1.4, 4.4)} strokeWidth={6} opacity={0.34} />
          <path d={wave(1904, 8, 0.017, 1.1, 5.2)} strokeWidth={4} opacity={0.38} />
          {top ? (
            <>
              <path d={wave(26, 9, 0.013, 1.2, 0.6)} strokeWidth={4} opacity={0.32} />
              <path d={wave(70, 11, 0.01, -1.1, 2.2)} strokeWidth={5} opacity={0.28} />
              <path d={wave(112, 8, 0.016, 1.5, 3.9)} strokeWidth={4} opacity={0.3} />
            </>
          ) : null}
        </g>
        <g fill="none" stroke="#dffcff">
          {bubbles.map((b, i) => (
            <circle key={i} cx={b.x} cy={b.y} r={b.r} strokeWidth={3} opacity={0.55 * b.a} />
          ))}
        </g>
      </svg>
    </AbsoluteFill>
  );
};

/** warna HUD suhu sesuai derajat Celsius (merah panas → jingga hangat → biru es beku) */
const tempColor = (c: number) => (c >= 48 ? "#ff3b4f" : c >= 26 ? "#ff7a33" : c >= 8 ? "#ffb547" : c >= -5 ? "#58c8ff" : "#35d4ff");
const tempStatus = (c: number) => (c >= 48 ? "PANAS TINGGI" : c >= 26 ? "HANGAT" : c >= 8 ? "MENURUN" : c >= -5 ? "DINGIN" : "BEKU");

/**
 * HUD Suhu Remotion (termometer FUI + pembacaan °C real-time). Diletakkan di kiri atas (di atas LabelColumn,
 * jauh dari logo kanan atas). `temp` boleh berubah mulus per frame (mis. +40 °C → −20 °C di katup ekspansi).
 */
const TempHudAsli: React.FC<{
  at?: number;
  until?: number;
  temp: number;
  min?: number;
  max?: number;
  sensor?: string;
  status?: string;
  subTemp?: number;
  subLabel?: string;
  /** teks pengganti angka bila adegan tidak menyebut angka suhu spesifik (mis. "NAIK") */
  display?: string;
  x?: number;
  y?: number;
}> = ({ at = 0, until, temp, min = -30, max = 80, sensor = "SENSOR SUHU", status, subTemp, subLabel, display, x = 58, y = 94 }) => {
  const { t, s, out } = useAppear(at, until);
  if (s <= 0.001 || out <= 0) return null;
  const col = tempColor(temp);
  const st = status ?? tempStatus(temp);
  const frac = Math.min(1, Math.max(0.06, (temp - min) / Math.max(1, max - min)));
  const pulse = 0.72 + 0.28 * Math.sin(t * Math.PI * 3.5);
  const rounded = Math.round(temp);
  const numTxt = rounded < 0 ? `−${Math.abs(rounded)}` : `${rounded}`;
  const subRounded = subTemp !== undefined ? Math.round(subTemp) : null;
  const subTxt = subRounded === null ? "" : subRounded < 0 ? `−${Math.abs(subRounded)} °C` : `${subRounded} °C`;
  const barH = 112;
  const fillH = Math.round(barH * frac);
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left: x,
          top: y,
          opacity: s * out,
          transform: `translateY(${(1 - s) * -18}px) scale(${0.92 + 0.08 * s})`,
          transformOrigin: "left top",
          fontFamily: jakarta,
        }}
      >
        <div
          style={{
            ...panel(col),
            borderTop: "1.5px solid rgba(255,255,255,.16)",
            borderLeft: `6px solid ${col}`,
            borderRadius: 20,
            padding: "16px 24px 16px 18px",
            display: "flex",
            alignItems: "center",
            gap: 18,
            minWidth: 348,
          }}
        >
          {/* termometer vertikal */}
          <svg width={34} height={148} viewBox="0 0 34 148">
            <defs>
              <linearGradient id="thud-grad" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor="#35d4ff" />
                <stop offset="45%" stopColor="#ffb547" />
                <stop offset="100%" stopColor="#ff3b4f" />
              </linearGradient>
            </defs>
            <rect x={11} y={8} width={12} height={barH} rx={6} fill="rgba(255,255,255,.12)" stroke="rgba(255,255,255,.22)" strokeWidth={1.5} />
            <rect x={13} y={8 + (barH - fillH)} width={8} height={fillH} rx={4} fill="url(#thud-grad)" />
            <circle cx={17} cy={130} r={13} fill="rgba(255,255,255,.12)" stroke={col} strokeWidth={2.5} />
            <circle cx={17} cy={130} r={8.5} fill={col} opacity={pulse} />
          </svg>
          {/* pembacaan digital */}
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ width: 10, height: 10, borderRadius: 5, background: col, boxShadow: `0 0 12px ${col}`, opacity: pulse }} />
              <span style={{ fontSize: 19, fontWeight: 800, letterSpacing: 1.8, color: "rgba(255,255,255,.82)", textTransform: "uppercase" }}>{sensor}</span>
            </div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 6, lineHeight: 1.02 }}>
              <span style={{ fontSize: display ? 48 : 64, fontWeight: 800, color: "#ffffff", fontVariantNumeric: "tabular-nums", letterSpacing: -1.5, textShadow: shadow }}>{display ?? numTxt}</span>
              {display ? null : <span style={{ fontSize: 34, fontWeight: 800, color: col }}>°C</span>}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 4 }}>
              <span style={{ ...chip(col), fontSize: 16, padding: "4px 11px", borderRadius: 7 }}>{st}</span>
              {subLabel && subTxt ? (
                <span style={{ fontSize: 20, fontWeight: 800, color: "#cceeff", fontVariantNumeric: "tabular-nums" }}>
                  {subLabel} {subTxt}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ sakelar teks layar (keputusan pemilik 2026-12-14)
export const LabelColumn: typeof LabelColumnAsli = (p) => (TEKS_LAYAR ? <LabelColumnAsli {...p} /> : null);
export const Stat: typeof StatAsli = (p) => (TEKS_LAYAR ? <StatAsli {...p} /> : null);
export const Headline: typeof HeadlineAsli = (p) => (TEKS_LAYAR ? <HeadlineAsli {...p} /> : null);
export const Legend: typeof LegendAsli = (p) => (TEKS_LAYAR ? <LegendAsli {...p} /> : null);
export const Loop: typeof LoopAsli = (p) => (TEKS_LAYAR ? <LoopAsli {...p} /> : null);
export const CompareBars: typeof CompareBarsAsli = (p) => (TEKS_LAYAR ? <CompareBarsAsli {...p} /> : null);
export const BigBit: typeof BigBitAsli = (p) => (TEKS_LAYAR ? <BigBitAsli {...p} /> : null);
export const Countdown: typeof CountdownAsli = (p) => (TEKS_LAYAR ? <CountdownAsli {...p} /> : null);
export const Verdict: typeof VerdictAsli = (p) => (TEKS_LAYAR ? <VerdictAsli {...p} /> : null);
export const Steps: typeof StepsAsli = (p) => (TEKS_LAYAR ? <StepsAsli {...p} /> : null);
export const TempHud: typeof TempHudAsli = (p) => (TEKS_LAYAR ? <TempHudAsli {...p} /> : null);
