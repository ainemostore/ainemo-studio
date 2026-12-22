/**
 * DAPUR TERTUTUP → ATOMIC PUBLISH (keputusan pemilik 2026-12-19, permanen):
 *  - Render penuh menulis lebih dulu ke staging `projects/<slug>/build/render-kandidat.mp4` (bukan langsung ke `output/`).
 *  - QA pasca-render (`jagaFrame` + `periksaKedip`) memeriksa kandidat itu.
 *  - Lolos QA (0 kedip) → Atomic Publish: pindahkan kandidat ke `output/<tanggal>/<slug>/<slug>.mp4` + tulis `.srt` +
 *    catat tanda rilis resmi `build/rilis.json` (versi v1, v2, …).
 *  - Gagal QA → kandidat tetap dikarantina di `build/` (`build/kandidat.json`); file `output/` tidak tersentuh (proyek baru
 *    belum dianggap jadi; proyek revisi tetap mempertahankan versi sebelumnya secara utuh).
 *  - Escape hatch (kandidat ditahan / false positive yang sudah diperiksa visual): perintah `terbitkan <slug>
 *    [--catatan "..."]` menerbitkan kandidat secara atomik dengan status `"catatan"`.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { proj } from "./paths.ts";
import { toSrt } from "./captions.ts";
import type { CaptionWord } from "../../src/scene/schema.ts";

/** pemilik 2026-12-22: "Cek kedip dan pemeriksaan hanya 1 kali percobaan. Tidak boleh 2 kali." → render 1×, cek 1×, lalu pemilik memutuskan */
export const MAKS_PERBAIKAN_KEDIP = 1;

export type StatusRilis = "lolos" | "catatan";

export type InfoRilis = {
  versi: number;
  at: string;
  status: StatusRilis;
  kedip: number;
  catatan: string | null;
  percobaan: number;
  durasiDtk?: number;
  layarPenuh?: string;
};

export type InfoKandidat = {
  at: string;
  percobaan: number;
  kedip: number;
  ringkas: string[];
  file: string;
  maksPercobaan: number;
};

export const kandidatMp4 = (slug: string) => join(proj(slug).build, "render-kandidat.mp4");
export const kandidatJsonPath = (slug: string) => join(proj(slug).build, "kandidat.json");
export const rilisJsonPath = (slug: string) => join(proj(slug).build, "rilis.json");

const safeReadJson = <T>(f: string): T | null => {
  if (!existsSync(f)) return null;
  try {
    return JSON.parse(readFileSync(f, "utf8")) as T;
  } catch {
    return null;
  }
};

export const bacaRilis = (slug: string): InfoRilis | null => safeReadJson<InfoRilis>(rilisJsonPath(slug));

export const bacaKandidat = (slug: string): InfoKandidat | null => {
  if (!existsSync(kandidatMp4(slug))) return null;
  return safeReadJson<InfoKandidat>(kandidatJsonPath(slug));
};

export const hitungPercobaanBerikutnya = (slug: string): number => {
  const k = bacaKandidat(slug);
  return k ? k.percobaan + 1 : 1;
};

export const simpanKandidat = (slug: string, info: InfoKandidat) => {
  const p = proj(slug);
  mkdirSync(p.build, { recursive: true });
  writeFileSync(kandidatJsonPath(slug), JSON.stringify(info, null, 2), "utf8");
};

/**
 * Apakah proyek sudah punya video resmi di folder `output/`?
 * Kompatibel mundur: proyek yang dirender sebelum aturan `rilis.json` tetap dianggap sudah terbit
 * selama `outMp4` ada dan tidak sedang tertahan di `kandidat.json` tanpa `rilis.json`.
 */
export const sudahTerbit = (slug: string): boolean => {
  const p = proj(slug);
  if (!existsSync(p.outMp4)) return false;
  if (existsSync(rilisJsonPath(slug))) return true;
  return !existsSync(kandidatJsonPath(slug));
};

/** Pindahkan file secara atomik ke tujuan (bila beda drive EXDEV, salin dulu di folder tujuan lalu rename). */
const pindahAtomik = (sumber: string, tujuan: string) => {
  try {
    renameSync(sumber, tujuan);
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    if (code !== "EXDEV" && code !== "EPERM" && code !== "EBUSY") throw e;
    const sementara = `${tujuan}.pengganti`;
    try {
      copyFileSync(sumber, sementara);
      renameSync(sementara, tujuan);
      rmSync(sumber, { force: true });
    } catch (err) {
      rmSync(sementara, { force: true });
      throw err;
    }
  }
};

/**
 * Atomic Publish: pindahkan `build/render-kandidat.mp4` → `output/<tanggal>/<slug>/<slug>.mp4`,
 * tulis `.srt`, catat `build/rilis.json` (versi naik +1), dan bersihkan `build/kandidat.json`.
 */
export const terbitkanKandidat = (
  slug: string,
  o: { status: StatusRilis; kedip: number; catatan?: string | null; percobaan: number; durasiDtk?: number; layarPenuh?: string },
): InfoRilis => {
  const p = proj(slug);
  const src = kandidatMp4(slug);
  if (!existsSync(src)) throw new Error(`kandidat render tidak ditemukan: ${src}`);
  const lama = bacaRilis(slug);
  const adaSebelumnya = existsSync(p.outMp4);
  mkdirSync(p.outDir, { recursive: true });
  mkdirSync(p.build, { recursive: true });
  pindahAtomik(src, p.outMp4);
  if (existsSync(p.captions)) {
    const caps = JSON.parse(readFileSync(p.captions, "utf8")) as CaptionWord[];
    writeFileSync(p.outSrt, toSrt(caps), "utf8");
  }
  const versi = lama ? lama.versi + 1 : adaSebelumnya ? 2 : 1;
  const rilis: InfoRilis = {
    versi,
    at: new Date().toISOString(),
    status: o.status,
    kedip: o.kedip,
    catatan: o.catatan?.trim() || null,
    percobaan: o.percobaan,
    ...(o.durasiDtk !== undefined ? { durasiDtk: o.durasiDtk } : {}),
    ...(o.layarPenuh ? { layarPenuh: o.layarPenuh } : {}),
  };
  writeFileSync(rilisJsonPath(slug), JSON.stringify(rilis, null, 2), "utf8");
  rmSync(kandidatJsonPath(slug), { force: true });
  return rilis;
};
