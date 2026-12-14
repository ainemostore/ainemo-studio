import { existsSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const ENGINE = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const ROOT = resolve(ENGINE, "..");
export const PROJECTS = join(ROOT, "projects");
export const OUTPUT = join(ROOT, "output");
export const BRAND = join(ROOT, "brand");
export const PUBLIC = join(ENGINE, "public");

/** tanggal lokal YYYY-MM-DD (nama folder harian di output\) */
export const todayDir = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
/** Folder video final (keputusan pemilik 2026-12-14): output\<YYYY-MM-DD>\<slug>\ berisi <slug>.mp4, <slug>.srt, cover.jpg, unggah.md, teks per platform.
 *  Bila folder slug sudah ada di salah satu tanggal, dipakai lagi (render ulang tidak pindah tanggal); bila belum, tanggal hari ini. */
export const outDir = (slug: string) => {
  if (existsSync(OUTPUT))
    for (const d of readdirSync(OUTPUT).filter((n) => /^\d{4}-\d{2}-\d{2}$/.test(n)).sort().reverse()) {
      const f = join(OUTPUT, d, slug);
      if (existsSync(f) && statSync(f).isDirectory()) return f;
    }
  return join(OUTPUT, todayDir(), slug);
};
/** semua folder video final: [{ date, slug, dir }] terbaru dulu */
export const listOutput = () =>
  existsSync(OUTPUT)
    ? readdirSync(OUTPUT)
        .filter((n) => /^\d{4}-\d{2}-\d{2}$/.test(n))
        .sort()
        .reverse()
        .flatMap((date) => readdirSync(join(OUTPUT, date)).filter((s) => /^[a-z0-9-]+$/.test(s)).map((slug) => ({ date, slug, dir: join(OUTPUT, date, slug) })))
    : [];

export const proj = (slug: string) => {
  if (!/^[a-z0-9-]+$/.test(slug)) throw new Error(`slug tidak valid: "${slug}" (huruf kecil, angka, minus)`);
  const dir = join(PROJECTS, slug);
  return {
    dir,
    script: join(dir, "script.md"),
    scene: join(dir, "scene.json"),
    audioDir: join(dir, "audio"),
    voice: join(dir, "audio", "voice.mp3"),
    elevenDir: join(dir, "elevenlabs"),
    narasiTxt: join(dir, "elevenlabs", "narasi.txt"),
    captions: join(dir, "captions.json"),
    build: join(dir, "build"),
    music: join(dir, "build", "music.wav"),
    stills: join(dir, "build", "stills"),
    publicDir: join(PUBLIC, "projects", slug),
    outDir: outDir(slug),
    outMp4: join(outDir(slug), `${slug}.mp4`),
    outSrt: join(outDir(slug), `${slug}.srt`),
  };
};

/** Musik milik pengguna: file `music.*` atau `musik.*` di projects/<slug>/audio/ */
export const findUserMusic = (audioDir: string) => {
  if (!existsSync(audioDir)) return null;
  const f = readdirSync(audioDir).find((n) => /^(music|musik)\.(mp3|wav|m4a|aac|ogg|flac)$/i.test(n));
  return f ? join(audioDir, f) : null;
};

/** File audio di audio/ yang bukan voice.mp3 dan bukan musik — kemungkinan hasil unduhan ElevenLabs yang belum diganti nama. */
export const findStrayVoice = (audioDir: string) => {
  if (!existsSync(audioDir)) return [];
  return readdirSync(audioDir)
    .filter((n) => /\.(mp3|wav|m4a|aac|ogg|flac)$/i.test(n))
    .filter((n) => n.toLowerCase() !== "voice.mp3" && !/^(music|musik)\./i.test(n))
    .map((n) => join(audioDir, n));
};
