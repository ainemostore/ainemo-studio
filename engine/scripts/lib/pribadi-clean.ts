/**
 * PEMBERSIH ADEGAN KUSTOM PER TOPIK (keputusan pemilik 2026-12-21, permanen di SEMUA 5 studio):
 * Ketika proyek final dibersihkan (`ainemo clean <slug> --yes`), file adegan khusus `src/cinematic/pribadi/<slug>.tsx`
 * ikut dihapus dan entri import/registrasinya dilepas dari `src/cinematic/pribadi/index.tsx` sehingga tidak ada
 * adegan proyek lama yang tertinggal atau didaur ulang ke konten berikutnya.
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ENGINE } from "./paths.ts";

const DIR_PRIBADI = join(ENGINE, "src", "cinematic", "pribadi");
const INDEX_PRIBADI = join(DIR_PRIBADI, "index.tsx");

/**
 * Lepas seluruh import & entri PRIVATE_SCENES yang merujuk `./${slug}.tsx` dari teks `pribadi/index.tsx`.
 * Murni (tanpa I/O) agar mudah diuji unit di `kit/uji-paket.ts`.
 */
export const lepasDariIndexPribadi = (src: string, slug: string): { teks: string; terhapus: string[] } => {
  const esc = slug.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const impRe = new RegExp(`^import\\s+\\{([\\s\\S]*?)\\}\\s+from\\s+["']\\.\\/${esc}\\.tsx["'];?\\r?\\n?`, "gm");
  const ids: string[] = [];
  let out = src.replace(impRe, (_m, body: string) => {
    for (const part of body.split(",")) {
      const cleaned = part.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "").trim();
      if (!cleaned) continue;
      const asMatch = /\bas\s+([A-Za-z0-9_$]+)$/.exec(cleaned);
      ids.push(asMatch ? asMatch[1] : cleaned);
    }
    return "";
  });
  if (!ids.length) return { teks: src, terhapus: [] };
  for (const id of ids) {
    const idEsc = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    // 1) spread map: `  ...BK_SCENES,\n`
    out = out.replace(new RegExp(`^[ \\t]*\\.\\.\\.${idEsc}\\s*,?\\r?\\n?`, "gm"), "");
    // 2) entri pasangan key: Komponen (`"bk-hook": BkHook,` atau `bkHook: BkHook,`)
    out = out.replace(new RegExp(`^[ \\t]*(?:["'][^"']+["']|[A-Za-z0-9_$]+)\\s*:\\s*${idEsc}\\s*,?\\r?\\n?`, "gm"), "");
  }
  out = out.replace(/\n{3,}/g, "\n\n");
  return { teks: out, terhapus: ids };
};

/** Hapus file `pribadi/<slug>.tsx` dan bersihkan registrasinya di `pribadi/index.tsx` bila ada. */
export const bersihkanAdeganPribadi = (slug: string): string[] => {
  const removed: string[] = [];
  const fileAdegan = join(DIR_PRIBADI, `${slug}.tsx`);
  if (existsSync(INDEX_PRIBADI)) {
    const lama = readFileSync(INDEX_PRIBADI, "utf8");
    const { teks, terhapus } = lepasDariIndexPribadi(lama, slug);
    if (terhapus.length && teks !== lama) {
      writeFileSync(INDEX_PRIBADI, teks, "utf8");
      removed.push(`${INDEX_PRIBADI} (-${terhapus.length} ekspor ${slug})`);
    }
  }
  if (existsSync(fileAdegan)) {
    rmSync(fileAdegan, { force: true });
    removed.push(fileAdegan);
  }
  return removed;
};

/**
 * Daftar seluruh kunci adegan khusus yang terdaftar di `src/cinematic/pribadi/index.tsx` (Node murni tanpa React/Three).
 * Mendukung entri langsung `"kunci": Komponen` maupun spread `...X_SCENES` dari `pribadi/*.tsx`.
 */
export const daftarKunciPribadi = (): Set<string> => {
  const keys = new Set<string>();
  if (!existsSync(INDEX_PRIBADI)) return keys;
  const src = readFileSync(INDEX_PRIBADI, "utf8");
  const bodyM = /PRIVATE_SCENES[\s\S]*?=\s*\{([\s\S]*)\};/.exec(src);
  if (!bodyM) return keys;
  const body = bodyM[1];
  for (const m of body.matchAll(/^[ \t]*(?:["']([^"']+)["']|([a-z][a-z0-9_-]*))\s*:/gm)) {
    const k = m[1] ?? m[2];
    if (k) keys.add(k);
  }
  // cek spread `...X_SCENES` → cari sumber file `./<file>.tsx` lalu baca kunci di objek ekspornya
  const spreadIds = [...body.matchAll(/\.\.\.([A-Za-z0-9_$]+)/g)].map((m) => m[1]);
  if (spreadIds.length) {
    for (const m of src.matchAll(/import\s+\{([^}]+)\}\s+from\s+["']\.\/([^"']+\.tsx)["']/g)) {
      const names = m[1].split(",").map((x) => x.trim().split(/\s+as\s+/).pop() ?? "");
      const file = join(DIR_PRIBADI, m[2]);
      if (!existsSync(file)) continue;
      const needed = names.filter((n) => spreadIds.includes(n));
      if (!needed.length) continue;
      const fsrc = readFileSync(file, "utf8");
      for (const id of needed) {
        const em = new RegExp(`export\\s+const\\s+${id}[\\s\\S]*?=\\s*\\{([\\s\\S]*?)\\};`).exec(fsrc);
        if (!em) continue;
        for (const km of em[1].matchAll(/^[ \t]*(?:["']([^"']+)["']|([a-z][a-z0-9_-]*))\s*:/gm)) {
          const k = km[1] ?? km[2];
          if (k) keys.add(k);
        }
      }
    }
  }
  return keys;
};

