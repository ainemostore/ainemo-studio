/** Generator SFX bebas royalti → engine/public/sfx/*.wav */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { SFX, type SfxName } from "../../src/scene/catalog.ts";
import { SR, Stereo, adsr, master, mul, noise, onePoleHP, onePoleLP, reverb, rng, svfBP, writeWav } from "./dsp.ts";

const sine = (n: number, f: (i: number) => number) => {
  const out = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    ph += (2 * Math.PI * f(i)) / SR;
    out[i] = Math.sin(ph);
  }
  return out;
};
const expDecay = (n: number, tau: number) => {
  const e = new Float32Array(n);
  for (let i = 0; i < n; i++) e[i] = Math.exp(-i / (tau * SR));
  return e;
};

const make: Record<SfxName, () => Stereo> = {
  whoosh: () => {
    const n = Math.round(0.6 * SR);
    const r = rng("whoosh");
    const s = new Stereo(n);
    const bp = svfBP(noise(n, r), (i) => 250 + 2800 * Math.sin((Math.PI * i) / n) ** 2, 0.5);
    const env = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const u = i / n;
      env[i] = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.8)), 2.2);
    }
    mul(bp, env);
    for (let i = 0; i < n; i++) {
      const pan = -0.8 + (1.6 * i) / n;
      s.L[i] = bp[i] * Math.cos(((pan + 1) * Math.PI) / 4);
      s.R[i] = bp[i] * Math.sin(((pan + 1) * Math.PI) / 4);
    }
    reverb(s, 0.25);
    return s;
  },
  swoosh: () => {
    const n = Math.round(0.35 * SR);
    const s = new Stereo(n);
    const bp = svfBP(noise(n, rng("swoosh")), (i) => 1200 + 4000 * (i / n), 0.6);
    mul(bp, adsr(n, 0.12, 0.05, 0.8, 0.18, 0.15));
    s.add(0, bp, 0.9, 0.2);
    reverb(s, 0.2);
    return s;
  },
  pop: () => {
    const n = Math.round(0.16 * SR);
    const s = new Stereo(n);
    const body = sine(n, (i) => 260 + 700 * Math.exp(-i / (0.018 * SR)));
    mul(body, expDecay(n, 0.04));
    const click = onePoleHP(noise(Math.round(0.006 * SR), rng("pop")), 2000);
    s.add(0, body, 1);
    s.add(0, click, 0.25);
    return s;
  },
  ding: () => {
    const n = Math.round(1.6 * SR);
    const s = new Stereo(n);
    const f0 = 1318.5;
    [
      [1, 1, 0.9],
      [2.76, 0.4, 0.45],
      [5.4, 0.2, 0.25],
      [8.93, 0.08, 0.15],
    ].forEach(([ratio, amp, tau]) => {
      const p = sine(n, () => f0 * ratio);
      mul(p, expDecay(n, tau));
      s.add(0, p, amp);
    });
    reverb(s, 0.3);
    return s;
  },
  tick: () => {
    const n = Math.round(0.05 * SR);
    const s = new Stereo(n);
    const p = sine(n, () => 1900);
    mul(p, expDecay(n, 0.006));
    s.add(0, p, 0.9);
    s.add(0, onePoleHP(noise(Math.round(0.004 * SR), rng("tick")), 3000), 0.3);
    return s;
  },
  sparkle: () => {
    const n = Math.round(1.0 * SR);
    const s = new Stereo(n);
    const notes = [2093, 2637, 3136, 3951, 4186];
    notes.forEach((f, k) => {
      const m = Math.round(0.5 * SR);
      const p = sine(m, () => f);
      mul(p, expDecay(m, 0.12));
      s.add(k * 0.07, p, 0.35, -0.6 + k * 0.3);
    });
    reverb(s, 0.45);
    return s;
  },
  thud: () => {
    const n = Math.round(0.4 * SR);
    const s = new Stereo(n);
    const b = sine(n, (i) => 45 + 70 * Math.exp(-i / (0.03 * SR)));
    mul(b, expDecay(n, 0.09));
    const nz = onePoleLP(noise(n, rng("thud")), 400);
    mul(nz, expDecay(n, 0.03));
    s.add(0, b, 1);
    s.add(0, nz, 0.6);
    return s;
  },
  /** hantaman sinematik: sub drop + noise rendah + ekor reverb (pengungkapan besar) */
  impact: () => {
    const n = Math.round(1.6 * SR);
    const s = new Stereo(n);
    const sub = sine(n, (i) => 38 + 90 * Math.exp(-i / (0.06 * SR)));
    mul(sub, expDecay(n, 0.35));
    const nz = onePoleLP(noise(n, rng("impact")), 900);
    mul(nz, expDecay(n, 0.08));
    const hi = onePoleHP(noise(Math.round(0.03 * SR), rng("impact-hi")), 2500);
    s.add(0, sub, 1);
    s.add(0, nz, 0.55);
    s.add(0, hi, 0.2);
    reverb(s, 0.35, 0.9);
    return s;
  },
  /** bip digital pendek dua nada (antarmuka/data muncul) */
  blip: () => {
    const n = Math.round(0.22 * SR);
    const s = new Stereo(n);
    const a = sine(Math.round(0.07 * SR), () => 1760);
    mul(a, expDecay(a.length, 0.02));
    const b = sine(Math.round(0.12 * SR), () => 2637);
    mul(b, expDecay(b.length, 0.035));
    s.add(0, a, 0.6, -0.2);
    s.add(0.075, b, 0.55, 0.2);
    reverb(s, 0.18);
    return s;
  },
  /** semburan data: kicauan bit acak cepat */
  data: () => {
    const n = Math.round(0.6 * SR);
    const s = new Stereo(n);
    const r = rng("data");
    for (let k = 0; k < 22; k++) {
      const len = Math.round((0.012 + r() * 0.02) * SR);
      const f = 900 + Math.floor(r() * 8) * 260;
      const p = sine(len, () => f);
      mul(p, expDecay(len, 0.008));
      s.add(k * 0.024, p, 0.35 * (1 - k / 26), -0.7 + r() * 1.4);
    }
    reverb(s, 0.15);
    return s;
  },
  /** dengung servo mekanis (tutup logam terangkat) */
  servo: () => {
    const n = Math.round(1.1 * SR);
    const s = new Stereo(n);
    const body = sine(n, (i) => 140 + 120 * Math.min(1, i / (0.7 * SR)));
    const buzz = sine(n, (i) => 2 * (140 + 120 * Math.min(1, i / (0.7 * SR))));
    mul(body, adsr(n, 0.08, 0.1, 0.8, 0.25, 0.7));
    mul(buzz, adsr(n, 0.08, 0.1, 0.8, 0.25, 0.7));
    const hiss = svfBP(noise(n, rng("servo")), () => 3200, 1.2);
    mul(hiss, adsr(n, 0.1, 0.1, 0.6, 0.25, 0.7));
    s.add(0, body, 0.45);
    s.add(0, buzz, 0.15);
    s.add(0, hiss, 0.12);
    reverb(s, 0.2);
    return s;
  },
  /** sengatan listrik (saklar menyala) */
  zap: () => {
    const n = Math.round(0.45 * SR);
    const s = new Stereo(n);
    const r = rng("zap");
    const crackle = new Float32Array(n);
    for (let i = 0; i < n; i++) crackle[i] = (r() > 0.92 ? r() * 2 - 1 : 0) * Math.exp(-i / (0.12 * SR));
    const tone = sine(n, (i) => 220 + 1400 * Math.exp(-i / (0.05 * SR)));
    mul(tone, expDecay(n, 0.09));
    s.add(0, onePoleHP(crackle, 1500), 0.7, -0.1);
    s.add(0, tone, 0.35, 0.1);
    reverb(s, 0.2);
    return s;
  },
  /** perpindahan adegan sinematik: desis udara singkat + denyut rendah */
  transit: () => {
    const n = Math.round(0.5 * SR);
    const s = new Stereo(n);
    const bp = svfBP(noise(n, rng("transit")), (i) => 3800 - 3000 * (i / n), 0.6);
    const env = new Float32Array(n);
    for (let i = 0; i < n; i++) env[i] = Math.exp(-i / (0.09 * SR)) * Math.min(1, i / (0.01 * SR));
    mul(bp, env);
    const thump = sine(n, (i) => 60 + 60 * Math.exp(-i / (0.02 * SR)));
    mul(thump, expDecay(n, 0.07));
    s.add(0, bp, 0.6);
    s.add(0, thump, 0.5);
    reverb(s, 0.2);
    return s;
  },
  // ------------------------------------------------ foley benda nyata (lebih realistis dari efek "UI")
  /** dengung kompresor / trafo: 50 Hz + harmonik, getaran halus, 2,4 dtk (bisa diulang) */
  hum: () => {
    const n = Math.round(2.4 * SR);
    const s = new Stereo(n);
    const wob = (i: number) => 1 + 0.004 * Math.sin((2 * Math.PI * 3.1 * i) / SR);
    const env = adsr(n, 0.35, 0.1, 1, 0.6, 0.6);
    for (const [h, g] of [[1, 0.5], [2, 0.32], [3, 0.16], [4, 0.1], [6, 0.05]] as const) {
      const w = sine(n, (i) => 50 * h * wob(i));
      mul(w, env);
      s.add(0, w, g, h % 2 ? -0.1 : 0.1);
    }
    const rattle = onePoleLP(noise(n, rng("hum")), 900);
    for (let i = 0; i < n; i++) rattle[i] *= env[i] * (0.5 + 0.5 * Math.sin((2 * Math.PI * 100 * i) / SR));
    s.add(0, rattle, 0.12);
    reverb(s, 0.12);
    return s;
  },
  /** motor listrik berputar naik lalu stabil (kipas/kompresor menyala) */
  motor: () => {
    const n = Math.round(1.8 * SR);
    const s = new Stereo(n);
    const f = (i: number) => 60 + 240 * (1 - Math.exp(-i / (0.45 * SR)));
    const env = adsr(n, 0.05, 0.1, 0.9, 0.4, 0.7);
    const whine = sine(n, (i) => f(i) * 4);
    const body = sine(n, f);
    mul(whine, env);
    mul(body, env);
    const brush = svfBP(noise(n, rng("motor")), (i) => f(i) * 8, 2);
    mul(brush, env);
    s.add(0, body, 0.45);
    s.add(0, whine, 0.12, 0.15);
    s.add(0, brush, 0.25, -0.15);
    reverb(s, 0.15);
    return s;
  },
  /** kipas: desir udara dengan denyut bilah */
  fan: () => {
    const n = Math.round(2.2 * SR);
    const s = new Stereo(n);
    const air = onePoleLP(noise(n, rng("fan")), 2200);
    const env = adsr(n, 0.4, 0.1, 1, 0.5, 0.6);
    for (let i = 0; i < n; i++) air[i] *= env[i] * (0.75 + 0.25 * Math.sin((2 * Math.PI * 38 * i) / SR));
    s.add(0, air, 0.7);
    reverb(s, 0.2);
    return s;
  },
  /** desis gas/refrigeran memuai di pipa kapiler */
  hiss: () => {
    const n = Math.round(1.6 * SR);
    const s = new Stereo(n);
    const g = svfBP(noise(n, rng("hiss")), (i) => 5200 + 1800 * Math.sin((Math.PI * i) / n), 0.9);
    mul(g, adsr(n, 0.2, 0.1, 0.85, 0.5, 0.6));
    s.add(0, g, 0.6, 0.1);
    reverb(s, 0.25);
    return s;
  },
  /** cairan mengalir/berdeguk di pipa */
  liquid: () => {
    const n = Math.round(1.8 * SR);
    const s = new Stereo(n);
    const r = rng("liquid");
    let t = 0.02;
    while (t < 1.6) {
      const bn = Math.round((0.03 + r() * 0.05) * SR);
      const f0 = 300 + r() * 700;
      const b = sine(bn, (i) => f0 * (1 + 1.6 * (i / bn)));
      mul(b, expDecay(bn, 0.015 + r() * 0.02));
      s.add(t, b, 0.25 + r() * 0.2, r() * 0.8 - 0.4);
      t += 0.04 + r() * 0.12;
    }
    const flow = svfBP(noise(n, r), () => 700, 0.7);
    mul(flow, adsr(n, 0.2, 0.1, 0.8, 0.5, 0.6));
    s.add(0, flow, 0.12);
    reverb(s, 0.3);
    return s;
  },
  /** pintu bersegel karet menutup: dentum lembut + hisap udara */
  seal: () => {
    const n = Math.round(0.7 * SR);
    const s = new Stereo(n);
    const body = sine(n, (i) => 70 + 50 * Math.exp(-i / (0.03 * SR)));
    mul(body, expDecay(n, 0.12));
    const suck = onePoleLP(noise(n, rng("seal")), 1200);
    for (let i = 0; i < n; i++) suck[i] *= Math.exp(-i / (0.05 * SR)) * Math.min(1, i / (0.004 * SR));
    s.add(0, body, 0.8);
    s.add(0, suck, 0.35);
    reverb(s, 0.18);
    return s;
  },
  /** kertas digeser/dibanting ke meja (studio 3D Explainer Documentary) */
  kertas: () => {
    const n = Math.round(0.42 * SR);
    const s = new Stereo(n);
    const r = rng("kertas");
    const geser = svfBP(noise(n, r), (i) => 1800 + 2500 * (i / n), 0.7);
    mul(geser, adsr(n, 0.04, 0.08, 0.5, 0.2, 0.12));
    const kresek = new Float32Array(n);
    const rr = rng("kresek");
    for (let k = 0; k < 26; k++) {
      const at = Math.floor(rr() * n * 0.8);
      const len = Math.round((0.004 + rr() * 0.01) * SR);
      const amp = 0.3 + rr() * 0.7;
      for (let i = 0; i < len && at + i < n; i++) kresek[at + i] += (rr() * 2 - 1) * amp * Math.exp(-i / (0.002 * SR));
    }
    const kr = onePoleHP(kresek, 2500);
    const jatuh = sine(Math.round(0.1 * SR), (i) => 110 - 40 * (i / (0.1 * SR)));
    mul(jatuh, expDecay(jatuh.length, 0.03));
    s.add(0, geser, 0.55, -0.2);
    s.add(0, kr, 0.35, 0.25);
    s.add(0.3, jatuh, 0.5);
    reverb(s, 0.12);
    return s;
  },
  /** gangguan digital pendek (montase arsip / glitch VHS) */
  glitch: () => {
    const n = Math.round(0.26 * SR);
    const s = new Stereo(n);
    const r = rng("glitch");
    const out = new Float32Array(n);
    const blok = Math.round(0.022 * SR);
    for (let b = 0; b * blok < n; b++) {
      const f = 180 + r() * 2400;
      const sq = r() > 0.4;
      const amp = 0.25 + r() * 0.6;
      for (let i = 0; i < blok && b * blok + i < n; i++) {
        const t = (b * blok + i) / SR;
        const v = Math.sin(2 * Math.PI * f * t);
        out[b * blok + i] = (sq ? Math.sign(v) * 0.6 : (r() * 2 - 1) * 0.8) * amp;
      }
    }
    mul(out, adsr(n, 0.005, 0.05, 0.8, 0.1, 0.05));
    s.add(0, onePoleLP(out, 6000), 0.6, 0.1);
    return s;
  },
  /** napas lembut naik (pindah fokus / zoom tembus) */
  fokus: () => {
    const n = Math.round(0.7 * SR);
    const s = new Stereo(n);
    const bp = svfBP(noise(n, rng("fokus")), (i) => 300 + 1600 * (i / n) ** 2, 0.4);
    const env = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const u = i / n;
      env[i] = u < 0.85 ? Math.pow(u / 0.85, 2.4) : Math.max(0, 1 - (u - 0.85) / 0.15);
    }
    mul(bp, env);
    s.add(0, bp, 0.5);
    reverb(s, 0.35);
    return s;
  },
  /** klik relai/termostat */
  click: () => {
    const n = Math.round(0.12 * SR);
    const s = new Stereo(n);
    const c = onePoleHP(noise(n, rng("click")), 2500);
    mul(c, expDecay(n, 0.006));
    const ring = sine(n, () => 2400);
    mul(ring, expDecay(n, 0.012));
    s.add(0, c, 0.8, 0.05);
    s.add(0.004, ring, 0.15);
    return s;
  },
};

export const generateSfx = (dir: string) => {
  mkdirSync(dir, { recursive: true });
  for (const name of SFX) {
    const s = make[name]();
    master(s, -1);
    writeWav(join(dir, `${name}.wav`), s);
  }
  return SFX.map((n) => `${n}.wav`);
};
