/**
 * GALERI UJI TETAP studio Geografi (keputusan pemilik 2026-12-17, usulan nomor 4).
 *  - Setiap adegan andalan Buku Visual punya klip uji dengan isi tetap (`contoh`), dirender lewat jalur video yang sama.
 *  - Pemilik MENYETUJUI tiap klip sekali (studio → Galeri uji Geografi). Gambar acuannya disimpan di docs/galeri-geo/disetujui.
 *  - Setiap kali mesin berubah (sidik `src/`), galeri dirender ulang dan dibandingkan (SSIM) dengan acuan yang disetujui:
 *    "sama" = lolos; "berubah" = tampilan berbeda → pemilik meninjau & menyetujui ulang; "masalah" = temuan QA/layar kosong.
 *  - Gerbang render video Geografi (edisi pribadi): galeri harus lulus untuk mesin saat ini (semua andalan "sama").
 * Hanya proses yang membawa token pemilik (dari studio) yang boleh menyetujui (scripts/lib/pemilik.ts).
 */
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { ENGINE, ROOT } from "./paths.ts";
import { SEMUA_ANDALAN, paramsAndalan } from "../../src/geografi/aturan/buku-visual.ts";
import { analyzeCoverage, batasKosong } from "./coverage.ts";

export const GALERI_DIR = join(ROOT, "docs", "galeri-geo");
const KINI = join(GALERI_DIR, "kini");
const ACUAN = join(GALERI_DIR, "disetujui");
const FILE = join(GALERI_DIR, "galeri.json");
/** titik still per klip (pecahan durasi) */
export const TITIK_GALERI = [0.15, 0.5, 0.88];
export const DETIK_GALERI = 6;
/** batas kemiripan dengan acuan: SSIM ≥ 0,985 di semua titik = "sama" */
export const SSIM_SAMA = 0.985;
/** sel kosong maks. (aturan layar penuh, sama dengan render; Mesin Langit = mode angkasa) */
const maksKosong = (templat: string) => batasKosong(templat);

export type StatusItem = "baru" | "sama" | "berubah" | "masalah";
export type ItemGaleri = { kategori: string; nama: string; templat: string; status: StatusItem; ssim: number[]; qa: string[]; kosong: number[]; video: boolean; at: string };
export type Galeri = { mesin: string; at: string; skala: number; item: Record<string, ItemGaleri>; disetujui: Record<string, { at: string; mesin: string; skala: number }> };

/** sidik mesin: isi semua kode di engine/src (kecuali adegan video pribadi & demo) */
export const sidikMesin = () => {
  const h = createHash("sha1");
  const jalan = (d: string) => {
    for (const n of readdirSync(d).sort()) {
      const f = join(d, n);
      const rel = relative(join(ENGINE, "src"), f).replace(/\\/g, "/");
      if (rel.startsWith("cinematic/pribadi") || rel.startsWith("demo")) continue;
      if (statSync(f).isDirectory()) jalan(f);
      else if (/\.(ts|tsx|glsl)$/.test(n)) {
        h.update(rel);
        h.update(readFileSync(f).toString("utf8").replace(/\r\n/g, "\n"));
      }
    }
  };
  jalan(join(ENGINE, "src"));
  return h.digest("hex").slice(0, 16);
};

export const bacaGaleri = (): Galeri | null => {
  try {
    return existsSync(FILE) ? (JSON.parse(readFileSync(FILE, "utf8")) as Galeri) : null;
  } catch {
    return null;
  }
};
const simpan = (g: Galeri) => {
  mkdirSync(GALERI_DIR, { recursive: true });
  writeFileSync(FILE, JSON.stringify(g, null, 1), "utf8");
};

/** daftar andalan untuk galeri (+ scene.json sementara untuk pengunduh data peta) */
export const daftarGaleri = (ids?: string[]) => SEMUA_ANDALAN.filter((x) => !ids?.length || ids.includes(x.andalan.id));
export const tulisSceneData = (ids?: string[]) => {
  mkdirSync(KINI, { recursive: true });
  const f = join(KINI, "_data-peta.json");
  writeFileSync(f, JSON.stringify({ scenes: daftarGaleri(ids).map((x) => ({ cinematic: x.andalan.templat, params: paramsAndalan(x.kategori, { ...x.andalan.contoh, andalan: x.andalan.id }) })) }), "utf8");
  return f;
};

export const fileKini = (id: string, i: number) => join(KINI, `${id}-${i + 1}.png`);
export const fileAcuan = (id: string, i: number) => join(ACUAN, `${id}-${i + 1}.png`);
export const videoKini = (id: string) => join(KINI, `${id}.mp4`);

/** SSIM dua gambar (ukuran disamakan) — 0..1 */
export const ssim = (a: string, b: string) => {
  const r = spawnSync("ffmpeg", ["-v", "info", "-i", a, "-i", b, "-lavfi", "[1:v][0:v]scale2ref[b][a];[a][b]ssim", "-f", "null", "-"], { encoding: "utf8" });
  const m = /All:([0-9.]+)/.exec(r.stderr ?? "");
  return m ? Number(m[1]) : 0;
};

/** catat hasil satu andalan setelah still (dan klip) dirender */
export const nilaiItem = (g: Galeri, id: string, kategori: string, nama: string, templat: string, qa: string[], video: boolean) => {
  const n = TITIK_GALERI.length;
  const kosong = Array.from({ length: n }, (_, i) => (existsSync(fileKini(id, i)) ? analyzeCoverage(fileKini(id, i), { geo: true }).blankCells : 999));
  const adaAcuan = Array.from({ length: n }, (_, i) => existsSync(fileAcuan(id, i))).every(Boolean) && !!g.disetujui[id];
  const s = adaAcuan && g.disetujui[id].skala === g.skala ? Array.from({ length: n }, (_, i) => Math.round(ssim(fileKini(id, i), fileAcuan(id, i)) * 10000) / 10000) : [];
  const status: StatusItem = qa.length || kosong.some((k) => k > maksKosong(templat)) ? "masalah" : !s.length ? "baru" : s.every((x) => x >= SSIM_SAMA) ? "sama" : "berubah";
  g.item[id] = { kategori, nama, templat, status, ssim: s, qa, kosong, video, at: new Date().toISOString() };
  return g.item[id];
};

export const galeriBaru = (skala: number): Galeri => {
  const lama = bacaGaleri();
  return { mesin: sidikMesin(), at: new Date().toISOString(), skala, item: lama && lama.skala === skala && lama.mesin === sidikMesin() ? lama.item : {}, disetujui: lama?.disetujui ?? {} };
};
export const simpanGaleri = simpan;

/** pemilik menyetujui tampilan saat ini (id tertentu atau "semua" yang belum sama) sebagai acuan */
export const setujuiGaleri = (ids: string[] | "semua") => {
  const g = bacaGaleri();
  if (!g) throw new Error("galeri belum pernah dirender — jalankan dulu: npm run ainemo -- galeri");
  if (g.mesin !== sidikMesin()) throw new Error("mesin sudah berubah sejak galeri terakhir dirender — render ulang galeri dulu, lalu tinjau");
  const target = ids === "semua" ? Object.keys(g.item) : ids;
  const hasil: string[] = [];
  mkdirSync(ACUAN, { recursive: true });
  for (const id of target) {
    const it = g.item[id];
    if (!it) throw new Error(`andalan "${id}" belum dirender di galeri`);
    if (it.status === "masalah") throw new Error(`andalan "${id}" masih bermasalah (${[...it.qa, ...it.kosong.filter((k) => k > maksKosong(it.templat)).map((k) => `${k} sel kosong`)].join("; ")}) — perbaiki mesinnya dulu, tidak bisa disetujui`);
    for (let i = 0; i < TITIK_GALERI.length; i++) copyFileSync(fileKini(id, i), fileAcuan(id, i));
    if (existsSync(videoKini(id))) copyFileSync(videoKini(id), join(ACUAN, `${id}.mp4`));
    g.disetujui[id] = { at: new Date().toISOString(), mesin: g.mesin, skala: g.skala };
    it.status = "sama";
    it.ssim = TITIK_GALERI.map(() => 1);
    hasil.push(id);
  }
  simpan(g);
  return hasil;
};

/**
 * GERBANG render video Geografi: null = lulus. Galeri wajib sudah dirender untuk mesin saat ini, mencakup semua andalan,
 * dan setiap andalan "sama" dengan acuan yang disetujui pemilik.
 */
export const gerbangGaleri = (): string | null => {
  const g = bacaGaleri();
  const ids = SEMUA_ANDALAN.map((x) => x.andalan.id);
  if (!g) return "galeri uji Geografi belum pernah dirender & disetujui pemilik (studio → Galeri uji Geografi)";
  if (g.mesin !== sidikMesin()) return "mesin berubah sejak galeri uji terakhir — render ulang galeri & bandingkan dulu (studio → Galeri uji Geografi)";
  const kurang = ids.filter((id) => !g.item[id]);
  if (kurang.length) return `galeri belum lengkap: ${kurang.join(", ")} belum dirender`;
  const belum = ids.filter((id) => g.item[id].status !== "sama");
  if (belum.length) return `galeri uji: ${belum.map((id) => `${id} (${g.item[id].status})`).join(", ")} — tinjau & setujui di studio (Galeri uji Geografi)`;
  return null;
};
