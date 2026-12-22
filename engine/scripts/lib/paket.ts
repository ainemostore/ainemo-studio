/**
 * Paket unggah untuk 4 platform (YouTube Shorts, TikTok, Reels Instagram, Reels Facebook).
 *
 * Masukan: projects/<slug>/paket.json — ditulis Claude dari naskah & riset:
 * {
 *   "cover": { "series": "Membedah", "title": "Cara Kerja Kulkas", "accent": "Kulkas", "kicker": "Kenapa bisa dingin?", "at": 1.2, "color": "#6fd3ff" },
 *   "youtube":   { "title": "…", "description": "…", "hashtags": ["#Shorts", "…"] },
 *   "tiktok":    { "caption": "…", "hashtags": ["…"] },
 *   "instagram": { "caption": "…", "hashtags": ["…"] },
 *   "facebook":  { "caption": "…", "hashtags": ["…"] }
 * }
 * Keluaran: folder video final output/<tanggal>/<slug>/ (satu folder dengan MP4 + SRT) → cover.jpg + youtube.txt, tiktok.txt, instagram.txt, facebook.txt + unggah.md.
 * Sumber (## Sumber di script.md) dan kredit model 3D CC BY ditambahkan otomatis.
 */
import { ANATOMI_CREDIT, ANATOMI_TEMPLATES } from "./anatomi-data.ts";
import { kreditFotoDipakai } from "./cari-foto.ts";
import { proj } from "./paths.ts";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { DEM_CREDIT, SAT_CREDIT } from "../../src/geografi/bumi/geo-core.ts";
import { LEMPENG_CREDIT } from "../../src/geografi/data/data-lempeng.ts";
import { LANGIT_CREDIT } from "../../src/geografi/data/antariksa-data.ts";
const BUMI_CREDIT = "Citra Bumi: NASA Visible Earth — Blue Marble & Black Marble (domain publik)";
const BENDERA_CREDIT = "Bendera: flag-icons oleh Panayiotis Lipiridis (lisensi MIT) — github.com/lipis/flag-icons";
import { ENGINE, PUBLIC, outDir } from "./paths.ts";

const tags = z.array(z.string()).default([]);
export const paketSchema = z.object({
  cover: z.object({
    series: z.string().default(""),
    title: z.string().min(3),
    accent: z.string().default(""),
    kicker: z.string().default(""),
    at: z.number().min(0).default(1),
    color: z.string().default("#6fd3ff"),
  }),
  youtube: z.object({ title: z.string().min(5), description: z.string(), hashtags: tags }),
  tiktok: z.object({ caption: z.string(), hashtags: tags }),
  instagram: z.object({ caption: z.string(), hashtags: tags }),
  facebook: z.object({ caption: z.string(), hashtags: tags }),
});
export type Paket = z.infer<typeof paketSchema>;

/** batas resmi/aman per platform */
export const LIMITS = {
  youtube: { title: 100, text: 5000, tags: 15 },
  tiktok: { text: 2200, tags: 8 },
  instagram: { text: 2200, tags: 5 },
  facebook: { text: 5000, tags: 8 },
} as const;

/** paket unggah berada di folder yang sama dengan MP4 + SRT (keputusan pemilik 2026-12-14) */
export const paketDir = (slug: string) => outDir(slug);

/** sumber dari bagian ## Sumber naskah */
export const readSources = (scriptMd: string) => {
  const m = /^##\s+Sumber\s*$([\s\S]*?)(?=^##\s|$(?![\s\S]))/m.exec(scriptMd);
  return (m?.[1] ?? "")
    .split("\n")
    .map((l) => l.replace(/^\s*[-*\d.]+\s*/, "").trim())
    .filter((l) => l.length > 4);
};

/** kredit model CC BY yang benar-benar dipakai proyek ini (dicari di scene.json & kode adegannya) */
export const readCredits = (slug: string, sceneJson: string) => {
  const dirs = new Set<string>();
  const scan = (txt: string) => {
    for (const m of txt.matchAll(/assets\/models\/([A-Za-z0-9_-]+)\//g)) dirs.add(m[1]);
  };
  scan(sceneJson);
  for (const sub of ["pribadi", "scenes"]) {
    const sceneFile = join(ENGINE, "src", "cinematic", sub, `${slug}.tsx`);
    if (existsSync(sceneFile)) scan(readFileSync(sceneFile, "utf8"));
  }
  const credits: string[] = [];
  // peta-negara memakai data ketinggian Terrain Tiles (AWS) → atribusi wajib
  const medanAsli = /"medan"\s*:/.test(sceneJson); // <MedanAsli> (2026-12-22): ketinggian + citra satelit tempat nyata
  if (medanAsli || /"cinematic"\s*:\s*"(peta-negara|zoom-angkasa|manekin-skala|terbang-bumi)"/.test(sceneJson)) credits.push(DEM_CREDIT);
  // citra satelit detail peta negara: Sentinel-2 cloudless 2016 (EOX, CC BY 4.0) → kredit wajib
  if (medanAsli || /"cinematic"\s*:\s*"(peta-negara|zoom-angkasa|manekin-skala)"/.test(sceneJson)) credits.push(SAT_CREDIT);
  // Geografi v2/v2.1: semua templat geografi memakai citra Bumi NASA + label bendera flag-icons (MIT)
  const geo = /"cinematic"\s*:\s*"(terbang-bumi|peta-dunia|globe|peta-negara|zoom-angkasa|ukuran-asli|manekin-skala|rute|peta-data|potongan-vertikal|ukur-bentang|banding-luas|dinamika-peta)"/.test(sceneJson) || ["pribadi", "scenes"].some((sub) => { const f = join(ENGINE, "src", "cinematic", sub, `${slug}.tsx`); return existsSync(f) && readFileSync(f, "utf8").includes("GeoPanggung"); });
  if (geo) credits.push(BUMI_CREDIT, BENDERA_CREDIT);
  // penampang lempeng: bentuk USGS Slab2 (domain publik) + laju PB2002 (ODC-BY, kredit wajib)
  if (/"jenisLempeng"\s*:\s*"(subduksi|tumbukan|pisah|geser)"/.test(sceneJson)) credits.push(LEMPENG_CREDIT);
  // Mesin Langit (Antariksa & Tata Surya, 2026-12-22): tekstur planet & peta bintang NASA 3D Resources (bebas hak cipta)
  if (/"cinematic"\s*:\s*"(planet-dekat|deret-planet|orbit-tatasurya|zoom-kosmik|gerhana-jalur|gerhana-langit|gerhana-peta|siang-malam|musim-sumbu|fase-bulan|jejak-iss|terbang-planet|kawah-tumbukan|lintasan-komet|lintasan-wahana)"/.test(sceneJson)) {
    credits.push(LANGIT_CREDIT);
    if (!geo) credits.push(BUMI_CREDIT, BENDERA_CREDIT);
  }
  // studio Anatomi 3D (2026-12-17): data anatomi BodyParts3D (CC BY 4.0) → kredit wajib
  if (new RegExp(`"cinematic"\\s*:\\s*"(${ANATOMI_TEMPLATES.join("|")})"`).test(sceneJson)) credits.push(ANATOMI_CREDIT);
  for (const d of dirs) {
    const f = join(PUBLIC, "assets", "models", d, "LICENSE.json");
    if (!existsSync(f)) continue;
    const l = JSON.parse(readFileSync(f, "utf8")) as { credit?: string | null };
    if (l.credit) credits.push(l.credit);
  }
  // kartu foto (lapis 3 Pabrik Adegan, 2026-12-19): foto CC0/CC BY dari cari-foto → kredit penulis & lisensi
  credits.push(...kreditFotoDipakai(slug, sceneJson));
  // musik pustaka (CC0, kredit tidak wajib tapi dicantumkan sebagai bukti lisensi)
  const mj = join(proj(slug).build, "music.json");
  if (existsSync(mj)) {
    const m = JSON.parse(readFileSync(mj, "utf8")) as { judul?: string; sumber?: string; lisensi?: string };
    if (m.judul) credits.push(`Musik: "${m.judul}" — ${m.sumber ?? "FreePD"} (${m.lisensi ?? "CC0 1.0"})`);
  }
  return credits;
};

const hashLine = (h: string[]) => h.map((x) => (x.startsWith("#") ? x : `#${x}`).replace(/\s+/g, "")).join(" ");

export const buildTexts = (p: Paket, sources: string[], allCredits: string[]) => {
  // kredit data ketinggian (peta-negara) berdiri sendiri; kredit model 3D tetap berlabel "Model 3D"
  const dem = allCredits.filter((c) => c.startsWith("Data ketinggian"));
  const credits = allCredits.filter((c) => !c.startsWith("Data ketinggian"));
  const demTxt = dem.length ? `\n\n${dem.join("; ")}` : "";
  const src = sources.length ? `\n\nSumber:\n${sources.map((s) => `• ${s}`).join("\n")}` : "";
  const cred = (credits.length ? `\n\nModel 3D: ${credits.join("; ")}` : "") + demTxt;
  const credShort = (credits.length ? `\n\nModel 3D: ${credits.map((c) => c.replace(/\s+—\s+https?:\S+$/, "")).join("; ")}` : "") + demTxt;
  const problems: string[] = [];
  const check = (name: keyof typeof LIMITS, text: string, h: string[]) => {
    const L = LIMITS[name];
    if (text.length > L.text) problems.push(`${name}: teks ${text.length} karakter (maks ${L.text})`);
    if (h.length > L.tags) problems.push(`${name}: ${h.length} hashtag (maks ${L.tags})`);
  };
  const yt = `${p.youtube.description}${src}${cred}\n\n${hashLine(p.youtube.hashtags)}`.trim();
  if (p.youtube.title.length > LIMITS.youtube.title) problems.push(`youtube: judul ${p.youtube.title.length} karakter (maks 100)`);
  const tt = `${p.tiktok.caption}${credShort}\n\n${hashLine(p.tiktok.hashtags)}`.trim();
  const ig = `${p.instagram.caption}${credShort}\n\n${hashLine(p.instagram.hashtags)}`.trim();
  const fb = `${p.facebook.caption}${src}${cred}\n\n${hashLine(p.facebook.hashtags)}`.trim();
  check("youtube", yt, p.youtube.hashtags);
  check("tiktok", tt, p.tiktok.hashtags);
  check("instagram", ig, p.instagram.hashtags);
  check("facebook", fb, p.facebook.hashtags);
  return { youtube: `JUDUL:\n${p.youtube.title}\n\nDESKRIPSI:\n${yt}\n`, tiktok: `${tt}\n`, instagram: `${ig}\n`, facebook: `${fb}\n`, problems };
};

export const writePaket = (slug: string, texts: ReturnType<typeof buildTexts>, title: string) => {
  const dir = paketDir(slug);
  mkdirSync(dir, { recursive: true });
  for (const k of ["youtube", "tiktok", "instagram", "facebook"] as const) writeFileSync(join(dir, `${k}.txt`), texts[k], "utf8");
  const md = [
    `# Paket unggah — ${title}`,
    "",
    "Video: `" + slug + ".mp4` · Subtitle: `" + slug + ".srt` · Sampul: `cover.jpg` (semua di folder ini)",
    "",
    "| Platform | Teks | Catatan |",
    "|---|---|---|",
    "| YouTube Shorts | youtube.txt | judul + deskripsi; unggah SRT sebagai subtitle; pilih cover.jpg di aplikasi YouTube (ponsel) |",
    "| TikTok | tiktok.txt | pilih sampul → unggah dari galeri: cover.jpg; matikan auto-caption (subtitle sudah ada di video) |",
    "| Reels Instagram | instagram.txt | Sampul → Tambahkan dari galeri: cover.jpg; teks utama ada di kotak tengah agar rapi di grid profil |",
    "| Reels Facebook | facebook.txt | unggah cover.jpg sebagai thumbnail |",
    "",
  ].join("\n");
  writeFileSync(join(dir, "unggah.md"), md, "utf8");
  return dir;
};

export const listPaket = (slug: string) => {
  const dir = paketDir(slug);
  return existsSync(dir) ? readdirSync(dir) : [];
};
