/**
 * Generator musik latar prosedural per mood (bebas royalti, deterministik dari seed).
 * Struktur: intro → isi → breakdown → isi → outro. Ducking dilakukan di Remotion.
 */
import type { Mood } from "../../src/scene/catalog.ts";
import {
  SAW,
  SR,
  Stereo,
  TRI,
  adsr,
  masterLoudness,
  mtof,
  mul,
  noise,
  onePoleHP,
  onePoleLP,
  osc,
  reverb,
  rng,
  writeWav,
} from "./dsp.ts";

type Inst = "pluck" | "bell" | "marimba" | "keys";
type Recipe = {
  bpm: number;
  root: number; // midi nada dasar (oktaf 3)
  scale: number[];
  prog: number[]; // derajat skala (0-based) per akor
  barsPerChord: number;
  pad: { gain: number; cutoff: number; table: "saw" | "tri" };
  arp: { inst: Inst; steps: number[]; gain: number; octave: number } | null;
  lead: { inst: Inst; gain: number; density: number } | null;
  bass: { pattern: number[]; gain: number } | null; // langkah 16-an bernada
  kick: number[];
  snare: number[];
  hat: number[];
  shaker: boolean;
  tom: number[];
  pump: number; // sidechain pad 0..1
  reverb: number;
};

const MAJ = [0, 2, 4, 5, 7, 9, 11];
const MIN = [0, 2, 3, 5, 7, 8, 10];
const HARM = [0, 2, 3, 5, 7, 8, 11];
const LYD = [0, 2, 4, 6, 7, 9, 11];
const steps = (s: string) => s.split("").flatMap((c, i) => (c === "x" ? [i] : []));

const RECIPES: Record<Mood, Recipe> = {
  "ceria-fokus": {
    bpm: 112, root: 48, scale: MAJ, prog: [0, 4, 5, 3], barsPerChord: 1,
    pad: { gain: 0.22, cutoff: 1800, table: "tri" },
    arp: { inst: "pluck", steps: steps("x.x.x.x.x.x.x.x."), gain: 0.32, octave: 2 },
    lead: { inst: "bell", gain: 0.16, density: 0.35 },
    bass: { pattern: steps("x.....x.x......."), gain: 0.5 },
    kick: steps("x.......x......."), snare: steps("....x.......x..."), hat: steps("..x...x...x...x."),
    shaker: false, tom: [], pump: 0.15, reverb: 0.25,
  },
  "tenang-positif": {
    bpm: 84, root: 53, scale: MAJ, prog: [0, 4, 5, 3], barsPerChord: 2,
    pad: { gain: 0.3, cutoff: 1400, table: "tri" },
    arp: { inst: "bell", steps: steps("x...x...x...x..."), gain: 0.18, octave: 2 },
    lead: { inst: "keys", gain: 0.14, density: 0.25 },
    bass: { pattern: steps("x..............."), gain: 0.42 },
    kick: steps("x..........x...."), snare: [], hat: [], shaker: true, tom: [], pump: 0, reverb: 0.4,
  },
  "megah-petualangan": {
    bpm: 96, root: 50, scale: MIN, prog: [0, 5, 2, 6], barsPerChord: 1,
    pad: { gain: 0.32, cutoff: 2600, table: "saw" },
    arp: { inst: "pluck", steps: steps("x.xxx.xxx.xxx.xx"), gain: 0.22, octave: 1 },
    lead: { inst: "bell", gain: 0.2, density: 0.45 },
    bass: { pattern: steps("x.......x......."), gain: 0.55 },
    kick: steps("x.....x.x......."), snare: steps("....x.......x..."), hat: [],
    shaker: false, tom: steps("x.......x.x.x..."), pump: 0, reverb: 0.4,
  },
  "penasaran-playful": {
    bpm: 118, root: 55, scale: MAJ, prog: [0, 5, 1, 4], barsPerChord: 1,
    pad: { gain: 0.14, cutoff: 1200, table: "tri" },
    arp: { inst: "marimba", steps: steps("x..x..x.x..x.x.."), gain: 0.34, octave: 1 },
    lead: { inst: "pluck", gain: 0.2, density: 0.4 },
    bass: { pattern: steps("x...x...x...x..."), gain: 0.42 },
    kick: steps("x.......x......."), snare: steps("....x.......x..."), hat: steps("x.x.x.x.x.x.x.x."),
    shaker: false, tom: [], pump: 0, reverb: 0.2,
  },
  "kagum-ambient": {
    bpm: 70, root: 52, scale: LYD, prog: [0, 3, 5, 4], barsPerChord: 2,
    pad: { gain: 0.38, cutoff: 1600, table: "saw" },
    arp: { inst: "bell", steps: steps("x.......x......."), gain: 0.16, octave: 2 },
    lead: { inst: "bell", gain: 0.1, density: 0.15 },
    bass: { pattern: steps("x..............."), gain: 0.35 },
    kick: [], snare: [], hat: [], shaker: false, tom: [], pump: 0, reverb: 0.6,
  },
  "lembut-reflektif": {
    bpm: 76, root: 57, scale: MIN, prog: [0, 5, 2, 6], barsPerChord: 2,
    pad: { gain: 0.26, cutoff: 1100, table: "tri" },
    arp: { inst: "keys", steps: steps("x...x.x.x...x.x."), gain: 0.22, octave: 1 },
    lead: { inst: "keys", gain: 0.1, density: 0.2 },
    bass: { pattern: steps("x..............."), gain: 0.35 },
    kick: steps("x..............."), snare: [], hat: [], shaker: false, tom: [], pump: 0, reverb: 0.5,
  },
  sinematik: {
    bpm: 80, root: 48, scale: MIN, prog: [0, 5, 3, 4], barsPerChord: 2,
    pad: { gain: 0.36, cutoff: 2000, table: "saw" },
    arp: { inst: "pluck", steps: steps("x.x.x.x.x.x.x.x."), gain: 0.16, octave: 0 },
    lead: { inst: "bell", gain: 0.12, density: 0.2 },
    bass: { pattern: steps("x.......x......."), gain: 0.55 },
    kick: steps("x..............."), snare: [], hat: [], shaker: false, tom: steps("x.....x...x....."), pump: 0, reverb: 0.55,
  },
  "elektronik-modern": {
    bpm: 122, root: 45, scale: MIN, prog: [0, 5, 2, 6], barsPerChord: 1,
    pad: { gain: 0.24, cutoff: 2200, table: "saw" },
    arp: { inst: "pluck", steps: steps("xxxxxxxxxxxxxxxx"), gain: 0.2, octave: 2 },
    lead: { inst: "bell", gain: 0.12, density: 0.3 },
    bass: { pattern: steps("..x...x...x...x."), gain: 0.5 },
    kick: steps("x...x...x...x..."), snare: steps("....x.......x..."), hat: steps("..x...x...x...x."),
    shaker: false, tom: [], pump: 0.6, reverb: 0.25,
  },
  "percaya-diri": {
    bpm: 100, root: 46, scale: MAJ, prog: [0, 4, 5, 3], barsPerChord: 1,
    pad: { gain: 0.24, cutoff: 2000, table: "saw" },
    arp: { inst: "pluck", steps: steps("x.x.x.x.x.x.x.x."), gain: 0.24, octave: 1 },
    lead: { inst: "keys", gain: 0.14, density: 0.3 },
    bass: { pattern: steps("x.x...x.x.x...x."), gain: 0.5 },
    kick: steps("x.....x...x....."), snare: steps("....x.......x..."), hat: steps("x.x.x.x.x.x.x.x."),
    shaker: false, tom: [], pump: 0.25, reverb: 0.25,
  },
  "ringan-upbeat": {
    bpm: 120, root: 50, scale: MAJ, prog: [0, 3, 5, 4], barsPerChord: 1,
    pad: { gain: 0.18, cutoff: 1800, table: "tri" },
    arp: { inst: "marimba", steps: steps("x.xx.xx.x.xx.xx."), gain: 0.3, octave: 1 },
    lead: { inst: "bell", gain: 0.14, density: 0.35 },
    bass: { pattern: steps("x...x.x.x...x.x."), gain: 0.45 },
    kick: steps("x.......x......."), snare: steps("....x.......x..."), hat: [],
    shaker: true, tom: [], pump: 0.1, reverb: 0.22,
  },
  "hangat-ceria": {
    bpm: 104, root: 53, scale: MAJ, prog: [0, 5, 3, 4], barsPerChord: 1,
    pad: { gain: 0.2, cutoff: 1500, table: "tri" },
    arp: { inst: "pluck", steps: steps("x..xx.x.x..xx.x."), gain: 0.32, octave: 1 },
    lead: { inst: "marimba", gain: 0.16, density: 0.3 },
    bass: { pattern: steps("x.....x.x......."), gain: 0.45 },
    kick: steps("x.......x......."), snare: steps("....x.......x..."), hat: [],
    shaker: true, tom: [], pump: 0, reverb: 0.3,
  },
  "twist-misterius": {
    bpm: 90, root: 50, scale: HARM, prog: [0, 5, 3, 4], barsPerChord: 1,
    pad: { gain: 0.28, cutoff: 1300, table: "saw" },
    arp: { inst: "pluck", steps: steps("x..x..x...x..x.."), gain: 0.26, octave: 0 },
    lead: { inst: "bell", gain: 0.14, density: 0.25 },
    bass: { pattern: steps("x.......x..x...."), gain: 0.5 },
    kick: steps("x.........x....."), snare: [], hat: steps("x.x.x.x.x.x.x.x."),
    shaker: false, tom: [], pump: 0, reverb: 0.45,
  },
};

// ---------- instrumen ----------
const pluck = (f: number, dur: number, r: () => number, bright = 0.5) => {
  const n = Math.round(dur * SR);
  const L = Math.max(2, Math.round(SR / f));
  const buf = noise(L, r);
  onePoleLP(buf, 1500 + bright * 5000);
  const out = new Float32Array(n);
  let idx = 0;
  const decay = 0.996 - (f > 600 ? 0.004 : 0);
  for (let i = 0; i < n; i++) {
    const a = buf[idx];
    const b = buf[(idx + 1) % L];
    buf[idx] = (a + b) * 0.5 * decay;
    out[i] = a;
    idx = (idx + 1) % L;
  }
  return out;
};
const fmBell = (f: number, dur: number) => {
  const n = Math.round(dur * SR);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const idx = 2.2 * Math.exp(-t * 4);
    out[i] = Math.sin(2 * Math.PI * f * t + idx * Math.sin(2 * Math.PI * f * 3.5 * t)) * Math.exp(-t * 2.2);
  }
  return out;
};
const marimba = (f: number, dur: number) => {
  const n = Math.round(dur * SR);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    out[i] = (Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 6) + 0.35 * Math.sin(2 * Math.PI * f * 4 * t) * Math.exp(-t * 18)) * Math.min(1, t * 400);
  }
  return out;
};
const keys = (f: number, dur: number) => {
  const n = Math.round(dur * SR);
  const a = osc(TRI, f, n);
  const b = osc(TRI, f * 2.003, n);
  for (let i = 0; i < n; i++) a[i] = a[i] * 0.8 + b[i] * 0.25;
  onePoleLP(a, 2500);
  return mul(a, adsr(n, 0.005, 0.4, 0.35, 0.3, dur - 0.3));
};
const playInst = (inst: Inst, f: number, dur: number, r: () => number) =>
  inst === "pluck" ? pluck(f, dur, r) : inst === "bell" ? fmBell(f, dur) : inst === "marimba" ? marimba(f, dur) : keys(f, dur);

const kick = () => {
  const n = Math.round(0.45 * SR);
  const out = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    ph += (2 * Math.PI * (45 + 90 * Math.exp(-t * 28))) / SR;
    out[i] = Math.sin(ph) * Math.exp(-t * 7);
  }
  return out;
};
const snare = (r: () => number) => {
  const n = Math.round(0.25 * SR);
  const nz = onePoleHP(noise(n, r), 900);
  for (let i = 0; i < n; i++) nz[i] *= Math.exp(-(i / SR) * 18) * 0.7 + 0.3 * Math.sin((2 * Math.PI * 190 * i) / SR) * Math.exp(-(i / SR) * 30);
  return nz;
};
const hat = (r: () => number, len = 0.05) => {
  const n = Math.round(len * SR);
  const nz = onePoleHP(noise(n, r), 7000);
  for (let i = 0; i < n; i++) nz[i] *= Math.exp(-(i / SR) * (2 / len) * 2);
  return nz;
};
const tom = () => {
  const n = Math.round(0.6 * SR);
  const out = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    ph += (2 * Math.PI * (70 + 60 * Math.exp(-t * 12))) / SR;
    out[i] = Math.sin(ph) * Math.exp(-t * 5);
  }
  return out;
};

const chordNotes = (rc: Recipe, deg: number, octave: number) =>
  [0, 2, 4].map((k) => {
    const d = deg + k;
    return rc.root + 12 * octave + rc.scale[d % 7] + 12 * Math.floor(d / 7);
  });

/**
 * `accents` = detik pergantian adegan: di tiap titik ditambahkan riser pendek (0,7 dtk) yang memuncak tepat di potongan,
 * lalu crash + sub-boom — ketukan musik "jatuh" persis saat gambar berganti.
 */
export const generateMusic = (mood: Mood, seconds: number, seed: string, outPath: string, accents: number[] = []) => {
  const rc = RECIPES[mood];
  const r = rng(`${seed}|${mood}`);
  const beat = 60 / rc.bpm;
  const bar = beat * 4;
  const step = beat / 4;
  const total = Math.ceil(seconds + 2);
  const bars = Math.ceil(total / bar);
  const n = Math.round(total * SR);
  const pads = new Stereo(n);
  const mel = new Stereo(n);
  const drums = new Stereo(n);

  const K = kick();
  const T = tom();
  // motif melodi 2 bar, diulang dengan variasi
  const motif = Array.from({ length: 8 }).map(() => (r() < rc.lead!.density + 0.1 ? Math.floor(r() * 5) : -1));

  // bagian: intro 2 bar, breakdown di tengah 4 bar, outro 2 bar
  const breakStart = Math.floor(bars / 2) - 2;
  const section = (b: number) => (b < 2 ? "intro" : b >= bars - 2 ? "outro" : b >= breakStart && b < breakStart + 4 ? "break" : "main");
  const kicks: number[] = [];

  for (let b = 0; b < bars; b++) {
    const sec = section(b);
    const t0 = b * bar;
    const deg = rc.prog[Math.floor(b / rc.barsPerChord) % rc.prog.length];
    const notes = chordNotes(rc, deg, 1);

    // pad: dimainkan per akor
    if (b % rc.barsPerChord === 0) {
      const dur = bar * rc.barsPerChord + 0.6;
      const m = Math.round(dur * SR);
      notes.forEach((nn, k) => {
        [-0.07, 0.07].forEach((det, j) => {
          const w = osc(rc.pad.table === "saw" ? SAW : TRI, mtof(nn + det), m, r());
          onePoleLP(w, rc.pad.cutoff * (sec === "break" ? 0.6 : 1));
          mul(w, adsr(m, 0.6, 0.5, 0.8, 0.6, dur - 0.6));
          pads.add(t0, w, rc.pad.gain * 0.35, (k - 1) * 0.35 + (j ? 0.15 : -0.15));
        });
      });
    }
    // bass
    if (rc.bass && sec !== "intro") {
      for (const s of rc.bass.pattern) {
        const f = mtof(rc.root - 12 + rc.scale[deg % 7]);
        const m = Math.round(step * 3.5 * SR);
        const w = osc(SAW, f, m);
        onePoleLP(w, 380);
        const sub = osc(TRI, f, m);
        for (let i = 0; i < m; i++) w[i] = w[i] * 0.5 + sub[i] * 0.8;
        mul(w, adsr(m, 0.005, 0.15, 0.6, 0.08, step * 3.2));
        mel.add(t0 + s * step, w, rc.bass.gain * (sec === "break" ? 0.5 : 1), 0);
      }
    }
    // arpeggio
    if (rc.arp && sec !== "outro") {
      rc.arp.steps.forEach((s, i) => {
        if (sec === "intro" && i % 2) return;
        const nn = notes[i % 3] + 12 * rc.arp!.octave - 12;
        const w = playInst(rc.arp!.inst, mtof(nn), step * 3, r);
        mel.add(t0 + s * step, w, rc.arp!.gain * (0.75 + r() * 0.25), Math.sin(i) * 0.4);
      });
    }
    // melodi (hanya bagian utama)
    if (rc.lead && sec === "main") {
      for (let q = 0; q < 4; q++) {
        const mv = motif[(b % 2) * 4 + q];
        if (mv < 0) continue;
        const d = deg + mv;
        const nn = rc.root + 24 + rc.scale[d % 7] + 12 * Math.floor(d / 7);
        const w = playInst(rc.lead.inst, mtof(nn), beat * 1.8, r);
        mel.add(t0 + q * beat, w, rc.lead.gain, 0.25);
      }
    }
    // drum
    if (sec === "main" || (sec === "break" && b % 2 === 1 && b === breakStart + 3)) {
      for (const s of rc.kick) {
        drums.add(t0 + s * step, K, 0.8, 0);
        kicks.push(t0 + s * step);
      }
      for (const s of rc.snare) drums.add(t0 + s * step, snare(r), 0.32, 0.05);
      for (const s of rc.hat) drums.add(t0 + s * step, hat(r), 0.18 * (0.7 + r() * 0.3), 0.3);
      for (const s of rc.tom) drums.add(t0 + s * step, T, 0.5, -0.15);
      if (rc.shaker) for (let s = 0; s < 16; s++) drums.add(t0 + s * step, hat(r, 0.07), s % 2 ? 0.07 : 0.12, -0.3);
    }
  }

  // sidechain pump pada pad
  if (rc.pump > 0) {
    const env = new Float32Array(n).fill(1);
    for (const kt of kicks) {
      const s0 = Math.round(kt * SR);
      const len = Math.round(beat * 0.9 * SR);
      for (let i = 0; i < len && s0 + i < n; i++) env[s0 + i] = Math.min(env[s0 + i], 1 - rc.pump * Math.exp(-i / (0.12 * SR)));
    }
    for (let i = 0; i < n; i++) {
      pads.L[i] *= env[i];
      pads.R[i] *= env[i];
    }
  }

  // aksen di pergantian adegan
  for (const [i, a] of accents.entries()) {
    if (a < 0.8 || a > total - 0.5) continue;
    const rl = Math.round(0.7 * SR);
    const riser = onePoleHP(noise(rl, r), 1800);
    for (let k = 0; k < rl; k++) riser[k] *= Math.pow(k / rl, 2.2);
    mel.add(a - 0.7, riser, 0.1, i % 2 ? 0.25 : -0.25);
    const cl = Math.round(1.6 * SR);
    const crash = onePoleHP(noise(cl, r), 5200);
    for (let k = 0; k < cl; k++) crash[k] *= Math.exp(-(k / SR) * 3.2);
    drums.add(a, crash, 0.16, i % 2 ? -0.2 : 0.2);
    const sl = Math.round(0.8 * SR);
    const sub = new Float32Array(sl);
    let ph = 0;
    for (let k = 0; k < sl; k++) {
      const t = k / SR;
      ph += (2 * Math.PI * (34 + 30 * Math.exp(-t * 9))) / SR;
      sub[k] = Math.sin(ph) * Math.exp(-t * 5);
    }
    drums.add(a, sub, 0.45, 0);
  }

  reverb(pads, rc.reverb + 0.15);
  reverb(mel, rc.reverb);
  const out = new Stereo(n);
  out.mix(pads, 1);
  out.mix(mel, 1);
  out.mix(drums, 0.9);
  // highpass master ringan
  onePoleHP(out.L, 35);
  onePoleHP(out.R, 35);
  masterLoudness(out, -20, -1);
  writeWav(outPath, out);
  return { bpm: rc.bpm, bars, seconds: total };
};

export const MOOD_RECIPES = RECIPES;
