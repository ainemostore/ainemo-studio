/**
 * Tekstur pola prosedural (kanvas 2D) untuk lantai & dinding: papan kayu, ubin, wallpaper titik/garis.
 * Deterministik (random(seed) Remotion), di-cache per kunci. Tujuannya: permukaan besar tidak pernah polos.
 */
import { random } from "remotion";
import * as THREE from "three";

export type PatternKind = "planks" | "tiles" | "dots" | "stripes" | "slats" | "plaster" | "grass" | "grid";

const cache = new Map<string, THREE.CanvasTexture>();

const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
/** gelapkan/terangkan warna hex dengan faktor f (1 = tetap) */
export const shade = (hex: string, f: number) => {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(((n >> 16) & 255) * f);
  const g = clamp(((n >> 8) & 255) * f);
  const b = clamp((n & 255) * f);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
};

/**
 * Grading palet modern: warna yang sangat jenuh (warna mainan/primer) diredam, warna kalem dibiarkan.
 * Dipakai terpusat oleh material & tekstur, jadi warna dari scene.json ikut serasi.
 */
const gradeCache = new Map<string, string>();
export const grade = (hex: string) => {
  const hit = gradeCache.get(hex);
  if (hit) return hit;
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return hex;
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const l = (mx + mn) / 2;
  const d = mx - mn;
  let h = 0;
  let sat = 0;
  if (d > 1e-6) {
    sat = d / (1 - Math.abs(2 * l - 1));
    h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
    if (h < 0) h += 1;
  }
  // saturasi di atas 0.42 dikompres; kecerahan ekstrem sedikit ditarik ke tengah
  const s2 = sat > 0.42 ? 0.42 + (sat - 0.42) * 0.55 : sat;
  const l2 = l > 0.9 ? 0.9 + (l - 0.9) * 0.8 : l < 0.12 ? 0.12 - (0.12 - l) * 0.6 : l;
  const q = l2 < 0.5 ? l2 * (1 + s2) : l2 + s2 - l2 * s2;
  const pp = 2 * l2 - q;
  const hue = (t: number) => {
    const tt = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
    if (tt < 1 / 6) return pp + (q - pp) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return pp + (q - pp) * (2 / 3 - tt) * 6;
    return pp;
  };
  const to = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 255);
  const out = `#${((to(hue(h + 1 / 3)) << 16) | (to(hue(h)) << 8) | to(hue(h - 1 / 3))).toString(16).padStart(6, "0")}`;
  gradeCache.set(hex, out);
  return out;
};

export const patternTexture = (kind: PatternKind, colors: string[], repeat: [number, number]) => {
  const key = `${kind}|${colors.join(",")}|${repeat.join("x")}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const S = kind === "grass" || kind === "plaster" ? 512 : 256;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D tidak tersedia untuk tekstur pola");
  const [base, accent = shade(base, 0.85), line = shade(base, 0.7)] = colors.map(grade);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, S, S);
  if (kind === "planks") {
    const rows = 8;
    const h = S / rows;
    for (let r = 0; r < rows; r++) {
      let x = -random(`pl-off${r}`) * 120;
      let k = 0;
      while (x < S) {
        const w = 90 + random(`pl-w${r}-${k}`) * 110;
        const f = 0.9 + random(`pl-f${r}-${k}`) * 0.16;
        ctx.fillStyle = shade(random(`pl-c${r}-${k}`) > 0.6 ? accent : base, f);
        ctx.fillRect(x, r * h, w, h);
        ctx.fillStyle = line;
        ctx.fillRect(x, r * h, 2, h);
        x += w;
        k++;
      }
      ctx.fillStyle = line;
      ctx.fillRect(0, r * h, S, 2);
    }
  } else if (kind === "tiles") {
    const n = 4;
    const t = S / n;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        ctx.fillStyle = (i + j) % 2 ? accent : shade(base, 0.96 + random(`ti${i}${j}`) * 0.08);
        ctx.fillRect(i * t, j * t, t, t);
      }
    ctx.fillStyle = line;
    for (let i = 0; i <= n; i++) {
      ctx.fillRect(i * t - 2, 0, 4, S);
      ctx.fillRect(0, i * t - 2, S, 4);
    }
  } else if (kind === "dots") {
    ctx.fillStyle = accent;
    const step = 64;
    for (let y = 0; y < S; y += step / 2)
      for (let x = (y / (step / 2)) % 2 ? step / 2 : 0; x < S; x += step) {
        ctx.beginPath();
        ctx.arc(x + 0.5, y + 0.5, 9, 0, Math.PI * 2);
        ctx.fill();
      }
  } else if (kind === "slats") {
    // panel bilah vertikal (fluted): tiap bilah bergradasi terang di tengah → gelap di tepi
    const w = 16;
    for (let x = 0; x < S; x += w) {
      const gr = ctx.createLinearGradient(x, 0, x + w, 0);
      gr.addColorStop(0, shade(base, 0.86));
      gr.addColorStop(0.45, shade(base, 1.04));
      gr.addColorStop(0.8, base);
      gr.addColorStop(1, shade(base, 0.8));
      ctx.fillStyle = gr;
      ctx.fillRect(x, 0, w, S);
    }
  } else if (kind === "plaster") {
    // plester halus: bercak lembut besar + bintik halus
    for (let i = 0; i < 60; i++) {
      const x = random(`ps-x${i}`) * S;
      const y = random(`ps-y${i}`) * S;
      const r = 30 + random(`ps-r${i}`) * 80;
      const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${random(`ps-k${i}`) > 0.5 ? "255,255,255" : "0,0,0"},0.035)`);
      gr.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = gr;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 9000; i++) {
      const v = random(`pn${i}`) > 0.5 ? "255,255,255" : "0,0,0";
      ctx.fillStyle = `rgba(${v},${0.03 + random(`pa${i}`) * 0.05})`;
      ctx.fillRect(random(`px${i}`) * S, random(`py${i}`) * S, 1.5, 1.5);
    }
  } else if (kind === "grass") {
    // modulasi netral (dikalikan warna vertex tanah): helai-helai pendek halus, bukan petak
    ctx.fillStyle = "#f4f4f4";
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 14000; i++) {
      const x = random(`gx${i}`) * S;
      const y = random(`gy${i}`) * S;
      const len = 3 + random(`gl${i}`) * 6;
      const a = -Math.PI / 2 + (random(`ga${i}`) - 0.5) * 0.9;
      const v = Math.round(200 + random(`gv${i}`) * 55);
      ctx.strokeStyle = `rgba(${v},${v},${v},0.9)`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
      ctx.stroke();
    }
  } else if (kind === "grid") {
    // grid grafik data 3D: garis tipis + titik di persilangan
    const step = 32;
    ctx.fillStyle = accent;
    for (let x = 0; x < S; x += step) ctx.fillRect(x, 0, 1.5, S);
    for (let y = 0; y < S; y += step) ctx.fillRect(0, y, S, 1.5);
    ctx.fillStyle = line;
    for (let x = 0; x < S; x += step * 2)
      for (let y = 0; y < S; y += step * 2) {
        ctx.beginPath();
        ctx.arc(x + 0.75, y + 0.75, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
  } else {
    const w = 32;
    for (let x = 0; x < S; x += w * 2) {
      ctx.fillStyle = accent;
      ctx.fillRect(x, 0, w, S);
      ctx.fillStyle = line;
      ctx.fillRect(x + w - 2, 0, 2, S);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  cache.set(key, tex);
  return tex;
};
