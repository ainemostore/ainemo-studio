/**
 * MESIN PENYEMBUH OTOMATIS (SELF-HEALING LAPIS 2) & PREFLIGHT 3 DETIK (keputusan pemilik 2026-12-20):
 *  1. Mode Render Aman deterministik (`build/render-aman.json`): bila pemeriksa kedip pasca-render menemukan kedip
 *     pada adegan tertentu, mesin mencocokkan detik kedip → id adegan, lalu mengaktifkan Mode Render Aman (tanpa
 *     motion-blur/grain/AO berlebih, goyang kamera diredam) dan merender ulang kandidat otomatis (0 token AI!).
 *  2. Preflight 3 Detik (`jalankanPreflight`): memeriksa kesiapan font lokal offline, aset peta/Bumi, lock proses
 *     render, RAM/concurrency aman, dan ruang disk sebelum Langkah 3 mulai.
 */
import { existsSync, mkdirSync, readFileSync, statfsSync, statSync } from "node:fs";
import { totalmem } from "node:os";
import { join } from "node:path";
import { VIDEO } from "../../src/scene/catalog.ts";
import { tailSec, type CaptionWord, type ProjectSpec } from "../../src/scene/schema.ts";
import { resolveProject } from "../../src/scene/timing.ts";
import { fontsLokalSiap } from "./fonts-lokal.ts";
import { GEO_DIR, geoReady } from "../../src/geografi/alat/geo-data.ts";
import type { Kedip } from "./jaga-kedip.ts";
import { defaultConcurrency, readMesin } from "./mesin.ts";
import { bacaLockRender, tulisAtomik } from "./net.ts";
import { ENGINE, proj } from "./paths.ts";
import { paralelAman } from "./waktu.ts";

const renderAmanPath = (slug: string) => join(proj(slug).build, "render-aman.json");

export const bacaRenderAman = (slug: string): string[] => {
  const f = renderAmanPath(slug);
  if (!existsSync(f)) return [];
  try {
    const j = JSON.parse(readFileSync(f, "utf8")) as { adegan?: unknown };
    return Array.isArray(j?.adegan) ? j.adegan.filter((x): x is string => typeof x === "string" && x.length > 0) : [];
  } catch {
    return [];
  }
};

/** Tambahkan daftar adegan ke `build/render-aman.json`; mengembalikan adegan BARU yang baru ditambahkan. */
export const aktifkanRenderAman = (slug: string, adeganIds: string[]): string[] => {
  const lama = new Set(bacaRenderAman(slug));
  const baru = [...new Set(adeganIds)].filter((id) => id && !lama.has(id));
  if (!baru.length) return [];
  const semua = [...lama, ...baru];
  mkdirSync(proj(slug).build, { recursive: true });
  tulisAtomik(renderAmanPath(slug), JSON.stringify({ at: new Date().toISOString(), adegan: semua }, null, 2));
  return baru;
};

/** Cocokkan rentang detik temuan kedip (`kedip.json`) ke id adegan yang sedang tayang pada detik tersebut. */
export const cariAdeganDariKedip = (pr: ProjectSpec, caps: CaptionWord[], totalSec: number, temuan: Kedip[], style?: string): string[] => {
  const res = resolveProject(pr, caps, totalSec, VIDEO.fps, style === "auto" ? undefined : style);
  const kena = new Set<string>();
  for (const t of temuan) {
    for (const sc of res.scenes) {
      // irisan rentang waktu [sc.startSec, sc.endSec] dengan [t.mulaiDtk, t.selesaiDtk]
      if (sc.endSec >= t.mulaiDtk && sc.startSec <= t.selesaiDtk) kena.add(sc.spec.id);
    }
  }
  return [...kena];
};

/** Rentang frame ±1 di setiap awal kata/halaman subtitle agar kilasan outline teks pergantian kata tidak dianggap kedip 3D. */
export const jendelaGantiSubtitle = (caps: CaptionWord[], fps = VIDEO.fps): [number, number][] => {
  if (!caps.length) return [];
  const out: [number, number][] = [];
  for (const w of caps) {
    if (!w.text.trim()) continue;
    const f0 = Math.round((w.startMs / 1000) * fps);
    const a = Math.max(0, f0 - 1);
    const b = f0 + 1;
    const prev = out[out.length - 1];
    if (prev && a <= prev[1] + 1) prev[1] = Math.max(prev[1], b);
    else out.push([a, b]);
  }
  return out;
};

// ------------------------------------------------------------------ Preflight 3 Detik
export type ItemPreflight = { id: string; nama: string; ok: boolean; tingkat: "ok" | "warn" | "bad"; info: string };
export type HasilPreflight = { ok: boolean; at: string; studio: string; items: ItemPreflight[] };

export const jalankanPreflight = (studio = "geografi-3d"): HasilPreflight => {
  const items: ItemPreflight[] = [];
  // 1. Font lokal offline
  const fontOk = fontsLokalSiap();
  items.push({
    id: "fonts",
    nama: "Font lokal offline (6 keluarga)",
    ok: fontOk,
    tingkat: fontOk ? "ok" : "warn",
    info: fontOk ? "Siap lokal (0 request internet saat render)" : "Belum terunduh — otomatis diunduh sekali saat render pertama",
  });
  // 2. Aset inti Geografi (bila studio geografi)
  if (studio === "geografi-3d") {
    const neOk = geoReady();
    const bumiDir = join(GEO_DIR, "bumi");
    const bumiOk = ["siang.jpg", "malam.jpg", "laut.png", "relief.png", "awan.png"].every((f) => existsSync(join(bumiDir, f)) && statSync(join(bumiDir, f)).size > 10000);
    items.push({
      id: "geo",
      nama: "Aset Bumi & Natural Earth",
      ok: neOk && bumiOk,
      tingkat: neOk && bumiOk ? "ok" : "warn",
      info: neOk && bumiOk ? "Data peta + 5 citra NASA Blue/Black Marble lengkap lokal" : "Sebagian belum ada — otomatis diunduh tahan-banting saat render",
    });
  }
  // 3. Kunci proses render (anti-bentrok)
  const lock = bacaLockRender();
  items.push({
    id: "lock",
    nama: "Kunci proses mesin render",
    ok: !lock,
    tingkat: lock ? "warn" : "ok",
    info: lock ? `Sedang dipakai: ${lock.cmd} ${lock.slug} (PID ${lock.pid})` : "Bebas (tidak ada proses render lain yang bentrok)",
  });
  // 4. Memori & angka paralel aman
  const ramGb = Math.round(totalmem() / 1024 ** 3);
  const aman = paralelAman(ramGb);
  const mesin = readMesin();
  const conc = defaultConcurrency();
  items.push({
    id: "mem",
    nama: "RAM, GPU & paralel aman",
    ok: conc <= aman,
    tingkat: conc <= aman ? "ok" : "warn",
    info: `RAM ${ramGb} GB · mode ${mesin?.gl ?? "angle"} · paralel ${conc} (batas aman ${aman}; auto-turun bila VRAM penuh)`,
  });
  // 5. Ruang disk bebas
  let freeGb: number | null = null;
  try {
    const sf = statfsSync(ENGINE);
    freeGb = (sf.bavail * sf.bsize) / 1024 ** 3;
  } catch {
    /* abaikan */
  }
  if (freeGb !== null) {
    const diskOk = freeGb >= 3;
    items.push({
      id: "disk",
      nama: "Ruang disk tersisa",
      ok: diskOk,
      tingkat: freeGb >= 8 ? "ok" : diskOk ? "warn" : "bad",
      info: `${freeGb.toFixed(1)} GB bebas${diskOk ? "" : " — ruang disk sangat sempit (< 3 GB), kosongkan dulu sebelum render"}`,
    });
  }
  return {
    ok: items.every((i) => i.tingkat !== "bad"),
    at: new Date().toISOString(),
    studio,
    items,
  };
};

export const totalDurasiProyek = (pr: ProjectSpec, voiceDur: number | null) => (voiceDur !== null ? voiceDur + tailSec(pr) : pr.durationSec);
