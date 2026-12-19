/**
 * Data anatomi asli untuk studio Anatomi 3D (revisi pemilik 2026-12-17): BodyParts3D 4.0 (pria dewasa, 2.234 bagian:
 * kulit, kerangka, otot, arteri, vena, saraf, organ), versi yang sudah diadaptasi ke meter/Y-atas & dipadatkan oleh proyek
 * human-atlas (GitHub, kode MIT). Diunduh SEKALI saat pertama dipakai ke public/anatomi (±32 MB unduhan, ±60 MB di disk).
 * Lisensi data: CC BY 4.0 — kredit wajib (otomatis di paket unggah lewat ANATOMI_CREDIT).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { PUBLIC } from "./paths.ts";

export const ANATOMI_DIR = join(PUBLIC, "anatomi");
// dikunci ke satu commit agar data tidak berubah diam-diam
const SRC = "https://raw.githubusercontent.com/ashemag/human-atlas/1c38bf35c254a891200d3cedecfd57abebe83d8d/public/models";
export const ANATOMI_CREDIT =
  "Anatomi: BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International (diadaptasi oleh proyek human-atlas)";
/** templat yang memakai data anatomi asli */
// semua templat yang memakai data BodyParts3D (kredit CC BY wajib) — 2026-12-19: + jalur-tubuh, sehat-vs-rusak
export const ANATOMI_TEMPLATES = ["xray-organ", "jalur-tubuh", "sehat-vs-rusak"];

const siap = () => {
  const f = join(ANATOMI_DIR, "atlas.json");
  if (!existsSync(f)) return false;
  try {
    const n = (JSON.parse(readFileSync(f, "utf8")) as { chunks: unknown[] }).chunks.length;
    for (let i = 0; i < n; i++) if (!existsSync(join(ANATOMI_DIR, `body-${i}.bin`))) return false;
    return true;
  } catch {
    return false;
  }
};

export const ensureAnatomi = async (log: (s: string) => void) => {
  if (siap()) return;
  mkdirSync(ANATOMI_DIR, { recursive: true });
  log("• data anatomi BodyParts3D (CC BY 4.0) belum ada → mengunduh sekali (±32 MB)…");
  const r = await fetch(`${SRC}/atlas.json`);
  if (!r.ok) throw new Error(`gagal mengunduh atlas anatomi: HTTP ${r.status}`);
  const txt = await r.text();
  const atlas = JSON.parse(txt) as { parts: unknown[]; chunks: { url: string }[] };
  if (!Array.isArray(atlas.parts) || atlas.parts.length < 1000) throw new Error("isi atlas anatomi tidak wajar");
  for (let i = 0; i < atlas.chunks.length; i++) {
    const out = join(ANATOMI_DIR, `body-${i}.bin`);
    if (existsSync(out)) continue;
    const b = await fetch(`${SRC}/body-${i}.bin.gz`);
    if (!b.ok) throw new Error(`gagal mengunduh body-${i}.bin.gz: HTTP ${b.status}`);
    writeFileSync(out, gunzipSync(Buffer.from(await b.arrayBuffer())));
    log(`  ✔ body-${i}.bin`);
  }
  // atlas ditulis terakhir: bila unduhan terputus, pemeriksaan "siap" tetap gagal dan diulang
  writeFileSync(join(ANATOMI_DIR, "atlas.json"), txt);
  writeFileSync(
    join(ANATOMI_DIR, "SUMBER.md"),
    `# Data anatomi\n${ANATOMI_CREDIT}.\nLisensi: https://creativecommons.org/licenses/by/4.0/ · https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html\nSumber berkas: ${SRC} (adaptasi meter/Y-atas, kode MIT).\n`,
  );
  log("  ✔ data anatomi siap di engine/public/anatomi");
};
