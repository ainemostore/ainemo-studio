/**
 * Model AI lokal (tanpa internet setelah unduhan pertama, jalan di CPU) — studio 3D Explainer Documentary.
 *  - kedalaman foto: Depth Anything V2 Small (Apache-2.0) → peta kedalaman untuk "foto hidup" (parallax 3D)
 *  - deteksi wajah: YuNet 2023mar (MIT, OpenCV Zoo) → buram wajah anak/orang yang harus dilindungi
 * Model diunduh sekali dari GitHub ke engine/.cache/model/ (tidak ikut kit; dikecualikan build-kit).
 */
import { existsSync, mkdirSync, renameSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ENGINE } from "./paths.ts";

const MODEL = {
  kedalaman: { file: "depth-anything-v2-small.onnx", url: "https://github.com/fabio-sim/Depth-Anything-ONNX/releases/download/v2.0.0/depth_anything_v2_vits.onnx", min: 99e6 },
  wajah: { file: "yunet-2023mar.onnx", url: "https://github.com/opencv/opencv_zoo/raw/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx", min: 2e5 },
} as const;

type Sesi = import("onnxruntime-node").InferenceSession;
const sesi = new Map<string, Sesi>();
const muatModel = async (k: keyof typeof MODEL, log: (s: string) => void) => {
  const ort = (await import("onnxruntime-node")).default;
  if (sesi.has(k)) return { ort, s: sesi.get(k)! };
  const m = MODEL[k];
  const f = join(ENGINE, ".cache", "model", m.file);
  if (!existsSync(f) || statSync(f).size < m.min) {
    mkdirSync(dirname(f), { recursive: true });
    log(`mengunduh model ${k} (${(m.min / 1e6).toFixed(0)} MB, sekali saja)…`);
    const r = await fetch(m.url);
    if (!r.ok) throw new Error(`gagal unduh model ${k}: HTTP ${r.status}`);
    writeFileSync(f + ".part", Buffer.from(await r.arrayBuffer()));
    renameSync(f + ".part", f);
  }
  const s = await ort.InferenceSession.create(f);
  sesi.set(k, s);
  return { ort, s };
};

/** peta kedalaman (abu-abu 8-bit, putih = dekat) seukuran foto (maks 1600 px) → PNG */
export const petaKedalaman = async (foto: string, out: string, log: (s: string) => void = () => {}) => {
  const sharp = (await import("sharp")).default;
  const { ort, s } = await muatModel("kedalaman", log);
  const N = 518;
  const meta = await sharp(foto).rotate().metadata();
  const raw = await sharp(foto).rotate().removeAlpha().resize(N, N, { fit: "fill" }).raw().toBuffer();
  const MEAN = [0.485, 0.456, 0.406];
  const STD = [0.229, 0.224, 0.225];
  const t = new Float32Array(3 * N * N);
  for (let i = 0; i < N * N; i++) for (let c = 0; c < 3; c++) t[c * N * N + i] = (raw[i * 3 + c] / 255 - MEAN[c]) / STD[c];
  const r = await s.run({ [s.inputNames[0]]: new ort.Tensor("float32", t, [1, 3, N, N]) });
  const d = r[s.outputNames[0]].data as Float32Array;
  let mi = Infinity;
  let ma = -Infinity;
  for (const v of d) {
    if (v < mi) mi = v;
    if (v > ma) ma = v;
  }
  const g = Buffer.alloc(N * N);
  for (let i = 0; i < N * N; i++) g[i] = Math.round((255 * (d[i] - mi)) / Math.max(1e-6, ma - mi));
  const W0 = meta.orientation && meta.orientation >= 5 ? meta.height! : meta.width!;
  const H0 = meta.orientation && meta.orientation >= 5 ? meta.width! : meta.height!;
  const k = Math.min(1, 1600 / Math.max(W0, H0));
  await sharp(g, { raw: { width: N, height: N, channels: 1 } })
    .resize(Math.round(W0 * k), Math.round(H0 * k))
    .blur(1.2)
    .png()
    .toFile(out);
  return out;
};

export type Wajah = { x: number; y: number; w: number; h: number; skor: number };

/** deteksi wajah (YuNet). Kotak dalam piksel foto asli. */
export const deteksiWajah = async (foto: string, log: (s: string) => void = () => {}, ambang = 0.5): Promise<Wajah[]> => {
  const sharp = (await import("sharp")).default;
  const { ort, s } = await muatModel("wajah", log);
  const N = 640;
  const img = sharp(foto).rotate().removeAlpha();
  const meta = await img.clone().metadata();
  const { data, info } = await img.clone().resize(N, N, { fit: "contain", position: "left top", background: "#000" }).raw().toBuffer({ resolveWithObject: true });
  const W0 = info.width; // = N
  const sk = Math.max(meta.orientation && meta.orientation >= 5 ? meta.height! : meta.width!, meta.orientation && meta.orientation >= 5 ? meta.width! : meta.height!) / N;
  const t = new Float32Array(3 * N * N);
  // YuNet: BGR, 0–255, tanpa normalisasi
  for (let i = 0; i < N * N; i++) {
    t[i] = data[i * 3 + 2];
    t[N * N + i] = data[i * 3 + 1];
    t[2 * N * N + i] = data[i * 3];
  }
  const r = await s.run({ input: new ort.Tensor("float32", t, [1, 3, N, N]) });
  const kotak: Wajah[] = [];
  for (const st of [8, 16, 32]) {
    const cls = r[`cls_${st}`].data as Float32Array;
    const obj = r[`obj_${st}`].data as Float32Array;
    const bb = r[`bbox_${st}`].data as Float32Array;
    const kol = W0 / st;
    for (let i = 0; i < cls.length; i++) {
      const skor = Math.sqrt(Math.min(1, Math.max(0, cls[i])) * Math.min(1, Math.max(0, obj[i])));
      if (skor < ambang) continue;
      const row = Math.floor(i / kol);
      const col = i % kol;
      const cx = (col + bb[i * 4]) * st;
      const cy = (row + bb[i * 4 + 1]) * st;
      const w = Math.exp(bb[i * 4 + 2]) * st;
      const h = Math.exp(bb[i * 4 + 3]) * st;
      kotak.push({ x: (cx - w / 2) * sk, y: (cy - h / 2) * sk, w: w * sk, h: h * sk, skor });
    }
  }
  // NMS
  kotak.sort((a, b) => b.skor - a.skor);
  const iou = (a: Wajah, b: Wajah) => {
    const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
    const iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    const i = ix * iy;
    return i / (a.w * a.h + b.w * b.h - i);
  };
  const hasil: Wajah[] = [];
  for (const k of kotak) if (!hasil.some((h) => iou(h, k) > 0.3)) hasil.push(k);
  return hasil.sort((a, b) => a.x - b.x).map((k) => ({ x: Math.round(k.x), y: Math.round(k.y), w: Math.round(k.w), h: Math.round(k.h), skor: Math.round(k.skor * 100) / 100 }));
};

/** pratinjau bernomor (dilihat AI untuk memutuskan wajah mana yang diburamkan, mis. anak-anak) */
export const pratinjauWajah = async (foto: string, wajah: Wajah[], out: string) => {
  const sharp = (await import("sharp")).default;
  const m = await sharp(foto).rotate().metadata();
  const W = m.orientation && m.orientation >= 5 ? m.height! : m.width!;
  const H = m.orientation && m.orientation >= 5 ? m.width! : m.height!;
  const lw = Math.max(3, Math.round(W / 300));
  const fs = Math.max(20, Math.round(W / 30));
  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">${wajah
    .map((f, i) => `<rect x="${f.x}" y="${f.y}" width="${f.w}" height="${f.h}" fill="none" stroke="#ffd51e" stroke-width="${lw}"/><rect x="${f.x}" y="${Math.max(0, f.y - fs - 6)}" width="${fs * 1.4}" height="${fs + 6}" fill="#ffd51e"/><text x="${f.x + 5}" y="${Math.max(fs, f.y - 6)}" font-family="Arial" font-weight="700" font-size="${fs}" fill="#000">${i + 1}</text>`)
    .join("")}</svg>`;
  await sharp(foto).rotate().composite([{ input: Buffer.from(svg) }]).resize(1200, 1200, { fit: "inside" }).jpeg({ quality: 82 }).toFile(out);
};

/** buramkan wajah terpilih (indeks mulai 1; kosong = semua) — pikselasi kasar + blur, tidak bisa dikembalikan */
export const buramWajah = async (foto: string, wajah: Wajah[], pilih: number[] | null, out: string) => {
  const sharp = (await import("sharp")).default;
  const comp: { input: Buffer; left: number; top: number }[] = [];
  const m = await sharp(foto).rotate().metadata();
  const W = m.orientation && m.orientation >= 5 ? m.height! : m.width!;
  const H = m.orientation && m.orientation >= 5 ? m.width! : m.height!;
  for (let i = 0; i < wajah.length; i++) {
    if (pilih && !pilih.includes(i + 1)) continue;
    const f = wajah[i];
    const pad = 0.25;
    const x = Math.max(0, Math.round(f.x - f.w * pad));
    const y = Math.max(0, Math.round(f.y - f.h * pad));
    const w = Math.min(W - x, Math.round(f.w * (1 + 2 * pad)));
    const h = Math.min(H - y, Math.round(f.h * (1 + 2 * pad)));
    if (w < 4 || h < 4) continue;
    const kecil = await sharp(foto).rotate().extract({ left: x, top: y, width: w, height: h }).resize(Math.max(2, Math.round(w / 14)), Math.max(2, Math.round(h / 14))).toBuffer();
    const blok = await sharp(kecil).resize(w, h, { kernel: "nearest" }).blur(Math.max(2, w / 25)).toBuffer();
    comp.push({ input: blok, left: x, top: y });
  }
  await sharp(foto).rotate().composite(comp).jpeg({ quality: 90 }).toFile(out);
  return comp.length;
};
