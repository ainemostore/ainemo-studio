/**
 * Pustaka model 3D berlisensi bebas: Poly Haven (CC0) + Sketchfab (CC0/CC BY, butuh token pemilik)
 *   npm run ainemo -- asset-search <kata…>        cari model (nama, tag, kategori)
 *   npm run ainemo -- asset <id> [--res 1k|2k|4k] unduh glTF + tekstur → engine/public/assets/models/<id>/
 *
 * Disengaja sempit: hanya api.polyhaven.com & dl.polyhaven.org (sumber tepercaya, semua aset CC0), setiap berkas
 * dicek ukuran + md5-nya, dan lisensi/penulis dicatat di LICENSE.json. Model lalu dipakai lewat <Model> (src/cinematic/model.tsx).
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, normalize, sep } from "node:path";
import { ENGINE, PUBLIC } from "./paths.ts";

const API = "https://api.polyhaven.com";
const ALLOWED = new Set(["api.polyhaven.com", "dl.polyhaven.org", "api.sketchfab.com"]);
const UA = { "User-Agent": "ainemo-engine/1.0" };
export const MODELS_DIR = join(PUBLIC, "assets", "models");

const get = async (url: string) => {
  const host = new URL(url).hostname;
  if (!ALLOWED.has(host)) throw new Error(`host tidak diizinkan: ${host}`);
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
  return r;
};

type AssetInfo = { name: string; type: number; categories: string[]; tags: string[]; authors: Record<string, string>; dimensions?: number[]; polycount?: number };

export const searchAssets = async (words: string[]) => {
  const all = (await (await get(`${API}/assets?t=models`)).json()) as Record<string, AssetInfo>;
  const q = words.map((w) => w.toLowerCase());
  return Object.entries(all)
    .map(([id, a]) => {
      const hay = `${id} ${a.name} ${a.tags.join(" ")} ${a.categories.join(" ")}`.toLowerCase();
      return { id, a, score: q.filter((w) => hay.includes(w)).length };
    })
    .filter((x) => x.score > 0)
    .sort((x, y) => y.score - x.score)
    .slice(0, 40)
    .map(({ id, a }) => ({ id, name: a.name, tags: a.tags.slice(0, 6), polycount: a.polycount ?? null, sizeCm: a.dimensions?.map((d) => Math.round(d / 10)) ?? null }));
};

type FileRef = { url: string; size: number; md5: string };

export const downloadAsset = async (id: string, res = "1k", log: (s: string) => void = console.log) => {
  if (!/^[A-Za-z0-9_-]+$/.test(id)) throw new Error("id aset tidak valid");
  const info = (await (await get(`${API}/info/${id}`)).json()) as AssetInfo;
  if (info.type !== 2) throw new Error(`${id} bukan model 3D`);
  const files = (await (await get(`${API}/files/${id}`)).json()) as { gltf?: Record<string, { gltf: FileRef & { include?: Record<string, FileRef> } }> };
  const pick = files.gltf?.[res] ?? files.gltf?.["1k"];
  if (!pick) throw new Error(`${id} tidak punya versi glTF`);
  const dir = join(MODELS_DIR, id);
  const entries: [string, FileRef][] = [[`${id}.gltf`, pick.gltf], ...Object.entries(pick.gltf.include ?? {})];
  let bytes = 0;
  for (const [rel, f] of entries) {
    const out = normalize(join(dir, rel));
    if (!out.startsWith(dir + sep)) throw new Error(`path tidak aman: ${rel}`);
    if (existsSync(out) && createHash("md5").update(readFileSync(out)).digest("hex") === f.md5) continue;
    const buf = Buffer.from(await (await get(f.url)).arrayBuffer());
    if (buf.length !== f.size || createHash("md5").update(buf).digest("hex") !== f.md5) throw new Error(`berkas rusak/tidak cocok: ${rel}`);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, buf);
    bytes += buf.length;
    log(`  ↓ ${rel} (${Math.round(buf.length / 1024)} KB)`);
  }
  const license = {
    id,
    name: info.name,
    source: `https://polyhaven.com/a/${id}`,
    license: "CC0 1.0 (domain publik, tanpa atribusi wajib)",
    authors: Object.keys(info.authors),
    dimensionsCm: info.dimensions?.map((d) => Math.round(d) / 10) ?? null,
    resolution: files.gltf?.[res] ? res : "1k",
    downloadedAt: new Date().toISOString(),
  };
  writeFileSync(join(dir, "LICENSE.json"), JSON.stringify(license, null, 2));
  return { dir, gltf: `assets/models/${id}/${id}.gltf`, bytes, license };
};

// ================================================================ Sketchfab (CC0 & CC BY saja)
/**
 * Token API Sketchfab milik pemilik disimpan LOKAL di engine/.secrets.json (diisi sendiri oleh pemilik lewat
 * Pengaturan di studio, atau variabel lingkungan SKETCHFAB_TOKEN). Tidak pernah ikut bundle/render/output.
 * Lisensi yang diterima hanya CC0 dan CC Attribution (BY): bebas komersial & boleh diubah (mis. exploded view).
 * CC BY wajib mencantumkan kredit → dicatat di LICENSE.json dan otomatis masuk deskripsi paket unggah.
 */

export const SECRETS = join(ENGINE, ".secrets.json");
const readSecrets = (): Record<string, string> => {
  try {
    return JSON.parse(readFileSync(SECRETS, "utf8")) as Record<string, string>;
  } catch {
    return {};
  }
};
export const sketchfabToken = () => process.env.SKETCHFAB_TOKEN || readSecrets().sketchfab || null;
/** API key Anthropic milik pengguna (opsional; pengganti login akun Claude). Disimpan lokal, dipakai sebagai ANTHROPIC_API_KEY. */
export const anthropicKey = () => readSecrets().anthropic || null;
/** API KEY pribadi dari ainemo.store (gateway 99 model, format Anthropic untuk Claude Code). Disimpan lokal. */
export const ainemoKey = () => readSecrets().ainemo || null;
/** API key Pexels (gratis, pexels.com/api) untuk `ambil-aset --sumber pexels` */
export const pexelsKey = () => process.env.PEXELS_API_KEY || readSecrets().pexels || null;
export const saveSecret = (key: string, value: string | null) => {
  const s = readSecrets();
  if (value) s[key] = value;
  else delete s[key];
  writeFileSync(SECRETS, JSON.stringify(s, null, 2), "utf8");
};

const SKF = "https://api.sketchfab.com/v3";
type SkfModel = { uid: string; name: string; faceCount?: number; user: { username: string; displayName?: string; profileUrl?: string }; license?: { label?: string } | null; viewerUrl: string; tags?: { name: string }[] };
const okLicense = (label: string | undefined) => !!label && (label === "CC Attribution" || /^CC0/i.test(label));

export const searchSketchfab = async (words: string[]) => {
  const url = `${SKF}/search?type=models&downloadable=true&count=24&q=${encodeURIComponent(words.join(" "))}`;
  const r = await get(url);
  const j = (await r.json()) as { results: SkfModel[] };
  return j.results
    .filter((m) => okLicense(m.license?.label))
    .map((m) => ({ id: `skf:${m.uid}`, name: m.name, license: m.license?.label ?? "?", author: m.user.displayName || m.user.username, faces: m.faceCount ?? null, url: m.viewerUrl }));
};

export const downloadSketchfab = async (uid: string, log: (s: string) => void = console.log) => {
  if (!/^[a-f0-9]{32}$/.test(uid)) throw new Error("uid Sketchfab tidak valid (32 karakter heksa)");
  const token = sketchfabToken();
  if (!token) throw new Error("token Sketchfab belum diisi — buka studio → ⚙ Pengaturan, tempel token di sana");
  const info = (await (await get(`${SKF}/models/${uid}`)).json()) as SkfModel;
  if (!okLicense(info.license?.label)) throw new Error(`lisensi "${info.license?.label}" tidak diizinkan (hanya CC0 / CC Attribution)`);
  const dl = await fetch(`${SKF}/models/${uid}/download`, { headers: { ...UA, Authorization: `Token ${token}` } });
  if (dl.status === 401 || dl.status === 403) throw new Error("token Sketchfab ditolak — periksa/perbarui token di ⚙ Pengaturan");
  if (!dl.ok) throw new Error(`Sketchfab download HTTP ${dl.status}`);
  const links = (await dl.json()) as { gltf?: { url: string; size: number } };
  if (!links.gltf?.url?.startsWith("https://")) throw new Error("Sketchfab tidak memberi tautan glTF");
  const dir = join(MODELS_DIR, `skf-${uid}`);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  // tautan unduh sementara diberikan oleh API resmi Sketchfab (CDN), diunduh ke folder model sendiri
  const zr = await fetch(links.gltf.url, { headers: UA });
  if (!zr.ok) throw new Error(`unduhan arsip gagal: HTTP ${zr.status}`);
  const zip = Buffer.from(await zr.arrayBuffer());
  const zipPath = join(dir, "_download.zip");
  writeFileSync(zipPath, zip);
  log(`  ↓ arsip glTF ${Math.round(zip.length / 1024)} KB`);
  // tar (bsdtar bawaan Windows) menolak path absolut & "..", jadi isi arsip tetap di dalam folder model
  // di Git Bash, "tar" = GNU tar yang membaca "D:" sebagai host jarak jauh → pakai bsdtar Windows secara eksplisit
  const tarBin = process.platform === "win32" ? join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe") : "tar";
  const x = spawnSync(tarBin, ["-xf", zipPath, "-C", dir], { encoding: "utf8" });
  rmSync(zipPath, { force: true });
  if (x.status !== 0) throw new Error(`ekstrak arsip gagal: ${x.stderr.trim().slice(0, 200)}`);
  const gltf = readdirSync(dir).find((f) => f.endsWith(".gltf") || f.endsWith(".glb"));
  if (!gltf) throw new Error("arsip tidak berisi .gltf/.glb");
  const author = info.user.displayName || info.user.username;
  const license = {
    id: `skf:${uid}`,
    name: info.name,
    source: info.viewerUrl,
    license: info.license?.label,
    authors: [author],
    credit: /^CC0/i.test(info.license?.label ?? "") ? null : `"${info.name}" oleh ${author} (CC BY 4.0) — ${info.viewerUrl}`,
    downloadedAt: new Date().toISOString(),
  };
  writeFileSync(join(dir, "LICENSE.json"), JSON.stringify(license, null, 2));
  return { dir, gltf: `assets/models/skf-${uid}/${gltf}`, bytes: zip.length, license };
};
