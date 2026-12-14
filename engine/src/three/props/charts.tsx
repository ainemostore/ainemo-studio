/**
 * Grafik data 3D flat — untuk adegan persentase, perbandingan, dan hitungan.
 * Tanpa teks/angka (aturan: satu-satunya teks adalah subtitle): besaran ditunjukkan lewat bentuk —
 * donat terisi, batang tumbuh, piktogram orang yang disorot, garis tren, lingkaran bersarang, simbol matematika.
 *
 * Semua pertumbuhan diturunkan dari waktu adegan (useT) dan dimulai saat animasi `pop`/`rise` objek
 * (atau 0,2 dtk). Geometri dibuat tetap & di-cache; yang berubah per frame hanya scale/jumlah bagian.
 */
import React from "react";
import { Easing, interpolate } from "remotion";
import * as THREE from "three";
import type { ObjectSpec } from "../../scene/schema.ts";
import { useT } from "../anim.ts";
import { P, PI, useKit } from "../kit.tsx";
import { patternTexture, shade } from "../textures.ts";
import { col, type PropFC } from "./nature.tsx";

/** palet grafik data 3D modern (dipakai bila `colors` tidak diberikan) */
export const MG = {
  ink: "#2b2d42",
  a: "#e07a5f",
  b: "#3d5a80",
  c: "#81b29a",
  d: "#f2cc8f",
  track: "#d8d2c6",
  card: "#f7f5f1",
  paper: "#ece7de",
};

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const startOf = (o: ObjectSpec) => o.times?.[0] ?? o.anim.find((a) => a.type === "pop" || a.type === "rise")?.at ?? 0.2;
/** waktu muncul elemen ke-i: `times[i]` bila ada, selain itu jarak tetap dari awal */
const timeOf = (o: ObjectSpec, i: number, step: number, lead = 0.3) => o.times?.[i] ?? startOf(o) + lead + i * step;
/** progres 0..1 pertumbuhan grafik (ease-out) */
const grow = (t: number, o: ObjectSpec, delay = 0.3, dur = 1.4) =>
  interpolate(t, [startOf(o) + delay, startOf(o) + delay + dur], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
/** muncul 0..1 dengan sedikit pantulan */
const popIn = (t: number, at: number, dur = 0.35) => interpolate(t, [at, at + dur], [0, 1], { ...clamp, easing: Easing.out(Easing.back(1.8)) });

// ---------- geometri khusus (tanpa center(): pusat putar = pusat lingkaran) ----------
const geoCache = new Map<string, THREE.BufferGeometry>();
const cached = (key: string, make: () => THREE.BufferGeometry) => {
  const hit = geoCache.get(key);
  if (hit) return hit;
  const g = make();
  geoCache.set(key, g);
  return g;
};
/** sektor cincin terekstrusi menghadap +z, dari sudut a0 sepanjang a (radian) */
const sectorGeo = (rIn: number, rOut: number, a0: number, a: number, depth: number, bevel = 0.02) =>
  cached(`sec${rIn},${rOut},${a0.toFixed(4)},${a.toFixed(4)},${depth},${bevel}`, () => {
    const s = new THREE.Shape();
    const n = Math.max(2, Math.ceil((a / (PI * 2)) * 96));
    for (let i = 0; i <= n; i++) {
      const u = a0 + (a * i) / n;
      const p = [Math.cos(u) * rOut, Math.sin(u) * rOut] as const;
      if (i === 0) s.moveTo(p[0], p[1]);
      else s.lineTo(p[0], p[1]);
    }
    for (let i = n; i >= 0; i--) {
      const u = a0 + (a * i) / n;
      s.lineTo(Math.cos(u) * rIn, Math.sin(u) * rIn);
    }
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 8 });
    g.translate(0, 0, -depth / 2);
    return g;
  });
const pieGeo = (r: number, a0: number, a: number, depth: number) => sectorGeo(0.001, r, a0, a, depth, 0.025);

/** kartu latar membulat (khas infografik modern) */
const Card: React.FC<{ w: number; h: number; y: number; color?: string }> = ({ w, h, y, color = MG.card }) => {
  const { g, m } = useKit("icon");
  const line = m(shade(color, 0.86), "clay");
  const z = -0.32 + 0.075;
  const lines = Math.max(2, Math.floor((h - 0.7) / 0.42));
  return (
    <group>
      <P g={g.rbox(w, h, 0.14, 0.12)} m={m(color, "clay")} p={[0, y, -0.32]} />
      {/* kepala kartu: tiga titik + pil judul tanpa teks, seperti jendela infografik */}
      {[0, 1, 2].map((i) => (
        <P key={i} g={g.sphere(0.055, 14, 10)} m={m([MG.a, MG.d, MG.c][i], "clay")} p={[-w / 2 + 0.25 + i * 0.17, y + h / 2 - 0.2, z]} s={[1, 1, 0.4]} shadow={false} />
      ))}
      <P g={g.rbox(Math.min(1.1, w * 0.3), 0.08, 0.02, 0.035)} m={line} p={[w / 2 - 0.25 - Math.min(1.1, w * 0.3) / 2, y + h / 2 - 0.2, z]} shadow={false} />
      {/* garis panduan horizontal tipis */}
      {Array.from({ length: lines }).map((_, i) => (
        <P key={`l${i}`} g={g.rbox(w - 0.4, 0.026, 0.01, 0.01)} m={line} p={[0, y + h / 2 - 0.45 - ((h - 0.7) * (i + 0.5)) / lines, z - 0.01]} shadow={false} />
      ))}
    </group>
  );
};
const wantsCard = (o: ObjectSpec) => !(o.variant ?? "").includes("nocard");

// ================= donat persentase =================
/** value = 0..1 (mis. 0.8 = 80%); variant "percent" = simbol % di tengah */
export const MgDonut: PropFC = ({ o }) => {
  const { t } = useT();
  const { m } = useKit("icon");
  const N = 72;
  const R = 1.15;
  const W = 0.34;
  const v = Math.max(0, Math.min(1, o.value ?? 0.75));
  const p = grow(t, o, o.times ? 0 : 0.3);
  const k = Math.floor(N * v * p + 1e-6);
  const fill = m(col(o, 0, MG.a), "clay");
  const seg = sectorGeo(R - W, R, 0, ((PI * 2) / N) * 1.04, 0.3);
  return (
    <group position={[0, 1.6, 0]}>
      {wantsCard(o) ? <Card w={3.2} h={3.2} y={0} /> : null}
      <mesh geometry={sectorGeo(R - W + 0.03, R - 0.03, 0, PI * 2, 0.2, 0.01)} material={m(col(o, 1, MG.track), "clay")} receiveShadow />
      {Array.from({ length: k }).map((_, i) => (
        <mesh key={i} geometry={seg} material={fill} rotation={[0, 0, PI / 2 - ((i + 1) * PI * 2) / N]} castShadow receiveShadow />
      ))}
      {(o.variant ?? "").includes("percent") ? (
        <group scale={0.62 * popIn(t, startOf(o) + 0.6)}>
          <SymbolShape kind="percent" color={col(o, 2, MG.ink)} />
        </group>
      ) : null}
    </group>
  );
};

// ================= diagram pai =================
/** data = proporsi (dinormalisasi); potongan pertama disorot & menjorok keluar */
export const MgPie: PropFC = ({ o }) => {
  const { t } = useT();
  const { m } = useKit("icon");
  const data = o.data?.length ? o.data : [0.8, 0.2];
  const sum = data.reduce((a, b) => a + b, 0) || 1;
  const palette = [col(o, 0, MG.a), col(o, 1, MG.track), col(o, 2, MG.b), col(o, 3, MG.c), col(o, 4, MG.d)];
  const R = 1.2;
  let acc = 0;
  const lastAt = timeOf(o, data.length - 1, 0.25);
  return (
    <group position={[0, 1.6, 0]}>
      {wantsCard(o) ? <Card w={3.2} h={3.2} y={0} /> : null}
      {data.map((d, i) => {
        const a = (d / sum) * PI * 2;
        const a0 = PI / 2 - acc - a;
        acc += a;
        const sIn = popIn(t, timeOf(o, i, 0.25), 0.45);
        const out = i === 0 ? interpolate(t, [lastAt + 0.45, lastAt + 0.85], [0, 0.16], { ...clamp, easing: Easing.out(Easing.cubic) }) : 0;
        const mid = a0 + a / 2;
        return (
          <group key={i} position={[Math.cos(mid) * out, Math.sin(mid) * out, i === 0 ? 0.04 : 0]} scale={sIn}>
            <mesh geometry={pieGeo(R, a0, a, i === 0 ? 0.34 : 0.26)} material={m(palette[i % palette.length], "clay")} castShadow receiveShadow />
          </group>
        );
      })}
    </group>
  );
};

// ================= batang (vertikal / horizontal) =================
/**
 * data = nilai relatif (dinormalisasi ke maksimum); colors: satu warna per batang bila cukup,
 * selain itu [warna, warna-sorot]. variant: "horizontal", "highlight-last", "highlight-first".
 * Setiap batang punya jalur samar sepanjang maksimum (memperlihatkan selisih).
 */
export const MgBars: PropFC = ({ o }) => {
  const { t } = useT();
  const { g, m } = useKit("icon");
  const data = o.data?.length ? o.data : [0.4, 0.65, 1];
  const max = Math.max(...data) || 1;
  const vr = o.variant ?? "";
  const horiz = vr.includes("horizontal");
  const perBar = (o.colors?.length ?? 0) >= data.length;
  const L = horiz ? 3.0 : 2.6;
  const W = horiz ? 0.5 : 0.56;
  const gap = horiz ? 0.36 : 0.3;
  const n = data.length;
  const span = n * W + (n - 1) * gap;
  const color = (i: number) => {
    if (perBar) return o.colors![i];
    const hl = (vr.includes("highlight-last") && i === n - 1) || (vr.includes("highlight-first") && i === 0);
    return hl ? col(o, 1, MG.a) : col(o, 0, MG.b);
  };
  const track = m(MG.track, "clay");
  const tick = m(shade(MG.track, 0.8), "clay");
  return (
    <group position={[0, horiz ? 1.6 : 0.9, 0]}>
      {wantsCard(o) ? <Card w={horiz ? 4.0 : span + 1.1} h={horiz ? span + 1.0 : L + 0.9} y={horiz ? 0 : L / 2 - 0.05} /> : null}
      <group rotation={[0, 0, horiz ? -PI / 2 : 0]} position={horiz ? [-L / 2, 0, 0] : [0, 0, 0]}>
        {data.map((d, i) => {
          const pos = -span / 2 + W / 2 + i * (W + gap);
          const at = timeOf(o, i, 0.18);
          const h = Math.max(0.001, (d / max) * L * interpolate(t, [at, at + 1.1], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) }));
          const along = horiz ? -pos : pos;
          return (
            <group key={i} position={[along, 0, 0]}>
              <P g={g.rbox(W, L, W * 0.5, 0.08)} m={track} p={[0, L / 2, -0.12]} shadow={false} />
              {/* tanda skala di jalur: terlihat sebelum batang tumbuh */}
              {Array.from({ length: 6 }).map((_, k) => (
                <P key={k} g={g.rbox(W * 0.42, 0.03, 0.02, 0.012)} m={tick} p={[0, (L * (k + 1)) / 7, -0.12 + W * 0.25 + 0.01]} shadow={false} />
              ))}
              <P g={g.box(W, 1, W * 0.8)} m={m(color(i), "clay")} p={[0, h / 2, 0]} s={[1, h, 1]} />
              <P g={g.rbox(W, 0.1, W * 0.8, 0.045)} m={m(color(i), "clay")} p={[0, h, 0]} />
            </group>
          );
        })}
      </group>
    </group>
  );
};

// ================= piktogram orang =================
/** data = [jumlah, kolom]; value = proporsi yang disorot (mis. 0.8 dari 10 → 8 orang) */
export const MgPeople: PropFC = ({ o }) => {
  const { t } = useT();
  const { g, m } = useKit("icon");
  const N = Math.max(1, Math.round(o.data?.[0] ?? 10));
  const cols = Math.max(1, Math.round(o.data?.[1] ?? Math.min(5, N)));
  const rows = Math.ceil(N / cols);
  const k = Math.round((o.value ?? 0.5) * N);
  const base = m(col(o, 0, "#b9b2a6"), "clay");
  const hl = m(col(o, 1, MG.a), "clay");
  const dx = 0.62;
  const dy = 1.12;
  const s0 = o.times?.[0] ?? startOf(o) + 0.2;
  const hlAt = o.times?.[1] ?? s0 + N * 0.06 + 0.5;
  return (
    <group position={[0, 0.4, 0]}>
      {wantsCard(o) ? <Card w={cols * dx + 0.7} h={rows * dy + 0.6} y={((rows - 1) * dy) / 2 + 0.42} /> : null}
      {Array.from({ length: N }).map((_, i) => {
        const r = Math.floor(i / cols);
        const c = i % cols;
        const sIn = popIn(t, s0 + i * 0.06);
        const on = i < k && t >= hlAt + i * 0.05;
        const mat = on ? hl : base;
        return (
          <group key={i} position={[(c - (cols - 1) / 2) * dx, (rows - 1 - r) * dy, 0]} scale={sIn * (on ? 1.06 : 1)}>
            <P g={g.capsule(0.17, 0.18)} m={mat} p={[0, 0.3, 0]} s={[1, 1, 0.6]} />
            <P g={g.sphere(0.13, 24, 18)} m={mat} p={[0, 0.74, 0]} />
          </group>
        );
      })}
    </group>
  );
};

// ================= garis tren =================
/** data = nilai titik (dinormalisasi); garis tergambar progresif, titik muncul saat dilewati */
export const MgLine: PropFC = ({ o }) => {
  const { t } = useT();
  const { g, m } = useKit("icon");
  const data = o.data?.length ? o.data : [1, 0.8, 0.55, 0.5];
  const max = Math.max(...data) || 1;
  const Wd = 3.0;
  const H = 2.0;
  const pts = data.map((d, i) => [-Wd / 2 + (Wd * i) / Math.max(1, data.length - 1), (d / max) * H] as const);
  const t0 = o.times?.[0] ?? startOf(o) + 0.3;
  const p = interpolate(t, [t0, t0 + 1.8], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) }) * (pts.length - 1);
  const line = m(col(o, 0, MG.a), "clay");
  const dot = m(col(o, 1, MG.b), "clay");
  const axis = m(col(o, 2, "#bdb6aa"), "clay");
  return (
    <group position={[0, 0.5, 0]}>
      {wantsCard(o) ? <Card w={Wd + 1.1} h={H + 1.0} y={H / 2} /> : null}
      <P g={g.rbox(Wd + 0.3, 0.05, 0.05, 0.02)} m={axis} p={[0, -0.05, 0]} shadow={false} />
      {[0.33, 0.66, 1].map((f) => (
        <P key={f} g={g.rbox(Wd + 0.3, 0.02, 0.02, 0.008)} m={axis} p={[0, H * f, -0.05]} shadow={false} />
      ))}
      {pts.slice(1).map((b, i) => {
        const a = pts[i];
        const f = Math.max(0, Math.min(1, p - i));
        if (f <= 0) return null;
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const len = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx);
        return (
          <group key={i} position={[a[0], a[1], 0]} rotation={[0, 0, ang - PI / 2]}>
            <P g={g.capsule(0.06, 1)} m={line} p={[0, (len * f) / 2, 0]} s={[1, len * f, 1]} />
          </group>
        );
      })}
      {pts.map((q, i) => (
        <P key={i} g={g.sphere(0.12, 20, 14)} m={dot} p={[q[0], q[1], 0.02]} s={popIn(t, t0 + (i / Math.max(1, pts.length - 1)) * 1.8 - 0.05)} />
      ))}
    </group>
  );
};

// ================= lingkaran bersarang =================
/** data = besaran menurun (mis. [7000, 250, 69]); luas lingkaran ∝ nilai, bertumpu di dasar yang sama */
export const MgBubbles: PropFC = ({ o }) => {
  const { t } = useT();
  const { g, m } = useKit("icon");
  const data = o.data?.length ? o.data : [100, 30, 8];
  const R = 1.45;
  const palette = [col(o, 0, MG.track), col(o, 1, MG.b), col(o, 2, MG.a), col(o, 3, MG.c)];
  const dotMat = m(shade(palette[0], 0.82), "clay");
  return (
    <group position={[0, 0.25, 0]}>
      {data.map((v, i) => {
        const r = Math.max(0.1, R * Math.sqrt(v / data[0]));
        const sIn = popIn(t, timeOf(o, i, 0.7, 0.2), 0.5);
        return (
          <group key={i} position={[0, r, i * 0.12]} scale={sIn}>
            <P g={g.cyl(r, r, 0.12, 64)} m={m(palette[i % palette.length], "clay")} r={[PI / 2, 0, 0]} />
            {/* lingkaran terbesar diisi butiran (mis. "ribuan zat kimia"), muncul berurutan */}
            {i === 0
              ? dots.map(([x, y], k) => (
                  <P key={k} g={g.sphere(0.055, 12, 10)} m={dotMat} p={[x * r, y * r, 0.08]} s={popIn(t, timeOf(o, 0, 0.7, 0.2) + 0.1 + k * 0.004, 0.25)} shadow={false} />
                ))
              : null}
          </group>
        );
      })}
    </group>
  );
};

/** butiran dalam lingkaran satuan (grid heksagonal, dipotong di r ≤ 0.88) */
const dots: [number, number][] = (() => {
  const out: [number, number][] = [];
  const step = 0.15;
  for (let row = -6; row <= 6; row++)
    for (let c = -7; c <= 7; c++) {
      const x = (c + (row % 2 ? 0.5 : 0)) * step;
      const y = row * step * 0.87;
      if (Math.hypot(x, y) <= 0.88) out.push([x, y]);
    }
  return out;
})();

// ================= simbol matematika =================
type SymKind = "plus" | "minus" | "times" | "divide" | "equals" | "percent" | "up" | "down";
const SymbolShape: React.FC<{ kind: SymKind; color: string }> = ({ kind, color }) => {
  const { g, m } = useKit("icon");
  const c = m(color, "clay");
  const bar = g.rbox(0.95, 0.22, 0.22, 0.1);
  switch (kind) {
    case "plus":
      return (
        <group>
          <P g={bar} m={c} />
          <P g={bar} m={c} r={[0, 0, PI / 2]} />
        </group>
      );
    case "minus":
      return <P g={bar} m={c} />;
    case "times":
      return (
        <group rotation={[0, 0, PI / 4]}>
          <P g={bar} m={c} />
          <P g={bar} m={c} r={[0, 0, PI / 2]} />
        </group>
      );
    case "divide":
      return (
        <group>
          <P g={bar} m={c} />
          <P g={g.sphere(0.13, 20, 14)} m={c} p={[0, 0.36, 0]} />
          <P g={g.sphere(0.13, 20, 14)} m={c} p={[0, -0.36, 0]} />
        </group>
      );
    case "equals":
      return (
        <group>
          <P g={bar} m={c} p={[0, 0.2, 0]} />
          <P g={bar} m={c} p={[0, -0.2, 0]} />
        </group>
      );
    case "percent":
      return (
        <group>
          <P g={g.torus(0.17, 0.065)} m={c} p={[-0.3, 0.3, 0]} />
          <P g={g.torus(0.17, 0.065)} m={c} p={[0.3, -0.3, 0]} />
          <P g={g.rbox(1.15, 0.16, 0.16, 0.07)} m={c} r={[0, 0, PI / 3.2]} />
        </group>
      );
    case "up":
    case "down":
      return (
        <group rotation={[0, 0, kind === "down" ? PI : 0]}>
          <P g={g.rbox(0.22, 0.8, 0.22, 0.1)} m={c} p={[0, -0.2, 0]} />
          <P g={g.cone(0.36, 0.45, 3)} m={c} p={[0, 0.38, 0]} s={[1, 1, 0.45]} />
        </group>
      );
    default:
      return null;
  }
};

/** variant: plus | minus | times | divide | equals | percent | up | down */
export const MgSymbol: PropFC = ({ o }) => {
  const kinds: SymKind[] = ["plus", "minus", "times", "divide", "equals", "percent", "up", "down"];
  const kind = (kinds as string[]).includes(o.variant ?? "") ? (o.variant as SymKind) : "plus";
  return (
    <group position={[0, 0.7, 0]}>
      <SymbolShape kind={kind} color={col(o, 0, MG.ink)} />
    </group>
  );
};

// ================= latar & dekor grafik data 3D =================
/** dinding + lantai bergrid (cyclorama infografik); colors: [dinding, garis, titik] */
export const MgBackdrop: PropFC = ({ o }) => {
  const { g } = useKit();
  const wall = col(o, 0, MG.paper);
  const wallTex = patternTexture("grid", [wall, col(o, 1, "#ddd6ca"), col(o, 2, "#cfc7b9")], [16, 10]);
  const floorTex = patternTexture("grid", [shade(wall, 0.97), col(o, 1, "#ddd6ca"), col(o, 2, "#cfc7b9")], [16, 12]);
  return (
    <group>
      <mesh geometry={g.plane(64, 40)} position={[0, 20, -6]} receiveShadow>
        <meshStandardMaterial map={wallTex} roughness={0.9} />
      </mesh>
      <mesh geometry={g.plane(64, 48)} position={[0, 0, 18]} rotation={[-PI / 2, 0, 0]} receiveShadow>
        <meshStandardMaterial map={floorTex} roughness={0.9} />
      </mesh>
    </group>
  );
};

/** alas podium dua tingkat (midground grafik): pelat lebar + pelat atas tipis + garis aksen; colors: [alas, atas, aksen] */
export const MgPlinth: PropFC = ({ o }) => {
  const { g, m } = useKit("prop");
  const base = col(o, 0, "#ddd6ca");
  return (
    <group>
      <P g={g.rbox(5.2, 0.22, 2.6, 0.1)} m={m(base, "clay")} p={[0, 0.11, 0]} />
      <P g={g.rbox(4.6, 0.12, 2.1, 0.05)} m={m(col(o, 1, shade(base, 1.06)), "clay")} p={[0, 0.27, 0]} />
      <P g={g.rbox(4.62, 0.035, 0.05, 0.015)} m={m(col(o, 2, MG.a), "clay")} p={[0, 0.27, 1.06]} shadow={false} />
    </group>
  );
};

/** bentuk dekor melayang: variant cube | ring | sphere | pill | half | plus | cone */
export const MgShape: PropFC = ({ o }) => {
  const { t } = useT();
  const { g, m } = useKit("icon");
  const c = m(col(o, 0, MG.c), "clay");
  const ph = (o.at[0] * 1.7 + o.at[1] * 3.1) % (PI * 2);
  const rot: [number, number, number] = [0.4 + t * 0.25 + ph, t * 0.35 + ph, 0.2];
  const v = o.variant ?? "sphere";
  return (
    <group position={[0, Math.sin(t * 0.9 + ph) * 0.12, 0]} rotation={rot}>
      {v === "cube" ? <P g={g.rbox(0.5, 0.5, 0.5, 0.1)} m={c} /> : null}
      {v === "ring" ? <P g={g.torus(0.3, 0.1)} m={c} /> : null}
      {v === "sphere" ? <P g={g.sphere(0.28, 28, 20)} m={c} /> : null}
      {v === "pill" ? <P g={g.capsule(0.14, 0.4)} m={c} /> : null}
      {v === "half" ? <P g={g.torus(0.3, 0.1, PI)} m={c} /> : null}
      {v === "cone" ? <P g={g.cone(0.26, 0.5, 32)} m={c} /> : null}
      {v === "plus" ? (
        <group scale={0.5}>
          <SymbolShape kind="plus" color={col(o, 0, MG.c)} />
        </group>
      ) : null}
    </group>
  );
};

export const CHART_PROPS = {
  mgDonut: MgDonut,
  mgPie: MgPie,
  mgBars: MgBars,
  mgPeople: MgPeople,
  mgLine: MgLine,
  mgBubbles: MgBubbles,
  mgSymbol: MgSymbol,
  mgBackdrop: MgBackdrop,
  mgPlinth: MgPlinth,
  mgShape: MgShape,
};
