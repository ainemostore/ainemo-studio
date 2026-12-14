/**
 * Profil mesin komputer ini (engine/.mesin.json), dibuat oleh `npm run ainemo -- cek-mesin`
 * (otomatis di akhir Install.cmd, dan dari studio: ⚙ Pengaturan → Cek komputer).
 * Berisi mode GPU Chrome yang terbukti jalan (gl), jumlah render paralel yang disarankan, dan hasil uji.
 * Berkas ini milik komputer masing-masing: tidak ikut paket jual.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ENGINE } from "./paths.ts";

export type GlMode = "angle" | "vulkan" | "swangle";
export const GL_CANDIDATES: GlMode[] = ["angle", "vulkan", "swangle"];
export const GL_LABEL: Record<GlMode, string> = {
  angle: "GPU (DirectX/ANGLE)",
  vulkan: "GPU (Vulkan)",
  swangle: "CPU saja (tanpa GPU, lambat)",
};

export type CekItem = { nama: string; ok: boolean; info: string };
export type MesinProfile = {
  gl: GlMode;
  concurrency: number;
  testedAt: string;
  gpu: string | null;
  cpu: string;
  ramGb: number;
  /** detik per frame pada render uji */
  secPerFrame: number | null;
  /** perkiraan menit render per durasi video (60/80/100/120 dtk) */
  estimasiMenit: Record<string, number>;
  whisper: { ok: boolean; info: string };
  items: CekItem[];
};

export const MESIN_FILE = join(ENGINE, ".mesin.json");

export const readMesin = (): MesinProfile | null => {
  try {
    return existsSync(MESIN_FILE) ? (JSON.parse(readFileSync(MESIN_FILE, "utf8")) as MesinProfile) : null;
  } catch {
    return null;
  }
};
export const writeMesin = (p: MesinProfile) => writeFileSync(MESIN_FILE, JSON.stringify(p, null, 2));

/** mode GPU yang dipakai render: hasil cek-mesin, atau "angle" (bawaan) bila belum pernah dicek */
export const glMode = (): GlMode => {
  const g = readMesin()?.gl;
  return g && GL_CANDIDATES.includes(g) ? g : "angle";
};
/** jumlah render paralel bawaan: hasil cek-mesin, atau 6 */
export const defaultConcurrency = () => readMesin()?.concurrency ?? 6;
