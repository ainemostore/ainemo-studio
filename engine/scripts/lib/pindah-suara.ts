/**
 * Alur "Sudah punya MP3" (pemilik 2026-12-16): proyek sementara `suara-<tanggal>` diberi nama folder dari judul
 * yang ditentukan AI di awal tugas animasi & render. Dipakai perintah `ainemo pindah-suara` (oleh AI) dan studio.
 * Pemindahan dicatat di .studio/pindah-suara.json agar studio yang sedang berjalan ikut memakai slug baru.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { basename, extname, join } from "node:path";
import { listOutput, proj, ROOT } from "./paths.ts";

const PETA = join(ROOT, ".studio", "pindah-suara.json");
export const TANDA_PINDAH = ".pindah-selesai";

/** bersihkan output judul dari AI ringan (1 baris pendek, tanpa kutip/pagar/label) */
export const bersihkanJudulAi = (raw: string) => {
  const baris = raw
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !/^```/.test(l))[0] ?? "";
  return baris
    .replace(/^(judul(\s+video)?\s*[:\-–—]\s*)/i, "")
    .replace(/^#+\s*/, "")
    .replace(/^["'“”‘’`«»*_\s]+|["'“”‘’`«»*_\s.]+$/g, "")
    .replace(/\s+/g, " ")
    .slice(0, 72)
    .trim();
};

const NAMA_AUDIO_UMUM = /^(voice|audio|sound|suara|narasi|rekaman|recording|record|untitled|output|elevenlabs|tts|clip|track|file|mp3|wav|tmp|temp|audio[-_\s]?\d+|voice[-_\s]?\d+|\d+)$/i;

/** judul cadangan (0 token AI) bila panggilan AI judul gagal/offline: pakai nama file non-generik atau 6 kata awal transkrip */
export const judulCadanganDariNarasi = (narasi: string, namaFile?: string) => {
  if (namaFile) {
    const dasar = basename(namaFile, extname(namaFile))
      .replace(/[_-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (dasar.length >= 5 && !NAMA_AUDIO_UMUM.test(dasar) && /[a-z]/i.test(dasar)) {
      return dasar
        .split(" ")
        .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
        .join(" ")
        .slice(0, 64);
    }
  }
  const kata = narasi
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter((w) => w.length > 0)
    .slice(0, 7);
  if (!kata.length) return "Video Edukasi";
  const j = kata.join(" ").slice(0, 64).trim();
  return j[0].toUpperCase() + j.slice(1);
};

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

/**
 * Pindah folder tahan Windows (keputusan pemilik 2026-12-21):
 * 1) Coba `renameSync` (cepat & atomik, 5× ulang jeda 250 ms).
 * 2) Jika Windows tetap menolak (`EPERM`/`EBUSY`/`EXDEV`, mis. file log sedang dipegang antivirus/handle),
 *    fallback otomatis ke salin lengkap (`cpSync`) → tandai `.pindah-selesai` → hapus folder lama (termasuk coba ulang latar belakang 4 dtk).
 *    Hasilnya: TIDAK PERNAH gagal EPERM 3× lagi!
 */
const pindahAman = (a: string, b: string) => {
  for (let i = 0; i < 5; i++) {
    try {
      renameSync(a, b);
      return;
    } catch (e) {
      const code = (e as NodeJS.ErrnoException)?.code ?? "";
      if (code !== "EPERM" && code !== "EBUSY" && code !== "EXDEV" && code !== "EACCES") throw e;
      const t = Date.now() + 250;
      while (Date.now() < t) {
        /* tunggu sebentar */
      }
    }
  }
  // fallback Windows-proof: salin lengkap ke tujuan, lalu bersihkan sumber
  cpSync(a, b, { recursive: true, force: true });
  try {
    rmSync(join(b, TANDA_PINDAH), { force: true });
  } catch {
    /* abaikan */
  }
  try {
    rmSync(a, { recursive: true, force: true });
  } catch {
    // folder lama masih dipegang sesaat oleh Windows: tandai agar tidak muncul di daftar proyek, lalu bersihkan 4 dtk kemudian
    try {
      writeFileSync(join(a, TANDA_PINDAH), `${b}\n`, "utf8");
    } catch {
      /* abaikan */
    }
    setTimeout(() => {
      try {
        rmSync(a, { recursive: true, force: true });
      } catch {
        /* abaikan */
      }
    }, 4000).unref();
  }
};

/** pindahkan projects/<slug> (+ public/projects/<slug>) ke slug dari judul; kembalikan slug baru */
export const pindahProyekSuara = (slug: string) => {
  const p = proj(slug);
  if (!existsSync(p.dir)) throw new Error(`proyek ${slug} tidak ada`);
  const title = judulProyek(slug);
  if (title.length < 3 || /sedang ditranskripsi/i.test(title)) throw new Error("judul dari isi suara belum ditulis (baris # di script.md atau build/judul.json)");
  const to = slugDariJudul(title);
  pindahAman(p.dir, proj(to).dir);
  if (existsSync(p.publicDir)) pindahAman(p.publicDir, proj(to).publicDir);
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
  for (let i = 0; i < 5 && m[s] && (!existsSync(proj(s).dir) || existsSync(join(proj(s).dir, TANDA_PINDAH))); i++) s = m[s];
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
