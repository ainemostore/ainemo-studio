// Potong latar foto (orang/benda utama) atau jadikan siluet hitam — studio 3D Explainer Documentary.
// Pakai: node scripts/potong-latar.mjs <foto> <hasil.png> [siluet]
// Model: ISNet "isnet-general-use" (Apache-2.0, via rilis rembg di GitHub), diunduh sekali ke engine/.cache/model/.
// Pustaka: onnxruntime-node (MIT) + sharp (Apache-2.0). Hanya cocok untuk 1 subjek jelas; kerumunan hasilnya kurang rapi.
import ort from "onnxruntime-node"; import sharp from "sharp";
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const [,, inp, out, mode] = process.argv;
if (!inp || !out) { console.error("pakai: node scripts/potong-latar.mjs <foto> <hasil.png> [siluet]"); process.exit(1); }
const ENGINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const model = path.join(ENGINE, ".cache", "model", "isnet-general-use.onnx");
const URL_MODEL = "https://github.com/danielgatis/rembg/releases/download/v0.0.0/isnet-general-use.onnx";
if (!fs.existsSync(model) || fs.statSync(model).size < 170e6) {
  fs.mkdirSync(path.dirname(model), { recursive: true });
  console.log("mengunduh model potong latar (±178 MB, sekali saja)…");
  const r = await fetch(URL_MODEL); if (!r.ok) throw new Error("gagal unduh model: " + r.status);
  fs.writeFileSync(model + ".part", Buffer.from(await r.arrayBuffer())); fs.renameSync(model + ".part", model);
}
const S = 1024;
const img = sharp(inp).rotate(); const meta = await img.metadata();
const raw = await img.clone().removeAlpha().resize(S, S, { fit: "fill" }).raw().toBuffer();
const t = new Float32Array(3 * S * S); const MEAN=[0.485,0.456,0.406]; let mx=1; for (const v of raw) if (v>mx) mx=v;
for (let i = 0; i < S * S; i++) for (let c = 0; c < 3; c++) t[c * S * S + i] = raw[i * 3 + c] / mx - MEAN[c];
const ses = await ort.InferenceSession.create(model);
const r = await ses.run({ [ses.inputNames[0]]: new ort.Tensor("float32", t, [1, 3, S, S]) });
const p = r[ses.outputNames[0]].data; let mi = Infinity, ma = -Infinity;
for (let i = 0; i < S * S; i++) { mi = Math.min(mi, p[i]); ma = Math.max(ma, p[i]); }
const m = Buffer.alloc(S * S); for (let i = 0; i < S * S; i++) m[i] = Math.round(255 * (p[i] - mi) / (ma - mi));
const mask = await sharp(m, { raw: { width: S, height: S, channels: 1 } }).resize(meta.width, meta.height).extractChannel(0).raw().toBuffer();
let rgb = await sharp(inp).rotate().removeAlpha().raw().toBuffer();
if (mode === "siluet") rgb = Buffer.alloc(rgb.length, 8);
const rgba = Buffer.alloc(meta.width * meta.height * 4);
for (let i = 0; i < meta.width * meta.height; i++) { rgba[i*4]=rgb[i*3]; rgba[i*4+1]=rgb[i*3+1]; rgba[i*4+2]=rgb[i*3+2]; rgba[i*4+3]=mask[i]; }
await sharp(rgba, { raw: { width: meta.width, height: meta.height, channels: 4 } }).png().toFile(out);
console.log("ok", out, meta.width, meta.height);
