/**
 * PENGUKUR KENYARINGAN (pemilik 2026-12-22: "pustaka musik tidak berfungsi", ternyata terpasang tetapi ±20 dB di bawah suara → tak terdengar di HP).
 * Semua angka dB = RMS setelah nada < 200 Hz dibuang (yang benar-benar terdengar di speaker HP):
 *   isi    : kenyaringan rata-rata bagian yang berbunyi (jendela 400 md, sepi diabaikan)  → suara & musik
 *   puncak : 100 md terkeras                                                             → SFX
 *   mulai  : detik pertama lagu sudah berbunyi penuh (intro sepi dilewati)
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ENGINE } from "./paths.ts";

export type Keras = { isi: number; puncak: number; mulai: number };
const FC = join(ENGINE, ".cache", "keras.json");
let tembolok: Record<string, Keras> | null = null;
const SRK = 16000;

export const ukurKeras = (file: string): Keras => {
  tembolok ??= existsSync(FC) ? (JSON.parse(readFileSync(FC, "utf8")) as Record<string, Keras>) : {};
  const st = statSync(file);
  const kunci = `${file.replace(/\\/g, "/").split("/").slice(-3).join("/")}|${st.size}`;
  if (tembolok[kunci]) return tembolok[kunci];
  const r = spawnSync("ffmpeg", ["-v", "error", "-i", file, "-af", "highpass=f=200,highpass=f=200", "-ac", "1", "-ar", String(SRK), "-f", "f32le", "-"], { maxBuffer: 1 << 30 });
  if (r.status !== 0 || !r.stdout.length) throw new Error(`tidak bisa mengukur ${file}: ${r.stderr}`);
  const b = r.stdout as Buffer;
  const x = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length - (b.length % 4)));
  const jendela = (md: number) => {
    const w = Math.min(x.length, Math.round((md / 1000) * SRK));
    const o: number[] = [];
    for (let i = 0; i + w <= x.length; i += Math.max(1, Math.round(w / 2))) {
      let q = 0;
      for (let k = i; k < i + w; k++) q += x[k] * x[k];
      o.push(q / w);
    }
    return o;
  };
  const db = (q: number) => 10 * Math.log10(q + 1e-12);
  const a = jendela(400);
  const rata = a.reduce((m, v) => m + v, 0) / a.length;
  const isi = a.filter((v) => v > rata * 0.1); // gerbang −10 dB relatif
  const I = db(isi.reduce((m, v) => m + v, 0) / isi.length);
  const penuh = a.findIndex((_, i) => a.slice(i, i + 5).every((v) => db(v) > I - 4));
  const h: Keras = { isi: Math.round(I * 10) / 10, puncak: Math.round(db(jendela(100).reduce((m, v) => Math.max(m, v), 0)) * 10) / 10, mulai: penuh > 0 ? Math.round(penuh * 0.2 * 10) / 10 : 0 };
  tembolok[kunci] = h;
  mkdirSync(join(ENGINE, ".cache"), { recursive: true });
  writeFileSync(FC, JSON.stringify(tembolok));
  return h;
};
const linear = (db: number) => 10 ** (db / 20);

/** jarak musik di bawah suara (dB): saat bicara & saat jeda. SFX kejadian & suasana juga diukur dari suara. */
export const JARAK = { musikBicara: 13, musikJeda: 7, sfx: 7, suasana: 19 };
/** volume musik (0..1) supaya selalu terdengar sebagai latar, sekeras apa pun lagunya & suaranya */
export const campurMusik = (suara: Keras, musik: Keras) => ({
  bicara: Math.min(1, linear(suara.isi - JARAK.musikBicara - musik.isi)),
  penuh: Math.min(1, linear(suara.isi - JARAK.musikJeda - musik.isi)),
});
/** volume SFX: `bobot` 0..1 lama (0,5 = biasa) menjadi selisih kecil di sekitar JARAK.sfx */
export const campurSfx = (suara: number, sfx: Keras, bobot: number) => Math.min(1, linear(suara - JARAK.sfx + 20 * Math.log10(Math.max(0.2, bobot) / 0.5) * 0.6 - sfx.puncak));
export const campurSuasana = (suara: number, bunyi: Keras, bobot = 1) => Math.min(1, linear(suara - JARAK.suasana - bunyi.isi) * bobot);
