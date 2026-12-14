/** Utilitas DSP kecil untuk generator musik & SFX (deterministik, tanpa dependensi). */
import { writeFileSync } from "node:fs";

export const SR = 44100;

/** PRNG deterministik (mulberry32) — tidak memakai Math.random */
export const rng = (seedStr: string) => {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) {
    h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export class Stereo {
  L: Float32Array;
  R: Float32Array;
  length: number;
  constructor(length: number) {
    this.length = length;
    this.L = new Float32Array(length);
    this.R = new Float32Array(length);
  }
  /** tambahkan sinyal mono di detik t dengan pan -1..1 */
  add(t: number, sig: Float32Array, gain = 1, pan = 0) {
    const off = Math.round(t * SR);
    const gl = gain * Math.cos(((pan + 1) * Math.PI) / 4);
    const gr = gain * Math.sin(((pan + 1) * Math.PI) / 4);
    for (let i = 0; i < sig.length; i++) {
      const j = off + i;
      if (j < 0 || j >= this.length) continue;
      this.L[j] += sig[i] * gl;
      this.R[j] += sig[i] * gr;
    }
  }
  mix(other: Stereo, gain = 1) {
    for (let i = 0; i < this.length; i++) {
      this.L[i] += other.L[i] * gain;
      this.R[i] += other.R[i] * gain;
    }
  }
}

/** tabel gelombang saw band-limited (aditif) untuk pad/bass yang murah dihitung */
const TABLE = 4096;
export const SAW = (() => {
  const t = new Float32Array(TABLE);
  for (let i = 0; i < TABLE; i++) {
    let v = 0;
    for (let h = 1; h <= 24; h++) v += Math.sin((2 * Math.PI * h * i) / TABLE) / h;
    t[i] = v * 0.55;
  }
  return t;
})();
export const TRI = (() => {
  const t = new Float32Array(TABLE);
  for (let i = 0; i < TABLE; i++) {
    let v = 0;
    for (let h = 1; h <= 15; h += 2) v += (Math.sin((2 * Math.PI * h * i) / TABLE) * (((h - 1) / 2) % 2 ? -1 : 1)) / (h * h);
    t[i] = v * 0.8;
  }
  return t;
})();
export const osc = (table: Float32Array, freq: number, n: number, phase0 = 0) => {
  const out = new Float32Array(n);
  let ph = phase0 * TABLE;
  const inc = (freq * TABLE) / SR;
  for (let i = 0; i < n; i++) {
    out[i] = table[Math.floor(ph) & (TABLE - 1)];
    ph += inc;
  }
  return out;
};

export const onePoleLP = (x: Float32Array, cutoff: number) => {
  const a = Math.exp((-2 * Math.PI * cutoff) / SR);
  let y = 0;
  for (let i = 0; i < x.length; i++) {
    y = (1 - a) * x[i] + a * y;
    x[i] = y;
  }
  return x;
};
export const onePoleHP = (x: Float32Array, cutoff: number) => {
  const a = Math.exp((-2 * Math.PI * cutoff) / SR);
  let lp = 0;
  for (let i = 0; i < x.length; i++) {
    lp = (1 - a) * x[i] + a * lp;
    x[i] = x[i] - lp;
  }
  return x;
};
/** state-variable filter band-pass dengan cutoff berubah waktu */
export const svfBP = (x: Float32Array, cutoffAt: (i: number) => number, q = 0.7) => {
  let low = 0;
  let band = 0;
  const out = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) {
    const f = 2 * Math.sin((Math.PI * Math.min(cutoffAt(i), SR / 6)) / SR);
    low += f * band;
    const high = x[i] - low - q * band;
    band += f * high;
    out[i] = band;
  }
  return out;
};

/** envelope ADSR sederhana (detik) */
export const adsr = (n: number, a: number, d: number, s: number, r: number, holdSec: number) => {
  const env = new Float32Array(n);
  const A = a * SR;
  const D = d * SR;
  const H = holdSec * SR;
  const R = r * SR;
  for (let i = 0; i < n; i++) {
    let v: number;
    if (i < A) v = i / A;
    else if (i < A + D) v = 1 - ((i - A) / D) * (1 - s);
    else if (i < H) v = s;
    else v = s * Math.max(0, 1 - (i - H) / R);
    env[i] = v;
  }
  return env;
};
export const mul = (x: Float32Array, e: Float32Array) => {
  for (let i = 0; i < x.length; i++) x[i] *= e[i];
  return x;
};
export const noise = (n: number, r: () => number) => {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = r() * 2 - 1;
  return out;
};

/** Freeverb ringan (8 comb + 4 allpass per kanal) */
export const reverb = (s: Stereo, wet: number, room = 0.84, damp = 0.3) => {
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
  const aps = [556, 441, 341, 225];
  const proc = (x: Float32Array, spread: number) => {
    const out = new Float32Array(x.length);
    const cb = combs.map((l) => ({ buf: new Float32Array(l + spread), i: 0, f: 0 }));
    const ab = aps.map((l) => ({ buf: new Float32Array(l + spread), i: 0 }));
    for (let n = 0; n < x.length; n++) {
      const inp = x[n] * 0.015;
      let acc = 0;
      for (const c of cb) {
        const y = c.buf[c.i];
        c.f = y * (1 - damp) + c.f * damp;
        c.buf[c.i] = inp + c.f * room;
        c.i = (c.i + 1) % c.buf.length;
        acc += y;
      }
      for (const a of ab) {
        const b = a.buf[a.i];
        a.buf[a.i] = acc + b * 0.5;
        acc = b - acc;
        a.i = (a.i + 1) % a.buf.length;
      }
      out[n] = acc;
    }
    return out;
  };
  const wl = proc(s.L, 0);
  const wr = proc(s.R, 23);
  for (let i = 0; i < s.length; i++) {
    s.L[i] = s.L[i] * (1 - wet * 0.5) + wl[i] * wet;
    s.R[i] = s.R[i] * (1 - wet * 0.5) + wr[i] * wet;
  }
};

/**
 * Normalisasi loudness (RMS → targetRmsDb) + soft limiter di `ceilDb`.
 * Dipakai musik agar semua mood sama keras sehingga musicVolume konsisten.
 */
export const masterLoudness = (s: Stereo, targetRmsDb = -20, ceilDb = -1) => {
  let sum = 0;
  for (let i = 0; i < s.length; i++) sum += s.L[i] * s.L[i] + s.R[i] * s.R[i];
  const rms = Math.sqrt(sum / (2 * s.length)) || 1e-9;
  const g = Math.pow(10, targetRmsDb / 20) / rms;
  const ceil = Math.pow(10, ceilDb / 20);
  for (let i = 0; i < s.length; i++) {
    s.L[i] = ceil * Math.tanh((s.L[i] * g) / ceil);
    s.R[i] = ceil * Math.tanh((s.R[i] * g) / ceil);
  }
};

/** soft-clip + normalisasi puncak ke `peakDb` dBFS */
export const master = (s: Stereo, peakDb = -1) => {
  let peak = 0;
  for (let i = 0; i < s.length; i++) peak = Math.max(peak, Math.abs(s.L[i]), Math.abs(s.R[i]));
  const pre = peak > 0 ? 1.4 / peak : 1;
  let p2 = 0;
  for (let i = 0; i < s.length; i++) {
    s.L[i] = Math.tanh(s.L[i] * pre);
    s.R[i] = Math.tanh(s.R[i] * pre);
    p2 = Math.max(p2, Math.abs(s.L[i]), Math.abs(s.R[i]));
  }
  const g = Math.pow(10, peakDb / 20) / (p2 || 1);
  for (let i = 0; i < s.length; i++) {
    s.L[i] *= g;
    s.R[i] *= g;
  }
};

export const writeWav = (path: string, s: Stereo) => {
  const n = s.length;
  const buf = Buffer.alloc(44 + n * 4);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + n * 4, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s.L[i])) * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s.R[i])) * 32767), 46 + i * 4);
  }
  writeFileSync(path, buf);
};
