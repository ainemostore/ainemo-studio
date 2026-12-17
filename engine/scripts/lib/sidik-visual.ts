/**
 * SIDIK VISUAL studio Geografi (pemilik 2026-12-17: "dilarang keras templat lama untuk judul baru; komposisi, kamera, dan
 * transisi selalu baru"). Riwayat: docs/riwayat-visual-geo.json — satu entri per video yang sudah dirender.
 *  - `pilihGaram`  : saat prepare, cari garam terkecil yang membuat rencana visual video ini < BATAS_MIRIP mirip dengan
 *                    setiap video sebelumnya (maks. 60 coba; bila tak ada, ambil yang paling berbeda).
 *  - `catatSidik`  : setelah render, simpan sidik video ini ke riwayat.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { BATAS_MIRIP, kemiripanSidik, rencanaVisualGeo, sidikVisual } from "../../src/scene/rencana-geo.ts";
import type { ProjectSpec } from "../../src/scene/schema.ts";
import { studioDariKategori } from "../../src/scene/studios.ts";
import { terapkanAndalan } from "../../src/scene/buku-visual.ts";
import { ROOT } from "./paths.ts";

export const RIWAYAT_VISUAL = join(ROOT, "docs", "riwayat-visual-geo.json");
type Entri = { slug: string; tanggal: string; garam: number; sidik: string[] };

const baca = (): Entri[] => {
  try {
    return existsSync(RIWAYAT_VISUAL) ? (JSON.parse(readFileSync(RIWAYAT_VISUAL, "utf8")) as Entri[]) : [];
  } catch {
    return [];
  }
};

export const pakaiSidik = (pr: ProjectSpec) => studioDariKategori(pr.category) === "geografi-3d";

export const pilihGaram = (pr: ProjectSpec, slug: string, log: (s: string) => void = () => {}): number => {
  if (!pakaiSidik(pr)) return 0;
  const lain = baca().filter((e) => e.slug !== slug);
  let terbaik = { garam: 0, mirip: Infinity };
  for (let g = 0; g < 60; g++) {
    const sid = sidikVisual(rencanaVisualGeo(terapkanAndalan(pr.scenes, pr.category), slug, g, pr.category));
    const mirip = lain.reduce((m, e) => Math.max(m, kemiripanSidik(sid, e.sidik)), 0);
    if (mirip < terbaik.mirip) terbaik = { garam: g, mirip };
    if (mirip < BATAS_MIRIP) break;
  }
  log(`• rencana visual Geografi: garam ${terbaik.garam}, kemiripan tertinggi dengan video lama ${(terbaik.mirip === Infinity ? 0 : terbaik.mirip * 100).toFixed(0)} %`);
  return terbaik.garam;
};

export const catatSidik = (pr: ProjectSpec, slug: string, garam: number) => {
  if (!pakaiSidik(pr)) return;
  const semua = baca().filter((e) => e.slug !== slug);
  semua.push({ slug, tanggal: new Date().toISOString().slice(0, 10), garam, sidik: sidikVisual(rencanaVisualGeo(terapkanAndalan(pr.scenes, pr.category), slug, garam, pr.category)) });
  mkdirSync(dirname(RIWAYAT_VISUAL), { recursive: true });
  writeFileSync(RIWAYAT_VISUAL, JSON.stringify(semua, null, 1));
};
