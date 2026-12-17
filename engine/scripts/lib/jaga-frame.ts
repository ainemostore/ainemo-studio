/**
 * PENJAGA FRAME (pemilik 2026-12-17: "jangan ada lagi glitch, macet, atau lag"): setelah render, video dipindai mencari
 * frame RUSAK TERISOLASI — 1–2 frame yang sangat berbeda dari frame sebelum DAN sesudahnya, padahal frame sebelum &
 * sesudahnya mirip satu sama lain (ciri khas frame hitam/kosong dari kanvas WebGL yang terpotret sebelum selesai digambar
 * di render GPU). Frame itu diganti salinan frame sebelumnya (ffmpeg `freezeframes`), audio disalin apa adanya.
 * Potongan adegan & gerak cepat tidak ikut terdeteksi (frame sebelum & sesudahnya tidak mirip).
 */
import { execFileSync, spawnSync } from "node:child_process";
import { renameSync } from "node:fs";

const W = 72;
const H = 128;

export const cariFrameRusak = (mp4: string): number[][] => {
  const buf = execFileSync("ffmpeg", ["-v", "error", "-i", mp4, "-vf", `scale=${W}:${H}:flags=area,format=gray`, "-f", "rawvideo", "-"], { maxBuffer: 1 << 30 });
  const N = W * H;
  const n = Math.floor(buf.length / N);
  const beda = (i: number, j: number) => {
    let s = 0;
    const a = i * N;
    const b = j * N;
    for (let k = 0; k < N; k++) s += Math.abs(buf[a + k] - buf[b + k]);
    return s / N;
  };
  const rusak: number[][] = [];
  for (let i = 1; i < n - 1; i++) {
    // 1 frame rusak: i berbeda jauh dari i-1 dan i+1, sementara i-1 ≈ i+1
    const d1 = beda(i - 1, i);
    const d2 = beda(i, i + 1);
    if (d1 > 6 && d2 > 6 && beda(i - 1, i + 1) < Math.min(d1, d2) * 0.35) {
      rusak.push([i, i]);
      continue;
    }
    // 2 frame rusak berturut-turut: i & i+1 berbeda dari i-1 dan i+2, sementara i-1 ≈ i+2
    if (i < n - 2 && d1 > 6) {
      const d3 = beda(i + 1, i + 2);
      if (d3 > 6 && beda(i - 1, i + 2) < Math.min(d1, d3) * 0.35) {
        rusak.push([i, i + 1]);
        i++;
      }
    }
  }
  return rusak;
};

/** perbaiki frame rusak di tempat; kembalikan jumlah frame yang diganti */
export const jagaFrame = (mp4: string, log: (s: string) => void) => {
  log("• penjaga frame: memindai frame hitam/rusak…");
  const rusak = cariFrameRusak(mp4);
  if (!rusak.length) {
    log("✔ penjaga frame: tidak ada frame rusak");
    return 0;
  }
  const total = rusak.reduce((s, [a, b]) => s + b - a + 1, 0);
  log(`⚠ penjaga frame: ${total} frame rusak (${rusak.map(([a, b]) => (a === b ? `${a}` : `${a}–${b}`)).join(", ")}) → diganti frame sebelumnya`);
  // freezeframes butuh 2 masukan (sumber + pengganti) → rantai split per titik
  const parts: string[] = [];
  let cur = "0:v";
  rusak.forEach(([a, b], i) => {
    const out = i === rusak.length - 1 ? "vout" : `v${i}`;
    parts.push(`[${cur}]split[s${i}a][s${i}b]`, `[s${i}a][s${i}b]freezeframes=first=${a}:last=${b}:replace=${a - 1}[${out}]`);
    cur = out;
  });
  const filter = parts.join(";");
  const tmp = mp4.replace(/\.mp4$/i, ".jaga.mp4");
  const r = spawnSync(
    "ffmpeg",
    ["-v", "error", "-y", "-i", mp4, "-filter_complex", filter, "-map", "[vout]", "-map", "0:a?", "-c:v", "libx264", "-crf", "18", "-preset", "medium", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-c:a", "copy", "-movflags", "+faststart", tmp],
    { encoding: "utf8" },
  );
  if (r.status !== 0) throw new Error(`penjaga frame gagal menyandi ulang: ${r.stderr}`);
  renameSync(tmp, mp4);
  const sisa = cariFrameRusak(mp4);
  if (sisa.length) log(`⚠ penjaga frame: masih ${sisa.length} titik mencurigakan — periksa video`);
  else log(`✔ penjaga frame: ${total} frame diperbaiki`);
  return total;
};
