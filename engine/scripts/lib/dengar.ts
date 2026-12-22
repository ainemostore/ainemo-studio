/**
 * PRATINJAU BUNYI: `npm run ainemo -- dengar <slug>` → projects/<slug>/build/dengar.mp3.
 * Mencampur persis seperti Soundtrack.tsx (manifest yang sama), sehingga musik & SFX bisa dinilai dalam hitungan detik tanpa merender gambar.
 */
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { duckEnvelope, speechIntervals } from "../../src/audio/redam.ts";
import { VIDEO } from "../../src/scene/catalog.ts";
import type { CaptionWord, Manifest } from "../../src/scene/schema.ts";
import { proj, PUBLIC } from "./paths.ts";

const SR = 48000;
const pcm = (f: string) => {
  // mono → dua kanal penuh, sama seperti browser (bawaan ffmpeg menurunkannya 3 dB)
  const mono = spawnSync("ffprobe", ["-v", "error", "-select_streams", "a:0", "-show_entries", "stream=channels", "-of", "csv=p=0", f], { encoding: "utf8" }).stdout.trim().startsWith("1");
  const r = spawnSync("ffmpeg", ["-v", "error", "-i", f, ...(mono ? ["-af", "pan=stereo|c0=c0|c1=c0"] : []), "-ac", "2", "-ar", String(SR), "-f", "f32le", "-"], { maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new Error(`gagal membaca ${f}: ${r.stderr}`);
  const b = r.stdout as Buffer;
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length - (b.length % 8)));
};
export const campurDengar = (slug: string) => {
  const p = proj(slug);
  const m = JSON.parse(readFileSync(join(p.publicDir, "manifest.json"), "utf8")) as Manifest;
  const iv = speechIntervals(JSON.parse(readFileSync(join(p.publicDir, "captions.json"), "utf8")) as CaptionWord[]);
  const audio = (JSON.parse(readFileSync(p.scene, "utf8")) as { audio?: { musicVolume?: number; duckTo?: number; voiceVolume?: number } }).audio ?? {};
  const total = (m.voiceDurationSec ?? 60) + 1.2;
  const n = Math.ceil(total * SR);
  const o = new Float32Array(n * 2);
  const tambah = (x: Float32Array, dari: number, vol: (t: number) => number, panjang = x.length / 2, ulang = false) => {
    const a = Math.round(dari * SR);
    for (let i = 0; i < panjang; i++) {
      const j = a + i;
      if (j < 0 || j >= n) continue;
      const k = ulang ? i % (x.length / 2) : i;
      if (k * 2 + 1 >= x.length) break;
      const v = vol(i / SR);
      o[j * 2] += x[k * 2] * v;
      o[j * 2 + 1] += x[k * 2 + 1] * v;
    }
  };
  if (m.voiceFile) tambah(pcm(join(p.publicDir, m.voiceFile)), 0, () => audio.voiceVolume ?? 1);
  const penuh = m.campuran?.musikPenuh ?? audio.musicVolume ?? 0.42;
  const bicara = m.campuran?.musikBicara ?? audio.duckTo ?? 0.12;
  if (m.musicFile) tambah(pcm(join(p.publicDir, m.musicFile)), 0, (t) => Math.min(1, t / 1.2, Math.max(0, (total - t) / 2.5)) * (penuh + (bicara - penuh) * duckEnvelope(iv, t)), n, true);
  for (const s of m.suasana ?? []) tambah(pcm(join(PUBLIC, s.file)), s.from / VIDEO.fps, (t) => s.volume * Math.min(1, t / 0.8, Math.max(0, (s.durasi / VIDEO.fps - t) / 0.8)), (s.durasi / VIDEO.fps) * SR, true);
  for (const s of m.sfxAksi ?? []) tambah(pcm(join(PUBLIC, s.file)), s.frame / VIDEO.fps, () => s.volume);
  const utama = m.campuran?.utama ?? 1;
  for (let i = 0; i < o.length; i++) o[i] *= utama;
  const puncak = o.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
  const raw = join(tmpdir(), `dengar-${slug}.f32`);
  writeFileSync(raw, Buffer.from(o.buffer));
  const out = join(p.build, "dengar.mp3");
  const r = spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "f32le", "-ar", String(SR), "-ac", "2", "-i", raw, "-b:a", "192k", out], { encoding: "utf8" });
  if (r.status !== 0) throw new Error(r.stderr);
  return `✔ pratinjau bunyi → ${out}${puncak > 1 ? `\n! puncak ${(20 * Math.log10(puncak)).toFixed(1)} dB (bisa pecah): turunkan volume SFX/musik` : ` (puncak ${(20 * Math.log10(puncak)).toFixed(1)} dB, aman)`}`;
};
