/**
 * SUARA ALAM GEOGRAFI (pemilik 2026-12-22: "SFX tidak sesuai"): pustaka SFX yang diunduh berisi klik, whoosh, dan jingle, tetapi TIDAK punya
 * angin, ombak, bawah laut, gemuruh bumi, atau angkasa. Semuanya dibuat kode di sini (deterministik, milik ainemo, tanpa lisensi luar).
 *   suasana (berulang mulus ±12 dtk) : latar bunyi tempatnya, dipasang sepanjang adegan
 *   kejadian (sekali bunyi)          : gempa, letusan, batu bergesek, ombak pecah, es retak, langit menggelap, …
 * Buat ulang: npm run ainemo -- suara-alam   → public/pustaka/sfx/alam/*.ogg + katalog.json (kategori "alam")
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { master, masterLoudness, noise, onePoleHP, onePoleLP, reverb, rng, SR, Stereo, svfBP, writeWav } from "../../../scripts/lib/dsp.ts";
import { PUBLIC } from "../../../scripts/lib/paths.ts";

const DUR = 12;
const SAMBUNG = 1.5; // ekor yang dilebur ke awal supaya ulangannya tidak terdengar
type R = () => number;
const lp = (x: Float32Array, f: number, n = 2) => { for (let i = 0; i < n; i++) onePoleLP(x, f); return x; };
const hp = (x: Float32Array, f: number, n = 1) => { for (let i = 0; i < n; i++) onePoleHP(x, f); return x; };
/** naik-turun pelan (hembusan): jumlah sinus acak berperiode DUR → mulus saat berulang */
const hembus = (r: R, _n: number, dasar: number, ayun: number, cepat = 1) => {
  const k = Array.from({ length: 5 }, (_, i) => ({ f: ((i + 1) * cepat) / DUR, p: r() * 6.283, a: 1 / (i + 1.4) }));
  const s = k.reduce((a, x) => a + x.a, 0);
  return (i: number) => Math.max(0, dasar + (ayun * k.reduce((a, x) => a + x.a * Math.sin(6.2832 * x.f * (i / SR) + x.p), 0)) / s);
};
/** desis berwarna dua kanal: pusat pita bergerak bersama hembusan */
const angin = (s: Stereo, benih: string, f0: number, f1: number, q: number, dasar: number, ayun: number, gain: number, cepat = 1) => {
  const n = s.length;
  const g = hembus(rng(`${benih}g`), n, dasar, ayun, cepat);
  for (const [ch, b] of [[s.L, "l"], [s.R, "r"]] as const) {
    const x = svfBP(noise(n, rng(benih + b)), (i) => f0 + (f1 - f0) * Math.min(1, g(i)), q);
    for (let i = 0; i < n; i++) ch[i] += x[i] * gain * g(i) ** 1.6;
  }
};
const sinus = (n: number, f: (t: number) => number, a: (t: number) => number) => {
  const o = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    ph += (6.283185 * f(t)) / SR;
    o[i] = Math.sin(ph) * a(t);
  }
  return o;
};
/** gelembung/tetes: nada pendek yang naik */
const gelembung = (s: Stereo, r: R, jumlah: number, f0: number, f1: number, gain: number, panjang = 0.07) => {
  for (let i = 0; i < jumlah; i++) {
    const f = f0 * (f1 / f0) ** r();
    const d = panjang * (0.6 + r());
    s.add(r() * (s.length / SR - d), sinus(Math.round(d * SR), (t) => f * (1 + 0.9 * (t / d)), (t) => Math.sin(Math.PI * Math.min(1, t / d)) ** 2 * Math.exp((-3 * t) / d)), gain * (0.3 + 0.7 * r()), r() * 1.6 - 0.8);
  }
};
const letup = (s: Stereo, r: R, jumlah: number, lo: number, hi: number, gain: number, d = 0.012) => {
  for (let i = 0; i < jumlah; i++) {
    const x = hp(lp(noise(Math.round(d * SR * (0.5 + r())), r), hi, 1), lo);
    for (let k = 0; k < x.length; k++) x[k] *= Math.exp(-k / (x.length * 0.28));
    s.add(r() * (s.length / SR - 0.05), x, gain * r() ** 2, r() * 1.8 - 0.9);
  }
};
const gemuruh = (s: Stereo, benih: string, f: number, gain: number, g: (i: number) => number) => {
  for (const [ch, b] of [[s.L, "l"], [s.R, "r"]] as const) {
    const x = lp(noise(s.length, rng(benih + b)), f, 3);
    for (let i = 0; i < x.length; i++) ch[i] += x[i] * gain * g(i);
  }
};

/**
 * Speaker HP tidak memutar nada < 250 Hz. Bunyi rendah (gempa, lava, angkasa) diberi harmonik 250–1500 Hz dari bentuk gelombangnya sendiri
 * sampai bagian yang terdengar di HP hanya `sela` dB di bawah keseluruhannya; karakter rendahnya tetap untuk earphone.
 */
const terdengarDiHP = (s: Stereo, sela = 8) => {
  const rms = (x: Float32Array) => Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length) || 1e-9;
  for (const ch of [s.L, s.R]) {
    const semua = rms(ch);
    const atas = rms(hp(ch.slice(), 250, 3));
    const target = semua * 10 ** (-sela / 20);
    if (atas >= target) continue;
    const x = ch.slice();
    for (let i = 0; i < x.length; i++) { const v = x[i] / semua; x[i] = Math.tanh(v * 2.2) * (0.6 + 0.4 * Math.abs(v)) + 0.5 * Math.abs(Math.tanh(v * 1.4)); }
    lp(hp(x, 250, 3), 1500, 2);
    const g = (target - atas) / rms(x);
    for (let i = 0; i < x.length; i++) ch[i] += x[i] * g;
  }
};

type Buat = (s: Stereo, r: R) => void;
const SUASANA: Record<string, [nama: string, ket: string, tag: string[], Buat]> = {
  "angin-gunung": ["Angin gunung", "hembusan angin lebar di ketinggian", ["angin", "gunung"], (s) => { angin(s, "ag1", 140, 520, 0.9, 0.55, 0.45, 1); angin(s, "ag2", 600, 1500, 0.35, 0.3, 0.5, 0.22, 2); }],
  "angin-gurun": ["Angin gurun", "angin kering dengan desis pasir", ["angin", "gurun", "pasir"], (s) => { angin(s, "gu1", 220, 700, 0.8, 0.5, 0.4, 0.9); angin(s, "gu2", 3500, 6000, 0.9, 0.3, 0.45, 0.1, 3); }],
  "angin-es": ["Angin kutub", "angin dingin melengking tipis", ["angin", "es", "kutub"], (s) => { angin(s, "es1", 260, 900, 0.5, 0.5, 0.5, 0.8); angin(s, "es2", 1100, 2100, 0.14, 0.25, 0.5, 0.2, 2); }],
  ombak: ["Ombak laut", "ombak datang dan surut", ["laut", "ombak", "pantai"], (s) => {
    const n = s.length;
    for (const [ch, b, fase] of [[s.L, "l", 0], [s.R, "r", 0.12]] as const) {
      const rendah = lp(noise(n, rng(`om${b}`)), 420, 2);
      const buih = hp(lp(noise(n, rng(`ob${b}`)), 5200, 1), 900);
      for (let i = 0; i < n; i++) {
        const u = ((i / SR / 6 + fase) % 1 + 1) % 1; // satu ombak 6 dtk
        const naik = u < 0.38 ? (u / 0.38) ** 2 : Math.exp((-(u - 0.38)) * 4.6);
        const pecah = u < 0.32 ? 0 : Math.exp(-(u - 0.32) * 5.2) * Math.min(1, (u - 0.32) * 18);
        ch[i] += rendah[i] * (0.9 + 2.4 * naik) + buih[i] * (0.05 + 0.42 * pecah);
      }
    }
  }],
  "bawah-air": ["Bawah laut", "dengung dalam dengan gelembung jarang", ["laut", "bawah air", "selam"], (s, r) => { gemuruh(s, "ba", 150, 6, hembus(r, s.length, 0.8, 0.3)); gelembung(s, r, 34, 260, 900, 0.09, 0.09); reverb(s, 0.5, 0.88, 0.5); }],
  sungai: ["Aliran sungai", "air mengalir di bebatuan", ["sungai", "air", "arus"], (s, r) => { angin(s, "su1", 500, 1100, 1.1, 0.7, 0.18, 0.7, 4); angin(s, "su2", 1700, 3000, 1.1, 0.6, 0.2, 0.3, 6); gelembung(s, r, 620, 420, 1900, 0.16, 0.05); }],
  hutan: ["Hutan tropis", "serangga, burung jauh, dan daun", ["hutan", "rawa", "tropis"], (s, r) => {
    angin(s, "hu1", 350, 900, 0.9, 0.35, 0.3, 0.35);
    for (const [f, laju, pan, g] of [[4300, 17, -0.6, 0.05], [3700, 13, 0.5, 0.045], [5200, 23, 0.1, 0.025]] as const)
      s.add(0, sinus(s.length, () => f, (t) => Math.max(0, Math.sin(6.2832 * Math.round(laju * DUR) / DUR * t)) ** 3 * (0.4 + 0.6 * Math.max(0, Math.sin((6.2832 * t * 3) / DUR + f)))), g, pan);
    for (let i = 0; i < 9; i++) { const f = 2100 + r() * 1500; const d = 0.12 + r() * 0.12; const t0 = r() * (DUR - 1); const pn = r() * 1.6 - 0.8; for (let k = 0; k < 2 + Math.floor(r() * 3); k++) s.add(t0 + k * (d + 0.06), sinus(Math.round(d * SR), (t) => f * (1 + 0.35 * Math.sin((Math.PI * t) / d)), (t) => Math.sin((Math.PI * t) / d) ** 2), 0.07, pn); }
    reverb(s, 0.35, 0.82, 0.4);
  }],
  hujan: ["Hujan", "hujan rata dengan tetes", ["hujan", "badai"], (s, r) => { angin(s, "hj", 2200, 4200, 1.4, 0.75, 0.12, 0.5, 2); gemuruh(s, "hjr", 260, 1.2, () => 1); letup(s, r, 900, 1500, 7000, 0.35, 0.006); }],
  "gemuruh-bumi": ["Gemuruh perut bumi", "getaran sangat rendah dan batu berderak", ["bumi", "lempeng", "gempa"], (s, r) => { gemuruh(s, "gb", 75, 16, hembus(r, s.length, 0.7, 0.45, 2)); gemuruh(s, "gb2", 230, 1.8, hembus(r, s.length, 0.4, 0.5, 3)); letup(s, r, 46, 120, 900, 0.7, 0.05); reverb(s, 0.3, 0.85, 0.6); }],
  lava: ["Lava mendidih", "lava bergolak dan meletup", ["lava", "magma", "gunung api"], (s, r) => { gemuruh(s, "la", 190, 5, hembus(r, s.length, 0.7, 0.4, 3)); gelembung(s, r, 90, 60, 190, 0.55, 0.16); letup(s, r, 260, 700, 4000, 0.16, 0.012); }],
  angkasa: ["Ruang angkasa", "dengung luas yang berubah pelan", ["angkasa", "planet", "bintang"], (s, r) => {
    for (const [f, g, pan] of [[55, 0.34, -0.2], [82.5, 0.22, 0.3], [110.16, 0.16, -0.5], [165.08, 0.09, 0.5], [247.5, 0.035, -0.7], [330.16, 0.025, 0.7]] as const) { const p = r() * 6; s.add(0, sinus(s.length, () => f, (t) => 0.6 + 0.4 * Math.sin((6.2832 * t * (1 + (f % 3))) / DUR + p)), g, pan); }
    angin(s, "ak", 500, 1200, 0.5, 0.25, 0.4, 0.1);
    reverb(s, 0.6, 0.92, 0.35);
  }],
};
const env = (n: number, a: number, turun: number) => (i: number) => Math.min(1, i / (a * SR)) * Math.exp(-Math.max(0, i - a * SR) / (turun * SR)) * Math.min(1, (n - i) / (0.15 * SR));
/** [nama, ket, tag, panjang dtk, detik puncak, pembuat] */
const KEJADIAN: Record<string, [string, string, string[], number, number, Buat]> = {
  gempa: ["Gempa", "tanah berguncang lalu mereda", ["gempa", "guncang"], 4.2, 0.35, (s, r) => { const e = env(s.length, 0.3, 1.3); gemuruh(s, "ge", 85, 26, (i) => e(i) * (0.75 + 0.25 * Math.sin((i / SR) * 58))); gemuruh(s, "ge2", 420, 2.6, (i) => e(i) * (0.5 + 0.5 * Math.sin((i / SR) * 41))); letup(s, r, 60, 200, 1800, 0.8, 0.04); }],
  letusan: ["Letusan", "dentuman lalu semburan panjang", ["letusan", "meletus", "erupsi"], 4.6, 0.06, (s, r) => { s.add(0, sinus(s.length, (t) => 34 + 46 * Math.exp(-t * 5), (t) => Math.min(1, t / 0.02) * Math.exp(-t * 1.5)), 1.1); const e = env(s.length, 0.05, 1.2); gemuruh(s, "le", 700, 2.6, e); gemuruh(s, "le2", 90, 16, e); letup(s, r, 120, 500, 4000, 0.3, 0.02); reverb(s, 0.35, 0.88, 0.5); }],
  "lava-letup": ["Lava menyembur", "semburan lava pendek", ["lava", "magma"], 2.2, 0.25, (s, r) => { const e = env(s.length, 0.2, 0.6); gemuruh(s, "ll", 380, 3.4, e); gelembung(s, r, 16, 70, 220, 0.8, 0.16); letup(s, r, 70, 800, 5000, 0.3, 0.012); }],
  "gesek-batu": ["Batu bergesek", "dua bidang batu saling menekan", ["lempeng", "gesek", "retak"], 2.4, 0.5, (s, r) => { const n = s.length; const x = svfBP(noise(n, r), (i) => 260 + 240 * Math.sin((i / n) * 3), 0.7); let g = 0; for (let i = 0; i < n; i++) { if (i % 380 === 0) g = r() ** 2; const e = Math.sin((Math.PI * i) / n) ** 0.7; s.L[i] += x[i] * (0.25 + g) * e; s.R[i] += x[i] * (0.25 + (1 - g) * 0.8) * e; } gemuruh(s, "gs", 80, 8, (i) => Math.sin((Math.PI * i) / n)); }],
  "ombak-pecah": ["Ombak besar pecah", "satu ombak besar menghantam", ["tsunami", "ombak", "laut"], 3.8, 0.9, (s) => { const n = s.length; for (const [ch, b] of [[s.L, "l"], [s.R, "r"]] as const) { const a = lp(noise(n, rng(`op${b}`)), 300, 2); const c = hp(lp(noise(n, rng(`oq${b}`)), 4800, 1), 500); for (let i = 0; i < n; i++) { const t = i / SR; const naik = Math.min(1, (t / 0.9) ** 2) * Math.exp(-Math.max(0, t - 0.9) * 1.3); ch[i] += (a[i] * 4 * naik + c[i] * 0.55 * (t < 0.8 ? 0 : Math.min(1, (t - 0.8) * 8) * Math.exp(-(t - 0.8) * 1.25))) * Math.min(1, (3.8 - t) / 0.4); } } }],
  "es-retak": ["Es retak", "es besar pecah lalu bergema", ["es", "gletser", "membeku"], 2.4, 0.03, (s, r) => { for (let k = 0; k < 7; k++) { const x = svfBP(noise(Math.round(0.09 * SR), r), () => 1500 + r() * 0 + k * 420, 0.35); for (let i = 0; i < x.length; i++) x[i] *= Math.exp(-i / (0.016 * SR)); s.add(k * 0.035 + (k > 3 ? 0.25 : 0), x, 1.2 / (1 + k * 0.4), r() * 1.4 - 0.7); } s.add(0, sinus(Math.round(0.5 * SR), (t) => 95 - 60 * t, (t) => Math.exp(-t * 9)), 0.8); reverb(s, 0.5, 0.9, 0.3); }],
  menggelap: ["Langit menggelap", "nada turun pelan, cahaya hilang", ["gerhana", "gelap", "hilang"], 3.4, 1.3, (s) => { for (const [k, g] of [[1, 0.5], [1.5, 0.25], [2.01, 0.16]] as const) s.add(0, sinus(s.length, (t) => k * (62 + 58 * Math.exp(-t * 0.9)), (t) => Math.sin((Math.PI * Math.min(1, t / 3.4)) ** 1) ** 1.2), g, k - 1.5); angin(s, "mg", 900, 200, 0.8, 0.5, 0.2, 0.16); reverb(s, 0.5, 0.9, 0.45); }],
  merekah: ["Cahaya merekah", "udara naik dan kilau halus", ["terbit", "terang", "cahaya"], 2.8, 1.5, (s, r) => { const n = s.length; const x = svfBP(noise(n, r), (i) => 400 + 3200 * (i / n) ** 2, 0.6); for (let i = 0; i < n; i++) { const t = i / SR; const e = Math.min(1, t / 1.5) ** 2 * Math.exp(-Math.max(0, t - 1.5) * 2.6); s.L[i] += x[i] * e * 0.35; s.R[i] += x[i] * e * 0.35; } [523.3, 784, 1046.5, 1568].forEach((f, i) => s.add(1.1 + i * 0.09, sinus(Math.round(1.4 * SR), () => f, (t) => Math.min(1, t / 0.03) * Math.exp(-t * 3)), 0.1, i * 0.4 - 0.6)); reverb(s, 0.5, 0.9, 0.25); }],
  "melintas-jauh": ["Bayangan melintas", "udara tebal lewat dari kiri ke kanan", ["melesat", "melintas", "menyapu"], 2.6, 1.1, (s, r) => { const n = s.length; const x = svfBP(noise(n, r), (i) => 180 + 620 * Math.exp(-(((i / SR - 1.1) / 0.5) ** 2)), 0.6); for (let i = 0; i < n; i++) { const t = i / SR; const e = Math.exp(-(((t - 1.1) / 0.55) ** 2)); const p = Math.min(1, t / 2.4) * 1.5708; s.L[i] += x[i] * e * Math.cos(p); s.R[i] += x[i] * e * Math.sin(p); } gemuruh(s, "mj", 70, 7, (i) => Math.exp(-(((i / SR - 1.1) / 0.6) ** 2))); }],
};

export const ID_SUASANA = Object.keys(SUASANA).map((k) => `g-${k}`);
export const buatSuaraAlam = (log: (s: string) => void = () => {}) => {
  const dir = join(PUBLIC, "pustaka", "sfx", "alam");
  mkdirSync(dir, { recursive: true });
  const kf = join(PUBLIC, "pustaka", "sfx", "katalog.json");
  const kat = JSON.parse(readFileSync(kf, "utf8")) as { kategori: Record<string, string>; suara: { id: string; kategori: string }[] };
  const baru: unknown[] = [];
  const tulis = (id: string, s: Stereo, nama: string, ket: string, tag: string[], sub: string, sinkron: number | null) => {
    const wav = join(tmpdir(), `ainemo-${id}.wav`);
    writeWav(wav, s);
    const r = spawnSync("ffmpeg", ["-v", "error", "-y", "-i", wav, "-c:a", "libvorbis", "-q:a", "5", join(dir, `${id}.ogg`)], { encoding: "utf8" });
    if (r.status !== 0) throw new Error(r.stderr);
    baru.push({ id, nama, kategori: "alam", sub, tag, cocok: ["Studio Geografi 3D"], hindari: [], ket, sinkron, level: "soft", sumber: "ainemo (dibuat kode)", lisensi: "milik ainemo", tautan: "", file: `pustaka/sfx/alam/${id}.ogg`, durasi: Math.round((s.length / SR) * 1000) / 1000 });
    log(`  ${id} · ${nama}`);
  };
  for (const [k, [nama, ket, tag, fn]] of Object.entries(SUASANA)) {
    const p = new Stereo(Math.round((DUR + SAMBUNG) * SR));
    fn(p, rng(`suasana-${k}`));
    terdengarDiHP(p, 9);
    const s = new Stereo(DUR * SR);
    const m = Math.round(SAMBUNG * SR);
    for (let i = 0; i < s.length; i++) {
      const u = i < m ? i / m : 1; // leburan daya-sama: ekor potongan → awal
      const a = Math.sin((u * Math.PI) / 2);
      const b = Math.cos((u * Math.PI) / 2);
      s.L[i] = p.L[i] * a + (i < m ? p.L[s.length + i] * b : 0);
      s.R[i] = p.R[i] * a + (i < m ? p.R[s.length + i] * b : 0);
    }
    masterLoudness(s, -20, -2);
    tulis(`g-${k}`, s, nama, ket, tag, "suasana", null);
  }
  for (const [k, [nama, ket, tag, d, sinkron, fn]] of Object.entries(KEJADIAN)) {
    const s = new Stereo(Math.round(d * SR));
    fn(s, rng(`kejadian-${k}`));
    terdengarDiHP(s, 7);
    const n = s.length;
    for (let i = 0; i < n; i++) { const e = Math.min(1, (n - i) / (0.25 * SR)); s.L[i] *= e; s.R[i] *= e; }
    master(s, -2);
    tulis(`g-${k}`, s, nama, ket, tag, "kejadian", sinkron);
  }
  kat.kategori.alam = "Alam, bumi & angkasa";
  kat.suara = [...kat.suara.filter((x) => x.kategori !== "alam"), ...(baru as typeof kat.suara)];
  writeFileSync(kf, JSON.stringify(kat, null, 1));
  return baru.length;
};
