/**
 * Alur "Sudah punya MP3" (pemilik 2026-12-16): proyek sementara `suara-<tanggal>` diberi nama folder dari judul
 * yang ditentukan AI di awal tugas animasi & render. Dipakai perintah `ainemo pindah-suara` (oleh AI) dan studio.
 * Pemindahan dicatat di .studio/pindah-suara.json agar studio yang sedang berjalan ikut memakai slug baru.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { listOutput, proj, ROOT } from "./paths.ts";

const PETA = join(ROOT, ".studio", "pindah-suara.json");

/** slug unik dari judul (aturan sama dengan studio: huruf kecil, tanpa aksen, maks. 48 karakter) */
export const slugDariJudul = (title: string) => {
  const base =
    title
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48)
      .replace(/-+$/, "") || "video";
  const out = listOutput();
  let slug = base;
  for (let i = 2; existsSync(proj(slug).dir) || out.some((o) => o.slug === slug); i++) slug = `${base}-${i}`;
  return slug;
};

/** judul proyek: build/judul.json, atau baris "# …" di script.md */
export const judulProyek = (slug: string) => {
  const p = proj(slug);
  const jf = join(p.build, "judul.json");
  let t = "";
  if (existsSync(jf)) {
    try {
      t = String((JSON.parse(readFileSync(jf, "utf8")) as { title?: string }).title ?? "");
    } catch {
      /* abaikan */
    }
  }
  if (!t.trim() && existsSync(p.script)) t = /^#\s+(.+)$/m.exec(readFileSync(p.script, "utf8"))?.[1] ?? "";
  return t.trim();
};

/** Windows bisa menolak rename sesaat (berkas sedang dibaca studio): coba ulang beberapa kali */
const renameUlang = (a: string, b: string) => {
  for (let i = 0; ; i++) {
    try {
      renameSync(a, b);
      return;
    } catch (e) {
      if (i >= 9) throw e;
      const t = Date.now() + 300;
      while (Date.now() < t) {
        /* tunggu sebentar */
      }
    }
  }
};

/** pindahkan projects/<slug> (+ public/projects/<slug>) ke slug dari judul; kembalikan slug baru */
export const pindahProyekSuara = (slug: string) => {
  const p = proj(slug);
  if (!existsSync(p.dir)) throw new Error(`proyek ${slug} tidak ada`);
  const title = judulProyek(slug);
  if (title.length < 3 || /sedang ditranskripsi/i.test(title)) throw new Error("judul dari isi suara belum ditulis (baris # di script.md atau build/judul.json)");
  const to = slugDariJudul(title);
  renameUlang(p.dir, proj(to).dir);
  if (existsSync(p.publicDir)) renameUlang(p.publicDir, proj(to).publicDir);
  catatPindah(slug, to);
  return to;
};

export const catatPindah = (dari: string, ke: string) => {
  const m = bacaPindah();
  m[dari] = ke;
  mkdirSync(join(ROOT, ".studio"), { recursive: true });
  writeFileSync(PETA, JSON.stringify(m, null, 2), "utf8");
};

export const bacaPindah = (): Record<string, string> => {
  try {
    return existsSync(PETA) ? (JSON.parse(readFileSync(PETA, "utf8")) as Record<string, string>) : {};
  } catch {
    return {};
  }
};

/** slug terkini setelah (mungkin) dipindah, mengikuti rantai pemindahan */
export const slugTerkini = (slug: string) => {
  const m = bacaPindah();
  let s = slug;
  for (let i = 0; i < 5 && m[s] && !existsSync(proj(s).dir); i++) s = m[s];
  return s;
};

/** teks narasi dari kata-kata Whisper (apa adanya), dipecah per ±4 kalimat menjadi paragraf */
export const narasiDariCaption = (words: { text: string }[]) => {
  const teks = words
    .map((w) => w.text)
    .join("")
    .replace(/\s+/g, " ")
    .trim();
  const kalimat = teks.match(/[^.!?]+[.!?]+|[^.!?]+$/g)?.map((k) => k.trim()).filter(Boolean) ?? [teks];
  const par: string[] = [];
  for (let i = 0; i < kalimat.length; i += 4) par.push(kalimat.slice(i, i + 4).join(" "));
  return par.join("\n\n");
};

/** ganti isi bagian "## Narasi" di script.md */
export const tulisNarasi = (md: string, narasi: string) => {
  const re = /^(##[ \t]*Narasi[ \t]*\r?\n)([\s\S]*?)(?=^##\s|(?![\s\S]))/im;
  return re.test(md) ? md.replace(re, `$1\n${narasi}\n\n`) : `${md.trimEnd()}\n\n## Narasi\n\n${narasi}\n`;
};
